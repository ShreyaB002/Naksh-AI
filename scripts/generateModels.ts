/**
 * Generates genuine rigged, bone-skinned, keyframe-animated binary .glb 3D assets
 * for NAKSH AI & NAKSH LOK into /public/models/*.glb using Three.js GLTFExporter.
 *
 * Run with: npx tsx scripts/generateModels.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

function encodeRgbaPng(width: number, height: number, rgba: Uint8ClampedArray): Buffer {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }
  const crc32 = (buf: Buffer) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter none
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

if (typeof globalThis.document === 'undefined') {
  class NodeCanvas2D {
    public width = 64;
    public height = 64;
    private pixels = new Uint8ClampedArray(64 * 64 * 4);
    getContext() {
      return {
        createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: (img: { width: number; height: number; data: Uint8ClampedArray }) => {
          this.width = img.width;
          this.height = img.height;
          this.pixels = new Uint8ClampedArray(img.data);
        },
        drawImage: () => {},
        fillRect: () => {},
        clearRect: () => {},
      };
    }
    toBlob(cb: (b: Blob) => void, mime = 'image/png') {
      const png = encodeRgbaPng(this.width, this.height, this.pixels);
      cb(new Blob([new Uint8Array(png)], { type: mime }));
    }
    toDataURL(mime = 'image/png') {
      const png = encodeRgbaPng(this.width, this.height, this.pixels);
      return `data:${mime};base64,${png.toString('base64')}`;
    }
  }
  (globalThis as unknown as { document: unknown }).document = {
    createElementNS: (_ns: string, tag: string) => (tag === 'canvas' ? new NodeCanvas2D() : {}),
    createElement: (tag: string) => (tag === 'canvas' ? new NodeCanvas2D() : {}),
  };
}

if (typeof globalThis.ImageData === 'undefined') {
  class NodeImageData {
    public data: Uint8ClampedArray;
    public width: number;
    public height: number;
    constructor(data: Uint8ClampedArray, width: number, height: number) {
      this.data = data;
      this.width = width;
      this.height = height;
    }
  }
  (globalThis as unknown as { ImageData: typeof NodeImageData }).ImageData = NodeImageData;
}

// Polyfill FileReader for Three.js GLTFExporter binary Blob serialization in Node.js
if (typeof globalThis.FileReader === 'undefined') {
  class NodeFileReader {
    public result: ArrayBuffer | string | null = null;
    public error: unknown = null;
    public onloadend: ((ev?: unknown) => void) | null = null;
    public onload: ((ev?: unknown) => void) | null = null;
    public onerror: ((ev?: unknown) => void) | null = null;

    readAsArrayBuffer(blob: Blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          this.onload?.({ target: this });
          this.onloadend?.({ target: this });
        })
        .catch((err) => {
          this.error = err;
          this.onerror?.(err);
          this.onloadend?.(err);
        });
    }

    readAsDataURL(blob: Blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString('base64');
          const mime = blob.type || 'application/octet-stream';
          this.result = `data:${mime};base64,${b64}`;
          this.onload?.({ target: this });
          this.onloadend?.({ target: this });
        })
        .catch((err) => {
          this.error = err;
          this.onerror?.(err);
          this.onloadend?.(err);
        });
    }
  }
  (globalThis as unknown as { FileReader: typeof NodeFileReader }).FileReader = NodeFileReader;
}

const OUT_DIR = path.resolve(process.cwd(), 'public/models');

function ensureOutDir() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
}

/**
 * Generates a procedural DataTexture (RGBA) so textures embed directly inside .glb
 * without needing HTMLCanvasElement in Node.
 */
function makePatternTexture(
  hexA: string,
  hexB: string,
  mode: 'weave' | 'floral' | 'gold' | 'feather' | 'hide' = 'weave',
  size = 64,
): THREE.DataTexture {
  const cA = new THREE.Color(hexA);
  const cB = new THREE.Color(hexB);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let mix = 0.08;
      if (mode === 'weave') {
        const diag = ((x + y) % 8 === 0 || (x - y + size) % 8 === 0) ? 0.28 : 0.04;
        mix = diag;
      } else if (mode === 'floral') {
        const cx = (x % 16) - 8;
        const cy = (y % 16) - 8;
        const d = Math.hypot(cx, cy);
        mix = d < 3.2 ? 0.85 : d < 5.2 ? 0.35 : 0.04;
      } else if (mode === 'gold') {
        mix = 0.25 + 0.25 * Math.sin(x * 0.4) * Math.cos(y * 0.4);
      } else if (mode === 'feather') {
        mix = Math.abs(Math.sin((x + y * 0.5) * 0.32)) * 0.45;
      } else if (mode === 'hide') {
        mix = 0.06 + 0.08 * Math.sin(x * 0.25) * Math.sin(y * 0.25);
      }
      const r = Math.round((cA.r + (cB.r - cA.r) * mix) * 255);
      const g = Math.round((cA.g + (cB.g - cA.g) * mix) * 255);
      const b = Math.round((cA.b + (cB.b - cA.b) * mix) * 255);
      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Binds any BufferGeometry to a Skeleton using vertex Y height + X lateral blend weights,
 * producing an authentic weighted SkinnedMesh ready for GLTF export.
 */
function createWeightedSkinnedMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  skeleton: THREE.Skeleton,
  name: string,
  computeWeight: (x: number, y: number, z: number) => [number, number, number, number, number, number, number, number],
): THREE.SkinnedMesh {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const pos = nonIndexed.attributes.position;
  const count = pos.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  for (let i = 0; i < count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const [b0, b1, b2, b3, w0, w1, w2, w3] = computeWeight(x, y, z);
    const sum = w0 + w1 + w2 + w3 || 1;
    skinIndices[i * 4] = b0;
    skinIndices[i * 4 + 1] = b1;
    skinIndices[i * 4 + 2] = b2;
    skinIndices[i * 4 + 3] = b3;
    skinWeights[i * 4] = w0 / sum;
    skinWeights[i * 4 + 1] = w1 / sum;
    skinWeights[i * 4 + 2] = w2 / sum;
    skinWeights[i * 4 + 3] = w3 / sum;
  }

  nonIndexed.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  nonIndexed.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  nonIndexed.computeVertexNormals();

  const mesh = new THREE.SkinnedMesh(nonIndexed, material);
  mesh.name = name;
  mesh.bind(skeleton);
  return mesh;
}

function qTrack(
  nodeName: string,
  times: number[],
  eulers: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz);
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function vTrack(
  nodeName: string,
  times: number[],
  positions: Array<[number, number, number]>,
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) values.push(x, y, z);
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

function buildHumanoidRig() {
  const root = new THREE.Bone();
  root.name = 'Root';
  root.position.set(0, 0, 0);

  const pelvis = new THREE.Bone();
  pelvis.name = 'Pelvis';
  pelvis.position.set(0, 0.52, 0);
  root.add(pelvis);

  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.set(0, 0.34, 0);
  pelvis.add(chest);

  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.42, 0);
  chest.add(head);

  const armL = new THREE.Bone();
  armL.name = 'ArmL';
  armL.position.set(-0.28, 0.24, 0);
  chest.add(armL);

  const armR = new THREE.Bone();
  armR.name = 'ArmR';
  armR.position.set(0.28, 0.24, 0);
  chest.add(armR);

  const legL = new THREE.Bone();
  legL.name = 'LegL';
  legL.position.set(-0.13, -0.04, 0);
  pelvis.add(legL);

  const legR = new THREE.Bone();
  legR.name = 'LegR';
  legR.position.set(0.13, -0.04, 0);
  pelvis.add(legR);

  // Bone indices:
  // 0 Root, 1 Pelvis, 2 Chest, 3 Head, 4 ArmL, 5 ArmR, 6 LegL, 7 LegR
  const bones = [root, pelvis, chest, head, armL, armR, legL, legR];
  const skeleton = new THREE.Skeleton(bones);
  return { root, pelvis, chest, head, armL, armR, legL, legR, skeleton };
}

