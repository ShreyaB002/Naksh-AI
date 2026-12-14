import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CompanionId, EvolutionStageId } from '../../types/naksh';
import type {
  CosmicGalaxyNode,
  CosmicMoonNode,
  CosmicPlanetNode,
  CosmicSunNode,
  CosmicUniverseModel,
} from './cosmicHierarchy';
import { BalHanuman3D, LearnerAvatar3D, MythologicalCompanion3D } from './CharacterModels3D';
import { CharacterGlbModel } from './CharacterAssets3D';
import { ConstellationDome3D, MeteorShowerSystem3D } from './ConstellationAndMeteors3D';
import { GoldenAstrolabe3D, LearningDomainArchipelago3D, type DomainWorldSpec } from './DomainWorlds3D';
import {
  AsteroidBelt3D,
  CosmicPlanet3D,
  CosmicSun3D,
  DeepSpaceBackground3D,
  SpiralGalaxy3D,
} from './CelestialBodies';

export type CameraFocusLevel = 'universe' | 'galaxy' | 'sun' | 'planet';

interface CosmicUniverseCanvasProps {
  universe: CosmicUniverseModel;
  focusLevel: CameraFocusLevel;
  selectedGalaxyId: string | null;
  selectedSunId: string | null;
  selectedPlanetId: string | null;
  drishtiEnabled: boolean;
  evolutionStage: EvolutionStageId;
  activeCompanion: CompanionId;
  onSelectGalaxy: (galaxy: CosmicGalaxyNode) => void;
  onSelectSun: (sun: CosmicSunNode) => void;
  onSelectPlanet: (planet: CosmicPlanetNode, sun: CosmicSunNode) => void;
  onSelectMoon: (moon: CosmicMoonNode, planet: CosmicPlanetNode) => void;
  onClickBalHanuman?: () => void;
  onWebGLFailure?: () => void;
}

