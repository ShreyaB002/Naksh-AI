import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { GatekeeperExpression } from '../../types/naksh';

export type NakshModelKey =
  | 'bal_hanuman'
  | 'hanuman_hero'
  | 'sita'
  | 'arjun'
  | 'krishna'
  | 'shiva'
  | 'nova'
  | 'garuda'
  | 'airavata'
  | 'hamsa'
  | 'bug_boss'
  | 'golden_trophy';

export const MODEL_PATHS: Record<NakshModelKey, string> = {
  bal_hanuman: '/models/bal_hanuman.glb',
  hanuman_hero: '/models/hanuman_hero.glb',
  sita: '/models/sita.glb',
  arjun: '/models/arjun.glb',
  krishna: '/models/krishna.glb',
  shiva: '/models/shiva.glb',
  nova: '/models/nova.glb',
  garuda: '/models/garuda.glb',
  airavata: '/models/airavata.glb',
  hamsa: '/models/hamsa.glb',
  bug_boss: '/models/bug_boss.glb',
  golden_trophy: '/models/golden_trophy.glb',
};

export interface HeroCharacterProfile {
  id: 'hanuman_hero' | 'sita' | 'arjun' | 'krishna' | 'shiva';
  name: string;
  archetype: string;
  specialty: string;
  accent: string;
  emblem: string;
  quote: string;
}

export const LEGENDARY_HERO_ROSTER: HeroCharacterProfile[] = [
  {
    id: 'hanuman_hero',
    name: 'Hanuman',
    archetype: 'The Determined Achiever',
    specialty: 'Unstoppable Daily Streaks & Coding Sprints',
    accent: '#F97316',
    emblem: 'Golden Gada',
    quote: 'No obstacle can outlast steady daily courage.',
  },
  {
    id: 'sita',
    name: 'Sita',
    archetype: 'The Compassionate Explorer',
    specialty: 'Design Thinking, Systems & Creative Craft',
    accent: '#F472B6',
    emblem: 'Starlight Lotus',
    quote: 'Empathy turns complex problems into human breakthroughs.',
  },
  {
    id: 'arjun',
    name: 'Arjun',
    archetype: 'The Focused Learner',
    specialty: 'Deep Mastery, Precision Roadmaps & Quests',
    accent: '#26C7E8',
    emblem: 'Cosmic Bow',
    quote: 'Aim every hour at one clear target and never miss.',
  },
  {
    id: 'krishna',
    name: 'Krishna',
    archetype: 'The Creative Thinker',
    specialty: 'Strategic Synthesis, AI & Lateral Insight',
    accent: '#A78BFA',
    emblem: 'Morpankh & Bansuri',
    quote: 'Every concept harmonizes once you see the pattern behind it.',
  },
  {
    id: 'shiva',
    name: 'Shiva',
    archetype: 'The Balanced Mind',
    specialty: 'Deep Focus, Security & Core Architecture',
    accent: '#F2BB58',
    emblem: 'Crescent & Trishul',
    quote: 'Stillness under pressure reveals the clean foundation.',
  },
];

function mapExpressionToClip(
  expression: GatekeeperExpression | undefined,
  availableNames: string[],
): string {
  const desired = (() => {
    switch (expression) {
      case 'greeting':
      case 'waving':
        return 'Wave';
      case 'walking':
        return 'Walk';
      case 'talking':
      case 'encouraging':
        return 'Talk';
      case 'celebrating':
      case 'laughing':
        return 'Celebrate';
      case 'thinking':
      case 'listening':
        return 'Think';
      default:
        return 'Idle';
    }
  })();

  if (availableNames.includes(desired)) return desired;
  if (availableNames.includes('Fly') && expression === 'celebrating') return 'Fly';
  return availableNames[0] ?? 'Idle';
}

export function CharacterGlbModel({
  modelKey,
  expression = 'idle',
  position = [0, -0.75, 0],
  rotation = [0, 0, 0],
  scale = 1,
  onClick,
}: {
  modelKey: NakshModelKey;
  expression?: GatekeeperExpression;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  onClick?: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const url = MODEL_PATHS[modelKey];
  const gltf = useGLTF(url);

  const clonedScene = useMemo(() => {
    const copy = cloneSkinned(gltf.scene);
    copy.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return copy;
  }, [gltf.scene]);

  const { actions, names } = useAnimations(gltf.animations, groupRef);
  const currentClipRef = useRef<string | null>(null);

  useEffect(() => {
    const targetName = mapExpressionToClip(expression, names);
    const nextAction = actions[targetName];
    if (!nextAction) return;

    const prevName = currentClipRef.current;
    if (prevName && prevName !== targetName && actions[prevName]) {
      actions[prevName]!.fadeOut(0.26);
    }
    nextAction.reset().fadeIn(0.26).play();
    currentClipRef.current = targetName;
  }, [actions, expression, names]);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    // Gentle presentation micro-turn without overriding rigged skeleton tracks
    const t = clock.getElapsedTime();
    groupRef.current.rotation.y = rotation[1] + Math.sin(t * 0.7) * 0.12;
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      scale={scale}
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      <primitive object={clonedScene} />
    </group>
  );
}

/**
 * Golden Celestial Rune Archway (from Screenshot 757) framing Bal Hanuman Gatekeeper.
 */
export function CelestialPortalArch3D({
  position = [0, -0.78, -0.45],
  scale = 1,
}: {
  position?: [number, number, number];
  scale?: number;
}) {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (outerRingRef.current) outerRingRef.current.rotation.z = t * 0.14;
    if (innerRingRef.current) innerRingRef.current.rotation.z = -t * 0.22;
  });

  return (
    <group position={position} scale={scale}>
      {/* Golden Stone Pedestal Floor */}
      <mesh position={[0, 0.02, 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.72, 1.35, 48]} />
        <meshStandardMaterial
          color="#F2BB58"
          emissive="#F59E0B"
          emissiveIntensity={0.45}
          metalness={0.82}
          roughness={0.22}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Outer Rune Torus Arch */}
      <mesh ref={outerRingRef} position={[0, 1.05, 0]}>
        <torusGeometry args={[1.18, 0.055, 14, 64]} />
        <meshStandardMaterial
          color="#F2BB58"
          emissive="#F59E0B"
          emissiveIntensity={0.7}
          metalness={0.88}
          roughness={0.2}
        />
      </mesh>

      {/* Inner Cyan-Violet Stargate Ring */}
      <mesh ref={innerRingRef} position={[0, 1.05, 0.02]}>
        <torusGeometry args={[0.98, 0.026, 12, 56]} />
        <meshStandardMaterial
          color="#26C7E8"
          emissive="#7654DA"
          emissiveIntensity={1.1}
          metalness={0.75}
          roughness={0.2}
        />
      </mesh>

      {/* Translucent Starfield Portal Membrane */}
      <mesh position={[0, 1.05, -0.04]}>
        <circleGeometry args={[0.95, 48]} />
        <meshBasicMaterial
          color="#312E81"
          transparent
          opacity={0.34}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Flanking Golden Pillars */}
      {[-1.12, 1.12].map((x, idx) => (
        <mesh key={idx} position={[x, 0.62, 0.08]}>
          <cylinderGeometry args={[0.075, 0.095, 1.24, 14]} />
          <meshStandardMaterial color="#D97706" metalness={0.86} roughness={0.22} />
        </mesh>
      ))}
    </group>
  );
}

// Preload core hero & gatekeeper models in the background
Object.values(MODEL_PATHS).forEach((p) => {
  try {
    useGLTF.preload(p);
  } catch {
    // Ignore SSR/non-browser preload
  }
});
