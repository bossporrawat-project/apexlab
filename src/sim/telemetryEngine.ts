import { BASELINE_SETUP, COMPOUNDS, FUEL_BURN_PER_LAP_KG, FUEL_CAPACITY_KG } from './constants';
import { computeAero, computeLockupRisk, solveLapProfile, type SpeedProfile } from './physics';
import { sampleTrackAtDistance, TRACK_LENGTH_M, TRACK_SAMPLES } from './track';
import type { CarSetup, TelemetryPoint, TelemetrySnapshot } from './types';

const MAX_HISTORY_POINTS = 160;
const PUBLISH_INTERVAL_MS = 100; // ~10 Hz React chart/UI updates

type Listener = (snapshot: TelemetrySnapshot) => void;

/**
 * Single physics & telemetry loop running outside React state.
 * 3D components read live transform directly via `getSnapshot()` inside `useFrame`,
 * while React panels subscribe to throttled ~10 Hz updates.
 */
class TelemetryEngine {
  private setup: CarSetup = { ...BASELINE_SETUP };
  private profile: SpeedProfile;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private lastPublishMs = 0;
  private listeners = new Set<Listener>();

  // Dynamic simulation state
  private running = true;
  private simSpeed: 1 | 2 | 4 = 1;
  private totalTimeSec = 0;
  private distanceM = 0;
  private lap = 1;
  private currentLapTimeSec = 0;
  private currentSectorTimeSec = 0;
  private lastSector: 0 | 1 | 2 = 0;
  private lastSectorTimes: [number | null, number | null, number | null] = [null, null, null];
  private lastLapTimeSec: number | null = null;
  private bestLapTimeSec: number | null = null;

  private speedMs = 55;
  private wheelAngleRad = 0;
  private fuelKg = 45;
  private tireTemps = { fl: 92, fr: 91, rl: 90, rr: 89 };
  private tireWear = { fl: 0.04, fr: 0.04, rl: 0.035, rr: 0.035 };
  private history: TelemetryPoint[] = [];
  private historyTimerSec = 0;
  private snapshot: TelemetrySnapshot;

