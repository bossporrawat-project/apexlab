import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Pause, Play, RotateCcw, Video } from 'lucide-react';
import * as THREE from 'three';
import { CIRCUIT_NAME } from '../../sim/constants';
import { telemetryEngine } from '../../sim/telemetryEngine';
import { TRACK_SAMPLES, TRACK_WIDTH_UNITS } from '../../sim/track';
import type { CameraMode, CarSetup, TelemetrySnapshot } from '../../sim/types';
import { RaceCar } from './RaceCar';

interface CircuitViewProps {
  setup: CarSetup;
  telemetry: TelemetrySnapshot;
}

function buildRibbonGeometry(width: number, yOffset = 0, edgeShift = 0): THREE.BufferGeometry {
  const n = TRACK_SAMPLES.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= n; i++) {
    const s = TRACK_SAMPLES[i % n];
    const right = new THREE.Vector3().crossVectors(s.tangent, up).normalize();
    const center = s.position.clone().addScaledVector(right, edgeShift);
    const leftPt = center.clone().addScaledVector(right, -width * 0.5);
    const rightPt = center.clone().addScaledVector(right, width * 0.5);

    positions.push(leftPt.x, leftPt.y + yOffset, leftPt.z);
    positions.push(rightPt.x, rightPt.y + yOffset, rightPt.z);
    uvs.push(0, i / 10);
    uvs.push(1, i / 10);

    if (i < n) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function TrackMesh({ wetness }: { wetness: number }) {
  const { roadGeo, runoffGeo, leftEdgeGeo, rightEdgeGeo } = useMemo(() => {
    return {
      roadGeo: buildRibbonGeometry(TRACK_WIDTH_UNITS, 0.02, 0),
      runoffGeo: buildRibbonGeometry(TRACK_WIDTH_UNITS + 6.5, -0.04, 0),
      leftEdgeGeo: buildRibbonGeometry(0.55, 0.045, -(TRACK_WIDTH_UNITS * 0.5 + 0.1)),
      rightEdgeGeo: buildRibbonGeometry(0.55, 0.045, TRACK_WIDTH_UNITS * 0.5 + 0.1),
    };
  }, []);

  const startSample = TRACK_SAMPLES[0];
  const startYaw = startSample.headingRad;

  // Kerb blocks along high-curvature apexes
  const kerbBlocks = useMemo(() => {
    const blocks: { pos: [number, number, number]; yaw: number; color: string }[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < TRACK_SAMPLES.length; i += 2) {
      const s = TRACK_SAMPLES[i];
      if (s.absCurvature < 0.0085) continue;
      const side = s.curvature > 0 ? 1 : -1;
      const right = new THREE.Vector3().crossVectors(s.tangent, up).normalize();
      const pos = s.position.clone().addScaledVector(right, side * (TRACK_WIDTH_UNITS * 0.5 + 0.45));
      blocks.push({
        pos: [pos.x, pos.y + 0.06, pos.z],
        yaw: s.headingRad,
        color: i % 4 === 0 ? '#dc2626' : '#f1f5f9',
      });
    }
    return blocks;
  }, []);

  // Subtle wet track reflections
  const asphaltRoughness = Math.max(0.22, 0.85 - wetness * 0.62);
  const asphaltMetalness = 0.08 + wetness * 0.45;

  return (
    <group>
      {/* Terrain floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.25, -20]} receiveShadow>
        <planeGeometry args={[420, 420]} />
        <meshStandardMaterial color="#12141a" roughness={0.95} />
      </mesh>

      {/* Runoff shoulder */}
      <mesh geometry={runoffGeo} receiveShadow>
        <meshStandardMaterial color="#1d2028" roughness={0.92} />
      </mesh>

      {/* Main asphalt */}
      <mesh geometry={roadGeo} receiveShadow>
        <meshStandardMaterial
          color={wetness > 0.35 ? '#1c202a' : '#252730'}
          roughness={asphaltRoughness}
          metalness={asphaltMetalness}
        />
      </mesh>

      {/* White/Red boundary lines */}
      <mesh geometry={leftEdgeGeo}>
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
      </mesh>
      <mesh geometry={rightEdgeGeo}>
        <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
      </mesh>

      {/* Apex kerbs */}
      {kerbBlocks.map((k, idx) => (
        <mesh key={idx} position={k.pos} rotation={[0, k.yaw, 0]}>
          <boxGeometry args={[2.1, 0.09, 0.75]} />
          <meshStandardMaterial color={k.color} roughness={0.55} />
        </mesh>
      ))}

      {/* Start / Finish Gantry & Checkered Line */}
      <group position={[startSample.position.x, startSample.position.y, startSample.position.z]} rotation={[0, startYaw, 0]}>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[1.6, 0.02, TRACK_WIDTH_UNITS - 0.5]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.055, 0]}>
          <boxGeometry args={[0.8, 0.02, TRACK_WIDTH_UNITS - 0.5]} />
          <meshStandardMaterial color="#09090b" roughness={0.6} />
        </mesh>
        {/* Pylons */}
        <mesh position={[0, 3.2, TRACK_WIDTH_UNITS * 0.5 + 1.2]} castShadow>
          <boxGeometry args={[0.6, 6.4, 0.6]} />
          <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 3.2, -(TRACK_WIDTH_UNITS * 0.5 + 1.2)]} castShadow>
          <boxGeometry args={[0.6, 6.4, 0.6]} />
          <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.35} />
        </mesh>
        {/* Overhead beam */}
        <mesh position={[0, 6.2, 0]} castShadow>
          <boxGeometry args={[1.1, 1.0, TRACK_WIDTH_UNITS + 3.2]} />
          <meshStandardMaterial color="#18181b" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0.56, 6.2, 0]}>
          <boxGeometry args={[0.04, 0.22, TRACK_WIDTH_UNITS + 2.8]} />
          <meshStandardMaterial color="#dc2626" emissive="#dc2626" emissiveIntensity={0.65} />
        </mesh>
      </group>
    </group>
  );
}

