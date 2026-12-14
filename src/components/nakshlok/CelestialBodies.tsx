import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { CosmicGalaxyNode, CosmicMoonNode, CosmicPlanetNode, CosmicSunNode } from './cosmicHierarchy';
import {
  createAtmosphereShader,
  createCoronaShader,
  createMoonTextureSet,
  createPlanetaryRingTexture,
  createPlanetaryTextureSet,
  createSunSurfaceShader,
  createTwinkleStarfieldShader,
  createVolumetricNebulaTexture,
  disposePlanetaryTextureSet,
} from './cosmicMaterials';

// Module-level pooled math temporaries to avoid per-frame GC allocations
const _tmpColor = new THREE.Color();

export function DeepSpaceBackground3D({ isSoftwareGl }: { isSoftwareGl: boolean }) {
  const starPointsRef = useRef<THREE.Points>(null);
  const dustPointsRef = useRef<THREE.Points>(null);
  const count = isSoftwareGl ? 1200 : 2800;
  const dustCount = isSoftwareGl ? 240 : 600;

  const starShader = useMemo(() => createTwinkleStarfieldShader(), []);

  const { positions, colors, sizes, phases } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);
    const ph = new Float32Array(count);
    const palette = [
      new THREE.Color('#FFFFFF'),
      new THREE.Color('#BAE6FD'),
      new THREE.Color('#F2BB58'),
      new THREE.Color('#C4B5FD'),
      new THREE.Color('#FDBA74'),
    ];
    for (let i = 0; i < count; i += 1) {
      const r = 85 + ((i * 37) % 130);
      const theta = i * 2.39996;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);

      const c = palette[i % palette.length];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      sz[i] = i % 19 === 0 ? 3.2 : i % 7 === 0 ? 2.1 : 1.15;
      ph[i] = (i * 0.618) % (Math.PI * 2);
    }
    return { positions: pos, colors: col, sizes: sz, phases: ph };
  }, [count]);

  const dustData = useMemo(() => {
    const pos = new Float32Array(dustCount * 3);
    const col = new Float32Array(dustCount * 3);
    const c1 = new THREE.Color('#26C7E8');
    const c2 = new THREE.Color('#7654DA');
    for (let i = 0; i < dustCount; i += 1) {
      const r = 10 + (i % 48) * 1.3;
      const a = i * 1.71;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.sin(i * 3.1) - 0.5) * 26;
      pos[i * 3 + 2] = Math.sin(a) * r;
      _tmpColor.copy(i % 2 === 0 ? c1 : c2);
      col[i * 3] = _tmpColor.r;
      col[i * 3 + 1] = _tmpColor.g;
      col[i * 3 + 2] = _tmpColor.b;
    }
    return { pos, col };
  }, [dustCount]);

  useEffect(() => {
    return () => {
      starShader.dispose();
    };
  }, [starShader]);

  useFrame(({ clock }, delta) => {
    starShader.uniforms.uTime.value = clock.getElapsedTime();
    if (starPointsRef.current) {
      starPointsRef.current.rotation.y += delta * 0.004;
    }
    if (dustPointsRef.current) {
      dustPointsRef.current.rotation.y -= delta * 0.012;
    }
  });

  return (
    <group>
      <points ref={starPointsRef} material={starShader}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-aColor" args={[colors, 3]} />
          <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
          <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        </bufferGeometry>
      </points>

      <points ref={dustPointsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustData.pos, 3]} />
          <bufferAttribute attach="attributes-color" args={[dustData.col, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.18}
          vertexColors
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
    </group>
  );
}

