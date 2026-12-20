import { BASELINE_SETUP, COMPOUNDS, FUEL_BURN_PER_LAP_KG, PIT_STOP_LOSS_SEC } from './constants';
import { computeTireGrip, predictLap } from './physics';
import type { CarSetup, StrategyPlan, StrategyResult, TireCompound, WeatherPreset } from './types';

/**
 * Returns track wetness (0..1) on a given lap for the chosen weather timeline.
 */
export function getWeatherWetnessAtLap(
  preset: WeatherPreset,
  lap: number,
  totalLaps: number,
): number {
  const frac = lap / Math.max(1, totalLaps);
  switch (preset) {
    case 'dry':
      return 0;
    case 'light-rain':
      return Math.min(0.45, 0.25 + Math.sin(frac * Math.PI) * 0.2);
    case 'mixed':
      if (frac < 0.34) return 0;
      if (frac < 0.5) return ((frac - 0.34) / 0.16) * 0.72;
      if (frac < 0.78) return 0.72 + Math.sin((frac - 0.5) * Math.PI * 2) * 0.12;
      return Math.max(0.15, 0.72 - ((frac - 0.78) / 0.22) * 0.55);
    case 'wet-to-dry':
      if (frac < 0.28) return 0.85;
      if (frac < 0.65) return Math.max(0, 0.85 * (1 - (frac - 0.28) / 0.37));
      return 0;
  }
}

export const WEATHER_PRESETS: { id: WeatherPreset; label: string; summary: string }[] = [
  { id: 'dry', label: 'Dry', summary: 'Bone dry track all race.' },
  { id: 'light-rain', label: 'Light Rain', summary: 'Damp asphalt favors Intermediates.' },
  { id: 'mixed', label: 'Mid-Race Rain', summary: 'Starts dry, heavy shower at ~35%, dries late.' },
  { id: 'wet-to-dry', label: 'Wet → Dry', summary: 'Heavy rain clearing around mid-distance.' },
];

export function simulateStrategy(
  plan: StrategyPlan,
  totalLaps: number,
  weatherPreset: WeatherPreset,
  baseSetup: CarSetup = BASELINE_SETUP,
): StrategyResult {
  const sortedStops = [...plan.pitStops]
    .filter((s) => s.lap > 1 && s.lap < totalLaps)
    .sort((a, b) => a.lap - b.lap);

  const stopMap = new Map<number, TireCompound>();
  for (const s of sortedStops) stopMap.set(s.lap, s.nextCompound);

  // Use the current car setup's baseline pace delta (normalized to dry Medium)
  const setupRef = predictLap({ ...baseSetup, compound: 'medium', trackWetness: 0 }, 45);
  const baseDryLapSec = setupRef.lapTimeSec;

  const lapTimes: number[] = [];
  const cumulativeTimes: number[] = [];
  const compoundByLap: TireCompound[] = [];
  const wearByLap: number[] = [];
  const pitLaps: number[] = [];

  let compound: TireCompound = plan.startCompound;
  let wear = 0.04;
  let totalTime = 0;

  for (let lap = 1; lap <= totalLaps; lap++) {
    const wetness = getWeatherWetnessAtLap(weatherPreset, lap, totalLaps);
    const fuelKg = Math.max(2, (totalLaps - lap) * FUEL_BURN_PER_LAP_KG);
    const spec = COMPOUNDS[compound];

    // Weight penalty: ~0.032s per kg of fuel relative to 45kg reference
    const fuelEffect = (fuelKg - 45) * 0.032;

    // Evaluate tire grip under current wetness and wear
    const dryRefGrip = computeTireGrip({ ...baseSetup, compound: 'medium', trackWetness: 0 }, 96, 0.04);
    const tempApprox =
      wetness < 0.15 && (compound === 'intermediate' || compound === 'wet')
        ? spec.optimalTempMax + 26
        : (spec.optimalTempMin + spec.optimalTempMax) * 0.5;
    const currentGrip = computeTireGrip({ ...baseSetup, compound, trackWetness: wetness }, tempApprox, wear);

    // Convert grip delta to lap time penalty/bonus (bounded for readability)
    const gripDeltaSec = (dryRefGrip - currentGrip) * 26.5;

    // Pit stop loss if pitting at end of this lap
    const isPit = stopMap.has(lap);
    const pitLoss = isPit ? PIT_STOP_LOSS_SEC : 0;

    // Rain overall slowdown even on right tires
    const weatherSlowdown = wetness * 6.8;

    const lapTime = Math.max(
      68,
      baseDryLapSec + spec.paceOffset * 0.35 + fuelEffect + gripDeltaSec + weatherSlowdown + pitLoss,
    );

    totalTime += lapTime;
    lapTimes.push(lapTime);
    cumulativeTimes.push(totalTime);
    compoundByLap.push(compound);
    wearByLap.push(Math.min(1, wear));

    // Advance wear (slicks wear less in rain; wets overheat & shred on dry)
    let wearRate = spec.wearPerLap;
    if ((compound === 'intermediate' || compound === 'wet') && wetness < 0.15) {
      wearRate *= 2.1;
    } else if (wetness > 0.35 && (compound === 'soft' || compound === 'medium' || compound === 'hard')) {
      wearRate *= 0.85;
    }
    wear = Math.min(1, wear + wearRate);

    if (isPit) {
      pitLaps.push(lap);
      compound = stopMap.get(lap)!;
      wear = 0.02;
    }
  }

  return {
    planId: plan.id,
    name: plan.name,
    color: plan.color,
    totalTimeSec: totalTime,
    gapToWinnerSec: 0,
    pitCount: pitLaps.length,
    isFastest: false,
    lapTimes,
    cumulativeTimes,
    gapByLap: new Array(totalLaps).fill(0),
    compoundByLap,
    wearByLap,
    pitLaps,
  };
}

