import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import type { TelemetryPoint } from '../../sim/types';

interface TelemetryChartsProps {
  history: TelemetryPoint[];
}

export function TelemetryCharts({ history }: TelemetryChartsProps) {
  return (
    <section className="bottom-charts" aria-label="Live telemetry graphs">
      {/* Speed Trace */}
      <div className="mini-chart-card">
        <div className="mini-chart-title">
          <span>Speed (km/h)</span>
          <span className="dot-label" style={{ color: '#f8fafc' }}>
            ● km/h
          </span>
        </div>
        <div className="mini-chart-body">
          <ResponsiveContainer>
            <AreaChart data={history} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="#20222b" vertical={false} />
              <XAxis dataKey="timeSec" hide />
              <YAxis domain={[0, 340]} stroke="#52525b" fontSize={10} ticks={[0, 150, 300]} />
              <Area
                type="monotone"
                dataKey="speedKmh"
                stroke="#f8fafc"
                fill="rgba(248,250,252,0.12)"
                strokeWidth={1.8}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Throttle & Brake */}
      <div className="mini-chart-card">
        <div className="mini-chart-title">
          <span>Throttle & Brake (%)</span>
          <span className="dot-label">
            <span style={{ color: '#22c55e' }}>● Thr</span>{' '}
            <span style={{ color: '#ef4444' }}>● Brk</span>
          </span>
        </div>
        <div className="mini-chart-body">
          <ResponsiveContainer>
            <LineChart data={history} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="#20222b" vertical={false} />
              <XAxis dataKey="timeSec" hide />
              <YAxis domain={[0, 100]} stroke="#52525b" fontSize={10} ticks={[0, 50, 100]} />
              <Line type="monotone" dataKey="throttlePct" stroke="#22c55e" strokeWidth={1.6} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="brakePct" stroke="#ef4444" strokeWidth={1.6} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Tire Temperatures */}
      <div className="mini-chart-card">
        <div className="mini-chart-title">
          <span>Tire Temperatures (°C)</span>
          <span className="dot-label">
            <span style={{ color: '#f59e0b' }}>● FL</span>{' '}
            <span style={{ color: '#38bdf8' }}>● RL</span>
          </span>
        </div>
        <div className="mini-chart-body">
          <ResponsiveContainer>
            <LineChart data={history} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="#20222b" vertical={false} />
              <XAxis dataKey="timeSec" hide />
              <YAxis domain={[50, 130]} stroke="#52525b" fontSize={10} ticks={[60, 95, 125]} />
              <Line type="monotone" dataKey="tireTempFL" stroke="#f59e0b" strokeWidth={1.6} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="tireTempRL" stroke="#38bdf8" strokeWidth={1.6} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
