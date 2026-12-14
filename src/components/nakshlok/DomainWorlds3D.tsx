import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

export interface DomainWorldSpec {
  id: string;
  title: string;
  domainKey: string;
  position: [number, number, number];
  primaryColor: string;
  accentColor: string;
  kind: 'code' | 'neural' | 'cyber' | 'robotics' | 'enterprise' | 'creative' | 'hub';
  badgeCountText?: string;
}

export const NAKSH_DOMAIN_WORLDS: DomainWorldSpec[] = [
  {
    id: 'world-code',
    title: 'Code Kingdom',
    domainKey: 'technology',
    position: [-14, 3.2, -16],
    primaryColor: '#26C7E8',
    accentColor: '#F2BB58',
    kind: 'code',
  },
  {
    id: 'world-neural',
    title: 'Neural Galaxy',
    domainKey: 'ai',
    position: [0, 5.2, -20],
    primaryColor: '#7654DA',
    accentColor: '#EC4899',
    kind: 'neural',
  },
  {
    id: 'world-cyber',
    title: 'Cyber Fortress',
    domainKey: 'security',
    position: [15, 3.4, -15],
    primaryColor: '#10B981',
    accentColor: '#F59E0B',
    kind: 'cyber',
  },
  {
    id: 'world-robotics',
    title: "Inventor's Realm",
    domainKey: 'engineering',
    position: [17, -1.6, -2],
    primaryColor: '#F59E0B',
    accentColor: '#38BDF8',
    kind: 'robotics',
  },
  {
    id: 'world-creative',
    title: 'Creative Dimension',
    domainKey: 'science',
    position: [-17, -1.5, -3],
    primaryColor: '#EC4899',
    accentColor: '#26C7E8',
    kind: 'creative',
  },
  {
    id: 'world-enterprise',
    title: 'Enterprise Empire',
    domainKey: 'technology',
    position: [11, -3.5, 11],
    primaryColor: '#F2BB58',
    accentColor: '#F97316',
    kind: 'enterprise',
  },
];

/**
 * Astronomical golden astrolabe / armillary sphere rings encircling a solar hub (Screenshot 758).
 */
export function GoldenAstrolabe3D({
  radius = 3.8,
  scale = 1,
  position = [0, 0, 0],
}: {
  radius?: number;
  scale?: number;
  position?: [number, number, number];
}) {
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const ring3Ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ring1Ref.current) ring1Ref.current.rotation.y = t * 0.14;
    if (ring2Ref.current) ring2Ref.current.rotation.x = t * 0.11;
    if (ring3Ref.current) ring3Ref.current.rotation.z = -t * 0.08;
  });

  return (
    <group position={position} scale={scale}>
      <mesh ref={ring1Ref} rotation={[Math.PI / 3.2, 0.25, 0]}>
        <torusGeometry args={[radius, 0.045, 12, 72]} />
        <meshStandardMaterial
          color="#F2BB58"
          emissive="#D97706"
          emissiveIntensity={0.62}
          metalness={0.88}
          roughness={0.2}
        />
      </mesh>
      <mesh ref={ring2Ref} rotation={[-Math.PI / 4, 0.7, 0.4]}>
        <torusGeometry args={[radius * 1.12, 0.032, 10, 72]} />
        <meshStandardMaterial
          color="#FDE68A"
          emissive="#F2BB58"
          emissiveIntensity={0.48}
          metalness={0.9}
          roughness={0.18}
        />
      </mesh>
      <group ref={ring3Ref} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <torusGeometry args={[radius * 1.24, 0.024, 10, 84]} />
          <meshStandardMaterial
            color="#26C7E8"
            emissive="#26C7E8"
            emissiveIntensity={0.75}
            metalness={0.72}
            roughness={0.25}
          />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * radius * 1.24, Math.sin(a) * radius * 1.24, 0]}
            >
              <octahedronGeometry args={[0.09, 0]} />
              <meshStandardMaterial
                color="#F2BB58"
                emissive="#F2BB58"
                emissiveIntensity={1.1}
              />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

/**
 * Individual sculpted 3D floating domain island with architectural spires (Screenshots 762 & 764).
 */
