import { ChevronRight, Pause, Play, X } from 'lucide-react';
import type { CarSetup, ViewId } from '../../sim/types';

export interface DemoStep {
  view: ViewId;
  title: string;
  description: string;
  durationMs: number;
  applySetup?: Partial<CarSetup>;
}

export const DEMO_STEPS: DemoStep[] = [
  {
    view: 'garage',
    title: '1 · Garage Inspection',
    description: 'Inspect the Solstice Racing SR-26 in 3D. Click any wing, floor, sidepod, suspension, brake, or tire to learn its trade-off.',
    durationMs: 5500,
    applySetup: { frontWing: 15, rearWing: 18, compound: 'medium', trackWetness: 0 },
  },
  {
    view: 'circuit',
    title: '2 · High-Downforce Baseline Lap',
    description: 'Watch the car lap Vespera Grand Prix Circuit with live speed, gear, RPM, tire wear, fuel burn, and sector timing.',
    durationMs: 6500,
    applySetup: { frontWing: 24, rearWing: 30, compound: 'soft', trackWetness: 0 },
  },
  {
    view: 'wind-tunnel',
    title: '3 · Wind Tunnel & Aero Balance',
    description: 'High wing angles boost downforce (blue arrows) and drag (red arrow) with the square of speed.',
    durationMs: 6500,
    applySetup: { frontWing: 26, rearWing: 32, compound: 'soft', trackWetness: 0 },
  },
  {
    view: 'wind-tunnel',
    title: '4 · Low-Drag Straight-Line Trim',
    description: 'Trimming both wings drops drag sharply for higher top speed, shifting airflow flatter across the rear.',
    durationMs: 5500,
    applySetup: { frontWing: 8, rearWing: 7, compound: 'medium', trackWetness: 0 },
  },
  {
    view: 'strategy',
    title: '5 · Race Strategy & Weather Planner',
    description: 'Compare 1-stop vs 2-stop plans, adjust pit laps, test rain crossovers, and run the built-in optimizer.',
    durationMs: 7000,
    applySetup: { frontWing: 15, rearWing: 18, compound: 'medium', trackWetness: 0 },
  },
];

interface GuidedDemoOverlayProps {
  stepIndex: number;
  paused: boolean;
  onTogglePause: () => void;
  onNext: () => void;
  onStop: () => void;
}

export function GuidedDemoOverlay({
  stepIndex,
  paused,
  onTogglePause,
  onNext,
  onStop,
}: GuidedDemoOverlayProps) {
  const step = DEMO_STEPS[stepIndex];
  if (!step) return null;

  return (
    <div className="demo-banner">
      <div className="demo-banner-copy">
        <div className="demo-kicker">
          GUIDED DEMO · {stepIndex + 1} / {DEMO_STEPS.length}
        </div>
        <h4>{step.title}</h4>
        <p>{step.description}</p>
      </div>
      <div className="demo-banner-actions">
        <button type="button" className="btn-ghost" onClick={onTogglePause}>
          {paused ? <Play size={13} /> : <Pause size={13} />}
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" className="btn-primary-sm" onClick={onNext}>
          {stepIndex === DEMO_STEPS.length - 1 ? 'Finish' : 'Next'}
          <ChevronRight size={13} />
        </button>
        <button type="button" className="icon-btn" onClick={onStop} aria-label="Exit demo">
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