function buildHumanoidAnimations(): THREE.AnimationClip[] {
  const t3 = [0, 1.0, 2.0];
  const t5 = [0, 0.4, 0.8, 1.2, 1.6];

  const idle = new THREE.AnimationClip('Idle', 2.0, [
    vTrack('Pelvis', t3, [
      [0, 0.52, 0],
      [0, 0.555, 0],
      [0, 0.52, 0],
    ]),
    qTrack('Chest', t3, [
      [0, -0.05, 0],
      [0.03, 0.06, 0],
      [0, -0.05, 0],
    ]),
    qTrack('Head', t3, [
      [0.02, -0.06, 0.02],
      [-0.03, 0.08, -0.02],
      [0.02, -0.06, 0.02],
    ]),
    qTrack('ArmL', t3, [
      [0.06, 0, -0.14],
      [0.12, 0, -0.19],
      [0.06, 0, -0.14],
    ]),
    qTrack('ArmR', t3, [
      [0.06, 0, 0.14],
      [0.12, 0, 0.19],
      [0.06, 0, 0.14],
    ]),
  ]);

  const wave = new THREE.AnimationClip('Wave', 1.6, [
    vTrack('Pelvis', [0, 0.8, 1.6], [
      [0, 0.52, 0],
      [0, 0.57, 0],
      [0, 0.52, 0],
    ]),
    qTrack('Head', [0, 0.8, 1.6], [
      [-0.04, 0.05, -0.08],
      [-0.06, -0.05, 0.08],
      [-0.04, 0.05, -0.08],
    ]),
    qTrack('ArmL', t5, [
      [0.2, 0, -2.15],
      [0.25, 0, -2.55],
      [0.2, 0, -1.95],
      [0.25, 0, -2.55],
      [0.2, 0, -2.15],
    ]),
    qTrack('ArmR', [0, 0.8, 1.6], [
      [0.12, 0, 0.25],
      [0.18, 0, 0.34],
      [0.12, 0, 0.25],
    ]),
  ]);

  const walk = new THREE.AnimationClip('Walk', 1.6, [
    vTrack('Pelvis', t5, [
      [0, 0.51, 0],
      [0, 0.57, 0],
      [0, 0.51, 0],
      [0, 0.57, 0],
      [0, 0.51, 0],
    ]),
    qTrack('LegL', t5, [
      [0.45, 0, 0],
      [0, 0, 0],
      [-0.45, 0, 0],
      [0, 0, 0],
      [0.45, 0, 0],
    ]),
    qTrack('LegR', t5, [
      [-0.45, 0, 0],
      [0, 0, 0],
      [0.45, 0, 0],
      [0, 0, 0],
      [-0.45, 0, 0],
    ]),
    qTrack('ArmL', t5, [
      [-0.42, 0, -0.15],
      [0, 0, -0.15],
      [0.42, 0, -0.15],
      [0, 0, -0.15],
      [-0.42, 0, -0.15],
    ]),
    qTrack('ArmR', t5, [
      [0.42, 0, 0.15],
      [0, 0, 0.15],
      [-0.42, 0, 0.15],
      [0, 0, 0.15],
      [0.42, 0, 0.15],
    ]),
  ]);

  const talk = new THREE.AnimationClip('Talk', 1.6, [
    qTrack('Head', t5, [
      [0.04, 0.1, 0.03],
      [-0.04, -0.1, -0.04],
      [0.05, 0.08, 0.02],
      [-0.03, -0.06, 0],
      [0.04, 0.1, 0.03],
    ]),
    qTrack('ArmL', t5, [
      [0.45, 0, -0.55],
      [0.65, 0, -0.82],
      [0.4, 0, -0.48],
      [0.62, 0, -0.75],
      [0.45, 0, -0.55],
    ]),
    qTrack('ArmR', t5, [
      [0.35, 0, 0.45],
      [0.52, 0, 0.65],
      [0.3, 0, 0.38],
      [0.48, 0, 0.58],
      [0.35, 0, 0.45],
    ]),
  ]);

  const celebrate = new THREE.AnimationClip('Celebrate', 1.6, [
    vTrack('Pelvis', t5, [
      [0, 0.52, 0],
      [0, 0.68, 0],
      [0, 0.52, 0],
      [0, 0.68, 0],
      [0, 0.52, 0],
    ]),
    qTrack('ArmL', t5, [
      [0.2, 0, -1.65],
      [0.2, 0, -2.35],
      [0.2, 0, -1.65],
      [0.2, 0, -2.35],
      [0.2, 0, -1.65],
    ]),
    qTrack('ArmR', t5, [
      [0.2, 0, 1.65],
      [0.2, 0, 2.35],
      [0.2, 0, 1.65],
      [0.2, 0, 2.35],
      [0.2, 0, 1.65],
    ]),
    qTrack('LegL', t5, [
      [0, 0, 0],
      [-0.25, 0, -0.12],
      [0, 0, 0],
      [-0.25, 0, -0.12],
      [0, 0, 0],
    ]),
    qTrack('LegR', t5, [
      [0, 0, 0],
      [-0.25, 0, 0.12],
      [0, 0, 0],
      [-0.25, 0, 0.12],
      [0, 0, 0],
    ]),
  ]);

  const think = new THREE.AnimationClip('Think', 2.0, [
    qTrack('Head', t3, [
      [-0.12, -0.08, -0.14],
      [-0.16, 0.04, -0.18],
      [-0.12, -0.08, -0.14],
    ]),
    qTrack('ArmL', t3, [
      [0.92, 0, -0.88],
      [0.98, 0, -0.94],
      [0.92, 0, -0.88],
    ]),
  ]);

  return [idle, wave, walk, talk, celebrate, think];
}

/**
 * Adds a sculpted jeweled mukut crown to any Bone (Head).
 */
function buildCrownGroup(gemHex: string, scale = 1): THREE.Group {
  const crown = new THREE.Group();
  crown.scale.setScalar(scale);
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F2BB58',
    metalness: 0.9,
    roughness: 0.18,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: gemHex,
    emissive: gemHex,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.3,
  });

  // Crown base band
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.026, 12, 32), goldMat);
  band.rotation.x = Math.PI / 2;
  crown.add(band);

  // Sculpted Lathe fluted crown spire
  const pts = [
    new THREE.Vector2(0.17, 0),
    new THREE.Vector2(0.18, 0.05),
    new THREE.Vector2(0.11, 0.13),
    new THREE.Vector2(0.045, 0.2),
    new THREE.Vector2(0.0, 0.25),
  ];
  const dome = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), goldMat);
  crown.add(dome);

  // Crown jewel cluster
  const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 1), gemMat);
  centerGem.position.set(0, 0.08, 0.175);
  crown.add(centerGem);

  for (const angle of [-0.55, 0.55]) {
    const sideGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), gemMat);
    sideGem.position.set(Math.sin(angle) * 0.17, 0.05, Math.cos(angle) * 0.17);
    crown.add(sideGem);
  }
  return crown;
}

/**
 * Builds stylized expressive eyes + smile + eyebrows onto a Head bone.
 */