export function SpiralGalaxy3D({
  galaxy,
  isSelected,
  isSoftwareGl,
  showLabel,
  onSelect,
}: {
  galaxy: CosmicGalaxyNode;
  isSelected: boolean;
  isSoftwareGl: boolean;
  showLabel: boolean;
  onSelect: () => void;
}) {
  const spiralRef = useRef<THREE.Points>(null);
  const nebulaGroupRef = useRef<THREE.Group>(null);
  const count = isSoftwareGl ? 750 : 1800;

  const { positions, colors } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const inner = new THREE.Color(galaxy.coreColor);
    const outer = new THREE.Color(galaxy.armColor);
    const arms = 4;

    for (let i = 0; i < count; i += 1) {
      const ratio = Math.pow(i / count, 0.88);
      const radius = 3.2 + ratio * 30;
      const armAngle = ((i % arms) / arms) * Math.PI * 2;
      const spinAngle = radius * 0.22;
      const scatter =
        (Math.sin(i * 19.3) * 0.55 + Math.cos(i * 7.1) * 0.55) * (0.9 + ratio * 2.5);

      pos[i * 3] = Math.cos(armAngle + spinAngle) * radius + scatter;
      pos[i * 3 + 1] = Math.sin(i * 11.7) * (2.6 * (1 - ratio * 0.65));
      pos[i * 3 + 2] = Math.sin(armAngle + spinAngle) * radius + Math.cos(i * 13.1) * 1.9;

      _tmpColor.copy(inner).lerp(outer, ratio);
      col[i * 3] = _tmpColor.r;
      col[i * 3 + 1] = _tmpColor.g;
      col[i * 3 + 2] = _tmpColor.b;
    }
    return { positions: pos, colors: col };
  }, [count, galaxy.armColor, galaxy.coreColor]);

  // Multi-layered volumetric nebula puff textures instead of a single flat plane
  const nebulaTextures = useMemo(
    () => [
      createVolumetricNebulaTexture(galaxy.coreColor, galaxy.armColor, 1),
      createVolumetricNebulaTexture(galaxy.armColor, '#7654DA', 5),
    ],
    [galaxy.armColor, galaxy.coreColor],
  );

  useEffect(() => {
    return () => {
      nebulaTextures.forEach((t) => t.dispose());
    };
  }, [nebulaTextures]);

  const cloudSlices = useMemo(
    () => [
      { pos: [0, -3.5, -6] as [number, number, number], rot: [-0.4, 0.2, 0.3] as [number, number, number], scale: 38, texIdx: 0, opacity: 0.28 },
      { pos: [-8, 2.2, -10] as [number, number, number], rot: [0.35, -0.5, 0.9] as [number, number, number], scale: 30, texIdx: 1, opacity: 0.22 },
      { pos: [9, -1.5, -9] as [number, number, number], rot: [-0.7, 0.45, -0.4] as [number, number, number], scale: 32, texIdx: 0, opacity: 0.22 },
      { pos: [2, 4.5, -14] as [number, number, number], rot: [0.15, 0.2, 1.4] as [number, number, number], scale: 42, texIdx: 1, opacity: 0.18 },
      { pos: [-5, -5.0, 4] as [number, number, number], rot: [-1.1, 0.25, 0.7] as [number, number, number], scale: 28, texIdx: 1, opacity: 0.16 },
      { pos: [6, 3.0, 6] as [number, number, number], rot: [0.95, -0.35, -0.6] as [number, number, number], scale: 26, texIdx: 0, opacity: 0.16 },
    ],
    [],
  );

  useFrame((_, delta) => {
    if (spiralRef.current) {
      spiralRef.current.rotation.y += delta * 0.022;
    }
    if (nebulaGroupRef.current) {
      nebulaGroupRef.current.rotation.y -= delta * 0.008;
    }
  });

  return (
    <group position={galaxy.center}>
      <points ref={spiralRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={isSelected ? 0.34 : 0.26}
          vertexColors
          transparent
          opacity={0.82}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Multi-layered 3D Volumetric Nebula Clouds */}
      <group ref={nebulaGroupRef}>
        {cloudSlices.map((slice, idx) => (
          <mesh key={idx} position={slice.pos} rotation={slice.rot}>
            <planeGeometry args={[slice.scale, slice.scale]} />
            <meshBasicMaterial
              map={nebulaTextures[slice.texIdx]}
              transparent
              opacity={slice.opacity}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {showLabel && (
        <Html position={[0, 8.8, 0]} center distanceFactor={36} zIndexRange={[10, 0]}>
          <button
            type="button"
            onClick={onSelect}
            className={`px-2.5 py-1 rounded border text-[11px] font-semibold tracking-wider uppercase whitespace-nowrap transition-colors cursor-pointer ${
              isSelected
                ? 'bg-[#26C7E8]/25 border-[#26C7E8] text-white'
                : 'bg-[#10172F]/90 border-white/20 text-slate-200 hover:border-[#26C7E8]/70'
            }`}
          >
            {galaxy.name}
          </button>
        </Html>
      )}
    </group>
  );
}

export function CosmicSun3D({
  sun,
  isSelected,
  showLabel,
  onSelect,
}: {
  sun: CosmicSunNode;
  isSelected: boolean;
  showLabel: boolean;
  onSelect: () => void;
}) {
  const photosphereRef = useRef<THREE.Mesh>(null);
  const coronaRef = useRef<THREE.Mesh>(null);

  const sunSurfaceShader = useMemo(
    () => createSunSurfaceShader(sun.starColor, sun.coronaColor),
    [sun.coronaColor, sun.starColor],
  );
  const coronaShader = useMemo(() => createCoronaShader(sun.coronaColor), [sun.coronaColor]);

  useEffect(() => {
    return () => {
      sunSurfaceShader.dispose();
      coronaShader.dispose();
    };
  }, [coronaShader, sunSurfaceShader]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    sunSurfaceShader.uniforms.uTime.value = t;
    coronaShader.uniforms.uTime.value = t;
    if (photosphereRef.current) {
      photosphereRef.current.rotation.y = t * 0.08;
    }
    if (coronaRef.current) {
      const pulse = 1 + Math.sin(t * 2.1) * 0.035;
      coronaRef.current.scale.set(pulse, pulse, pulse);
    }
  });

  return (
    <group>
      {/* Dynamic Solar Illumination onto Orbiting Planets & Asteroids */}
      <pointLight color="#FFF5D6" intensity={85} distance={64} decay={1.25} />
      <pointLight color={sun.starColor} intensity={35} distance={42} decay={1.4} />

      {/* Animated Plasma Photosphere Sphere */}
      <mesh
        ref={photosphereRef}
        material={sunSurfaceShader}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <sphereGeometry args={[2.35, 48, 48]} />
      </mesh>

      {/* Outer Volumetric Fresnel Solar Corona */}
      <mesh ref={coronaRef} material={coronaShader}>
        <sphereGeometry args={[3.15, 36, 36]} />
      </mesh>

      {/* Subtle Secondary Gold Flare Aura */}
      <mesh>
        <sphereGeometry args={[2.6, 28, 28]} />
        <meshBasicMaterial
          color={sun.starColor}
          transparent
          opacity={0.14}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {showLabel && (
        <Html position={[0, 3.6, 0]} center distanceFactor={24} zIndexRange={[10, 0]}>
          <button
            type="button"
            onClick={onSelect}
            className={`px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              isSelected
                ? 'bg-[#F2BB58]/25 border-[#F2BB58] text-[#F2BB58]'
                : 'bg-[#10172F]/90 border-[#F2BB58]/40 text-slate-100 hover:border-[#F2BB58]'
            }`}
          >
            {sun.targetSkill} · {sun.progressPercent}%
          </button>
        </Html>
      )}
    </group>
  );
}

export function AsteroidBelt3D({
  radius,
  isSoftwareGl,
}: {
  radius: number;
  isSoftwareGl: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const count = isSoftwareGl ? 52 : 120;

  // Perturbed rocky geometry so asteroids look like jagged space rocks, not smooth polyhedrons
  const rockGeometry = useMemo(() => {
    const geom = new THREE.DodecahedronGeometry(1, 1);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const disp = 0.78 + 0.34 * Math.abs(Math.sin(vx * 5.2 + vy * 3.7 + vz * 4.1));
      pos.setXYZ(i, vx * disp, vy * disp * 0.85, vz * disp);
    }
    geom.computeVertexNormals();
    return geom;
  }, []);

  useEffect(() => {
    return () => rockGeometry.dispose();
  }, [rockGeometry]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const rockColors = [
      new THREE.Color('#94A3B8'),
      new THREE.Color('#64748B'),
      new THREE.Color('#78716C'),
      new THREE.Color('#A8A29E'),
    ];
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (i % 7) * 0.14;
      const r = radius + Math.sin(i * 7.3) * 1.15;
      dummy.position.set(
        Math.cos(angle) * r,
        Math.cos(i * 11.1) * 0.48,
        Math.sin(angle) * r,
      );
      dummy.rotation.set(i * 0.7, i * 1.1, i * 0.3);
      const scale = 0.08 + (i % 5) * 0.032;
      dummy.scale.set(scale, scale * 0.72, scale * 1.25);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, rockColors[i % rockColors.length]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [count, radius]);

  useFrame((_, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.032;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[rockGeometry, undefined, count]}>
      <meshStandardMaterial roughness={0.86} metalness={0.22} />
    </instancedMesh>
  );
}

export function CosmicMoon3D({
  moon,
  onSelect,
}: {
  moon: CosmicMoonNode;
  onSelect: () => void;
}) {
  const { gl } = useThree();
  const moonRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const texSet = useMemo(() => {
    const maxAniso = Math.min(4, gl.capabilities.getMaxAnisotropy());
    return createMoonTextureSet(Math.round(moon.phaseOffset * 17) + 3, moon.color, maxAniso);
  }, [gl, moon.color, moon.phaseOffset]);

  useEffect(() => {
    return () => {
      texSet.map.dispose();
      texSet.bumpMap.dispose();
    };
  }, [texSet]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const angle = moon.phaseOffset + t * moon.orbitSpeed;
    if (moonRef.current) {
      moonRef.current.position.set(
        Math.cos(angle) * moon.orbitRadius,
        Math.sin(angle * 0.8) * 0.22,
        Math.sin(angle) * moon.orbitRadius,
      );
      moonRef.current.rotation.y += 0.01;
    }
  });

  return (
    <mesh
      ref={moonRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <sphereGeometry args={[0.21, 20, 20]} />
      <meshStandardMaterial
        map={texSet.map}
        bumpMap={texSet.bumpMap}
        bumpScale={0.025}
        color={moon.illuminated ? '#FDE68A' : '#FFFFFF'}
        emissive={moon.illuminated ? '#F2BB58' : hovered ? '#26C7E8' : '#000000'}
        emissiveIntensity={moon.illuminated ? 0.55 : hovered ? 0.45 : 0.04}
        roughness={0.78}
        metalness={0.12}
      />
      {hovered && (
        <Html position={[0, 0.36, 0]} center distanceFactor={11} zIndexRange={[20, 0]}>
          <div className="px-2 py-0.5 rounded bg-[#0B1022]/95 border border-[#26C7E8] text-[10px] font-medium text-white whitespace-nowrap pointer-events-none">
            Moon: {moon.title}
          </div>
        </Html>
      )}
    </mesh>
  );
}

export function CosmicPlanet3D({
  planet,
  sunPos,
  isSelected,
  showMoons,
  isSoftwareGl,
  onSelectPlanet,
  onSelectMoon,
  registerWorldPos,
}: {
  planet: CosmicPlanetNode;
  sunPos: [number, number, number];
  isSelected: boolean;
  showMoons: boolean;
  isSoftwareGl: boolean;
  onSelectPlanet: () => void;
  onSelectMoon: (moon: CosmicMoonNode) => void;
  registerWorldPos: (id: string, x: number, y: number, z: number) => void;
}) {
  const { gl } = useThree();
  const planetGroupRef = useRef<THREE.Group>(null);
  const planetMeshRef = useRef<THREE.Mesh>(null);
  const cloudMeshRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const texSet = useMemo(() => {
    const maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return createPlanetaryTextureSet(
      Math.round(planet.phaseOffset * 13) + 5,
      planet.color,
      planet.accentColor,
      maxAniso,
      isSoftwareGl,
    );
  }, [gl, isSoftwareGl, planet.accentColor, planet.color, planet.phaseOffset]);

  const ringTex = useMemo(
    () => (planet.hasRing ? createPlanetaryRingTexture(planet.accentColor, planet.color) : null),
    [planet.accentColor, planet.color, planet.hasRing],
  );

  const atmosphereShader = useMemo(
    () => createAtmosphereShader(planet.illuminated ? '#F2BB58' : planet.color, isSelected ? 0.9 : 0.62),
    [isSelected, planet.color, planet.illuminated],
  );

  useEffect(() => {
    return () => {
      disposePlanetaryTextureSet(texSet);
      ringTex?.dispose();
      atmosphereShader.dispose();
    };
  }, [atmosphereShader, ringTex, texSet]);

  const orbitRingPoints = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    const segs = 72;
    for (let i = 0; i <= segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      pts.push([Math.cos(a) * planet.orbitRadius, 0, Math.sin(a) * planet.orbitRadius]);
    }
    return pts;
  }, [planet.orbitRadius]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const angle = planet.phaseOffset + t * planet.orbitSpeed * 0.22;
    const lx = Math.cos(angle) * planet.orbitRadius;
    const lz = Math.sin(angle) * planet.orbitRadius;

    if (planetGroupRef.current) {
      planetGroupRef.current.position.set(lx, 0, lz);
      registerWorldPos(planet.id, sunPos[0] + lx, sunPos[1], sunPos[2] + lz);
    }
    if (planetMeshRef.current) {
      planetMeshRef.current.rotation.y += 0.0045;
    }
    if (cloudMeshRef.current) {
      cloudMeshRef.current.rotation.y += 0.0068;
    }
    if (beaconRef.current) {
      beaconRef.current.rotation.y = t * 1.4;
      beaconRef.current.position.y = planet.size + 0.58 + Math.sin(t * 2.5) * 0.07;
    }
  });

  const isLocked = planet.status === 'locked';
  const scaledSize = planet.size * 1.18;

  return (
    <group>
      {/* Subtle Astronomical Orbit Path */}
      <Line
        points={orbitRingPoints}
        color={isSelected ? '#26C7E8' : planet.illuminated ? '#F2BB58' : '#263D78'}
        transparent
        opacity={isSelected ? 0.58 : 0.24}
        lineWidth={isSelected ? 1.4 : 0.9}
      />

      <group ref={planetGroupRef}>
        {/* PBR Textured Spherical Planet */}
        <mesh
          ref={planetMeshRef}
          onClick={(e) => {
            e.stopPropagation();
            onSelectPlanet();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
        >
          <sphereGeometry args={[scaledSize, isSoftwareGl ? 30 : 44, isSoftwareGl ? 30 : 44]} />
          <meshStandardMaterial
            map={texSet.map}
            bumpMap={texSet.bumpMap}
            bumpScale={0.045}
            roughnessMap={texSet.roughnessMap}
            roughness={isLocked ? 0.88 : 0.65}
            metalness={0.08}
            emissive={planet.illuminated ? planet.color : hovered ? '#26C7E8' : '#000000'}
            emissiveIntensity={planet.illuminated ? 0.18 : hovered ? 0.22 : 0.02}
            opacity={isLocked ? 0.68 : 1}
            transparent={isLocked}
          />
        </mesh>

        {/* Independent Translucent Cloud Layer */}
        {texSet.cloudMap && !isLocked && (
          <mesh ref={cloudMeshRef} scale={1.022}>
            <sphereGeometry args={[scaledSize, 32, 32]} />
            <meshStandardMaterial
              map={texSet.cloudMap}
              transparent
              opacity={0.72}
              depthWrite={false}
              roughness={0.85}
            />
          </mesh>
        )}

        {/* Rayleigh Fresnel Atmospheric Limb Glow */}
        <mesh scale={1.14} material={atmosphereShader}>
          <sphereGeometry args={[scaledSize, 28, 28]} />
        </mesh>

        {/* Textured Saturn-Style Rings for Advanced / Capstone Modules */}
        {planet.hasRing && ringTex && (
          <mesh rotation={[Math.PI / 2.45, 0.22, 0]}>
            <ringGeometry args={[scaledSize * 1.38, scaledSize * 2.15, 64]} />
            <meshStandardMaterial
              map={ringTex}
              transparent
              opacity={0.86}
              side={THREE.DoubleSide}
              depthWrite={false}
              roughness={0.58}
            />
          </mesh>
        )}

        {/* Accomplishment Starlight Crystal Above Mastered Planets */}
        {planet.illuminated && (
          <mesh ref={beaconRef} position={[0, scaledSize + 0.58, 0]}>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial
              color="#F2BB58"
              emissive="#F2BB58"
              emissiveIntensity={1.55}
              metalness={0.6}
              roughness={0.2}
            />
          </mesh>
        )}

        {/* Orbiting Cratered 3D Subskill Moons */}
        {showMoons &&
          planet.moons.map((moon) => (
            <CosmicMoon3D
              key={moon.id}
              moon={moon}
              onSelect={() => onSelectMoon(moon)}
            />
          ))}

        {/* Clean Interactive Label on Hover or Planet Focus */}
        {(hovered || isSelected) && (
          <Html position={[0, -scaledSize - 0.55, 0]} center distanceFactor={16} zIndexRange={[10, 0]}>
            <button
              type="button"
              onClick={onSelectPlanet}
              className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap border cursor-pointer ${
                isSelected
                  ? 'bg-[#26C7E8]/25 border-[#26C7E8] text-white'
                  : 'bg-[#10172F]/95 border-[#263D78] text-slate-100'
              }`}
            >
              {planet.title} · {planet.phaseName}
            </button>
          </Html>
        )}
      </group>
    </group>
  );
}
