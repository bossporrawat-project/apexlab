import * as THREE from 'three';

export interface TrackSample {
  /** Index along the closed track */
  index: number;
  /** Normalized progress [0, 1) */
  t: number;
  /** Scaled real-world distance in meters from start/finish */
  distanceM: number;
  /** 3D position in scene coordinates */
  position: THREE.Vector3;
  /** Normalized forward tangent vector */
  tangent: THREE.Vector3;
  /** Heading yaw angle in radians (atan2(-z, x) for X-forward car) */
  headingRad: number;
  /** Signed curvature in 1/meters (real-world scale) */
  curvature: number;
  /** Unsigned curvature magnitude */
  absCurvature: number;
  /** Sector index 0, 1, or 2 */
  sector: 0 | 1 | 2;
  /** Display name for the current section/corner */
  cornerName: string;
}

/** Real-world equivalent lap length in meters */
export const TRACK_LENGTH_M = 5180;
/** Width of the asphalt ribbon in 3D scene units */
export const TRACK_WIDTH_UNITS = 11.5;

const SAMPLE_COUNT = 600;

/**
 * Fictional closed-loop circuit control points (in 3D scene units).
 * Car travels counter-clockwise / forward along +X at the start/finish straight.
 */
const CONTROL_POINTS: [number, number, number][] = [
  [-45, 0, 48],   // Start/finish straight entry
  [0, 0, 48],     // Start/finish line
  [55, 0, 48],    // Main straight braking zone
  [88, 0.2, 42],  // Turn 1 heavy right-to-left sweep entry
  [104, 0.4, 22], // Turn 1 apex (Vespera Hairpin)
  [92, 0.6, 2],   // Turn 2 exit
  [60, 0.8, 0],   // Short chute
  [36, 1.1, -14], // Turn 3 (S-Curve Entry)
  [22, 1.4, -38], // Turn 4 (Mid Esses)
  [44, 1.8, -62], // Turn 5 (Ridge Sweep)
  [28, 2.2, -88], // Turn 6 (North Apex)
  [-10, 1.9, -92],// Back straight start
  [-62, 1.2, -84],// Fast back straight
  [-98, 0.6, -64],// Turn 7 (West Hairpin entry)
  [-106, 0.4, -34],// Turn 7 apex
  [-78, 0.2, -16],// Turn 8 (Chicane left)
  [-68, 0.1, 10], // Turn 9 (Chicane right)
  [-86, 0, 32],   // Turn 10 (Final Sweep entry)
  [-74, 0, 47],   // Exit onto main straight
];

export const trackCurve = new THREE.CatmullRomCurve3(
  CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  true,
  'catmullrom',
  0.5,
);

const CURVE_LENGTH_UNITS = trackCurve.getLength();
export const UNITS_TO_METERS = TRACK_LENGTH_M / CURVE_LENGTH_UNITS;

function labelCorner(t: number): string {
  if (t < 0.085 || t > 0.94) return 'Main Straight';
  if (t < 0.17) return 'T1 · Vespera Bend';
  if (t < 0.24) return 'T2 · Switchback';
  if (t < 0.34) return 'T3–T4 · Horizon Esses';
  if (t < 0.47) return 'T5–T6 · Ridge Sweep';
  if (t < 0.63) return 'Back Straight';
  if (t < 0.72) return 'T7 · West Hairpin';
  if (t < 0.82) return 'T8–T9 · Quarry Chicane';
  return 'T10 · Final Curve';
}

function buildSamples(): TrackSample[] {
  const pts = trackCurve.getSpacedPoints(SAMPLE_COUNT);
  const rawSamples: TrackSample[] = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = pts[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const curr = pts[i];
    const next = pts[(i + 2) % SAMPLE_COUNT];

    const v1 = new THREE.Vector3().subVectors(curr, prev);
    const v2 = new THREE.Vector3().subVectors(next, curr);
    const tangent = new THREE.Vector3().subVectors(next, prev).normalize();

    const len1 = Math.max(v1.length(), 0.001);
    const len2 = Math.max(v2.length(), 0.001);
    const v1n = v1.clone().divideScalar(len1);
    const v2n = v2.clone().divideScalar(len2);

    // Signed curvature in XZ plane
    const crossY = v1n.x * v2n.z - v1n.z * v2n.x;
    const dsMeters = ((len1 + len2) * 0.5) * UNITS_TO_METERS;
    const curvature = Math.max(-0.045, Math.min(0.045, crossY / Math.max(dsMeters, 1)));

    const t = i / SAMPLE_COUNT;
    const sector: 0 | 1 | 2 = t < 0.333 ? 0 : t < 0.666 ? 1 : 2;

    rawSamples.push({
      index: i,
      t,
      distanceM: t * TRACK_LENGTH_M,
      position: curr.clone(),
      tangent,
      headingRad: Math.atan2(-tangent.z, tangent.x),
      curvature,
      absCurvature: Math.abs(curvature),
      sector,
      cornerName: labelCorner(t),
    });
  }

  // Smooth curvature slightly with a 3-pass box filter for clean speed profiles
  for (let pass = 0; pass < 3; pass++) {
    const copy = rawSamples.map((s) => s.curvature);
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const avg =
        copy[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT] * 0.25 +
        copy[i] * 0.5 +
        copy[(i + 1) % SAMPLE_COUNT] * 0.25;
      rawSamples[i].curvature = avg;
      rawSamples[i].absCurvature = Math.abs(avg);
    }
  }

  return rawSamples;
}

export const TRACK_SAMPLES: TrackSample[] = buildSamples();
export const SAMPLE_DS_METERS = TRACK_LENGTH_M / SAMPLE_COUNT;

export function sampleTrackAtDistance(distanceM: number): TrackSample {
  const wrapped = ((distanceM % TRACK_LENGTH_M) + TRACK_LENGTH_M) % TRACK_LENGTH_M;
  const f = (wrapped / TRACK_LENGTH_M) * SAMPLE_COUNT;
  const idx = Math.floor(f) % SAMPLE_COUNT;
  const nextIdx = (idx + 1) % SAMPLE_COUNT;
  const alpha = f - Math.floor(f);

  const a = TRACK_SAMPLES[idx];
  const b = TRACK_SAMPLES[nextIdx];

  const position = new THREE.Vector3().lerpVectors(a.position, b.position, alpha);
  const tangent = new THREE.Vector3().lerpVectors(a.tangent, b.tangent, alpha).normalize();

  return {
    index: idx,
    t: wrapped / TRACK_LENGTH_M,
    distanceM: wrapped,
    position,
    tangent,
    headingRad: Math.atan2(-tangent.z, tangent.x),
    curvature: a.curvature + (b.curvature - a.curvature) * alpha,
    absCurvature: a.absCurvature + (b.absCurvature - a.absCurvature) * alpha,
    sector: a.sector,
    cornerName: a.cornerName,
  };
}