function addExpressiveFace(
  headBone: THREE.Bone,
  opts: {
    zFace: number;
    eyeSpread: number;
    eyeScale?: number;
    browColor?: string;
    irisColor?: string;
    tilakType?: 'u' | 'tripundra' | 'bindi' | 'none';
    roseyCheeks?: boolean;
  },
) {
  const s = opts.eyeScale ?? 1;
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.15 });
  const irisMat = new THREE.MeshStandardMaterial({ color: opts.irisColor ?? '#2E1A12', roughness: 0.12 });
  const shineMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
  const browMat = new THREE.MeshStandardMaterial({ color: opts.browColor ?? '#3B2314', roughness: 0.65 });

  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * opts.eyeSpread, 0.04, opts.zFace);
    eyeGroup.scale.setScalar(s);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 18), scleraMat);
    sclera.scale.set(1, 1.15, 0.55);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 16), irisMat);
    iris.position.z = 0.022;
    eyeGroup.add(iris);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 10), shineMat);
    glint.position.set(0.014, 0.016, 0.052);
    eyeGroup.add(glint);

    headBone.add(eyeGroup);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.052, 6, 10), browMat);
    brow.position.set(side * opts.eyeSpread, 0.11 + 0.015 * s, opts.zFace + 0.01);
    brow.rotation.z = side === -1 ? 0.14 : -0.14;
    headBone.add(brow);
  }

  // Warm smile
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.055, -0.075, opts.zFace + 0.01),
    new THREE.Vector3(0, -0.098, opts.zFace + 0.025),
    new THREE.Vector3(0.055, -0.075, opts.zFace + 0.01),
  ]);
  const smile = new THREE.Mesh(
    new THREE.TubeGeometry(smileCurve, 12, 0.011, 8, false),
    new THREE.MeshStandardMaterial({ color: '#8C3523', roughness: 0.45 }),
  );
  headBone.add(smile);

  if (opts.roseyCheeks) {
    const blushMat = new THREE.MeshStandardMaterial({
      color: '#FB7185',
      transparent: true,
      opacity: 0.45,
      roughness: 0.8,
    });
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), blushMat);
      cheek.scale.set(1.2, 0.85, 0.4);
      cheek.position.set(side * (opts.eyeSpread + 0.06), -0.035, opts.zFace - 0.02);
      headBone.add(cheek);
    }
  }

  if (opts.tilakType === 'u') {
    const tilakMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      emissive: '#F97316',
      emissiveIntensity: 0.3,
    });
    const mark = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.036, 6, 8), tilakMat);
    mark.position.set(0, 0.135, opts.zFace + 0.015);
    headBone.add(mark);
  } else if (opts.tilakType === 'bindi') {
    const tilakMat = new THREE.MeshStandardMaterial({ color: '#EC4899', emissive: '#EC4899', emissiveIntensity: 0.35 });
    const mark = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), tilakMat);
    mark.position.set(0, 0.115, opts.zFace + 0.018);
    headBone.add(mark);
  } else if (opts.tilakType === 'tripundra') {
    const ashMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', emissive: '#E2E8F0', emissiveIntensity: 0.25 });
    for (const dy of [0.105, 0.125, 0.145]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.01, 0.012), ashMat);
      bar.position.set(0, dy, opts.zFace + 0.015);
      headBone.add(bar);
    }
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#EF4444', emissive: '#EF4444', emissiveIntensity: 0.4 }),
    );
    dot.position.set(0, 0.125, opts.zFace + 0.023);
    headBone.add(dot);
  }
}

function buildSculptedGada(): THREE.Group {
  const gada = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F2BB58', metalness: 0.9, roughness: 0.16 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#FDE047',
    emissive: '#F59E0B',
    emissiveIntensity: 0.25,
    metalness: 0.9,
    roughness: 0.18,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.48, 16), goldMat);
  shaft.position.y = 0.22;
  gada.add(shaft);

  // Fluted Lathe bulb
  const bulbPts = [
    new THREE.Vector2(0.04, 0.44),
    new THREE.Vector2(0.125, 0.51),
    new THREE.Vector2(0.14, 0.58),
    new THREE.Vector2(0.095, 0.65),
    new THREE.Vector2(0.035, 0.69),
    new THREE.Vector2(0.0, 0.74),
  ];
  const bulb = new THREE.Mesh(new THREE.LatheGeometry(bulbPts, 20), trimMat);
  gada.add(bulb);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 10, 20), goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.44;
  gada.add(collar);
  return gada;
}

/**
 * Character 1: Bal Hanuman Gatekeeper (Screenshot 755 & 757)
 * Cute childlike Bal Hanuman sitting/standing on blooming pink lotus pedestal,
 * ornate jeweled mukut crown, warm saffron dhoti draped over shoulder, rosy cheeks, curved tail, golden gada.
 */
function createBalHanumanScene(): { scene: THREE.Scene; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Scene();
  const rig = buildHumanoidRig();
  scene.add(rig.root);

  const furTex = makePatternTexture('#B9692C', '#8C4416', 'hide');
  const robeTex = makePatternTexture('#F97316', '#FBBF24', 'weave');

  const furMat = new THREE.MeshStandardMaterial({ map: furTex, roughness: 0.74 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#FAD4AE', roughness: 0.58 });
  const saffronMat = new THREE.MeshStandardMaterial({ map: robeTex, roughness: 0.54 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F2BB58', metalness: 0.88, roughness: 0.2 });

  // Sculpted Lathe childlike torso bound to Pelvis (1) & Chest (2)
  const torsoPts = [
    new THREE.Vector2(0.01, 0.36),
    new THREE.Vector2(0.24, 0.42),
    new THREE.Vector2(0.26, 0.62),
    new THREE.Vector2(0.23, 0.84),
    new THREE.Vector2(0.14, 0.96),
    new THREE.Vector2(0.01, 0.99),
  ];
  const torsoMesh = createWeightedSkinnedMesh(
    new THREE.LatheGeometry(torsoPts, 28),
    saffronMat,
    rig.skeleton,
    'BalHanumanTorso',
    (_x, y) => {
      const t = THREE.MathUtils.clamp((y - 0.42) / 0.52, 0, 1);
      return [1, 2, 0, 0, 1 - t, t, 0, 0];
    },
  );
  scene.add(torsoMesh);

  // Exposed warm chest/shoulder detail on Chest
  const shoulderPatch = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), skinMat);
  shoulderPatch.position.set(0.06, 0.26, 0.08);
  shoulderPatch.scale.set(0.85, 0.75, 0.8);
  rig.chest.add(shoulderPatch);

  // Saffron shoulder sash
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.042, 12, 28), saffronMat);
  sash.position.set(0, 0.14, 0.04);
  sash.rotation.set(0.4, 0.2, 0.55);
  rig.chest.add(sash);

  // Blooming Pink Lotus Pedestal at base (Screenshot 755)
  const lotusGroup = new THREE.Group();
  const petalShape = new THREE.Shape();
  petalShape.moveTo(0, 0);
  petalShape.quadraticCurveTo(0.16, 0.18, 0, 0.42);
  petalShape.quadraticCurveTo(-0.16, 0.18, 0, 0);
  const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#F9A8D4',
    emissive: '#EC4899',
    emissiveIntensity: 0.18,
    roughness: 0.45,
  });
  for (let ring = 0; ring < 2; ring += 1) {
    const count = ring === 0 ? 8 : 10;
    const rad = ring === 0 ? 0.36 : 0.46;
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2 + ring * 0.28;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.position.set(Math.cos(a) * rad, 0.04 + ring * 0.02, Math.sin(a) * rad);
      petal.rotation.order = 'YXZ';
      petal.rotation.y = -a + Math.PI / 2;
      petal.rotation.x = ring === 0 ? 0.95 : 1.18;
      lotusGroup.add(petal);
    }
  }
  const lotusCushion = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.08, 28), goldMat);
  lotusCushion.position.y = 0.04;
  lotusGroup.add(lotusCushion);
  scene.add(lotusGroup);

  // Arms & Hands on ArmL / ArmR
  for (const side of [-1, 1]) {
    const bone = side === -1 ? rig.armL : rig.armR;
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.22, 10, 16), skinMat);
    armMesh.position.set(side * 0.06, -0.14, 0.02);
    armMesh.rotation.z = side * 0.18;
    bone.add(armMesh);

    const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.016, 10, 20), goldMat);
    bangle.rotation.x = Math.PI / 2;
    bangle.position.set(side * 0.09, -0.24, 0.02);
    bone.add(bangle);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 14), skinMat);
    hand.position.set(side * 0.1, -0.3, 0.03);
    bone.add(hand);

    if (side === 1) {
      const gada = buildSculptedGada();
      gada.position.set(0.11, -0.28, 0.06);
      gada.rotation.set(0.35, 0, -0.22);
      bone.add(gada);
    }
  }

  // Legs + golden anklets
  for (const side of [-1, 1]) {
    const leg = side === -1 ? rig.legL : rig.legR;
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 10, 16), saffronMat);
    legMesh.position.set(0, -0.16, 0);
    leg.add(legMesh);

    const anklet = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 18), goldMat);
    anklet.rotation.x = Math.PI / 2;
    anklet.position.set(0, -0.32, 0.02);
    leg.add(anklet);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 14), skinMat);
    foot.scale.set(0.9, 0.65, 1.35);
    foot.position.set(0, -0.38, 0.05);
    leg.add(foot);
  }

  // Curved playful monkey tail on Pelvis
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, -0.22),
    new THREE.Vector3(0.08, 0.18, -0.42),
    new THREE.Vector3(0.2, 0.44, -0.45),
    new THREE.Vector3(0.12, 0.62, -0.34),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 20, 0.036, 10, false), furMat);
  rig.pelvis.add(tail);

  // Head: rounded fluffy monkey head + cream muzzle + cute ears + ornate mukut crown
  const headBase = new THREE.Mesh(new THREE.SphereGeometry(0.35, 28, 28), furMat);
  rig.head.add(headBase);

  const hairTuft = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 14), furMat);
  hairTuft.position.set(0, 0.36, 0.06);
  hairTuft.rotation.x = 0.25;
  rig.head.add(hairTuft);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.255, 22, 22), skinMat);
  muzzle.scale.set(1.06, 0.86, 0.65);
  muzzle.position.set(0, -0.04, 0.22);
  rig.head.add(muzzle);

  const upperMask = new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 20), skinMat);
  upperMask.scale.set(0.95, 0.72, 0.55);
  upperMask.position.set(0, 0.09, 0.21);
  rig.head.add(upperMask);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), skinMat);
    ear.scale.set(0.8, 1.0, 0.55);
    ear.position.set(side * 0.34, 0.02, 0.01);
    rig.head.add(ear);
  }

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 12, 12),
    new THREE.MeshStandardMaterial({ color: '#9A3412', roughness: 0.45 }),
  );
  nose.position.set(0, -0.01, 0.385);
  rig.head.add(nose);

  addExpressiveFace(rig.head, {
    zFace: 0.33,
    eyeSpread: 0.11,
    eyeScale: 1.28,
    tilakType: 'u',
    roseyCheeks: true,
    irisColor: '#2B160C',
  });

  const crown = buildCrownGroup('#F97316', 1.05);
  crown.position.set(0, 0.3, 0.04);
  crown.rotation.x = 0.12;
  rig.head.add(crown);

  return { scene, animations: buildHumanoidAnimations() };
}

