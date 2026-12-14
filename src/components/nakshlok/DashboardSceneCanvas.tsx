import { Component, Suspense, useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, View } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { EvolutionStageId } from '../../types/naksh';
import { CharacterGlbModel } from './CharacterAssets3D';
import { LearnerAvatar3D } from './CharacterModels3D';
import { GoldenAstrolabe3D, LearningDomainArchipelago3D, type DomainWorldSpec } from './DomainWorlds3D';

export type HeroKey = 'arjun' | 'hanuman_hero' | 'sita' | 'krishna' | 'shiva';

interface DashboardSceneCanvasProps {
  eventSourceRef: RefObject<HTMLDivElement | null>;
  heroBannerRef: RefObject<HTMLDivElement | null>;
  universeMapRef: RefObject<HTMLDivElement | null>;
  avatarCardRef: RefObject<HTMLDivElement | null>;
  bossBattleRef: RefObject<HTMLDivElement | null>;
  trophyCardRef: RefObject<HTMLDivElement | null>;
  selectedHero: HeroKey;
  evolutionStage: EvolutionStageId;
  bossDamaged: boolean;
  onSelectDomain?: (spec: DomainWorldSpec) => void;
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function SharedRoomEnv() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

const hasWebGL = (() => {
  if (typeof document === 'undefined') return true;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return true;
    }
    return false;
  } catch {
    return false;
  }
})();

/**
 * Single shared WebGL Canvas using @react-three/drei <View> scissor viewports
 * so all 5 RPG Dashboard 3D panels share 1 single GPU context cleanly.
 */
export function DashboardSceneCanvas({
  eventSourceRef,
  heroBannerRef,
  universeMapRef,
  avatarCardRef,
  bossBattleRef,
  trophyCardRef,
  selectedHero,
  evolutionStage,
  bossDamaged,
  onSelectDomain,
}: DashboardSceneCanvasProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!hasWebGL || !mounted) return null;

  return (
    <CanvasErrorBoundary>
      <Canvas
        eventSource={eventSourceRef as RefObject<HTMLElement>}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 15,
        }}
      >
        <SharedRoomEnv />

        {/* Viewport 1: Hero Banner — Arjun & Nova Companion */}
        {heroBannerRef.current && (
          <View track={heroBannerRef as RefObject<HTMLElement>}>
            <PerspectiveCamera makeDefault position={[0, 0.25, 2.75]} fov={40} />
            <ambientLight intensity={0.75} />
            <directionalLight position={[2, 3, 3]} intensity={1.9} color="#FFFBEB" />
            <pointLight position={[-2, 1, 2]} intensity={1.4} color="#26C7E8" />
            <Suspense fallback={null}>
              <CharacterGlbModel
                modelKey={selectedHero}
                expression="waving"
                position={[-0.36, -0.78, 0]}
                rotation={[0, 0.2, 0]}
                scale={1.06}
              />
              <CharacterGlbModel
                modelKey="nova"
                expression="celebrating"
                position={[0.62, 0.22, 0.28]}
                rotation={[0, -0.25, 0]}
                scale={0.86}
              />
            </Suspense>
          </View>
        )}

        {/* Viewport 2: The Learning Universe — Floating Domain Archipelago + Golden Pathways */}
        {universeMapRef.current && (
          <View track={universeMapRef as RefObject<HTMLElement>}>
            <PerspectiveCamera makeDefault position={[0, 12, 24]} fov={45} />
            <ambientLight intensity={0.62} />
            <directionalLight position={[6, 12, 8]} intensity={1.5} color="#FFFBEB" />
            <pointLight position={[0, 2, 0]} intensity={2.2} color="#F2BB58" />
            <GoldenAstrolabe3D radius={3.2} position={[0, 0.5, 0]} />
            <LearningDomainArchipelago3D
              hubCenter={[0, 0, 0]}
              scale={0.74}
              showLabels={false}
              showHub
              onSelectDomain={onSelectDomain}
            />
            <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.55} />
          </View>
        )}

        {/* Viewport 3: Your Dashboard — Character Portrait */}
        {avatarCardRef.current && (
          <View track={avatarCardRef as RefObject<HTMLElement>}>
            <PerspectiveCamera makeDefault position={[0, 0.24, 2.25]} fov={40} />
            <ambientLight intensity={0.72} />
            <directionalLight position={[2, 3, 3]} intensity={1.8} color="#FFFBEB" />
            <pointLight position={[-2, 1, 2]} intensity={1.3} color="#7654DA" />
            <Suspense fallback={null}>
              <LearnerAvatar3D stage={evolutionStage} heroId={selectedHero} position={[0, -0.02, 0]} scale={1.06} />
            </Suspense>
            <OrbitControls enableZoom={false} enablePan={false} />
          </View>
        )}

        {/* Viewport 4: Epic Learning Battle — Bug Destroyer Boss vs Hero */}
        {bossBattleRef.current && (
          <View track={bossBattleRef as RefObject<HTMLElement>}>
            <PerspectiveCamera makeDefault position={[0, 0.35, 3.05]} fov={42} />
            <ambientLight intensity={0.62} />
            <directionalLight position={[2, 4, 3]} intensity={1.6} color="#FDE68A" />
            <pointLight position={[0, 0.8, 1.8]} intensity={2.0} color={bossDamaged ? '#26C7E8' : '#7654DA'} />
            <Suspense fallback={null}>
              <CharacterGlbModel
                modelKey={selectedHero}
                expression="celebrating"
                position={[-0.95, -0.78, 0.35]}
                rotation={[0, 0.72, 0]}
                scale={0.82}
              />
              <CharacterGlbModel
                modelKey="bug_boss"
                expression="idle"
                position={[0.52, -0.72, -0.15]}
                rotation={[0, -0.35, 0]}
                scale={bossDamaged ? 0.96 : 1.08}
              />
            </Suspense>
            <mesh position={[0, -0.82, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.85, 1.35, 36]} />
              <meshBasicMaterial color="#7654DA" transparent opacity={0.48} side={THREE.DoubleSide} />
            </mesh>
          </View>
        )}

        {/* Viewport 5: Rewards & Achievements — Golden Trophy */}
        {trophyCardRef.current && (
          <View track={trophyCardRef as RefObject<HTMLElement>}>
            <PerspectiveCamera makeDefault position={[0, 0.25, 2.05]} fov={38} />
            <ambientLight intensity={0.78} />
            <directionalLight position={[2, 3, 3]} intensity={2.1} color="#FFFBEB" />
            <pointLight position={[-1.5, 1, 2]} intensity={1.4} color="#F2BB58" />
            <Suspense fallback={null}>
              <CharacterGlbModel
                modelKey="golden_trophy"
                expression="idle"
                position={[0, -0.62, 0]}
                scale={1.2}
              />
            </Suspense>
          </View>
        )}

        <View.Port />
      </Canvas>
    </CanvasErrorBoundary>
  );
}
