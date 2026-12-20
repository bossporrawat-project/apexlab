export type ViewId = 'garage' | 'circuit' | 'wind-tunnel' | 'strategy';

export type TireCompound = 'soft' | 'medium' | 'hard' | 'intermediate' | 'wet';

export type CarPartId =
  | 'front-wing'
  | 'rear-wing'
  | 'floor'
  | 'sidepods'
  | 'suspension'
  | 'brakes'
  | 'tires';

export type CameraMode = 'broadcast' | 'chase' | 'onboard' | 'top';

export type WindTunnelMode = 'streamlines' | 'smoke';

export type WindTunnelCamera = 'side' | 'front-34' | 'rear-34' | 'top';

export interface CarSetup {
  /** Front wing angle in degrees (0 - 30) */
  frontWing: number;
  /** Rear wing angle in degrees (0 - 35) */
  rearWing: number;
  /** Suspension stiffness 1 (soft) - 10 (stiff) */
  suspensionStiffness: number;
  /** Front brake balance percentage (50 - 70%) */
  brakeBalance: number;
  /** Tire pressure in psi (19 - 26) */
  tirePressure: number;
  /** Track wetness from 0 (bone dry) to 1 (heavy rain) */
  trackWetness: number;
  /** Active tire compound */
  compound: TireCompound;
}

export interface CompoundSpec {
  id: TireCompound;
  label: string;
  shortLabel: string;
  color: string;
  /** Base grip multiplier on dry track */
  dryGrip: number;
  /** Base grip multiplier on wet track */
  wetGrip: number;
  /** Wear rate per km at reference load */
  wearPerLap: number;
  /** Ideal operating temperature window (°C) */
  optimalTempMin: number;
  optimalTempMax: number;
  /** Peak lap-time pace offset (negative = faster) */
  paceOffset: number;
  description: string;
}

export interface CarPartInfo {
  id: CarPartId;
  name: string;
  category: string;
  summary: string;
  tradeoff: string;
  setupLink: string;
  /** Local bounding focus target for camera */
  cameraOffset: [number, number, number];
  lookAtOffset: [number, number, number];
}

export interface AeroMetrics {
  /** Total downforce in kN at given speed */
  downforceKN: number;
  /** Front downforce in kN */
  frontDownforceKN: number;
  /** Rear downforce in kN */
  rearDownforceKN: number;
  /** Aerodynamic drag in kN at given speed */
  dragKN: number;
  /** Percentage of downforce on front axle */
  aeroBalancePct: number;
  /** Lift-to-drag efficiency ratio (downforce / drag) */
  efficiency: number;
  /** Downforce coefficient Cl */
  cl: number;
  /** Drag coefficient Cd */
  cd: number;
  /** Theoretical top speed on longest straight (km/h) */
  topSpeedKmh: number;
}

export interface LapPrediction {
  lapTimeSec: number;
  baselineLapTimeSec: number;
  deltaSec: number;
  sectorTimes: [number, number, number];
  topSpeedKmh: number;
  avgCornerSpeedKmh: number;
  aero: AeroMetrics;
  lockupRisk: number; // 0..1
  gripFactor: number; // 0..1.2
  impactNotes: string[];
}

export interface TelemetryPoint {
  timeSec: number;
  distanceM: number;
  speedKmh: number;
  throttlePct: number;
  brakePct: number;
  tireTempAvg: number;
  tireTempFL: number;
  tireTempFR: number;
  tireTempRL: number;
  tireTempRR: number;
}

export interface TelemetrySnapshot {
  running: boolean;
  simSpeed: 1 | 2 | 4;
  lap: number;
  distanceM: number;
  lapProgress: number; // 0..1
  trackPosition: [number, number, number];
  trackTangent: [number, number, number];
  headingRad: number;
  speedKmh: number;
  rpm: number;
  gear: number;
  throttlePct: number;
  brakePct: number;
  longitudinalG: number;
  lateralG: number;
  tireTemps: { fl: number; fr: number; rl: number; rr: number };
  tireWear: { fl: number; fr: number; rl: number; rr: number };
  fuelKg: number;
  fuelCapacityKg: number;
  sectorIndex: 0 | 1 | 2;
  currentSectorTimeSec: number;
  lastSectorTimes: [number | null, number | null, number | null];
  currentLapTimeSec: number;
  lastLapTimeSec: number | null;
  bestLapTimeSec: number | null;
  frontLockup: boolean;
  cornerName: string;
  history: TelemetryPoint[];
  /** Wheel spin cumulative radians */
  wheelAngleRad: number;
  /** Dynamic aero metrics at current speed */
  aero: AeroMetrics;
}

export interface StrategyStint {
  compound: TireCompound;
  /** Lap on which this stint ends (inclusive) — for final stint equals totalLaps */
  endLap: number;
}

export interface StrategyPlan {
  id: string;
  name: string;
  color: string;
  startCompound: TireCompound;
  pitStops: { lap: number; nextCompound: TireCompound }[];
}

export type WeatherPreset = 'dry' | 'light-rain' | 'mixed' | 'wet-to-dry';

export interface StrategyResult {
  planId: string;
  name: string;
  color: string;
  totalTimeSec: number;
  gapToWinnerSec: number;
  pitCount: number;
  isFastest: boolean;
  lapTimes: number[];
  cumulativeTimes: number[];
  gapByLap: number[];
  compoundByLap: TireCompound[];
  wearByLap: number[];
  pitLaps: number[];
}