/**
 * Characters 2–6: The 5 Distinct Legendary Heroes (Screenshot 763) + Nova
 */
type HeroArchetype = 'hanuman_hero' | 'sita' | 'arjun' | 'krishna' | 'shiva';

function createLegendHeroScene(archetype: HeroArchetype): { scene: THREE.Scene; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Scene();
  const rig = buildHumanoidRig();
  scene.add(rig.root);

  const paletteMap: Record<
    HeroArchetype,
    {
      skin: string;
      jacketA: string;
      jacketB: string;
      pants: string;
      hair: string;
      accent: string;
      tilak: 'u' | 'tripundra' | 'bindi' | 'none';
      pattern: 'weave' | 'floral' | 'gold';
    }
  > = {
    hanuman_hero: {
      skin: '#F3BE92',
      jacketA: '#DC2626',
      jacketB: '#F59E0B',
      pants: '#1E293B',
      hair: '#29150B',
      accent: '#F59E0B',
      tilak: 'u',
      pattern: 'weave',
    },
    sita: {
      skin: '#F5C9A8',
      jacketA: '#C084FC',
      jacketB: '#F472B6',
      pants: '#312E81',
      hair: '#1E1B2E',
      accent: '#F472B6',
      tilak: 'bindi',
      pattern: 'floral',
    },
    arjun: {
      skin: '#F2C19B',
      jacketA: '#172554',
      jacketB: '#F2BB58',
      pants: '#0F172A',
      hair: '#141320',
      accent: '#F2BB58',
      tilak: 'u',
      pattern: 'weave',
    },
    krishna: {
      skin: '#60A5FA',
      jacketA: '#4C1D95',
      jacketB: '#F2BB58',
      pants: '#1E1B4B',
      hair: '#0F172A',
      accent: '#26C7E8',
      tilak: 'u',
      pattern: 'gold',
    },
    shiva: {
      skin: '#E6D2C5',
      jacketA: '#334155',
      jacketB: '#F2BB58',
      pants: '#0F172A',
      hair: '#1E293B',
      accent: '#F2BB58',
      tilak: 'tripundra',
      pattern: 'weave',
    },
  };

  const pal = paletteMap[archetype];
  const jacketTex = makePatternTexture(pal.jacketA, pal.jacketB, pal.pattern);
  const jacketMat = new THREE.MeshStandardMaterial({ map: jacketTex, roughness: 0.48, metalness: 0.16 });
  const skinMat = new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.56 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pal.pants, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: pal.hair, roughness: 0.62 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F2BB58', metalness: 0.9, roughness: 0.18 });

  // Sculpted Lathe hoodie/jacket torso bound to Pelvis (1) & Chest (2)
  const torsoPts = [
    new THREE.Vector2(0.01, 0.44),
    new THREE.Vector2(0.22, 0.48),
    new THREE.Vector2(0.21, 0.68),
    new THREE.Vector2(0.25, 0.92),
    new THREE.Vector2(0.13, 1.05),
    new THREE.Vector2(0.01, 1.07),
  ];
  const torsoMesh = createWeightedSkinnedMesh(
    new THREE.LatheGeometry(torsoPts, 28),
    jacketMat,
    rig.skeleton,
    `${archetype}_Torso`,
    (_x, y) => {
      const t = THREE.MathUtils.clamp((y - 0.48) / 0.52, 0, 1);
      return [1, 2, 0, 0, 1 - t, t, 0, 0];
    },
  );
  scene.add(torsoMesh);

  // Hood Collar + Chest Emblem
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 12, 28), jacketMat);
  collar.position.set(0, 0.34, -0.02);
  collar.rotation.x = Math.PI / 2 + 0.25;
  rig.chest.add(collar);

  const emblem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.065, 1),
    new THREE.MeshStandardMaterial({
      color: pal.accent,
      emissive: pal.accent,
      emissiveIntensity: 0.85,
      metalness: 0.6,
      roughness: 0.2,
    }),
  );
  emblem.scale.set(1, 1, 0.4);
  emblem.position.set(0, 0.18, 0.23);
  rig.chest.add(emblem);

  // Legs & Cosmic Sneakers
  for (const side of [-1, 1]) {
    const leg = side === -1 ? rig.legL : rig.legR;
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 10, 16), pantsMat);
    legMesh.position.set(0, -0.18, 0);
    leg.add(legMesh);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.1, 0.25),
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 }),
    );
    shoe.position.set(0, -0.4, 0.045);
    leg.add(shoe);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.155, 0.032, 0.26),
      new THREE.MeshStandardMaterial({ color: pal.accent, emissive: pal.accent, emissiveIntensity: 0.45 }),
    );
    sole.position.set(0, -0.45, 0.045);
    leg.add(sole);
  }

  // Arms
  for (const side of [-1, 1]) {
    const arm = side === -1 ? rig.armL : rig.armR;
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 10, 16), jacketMat);
    sleeve.position.set(side * 0.06, -0.14, 0);
    sleeve.rotation.z = side * 0.16;
    arm.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.066, 14, 14), skinMat);
    hand.position.set(side * 0.1, -0.3, 0.02);
    arm.add(hand);
  }

  // Head & expressive face
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.26, 26, 26), skinMat);
  rig.head.add(headSphere);

  // Hair cap
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.275, 22, 22, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hairCap.position.set(0, 0.05, -0.02);
  rig.head.add(hairCap);

  addExpressiveFace(rig.head, {
    zFace: 0.23,
    eyeSpread: 0.088,
    eyeScale: 1.0,
    tilakType: pal.tilak,
    roseyCheeks: archetype === 'sita',
  });

  // Archetype-distinct silhouettes & props (never shared geometry!)
  if (archetype === 'hanuman_hero') {
    // Explorer backpack, red headband, golden gada, curved tail
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.16),
      new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.65 }),
    );
    pack.position.set(0, 0.12, -0.22);
    rig.chest.add(pack);

    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.024, 10, 28), jacketMat);
    headband.rotation.x = Math.PI / 2 + 0.12;
    headband.position.set(0, 0.14, 0);
    rig.head.add(headband);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, -0.2),
      new THREE.Vector3(-0.1, 0.16, -0.4),
      new THREE.Vector3(-0.18, 0.44, -0.42),
    ]);
    rig.pelvis.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.032, 8, false), new THREE.MeshStandardMaterial({ color: '#B45309' })));

    const gada = buildSculptedGada();
    gada.position.set(0.11, -0.28, 0.06);
    gada.rotation.set(0.4, 0, -0.2);
    rig.armR.add(gada);
  } else if (archetype === 'sita') {
    // Curly wavy side locks + blooming pink lotus emblem
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), hairMat);
        curl.position.set(side * (0.24 - i * 0.01), 0.06 - i * 0.12, -0.04 - i * 0.03);
        rig.head.add(curl);
      }
    }
    const lotus = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 1),
      new THREE.MeshStandardMaterial({ color: '#F472B6', emissive: '#EC4899', emissiveIntensity: 0.65 }),
    );
    lotus.position.set(-0.11, -0.26, 0.08);
    rig.armL.add(lotus);
  } else if (archetype === 'arjun') {
    // Quiver with 3 golden arrows on back + celestial golden bow
    const quiver = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.055, 0.42, 12),
      new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.4, roughness: 0.45 }),
    );
    quiver.position.set(0.14, 0.18, -0.22);
    quiver.rotation.z = -0.35;
    rig.chest.add(quiver);
    for (let i = -1; i <= 1; i += 1) {
      const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6), goldMat);
      arrow.position.set(0.2 + i * 0.03, 0.42, -0.22);
      arrow.rotation.z = -0.35;
      rig.chest.add(arrow);
    }

    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, -0.45, 0.08),
      new THREE.Vector3(-0.22, -0.1, 0.18),
      new THREE.Vector3(-0.08, 0.25, 0.08),
    ]);
    const bow = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 20, 0.02, 8, false), goldMat);
    bow.position.set(-0.1, -0.18, 0.04);
    rig.armL.add(bow);
  } else if (archetype === 'krishna') {
    // Peacock-feather morpankh crown + golden bansuri flute held horizontally
    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.02, 10, 28), goldMat);
    headband.rotation.x = Math.PI / 2 + 0.1;
    headband.position.set(0, 0.15, 0);
    rig.head.add(headband);

    const plumeGroup = new THREE.Group();
    plumeGroup.position.set(0.08, 0.34, 0.04);
    plumeGroup.rotation.z = -0.22;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.22, 8), goldMat);
    plumeGroup.add(stem);
    const emerald = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 16, 16),
      new THREE.MeshStandardMaterial({ color: '#10B981', emissive: '#10B981', emissiveIntensity: 0.35 }),
    );
    emerald.scale.set(1.1, 1.4, 0.35);
    emerald.position.y = 0.12;
    plumeGroup.add(emerald);
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#26C7E8', emissive: '#7654DA', emissiveIntensity: 0.8 }),
    );
    eye.position.set(0, 0.13, 0.025);
    plumeGroup.add(eye);
    rig.head.add(plumeGroup);

    const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 12), goldMat);
    flute.rotation.z = Math.PI / 2 - 0.18;
    flute.position.set(-0.08, -0.26, 0.12);
    rig.armR.add(flute);
  } else if (archetype === 'shiva') {
    // Hair topknot bun + golden crescent moon + golden trishul trident
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), hairMat);
    bun.position.set(0, 0.32, -0.02);
    rig.head.add(bun);

    const moon = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 20, Math.PI * 1.15), goldMat);
    moon.position.set(0.08, 0.32, 0.08);
    moon.rotation.z = -0.5;
    rig.head.add(moon);

    const trishul = new THREE.Group();
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.95, 10), goldMat);
    staff.position.y = 0.25;
    trishul.add(staff);
    const midProng = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.18, 10), goldMat);
    midProng.position.y = 0.78;
    trishul.add(midProng);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 8, 20, Math.PI), goldMat);
    crescent.rotation.z = Math.PI;
    crescent.position.y = 0.68;
    trishul.add(crescent);
    trishul.position.set(0.12, -0.25, 0.04);
    rig.armR.add(trishul);
  }

  return { scene, animations: buildHumanoidAnimations() };
}

