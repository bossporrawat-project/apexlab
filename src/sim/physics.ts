import { BASE_CAR_MASS_KG, BASELINE_SETUP, COMPOUNDS } from './constants';
import { SAMPLE_DS_METERS, TRACK_SAMPLES } from './track';
import type { AeroMetrics, CarSetup, LapPrediction } from './types';

const AIR_DENSITY = 1.225; // kg/m³
const FRONTAL_AREA = 1.5; // m²
const GRAVITY = 9.81; // m/s²
const ENGINE_POWER_W = 735_000; // ~985 hp simplified hybrid power unit
const DRIVE_EFFICIENCY = 0.88;
const MAX_BRAKE_FORCE_N = 32_500;
const BASE_ROLLING_DRAG_N = 280;

/**
 * Compute downforce, drag, aero balance, and theoretical top speed.
 * Strictly obeys v² aerodynamic scaling.
 */
export function computeAero(setup: CarSetup, speedKmh: number): AeroMetrics {
  const v = Math.max(0, speedKmh) / 3.6;
  const fwNorm = setup.frontWing / 30; // 0..1
  const rwNorm = setup.rearWing / 35; // 0..1

  // Venturi floor baseline + wing contributions
  const clFloor = 1.75;
  const clFront = 0.55 + fwNorm * 0.92;
  const clRear = 0.72 + rwNorm * 1.18;
  const clTotal = clFloor + clFront + clRear;

  // Higher wing angles increase drag (rear slightly more than front)
  const cdBase = 0.72;
  const cdTotal = cdBase + fwNorm * 0.14 + rwNorm * 0.34;

  const q = 0.5 * AIR_DENSITY * v * v * FRONTAL_AREA;
  const downforceN = q * clTotal;
  const dragN = q * cdTotal;

  // Aero balance (% front) including slight floor forward bias
  const frontShare = (clFront + clFloor * 0.44) / clTotal;
  const aeroBalancePct = frontShare * 100;

  // Theoretical top speed where engine power = (drag + rolling) * v
  // Solve simplified drag-limited terminal velocity via Newton iterations
  let vMax = 92; // m/s initial guess
  for (let i = 0; i < 8; i++) {
    const fDrag = 0.5 * AIR_DENSITY * FRONTAL_AREA * cdTotal * vMax * vMax;
    const fAvail = (ENGINE_POWER_W * DRIVE_EFFICIENCY) / vMax;
    const diff = fAvail - fDrag - BASE_ROLLING_DRAG_N;
    vMax = Math.max(50, Math.min(110, vMax + diff * 0.0012));
  }

  return {
    downforceKN: downforceN / 1000,
    frontDownforceKN: (downforceN * frontShare) / 1000,
    rearDownforceKN: (downforceN * (1 - frontShare)) / 1000,
    dragKN: dragN / 1000,
    aeroBalancePct,
    efficiency: clTotal / cdTotal,
    cl: clTotal,
    cd: cdTotal,
    topSpeedKmh: vMax * 3.6,
  };
}

/**
 * Compute tire grip modifier given compound, wetness, temperature, wear, and pressure.
 */
export function computeTireGrip(
  setup: CarSetup,
  tireTempC: number,
  wearFraction: number,
): number {
  const spec = COMPOUNDS[setup.compound];
  const wet = Math.max(0, Math.min(1, setup.trackWetness));

  // Blend dry and wet grip; slicks fall off steeply when wet
  const isSlick = setup.compound === 'soft' || setup.compound === 'medium' || setup.compound === 'hard';
  const wetCurve = isSlick ? Math.pow(wet, 0.72) : wet;
  let baseGrip = spec.dryGrip * (1 - wetCurve) + spec.wetGrip * wetCurve;

  // Temperature window penalty
  if (tireTempC < spec.optimalTempMin) {
    const deficit = Math.min(45, spec.optimalTempMin - tireTempC);
    baseGrip *= Math.max(0.72, 1 - deficit * 0.0052);
  } else if (tireTempC > spec.optimalTempMax) {
    const excess = Math.min(45, tireTempC - spec.optimalTempMax);
    baseGrip *= Math.max(0.76, 1 - excess * 0.0046);
  }

  // Pressure sweet spot around 22.0 psi
  const pressureDelta = Math.abs(setup.tirePressure - 22.0);
  baseGrip *= Math.max(0.91, 1 - pressureDelta * 0.016);

  // Wear penalty (cliff above 72% wear)
  const w = Math.max(0, Math.min(1, wearFraction));
  const wearPenalty = w < 0.72 ? w * 0.14 : 0.72 * 0.14 + (w - 0.72) * 0.58;
  baseGrip *= Math.max(0.62, 1 - wearPenalty);

  // Wet track favors softer suspension for mechanical compliance
  if (wet > 0.35) {
    const stiffPenalty = Math.max(0, setup.suspensionStiffness - 5) * 0.008 * wet;
    baseGrip *= 1 - stiffPenalty;
  } else {
    // Dry track rewards slightly stiffer suspension to stabilize venturi floor
    const dryBonus = (setup.suspensionStiffness - 5.5) * 0.006;
    baseGrip *= 1 + dryBonus;
  }

  return baseGrip;
}

