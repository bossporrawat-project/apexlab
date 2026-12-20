import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Grid, OrbitControls } from '@react-three/drei';
import { MousePointerClick, RotateCcw, X } from 'lucide-react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CAR_PART_ORDER, CAR_PARTS, CHASSIS_NAME, TEAM_NAME } from '../../sim/constants';
import type { CarPartId, CarSetup } from '../../sim/types';
import { RaceCar } from './RaceCar';

interface GarageViewProps {
  setup: CarSetup;
}

const DEFAULT_CAM_POS = new THREE.Vector3(4.9, 2.35, 4.4);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.35, 0);

function CameraRig({ selectedPart, resetTrigger }: { selectedPart: CarPartId | null; resetTrigger: number }) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const goalPos = useRef<THREE.Vector3 | null>(null);
  const goalTarget = useRef<THREE.Vector3 | null>(null);
  const lastPart = useRef<CarPartId | null>(null);
  const lastReset = useRef(0);

  if (selectedPart !== lastPart.current) {
    lastPart.current = selectedPart;
    if (selectedPart) {
      const info = CAR_PARTS[selectedPart];
      goalPos.current = new THREE.Vector3(...info.cameraOffset);
      goalTarget.current = new THREE.Vector3(...info.lookAtOffset);
    }
  }

  if (resetTrigger !== lastReset.current) {
    lastReset.current = resetTrigger;
    goalPos.current = DEFAULT_CAM_POS.clone();
    goalTarget.current = DEFAULT_TARGET.clone();
  }

  useFrame(({ camera }, delta) => {
    const controls = controlsRef.current;
    if (!controls || !goalPos.current || !goalTarget.current) return;
    const alpha = Math.min(1, delta * 4.5);
    camera.position.lerp(goalPos.current, alpha);
    controls.target.lerp(goalTarget.current, alpha);
    controls.update();
    if (
      camera.position.distanceTo(goalPos.current) < 0.04 &&
      controls.target.distanceTo(goalTarget.current) < 0.04
    ) {
      goalPos.current = null;
      goalTarget.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={2.2}
      maxDistance={10.5}
      maxPolarAngle={Math.PI * 0.48}
      target={[0, 0.35, 0]}
      onStart={() => {
        goalPos.current = null;
        goalTarget.current = null;
      }}
    />
  );
}

export function GarageView({ setup }: GarageViewProps) {
  const [selectedPart, setSelectedPart] = useState<CarPartId | null>('front-wing');
  const [resetTrigger, setResetTrigger] = useState(0);

  const info = selectedPart ? CAR_PARTS[selectedPart] : null;

  return (
    <div className="viewport-shell">
      <div className="viewport-hud-top">
        <div className="hud-badge">
          <span className="dot-red" />
          <span>
            {TEAM_NAME} <strong>{CHASSIS_NAME}</strong> · Garage Inspection
          </span>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setSelectedPart(null);
              setResetTrigger((n) => n + 1);
            }}
            title="Reset camera view"
          >
            <RotateCcw size={13} /> Reset View
          </button>
        </div>
      </div>

      <Canvas shadows camera={{ position: [4.9, 2.35, 4.4], fov: 36 }} dpr={[1, 2]}>
        <color attach="background" args={['#111216']} />
        <fog attach="fog" args={['#111216', 10, 24]} />

        {/* Studio three-point motorsport lighting */}
        <ambientLight intensity={0.42} />
        <directionalLight
          position={[6, 8, 5]}
          intensity={2.4}
          castShadow
          shadow-mapSize={[1024, 1024]}
          color="#f8fafc"
        />
        <directionalLight position={[-6, 4, -4]} intensity={1.1} color="#ef4444" />
        <spotLight position={[0, 7, 0]} angle={0.55} penumbra={0.8} intensity={1.6} color="#ffffff" />

        {/* Subtle showroom turntable floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
          <circleGeometry args={[14, 64]} />
          <meshStandardMaterial color="#16171d" metalness={0.35} roughness={0.62} />
        </mesh>
        <Grid
          position={[0, 0.001, 0]}
          args={[24, 24]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#262833"
          sectionSize={2}
          sectionThickness={1}
          sectionColor="#3a2226"
          fadeDistance={14}
        />

        <ContactShadows position={[0, 0.004, 0]} opacity={0.65} scale={9} blur={2.2} far={2.5} />

        <RaceCar
          setup={setup}
          selectedPart={selectedPart}
          onSelectPart={(p) => setSelectedPart(p)}
          interactive
        />

        <CameraRig selectedPart={selectedPart} resetTrigger={resetTrigger} />
      </Canvas>

      {/* Bottom quick-select part chips */}
      <div className="part-chips">
        <span className="part-chips-hint">
          <MousePointerClick size={12} /> Click car or part:
        </span>
        {CAR_PART_ORDER.map((partId) => (
          <button
            key={partId}
            type="button"
            className={`part-chip ${selectedPart === partId ? 'active' : ''}`}
            onClick={() => setSelectedPart(partId)}
          >
            {CAR_PARTS[partId].name.split(' ')[0]}
          </button>
        ))}
      </div>

      {/* Plain-English inspection card */}
      {info && (
        <div className="inspection-card">
          <div className="inspection-header">
            <div>
              <div className="inspection-category">{info.category}</div>
              <h3>{info.name}</h3>
            </div>
            <button type="button" className="icon-btn" onClick={() => setSelectedPart(null)} aria-label="Close">
              <X size={14} />
            </button>
          </div>
          <p className="inspection-body">{info.summary}</p>
          <p className="inspection-tradeoff">
            <strong>Trade-off:</strong> {info.tradeoff}
          </p>
          <div className="inspection-link">{info.setupLink}</div>
        </div>
      )}
    </div>
  );
}