/**
 * Nova — Hovering Cute Cosmic Sprite (Screenshot 762 & 763)
 */
function createNovaScene(): { scene: THREE.Scene; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Scene();
  const root = new THREE.Bone();
  root.name = 'Root';
  const body = new THREE.Bone();
  body.name = 'NovaBody';
  body.position.set(0, 0.55, 0);
  root.add(body);

  const earL = new THREE.Bone();
  earL.name = 'EarL';
  earL.position.set(-0.22, 0.26, 0);
  body.add(earL);

  const earR = new THREE.Bone();
  earR.name = 'EarR';
  earR.position.set(0.22, 0.26, 0);
  body.add(earR);

  scene.add(root);
  const skeleton = new THREE.Skeleton([root, body, earL, earR]);

  const shellMat = new THREE.MeshStandardMaterial({
    color: '#F8FAFC',
    roughness: 0.25,
    metalness: 0.2,
    emissive: '#38BDF8',
    emissiveIntensity: 0.14,
  });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.1, metalness: 0.6 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#26C7E8',
    emissive: '#26C7E8',
    emissiveIntensity: 1.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F2BB58', emissive: '#F2BB58', emissiveIntensity: 0.8 });

  const bodyMesh = createWeightedSkinnedMesh(
    new THREE.SphereGeometry(0.28, 28, 28),
    shellMat,
    skeleton,
    'NovaSphere',
    () => [1, 0, 0, 0, 1, 0, 0, 0],
  );
  bodyMesh.scale.set(1.05, 0.95, 0.95);
  scene.add(bodyMesh);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.22, 22, 22), visorMat);
  visor.scale.set(1.05, 0.66, 0.52);
  visor.position.set(0, 0.02, 0.18);
  body.add(visor);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 14), glowMat);
    eye.position.set(s * 0.085, 0.03, 0.275);
    body.add(eye);
  }

  const starCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), goldMat);
  starCrest.position.set(0, 0.16, 0.24);
  body.add(starCrest);

  for (const ear of [earL, earR]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 12), glowMat);
    fin.rotation.z = ear === earL ? 0.55 : -0.55;
    ear.add(fin);
  }

  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.015, 10, 36), glowMat);
  orbitRing.rotation.x = Math.PI / 2.3;
  body.add(orbitRing);

  const t3 = [0, 1.0, 2.0];
  const idle = new THREE.AnimationClip('Idle', 2.0, [
    vTrack('NovaBody', t3, [
      [0, 0.55, 0],
      [0, 0.68, 0],
      [0, 0.55, 0],
    ]),
    qTrack('EarL', t3, [
      [0, 0, 0],
      [0.2, 0, 0.15],
      [0, 0, 0],
    ]),
    qTrack('EarR', t3, [
      [0, 0, 0],
      [0.2, 0, -0.15],
      [0, 0, 0],
    ]),
  ]);

  const celebrate = new THREE.AnimationClip('Celebrate', 1.2, [
    vTrack('NovaBody', [0, 0.6, 1.2], [
      [0, 0.55, 0],
      [0, 0.85, 0],
      [0, 0.55, 0],
    ]),
    qTrack('NovaBody', [0, 0.6, 1.2], [
      [0, 0, 0],
      [0, Math.PI, 0],
      [0, Math.PI * 2, 0],
    ]),
  ]);

  return { scene, animations: [idle, celebrate] };
}

