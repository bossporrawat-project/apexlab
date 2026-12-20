import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CloudRain, Sparkles, Trophy } from 'lucide-react';
import { COMPOUND_LIST, COMPOUNDS, DEFAULT_STRATEGIES } from '../../sim/constants';
import { formatLapTime } from '../../sim/physics';
import {
  compareStrategies,
  getWeatherWetnessAtLap,
  optimizeStrategy,
  WEATHER_PRESETS,
} from '../../sim/strategy';
import type { CarSetup, StrategyPlan, TireCompound, WeatherPreset } from '../../sim/types';

interface StrategyViewProps {
  setup: CarSetup;
}

function formatRaceTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${s.toFixed(1).padStart(4, '0')}s`;
  return `${m}m ${s.toFixed(1).padStart(4, '0')}s`;
}

export function StrategyView({ setup }: StrategyViewProps) {
  const [totalLaps, setTotalLaps] = useState(50);
  const [weatherPreset, setWeatherPreset] = useState<WeatherPreset>('dry');
  const [plans, setPlans] = useState<StrategyPlan[]>(DEFAULT_STRATEGIES);
  const [optMessage, setOptMessage] = useState<string | null>(null);

  const results = useMemo(
    () => compareStrategies(plans, totalLaps, weatherPreset, setup),
    [plans, totalLaps, weatherPreset, setup],
  );

  const gapChartData = useMemo(() => {
    const rows = [];
    for (let lap = 1; lap <= totalLaps; lap++) {
      const row: Record<string, number> = { lap };
      for (const r of results) {
        row[r.planId] = Number(r.gapByLap[lap - 1].toFixed(2));
      }
      rows.push(row);
    }
    return rows;
  }, [results, totalLaps]);

  const weatherStrip = useMemo(() => {
    return Array.from({ length: totalLaps }, (_, i) => getWeatherWetnessAtLap(weatherPreset, i + 1, totalLaps));
  }, [weatherPreset, totalLaps]);

  const updatePlan = (planId: string, updater: (p: StrategyPlan) => StrategyPlan) => {
    setOptMessage(null);
    setPlans((prev) => prev.map((p) => (p.id === planId ? updater(p) : p)));
  };

  const setStopCount = (planId: string, count: 1 | 2) => {
    updatePlan(planId, (p) => {
      if (count === 1) {
        return {
          ...p,
          pitStops: [p.pitStops[0] ?? { lap: Math.floor(totalLaps * 0.5), nextCompound: 'hard' }],
        };
      }
      const firstLap = Math.min(Math.floor(totalLaps * 0.42), p.pitStops[0]?.lap ?? Math.floor(totalLaps * 0.32));
      const secondLap = Math.min(totalLaps - 4, Math.max(firstLap + 8, Math.floor(totalLaps * 0.68)));
      return {
        ...p,
        pitStops: [
          { lap: firstLap, nextCompound: p.pitStops[0]?.nextCompound ?? 'medium' },
          { lap: secondLap, nextCompound: p.pitStops[1]?.nextCompound ?? 'soft' },
        ],
      };
    });
  };

  const runOptimizer = (mode: 1 | 2 | 'auto') => {
    const best = optimizeStrategy(totalLaps, weatherPreset, setup, mode);
    setPlans((prev) => {
      const next = [...prev];
      next[2] = {
        ...best,
        id: prev[2].id,
        color: '#22c55e',
        name: `Plan C · ${best.name}`,
      };
      return next;
    });
    setOptMessage(
      `Applied ${best.name} to Plan C (pits on lap ${best.pitStops.map((s) => s.lap).join(', ')}).`,
    );
  };

  return (
    <div className="strategy-shell">
      {/* Top race conditions toolbar */}
      <div className="strategy-toolbar">
        <div className="strategy-control">
          <span className="control-label-inline">Race Distance</span>
          <input
            type="range"
            min={20}
            max={70}
            step={1}
            value={totalLaps}
            onChange={(e) => setTotalLaps(Number(e.target.value))}
          />
          <span className="mono-value">{totalLaps} laps</span>
        </div>

        <div className="pill-group">
          <CloudRain size={12} className="pill-icon" />
          {WEATHER_PRESETS.map((w) => (
            <button
              key={w.id}
              type="button"
              className={`pill-btn ${weatherPreset === w.id ? 'active' : ''}`}
              onClick={() => {
                setWeatherPreset(w.id);
                setOptMessage(null);
              }}
              title={w.summary}
            >
              {w.label}
            </button>
          ))}
        </div>

        <div className="optimizer-btns">
          <button type="button" className="btn-ghost" onClick={() => runOptimizer(1)}>
            Opt 1-Stop
          </button>
          <button type="button" className="btn-ghost" onClick={() => runOptimizer(2)}>
            Opt 2-Stop
          </button>
          <button type="button" className="btn-primary-sm" onClick={() => runOptimizer('auto')}>
            <Sparkles size={13} /> Auto Optimize
          </button>
        </div>
      </div>

      {/* Weather wetness timeline bar */}
      <div className="weather-timeline">
        <span className="weather-timeline-label">Weather</span>
        <div className="weather-bars">
          {weatherStrip.map((w, i) => (
            <div
              key={i}
              className="weather-bar-cell"
              title={`Lap ${i + 1}: ${Math.round(w * 100)}% wet`}
              style={{
                background:
                  w < 0.08
                    ? '#23262f'
                    : w < 0.45
                      ? `rgba(56, 189, 248, ${0.28 + w * 0.7})`
                      : `rgba(37, 99, 235, ${0.45 + w * 0.5})`,
              }}
            />
          ))}
        </div>
        <span className="weather-timeline-end">L{totalLaps}</span>
      </div>

      {optMessage && <div className="opt-toast">{optMessage}</div>}

      {/* 3 Strategy Cards */}
      <div className="strategy-grid">
        {plans.map((plan, idx) => {
          const res = results[idx];
          return (
            <div key={plan.id} className={`strategy-card ${res.isFastest ? 'fastest' : ''}`}>
              <div className="strategy-card-head">
                <div className="strategy-title-row">
                  <span className="swatch" style={{ background: plan.color }} />
                  <h4>{plan.name}</h4>
                </div>
                {res.isFastest && (
                  <span className="fastest-badge">
                    <Trophy size={11} /> Fastest
                  </span>
                )}
              </div>

              <div className="strategy-time-row">
                <span className="strategy-total">{formatRaceTime(res.totalTimeSec)}</span>
                <span className={`strategy-gap ${res.isFastest ? 'win' : ''}`}>
                  {res.isFastest ? 'Leader' : `+${res.gapToWinnerSec.toFixed(1)}s`}
                </span>
              </div>

              {/* Stint bar */}
              <div className="stint-bar">
                {res.compoundByLap.map((comp, i) => (
                  <div
                    key={i}
                    className="stint-cell"
                    title={`Lap ${i + 1}: ${COMPOUNDS[comp].label} (${formatLapTime(res.lapTimes[i])})`}
                    style={{
                      background: COMPOUNDS[comp].color,
                      borderRight: res.pitLaps.includes(i + 1) ? '2px solid #09090b' : undefined,
                    }}
                  />
                ))}
              </div>

              {/* Controls */}
              <div className="strategy-controls">
                <div className="mini-row">
                  <span>Start</span>
                  <div className="compound-dots">
                    {COMPOUND_LIST.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`compound-mini ${plan.startCompound === c ? 'active' : ''}`}
                        style={{ borderColor: plan.startCompound === c ? COMPOUNDS[c].color : undefined }}
                        onClick={() => updatePlan(plan.id, (p) => ({ ...p, startCompound: c }))}
                      >
                        {COMPOUNDS[c].shortLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mini-row">
                  <span>Stops</span>
                  <div className="pill-group">
                    <button
                      type="button"
                      className={`pill-btn ${plan.pitStops.length === 1 ? 'active' : ''}`}
                      onClick={() => setStopCount(plan.id, 1)}
                    >
                      1-Stop
                    </button>
                    <button
                      type="button"
                      className={`pill-btn ${plan.pitStops.length === 2 ? 'active' : ''}`}
                      onClick={() => setStopCount(plan.id, 2)}
                    >
                      2-Stop
                    </button>
                  </div>
                </div>

                {plan.pitStops.map((stop, sIdx) => (
                  <div key={sIdx} className="stop-editor">
                    <div className="mini-row">
                      <span>
                        Stop {sIdx + 1} · <strong>Lap {stop.lap}</strong>
                      </span>
                      <div className="compound-dots">
                        {COMPOUND_LIST.map((c: TireCompound) => (
                          <button
                            key={c}
                            type="button"
                            className={`compound-mini ${stop.nextCompound === c ? 'active' : ''}`}
                            style={{ borderColor: stop.nextCompound === c ? COMPOUNDS[c].color : undefined }}
                            onClick={() =>
                              updatePlan(plan.id, (p) => ({
                                ...p,
                                pitStops: p.pitStops.map((ps, j) => (j === sIdx ? { ...ps, nextCompound: c } : ps)),
                              }))
                            }
                          >
                            {COMPOUNDS[c].shortLabel}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="range"
                      min={sIdx === 0 ? 4 : Math.min(totalLaps - 3, plan.pitStops[0].lap + 4)}
                      max={sIdx === 0 && plan.pitStops.length === 2 ? Math.max(8, plan.pitStops[1].lap - 4) : totalLaps - 3}
                      value={Math.min(stop.lap, totalLaps - 3)}
                      onChange={(e) => {
                        const newLap = Number(e.target.value);
                        updatePlan(plan.id, (p) => ({
                          ...p,
                          pitStops: p.pitStops.map((ps, j) => (j === sIdx ? { ...ps, lap: newLap } : ps)),
                        }));
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Lap-by-lap gap chart */}
      <div className="strategy-chart-card">
        <div className="chart-title-row">
          <span>Gap to Fastest Strategy by Lap (seconds · lower is faster)</span>
          <div className="legend-inline">
            {plans.map((p) => (
              <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginLeft: 10 }}>
                <span className="legend-dot" style={{ background: p.color }} />
                {p.name.split('·')[0].trim()}
              </span>
            ))}
          </div>
        </div>
        <div style={{ width: '100%', height: 185 }}>
          <ResponsiveContainer>
            <LineChart data={gapChartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#232530" strokeDasharray="3 3" />
              <XAxis dataKey="lap" stroke="#71717a" fontSize={11} />
              <YAxis stroke="#71717a" fontSize={11} tickFormatter={(v) => `+${v}s`} />
              <Tooltip
                contentStyle={{ background: '#111217', border: '1px solid #2e313d', fontSize: 12 }}
                labelFormatter={(l) => `Lap ${l}`}
              />
              {plans.map((p) => (
                <Line
                  key={p.id}
                  type="monotone"
                  dataKey={p.id}
                  name={p.name}
                  stroke={p.color}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
