import { Box, Flag, GitBranch, PlayCircle, Wind } from 'lucide-react';
import { CHASSIS_NAME, TEAM_NAME } from '../../sim/constants';
import type { ViewId } from '../../sim/types';

interface HeaderProps {
  activeView: ViewId;
  onSelectView: (v: ViewId) => void;
  onStartDemo: () => void;
  demoActive: boolean;
}

const VIEWS: { id: ViewId; label: string; icon: typeof Box }[] = [
  { id: 'garage', label: 'Garage', icon: Box },
  { id: 'circuit', label: 'Circuit', icon: Flag },
  { id: 'wind-tunnel', label: 'Wind Tunnel', icon: Wind },
  { id: 'strategy', label: 'Strategy', icon: GitBranch },
];

export function Header({ activeView, onSelectView, onStartDemo, demoActive }: HeaderProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark">A</div>
        <div>
          <div className="brand-title">
            Apex<span>Lab</span>
          </div>
          <div className="brand-sub">
            {TEAM_NAME} · {CHASSIS_NAME}
          </div>
        </div>
        <span className="sim-badge" title="Simplified educational physics model — not real Formula 1 telemetry">
          SIMULATED DATA
        </span>
      </div>

      <nav className="view-tabs" aria-label="Simulator views">
        {VIEWS.map((v) => {
          const Icon = v.icon;
          return (
            <button
              key={v.id}
              type="button"
              className={`view-tab ${activeView === v.id ? 'active' : ''}`}
              onClick={() => onSelectView(v.id)}
            >
              <Icon size={14} />
              {v.label}
            </button>
          );
        })}
      </nav>

      <button
        type="button"
        className={`btn-demo ${demoActive ? 'active' : ''}`}
        onClick={onStartDemo}
      >
        <PlayCircle size={14} />
        {demoActive ? 'Demo Running' : 'Guided Demo'}
      </button>
    </header>
  );
}