/**
 * Companion 1: Garuda (Screenshot 759) — Golden celestial eagle-warrior with wide feathered wings,
 * golden crown, solar halo, holding glowing Amrita kalash.
 */
function createGarudaScene(): { scene: THREE.Scene; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Scene();
  const root = new THREE.Bone();
  root.name = 'Root';
  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.set(0, 0.65, 0);
  root.add(chest);

  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.36, 0.05);
  chest.add(head);

  const wingL = new THREE.Bone();
  wingL.name = 'WingL';
  wingL.position.set(-0.22, 0.18, -0.08);
  chest.add(wingL);

  const wingR = new THREE.Bone();
  wingR.name = 'WingR';
  wingR.position.set(0.22, 0.18, -0.08);
  chest.add(wingR);

  scene.add(root);
  const skeleton = new THREE.Skeleton([root, chest, head, wingL, wingR]);

  const goldMat = new THREE.MeshStandardMaterial({ color: '#F2BB58', metalness: 0.88, roughness: 0.18 });
  const featherTex = makePatternTexture('#B45309', '#F59E0B', 'feather');
  const wingMat = new THREE.MeshStandardMaterial({ map: featherTex, roughness: 0.42, metalness: 0.35 });
  const robeMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.52 });

  const bodyMesh = createWeightedSkinnedMesh(
    new THREE.CapsuleGeometry(0.22, 0.38, 12, 24),
    goldMat,
    skeleton,
    'GarudaBody',
    () => [1, 0, 0, 0, 1, 0, 0, 0],
  );
  bodyMesh.position.y = 0.65;
  scene.add(bodyMesh);

  const dhoti = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 18), robeMat);
  dhoti.position.set(0, -0.25, 0);
  chest.add(dhoti);

  // Solar Halo behind Garuda
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.54, 0.025, 10, 42),
    new THREE.MeshStandardMaterial({ color: '#FDE047', emissive: '#F59E0B', emissiveIntensity: 1.2 }),
  );
  halo.position.set(0, 0.25, -0.15);
  chest.add(halo);

  // Sculpted Eagle Head + Curved Golden Beak + Crown
  const eagleHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 22, 22),
    new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.45 }),
  );
  head.add(eagleHead);

  const beakCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0.17),
    new THREE.Vector3(0, 0.0, 0.31),
    new THREE.Vector3(0, -0.07, 0.34),
  ]);
  const beak = new THREE.Mesh(new THREE.TubeGeometry(beakCurve, 10, 0.036, 10, false), goldMat);
  head.add(beak);
  head.add(buildCrownGroup('#F59E0B', 0.88).translateY(0.18));

  // Layered feathered Beveled Wing Blades
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.55, 0.42, 1.05, 0.34);
  wingShape.lineTo(0.85, 0.04);
  wingShape.lineTo(0.95, -0.14);
  wingShape.quadraticCurveTo(0.45, -0.24, 0, -0.12);
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
  });

  const wR = new THREE.Mesh(wingGeo, wingMat);
  wingR.add(wR);
  const wL = new THREE.Mesh(wingGeo, wingMat);
  wL.scale.x = -1;
  wingL.add(wL);

  // Golden Kalash vessel held in foreground
  const kalashPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.07, 0.02),
    new THREE.Vector2(0.13, 0.11),
    new THREE.Vector2(0.055, 0.2),
    new THREE.Vector2(0.08, 0.24),
  ];
  const kalash = new THREE.Mesh(new THREE.LatheGeometry(kalashPts, 18), goldMat);
  kalash.position.set(0.24, -0.14, 0.24);
  chest.add(kalash);

  const t3 = [0, 0.7, 1.4];
  const idle = new THREE.AnimationClip('Idle', 1.4, [
    vTrack('Chest', t3, [
      [0, 0.65, 0],
      [0, 0.78, 0],
      [0, 0.65, 0],
    ]),
    qTrack('WingL', t3, [
      [0.12, 0.18, -0.25],
      [-0.1, 0.28, 0.45],
      [0.12, 0.18, -0.25],
    ]),
    qTrack('WingR', t3, [
      [0.12, -0.18, 0.25],
      [-0.1, -0.28, -0.45],
      [0.12, -0.18, 0.25],
    ]),
  ]);

  const fly = new THREE.AnimationClip('Fly', 1.0, [
    vTrack('Chest', [0, 0.5, 1.0], [
      [0, 0.62, 0],
      [0, 0.88, 0.05],
      [0, 0.62, 0],
    ]),
    qTrack('WingL', [0, 0.5, 1.0], [
      [0.15, 0.2, -0.45],
      [-0.15, 0.35, 0.65],
      [0.15, 0.2, -0.45],
    ]),
    qTrack('WingR', [0, 0.5, 1.0], [
      [0.15, -0.2, 0.45],
      [-0.15, -0.35, -0.65],
      [0.15, -0.2, 0.45],
    ]),
  ]);

  return { scene, animations: [idle, fly] };
}

/**
 * Companion 2: Airavata (Screenshot 760) — Ivory-white celestial elephant with ornate gold crown,
 * jeweled golden harness & leg anklets, curved ivory tusks, articulated trunk & wide ears.
 */