export function FloatingDomainWorld3D({
  spec,
  scale = 1,
  showLabel = true,
  progressLabel,
  onSelect,
}: {
  spec: DomainWorldSpec;
  scale?: number;
  showLabel?: boolean;
  progressLabel?: string;
  onSelect?: (spec: DomainWorldSpec) => void;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const accentSpinRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const bobOffset = useMemo(
    () => (spec.position[0] * 0.37 + spec.position[2] * 0.21) % (Math.PI * 2),
    [spec.position],
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (rootRef.current) {
      rootRef.current.position.y = spec.position[1] + Math.sin(t * 1.2 + bobOffset) * 0.26;
    }
    if (accentSpinRef.current) {
      accentSpinRef.current.rotation.y = t * 0.55;
    }
  });

  return (
    <group
      ref={rootRef}
      position={spec.position}
      scale={scale * (hovered ? 1.07 : 1)}
      onClick={(e) => {
        if (!onSelect) return;
        e.stopPropagation();
        onSelect(spec);
      }}
      onPointerOver={(e) => {
        if (!onSelect) return;
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Floating Celestial Rock Base + Rim Halo */}
      <mesh position={[0, -0.34, 0]}>
        <coneGeometry args={[1.45, 1.35, 8]} />
        <meshStandardMaterial color="#1E293B" roughness={0.86} metalness={0.22} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[1.55, 1.38, 0.24, 16]} />
        <meshStandardMaterial
          color="#263D78"
          emissive={spec.primaryColor}
          emissiveIntensity={hovered ? 0.38 : 0.16}
          roughness={0.45}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.37, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.42, 1.62, 32]} />
        <meshBasicMaterial
          color={spec.primaryColor}
          transparent
          opacity={hovered ? 0.85 : 0.45}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Distinct Architectural Landmark per Domain */}
      {spec.kind === 'code' && (
        <group position={[0, 0.38, 0]}>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.26, 0.38, 1.3, 6]} />
            <meshStandardMaterial color="#1E3A8A" emissive="#26C7E8" emissiveIntensity={0.42} metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.52, 0]}>
            <coneGeometry args={[0.3, 0.52, 6]} />
            <meshStandardMaterial color="#F2BB58" emissive="#F2BB58" emissiveIntensity={0.85} metalness={0.85} roughness={0.2} />
          </mesh>
          {[-0.68, 0.68].map((x, idx) => (
            <mesh key={idx} position={[x, 0.42, idx === 0 ? 0.28 : -0.25]}>
              <boxGeometry args={[0.32, 0.84, 0.32]} />
              <meshStandardMaterial color="#0F172A" emissive="#26C7E8" emissiveIntensity={0.55} />
            </mesh>
          ))}
        </group>
      )}

      {spec.kind === 'neural' && (
        <group position={[0, 0.45, 0]}>
          <mesh position={[0, 0.72, 0]}>
            <icosahedronGeometry args={[0.45, 1]} />
            <meshStandardMaterial
              color="#7654DA"
              emissive="#EC4899"
              emissiveIntensity={0.95}
              metalness={0.45}
              roughness={0.2}
            />
          </mesh>
          <group ref={accentSpinRef} position={[0, 0.72, 0]}>
            <mesh rotation={[0.8, 0.2, 0]}>
              <torusGeometry args={[0.82, 0.035, 10, 40]} />
              <meshStandardMaterial color="#26C7E8" emissive="#26C7E8" emissiveIntensity={1.1} />
            </mesh>
            <mesh rotation={[-0.7, 0.6, 0]}>
              <torusGeometry args={[0.96, 0.025, 10, 40]} />
              <meshStandardMaterial color="#F2BB58" emissive="#F2BB58" emissiveIntensity={0.9} />
            </mesh>
          </group>
        </group>
      )}

      {spec.kind === 'cyber' && (
        <group position={[0, 0.38, 0]}>
          <mesh position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.72, 0.82, 0.95, 6]} />
            <meshStandardMaterial color="#064E3B" emissive="#10B981" emissiveIntensity={0.35} metalness={0.68} roughness={0.28} />
          </mesh>
          <mesh position={[0, 1.05, 0]}>
            <sphereGeometry args={[0.68, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              color="#26C7E8"
              emissive="#10B981"
              emissiveIntensity={0.7}
              transparent
              opacity={0.48}
              wireframe
            />
          </mesh>
        </group>
      )}

      {spec.kind === 'robotics' && (
        <group position={[0, 0.4, 0]}>
          <mesh position={[0, 0.52, 0]}>
            <cylinderGeometry args={[0.45, 0.62, 0.88, 12]} />
            <meshStandardMaterial color="#92400E" metalness={0.78} roughness={0.28} />
          </mesh>
          <group ref={accentSpinRef} position={[0, 0.95, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.75, 0.08, 8, 24]} />
              <meshStandardMaterial color="#F2BB58" emissive="#F59E0B" emissiveIntensity={0.5} metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh position={[0.78, 0.25, 0]}>
              <octahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.2} />
            </mesh>
          </group>
        </group>
      )}

      {spec.kind === 'enterprise' && (
        <group position={[0, 0.38, 0]}>
          <mesh position={[0, 0.72, 0]}>
            <coneGeometry args={[0.42, 1.45, 8]} />
            <meshStandardMaterial color="#F2BB58" emissive="#F59E0B" emissiveIntensity={0.55} metalness={0.88} roughness={0.2} />
          </mesh>
          {[-0.58, 0.58].map((x, idx) => (
            <mesh key={idx} position={[x, 0.48, 0]}>
              <coneGeometry args={[0.24, 0.96, 8]} />
              <meshStandardMaterial color="#D97706" metalness={0.85} roughness={0.24} />
            </mesh>
          ))}
        </group>
      )}

      {(spec.kind === 'creative' || spec.kind === 'hub') && (
        <group position={[0, 0.38, 0]}>
          <mesh position={[0, 0.78, 0]}>
            <octahedronGeometry args={[0.52, 0]} />
            <meshStandardMaterial
              color={spec.primaryColor}
              emissive={spec.accentColor}
              emissiveIntensity={0.9}
              metalness={0.5}
              roughness={0.18}
            />
          </mesh>
          <group ref={accentSpinRef} position={[0, 0.72, 0]}>
            <mesh rotation={[Math.PI / 2.2, 0, 0]}>
              <torusGeometry args={[0.92, 0.03, 10, 42]} />
              <meshStandardMaterial color="#F2BB58" emissive="#F2BB58" emissiveIntensity={0.95} />
            </mesh>
          </group>
        </group>
      )}

      {showLabel && (
        <Html position={[0, 2.25, 0]} center distanceFactor={28} zIndexRange={[8, 0]}>
          <button
            type="button"
            onClick={() => onSelect?.(spec)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              hovered
                ? 'bg-[#26C7E8]/25 border-[#26C7E8] text-white'
                : 'bg-[#0B1022]/92 border-[#F2BB58]/50 text-slate-100 hover:border-[#26C7E8]'
            }`}
          >
            {spec.title}
            {progressLabel ? ` · ${progressLabel}` : ''}
          </button>
        </Html>
      )}
    </group>
  );
}

/**
 * Full Floating Domain Archipelago + curved glowing golden celestial pathways (Screenshots 762 & 764).
 */
export function LearningDomainArchipelago3D({
  hubCenter = [0, 0, 0],
  worlds = NAKSH_DOMAIN_WORLDS,
  scale = 1,
  showLabels = true,
  showHub = false,
  onSelectDomain,
}: {
  hubCenter?: [number, number, number];
  worlds?: DomainWorldSpec[];
  scale?: number;
  showLabels?: boolean;
  showHub?: boolean;
  onSelectDomain?: (spec: DomainWorldSpec) => void;
}) {
  const pathGeometries = useMemo(() => {
    const origin = new THREE.Vector3(...hubCenter);
    return worlds.map((w) => {
      const target = new THREE.Vector3(...w.position);
      const mid = origin
        .clone()
        .add(target)
        .multiplyScalar(0.5)
        .add(new THREE.Vector3(0, 2.6, 0));
      const curve = new THREE.QuadraticBezierCurve3(origin, mid, target);
      return new THREE.TubeGeometry(curve, 24, 0.065, 8, false);
    });
  }, [hubCenter, worlds]);

  useEffect(() => {
    return () => {
      pathGeometries.forEach((g) => g.dispose());
    };
  }, [pathGeometries]);

  return (
    <group scale={scale}>
      {showHub && (
        <FloatingDomainWorld3D
          spec={{
            id: 'world-hub',
            title: 'Innovation Hub',
            domainKey: 'technology',
            position: hubCenter,
            primaryColor: '#F2BB58',
            accentColor: '#26C7E8',
            kind: 'hub',
          }}
          scale={1.15}
          showLabel={showLabels}
          onSelect={onSelectDomain}
        />
      )}

      {pathGeometries.map((geom, idx) => (
        <mesh key={idx} geometry={geom}>
          <meshStandardMaterial
            color="#F2BB58"
            emissive="#F59E0B"
            emissiveIntensity={0.85}
            transparent
            opacity={0.62}
          />
        </mesh>
      ))}

      {worlds.map((spec) => (
        <FloatingDomainWorld3D
          key={spec.id}
          spec={spec}
          showLabel={showLabels}
          onSelect={onSelectDomain}
        />
      ))}
    </group>
  );
}
