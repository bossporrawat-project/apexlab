import type { CarPartId, CarPartInfo, CarSetup, CompoundSpec, StrategyPlan, TireCompound } from './types';

export const TEAM_NAME = 'Solstice Racing';
export const CHASSIS_NAME = 'SR-26';
export const CIRCUIT_NAME = 'Vespera Grand Prix Circuit';

export const BASELINE_SETUP: CarSetup = {
  frontWing: 15,
  rearWing: 18,
  suspensionStiffness: 6,
  brakeBalance: 58,
  tirePressure: 22.0,
  trackWetness: 0,
  compound: 'medium',
};

export const COMPOUNDS: Record<TireCompound, CompoundSpec> = {
  soft: {
    id: 'soft',
    label: 'Soft',
    shortLabel: 'S',
    color: '#ef4444',
    dryGrip: 1.12,
    wetGrip: 0.44,
    wearPerLap: 0.056,
    optimalTempMin: 92,
    optimalTempMax: 112,
    paceOffset: -1.15,
    description: 'Fastest peak grip on a dry track, ideal for qualifying or short stints, but wears and overheats quickly.',
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'M',
    color: '#eab308',
    dryGrip: 1.04,
    wetGrip: 0.48,
    wearPerLap: 0.032,
    optimalTempMin: 86,
    optimalTempMax: 108,
    paceOffset: 0,
    description: 'Balanced grip and durability. The reference compound for most dry race stints.',
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'H',
    color: '#e5e7eb',
    dryGrip: 0.96,
    wetGrip: 0.5,
    wearPerLap: 0.019,
    optimalTempMin: 82,
    optimalTempMax: 105,
    paceOffset: 0.95,
    description: 'Lower peak grip and slower warm-up, but built to survive long high-fuel stints with minimal degradation.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    shortLabel: 'I',
    color: '#22c55e',
    dryGrip: 0.84,
    wetGrip: 0.94,
    wearPerLap: 0.038,
    optimalTempMin: 62,
    optimalTempMax: 86,
    paceOffset: 2.35,
    description: 'Shallow tread grooves clear damp surface water. Best in light rain or a drying track.',
  },
  wet: {
    id: 'wet',
    label: 'Full Wet',
    shortLabel: 'W',
    color: '#3b82f6',
    dryGrip: 0.68,
    wetGrip: 0.88,
    wearPerLap: 0.044,
    optimalTempMin: 48,
    optimalTempMax: 74,
    paceOffset: 5.2,
    description: 'Deep tread channels displace standing water in heavy rain to prevent aquaplaning, but overheat on dry asphalt.',
  },
};

export const COMPOUND_LIST: TireCompound[] = ['soft', 'medium', 'hard', 'intermediate', 'wet'];

