import { RotateCcw } from 'lucide-react';
import { BASELINE_SETUP, COMPOUND_LIST, COMPOUNDS } from '../../sim/constants';
import { formatDelta, formatLapTime } from '../../sim/physics';
import type { CarSetup, LapPrediction } from '../../sim/types';

interface SetupPanelProps {
  setup: CarSetup;
  prediction: LapPrediction;
  onChange: (next: CarSetup) => void;
  onReset: () => void;
}

interface SliderRowProps {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  hint: string;
  onChange: (v: number) => void;
}

function SliderRow({ label, valueText, min, max, step, value, hint, onChange }: SliderRowProps) {
  return (
    <div className="setup-control">
      <div className="setup-control-head">
        <span className="setup-label">{label}</span>
        <span className="setup-value">{valueText}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="setup-hint">{hint}</div>
    </div>
  );
}

export function SetupPanel({ setup, prediction, onChange, onReset }: SetupPanelProps) {
  const deltaClass =
    prediction.deltaSec < -0.02 ? 'fast' : prediction.deltaSec > 0.02 ? 'slow' : 'neutral';

  const isModified = JSON.stringify(setup) !== JSON.stringify(BASELINE_SETUP);

  return (
    <aside className="side-panel left-panel">
      <div className="panel-header">
        <h2>Car Setup</h2>
        <button
          type="button"
          className="btn-reset"
          onClick={onReset}
          disabled={!isModified}
          title="Reset to baseline setup"
        >
          <RotateCcw size={12} /> Reset
        </button>
      </div>

      {/* Predicted lap time hero */}
      <div className="prediction-box">
        <div className="prediction-label">Predicted Lap Time</div>
        <div className="prediction-time">{formatLapTime(prediction.lapTimeSec)}</div>
        <div className="prediction-meta">
          <span className={`delta-chip ${deltaClass}`}>{formatDelta(prediction.deltaSec)} vs baseline</span>
          <span className="top-speed-mini">{Math.round(prediction.topSpeedKmh)} km/h</span>
        </div>
      </div>

      {/* Tire Compound Selector */}
      <div className="setup-section">
        <div className="setup-section-title">Tire Compound</div>
        <div className="compound-grid">
          {COMPOUND_LIST.map((id) => {
            const c = COMPOUNDS[id];
            const active = setup.compound === id;
            return (
              <button
                key={id}
                type="button"
                className={`compound-btn ${active ? 'active' : ''}`}
                style={active ? { borderColor: c.color, boxShadow: `0 0 0 1px ${c.color}44` } : undefined}
                onClick={() => onChange({ ...setup, compound: id })}
                title={c.description}
              >
                <span className="compound-dot" style={{ background: c.color }} />
                <span>{c.shortLabel}</span>
              </button>
            );
          })}
        </div>
        <div className="setup-hint">{COMPOUNDS[setup.compound].label} — {COMPOUNDS[setup.compound].description}</div>
      </div>

      {/* Sliders */}
      <div className="setup-sliders">
        <SliderRow
          label="Front Wing"
          valueText={`${setup.frontWing}°`}
          min={0}
          max={30}
          step={1}
          value={setup.frontWing}
          hint="More angle = sharper turn-in + drag"
          onChange={(v) => onChange({ ...setup, frontWing: v })}
        />
        <SliderRow
          label="Rear Wing"
          valueText={`${setup.rearWing}°`}
          min={0}
          max={35}
          step={1}
          value={setup.rearWing}
          hint="More angle = corner grip, lower top speed"
          onChange={(v) => onChange({ ...setup, rearWing: v })}
        />
        <SliderRow
          label="Suspension Stiffness"
          valueText={`${setup.suspensionStiffness}/10`}
          min={1}
          max={10}
          step={1}
          value={setup.suspensionStiffness}
          hint="Stiffer stabilizes floor; softer helps in rain"
          onChange={(v) => onChange({ ...setup, suspensionStiffness: v })}
        />
        <SliderRow
          label="Brake Balance"
          valueText={`${setup.brakeBalance}% F`}
          min={50}
          max={70}
          step={1}
          value={setup.brakeBalance}
          hint="Above 62% front risks locking front tires"
          onChange={(v) => onChange({ ...setup, brakeBalance: v })}
        />
        <SliderRow
          label="Tire Pressure"
          valueText={`${setup.tirePressure.toFixed(1)} psi`}
          min={19}
          max={26}
          step={0.5}
          value={setup.tirePressure}
          hint="Optimal grip window around 22.0 psi"
          onChange={(v) => onChange({ ...setup, tirePressure: v })}
        />
        <SliderRow
          label="Track Wetness"
          valueText={`${Math.round(setup.trackWetness * 100)}%`}
          min={0}
          max={1}
          step={0.05}
          value={setup.trackWetness}
          hint="0% dry · 100% heavy standing water"
          onChange={(v) => onChange({ ...setup, trackWetness: v })}
        />
      </div>

      {/* Plain-English setup impact summary */}
      <div className="impact-box">
        <div className="setup-section-title">Setup Impact</div>
        <ul>
          {prediction.impactNotes.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