export function compareStrategies(
  plans: StrategyPlan[],
  totalLaps: number,
  weatherPreset: WeatherPreset,
  baseSetup: CarSetup = BASELINE_SETUP,
): StrategyResult[] {
  const results = plans.map((p) => simulateStrategy(p, totalLaps, weatherPreset, baseSetup));
  if (results.length === 0) return results;

  let winnerIdx = 0;
  for (let i = 1; i < results.length; i++) {
    if (results[i].totalTimeSec < results[winnerIdx].totalTimeSec) winnerIdx = i;
  }

  const winner = results[winnerIdx];
  return results.map((res, idx) => ({
    ...res,
    isFastest: idx === winnerIdx,
    gapToWinnerSec: res.totalTimeSec - winner.totalTimeSec,
    gapByLap: res.cumulativeTimes.map((t, lapIdx) => t - winner.cumulativeTimes[lapIdx]),
  }));
}

/**
 * Search 1-stop and 2-stop plans to find the fastest strategy for the selected weather & distance.
 */
export function optimizeStrategy(
  totalLaps: number,
  weatherPreset: WeatherPreset,
  baseSetup: CarSetup = BASELINE_SETUP,
  targetStops: 1 | 2 | 'auto' = 'auto',
): StrategyPlan {
  const dryCompounds: TireCompound[] = ['soft', 'medium', 'hard'];
  const wetCompounds: TireCompound[] = ['intermediate', 'wet'];

  const startWet = getWeatherWetnessAtLap(weatherPreset, 1, totalLaps);
  const startPool: TireCompound[] = startWet > 0.5 ? wetCompounds : startWet > 0.15 ? ['intermediate', 'medium'] : dryCompounds;

  let bestPlan: StrategyPlan = {
    id: 'opt',
    name: 'Optimized Plan',
    color: '#22c55e',
    startCompound: startPool[0],
    pitStops: [{ lap: Math.floor(totalLaps * 0.5), nextCompound: 'hard' }],
  };
  let bestTime = Number.POSITIVE_INFINITY;

  const evalCandidate = (plan: StrategyPlan) => {
    const res = simulateStrategy(plan, totalLaps, weatherPreset, baseSetup);
    if (res.totalTimeSec < bestTime) {
      bestTime = res.totalTimeSec;
      bestPlan = plan;
    }
  };

  // Search 1-stop plans
  if (targetStops === 1 || targetStops === 'auto') {
    for (const c1 of startPool) {
      const stopStep = Math.max(2, Math.floor(totalLaps / 14));
      for (let p1 = Math.max(6, Math.floor(totalLaps * 0.18)); p1 <= totalLaps - 6; p1 += stopStep) {
        const midWet = getWeatherWetnessAtLap(weatherPreset, p1 + 3, totalLaps);
        const c2Pool: TireCompound[] = midWet > 0.55 ? wetCompounds : midWet > 0.15 ? ['intermediate', 'soft', 'medium'] : dryCompounds;
        for (const c2 of c2Pool) {
          evalCandidate({
            id: 'opt-1',
            name: `Optimized 1-Stop (${COMPOUNDS[c1].shortLabel}→${COMPOUNDS[c2].shortLabel})`,
            color: '#22c55e',
            startCompound: c1,
            pitStops: [{ lap: p1, nextCompound: c2 }],
          });
        }
      }
    }
  }

  // Search 2-stop plans
  if (targetStops === 2 || targetStops === 'auto') {
    const step = Math.max(3, Math.floor(totalLaps / 10));
    for (const c1 of startPool) {
      for (let p1 = Math.max(6, Math.floor(totalLaps * 0.18)); p1 <= Math.floor(totalLaps * 0.52); p1 += step) {
        const wet1 = getWeatherWetnessAtLap(weatherPreset, p1 + 2, totalLaps);
        const c2Pool: TireCompound[] = wet1 > 0.55 ? wetCompounds : wet1 > 0.15 ? ['intermediate', 'medium'] : dryCompounds;
        for (const c2 of c2Pool) {
          for (let p2 = p1 + Math.max(7, Math.floor(totalLaps * 0.18)); p2 <= totalLaps - 5; p2 += step) {
            const wet2 = getWeatherWetnessAtLap(weatherPreset, p2 + 2, totalLaps);
            const c3Pool: TireCompound[] = wet2 > 0.55 ? wetCompounds : wet2 > 0.15 ? ['intermediate', 'soft'] : dryCompounds;
            for (const c3 of c3Pool) {
              evalCandidate({
                id: 'opt-2',
                name: `Optimized 2-Stop (${COMPOUNDS[c1].shortLabel}→${COMPOUNDS[c2].shortLabel}→${COMPOUNDS[c3].shortLabel})`,
                color: '#22c55e',
                startCompound: c1,
                pitStops: [
                  { lap: p1, nextCompound: c2 },
                  { lap: p2, nextCompound: c3 },
                ],
              });
            }
          }
        }
      }
    }
  }

  return bestPlan;
}
