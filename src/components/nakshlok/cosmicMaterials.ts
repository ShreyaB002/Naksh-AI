import * as THREE from 'three';

export type PlanetBiome = 'terrestrial' | 'gas_giant' | 'ice_crystal' | 'volcanic' | 'nebula_world';

export interface PlanetaryTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture | null;
  biome: PlanetBiome;
}

export interface MoonTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

// Fast deterministic seeded hash & 2D fractal Brownian motion
function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2D(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    value += amp * smoothNoise2D(x * freq, y * freq, seed + i * 17.3);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.max(0, Math.min(255, Math.round(a + (b - a) * t)));
}

export function pickBiome(seed: number): PlanetBiome {
  const biomes: PlanetBiome[] = [
    'terrestrial',
    'gas_giant',
    'ice_crystal',
    'volcanic',
    'nebula_world',
  ];
  return biomes[Math.abs(Math.round(seed)) % biomes.length];
}

/**
 * Generates high-resolution equirectangular planetary diffuse, bump, roughness,
 * and cloud textures with SRGBColorSpace for albedo and NoColorSpace for data maps.
 */
export function createPlanetaryTextureSet(
  seed: number,
  primaryHex: string,
  accentHex: string,
  maxAnisotropy = 4,
  lowRes = false,
): PlanetaryTextureSet {
  const width = lowRes ? 384 : 768;
  const height = lowRes ? 192 : 384;
  const biome = pickBiome(seed);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(width, height);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d')!;
  const roughImg = roughCtx.createImageData(width, height);

  const [pr, pg, pb] = hexToRgb(primaryHex);
  const [ar, ag, ab] = hexToRgb(accentHex);

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    const lat = Math.abs(v - 0.5) * 2; // 0 equator -> 1 poles
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      // Tile seamlessly around longitude by wrapping x onto cylinder coords
      const theta = u * Math.PI * 2;
      const nx = Math.cos(theta) * 2.1 + 3.2;
      const nz = Math.sin(theta) * 2.1 + 3.2;
      const ny = v * 4.2;

      const idx = (y * width + x) * 4;
      let r = pr;
      let g = pg;
      let b = pb;
      let bumpVal = 128;
      let roughVal = 165;

      if (biome === 'gas_giant') {
        const swirl = fbm2D(nx * 1.4, ny * 2.5, seed, 4);
        const band = 0.5 + 0.5 * Math.sin(v * Math.PI * 14 + swirl * 4.8);
        const storm = fbm2D(nx * 2.6 + swirl, ny * 2.6, seed + 9, 4);
        r = lerpChannel(pr, ar, band * 0.72 + storm * 0.28);
        g = lerpChannel(pg, ag, band * 0.72 + storm * 0.28);
        b = lerpChannel(pb, ab, band * 0.72 + storm * 0.28);
        // Subtle Great Red/Cyan Spot eddy
        const spotDist = Math.hypot((u - 0.36) * 2.5, (v - 0.62) * 3.8);
        if (spotDist < 0.36) {
          const spotBlend = 1 - spotDist / 0.36;
          r = lerpChannel(r, 248, spotBlend * 0.65);
          g = lerpChannel(g, 200, spotBlend * 0.55);
          b = lerpChannel(b, 125, spotBlend * 0.4);
        }
        bumpVal = Math.round(118 + band * 26 + storm * 18);
        roughVal = Math.round(145 + band * 35);
      } else if (biome === 'terrestrial') {
        const cont = fbm2D(nx * 1.15, ny * 1.15, seed, 5);
        const detail = fbm2D(nx * 3.6, ny * 3.6, seed + 31, 3);
        const polarIce = lat > 0.84 - detail * 0.1;

        if (polarIce) {
          r = 232;
          g = 242;
          b = 252;
          bumpVal = 168;
          roughVal = 95;
        } else if (cont < 0.49) {
          // Deep to shallow alien ocean
          const depth = cont / 0.49;
          r = lerpChannel(12, pr * 0.6 + 24, depth);
          g = lerpChannel(28, pg * 0.72 + 44, depth);
          b = lerpChannel(68, pb * 0.85 + 52, depth);
          bumpVal = 96;
          roughVal = 52; // Glossy ocean specular response
        } else {
          // Continents & mountain ridges
          const elev = (cont - 0.49) / 0.51;
          r = lerpChannel(ar * 0.75 + 28, 224, elev * 0.75 + detail * 0.2);
          g = lerpChannel(ag * 0.78 + 38, 214, elev * 0.65 + detail * 0.25);
          b = lerpChannel(ab * 0.72 + 32, 198, elev * 0.55);
          bumpVal = Math.round(135 + elev * 115);
          roughVal = Math.round(188 + detail * 50);
        }
      } else if (biome === 'ice_crystal') {
        const crust = fbm2D(nx * 1.8, ny * 1.8, seed, 4);
        const ridge = Math.abs(fbm2D(nx * 4.1, ny * 4.1, seed + 19, 3) - 0.5) * 2;
        const crack = ridge < 0.14 ? 1 - ridge / 0.14 : 0;
        r = lerpChannel(175, 240, crust);
        g = lerpChannel(215, 250, crust);
        b = lerpChannel(245, 255, crust);
        r = lerpChannel(r, ar, crack * 0.65);
        g = lerpChannel(g, Math.max(ag, 210), crack * 0.75);
        b = lerpChannel(b, 255, crack * 0.85);
        bumpVal = Math.round(150 - crack * 95 + crust * 60);
        roughVal = Math.round(62 + (1 - crack) * 75);
      } else if (biome === 'volcanic') {
        const basalt = fbm2D(nx * 2.0, ny * 2.0, seed, 4);
        const fissureNoise = Math.abs(fbm2D(nx * 4.4, ny * 4.4, seed + 51, 3) - 0.5) * 2;
        const lava = fissureNoise < 0.15 ? 1 - fissureNoise / 0.15 : 0;
        r = lerpChannel(32, 74, basalt);
        g = lerpChannel(26, 48, basalt);
        b = lerpChannel(42, 68, basalt);
        r = lerpChannel(r, 255, lava * 0.96);
        g = lerpChannel(g, 148, lava * 0.88);
        b = lerpChannel(b, 42, lava * 0.55);
        bumpVal = Math.round(145 + basalt * 95 - lava * 75);
        roughVal = Math.round(220 - lava * 135);
      } else {
        // nebula_world: crystalline amethyst/cyan mineral canyons
        const strata = fbm2D(nx * 1.7, ny * 2.4, seed, 5);
        const vein = Math.sin(strata * 12 + ny * 3.1) * 0.5 + 0.5;
        r = lerpChannel(pr, ar, vein);
        g = lerpChannel(pg, ag, vein);
        b = lerpChannel(pb, ab, vein);
        if (lat > 0.87) {
          r = lerpChannel(r, 238, 0.7);
          g = lerpChannel(g, 245, 0.7);
          b = lerpChannel(b, 255, 0.7);
        }
        bumpVal = Math.round(115 + strata * 115);
        roughVal = Math.round(125 + (1 - vein) * 85);
      }

      albedoImg.data[idx] = r;
      albedoImg.data[idx + 1] = g;
      albedoImg.data[idx + 2] = b;
      albedoImg.data[idx + 3] = 255;

      bumpImg.data[idx] = bumpVal;
      bumpImg.data[idx + 1] = bumpVal;
      bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;

      roughImg.data[idx] = roughVal;
      roughImg.data[idx + 1] = roughVal;
      roughImg.data[idx + 2] = roughVal;
      roughImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  // Translucent dynamic cloud layer for terrestrial & nebula worlds
  let cloudMap: THREE.CanvasTexture | null = null;
  if (biome === 'terrestrial' || biome === 'nebula_world' || biome === 'ice_crystal') {
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = width;
    cloudCanvas.height = height;
    const cloudCtx = cloudCanvas.getContext('2d')!;
    const cloudImg = cloudCtx.createImageData(width, height);
    for (let y = 0; y < height; y += 1) {
      const v = y / height;
      for (let x = 0; x < width; x += 1) {
        const u = x / width;
        const theta = u * Math.PI * 2;
        const nx = Math.cos(theta) * 2.5 + 7.1;
        const nz = Math.sin(theta) * 2.5 + 7.1;
        const n = fbm2D(nx, v * 5.2 + nz * 0.25, seed + 77, 4);
        const alpha = n > 0.53 ? Math.min(220, Math.round(((n - 0.53) / 0.47) * 280)) : 0;
        const idx = (y * width + x) * 4;
        cloudImg.data[idx] = 240;
        cloudImg.data[idx + 1] = 248;
        cloudImg.data[idx + 2] = 255;
        cloudImg.data[idx + 3] = alpha;
      }
    }
    cloudCtx.putImageData(cloudImg, 0, 0);
    cloudMap = new THREE.CanvasTexture(cloudCanvas);
    cloudMap.colorSpace = THREE.SRGBColorSpace;
    cloudMap.wrapS = THREE.RepeatWrapping;
    cloudMap.wrapT = THREE.ClampToEdgeWrapping;
    cloudMap.needsUpdate = true;
  }

  return { map, bumpMap, roughnessMap, cloudMap, biome };
}