/**
 * Compute front lockup risk (0..1) based on brake balance, wetness, and front wing support.
 */
export function computeLockupRisk(setup: CarSetup): number {
  const excessBias = Math.max(0, setup.brakeBalance - 60) / 10; // 0..1 above 60%
  const wetAmp = 1 + setup.trackWetness * 0.85;
  const fwSupport = (setup.frontWing / 30) * 0.18;
  return Math.max(0, Math.min(1, excessBias * 0.9 * wetAmp - fwSupport * 0.4));
}

export interface SpeedProfile {
  /** Target speed at every track sample in m/s */
  speedsMs: number[];
  /** Sector elapsed times [S1, S2, S3] in seconds */
  sectorTimes: [number, number, number];
  /** Total simulated lap time in seconds */
  lapTimeSec: number;
  /** Top speed reached in km/h */
  topSpeedKmh: number;
  /** Average cornering speed in km/h */
  avgCornerSpeedKmh: number;
}

/**
 * Solve a steady-state forward/backward quasi-static lap speed profile
 * around Vespera Grand Prix Circuit using the exact same aero, grip, mass, and brake rules
 * as the live telemetry loop.
 */
export function solveLapProfile(
  setup: CarSetup,
  fuelKg: number,
  tireTempC = 96,
  wearFraction = 0.08,
): SpeedProfile {
  const n = TRACK_SAMPLES.length;
  const totalMass = BASE_CAR_MASS_KG + fuelKg;
  const grip = computeTireGrip(setup, tireTempC, wearFraction);
  const lockupRisk = computeLockupRisk(setup);

  // Subtle balance penalty if aero balance drifts too far from ideal ~44% front
  const aeroRef = computeAero(setup, 250);
  const balanceOffset = Math.abs(aeroRef.aeroBalancePct - 44.5);
  const balanceFactor = Math.max(0.9, 1 - balanceOffset * 0.0045);

  const cornerSpeedLimit = new Array<number>(n);

  for (let i = 0; i < n; i++) {
    const k = Math.max(TRACK_SAMPLES[i].absCurvature, 0.00025);
    // Iteratively include v² downforce in lateral grip limit
    let v = 72;
    for (let it = 0; it < 4; it++) {
      const df = computeAero(setup, v * 3.6).downforceKN * 1000;
      const muLat = 1.48 * grip * balanceFactor;
      const normalForce = totalMass * GRAVITY + df;
      const maxLatForce = normalForce * muLat;
      v = Math.sqrt(Math.max(100, maxLatForce) / (totalMass * k));
      v = Math.min(v, aeroRef.topSpeedKmh / 3.6);
    }
    cornerSpeedLimit[i] = Math.max(18, v);
  }

  // Forward acceleration pass (2 full wraps for periodicity)
  const speeds = [...cornerSpeedLimit];
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const v = Math.max(12, speeds[i]);
      const aero = computeAero(setup, v * 3.6);
      const driveForce = Math.min(
        (ENGINE_POWER_W * DRIVE_EFFICIENCY) / v,
        (totalMass * GRAVITY + aero.downforceKN * 1000) * 1.15 * grip,
      );
      const netForce = driveForce - aero.dragKN * 1000 - BASE_ROLLING_DRAG_N;
      const a = Math.max(0, netForce / totalMass);
      const vNext = Math.sqrt(Math.max(0, v * v + 2 * a * SAMPLE_DS_METERS));
      speeds[next] = Math.min(speeds[next], vNext, aero.topSpeedKmh / 3.6);
    }
  }

  // Backward braking pass (2 full wraps for periodicity)
  const brakeEfficiency = Math.max(0.76, 1 - lockupRisk * 0.22);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = n - 1; i >= 0; i--) {
      const prev = (i - 1 + n) % n;
      const vNext = speeds[i];
      const aero = computeAero(setup, vNext * 3.6);
      const brakeGripForce = (totalMass * GRAVITY + aero.downforceKN * 1000) * 1.45 * grip * brakeEfficiency;
      const decelForce = Math.min(MAX_BRAKE_FORCE_N * brakeEfficiency, brakeGripForce) + aero.dragKN * 1000;
      const decel = decelForce / totalMass;
      const vPrevMax = Math.sqrt(vNext * vNext + 2 * decel * SAMPLE_DS_METERS);
      speeds[prev] = Math.min(speeds[prev], vPrevMax);
    }
  }

  let lapTimeSec = 0;
  const sectorTimes: [number, number, number] = [0, 0, 0];
  let topSpeedKmh = 0;
  let cornerSum = 0;
  let cornerCount = 0;

  for (let i = 0; i < n; i++) {
    const v = Math.max(15, speeds[i]);
    const dt = SAMPLE_DS_METERS / v;
    lapTimeSec += dt;
    sectorTimes[TRACK_SAMPLES[i].sector] += dt;
    const kmh = v * 3.6;
    if (kmh > topSpeedKmh) topSpeedKmh = kmh;
    if (TRACK_SAMPLES[i].absCurvature > 0.008) {
      cornerSum += kmh;
      cornerCount++;
    }
  }

  return {
    speedsMs: speeds,
    sectorTimes,
    lapTimeSec,
    topSpeedKmh,
    avgCornerSpeedKmh: cornerCount > 0 ? cornerSum / cornerCount : 0,
  };
}