class UniverseErrorBoundary extends Component<
  { onError?: () => void; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidCatch() {
    this.props.onError?.();
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function EnvironmentRig() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    scene.environment = envTarget.texture;
    return () => {
      scene.environment = null;
      envTarget.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function SolarSystemGroup({
  sun,
  selectedSunId,
  selectedPlanetId,
  drishtiEnabled,
  isSoftwareGl,
  showSunLabel,
  onSelectSun,
  onSelectPlanet,
  onSelectMoon,
  registerWorldPos,
  planetPosMap,
}: {
  sun: CosmicSunNode;
  selectedSunId: string | null;
  selectedPlanetId: string | null;
  drishtiEnabled: boolean;
  isSoftwareGl: boolean;
  showSunLabel: boolean;
  onSelectSun: () => void;
  onSelectPlanet: (planet: CosmicPlanetNode) => void;
  onSelectMoon: (moon: CosmicMoonNode, planet: CosmicPlanetNode) => void;
  registerWorldPos: (id: string, x: number, y: number, z: number) => void;
  planetPosMap: React.MutableRefObject<Map<string, THREE.Vector3>>;
}) {
  const isSunFocused =
    selectedSunId === sun.id || sun.planets.some((p) => p.id === selectedPlanetId);

  const constellationLines = useMemo(() => {
    if (!sun.constellationComplete || sun.planets.length < 2) return [];
    const pts: Array<[number, number, number]> = [];
    for (const p of sun.planets) {
      pts.push([Math.cos(p.phaseOffset) * p.orbitRadius, 0.4, Math.sin(p.phaseOffset) * p.orbitRadius]);
    }
    return pts;
  }, [sun.constellationComplete, sun.planets]);

  const drishtiPairs = useMemo(() => {
    if (!drishtiEnabled) return [];
    const pairs: Array<[[number, number, number], [number, number, number]]> = [];
    for (let i = 0; i < sun.planets.length - 1; i += 1) {
      const a = sun.planets[i];
      const b = sun.planets[i + 1];
      const posA = planetPosMap.current.get(a.id);
      const posB = planetPosMap.current.get(b.id);
      const ax = posA ? posA.x - sun.position[0] : Math.cos(a.phaseOffset) * a.orbitRadius;
      const az = posA ? posA.z - sun.position[2] : Math.sin(a.phaseOffset) * a.orbitRadius;
      const bx = posB ? posB.x - sun.position[0] : Math.cos(b.phaseOffset) * b.orbitRadius;
      const bz = posB ? posB.z - sun.position[2] : Math.sin(b.phaseOffset) * b.orbitRadius;
      pairs.push([
        [ax, 0.35, az],
        [bx, 0.35, bz],
      ]);
    }
    return pairs;
  }, [drishtiEnabled, planetPosMap, sun.planets, sun.position]);

  return (
    <group position={sun.position}>
      <CosmicSun3D
        sun={sun}
        isSelected={selectedSunId === sun.id}
        showLabel={showSunLabel}
        onSelect={onSelectSun}
      />
      <GoldenAstrolabe3D radius={3.65} />

      {sun.planets.length >= 3 && (
        <AsteroidBelt3D
          radius={(sun.planets[1].orbitRadius + sun.planets[2].orbitRadius) / 2}
          isSoftwareGl={isSoftwareGl}
        />
      )}

      {sun.planets.map((planet) => (
        <CosmicPlanet3D
          key={planet.id}
          planet={planet}
          sunPos={sun.position}
          isSelected={selectedPlanetId === planet.id}
          showMoons={selectedPlanetId === planet.id || isSunFocused}
          isSoftwareGl={isSoftwareGl}
          onSelectPlanet={() => onSelectPlanet(planet)}
          onSelectMoon={(moon) => onSelectMoon(moon, planet)}
          registerWorldPos={registerWorldPos}
        />
      ))}

      {constellationLines.length >= 2 && (
        <Line
          points={constellationLines}
          color="#F2BB58"
          lineWidth={1.8}
          transparent
          opacity={0.85}
        />
      )}

      {drishtiPairs.map((pair, idx) => (
        <Line
          key={idx}
          points={pair}
          color="#26C7E8"
          lineWidth={1.2}
          dashed
          dashSize={0.55}
          gapSize={0.35}
          transparent
          opacity={0.55}
        />
      ))}
    </group>
  );
}

function CameraTransitionRig({
  universe,
  focusLevel,
  selectedGalaxyId,
  selectedSunId,
  selectedPlanetId,
  planetPosMap,
}: {
  universe: CosmicUniverseModel;
  focusLevel: CameraFocusLevel;
  selectedGalaxyId: string | null;
  selectedSunId: string | null;
  selectedPlanetId: string | null;
  planetPosMap: React.MutableRefObject<Map<string, THREE.Vector3>>;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const transitioningRef = useRef(true);
  const desiredPosRef = useRef(new THREE.Vector3(14, 12, 27));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 0, 0));

  useEffect(() => {
    transitioningRef.current = true;

    const galaxy =
      universe.galaxies.find((g) => g.id === selectedGalaxyId) ?? universe.galaxies[0];
    const sun =
      galaxy?.suns.find((s) => s.id === selectedSunId) ??
      universe.galaxies.flatMap((g) => g.suns).find((s) => s.id === selectedSunId) ??
      galaxy?.suns[0];
    const planet =
      sun?.planets.find((p) => p.id === selectedPlanetId) ??
      universe.galaxies
        .flatMap((g) => g.suns)
        .flatMap((s) => s.planets)
        .find((p) => p.id === selectedPlanetId);

    if (focusLevel === 'planet' && planet && sun) {
      const worldP = planetPosMap.current.get(planet.id);
      const px = worldP ? worldP.x : sun.position[0] + Math.cos(planet.phaseOffset) * planet.orbitRadius;
      const py = worldP ? worldP.y : sun.position[1];
      const pz = worldP ? worldP.z : sun.position[2] + Math.sin(planet.phaseOffset) * planet.orbitRadius;
      desiredTargetRef.current.set(px, py, pz);
      desiredPosRef.current.set(px + 2.8, py + 1.8, pz + 3.8);
    } else if (focusLevel === 'sun' && sun) {
      desiredTargetRef.current.set(...sun.position);
      desiredPosRef.current.set(sun.position[0] + 10, sun.position[1] + 9, sun.position[2] + 19);
    } else if (focusLevel === 'galaxy' && galaxy) {
      desiredTargetRef.current.set(...galaxy.center);
      desiredPosRef.current.set(galaxy.center[0] + 12, galaxy.center[1] + 16, galaxy.center[2] + 30);
    } else {
      desiredTargetRef.current.set(0, 0, 0);
      desiredPosRef.current.set(14, 12, 27);
    }
  }, [focusLevel, planetPosMap, selectedGalaxyId, selectedPlanetId, selectedSunId, universe]);

  useFrame((_, delta) => {
    if (!transitioningRef.current || !controlsRef.current) return;
    const dt = Math.min(delta, 0.05);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredPosRef.current.x, 4.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredPosRef.current.y, 4.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredPosRef.current.z, 4.5, dt);

    controlsRef.current.target.x = THREE.MathUtils.damp(controlsRef.current.target.x, desiredTargetRef.current.x, 5, dt);
    controlsRef.current.target.y = THREE.MathUtils.damp(controlsRef.current.target.y, desiredTargetRef.current.y, 5, dt);
    controlsRef.current.target.z = THREE.MathUtils.damp(controlsRef.current.target.z, desiredTargetRef.current.z, 5, dt);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPosRef.current) < 0.2 &&
      controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.2
    ) {
      transitioningRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={2.2}
      maxDistance={130}
      onStart={() => {
        transitioningRef.current = false;
      }}
    />
  );
}

export default function CosmicUniverseCanvas({
  universe,
  focusLevel,
  selectedGalaxyId,
  selectedSunId,
  selectedPlanetId,
  drishtiEnabled,
  evolutionStage,
  activeCompanion,
  onSelectGalaxy,
  onSelectSun,
  onSelectPlanet,
  onSelectMoon,
  onClickBalHanuman,
  onWebGLFailure,
}: CosmicUniverseCanvasProps) {
  const [isSoftwareGl, setIsSoftwareGl] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const planetPosMap = useRef<Map<string, THREE.Vector3>>(new Map());

  // Pooled Vector3 mutation — zero per-frame object allocations
  const registerWorldPos = (id: string, x: number, y: number, z: number) => {
    let existing = planetPosMap.current.get(id);
    if (!existing) {
      existing = new THREE.Vector3(x, y, z);
      planetPosMap.current.set(id, existing);
    } else {
      existing.set(x, y, z);
    }
  };

  // Observatory pad anchoring Bal Hanuman Gatekeeper, Learner Avatar, and Companion near active Sun
  const avatarAnchor = useMemo<[number, number, number]>(() => {
    const galaxy = universe.galaxies.find((g) => g.id === selectedGalaxyId) ?? universe.galaxies[0];
    const sun = galaxy?.suns.find((s) => s.id === selectedSunId) ?? galaxy?.suns[0];
    if (!sun) return [-4.2, 2.2, 4.2];
    return [sun.position[0] - 4.2, sun.position[1] + 2.2, sun.position[2] + 4.2];
  }, [selectedGalaxyId, selectedSunId, universe.galaxies]);

  return (
    <div className="relative w-full h-full">
      {!canvasReady && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#080D1E] text-xs font-mono text-[#26C7E8]">
          Initializing 3D Cosmic Universe &amp; Planetary Shaders...
        </div>
      )}

      <UniverseErrorBoundary onError={onWebGLFailure}>
        <Suspense fallback={null}>
          <Canvas
            dpr={isSoftwareGl ? [1, 1] : [1, 2]}
            gl={{ antialias: !isSoftwareGl, powerPreference: 'high-performance' }}
            camera={{ position: [14, 12, 27], fov: 48, near: 0.1, far: 450 }}
            onCreated={({ gl }) => {
              setCanvasReady(true);
              const ctx = gl.getContext();
              const ext = ctx.getExtension('WEBGL_debug_renderer_info');
              const renderer = ext ? String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
              if (/SwiftShader|llvmpipe|Software|Microsoft Basic/i.test(renderer)) {
                setIsSoftwareGl(true);
              }
            }}
          >
            <color attach="background" args={['#060A18']} />
            <fogExp2 attach="fog" args={['#060A18', 0.0036]} />

            <EnvironmentRig />
            <ambientLight intensity={0.34} color="#94A3B8" />
            <hemisphereLight args={['#7654DA', '#10172F', 0.42]} />

            <DeepSpaceBackground3D isSoftwareGl={isSoftwareGl} />
            <ConstellationDome3D
              totalStarsIlluminated={universe.totalStarsIlluminated}
              totalConstellations={universe.totalConstellations}
            />
            <MeteorShowerSystem3D isSoftwareGl={isSoftwareGl} />

            {/* Floating Learning Domain Archipelago connected by golden celestial pathways */}
            <LearningDomainArchipelago3D
              hubCenter={universe.galaxies[0]?.center ?? [0, 0, 0]}
              scale={1.45}
              showLabels={focusLevel === 'universe'}
              onSelectDomain={(spec: DomainWorldSpec) => {
                const match =
                  universe.galaxies.find((g) => g.domainKey === spec.domainKey) ??
                  universe.galaxies[0];
                if (match) onSelectGalaxy(match);
              }}
            />

            {universe.galaxies.map((galaxy) => (
              <group key={galaxy.id}>
                <SpiralGalaxy3D
                  galaxy={galaxy}
                  isSelected={selectedGalaxyId === galaxy.id}
                  isSoftwareGl={isSoftwareGl}
                  showLabel={focusLevel === 'universe' || focusLevel === 'galaxy'}
                  onSelect={() => onSelectGalaxy(galaxy)}
                />
                {galaxy.suns.map((sun) => (
                  <SolarSystemGroup
                    key={sun.id}
                    sun={sun}
                    selectedSunId={selectedSunId}
                    selectedPlanetId={selectedPlanetId}
                    drishtiEnabled={drishtiEnabled}
                    isSoftwareGl={isSoftwareGl}
                    showSunLabel={focusLevel !== 'planet'}
                    onSelectSun={() => onSelectSun(sun)}
                    onSelectPlanet={(planet) => onSelectPlanet(planet, sun)}
                    onSelectMoon={onSelectMoon}
                    registerWorldPos={registerWorldPos}
                    planetPosMap={planetPosMap}
                  />
                ))}
              </group>
            ))}

            {/* Visible In-Scene Observatory Terrace: Bal Hanuman Gatekeeper + Portal + Hero + Nova + Companion */}
            <group position={avatarAnchor}>
              <mesh position={[0, -0.82, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[2.5, 36]} />
                <meshStandardMaterial
                  color="#1E293B"
                  emissive="#263D78"
                  emissiveIntensity={0.35}
                  metalness={0.6}
                  roughness={0.35}
                />
              </mesh>
              <mesh position={[0, -0.81, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[2.38, 2.54, 48]} />
                <meshBasicMaterial color="#F2BB58" side={THREE.DoubleSide} />
              </mesh>
              <BalHanuman3D
                expression="waving"
                position={[-1.4, 0, 0.4]}
                scale={0.85}
                showPortal
                onClick={onClickBalHanuman}
              />
              <LearnerAvatar3D stage={evolutionStage} position={[0, 0, 0]} scale={0.95} />
              <CharacterGlbModel
                modelKey="nova"
                expression="celebrating"
                position={[0.72, 0.55, 0.48]}
                scale={0.75}
              />
              <MythologicalCompanion3D
                companion={activeCompanion}
                position={[1.38, 0.72, 0.3]}
                scale={0.85}
              />
            </group>

            <CameraTransitionRig
              universe={universe}
              focusLevel={focusLevel}
              selectedGalaxyId={selectedGalaxyId}
              selectedSunId={selectedSunId}
              selectedPlanetId={selectedPlanetId}
              planetPosMap={planetPosMap}
            />
          </Canvas>
        </Suspense>
      </UniverseErrorBoundary>
    </div>
  );
}