function createAiravataScene(): { scene: THREE.Scene; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Scene();
  const root = new THREE.Bone();
  root.name = 'Root';
  const torso = new THREE.Bone();
  torso.name = 'Torso';
  torso.position.set(0, 0.55, 0);
  root.add(torso);

  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.16, 0.38);
  torso.add(head);

  const trunk = new THREE.Bone();
  trunk.name = 'Trunk';
  trunk.position.set(0, -0.04, 0.24);
  head.add(trunk);

  const earL = new THREE.Bone();
  earL.name = 'EarL';
  earL.position.set(-0.24, 0.08, 0.02);
  head.add(earL);

  const earR = new THREE.Bone();
  earR.name = 'EarR';
  earR.position.set(0.24, 0.08, 0.02);
  head.add(earR);

  scene.add(root);
  const skeleton = new THREE.Skeleton([root, torso, head, trunk, earL, earR]);

  const ivoryTex = makePatternTexture('#F8FAFC', '#E2E8F0', 'hide');
  const ivoryMat = new THREE.MeshStandardMaterial({ map: ivoryTex, roughness: 0.42 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F2BB58', metalness: 0.9, roughness: 0.18 });
  const jewelMat = new THREE.MeshStandardMaterial({ color: '#26C7E8', emissive: '#26C7E8', emissiveIntensity: 0.8 });

  const barrel = createWeightedSkinnedMesh(
    new THREE.SphereGeometry(0.36, 26, 26),
    ivoryMat,
    skeleton,
    'AiravataBody',
    () => [1, 0, 0, 0, 1, 0, 0, 0],
  );
  barrel.scale.set(0.95, 0.92, 1.32);
  barrel.position.y = 0.55;
  scene.add(barrel);

  // Jeweled gold saddle blanket & chest strap
  const harness = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.032, 12, 32), goldMat);
  harness.scale.set(0.96, 1.0, 1.0);
  torso.add(harness);

  // 4 Sturdy Pillars + Golden Anklets
  for (const [lx, lz] of [
    [-0.18, 0.24],
    [0.18, 0.24],
    [-0.18, -0.24],
    [0.18, -0.24],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.42, 14), ivoryMat);
    leg.position.set(lx, -0.28, lz);
    torso.add(leg);

    const anklet = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 20), goldMat);
    anklet.rotation.x = Math.PI / 2;
    anklet.position.set(lx, -0.42, lz);
    torso.add(anklet);
  }

  // Head + Crown + Curved Ivory Tusks + Large Sculpted Ears
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 24), ivoryMat);
  head.add(headSphere);
  head.add(buildCrownGroup('#26C7E8', 0.95).translateY(0.22));

  // Curved Trunk on Trunk Bone
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.18, 0.1),
    new THREE.Vector3(0, -0.34, 0.06),
    new THREE.Vector3(0, -0.32, 0.18),
  ]);
  trunk.add(new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 18, 0.06, 12, false), ivoryMat));

  // Curved Tusks
  for (const side of [-1, 1]) {
    const tuskCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.12, -0.06, 0.18),
      new THREE.Vector3(side * 0.18, -0.12, 0.34),
      new THREE.Vector3(side * 0.14, 0.04, 0.44),
    ]);
    head.add(new THREE.Mesh(new THREE.TubeGeometry(tuskCurve, 12, 0.025, 8, false), new THREE.MeshStandardMaterial({ color: '#FFFBEB', roughness: 0.25 })));
    const tuskRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 6, 14), goldMat);
    tuskRing.position.set(side * 0.17, -0.1, 0.31);
    head.add(tuskRing);

    const earGeo = new THREE.SphereGeometry(0.2, 16, 16);
    const earMesh = new THREE.Mesh(earGeo, ivoryMat);
    earMesh.scale.set(0.32, 1.18, 0.85);
    const earBone = side === -1 ? earL : earR;
    earBone.add(earMesh);
  }

  // Jewel forehead ornament
  const foreheadGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), jewelMat);
  foreheadGem.position.set(0, 0.13, 0.23);
  head.add(foreheadGem);

  const t3 = [0, 1.1, 2.2];
  const idle = new THREE.AnimationClip('Idle', 2.2, [
    vTrack('Torso', t3, [
      [0, 0.55, 0],
      [0, 0.59, 0],
      [0, 0.55, 0],
    ]),
    qTrack('Trunk', t3, [
      [0, 0, 0],
      [-0.25, 0.12, 0],
      [0, 0, 0],
    ]),
    qTrack('EarL', t3, [
      [0, 0.25, 0],
      [0, 0.55, 0],
      [0, 0.25, 0],
    ]),
    qTrack('EarR', t3, [
      [0, -0.25, 0],
      [0, -0.55, 0],
      [0, -0.25, 0],
    ]),
  ]);

  return { scene, animations: [idle] };
}

/**
 * Companion 3: Hamsa (Screenshot 761) — Graceful ivory-white celestial swan
 * wearing miniature golden crown & glowing mandala halo, gold/rose filigree wings,
 * curved neck, floating above lotus flower water base.
 */
function createHamsaScene(): { scene: THREE.Scene; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Scene();
  const root = new THREE.Bone();
  root.name = 'Root';
  const body = new THREE.Bone();
  body.name = 'SwanBody';
  body.position.set(0, 0.34, 0);
  root.add(body);

  const neck = new THREE.Bone();
  neck.name = 'Neck';
  neck.position.set(0, 0.12, 0.22);
  body.add(neck);

  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.42, 0.08);
  neck.add(head);

  const wingL = new THREE.Bone();
  wingL.name = 'WingL';
  wingL.position.set(-0.2, 0.1, -0.02);
  body.add(wingL);

  const wingR = new THREE.Bone();
  wingR.name = 'WingR';
  wingR.position.set(0.2, 0.1, -0.02);
  body.add(wingR);

  scene.add(root);
  const skeleton = new THREE.Skeleton([root, body, neck, head, wingL, wingR]);

  const swanTex = makePatternTexture('#FFFFFF', '#F9A8D4', 'floral');
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.32 });
  const filigreeMat = new THREE.MeshStandardMaterial({ map: swanTex, roughness: 0.35, metalness: 0.18 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F2BB58', metalness: 0.9, roughness: 0.18 });

  const hull = createWeightedSkinnedMesh(
    new THREE.SphereGeometry(0.28, 26, 26),
    whiteMat,
    skeleton,
    'HamsaBody',
    () => [1, 0, 0, 0, 1, 0, 0, 0],
  );
  hull.scale.set(0.92, 0.74, 1.48);
  hull.position.y = 0.34;
  scene.add(hull);

  // Graceful S-curved Neck
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.16, 0.1),
    new THREE.Vector3(0, 0.32, 0.0),
    new THREE.Vector3(0, 0.42, 0.08),
  ]);
  neck.add(new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 22, 0.058, 14, false), whiteMat));

  // Swan Head + Coral Beak + Miniature Golden Crown + Glowing Mandala Halo
  const swanHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 20), whiteMat);
  head.add(swanHead);
  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.036, 0.12, 12),
    new THREE.MeshStandardMaterial({ color: '#FB7185', roughness: 0.35 }),
  );
  beak.rotation.x = Math.PI / 2 + 0.15;
  beak.position.set(0, -0.01, 0.14);
  head.add(beak);

  const crown = buildCrownGroup('#F472B6', 0.56);
  crown.position.set(0, 0.09, 0.01);
  head.add(crown);

  const mandalaHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.014, 10, 36),
    new THREE.MeshStandardMaterial({ color: '#FDE047', emissive: '#F2BB58', emissiveIntensity: 1.35 }),
  );
  mandalaHalo.position.set(0, 0.04, -0.08);
  head.add(mandalaHalo);

  // Sculpted upturned filigree wings
  const swanWingShape = new THREE.Shape();
  swanWingShape.moveTo(0, 0);
  swanWingShape.quadraticCurveTo(0.22, 0.36, 0.05, 0.48);
  swanWingShape.quadraticCurveTo(-0.24, 0.32, -0.35, 0.08);
  swanWingShape.closePath();
  const swanWingGeo = new THREE.ExtrudeGeometry(swanWingShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.01,
    bevelThickness: 0.01,
  });

  const wl = new THREE.Mesh(swanWingGeo, filigreeMat);
  wl.rotation.y = Math.PI / 2;
  wl.rotation.x = -0.25;
  wingL.add(wl);

  const wr = new THREE.Mesh(swanWingGeo, filigreeMat);
  wr.rotation.y = Math.PI / 2;
  wr.rotation.x = -0.25;
  wingR.add(wr);

  // Reflective water disc & tiny lotus petals beneath Hamsa
  const waterDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.02, 32),
    new THREE.MeshStandardMaterial({
      color: '#1E3A8A',
      emissive: '#26C7E8',
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.75,
    }),
  );
  waterDisc.position.y = 0.03;
  scene.add(waterDisc);
  const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.014, 8, 40), goldMat);
  goldRim.rotation.x = Math.PI / 2;
  goldRim.position.y = 0.04;
  scene.add(goldRim);

  const t3 = [0, 1.2, 2.4];
  const idle = new THREE.AnimationClip('Idle', 2.4, [
    vTrack('SwanBody', t3, [
      [0, 0.34, 0],
      [0, 0.4, 0],
      [0, 0.34, 0],
    ]),
    qTrack('Neck', t3, [
      [0.04, 0, 0],
      [-0.08, 0.08, 0],
      [0.04, 0, 0],
    ]),
    qTrack('WingL', t3, [
      [0, 0, -0.15],
      [0, 0, -0.32],
      [0, 0, -0.15],
    ]),
    qTrack('WingR', t3, [
      [0, 0, 0.15],
      [0, 0, 0.32],
      [0, 0, 0.15],
    ]),
  ]);

  return { scene, animations: [idle] };
}