export function createMoonTextureSet(seed: number, tintHex: string, maxAnisotropy = 4): MoonTextureSet {
  const width = 256;
  const height = 128;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = width;
  diffCanvas.height = height;
  const diffCtx = diffCanvas.getContext('2d')!;
  const diffImg = diffCtx.createImageData(width, height);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  const bumpImg = bumpCtx.createImageData(width, height);

  const [tr, tg, tb] = hexToRgb(tintHex);

  const craters = Array.from({ length: 16 }, (_, i) => ({
    u: hash2(i, 1, seed),
    v: 0.15 + hash2(i, 2, seed) * 0.7,
    r: 0.04 + hash2(i, 3, seed) * 0.08,
  }));

  for (let y = 0; y < height; y += 1) {
    const v = y / height;
    for (let x = 0; x < width; x += 1) {
      const u = x / width;
      const base = fbm2D(u * 6, v * 4, seed, 3);
      let craterOffset = 0;
      for (const c of craters) {
        const du = Math.min(Math.abs(u - c.u), 1 - Math.abs(u - c.u));
        const dv = v - c.v;
        const d = Math.hypot(du, dv);
        if (d < c.r) {
          const norm = d / c.r;
          craterOffset += norm > 0.78 ? 0.25 : -0.32 * (1 - norm);
        }
      }
      const shade = Math.max(0.25, Math.min(1.0, 0.55 + base * 0.35 + craterOffset * 0.4));
      const idx = (y * width + x) * 4;
      diffImg.data[idx] = Math.round(tr * shade + 35);
      diffImg.data[idx + 1] = Math.round(tg * shade + 38);
      diffImg.data[idx + 2] = Math.round(tb * shade + 44);
      diffImg.data[idx + 3] = 255;

      const bVal = Math.max(0, Math.min(255, Math.round((0.5 + base * 0.25 + craterOffset * 0.5) * 255)));
      bumpImg.data[idx] = bVal;
      bumpImg.data[idx + 1] = bVal;
      bumpImg.data[idx + 2] = bVal;
      bumpImg.data[idx + 3] = 255;
    }
  }

  diffCtx.putImageData(diffImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/**
 * Generates radial Saturn-style planetary rings mapped onto ringGeometry UVs.
 */
export function createPlanetaryRingTexture(accentHex: string, primaryHex: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);
  const [ar, ag, ab] = hexToRgb(accentHex);
  const [pr, pg, pb] = hexToRgb(primaryHex);

  const grad = ctx.createRadialGradient(half, half, half * 0.5, half, half, half);
  grad.addColorStop(0.0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.12, `rgba(${pr}, ${pg}, ${pb}, 0.22)`);
  grad.addColorStop(0.32, `rgba(${ar}, ${ag}, ${ab}, 0.72)`);
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.14)'); // Cassini division
  grad.addColorStop(0.55, `rgba(${ar}, ${ag}, ${ab}, 0.84)`);
  grad.addColorStop(0.78, `rgba(${pr}, ${pg}, ${pb}, 0.56)`);
  grad.addColorStop(0.92, `rgba(${ar}, ${ag}, ${ab}, 0.24)`);
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft multi-lobe volumetric nebula puff texture for layered 3D cloud volumes.
 */
export function createVolumetricNebulaTexture(
  innerHex: string,
  outerHex: string,
  seed = 1,
): THREE.CanvasTexture {
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);
  const [ir, ig, ib] = hexToRgb(innerHex);
  const [or, og, ob] = hexToRgb(outerHex);

  const coreGrad = ctx.createRadialGradient(half, half, 4, half, half, half * 0.88);
  coreGrad.addColorStop(0, `rgba(${ir}, ${ig}, ${ib}, 0.52)`);
  coreGrad.addColorStop(0.38, `rgba(${or}, ${og}, ${ob}, 0.28)`);
  coreGrad.addColorStop(1, 'rgba(8, 13, 30, 0)');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(0, 0, size, size);

  // Off-center billowing cosmic gas pockets
  for (let i = 0; i < 16; i += 1) {
    const angle = i * 2.1 + seed;
    const dist = (0.16 + (i % 5) * 0.08) * half;
    const cx = half + Math.cos(angle) * dist;
    const cy = half + Math.sin(angle * 1.13) * dist;
    const rad = (0.2 + (i % 4) * 0.08) * half;
    const puff = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    const useInner = i % 2 === 0;
    puff.addColorStop(
      0,
      useInner
        ? `rgba(${ir}, ${ig}, ${ib}, 0.24)`
        : `rgba(${or}, ${og}, ${ob}, 0.22)`,
    );
    puff.addColorStop(1, 'rgba(8, 13, 30, 0)');
    ctx.fillStyle = puff;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Character fabric/fur texture generator so character surfaces show warm woven detail.
 */
export function createCharacterFabricTexture(baseHex: string, stripeHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = stripeHex;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom GLSL Solar Photosphere shader: animated 3D turbulence, convection cells,
 * dark magnetic sunspots, and blazing Fresnel solar limb.
 */
export function createSunSurfaceShader(starHex: string, coronaHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color('#FFF7D6') },
      uMidColor: { value: new THREE.Color(starHex) },
      uFlareColor: { value: new THREE.Color(coronaHex) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vWorldPos = mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uMidColor;
      uniform vec3 uFlareColor;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec3(0.4, -0.3, 0.25);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 p = normalize(vLocalPos) * 3.1;
        float n1 = fbm(p + vec3(uTime * 0.16, -uTime * 0.11, uTime * 0.09));
        float n2 = fbm(p * 1.9 - vec3(uTime * 0.24, uTime * 0.17, -uTime * 0.14));
        float plasma = clamp(n1 * 0.65 + n2 * 0.5, 0.0, 1.0);

        vec3 viewDir = normalize(-vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, normalize(vNormal)), 0.0), 2.1);

        vec3 col = mix(uMidColor * 0.82, uCoreColor, smoothstep(0.32, 0.85, plasma));
        col = mix(col, uFlareColor * 1.45, fresnel * 0.72);
        // Extra brilliance near hot plasma cells
        col += uCoreColor * pow(plasma, 4.0) * 0.55;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Volumetric additive solar corona shader.
 */
export function createCoronaShader(coronaHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(coronaHex) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewPos)));
        float rim = pow(ndotv, 2.2) * (1.0 - smoothstep(0.65, 1.0, ndotv) * 0.25);
        float shimmer = 0.85 + 0.15 * sin(vLocalPos.x * 5.0 + vLocalPos.y * 4.0 + uTime * 2.4);
        float alpha = clamp(rim * shimmer * 0.72, 0.0, 0.85);
        gl_FragColor = vec4(uColor * 1.35, alpha);
      }
    `,
  });
}

/**
 * Rayleigh Fresnel planetary atmosphere glow shader.
 */
export function createAtmosphereShader(glowHex: string, strength = 0.65): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(glowHex) },
      uStrength: { value: strength },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float ndotv = dot(normalize(vNormal), normalize(vViewPos));
        float rim = pow(clamp(0.62 - ndotv, 0.0, 1.0), 2.4);
        gl_FragColor = vec4(uColor, rim * uStrength);
      }
    `,
  });
}

/**
 * Spectral twinkling GPU starfield shader with circular star discs.
 */
export function createTwinkleStarfieldShader(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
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
        vTwinkle = 0.65 + 0.35 * sin(uTime * 1.6 + aPhase);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (185.0 / max(-mvPosition.z, 10.0));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float dist = length(gl_PointCoord - vec2(0.5));
        if (dist > 0.5) discard;
        float core = exp(-dist * 7.2);
        float halo = smoothstep(0.5, 0.0, dist) * 0.45;
        float alpha = clamp((core + halo) * vTwinkle, 0.0, 1.0);
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
  });
}

export function disposePlanetaryTextureSet(set: PlanetaryTextureSet): void {
  set.map.dispose();
  set.bumpMap.dispose();
  set.roughnessMap.dispose();
  set.cloudMap?.dispose();
}