  constructor() {
    this.profile = solveLapProfile(this.setup, this.fuelKg, 92, 0.04);
    this.snapshot = this.buildSnapshot(0, 0, 0, 0, false);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastFrameMs = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;

      if (this.running) {
        this.step(rawDt * this.simSpeed);
      }

      if (now - this.lastPublishMs >= PUBLISH_INTERVAL_MS) {
        this.lastPublishMs = now;
        this.emit();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getSnapshot(): TelemetrySnapshot {
    return this.snapshot;
  }

  public setSetup(next: CarSetup): void {
    this.setup = { ...next };
    const avgTemp =
      (this.tireTemps.fl + this.tireTemps.fr + this.tireTemps.rl + this.tireTemps.rr) * 0.25;
    const avgWear =
      (this.tireWear.fl + this.tireWear.fr + this.tireWear.rl + this.tireWear.rr) * 0.25;
    this.profile = solveLapProfile(this.setup, this.fuelKg, avgTemp, avgWear);
    this.emit();
  }

  public setRunning(running: boolean): void {
    this.running = running;
    this.snapshot = { ...this.snapshot, running };
    this.emit();
  }

  public toggleRunning(): void {
    this.setRunning(!this.running);
  }

  public setSimSpeed(speed: 1 | 2 | 4): void {
    this.simSpeed = speed;
    this.snapshot = { ...this.snapshot, simSpeed: speed };
    this.emit();
  }

  public restart(): void {
    this.totalTimeSec = 0;
    this.distanceM = 0;
    this.lap = 1;
    this.currentLapTimeSec = 0;
    this.currentSectorTimeSec = 0;
    this.lastSector = 0;
    this.lastSectorTimes = [null, null, null];
    this.lastLapTimeSec = null;
    this.bestLapTimeSec = null;
    this.fuelKg = 45;
    this.tireTemps = { fl: 92, fr: 91, rl: 90, rr: 89 };
    this.tireWear = { fl: 0.03, fr: 0.03, rl: 0.025, rr: 0.025 };
    this.history = [];
    this.historyTimerSec = 0;
    this.speedMs = this.profile.speedsMs[0] * 0.78;
    this.profile = solveLapProfile(this.setup, this.fuelKg, 92, 0.03);
    this.snapshot = this.buildSnapshot(85, 0, 0.8, 0, false);
    this.emit();
  }

  private step(dt: number): void {
    const prevSpeed = this.speedMs;
    const prevDistance = this.distanceM;
    const sampleNow = sampleTrackAtDistance(this.distanceM);

    // Smoothly track the physics solver's target speed around the circuit
    const targetSpeed = this.profile.speedsMs[sampleNow.index];
    const accelRate = targetSpeed > this.speedMs ? 3.8 : 7.2;
    this.speedMs += (targetSpeed - this.speedMs) * Math.min(1, dt * accelRate);
    this.speedMs = Math.max(16, this.speedMs);

    const ds = this.speedMs * dt;
    this.distanceM += ds;
    this.totalTimeSec += dt;
    this.currentLapTimeSec += dt;
    this.currentSectorTimeSec += dt;
    this.wheelAngleRad += ds / 0.36;

    // Fuel consumption
    this.fuelKg = Math.max(1.5, this.fuelKg - (FUEL_BURN_PER_LAP_KG / TRACK_LENGTH_M) * ds);

    // Sector & lap rollover
    const newSample = sampleTrackAtDistance(this.distanceM);
    if (this.distanceM >= TRACK_LENGTH_M) {
      this.distanceM -= TRACK_LENGTH_M;
      this.lastSectorTimes[2] = this.currentSectorTimeSec;
      this.lastLapTimeSec = this.currentLapTimeSec;
      if (this.bestLapTimeSec === null || this.currentLapTimeSec < this.bestLapTimeSec) {
        this.bestLapTimeSec = this.currentLapTimeSec;
      }
      this.currentLapTimeSec = 0;
      this.currentSectorTimeSec = 0;
      this.lastSector = 0;
      this.lap += 1;

      // Refresh speed profile each lap with updated fuel/wear
      const avgTemp =
        (this.tireTemps.fl + this.tireTemps.fr + this.tireTemps.rl + this.tireTemps.rr) * 0.25;
      const avgWear =
        (this.tireWear.fl + this.tireWear.fr + this.tireWear.rl + this.tireWear.rr) * 0.25;
      this.profile = solveLapProfile(this.setup, this.fuelKg, avgTemp, avgWear);
    } else if (newSample.sector !== this.lastSector && prevDistance < TRACK_LENGTH_M) {
      this.lastSectorTimes[this.lastSector] = this.currentSectorTimeSec;
      this.currentSectorTimeSec = 0;
      this.lastSector = newSample.sector;
    }

    // Accelerations
    const longAccel = (this.speedMs - prevSpeed) / Math.max(0.001, dt);
    const longitudinalG = Math.max(-5.4, Math.min(2.2, longAccel / 9.81));
    const lateralG = Math.max(
      -5.2,
      Math.min(5.2, (this.speedMs * this.speedMs * newSample.curvature) / 9.81),
    );

    // Throttle & brake estimation
    const nextIdx = (newSample.index + 3) % TRACK_SAMPLES.length;
    const lookAheadDiff = this.profile.speedsMs[nextIdx] - this.speedMs;
    const brakePct =
      longitudinalG < -0.25 || lookAheadDiff < -1.8
        ? Math.min(100, Math.max(0, -longitudinalG * 22 + Math.max(0, -lookAheadDiff) * 5))
        : 0;
    const throttlePct = brakePct > 8 ? 0 : Math.min(100, Math.max(18, 65 + longitudinalG * 30));

    // Front lockup check when heavy braking + high front bias
    const lockupRisk = computeLockupRisk(this.setup);
    const frontLockup = brakePct > 55 && lockupRisk > 0.32;

    // Tire wear & temperature evolution
    const spec = COMPOUNDS[this.setup.compound];
    const wetCool = this.setup.trackWetness * 22;
    const baseTargetTemp = (spec.optimalTempMin + spec.optimalTempMax) * 0.5 - wetCool * 0.45;
    const loadHeat = Math.abs(lateralG) * 4.2 + (brakePct / 100) * 6.5 + (frontLockup ? 14 : 0);
    const sideLoad = lateralG > 0 ? 1 : -1;

    const heatTarget = (extra: number) =>
      Math.max(40, Math.min(132, baseTargetTemp + loadHeat + extra));

    const rate = Math.min(1, dt * 0.55);
    this.tireTemps.fl += (heatTarget(sideLoad > 0 ? 4.5 : -1.5) + (frontLockup ? 6 : 0) - this.tireTemps.fl) * rate;
    this.tireTemps.fr += (heatTarget(sideLoad < 0 ? 4.5 : -1.5) + (frontLockup ? 6 : 0) - this.tireTemps.fr) * rate;
    this.tireTemps.rl += (heatTarget((throttlePct / 100) * 3.5 + (sideLoad > 0 ? 2.2 : -1)) - this.tireTemps.rl) * rate;
    this.tireTemps.rr += (heatTarget((throttlePct / 100) * 3.5 + (sideLoad < 0 ? 2.2 : -1)) - this.tireTemps.rr) * rate;

    const lapFrac = ds / TRACK_LENGTH_M;
    const stressFactor = 1 + Math.abs(lateralG) * 0.14 + (frontLockup ? 0.65 : 0);
    const baseWear = spec.wearPerLap * lapFrac * stressFactor;
    this.tireWear.fl = Math.min(1, this.tireWear.fl + baseWear * 1.12);
    this.tireWear.fr = Math.min(1, this.tireWear.fr + baseWear * 1.08);
    this.tireWear.rl = Math.min(1, this.tireWear.rl + baseWear * 0.94);
    this.tireWear.rr = Math.min(1, this.tireWear.rr + baseWear * 0.92);

    // Record chart history ~5 Hz of sim time
    this.historyTimerSec += dt;
    if (this.historyTimerSec >= 0.22 || this.history.length === 0) {
      this.historyTimerSec = 0;
      const avgT =
        (this.tireTemps.fl + this.tireTemps.fr + this.tireTemps.rl + this.tireTemps.rr) * 0.25;
      this.history.push({
        timeSec: Number(this.totalTimeSec.toFixed(1)),
        distanceM: Math.round(this.distanceM),
        speedKmh: Math.round(this.speedMs * 3.6),
        throttlePct: Math.round(throttlePct),
        brakePct: Math.round(brakePct),
        tireTempAvg: Math.round(avgT),
        tireTempFL: Math.round(this.tireTemps.fl),
        tireTempFR: Math.round(this.tireTemps.fr),
        tireTempRL: Math.round(this.tireTemps.rl),
        tireTempRR: Math.round(this.tireTemps.rr),
      });
      if (this.history.length > MAX_HISTORY_POINTS) {
        this.history.shift();
      }
    }

    this.snapshot = this.buildSnapshot(throttlePct, brakePct, longitudinalG, lateralG, frontLockup);
  }

  private buildSnapshot(
    throttlePct: number,
    brakePct: number,
    longitudinalG: number,
    lateralG: number,
    frontLockup: boolean,
  ): TelemetrySnapshot {
    const sample = sampleTrackAtDistance(this.distanceM);
    const speedKmh = this.speedMs * 3.6;

    // 8-speed sequential gearbox mapping
    const gearBounds = [0, 82, 126, 168, 206, 242, 276, 308, 360];
    let gear = 1;
    for (let g = 1; g <= 8; g++) {
      if (speedKmh >= gearBounds[g - 1]) gear = g;
    }
    const gMin = gearBounds[gear - 1];
    const gMax = gearBounds[gear];
    const rpmFrac = Math.max(0.1, Math.min(1, (speedKmh - gMin) / Math.max(20, gMax - gMin)));
    const rpm = Math.round(8200 + rpmFrac * 4300);

    return {
      running: this.running,
      simSpeed: this.simSpeed,
      lap: this.lap,
      distanceM: this.distanceM,
      lapProgress: sample.t,
      trackPosition: [sample.position.x, sample.position.y, sample.position.z],
      trackTangent: [sample.tangent.x, sample.tangent.y, sample.tangent.z],
      headingRad: sample.headingRad,
      speedKmh,
      rpm,
      gear,
      throttlePct,
      brakePct,
      longitudinalG,
      lateralG,
      tireTemps: { ...this.tireTemps },
      tireWear: { ...this.tireWear },
      fuelKg: this.fuelKg,
      fuelCapacityKg: FUEL_CAPACITY_KG,
      sectorIndex: sample.sector,
      currentSectorTimeSec: this.currentSectorTimeSec,
      lastSectorTimes: [...this.lastSectorTimes] as [number | null, number | null, number | null],
      currentLapTimeSec: this.currentLapTimeSec,
      lastLapTimeSec: this.lastLapTimeSec,
      bestLapTimeSec: this.bestLapTimeSec,
      frontLockup,
      cornerName: sample.cornerName,
      history: this.history.slice(),
      wheelAngleRad: this.wheelAngleRad,
      aero: computeAero(this.setup, speedKmh),
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }
}

export const telemetryEngine = new TelemetryEngine();
