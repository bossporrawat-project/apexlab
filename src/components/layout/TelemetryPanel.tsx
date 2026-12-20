import { AlertTriangle, Fuel } from 'lucide-react';
import { COMPOUNDS } from '../../sim/constants';
import { formatLapTime } from '../../sim/physics';
import type { CarSetup, TelemetrySnapshot } from '../../sim/types';

interface TelemetryPanelProps {
  setup: CarSetup;
  telemetry: TelemetrySnapshot;
}

function getTempColor(temp: number, min: number, max: number): string {
  if (temp < min - 5) return '#38bdf8'; // Cold
  if (temp > max + 6) return '#ef4444'; // Overheating
  if (temp > max) return '#f97316';     // Warm
  return '#22c55e';                     // Optimal
}

export function TelemetryPanel({ setup, telemetry }: TelemetryPanelProps) {
  const spec = COMPOUNDS[setup.compound];
  const rpmPct = Math.max(0, Math.min(100, ((telemetry.rpm - 7500) / 5500) * 100));
  const fuelPct = Math.max(0, Math.min(100, (telemetry.fuelKg / telemetry.fuelCapacityKg) * 100));

  const corners: { label: string; temp: number; wear: number }[] = [
    { label: 'FL', temp: telemetry.tireTemps.fl, wear: telemetry.tireWear.fl },
    { label: 'FR', temp: telemetry.tireTemps.fr, wear: telemetry.tireWear.fr },
    { label: 'RL', temp: telemetry.tireTemps.rl, wear: telemetry.tireWear.rl },
    { label: 'RR', temp: telemetry.tireTemps.rr, wear: telemetry.tireWear.rr },
  ];

  return (
    <aside className="side-panel right-panel">
      <div className="panel-header">
        <h2>Live Telemetry</h2>
        <span className="lap-chip">Lap {telemetry.lap}</span>
      </div>

      {/* Speed / Gear / RPM hero */}
      <div className="speed-hero">
        <div className="speed-main">
          <span className="speed-num">{Math.round(telemetry.speedKmh)}</span>
          <span className="speed-unit">km/h</span>
        </div>
        <div className="gear-box">
          <span className="gear-label">GEAR</span>
          <span className="gear-num">{telemetry.gear}</span>
        </div>
      </div>

      <div className="rpm-wrap">
        <div className="rpm-bar-track">
          <div
            className="rpm-bar-fill"
            style={{
              width: `${rpmPct}%`,
              background: rpmPct > 86 ? '#ef4444' : rpmPct > 65 ? '#f59e0b' : '#22c55e',
            }}
          />
        </div>
        <div className="rpm-meta">
          <span>RPM</span>
          <span className="mono-value">{telemetry.rpm.toLocaleString()}</span>
        </div>
      </div>

      {telemetry.frontLockup && (
        <div className="lockup-alert">
          <AlertTriangle size={13} /> FRONT LOCKUP — Reduce front brake bias
        </div>
      )}

      {/* Throttle / Brake / Accel */}
      <div className="pedal-section">
        <div className="pedal-row">
          <span>Throttle</span>
          <div className="pedal-track">
            <div className="pedal-fill throttle" style={{ width: `${telemetry.throttlePct}%` }} />
          </div>
          <span className="mono-value">{Math.round(telemetry.throttlePct)}%</span>
        </div>
        <div className="pedal-row">
          <span>Brake</span>
          <div className="pedal-track">
            <div className="pedal-fill brake" style={{ width: `${telemetry.brakePct}%` }} />
          </div>
          <span className="mono-value">{Math.round(telemetry.brakePct)}%</span>
        </div>
        <div className="g-grid">
          <div className="g-card">
            <span className="g-label">Long G</span>
            <span className="g-val">{telemetry.longitudinalG >= 0 ? '+' : ''}{telemetry.longitudinalG.toFixed(1)}G</span>
          </div>
          <div className="g-card">
            <span className="g-label">Lat G</span>
            <span className="g-val">{Math.abs(telemetry.lateralG).toFixed(1)}G</span>
          </div>
        </div>
      </div>

      {/* Tire Temp & Wear Matrix */}
      <div className="setup-section">
        <div className="setup-section-title">
          Tires · {spec.label} ({spec.optimalTempMin}–{spec.optimalTempMax}°C)
        </div>
        <div className="tire-grid">
          {corners.map((t) => {
            const tempColor = getTempColor(t.temp, spec.optimalTempMin, spec.optimalTempMax);
            const lifePct = Math.round((1 - t.wear) * 100);
            return (
              <div key={t.label} className="tire-cell" style={{ borderColor: `${tempColor}55` }}>
                <div className="tire-cell-head">
                  <span className="tire-pos">{t.label}</span>
                  <span className="tire-temp" style={{ color: tempColor }}>
                    {Math.round(t.temp)}°C
                  </span>
                </div>
                <div className="wear-track">
                  <div
                    className="wear-fill"
                    style={{
                      width: `${lifePct}%`,
                      background: lifePct < 30 ? '#ef4444' : lifePct < 55 ? '#f59e0b' : '#e5e7eb',
                    }}
                  />
                </div>
                <div className="tire-life">Life {lifePct}%</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Fuel */}
      <div className="fuel-box">
        <div className="fuel-head">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Fuel size={12} /> Fuel Load
          </span>
          <span className="mono-value">{telemetry.fuelKg.toFixed(1)} kg</span>
        </div>
        <div className="wear-track">
          <div className="wear-fill" style={{ width: `${fuelPct}%`, background: '#38bdf8' }} />
        </div>
      </div>

      {/* Lap & Sector Times */}
      <div className="timing-box">
        <div className="timing-row">
          <span>Current Lap</span>
          <span className="mono-value">{formatLapTime(telemetry.currentLapTimeSec)}</span>
        </div>
        <div className="timing-row">
          <span>Last Lap</span>
          <span className="mono-value">{formatLapTime(telemetry.lastLapTimeSec)}</span>
        </div>
        <div className="timing-row">
          <span>Best Lap</span>
          <span className="mono-value text-green">{formatLapTime(telemetry.bestLapTimeSec)}</span>
        </div>
        <div className="sector-mini-grid">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`sector-mini ${telemetry.sectorIndex === i ? 'active' : ''}`}>
              <span>S{i + 1}</span>
              <span>
                {telemetry.lastSectorTimes[i] !== null
                  ? telemetry.lastSectorTimes[i]!.toFixed(2)
                  : telemetry.sectorIndex === i
                    ? telemetry.currentSectorTimeSec.toFixed(1)
                    : '--'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
