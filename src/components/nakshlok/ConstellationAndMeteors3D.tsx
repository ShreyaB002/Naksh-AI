import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';

const METEOR_POOL_COUNT = 14;
const EMBERS_PER_METEOR = 14;
const TOTAL_EMBERS = METEOR_POOL_COUNT * EMBERS_PER_METEOR;

interface MeteorTrack {
  start: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  length: number;
  cycleDuration: number;
  phaseOffset: number;
  activeWindow: number;
  tint: THREE.Color;
  quat: THREE.Quaternion;
}

const _pos = new THREE.Vector3();
const _tail = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function createMeteorStreakMaterial(tint: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uHeadColor: { value: new THREE.Color('#FFFBEB') },
      uTailColor: { value: tint.clone() },
      uIntensity: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying float vAlong;
      void main() {
        vUv = uv;
        // ConeGeometry runs along Y from -height/2 (base/head) to +height/2 (tip/tail)
        vAlong = clamp(uv.y, 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uHeadColor;
      uniform vec3 uTailColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying float vAlong;
      void main() {
        float headGlow = pow(1.0 - vAlong, 2.2);
        float ribbonFade = smoothstep(1.0, 0.05, vAlong);
        float radialEdge = sin(vUv.x * 3.14159265);
        vec3 col = mix(uTailColor, uHeadColor, headGlow);
        float alpha = ribbonFade * (0.28 + 0.72 * abs(radialEdge)) * uIntensity;
        gl_FragColor = vec4(col * (1.2 + headGlow * 1.4), alpha);
      }
    `,
  });
}

function createEmberShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: {
        value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      uniform float uPixelRatio;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (160.0 / max(-mv.z, 8.0));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        if (vAlpha <= 0.01) discard;
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = exp(-d * 6.5);
        gl_FragColor = vec4(vColor * 1.35, glow * vAlpha);
      }
    `,
  });
}

function createDiffractionStarShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: {
        value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;
      void main() {
        vColor = aColor;
        vTwinkle = 0.72 + 0.28 * sin(uTime * 2.1 + aPhase);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (230.0 / max(-mv.z, 12.0));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;
        float core = exp(-d * 9.0);
        // Subtle astronomical diffraction cross-flares
        float spikeH = exp(-abs(uv.y) * 28.0) * smoothstep(0.5, 0.0, abs(uv.x));
        float spikeV = exp(-abs(uv.x) * 28.0) * smoothstep(0.5, 0.0, abs(uv.y));
        float flare = (spikeH + spikeV) * 0.55;
        float alpha = clamp((core + flare) * vTwinkle, 0.0, 1.0);
        gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.7), alpha);
      }
    `,
  });
}

/**
 * True Cinematic 3D Shooting Stars & Periodic Meteor Showers:
 * - Tapered GLSL plasma cones with incandescent white-gold cores
 * - Pooled spark/ember particle trails with zero per-frame allocations
 * - Varied diagonal trajectories, speeds, tints (gold/cyan/violet), and shower bursts
 */
export function MeteorShowerSystem3D({ isSoftwareGl = false }: { isSoftwareGl?: boolean }) {
  const activeCount = isSoftwareGl ? 8 : METEOR_POOL_COUNT;
  const groupRefs = useRef<Array<THREE.Group | null>>([]);
  const emberGeomRef = useRef<THREE.BufferGeometry>(null);

  const tracks = useMemo<MeteorTrack[]>(() => {
    const tints = [
      new THREE.Color('#26C7E8'),
      new THREE.Color('#F2BB58'),
      new THREE.Color('#A78BFA'),
      new THREE.Color('#38BDF8'),
    ];
    return Array.from({ length: activeCount }, (_, i) => {
      const azimuth = i * 1.13 + 0.4;
      const radius = 58 + (i % 4) * 14;
      const start = new THREE.Vector3(
        Math.cos(azimuth) * radius,
        24 + (i % 5) * 9,
        Math.sin(azimuth) * radius - 18,
      );
      const dir = new THREE.Vector3(
        -Math.cos(azimuth) * 0.72 + Math.sin(i * 2.1) * 0.38,
        -0.55 - (i % 3) * 0.14,
        -Math.sin(azimuth) * 0.65 + Math.cos(i * 1.7) * 0.32,
      ).normalize();

      // Tail points opposite to velocity direction (-dir)
      const tailAxis = dir.clone().negate();
      const quat = new THREE.Quaternion().setFromUnitVectors(_up, tailAxis);

      const isShowerMember = i >= activeCount - 4;
      return {
        start,
        dir,
        speed: 38 + (i % 5) * 8,
        length: 7.5 + (i % 4) * 2.6,
        cycleDuration: isShowerMember ? 13.5 : 6.2 + (i % 4) * 1.9,
        phaseOffset: isShowerMember ? 2.1 + (i % 4) * 0.38 : i * 1.45,
        activeWindow: 2.4 + (i % 3) * 0.45,
        tint: tints[i % tints.length],
        quat,
      };
    });
  }, [activeCount]);

  const coneMaterials = useMemo(
    () => tracks.map((t) => createMeteorStreakMaterial(t.tint)),
    [tracks],
  );
  const emberMaterial = useMemo(() => createEmberShader(), []);

  const emberBuffers = useMemo(() => {
    const count = activeCount * EMBERS_PER_METEOR;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    for (let m = 0; m < activeCount; m += 1) {
      const c = tracks[m].tint;
      for (let e = 0; e < EMBERS_PER_METEOR; e += 1) {
        const idx = m * EMBERS_PER_METEOR + e;
        sizes[idx] = 1.8 - (e / EMBERS_PER_METEOR) * 1.3;
        colors[idx * 3] = e < 3 ? 1.0 : c.r;
        colors[idx * 3 + 1] = e < 3 ? 0.96 : c.g;
        colors[idx * 3 + 2] = e < 3 ? 0.85 : c.b;
      }
    }
    return { count, positions, sizes, alphas, colors };
  }, [activeCount, tracks]);

  useEffect(() => {
    return () => {
      coneMaterials.forEach((m) => m.dispose());
      emberMaterial.dispose();
    };
  }, [coneMaterials, emberMaterial]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const geom = emberGeomRef.current;
    const posAttr = geom?.getAttribute('position') as THREE.BufferAttribute | undefined;
    const alphaAttr = geom?.getAttribute('aAlpha') as THREE.BufferAttribute | undefined;

    for (let i = 0; i < activeCount; i += 1) {
      const track = tracks[i];
      const grp = groupRefs.current[i];
      const cyclePos = (t + track.phaseOffset) % track.cycleDuration;
      const alive = cyclePos <= track.activeWindow;

      if (!alive) {
        if (grp) grp.visible = false;
        if (alphaAttr) {
          for (let e = 0; e < EMBERS_PER_METEOR; e += 1) {
            alphaAttr.setX(i * EMBERS_PER_METEOR + e, 0);
          }
        }
        continue;
      }

      const lifeRatio = cyclePos / track.activeWindow;
      const fadeEnvelope =
        lifeRatio < 0.14
          ? lifeRatio / 0.14
          : lifeRatio > 0.72
            ? Math.max(0, 1 - (lifeRatio - 0.72) / 0.28)
            : 1.0;

      const travelDist = cyclePos * track.speed;
      _pos.copy(track.start).addScaledVector(track.dir, travelDist);

      if (grp) {
        grp.visible = true;
        grp.position.copy(_pos);
        grp.quaternion.copy(track.quat);
        const stretch = 0.65 + Math.sin(lifeRatio * Math.PI) * 0.6;
        grp.scale.set(1, stretch, 1);
      }

      coneMaterials[i].uniforms.uIntensity.value = fadeEnvelope;

      if (posAttr && alphaAttr) {
        for (let e = 0; e < EMBERS_PER_METEOR; e += 1) {
          const idx = i * EMBERS_PER_METEOR + e;
          const trailRatio = (e + 1) / EMBERS_PER_METEOR;
          const lag = trailRatio * track.length * 1.45;
          const scatterAmp = trailRatio * 0.42;
          _tail
            .copy(_pos)
            .addScaledVector(track.dir, -lag)
            .add(
              // Deterministic micro-turbulence scatter without allocations
              _up.set(
                Math.sin(t * 9.0 + idx) * scatterAmp,
                Math.cos(t * 7.5 + idx * 1.3) * scatterAmp,
                Math.sin(t * 8.2 + idx * 0.7) * scatterAmp,
              ),
            );
          _up.set(0, 1, 0);
          posAttr.setXYZ(idx, _tail.x, _tail.y, _tail.z);
          alphaAttr.setX(idx, fadeEnvelope * (1 - trailRatio) * 0.92);
        }
      }
    }

    if (posAttr) posAttr.needsUpdate = true;
    if (alphaAttr) alphaAttr.needsUpdate = true;
  });

  return (
    <group>
      {tracks.map((track, i) => (
        <group
          key={i}
          ref={(el) => {
            groupRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Incandescent White-Gold Meteor Head Core */}
          <mesh>
            <sphereGeometry args={[0.24, 12, 12]} />
            <meshBasicMaterial color="#FFFBEB" />
          </mesh>
          {/* Soft Additive Head Bloom */}
          <mesh>
            <sphereGeometry args={[0.52, 12, 12]} />
            <meshBasicMaterial
              color={track.tint}
              transparent
              opacity={0.42}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          {/* Tapered Plasma Streak Cone extending behind the head */}
          <mesh position={[0, track.length * 0.5, 0]} material={coneMaterials[i]}>
            <coneGeometry args={[0.22, track.length, 14, 1, true]} />
          </mesh>
        </group>
      ))}

      {/* Multi-Particle Spark & Breakaway Ember Stream */}
      <points material={emberMaterial}>
        <bufferGeometry ref={emberGeomRef}>
          <bufferAttribute
            attach="attributes-position"
            args={[emberBuffers.positions, 3]}
          />
          <bufferAttribute attach="attributes-aSize" args={[emberBuffers.sizes, 1]} />
          <bufferAttribute attach="attributes-aAlpha" args={[emberBuffers.alphas, 1]} />
          <bufferAttribute attach="attributes-aColor" args={[emberBuffers.colors, 3]} />
        </bufferGeometry>
      </points>
    </group>
  );
}

interface ConstellationPattern {
  name: string;
  stars: Array<[number, number, number]>;
  edges: Array<[number, number]>;
  color: string;
}

const SKY_CONSTELLATIONS: ConstellationPattern[] = [
  {
    name: 'Nakshatra Dhanus',
    color: '#F2BB58',
    stars: [
      [-62, 34, -76],
      [-54, 41, -72],
      [-46, 37, -69],
      [-41, 46, -65],
      [-51, 29, -70],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [1, 4],
    ],
  },
  {
    name: 'Garuda Celestial',
    color: '#26C7E8',
    stars: [
      [48, 38, -74],
      [56, 44, -70],
      [65, 39, -73],
      [58, 31, -67],
      [49, 28, -72],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [1, 3],
      [3, 4],
    ],
  },
  {
    name: 'Saptarishi Arc',
    color: '#A78BFA',
    stars: [
      [-16, 48, -82],
      [-6, 45, -80],
      [4, 47, -79],
      [14, 43, -78],
      [19, 36, -77],
      [8, 35, -78],
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 3],
    ],
  },
];

/**
 * Sky-dome constellations with diffraction cross-flare star shaders & progressive golden filaments
 * that brighten as the learner illuminates planets & completes constellations.
 */
export function ConstellationDome3D({
  totalStarsIlluminated,
  totalConstellations,
}: {
  totalStarsIlluminated: number;
  totalConstellations: number;
}) {
  const starShader = useMemo(() => createDiffractionStarShader(), []);

  useEffect(() => {
    return () => {
      starShader.dispose();
    };
  }, [starShader]);

  const { positions, colors, sizes, phases, activeEdges } = useMemo(() => {
    const allStars: Array<{ pos: [number, number, number]; color: string; lit: boolean }> = [];
    const lines: Array<{ pts: [[number, number, number], [number, number, number]]; color: string; lit: boolean }> = [];

    SKY_CONSTELLATIONS.forEach((pattern, pIdx) => {
      const isPatternLit =
        totalConstellations > pIdx || totalStarsIlluminated >= (pIdx + 1) * 2;
      pattern.stars.forEach((sPos) => {
        allStars.push({ pos: sPos, color: pattern.color, lit: isPatternLit });
      });
      pattern.edges.forEach(([a, b]) => {
        lines.push({
          pts: [pattern.stars[a], pattern.stars[b]],
          color: pattern.color,
          lit: isPatternLit,
        });
      });
    });

    const pos = new Float32Array(allStars.length * 3);
    const col = new Float32Array(allStars.length * 3);
    const sz = new Float32Array(allStars.length);
    const ph = new Float32Array(allStars.length);
    const tmp = new THREE.Color();

    allStars.forEach((s, i) => {
      pos[i * 3] = s.pos[0];
      pos[i * 3 + 1] = s.pos[1];
      pos[i * 3 + 2] = s.pos[2];
      tmp.set(s.lit ? s.color : '#CBD5E1');
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
      sz[i] = s.lit ? 6.4 : 4.2;
      ph[i] = i * 0.9;
    });

    return { positions: pos, colors: col, sizes: sz, phases: ph, activeEdges: lines };
  }, [totalConstellations, totalStarsIlluminated]);

  useFrame(({ clock }) => {
    starShader.uniforms.uTime.value = clock.getElapsedTime();
  });

  return (
    <group>
      <points material={starShader}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-aColor" args={[colors, 3]} />
          <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
          <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
        </bufferGeometry>
      </points>

      {activeEdges.map((edge, idx) => (
        <Line
          key={idx}
          points={edge.pts}
          color={edge.lit ? edge.color : '#334155'}
          lineWidth={edge.lit ? 1.7 : 0.9}
          transparent
          opacity={edge.lit ? 0.72 : 0.25}
        />
      ))}
    </group>
  );
}
