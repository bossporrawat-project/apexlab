import { useEffect, useMemo, useState } from 'react';
import { DEMO_STEPS, GuidedDemoOverlay } from './components/demo/GuidedDemoOverlay';
import { Header } from './components/layout/Header';
import { SetupPanel } from './components/layout/SetupPanel';
import { TelemetryCharts } from './components/layout/TelemetryCharts';
import { TelemetryPanel } from './components/layout/TelemetryPanel';
import { StrategyView } from './components/strategy/StrategyView';
import { CircuitView } from './components/three/CircuitView';
import { GarageView } from './components/three/GarageView';
import { WindTunnelView } from './components/three/WindTunnelView';
import { BASELINE_SETUP } from './sim/constants';
import { predictLap } from './sim/physics';
import { telemetryEngine } from './sim/telemetryEngine';
import type { CarSetup, TelemetrySnapshot, ViewId } from './sim/types';

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('garage');
  const [setup, setSetup] = useState<CarSetup>(BASELINE_SETUP);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(() => telemetryEngine.getSnapshot());
  const [demoIndex, setDemoIndex] = useState<number | null>(null);
  const [demoPaused, setDemoPaused] = useState(false);

  // Start single physics loop outside React state and subscribe at ~10 Hz
  useEffect(() => {
    telemetryEngine.start();
    const unsub = telemetryEngine.subscribe((snap) => setTelemetry(snap));
    return () => {
      unsub();
      telemetryEngine.stop();
    };
  }, []);

  // Push setup changes into the physics engine
  const handleSetupChange = (next: CarSetup) => {
    setSetup(next);
    telemetryEngine.setSetup(next);
  };

  const handleReset = () => {
    handleSetupChange({ ...BASELINE_SETUP });
  };

  // Guided Demo lifecycle
  const applyDemoStep = (idx: number) => {
    const step = DEMO_STEPS[idx];
    if (!step) {
      setDemoIndex(null);
      return;
    }
    setActiveView(step.view);
    if (step.applySetup) {
      setSetup((prev) => {
        const merged = { ...prev, ...step.applySetup };
        telemetryEngine.setSetup(merged);
        return merged;
      });
    }
  };

  const startDemo = () => {
    if (demoIndex !== null) {
      setDemoIndex(null);
      setDemoPaused(false);
      return;
    }
    setDemoPaused(false);
    setDemoIndex(0);
    applyDemoStep(0);
  };

  const advanceDemo = () => {
    if (demoIndex === null) return;
    if (demoIndex + 1 >= DEMO_STEPS.length) {
      setDemoIndex(null);
      setDemoPaused(false);
      return;
    }
    const next = demoIndex + 1;
    setDemoIndex(next);
    applyDemoStep(next);
  };

  useEffect(() => {
    if (demoIndex === null || demoPaused) return;
    const step = DEMO_STEPS[demoIndex];
    const timer = window.setTimeout(() => {
      advanceDemo();
    }, step.durationMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoIndex, demoPaused]);

  const prediction = useMemo(() => predictLap(setup, 45), [setup]);

  return (
    <div className="app-shell">
      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        onStartDemo={startDemo}
        demoActive={demoIndex !== null}
      />

      <main className="workspace-grid">
        <SetupPanel
          setup={setup}
          prediction={prediction}
          onChange={handleSetupChange}
          onReset={handleReset}
        />

        <div className="center-stage">
          <div className="center-view-area">
            {demoIndex !== null && (
              <GuidedDemoOverlay
                stepIndex={demoIndex}
                paused={demoPaused}
                onTogglePause={() => setDemoPaused((p) => !p)}
                onNext={advanceDemo}
                onStop={() => {
                  setDemoIndex(null);
                  setDemoPaused(false);
                }}
              />
            )}

            {activeView === 'garage' && <GarageView setup={setup} />}
            {activeView === 'circuit' && <CircuitView setup={setup} telemetry={telemetry} />}
            {activeView === 'wind-tunnel' && <WindTunnelView setup={setup} />}
            {activeView === 'strategy' && <StrategyView setup={setup} />}
          </div>

          <TelemetryCharts history={telemetry.history} />
        </div>

        <TelemetryPanel setup={setup} telemetry={telemetry} />
      </main>
    </div>
  );
}