/**
 * Epic Boss: Bug Destroyer Titan (Screenshot 764)
 */
function createBugBossScene(): { scene: THREE.Scene; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Scene();
  const root = new THREE.Bone();
  root.name = 'Root';
  const chest = new THREE.Bone();
  chest.name = 'BossChest';
  chest.position.set(0, 0.68, 0);
  root.add(chest);
  const clawL = new THREE.Bone();
  clawL.name = 'ClawL';
  clawL.position.set(-0.46, 0.18, 0.06);
  chest.add(clawL);
  const clawR = new THREE.Bone();
  clawR.name = 'ClawR';
  clawR.position.set(0.46, 0.18, 0.06);
  chest.add(clawR);

  scene.add(root);
  const skeleton = new THREE.Skeleton([root, chest, clawL, clawR]);

  const armorMat = new THREE.MeshStandardMaterial({ color: '#31105E', metalness: 0.72, roughness: 0.28 });
  const plasmaMat = new THREE.MeshStandardMaterial({
    color: '#A855F7',
    emissive: '#F43F5E',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const hull = createWeightedSkinnedMesh(
    new THREE.DodecahedronGeometry(0.38, 1),
    armorMat,
    skeleton,
    'BossCore',
    () => [1, 0, 0, 0, 1, 0, 0, 0],
  );
  hull.position.y = 0.68;
  scene.add(hull);

  // Glowing reactor eye & horned visor
  const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 1), plasmaMat);
  eye.position.set(0, 0.24, 0.28);
  chest.add(eye);

  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 8), plasmaMat);
    horn.position.set(s * 0.22, 0.44, 0.06);
    horn.rotation.z = s * -0.45;
    chest.add(horn);

    const clawBone = s === -1 ? clawL : clawR;
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 8, 14), armorMat);
    arm.position.set(s * 0.08, -0.1, 0.08);
    arm.rotation.z = s * 0.45;
    clawBone.add(arm);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), plasmaMat);
    blade.position.set(s * 0.16, -0.26, 0.16);
    blade.rotation.x = Math.PI / 2;
    clawBone.add(blade);
  }

  const t3 = [0, 0.9, 1.8];
  const idle = new THREE.AnimationClip('Idle', 1.8, [
    vTrack('BossChest', t3, [
      [0, 0.68, 0],
      [0, 0.82, 0],
      [0, 0.68, 0],
    ]),
    qTrack('ClawL', t3, [
      [0.15, 0, -0.2],
      [-0.25, 0, -0.5],
      [0.15, 0, -0.2],
    ]),
    qTrack('ClawR', t3, [
      [0.15, 0, 0.2],
      [-0.25, 0, 0.5],
      [0.15, 0, 0.2],
    ]),
  ]);

  return { scene, animations: [idle] };
}

/**
 * Golden Cosmic Achievement Trophy (Screenshot 764)
 */
function createGoldenTrophyScene(): { scene: THREE.Scene; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Scene();
  const root = new THREE.Bone();
  root.name = 'Root';
  const cup = new THREE.Bone();
  cup.name = 'TrophyCup';
  cup.position.set(0, 0.45, 0);
  root.add(cup);
  scene.add(root);

  const skeleton = new THREE.Skeleton([root, cup]);
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F2BB58',
    metalness: 0.92,
    roughness: 0.16,
    emissive: '#F59E0B',
    emissiveIntensity: 0.18,
  });
  const baseMat = new THREE.MeshStandardMaterial({ color: '#1E293B', metalness: 0.65, roughness: 0.3 });

  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.2, 0.1),
    new THREE.Vector2(0.06, 0.18),
    new THREE.Vector2(0.05, 0.34),
    new THREE.Vector2(0.18, 0.48),
    new THREE.Vector2(0.32, 0.78),
    new THREE.Vector2(0.35, 0.92),
    new THREE.Vector2(0.28, 0.92),
    new THREE.Vector2(0.14, 0.54),
    new THREE.Vector2(0.01, 0.5),
  ];
  const goblet = createWeightedSkinnedMesh(
    new THREE.LatheGeometry(pts, 32),
    goldMat,
    skeleton,
    'TrophyGoblet',
    () => [1, 0, 0, 0, 1, 0, 0, 0],
  );
  scene.add(goblet);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.14, 24), baseMat);
  plinth.position.y = 0.07;
  scene.add(plinth);

  for (const s of [-1, 1]) {
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.24, 0.32, 0),
      new THREE.Vector3(s * 0.44, 0.28, 0),
      new THREE.Vector3(s * 0.3, 0.06, 0),
    ]);
    cup.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 16, 0.025, 10, false), goldMat));
  }

  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.1, 0),
    new THREE.MeshStandardMaterial({ color: '#FEF08A', emissive: '#F2BB58', emissiveIntensity: 1.2 }),
  );
  star.position.set(0, 0.25, 0.26);
  cup.add(star);

  const t3 = [0, 1.5, 3.0];
  const idle = new THREE.AnimationClip('Idle', 3.0, [
    vTrack('TrophyCup', t3, [
      [0, 0.45, 0],
      [0, 0.52, 0],
      [0, 0.45, 0],
    ]),
    qTrack('TrophyCup', t3, [
      [0, -0.25, 0],
      [0, 0.25, 0],
      [0, -0.25, 0],
    ]),
  ]);

  return { scene, animations: [idle] };
}

async function exportGlb(filename: string, scene: THREE.Scene, animations: THREE.AnimationClip[]) {
  const exporter = new GLTFExporter();
  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      scene,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error(`Expected ArrayBuffer for ${filename}`));
        }
      },
      (err) => reject(err),
      { binary: true, animations },
    );
  });

  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, Buffer.from(buffer));
  const magic = Buffer.from(buffer.slice(0, 4)).toString('ascii');
  console.log(`Generated ${filename}: ${(buffer.byteLength / 1024).toFixed(1)} KB (header=${magic}, clips=${animations.length})`);
}

async function main() {
  ensureOutDir();
  const tasks: Array<[string, () => { scene: THREE.Scene; animations: THREE.AnimationClip[] }]> = [
    ['bal_hanuman.glb', createBalHanumanScene],
    ['hanuman_hero.glb', () => createLegendHeroScene('hanuman_hero')],
    ['sita.glb', () => createLegendHeroScene('sita')],
    ['arjun.glb', () => createLegendHeroScene('arjun')],
    ['krishna.glb', () => createLegendHeroScene('krishna')],
    ['shiva.glb', () => createLegendHeroScene('shiva')],
    ['nova.glb', createNovaScene],
    ['garuda.glb', createGarudaScene],
    ['airavata.glb', createAiravataScene],
    ['hamsa.glb', createHamsaScene],
    ['bug_boss.glb', createBugBossScene],
    ['golden_trophy.glb', createGoldenTrophyScene],
  ];

  for (const [filename, builder] of tasks) {
    const { scene, animations } = builder();
    await exportGlb(filename, scene, animations);
  }
}

main().catch((err) => {
  console.error('Model generation failed:', err);
  process.exit(1);
});