/**
 * Generate plain-English impact feedback for the active car setup.
 */
function buildImpactNotes(setup: CarSetup, aero: AeroMetrics, lockupRisk: number): string[] {
  const notes: string[] = [];

  if (setup.rearWing >= 26) {
    notes.push('High rear wing plants the car through fast corners but costs straight-line top speed.');
  } else if (setup.rearWing <= 9) {
    notes.push('Low-drag rear wing boosts top speed on straights, leaving less rear stability in bends.');
  }

  if (aero.aeroBalancePct > 47.5) {
    notes.push('Aero balance is forward-biased (oversteer risk): great turn-in, lively rear on exit.');
  } else if (aero.aeroBalancePct < 41.5) {
    notes.push('Aero balance is rearward-biased (understeer risk): very stable, slower mid-corner rotation.');
  }

  if (lockupRisk > 0.35) {
    notes.push('Front brake balance is high—expect front wheel lockups in heavy braking zones.');
  }

  if (setup.trackWetness > 0.45 && (setup.compound === 'soft' || setup.compound === 'medium' || setup.compound === 'hard')) {
    notes.push('Slick tires on a wet track sharply cut grip. Switch to Intermediate or Full Wet.');
  } else if (setup.trackWetness < 0.15 && (setup.compound === 'intermediate' || setup.compound === 'wet')) {
    notes.push('Treaded wet tires on dry tarmac overheat and give up significant cornering pace.');
  }

  if (Math.abs(setup.tirePressure - 22) > 2.2) {
    notes.push(
      setup.tirePressure > 24.2
        ? 'High tire pressure shrinks the contact patch, reducing mechanical grip.'
        : 'Low tire pressure increases flex and rolling drag, lowering crispness.',
    );
  }

  if (notes.length === 0) {
    notes.push('Balanced baseline setup with neutral handling and healthy aero efficiency.');
  }

  return notes.slice(0, 3);
}

const BASELINE_PROFILE = solveLapProfile(BASELINE_SETUP, 45, 96, 0.08);

export function predictLap(setup: CarSetup, fuelKg = 45): LapPrediction {
  const spec = COMPOUNDS[setup.compound];
  const idealTemp = (spec.optimalTempMin + spec.optimalTempMax) * 0.5;
  const profile = solveLapProfile(setup, fuelKg, idealTemp, 0.08);
  const aero = computeAero(setup, 250);
  const lockupRisk = computeLockupRisk(setup);
  const gripFactor = computeTireGrip(setup, idealTemp, 0.08);

  return {
    lapTimeSec: profile.lapTimeSec,
    baselineLapTimeSec: BASELINE_PROFILE.lapTimeSec,
    deltaSec: profile.lapTimeSec - BASELINE_PROFILE.lapTimeSec,
    sectorTimes: profile.sectorTimes,
    topSpeedKmh: profile.topSpeedKmh,
    avgCornerSpeedKmh: profile.avgCornerSpeedKmh,
    aero,
    lockupRisk,
    gripFactor,
    impactNotes: buildImpactNotes(setup, aero, lockupRisk),
  };
}

export function formatLapTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(3)}`;
}

export function formatDelta(deltaSec: number): string {
  if (Math.abs(deltaSec) < 0.0005) return '0.000s';
  return `${deltaSec > 0 ? '+' : ''}${deltaSec.toFixed(3)}s`;
}
