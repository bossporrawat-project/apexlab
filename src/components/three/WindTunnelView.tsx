import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Wind } from 'lucide-react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { computeAero } from '../../sim/physics';
import type { CarSetup, WindTunnelCamera, WindTunnelMode } from '../../sim/types';
import { RaceCar } from './RaceCar';

interface WindTunnelViewProps {
  setup: CarSetup;
}

const CAMERA_PRESETS: Record<WindTunnelCamera, { label: string; pos: [number, number, number]; target: [number, number, number] }> = {
  side: { label: 'Side Profile', pos: [0, 1.35, 6.2], target: [0, 0.55, 0] },
  'front-34': { label: 'Front 3/4', pos: [4.8, 1.85, 4.3], target: [0, 0.45, 0] },
  'rear-34': { label: 'Rear Wake', pos: [-5.1, 2.0, 4.0], target: [-0.3, 0.55, 0] },
  top: { label: 'Top Flow', pos: [0, 7.6, 0.4], target: [0, 0.25, 0] },
};

function speedToColor(norm: number, out: THREE.Color): void {
  const t = Math.max(0, Math.min(1, norm));
  if (t < 0.35) {
    out.setRGB(0.18 + t * 0.6, 0.65 + t * 0.7, 0.98);
  } else if (t < 0.7) {
    const k = (t - 0.35) / 0.35;
    out.setRGB(0.2 + k * 0.75, 0.9 - k * 0.15, 0.9 - k * 0.7);
  } else {
    const k = (t - 0.7) / 0.3;
    out.setRGB(0.95, 0.75 - k * 0.55, 0.2 - k * 0.1);
  }
}

interface AirflowProps {
  setup: CarSetup;
  windSpeedKmh: number;
  mode: WindTunnelMode;
}

