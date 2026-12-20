import { useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type * as THREE from 'three';
import { COMPOUNDS } from '../../sim/constants';
import type { CarPartId, CarSetup } from '../../sim/types';

interface RaceCarProps {
  setup: CarSetup;
  selectedPart?: CarPartId | null;
  onSelectPart?: (part: CarPartId) => void;
  interactive?: boolean;
  /** Wheel spin angle in radians (optional, updated in circuit/wind tunnel) */
  wheelSpinSpeed?: number;
  /** Brake glow intensity 0..1 */
  brakeGlow?: number;
  /** Slight visual ride-height drop for high speed downforce */
  squatOffset?: number;
}

const WHEEL_POSITIONS: { name: string; x: number; z: number; radius: number; width: number }[] = [
  { name: 'fl', x: 1.56, z: 0.87, radius: 0.34, width: 0.34 },
  { name: 'fr', x: 1.56, z: -0.87, radius: 0.34, width: 0.34 },
  { name: 'rl', x: -1.52, z: 0.86, radius: 0.36, width: 0.42 },
  { name: 'rr', x: -1.52, z: -0.86, radius: 0.36, width: 0.42 },
];

export function RaceCar({
  setup,
  selectedPart = null,
  onSelectPart,
  interactive = false,
  wheelSpinSpeed = 0,
  brakeGlow = 0,
  squatOffset = 0,
}: RaceCarProps) {
  const [hoveredPart, setHoveredPart] = useState<CarPartId | null>(null);
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const compoundColor = COMPOUNDS[setup.compound].color;

  useFrame((_, delta) => {
    if (wheelSpinSpeed !== 0) {
      const step = wheelSpinSpeed * Math.min(0.05, delta);
      for (const w of wheelRefs.current) {
        if (w) w.rotation.z -= step;
      }
    }
  });

  const bindPart = (part: CarPartId) =>
    interactive
      ? {
          onClick: (e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            onSelectPart?.(part);
          },
          onPointerOver: (e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            setHoveredPart(part);
            document.body.style.cursor = 'pointer';
          },
          onPointerOut: (e: ThreeEvent<PointerEvent>) => {
            e.stopPropagation();
            setHoveredPart((prev) => (prev === part ? null : prev));
            document.body.style.cursor = 'auto';
          },
        }
      : {};

  const getEmissive = (part: CarPartId) => {
    if (!interactive) return { emissive: '#000000', emissiveIntensity: 0 };
    if (selectedPart === part) return { emissive: '#ef4444', emissiveIntensity: 0.42 };
    if (hoveredPart === part) return { emissive: '#f87171', emissiveIntensity: 0.25 };
    return { emissive: '#000000', emissiveIntensity: 0 };
  };

  // Dynamic wing pitches directly reflect the live car setup sliders
  const frontFlapPitch = -(setup.frontWing / 30) * 0.42 - 0.06;
  const rearFlapPitch = -(setup.rearWing / 35) * 0.5 - 0.08;
  const chassisY = -squatOffset;

  return (
    <group position={[0, chassisY, 0]}>
      {/* Main Monocoque & Nose Cone (Solstice Racing SR-26) */}
      <group>
        {/* Nose tip */}
        <mesh position={[1.82, 0.24, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.15, 0.14, 0.34]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.28} />
        </mesh>
        {/* Nose bridge */}
        <mesh position={[1.1, 0.34, 0]} rotation={[0, 0, -0.11]} castShadow receiveShadow>
          <boxGeometry args={[0.85, 0.22, 0.46]} />
          <meshStandardMaterial color="#18181b" metalness={0.55} roughness={0.25} />
        </mesh>
        {/* Red racing nose stripe */}
        <mesh position={[1.7, 0.315, 0]} rotation={[0, 0, -0.05]}>
          <boxGeometry args={[1.12, 0.015, 0.11]} />
          <meshStandardMaterial color="#dc2626" metalness={0.35} roughness={0.3} />
        </mesh>
        {/* Forward cockpit tub */}
        <mesh position={[0.42, 0.37, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.85, 0.34, 0.58]} />
          <meshStandardMaterial color="#141417" metalness={0.5} roughness={0.28} />
        </mesh>
        {/* Cockpit recessed cavity */}
        <mesh position={[0.05, 0.47, 0]}>
          <boxGeometry args={[0.72, 0.16, 0.4]} />
          <meshStandardMaterial color="#09090b" roughness={0.85} />
        </mesh>
        {/* Driver helmet silhouette */}
        <mesh position={[-0.08, 0.62, 0]} castShadow>
          <sphereGeometry args={[0.135, 18, 18]} />
          <meshStandardMaterial color="#ef4444" metalness={0.5} roughness={0.2} />
        </mesh>
        {/* Driver visor */}
        <mesh position={[0.01, 0.64, 0]}>
          <boxGeometry args={[0.12, 0.06, 0.17]} />
          <meshStandardMaterial color="#0f172a" metalness={0.95} roughness={0.08} />
        </mesh>

        {/* Halo safety structure */}
        <group position={[0.18, 0.62, 0]}>
          <mesh position={[0.25, -0.04, 0]} rotation={[0, 0, 0.45]}>
            <cylinderGeometry args={[0.024, 0.028, 0.24, 12]} />
            <meshStandardMaterial color="#27272a" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.25, 0.024, 10, 24, Math.PI]} />
            <meshStandardMaterial color="#27272a" metalness={0.75} roughness={0.25} />
          </mesh>
        </group>

        {/* Airbox / Roll Hoop Intake */}
        <mesh position={[-0.36, 0.72, 0]} castShadow>
          <boxGeometry args={[0.42, 0.34, 0.28]} />
          <meshStandardMaterial color="#18181b" metalness={0.5} roughness={0.25} />
        </mesh>
        {/* Airbox intake opening */}
        <mesh position={[-0.145, 0.79, 0]}>
          <boxGeometry args={[0.03, 0.16, 0.18]} />
          <meshStandardMaterial color="#050507" roughness={0.95} />
        </mesh>
        {/* Engine cover tapering rear */}
        <mesh position={[-0.95, 0.56, 0]} rotation={[0, 0, 0.18]} castShadow receiveShadow>
          <boxGeometry args={[1.18, 0.34, 0.42]} />
          <meshStandardMaterial color="#18181b" metalness={0.55} roughness={0.26} />
        </mesh>
        {/* Dorsal Shark Fin */}
        <mesh position={[-1.08, 0.76, 0]} rotation={[0, 0, 0.12]} castShadow>
          <boxGeometry args={[1.05, 0.22, 0.028]} />
          <meshStandardMaterial color="#dc2626" metalness={0.4} roughness={0.28} />
        </mesh>
        {/* Rear crash structure + rain light */}
        <mesh position={[-1.82, 0.34, 0]} castShadow>
          <boxGeometry args={[0.68, 0.18, 0.24]} />
          <meshStandardMaterial color="#111114" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[-2.17, 0.33, 0]}>
          <boxGeometry args={[0.02, 0.08, 0.05]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={1.6} />
        </mesh>
      </group>

      {/* FRONT WING (Interactive, tilts with setup.frontWing) */}
      <group position={[2.22, 0.13, 0]} {...bindPart('front-wing')}>
        {/* Main plane */}
        <mesh position={[0, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.032, 1.88]} />
          <meshStandardMaterial color="#1f2026" metalness={0.6} roughness={0.28} {...getEmissive('front-wing')} />
        </mesh>
        {/* Upper adjustable flap */}
        <group position={[-0.14, 0.055, 0]} rotation={[0, 0, frontFlapPitch]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.026, 1.82]} />
            <meshStandardMaterial color="#dc2626" metalness={0.45} roughness={0.28} {...getEmissive('front-wing')} />
          </mesh>
        </group>
        {/* Endplates */}
        <mesh position={[-0.02, 0.09, 0.94]} castShadow>
          <boxGeometry args={[0.52, 0.22, 0.026]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.35} roughness={0.3} {...getEmissive('front-wing')} />
        </mesh>
        <mesh position={[-0.02, 0.09, -0.94]} castShadow>
          <boxGeometry args={[0.52, 0.22, 0.026]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.35} roughness={0.3} {...getEmissive('front-wing')} />
        </mesh>
      </group>

      {/* REAR WING (Interactive, tilts with setup.rearWing) */}
      <group position={[-2.05, 0.78, 0]} {...bindPart('rear-wing')}>
        {/* Central swan-neck pylon */}
        <mesh position={[0.12, -0.26, 0]} castShadow>
          <boxGeometry args={[0.18, 0.42, 0.05]} />
          <meshStandardMaterial color="#18181b" metalness={0.65} roughness={0.3} {...getEmissive('rear-wing')} />
        </mesh>
        {/* Lower beam wing */}
        <mesh position={[0.04, -0.34, 0]} castShadow>
          <boxGeometry args={[0.22, 0.03, 0.88]} />
          <meshStandardMaterial color="#27272a" metalness={0.6} roughness={0.3} {...getEmissive('rear-wing')} />
        </mesh>
        {/* Main rear wing plane */}
        <mesh position={[0, 0, 0]} rotation={[0, 0, -0.14]} castShadow receiveShadow>
          <boxGeometry args={[0.36, 0.04, 1.06]} />
          <meshStandardMaterial color="#18181b" metalness={0.55} roughness={0.28} {...getEmissive('rear-wing')} />
        </mesh>
        {/* Upper DRS adjustable flap */}
        <group position={[-0.1, 0.13, 0]} rotation={[0, 0, rearFlapPitch]}>
          <mesh castShadow>
            <boxGeometry args={[0.25, 0.03, 1.04]} />
            <meshStandardMaterial color="#dc2626" metalness={0.4} roughness={0.28} {...getEmissive('rear-wing')} />
          </mesh>
        </group>
        {/* Rear endplates */}
        <mesh position={[-0.02, 0.04, 0.54]} castShadow>
          <boxGeometry args={[0.48, 0.42, 0.03]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.35} roughness={0.3} {...getEmissive('rear-wing')} />
        </mesh>
        <mesh position={[-0.02, 0.04, -0.54]} castShadow>
          <boxGeometry args={[0.48, 0.42, 0.03]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.35} roughness={0.3} {...getEmissive('rear-wing')} />
        </mesh>
      </group>

      {/* FLOOR & VENTURI DIFFUSER (Interactive) */}
      <group {...bindPart('floor')}>
        <mesh position={[-0.15, 0.115, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.95, 0.045, 1.64]} />
          <meshStandardMaterial color="#0f0f12" metalness={0.55} roughness={0.45} {...getEmissive('floor')} />
        </mesh>
        {/* Side floor edge red accent */}
        <mesh position={[-0.12, 0.145, 0.81]}>
          <boxGeometry args={[2.4, 0.015, 0.04]} />
          <meshStandardMaterial color="#dc2626" {...getEmissive('floor')} />
        </mesh>
        <mesh position={[-0.12, 0.145, -0.81]}>
          <boxGeometry args={[2.4, 0.015, 0.04]} />
          <meshStandardMaterial color="#dc2626" {...getEmissive('floor')} />
        </mesh>
        {/* Rear diffuser ramp */}
        <mesh position={[-1.72, 0.2, 0]} rotation={[0, 0, -0.24]} castShadow>
          <boxGeometry args={[0.54, 0.04, 1.05]} />
          <meshStandardMaterial color="#18181b" metalness={0.6} roughness={0.38} {...getEmissive('floor')} />
        </mesh>
      </group>

      {/* SIDEPODS (Interactive) */}
      <group {...bindPart('sidepods')}>
        {[1, -1].map((side) => (
          <group key={side}>
            <mesh position={[-0.22, 0.38, side * 0.54]} castShadow receiveShadow>
              <boxGeometry args={[1.68, 0.28, 0.44]} />
              <meshStandardMaterial color="#1c1c21" metalness={0.55} roughness={0.26} {...getEmissive('sidepods')} />
            </mesh>
            {/* Livery stripe along sidepod */}
            <mesh position={[-0.18, 0.525, side * 0.56]}>
              <boxGeometry args={[1.38, 0.02, 0.14]} />
              <meshStandardMaterial color="#f8fafc" metalness={0.35} roughness={0.3} {...getEmissive('sidepods')} />
            </mesh>
            {/* Red trim */}
            <mesh position={[-0.22, 0.44, side * 0.765]}>
              <boxGeometry args={[1.25, 0.05, 0.016]} />
              <meshStandardMaterial color="#dc2626" metalness={0.35} roughness={0.28} {...getEmissive('sidepods')} />
            </mesh>
            {/* Radiator intake mouth */}
            <mesh position={[0.63, 0.4, side * 0.54]}>
              <boxGeometry args={[0.04, 0.18, 0.34]} />
              <meshStandardMaterial color="#050507" roughness={0.95} />
            </mesh>
          </group>
        ))}
      </group>

      {/* SUSPENSION WISHBONES (Interactive) */}
      <group {...bindPart('suspension')}>
        {[1, -1].map((side) => (
          <group key={side}>
            {/* Front upper & lower wishbones */}
            <mesh position={[1.48, 0.42, side * 0.54]} rotation={[side * 0.12, -side * 0.18, 0]} castShadow>
              <boxGeometry args={[0.12, 0.026, 0.68]} />
              <meshStandardMaterial color="#2c2c34" metalness={0.75} roughness={0.28} {...getEmissive('suspension')} />
            </mesh>
            <mesh position={[1.56, 0.25, side * 0.54]} rotation={[-side * 0.06, side * 0.12, 0]} castShadow>
              <boxGeometry args={[0.12, 0.026, 0.68]} />
              <meshStandardMaterial color="#2c2c34" metalness={0.75} roughness={0.28} {...getEmissive('suspension')} />
            </mesh>
            {/* Front pushrod */}
            <mesh position={[1.42, 0.38, side * 0.5]} rotation={[side * 0.45, 0, -0.25]} castShadow>
              <cylinderGeometry args={[0.018, 0.018, 0.62, 8]} />
              <meshStandardMaterial color="#dc2626" metalness={0.5} roughness={0.3} {...getEmissive('suspension')} />
            </mesh>
            {/* Rear wishbones */}
            <mesh position={[-1.48, 0.4, side * 0.52]} rotation={[side * 0.08, side * 0.14, 0]} castShadow>
              <boxGeometry args={[0.12, 0.026, 0.64]} />
              <meshStandardMaterial color="#2c2c34" metalness={0.75} roughness={0.28} {...getEmissive('suspension')} />
            </mesh>
            <mesh position={[-1.54, 0.24, side * 0.52]} rotation={[-side * 0.04, -side * 0.12, 0]} castShadow>
              <boxGeometry args={[0.12, 0.026, 0.64]} />
              <meshStandardMaterial color="#2c2c34" metalness={0.75} roughness={0.28} {...getEmissive('suspension')} />
            </mesh>
          </group>
        ))}
      </group>

      {/* WHEELS, TIRES & BRAKES */}
      {WHEEL_POSITIONS.map((w, idx) => {
        const side = w.z > 0 ? 1 : -1;
        return (
          <group key={w.name} position={[w.x, w.radius, w.z]}>
            {/* Brake Duct & Carbon Disc (Interactive) */}
            <group position={[0, 0, -side * (w.width * 0.34)]} {...bindPart('brakes')}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[w.radius * 0.52, w.radius * 0.52, 0.06, 20]} />
                <meshStandardMaterial
                  color="#3f3f46"
                  metalness={0.65}
                  roughness={0.4}
                  emissive={brakeGlow > 0.15 ? '#f97316' : getEmissive('brakes').emissive}
                  emissiveIntensity={brakeGlow > 0.15 ? brakeGlow * 1.9 : getEmissive('brakes').emissiveIntensity}
                />
              </mesh>
              <mesh position={[0.04, 0.08, -side * 0.03]}>
                <boxGeometry args={[0.14, 0.12, 0.09]} />
                <meshStandardMaterial color="#dc2626" metalness={0.5} roughness={0.3} {...getEmissive('brakes')} />
              </mesh>
            </group>

            {/* Spinning Tire & Rim (Interactive) */}
            <group
              ref={(el) => {
                wheelRefs.current[idx] = el;
              }}
              {...bindPart('tires')}
            >
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[w.radius, w.radius, w.width, 32]} />
                <meshStandardMaterial color="#121215" roughness={0.78} metalness={0.08} {...getEmissive('tires')} />
              </mesh>
              {/* Rim cover */}
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, side * (w.width * 0.03)]}>
                <cylinderGeometry args={[w.radius * 0.62, w.radius * 0.62, w.width * 0.96, 20]} />
                <meshStandardMaterial color="#27272a" metalness={0.85} roughness={0.22} />
              </mesh>
              {/* Outer compound sidewall stripe */}
              <mesh position={[0, 0, side * (w.width * 0.505)]}>
                <ringGeometry args={[w.radius * 0.68, w.radius * 0.78, 32]} />
                <meshStandardMaterial color={compoundColor} side={2} roughness={0.35} />
              </mesh>
              {/* Inner sidewall stripe */}
              <mesh position={[0, 0, -side * (w.width * 0.505)]}>
                <ringGeometry args={[w.radius * 0.68, w.radius * 0.78, 32]} />
                <meshStandardMaterial color={compoundColor} side={2} roughness={0.35} />
              </mesh>
              {/* Center wheel nut */}
              <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, side * (w.width * 0.5)]}>
                <cylinderGeometry args={[0.06, 0.06, 0.04, 12]} />
                <meshStandardMaterial color="#dc2626" metalness={0.7} roughness={0.2} />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}