export const CAR_PARTS: Record<CarPartId, CarPartInfo> = {
  'front-wing': {
    id: 'front-wing',
    name: 'Front Wing',
    category: 'Aerodynamics',
    summary: 'The first aerodynamic surface to meet undisturbed air. Multi-element flaps push the nose downward for sharper turn-in and shape airflow toward the floor.',
    tradeoff: 'Higher angle boosts front grip and reduces understeer, but adds drag and shifts aero balance forward.',
    setupLink: 'Controlled by the Front Wing Angle slider (0°–30°).',
    cameraOffset: [3.8, 1.35, 3.0],
    lookAtOffset: [2.1, 0.25, 0],
  },
  'rear-wing': {
    id: 'rear-wing',
    name: 'Rear Wing',
    category: 'Aerodynamics',
    summary: 'A tall inverted airfoil mounted over the rear axle. It presses the rear tires into the track so the car can carry higher speed through medium and fast corners.',
    tradeoff: 'The biggest contributor to both downforce and drag. Steep angles plant the rear but cut straight-line top speed.',
    setupLink: 'Controlled by the Rear Wing Angle slider (0°–35°).',
    cameraOffset: [-4.1, 1.85, 2.9],
    lookAtOffset: [-2.05, 0.72, 0],
  },
  floor: {
    id: 'floor',
    name: 'Floor & Venturi Diffuser',
    category: 'Ground Effect',
    summary: 'Channels underneath the car accelerate airflow to create a low-pressure zone, sucking the chassis toward the tarmac with far less drag penalty than wings alone.',
    tradeoff: 'Sensitive to ride height and suspension stiffness; stiff settings keep the floor steady at high speed.',
    setupLink: 'Indirectly affected by Suspension Stiffness.',
    cameraOffset: [0.4, 0.85, 3.6],
    lookAtOffset: [0.0, 0.16, 0],
  },
  sidepods: {
    id: 'sidepods',
    name: 'Sidepods & Cooling Intakes',
    category: 'Thermal & Aero',
    summary: 'Sculpted bodywork housing radiators that cool the power unit and electronics while guiding clean air over the rear diffuser and floor edge.',
    tradeoff: 'Compact cooling inlets reduce drag, while larger openings protect engine temperatures on hot or slow tracks.',
    setupLink: 'Pairs with downforce levels to balance efficiency.',
    cameraOffset: [0.8, 1.45, 3.4],
    lookAtOffset: [-0.1, 0.48, 0.55],
  },
  suspension: {
    id: 'suspension',
    name: 'Pushrod Suspension',
    category: 'Chassis',
    summary: 'Carbon wishbones, springs, and dampers connecting the wheels to the monocoque. They control pitch during braking, roll in corners, and ride height over kerbs.',
    tradeoff: 'Stiffer suspension sharpens response and protects aero balance, but can skip over bumps and lose mechanical grip in the wet.',
    setupLink: 'Controlled by the Suspension Stiffness slider (1–10).',
    cameraOffset: [2.6, 1.45, 2.75],
    lookAtOffset: [1.45, 0.34, 0.55],
  },
  brakes: {
    id: 'brakes',
    name: 'Carbon-Ceramic Brakes',
    category: 'Braking System',
    summary: 'Lightweight carbon discs and ducts that convert kinetic energy into heat at up to 5G during heavy braking zones.',
    tradeoff: 'Too much front brake bias causes the front wheels to lock up before the rears, hurting turn-in and flat-spotting the tires.',
    setupLink: 'Controlled by the Brake Balance slider (50%–70% front).',
    cameraOffset: [2.5, 0.9, 2.1],
    lookAtOffset: [1.55, 0.35, 0.78],
  },
  tires: {
    id: 'tires',
    name: 'Slick / Treaded Tires',
    category: 'Contact Patch',
    summary: 'The only four points touching the track. Soft compounds grip hard and wear fast; intermediates and full wets add grooves to evacuate rain.',
    tradeoff: 'Every compound works inside a narrow temperature window. Cold or overheated tires—or incorrect pressure—cost significant grip.',
    setupLink: 'Controlled by Compound selector, Tire Pressure, and Track Wetness.',
    cameraOffset: [2.9, 1.05, 2.6],
    lookAtOffset: [1.55, 0.34, 0.88],
  },
};

export const CAR_PART_ORDER: CarPartId[] = [
  'front-wing',
  'rear-wing',
  'floor',
  'sidepods',
  'suspension',
  'brakes',
  'tires',
];

export const DEFAULT_STRATEGIES: StrategyPlan[] = [
  {
    id: 'strat-a',
    name: 'Plan A · Aggressive 2-Stop',
    color: '#ef4444',
    startCompound: 'soft',
    pitStops: [
      { lap: 15, nextCompound: 'medium' },
      { lap: 35, nextCompound: 'soft' },
    ],
  },
  {
    id: 'strat-b',
    name: 'Plan B · Classic 1-Stop',
    color: '#f59e0b',
    startCompound: 'medium',
    pitStops: [{ lap: 25, nextCompound: 'hard' }],
  },
  {
    id: 'strat-c',
    name: 'Plan C · Overcut 1-Stop',
    color: '#38bdf8',
    startCompound: 'hard',
    pitStops: [{ lap: 31, nextCompound: 'medium' }],
  },
];

export const FUEL_CAPACITY_KG = 100;
export const FUEL_BURN_PER_LAP_KG = 1.85;
export const BASE_CAR_MASS_KG = 798;
export const PIT_STOP_LOSS_SEC = 21.5;