function LiveCircuitCar({ setup, cameraMode }: { setup: CarSetup; cameraMode: CameraMode }) {
  const carRef = useRef<THREE.Group | null>(null);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const desiredCam = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, delta) => {
    const snap = telemetryEngine.getSnapshot();
    const car = carRef.current;
    if (!car) return;

    const [px, py, pz] = snap.trackPosition;
    car.position.set(px, py + 0.04, pz);
    car.rotation.set(0, snap.headingRad, 0);

    const [tx, , tz] = snap.trackTangent;
    const forward = new THREE.Vector3(tx, 0, tz).normalize();
    const right = new THREE.Vector3(-forward.z, 0, forward.x);

    if (cameraMode === 'chase') {
      desiredCam
        .set(px, py + 3.9, pz)
        .addScaledVector(forward, -10.5)
        .addScaledVector(right, 0.5);
      camTarget.set(px, py + 0.9, pz).addScaledVector(forward, 5);
    } else if (cameraMode === 'onboard') {
      desiredCam.set(px, py + 1.25, pz).addScaledVector(forward, -0.35);
      camTarget.set(px, py + 0.85, pz).addScaledVector(forward, 14);
    } else if (cameraMode === 'top') {
      desiredCam.set(px, py + 58, pz + 8);
      camTarget.set(px, py, pz);
    } else {
      // Broadcast elevated panoramic follow
      desiredCam.set(px + 28, py + 24, pz + 32);
      camTarget.set(px, py + 0.5, pz);
    }

    const lerpRate = cameraMode === 'onboard' ? Math.min(1, delta * 18) : Math.min(1, delta * 5.5);
    camera.position.lerp(desiredCam, lerpRate);
    camera.lookAt(camTarget);
  });

  const snap = telemetryEngine.getSnapshot();
  return (
    <group ref={carRef}>
      <RaceCar
        setup={setup}
        wheelSpinSpeed={snap.running ? (snap.speedKmh / 3.6) * 2.5 : 0}
        brakeGlow={snap.brakePct / 100}
        squatOffset={Math.min(0.035, (snap.aero.downforceKN / 22) * 0.035)}
      />
    </group>
  );
}

const CAMERA_MODES: { id: CameraMode; label: string }[] = [
  { id: 'chase', label: 'Chase' },
  { id: 'broadcast', label: 'Broadcast' },
  { id: 'onboard', label: 'Onboard' },
  { id: 'top', label: 'Top' },
];

export function CircuitView({ setup, telemetry }: CircuitViewProps) {
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');

  return (
    <div className="viewport-shell">
      <div className="viewport-hud-top">
        <div className="hud-badge">
          <span className="dot-red" />
          <span>
            {CIRCUIT_NAME} · <strong>Lap {telemetry.lap}</strong> · {telemetry.cornerName}
          </span>
        </div>

        <div className="hud-actions">
          <div className="pill-group">
            <Video size={12} className="pill-icon" />
            {CAMERA_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`pill-btn ${cameraMode === m.id ? 'active' : ''}`}
                onClick={() => setCameraMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <Canvas shadows camera={{ position: [-56, 4.5, 48], fov: 46 }} dpr={[1, 2]}>
        <color attach="background" args={[setup.trackWetness > 0.4 ? '#0f131a' : '#0e1016']} />
        <fog attach="fog" args={[setup.trackWetness > 0.4 ? '#0f131a' : '#0e1016', 70, 260]} />

        <ambientLight intensity={setup.trackWetness > 0.4 ? 0.48 : 0.6} />
        <directionalLight position={[60, 80, 40]} intensity={2.1} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-50, 35, -60]} intensity={0.65} color="#93c5fd" />

        <TrackMesh wetness={setup.trackWetness} />
        <LiveCircuitCar setup={setup} cameraMode={cameraMode} />
      </Canvas>

      {/* Bottom playback bar */}
      <div className="playback-bar">
        <button
          type="button"
          className="btn-primary-sm"
          onClick={() => telemetryEngine.toggleRunning()}
        >
          {telemetry.running ? <Pause size={13} /> : <Play size={13} />}
          {telemetry.running ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => telemetryEngine.restart()}>
          <RotateCcw size={13} /> Restart
        </button>

        <div className="pill-group">
          {([1, 2, 4] as const).map((spd) => (
            <button
              key={spd}
              type="button"
              className={`pill-btn ${telemetry.simSpeed === spd ? 'active' : ''}`}
              onClick={() => telemetryEngine.setSimSpeed(spd)}
            >
              {spd}×
            </button>
          ))}
        </div>

        <div className="sector-strip">
          {[0, 1, 2].map((sIdx) => {
            const val = telemetry.lastSectorTimes[sIdx];
            const active = telemetry.sectorIndex === sIdx;
            return (
              <span key={sIdx} className={`sector-pill ${active ? 'active' : ''}`}>
                S{sIdx + 1}: {val !== null ? `${val.toFixed(2)}s` : active ? `${telemetry.currentSectorTimeSec.toFixed(1)}s` : '--'}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