function AirflowParticles({ setup, windSpeedKmh, mode }: AirflowProps) {
  const count = mode === 'smoke' ? 420 : 280;
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorTmp = useMemo(() => new THREE.Color(), []);

  const particles = useMemo(() => {
    const arr = [];
    for (let i = 0; i < count; i++) {
      const laneZ = ((i % 14) - 6.5) * 0.18 + (Math.random() - 0.5) * 0.08;
      const layerY = 0.08 + ((Math.floor(i / 14) % 10) / 9) * 1.45;
      arr.push({
        x: (Math.random() - 0.5) * 9.6,
        baseY: layerY,
        baseZ: laneZ,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }, [count]);

  const fwNorm = setup.frontWing / 30;
  const rwNorm = setup.rearWing / 35;

  useFrame(({ clock }, delta) => {
    const inst = meshRef.current;
    if (!inst) return;
    const flowSpeed = (windSpeedKmh / 180) * 5.8;
    const time = clock.getElapsedTime();

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      p.x -= flowSpeed * Math.min(0.05, delta);
      if (p.x < -4.8) p.x = 4.8;

      let y = p.baseY;
      let z = p.baseZ;
      let localSpeedNorm = (windSpeedKmh - 60) / 280;

      // Deflect airflow over nose, cockpit, and rear wing
      const inSpan = Math.abs(z) < 1.15;
      if (inSpan && p.x < 2.5 && p.x > -2.6) {
        const bodyEnvelope = Math.exp(-Math.pow((p.x + 0.1) / 1.85, 2));
        if (y < 0.32) {
          // Under-floor acceleration (Venturi ground effect)
          localSpeedNorm += 0.24 * bodyEnvelope;
          y = Math.max(0.05, y - 0.04 * bodyEnvelope);
        } else {
          // Upwash over monocoque & halo
          const push = (0.38 + fwNorm * 0.12) * bodyEnvelope * Math.max(0.25, 1 - Math.abs(z));
          y += push;
          localSpeedNorm += 0.16 * bodyEnvelope;
        }
      }

      // Rear wing upwash & turbulent wake behind car
      if (inSpan && Math.abs(z) < 0.72 && p.x < -1.6 && p.x > -4.8) {
        const wakeDist = Math.abs(p.x + 1.6);
        const upwash = (0.22 + rwNorm * 0.42) * Math.exp(-wakeDist * 0.32);
        y += upwash;
        if (mode === 'smoke') {
          y += Math.sin(time * 9 + p.phase + wakeDist * 2.5) * 0.08 * (1 + rwNorm);
          z += Math.cos(time * 7 + p.phase) * 0.07;
        }
        localSpeedNorm -= 0.18 * rwNorm;
      }

      dummy.position.set(p.x, y, z);
      dummy.rotation.set(0, 0, 0);
      if (mode === 'streamlines') {
        const len = 0.28 + (windSpeedKmh / 340) * 0.42;
        dummy.scale.set(len, 0.018, 0.018);
      } else {
        const s = 0.055 + Math.sin(p.phase + time * 2) * 0.016;
        dummy.scale.set(s * 1.9, s, s);
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      speedToColor(localSpeedNorm, colorTmp);
      inst.setColorAt(i, colorTmp);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      {mode === 'streamlines' ? (
        <boxGeometry args={[1, 1, 1]} />
      ) : (
        <sphereGeometry args={[1, 8, 8]} />
      )}
      <meshBasicMaterial transparent opacity={mode === 'smoke' ? 0.36 : 0.78} depthWrite={false} />
    </instancedMesh>
  );
}

function ForceArrows({ setup, windSpeedKmh }: { setup: CarSetup; windSpeedKmh: number }) {
  const aero = computeAero(setup, windSpeedKmh);
  const frontLen = Math.max(0.35, Math.min(2.1, aero.frontDownforceKN * 0.13));
  const rearLen = Math.max(0.35, Math.min(2.3, aero.rearDownforceKN * 0.13));
  const dragLen = Math.max(0.35, Math.min(2.2, aero.dragKN * 0.25));

  return (
    <group>
      {/* Front Downforce Arrow */}
      <group position={[2.0, 0.75 + frontLen * 0.5, 0]}>
        <mesh>
          <cylinderGeometry args={[0.045, 0.045, frontLen, 12]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.85} />
        </mesh>
        <mesh position={[0, -frontLen * 0.5 - 0.12, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.12, 0.28, 12]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.85} />
        </mesh>
      </group>

      {/* Rear Downforce Arrow */}
      <group position={[-1.95, 1.25 + rearLen * 0.5, 0]}>
        <mesh>
          <cylinderGeometry args={[0.05, 0.05, rearLen, 12]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.85} />
        </mesh>
        <mesh position={[0, -rearLen * 0.5 - 0.12, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.13, 0.3, 12]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.85} />
        </mesh>
      </group>

      {/* Drag Arrow (pointing rearward along -X) */}
      <group position={[-2.6 - dragLen * 0.5, 0.72, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, dragLen, 12]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.95} />
        </mesh>
        <mesh position={[-dragLen * 0.5 - 0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <coneGeometry args={[0.13, 0.3, 12]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.95} />
        </mesh>
      </group>
    </group>
  );
}

function WindCameraRig({ preset }: { preset: WindTunnelCamera }) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const lastPreset = useRef<WindTunnelCamera>(preset);
  const goalPos = useRef<THREE.Vector3 | null>(null);
  const goalTarget = useRef<THREE.Vector3 | null>(null);

  if (preset !== lastPreset.current) {
    lastPreset.current = preset;
    goalPos.current = new THREE.Vector3(...CAMERA_PRESETS[preset].pos);
    goalTarget.current = new THREE.Vector3(...CAMERA_PRESETS[preset].target);
  }

  useFrame(({ camera }, delta) => {
    const controls = controlsRef.current;
    if (!controls || !goalPos.current || !goalTarget.current) return;
    const alpha = Math.min(1, delta * 5.2);
    camera.position.lerp(goalPos.current, alpha);
    controls.target.lerp(goalTarget.current, alpha);
    controls.update();
    if (camera.position.distanceTo(goalPos.current) < 0.04) {
      goalPos.current = null;
      goalTarget.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      minDistance={3}
      maxDistance={12}
      maxPolarAngle={Math.PI * 0.49}
      target={[0, 0.55, 0]}
      onStart={() => {
        goalPos.current = null;
        goalTarget.current = null;
      }}
    />
  );
}

export function WindTunnelView({ setup }: WindTunnelViewProps) {
  const [windSpeedKmh, setWindSpeedKmh] = useState(240);
  const [mode, setMode] = useState<WindTunnelMode>('streamlines');
  const [camPreset, setCamPreset] = useState<WindTunnelCamera>('front-34');

  const aero = computeAero(setup, windSpeedKmh);

  return (
    <div className="viewport-shell">
      <div className="viewport-hud-top">
        <div className="hud-badge">
          <Wind size={13} className="text-red" />
          <span>
            Wind Tunnel · <strong>{windSpeedKmh} km/h</strong>
          </span>
        </div>

        <div className="hud-actions">
          <div className="pill-group">
            <button
              type="button"
              className={`pill-btn ${mode === 'streamlines' ? 'active' : ''}`}
              onClick={() => setMode('streamlines')}
            >
              Streamlines
            </button>
            <button
              type="button"
              className={`pill-btn ${mode === 'smoke' ? 'active' : ''}`}
              onClick={() => setMode('smoke')}
            >
              Smoke
            </button>
          </div>
          <div className="pill-group">
            {(Object.keys(CAMERA_PRESETS) as WindTunnelCamera[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`pill-btn ${camPreset === key ? 'active' : ''}`}
                onClick={() => setCamPreset(key)}
              >
                {CAMERA_PRESETS[key].label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Aero metrics strip */}
      <div className="aero-overlay-card">
        <div className="aero-metric">
          <span className="aero-label">Downforce</span>
          <span className="aero-value text-sky">{aero.downforceKN.toFixed(2)} kN</span>
        </div>
        <div className="aero-metric">
          <span className="aero-label">Drag</span>
          <span className="aero-value text-red">{aero.dragKN.toFixed(2)} kN</span>
        </div>
        <div className="aero-metric">
          <span className="aero-label">Aero Balance</span>
          <span className="aero-value">{aero.aeroBalancePct.toFixed(1)}% F</span>
        </div>
        <div className="aero-metric">
          <span className="aero-label">L/D Ratio</span>
          <span className="aero-value">{aero.efficiency.toFixed(2)}</span>
        </div>
      </div>

      <Canvas shadows camera={{ position: [4.8, 1.85, 4.3], fov: 38 }} dpr={[1, 2]}>
        <color attach="background" args={['#0b0d12']} />
        <fog attach="fog" args={['#0b0d12', 9, 22]} />

        <ambientLight intensity={0.45} />
        <directionalLight position={[5, 8, 4]} intensity={2.2} castShadow />
        <directionalLight position={[-5, 3, -4]} intensity={0.9} color="#38bdf8" />

        {/* Rolling road belt */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
          <planeGeometry args={[14, 4.6]} />
          <meshStandardMaterial color="#171921" metalness={0.5} roughness={0.45} />
        </mesh>
        {/* Tunnel side frame rails */}
        <mesh position={[0, 0.04, 2.35]}>
          <boxGeometry args={[14, 0.08, 0.14]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>
        <mesh position={[0, 0.04, -2.35]}>
          <boxGeometry args={[14, 0.08, 0.14]} />
          <meshStandardMaterial color="#27272a" />
        </mesh>

        <RaceCar
          setup={setup}
          wheelSpinSpeed={(windSpeedKmh / 3.6) * 2.4}
          squatOffset={Math.min(0.04, (aero.downforceKN / 24) * 0.04)}
        />
        <AirflowParticles setup={setup} windSpeedKmh={windSpeedKmh} mode={mode} />
        <ForceArrows setup={setup} windSpeedKmh={windSpeedKmh} />
        <WindCameraRig preset={camPreset} />
      </Canvas>

      {/* Bottom wind speed control */}
      <div className="playback-bar">
        <div className="wind-slider-wrap">
          <span className="control-label-inline">Wind Speed</span>
          <input
            type="range"
            min={60}
            max={340}
            step={5}
            value={windSpeedKmh}
            onChange={(e) => setWindSpeedKmh(Number(e.target.value))}
          />
          <span className="mono-value">{windSpeedKmh} km/h</span>
        </div>
        <div className="legend-inline">
          <span className="legend-dot" style={{ background: '#38bdf8' }} /> Downforce
          <span className="legend-dot" style={{ background: '#ef4444', marginLeft: 10 }} /> Drag
        </div>
      </div>
    </div>
  );
}
