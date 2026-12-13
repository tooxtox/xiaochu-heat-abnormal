// V43 建模与渲染套件：PBR 材质、世界空间三平面细节贴图、倒角几何、环境反射。
// 所有纹理与几何都由固定种子生成，不读时间、不用随机数，保证同一时刻渲染结果一致。
import * as THREE from '../node_modules/three/build/three.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { previewVersion } from './edition.mjs';
import { celSurface, machinedCylinder } from './v45_surfaces.mjs';

const query = new URLSearchParams(globalThis.location?.search);
const v45 = Number(previewVersion(query)) >= 45;
const surfaces = previewVersion(query) === '46' && query.get('surfaces') !== '0';
const cel = v45 && query.get('cel') !== '0';
const machining = v45 && query.get('machining') !== '0';

export { THREE, RoundedBoxGeometry, mergeGeometries };

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- 细节贴图

function tileNoise(size, cells, rand) {
  const lattice = new Float32Array(cells * cells);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rand();
  const out = new Float32Array(size * size);
  const f = cells / size;
  for (let y = 0; y < size; y++) {
    const gy = y * f, y0 = Math.floor(gy), ty = gy - y0;
    const sy = ty * ty * (3 - 2 * ty);
    const ya = (y0 % cells) * cells, yb = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < size; x++) {
      const gx = x * f, x0 = Math.floor(gx), tx = gx - x0;
      const sx = tx * tx * (3 - 2 * tx);
      const xa = x0 % cells, xb = (x0 + 1) % cells;
      const top = lattice[ya + xa] + (lattice[ya + xb] - lattice[ya + xa]) * sx;
      const bot = lattice[yb + xa] + (lattice[yb + xb] - lattice[yb + xa]) * sx;
      out[y * size + x] = top + (bot - top) * sy;
    }
  }
  return out;
}

function fbm(size, rand, octaves = [4, 8, 16, 32, 64]) {
  const out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (const cells of octaves) {
    const noise = tileNoise(size, cells, rand);
    for (let i = 0; i < out.length; i++) out[i] += noise[i] * amp;
    total += amp;
    amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

// 高度场：基础起伏 + 可选的面板接缝 + 划痕。全部可平铺。
function heightField(size, seed, { panels = 4, scratches = 90, finish } = {}) {
  const rand = rng(seed);
  const base = fbm(size, rand);
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) height[i] = base[i] * 0.35;
  if (finish === 'brushed') {
    // Correlated horizontal filaments, wrapping at the tile boundary.
    const line = Float32Array.from({ length: size }, () => rand() - 0.5);
    const grain = tileNoise(size, 64, rand);
    for (let i = 0; i < height.length; i++) {
      height[i] = height[i] * 0.3 + line[Math.floor(i / size)] * (0.06 + grain[i] * 0.22);
    }
  } else if (finish === 'mineral') {
    const aggregate = fbm(size, rand, [32, 64, 128, 256]);
    for (let i = 0; i < height.length; i++) {
      const pores = Math.max(0, 0.31 - aggregate[i]);
      height[i] += aggregate[i] * 0.46 - 2.2 * pores;
    }
  } else if (finish === 'enamel') {
    const peel = tileNoise(size, 192, rand);
    for (let i = 0; i < height.length; i++) height[i] += peel[i] * 0.085;
  }
  if (panels) {
    const step = size / panels;
    for (let p = 0; p < panels; p++) {
      const at = Math.round(p * step) % size;
      for (let k = 0; k < size; k++) {
        for (let w = -2; w <= 2; w++) {
          const depth = w === 0 ? 0.9 : Math.abs(w) === 1 ? 0.5 : 0.16;
          const index = (at + w + size) % size;
          height[index * size + k] -= depth;
          height[k * size + index] -= depth;
        }
      }
    }
  }
  for (let s = 0; s < scratches; s++) {
    let x = rand() * size, y = rand() * size;
    const angle = rand() * TAU, length = 8 + rand() * 60, depth = 0.15 + rand() * 0.35;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let i = 0; i < length; i++) {
      const xi = ((Math.round(x) % size) + size) % size, yi = ((Math.round(y) % size) + size) % size;
      height[yi * size + xi] -= depth;
      x += dx; y += dy;
    }
  }
  return height;
}

function toTexture(data, size, srgb) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  image.data.set(data);
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

let detailCache = null;
export function detailSets() {
  if (detailCache) return detailCache;
  const size = 512;
  const build = (seed, options) => {
    const height = heightField(size, seed, options);
    const normal = new Uint8ClampedArray(size * size * 4);
    const rough = new Uint8ClampedArray(size * size * 4);
    const albedo = new Uint8ClampedArray(size * size * 4);
    const smudge = fbm(size, rng(seed + 77), [2, 4, 8, 16]);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const i = y * size + x, o = i * 4;
        const xl = (x - 1 + size) % size, xr = (x + 1) % size;
        const yu = (y - 1 + size) % size, yd = (y + 1) % size;
        const dx = (height[y * size + xr] - height[y * size + xl]) * 1.6;
        const dy = (height[yd * size + x] - height[yu * size + x]) * 1.6;
        const inv = 1 / Math.hypot(dx, dy, 1);
        normal[o] = (-dx * inv * 0.5 + 0.5) * 255;
        normal[o + 1] = (-dy * inv * 0.5 + 0.5) * 255;
        normal[o + 2] = (inv * 0.5 + 0.5) * 255;
        normal[o + 3] = 255;
        const groove = height[i] < -0.3 ? 1 : 0;
        const finish = options.finish;
        const relief = height[i] - 0.35;
        const r = finish === 'mineral' ? clamp(0.97 - relief * 0.24, 0.84, 1)
          : finish === 'brushed' ? clamp(0.87 + relief * 0.95 + smudge[i] * 0.22, 0.5, 1)
          : clamp(0.66 + smudge[i] * 0.34 + groove * 0.2, 0.35, 1);
        rough[o] = 255; rough[o + 1] = r * 255; rough[o + 2] = 255; rough[o + 3] = 255;
        const a = finish === 'mineral' ? clamp(0.91 + relief * 0.44 + (smudge[i] - 0.5) * 0.24, 0.58, 1)
          : finish === 'brushed' ? clamp(0.98 + relief * 0.20 - groove * 0.13, 0.63, 1)
          : finish === 'enamel' ? clamp(0.88 + smudge[i] * 0.19 - groove * 0.28, 0.53, 1)
          : clamp(0.86 + smudge[i] * 0.14 - groove * 0.16, 0.5, 1);
        albedo[o] = albedo[o + 1] = albedo[o + 2] = a * 255;
        albedo[o + 3] = 255;
      }
    }
    return {
      normal: toTexture(normal, size, false),
      roughness: toTexture(rough, size, false),
      albedo: toTexture(albedo, size, true),
    };
  };
  detailCache = {
    panel: build(1337, { panels: 4, scratches: 110 }),
    fine: build(4242, { panels: 0, scratches: 160 }),
  };
  if (surfaces) {
    detailCache.brushed = build(4601, { panels: 0, scratches: 36, finish: 'brushed' });
    detailCache.mineral = build(4602, { panels: 0, scratches: 0, finish: 'mineral' });
    detailCache.enamel = build(4603, { panels: 2, scratches: 55, finish: 'enamel' });
  }
  return detailCache;
}

// ---------------------------------------------------------------- 材质

const VERTEX_DECL = 'varying vec3 v43WorldPos;\nvarying vec3 v43WorldNormal;';
const VERTEX_BODY = `
  {
    vec4 v43Pos = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      v43Pos = instanceMatrix * v43Pos;
    #endif
    v43WorldPos = ( modelMatrix * v43Pos ).xyz;
    v43WorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
  }
`;
const FRAGMENT_DECL = `
uniform sampler2D v43NormalMap;
uniform sampler2D v43RoughMap;
uniform sampler2D v43AlbedoMap;
uniform float v43TexScale;
uniform float v43NormalScale;
varying vec3 v43WorldPos;
varying vec3 v43WorldNormal;
vec4 v43Tri( sampler2D tex, vec3 p, vec3 w ) {
  return texture2D( tex, p.zy ) * w.x + texture2D( tex, p.xz ) * w.y + texture2D( tex, p.xy ) * w.z;
}
vec3 v43Blend() {
  vec3 w = pow( abs( normalize( v43WorldNormal ) ), vec3( 6.0 ) );
  return w / ( w.x + w.y + w.z );
}
`;
const FRAGMENT_ALBEDO = `
  {
    vec3 v43W = v43Blend();
    diffuseColor.rgb *= v43Tri( v43AlbedoMap, v43WorldPos * v43TexScale, v43W ).rgb;
  }
`;
const FRAGMENT_ROUGH = `
  {
    vec3 v43W = v43Blend();
    roughnessFactor *= v43Tri( v43RoughMap, v43WorldPos * v43TexScale, v43W ).g;
  }
`;
const FRAGMENT_NORMAL = `
  {
    vec3 v43N = normalize( v43WorldNormal );
    vec3 v43W = v43Blend();
    vec3 v43P = v43WorldPos * v43TexScale;
    vec3 v43X = texture2D( v43NormalMap, v43P.zy ).xyz * 2.0 - 1.0;
    vec3 v43Y = texture2D( v43NormalMap, v43P.xz ).xyz * 2.0 - 1.0;
    vec3 v43Z = texture2D( v43NormalMap, v43P.xy ).xyz * 2.0 - 1.0;
    v43X.xy *= v43NormalScale; v43Y.xy *= v43NormalScale; v43Z.xy *= v43NormalScale;
    v43X = vec3( v43X.xy + v43N.zy, abs( v43X.z ) * v43N.x );
    v43Y = vec3( v43Y.xy + v43N.xz, abs( v43Y.z ) * v43N.y );
    v43Z = vec3( v43Z.xy + v43N.xy, abs( v43Z.z ) * v43N.z );
    vec3 v43World = normalize( v43X.zyx * v43W.x + v43Y.xzy * v43W.y + v43Z.xyz * v43W.z );
    normal = normalize( ( viewMatrix * vec4( v43World, 0.0 ) ).xyz );
  }
`;

function applyTriplanar(material, set, texScale, normalScale) {
  material.onBeforeCompile = shader => {
    shader.uniforms.v43NormalMap = { value: set.normal };
    shader.uniforms.v43RoughMap = { value: set.roughness };
    shader.uniforms.v43AlbedoMap = { value: set.albedo };
    shader.uniforms.v43TexScale = { value: texScale };
    shader.uniforms.v43NormalScale = { value: normalScale };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_DECL}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${FRAGMENT_ALBEDO}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${FRAGMENT_ROUGH}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAGMENT_NORMAL}`);
  };
  material.customProgramCacheKey = () => 'v43-triplanar';
}

const materialCache = new Map();

/**
 * 统一的 PBR 材质。kind 决定细节贴图：
 *   panel 带面板接缝（建筑、柜体、地面），fine 只有颗粒与划痕（小件、金属），
 *   plain 不加细节贴图。
 */
export function pbr(options = {}) {
  const {
    color = '#8a9199', roughness = 0.62, metalness = 0.28, emissive = '#000000', emissiveIntensity = 0,
    kind = 'panel', vertexColors = false, transparent = false, opacity = 1, side = THREE.FrontSide,
    envMapIntensity = 1, normalScale = 0.55, texScale = 0.5, flatShading = false, map = null,
  } = options;
  const id = JSON.stringify([color, roughness, metalness, emissive, emissiveIntensity, kind, vertexColors,
    transparent, opacity, side, envMapIntensity, normalScale, texScale, flatShading, map ? map.uuid : null]);
  let material = materialCache.get(id);
  if (material) return material;
  material = new THREE.MeshStandardMaterial({
    color, roughness, metalness, emissive, emissiveIntensity, vertexColors, transparent, opacity, side,
    envMapIntensity, flatShading,
  });
  if (map) material.map = map;
  const sets = detailSets();
  let finish = kind;
  if (surfaces && !transparent && !map && kind !== 'plain') {
    if (metalness >= 0.58) finish = 'brushed';
    else if (kind === 'panel') finish = roughness >= 0.78 && metalness < 0.24 ? 'mineral' : 'enamel';
  }
  const set = finish === 'plain' ? null : sets[finish] ?? sets.panel;
  const relief = finish === 'brushed' ? 0.55 : finish === 'mineral' ? 0.76 : 1;
  if (set) applyTriplanar(material, set, texScale, normalScale * relief);
  material.userData.finish = finish;
  if (cel && !transparent && kind !== 'plain') celSurface(material);
  material.userData.v43 = true;
  materialCache.set(id, material);
  return material;
}

// 常用材质预设
export const M = {
  steel: (color = '#7d8790', extra = {}) => pbr({ color, roughness: 0.38, metalness: 0.86, kind: 'fine', ...extra }),
  darkSteel: (color = '#3a434a', extra = {}) => pbr({ color, roughness: 0.44, metalness: 0.8, kind: 'fine', ...extra }),
  painted: (color, extra = {}) => pbr({ color, roughness: 0.58, metalness: 0.22, kind: 'panel', ...extra }),
  concrete: (color = '#6f7377', extra = {}) => pbr({ color, roughness: 0.92, metalness: 0.02, kind: 'panel', normalScale: 0.8, ...extra }),
  rubber: (color = '#1c1f22', extra = {}) => pbr({ color, roughness: 0.88, metalness: 0.02, kind: 'fine', ...extra }),
  copper: (color = '#b87a4a', extra = {}) => pbr({ color, roughness: 0.34, metalness: 0.92, kind: 'fine', ...extra }),
  glass: (color = '#9fd8d0', extra = {}) => pbr({ color, roughness: 0.06, metalness: 0.1, kind: 'plain', transparent: true, opacity: 0.32, ...extra }),
  glow: (color, intensity = 1.6, extra = {}) => pbr({ color, roughness: 0.4, metalness: 0, kind: 'plain', emissive: color, emissiveIntensity: intensity, ...extra }),
};

// ---------------------------------------------------------------- 几何

const geometryCache = new Map();

/** 世界尺寸的倒角盒（静态合并用）。 */
export function bevelBox(w, h, d, radius) {
  const min = Math.min(w, h, d);
  const r = radius ?? clamp(min * 0.12, 0.006, 0.05);
  const bevelled = min >= 0.05 && r > 0;
  const key = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}|${bevelled ? r.toFixed(4) : '0'}`;
  let geometry = geometryCache.get(key);
  if (!geometry) {
    geometry = bevelled ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d).toNonIndexed();
    geometryCache.set(key, geometry);
  }
  return geometry;
}

/**
 * 归一化到单位尺寸的倒角盒：顶点除以 (sx,sy,sz)，配合 mesh.scale 还原真实尺寸。
 * 这样对象后续改 scale 时盒体尺寸仍然正确，只有倒角会跟着变形。
 */
export function bevelBoxUnit(sx, sy, sz, radius) {
  const min = Math.min(sx, sy, sz);
  const r = radius ?? clamp(min * 0.12, 0.006, 0.05);
  const bevelled = min >= 0.05 && r > 0;
  const key = `u${sx.toFixed(4)}|${sy.toFixed(4)}|${d4(sz)}|${bevelled ? r.toFixed(4) : '0'}`;
  let geometry = geometryCache.get(key);
  if (!geometry) {
    if (bevelled) {
      geometry = new RoundedBoxGeometry(sx, sy, sz, 1, r);
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i++) position.setXYZ(i, position.getX(i) / sx, position.getY(i) / sy, position.getZ(i) / sz);
      position.needsUpdate = true;
    } else {
      geometry = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    }
    geometryCache.set(key, geometry);
  }
  return geometry;
}
const d4 = n => n.toFixed(4);

const KEEP = new Set(['position', 'normal', 'uv', 'color']);

/** 统一成非索引、只保留 position/normal/uv/color，便于合并。 */
export function normalizeGeometry(source) {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(geometry.attributes)) if (!KEEP.has(name)) geometry.deleteAttribute(name);
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  if (!geometry.attributes.uv) geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
  geometry.morphAttributes = {};
  return geometry;
}

const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _matrix = new THREE.Matrix4();
const _color = new THREE.Color();

/**
 * 静态建模累加器：把同材质的几何合并成一个网格，减少绘制调用并让阴影正确。
 * 用法：const b = new Builder(); b.box(M.painted('#445'), x,y,z, w,h,d); b.build(scene);
 */
export class Builder {
  constructor() {
    this.buckets = new Map();
  }

  add(geometry, material, matrix = null, color = null) {
    const piece = normalizeGeometry(geometry);
    if (matrix) piece.applyMatrix4(matrix);
    if (color !== null && color !== undefined) {
      _color.set(color);
      const count = piece.attributes.position.count;
      const data = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) { data[i * 3] = _color.r; data[i * 3 + 1] = _color.g; data[i * 3 + 2] = _color.b; }
      piece.setAttribute('color', new THREE.BufferAttribute(data, 3));
    }
    const list = this.buckets.get(material) ?? [];
    this.buckets.set(material, list);
    list.push(piece);
    return this;
  }

  box(material, x, y, z, w, h, d, { rx = 0, ry = 0, rz = 0, bevel = undefined, color = null } = {}) {
    _quaternion.setFromEuler(_euler.set(rx, ry, rz));
    _matrix.compose(_position.set(x, y, z), _quaternion, _scale.set(1, 1, 1));
    return this.add(bevelBox(w, h, d, bevel), material, _matrix, color);
  }

  cyl(material, x, y, z, radius, height, { rx = 0, ry = 0, rz = 0, segments = 20, radiusTop = null, open = false, color = null } = {}) {
    const detail = machining && !open && (radiusTop ?? radius) === radius
      && radius >= 0.16 && height >= 0.055 && segments >= 12
      && !material.transparent && !material.emissive?.getHex() && !material.map;
    const geometry = detail
      ? machinedCylinder(radius, height, segments)
      : new THREE.CylinderGeometry(radiusTop ?? radius, radius, height, segments, 1, open);
    _quaternion.setFromEuler(_euler.set(rx, ry, rz));
    _matrix.compose(_position.set(x, y, z), _quaternion, _scale.set(1, 1, 1));
    return this.add(geometry, material, _matrix, color);
  }

  /** 两点之间的圆杆（管线、拉索、支撑）。 */
  rod(material, a, b, radius, { segments = 12, color = null } = {}) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const length = from.distanceTo(to);
    if (length < 1e-5) return this;
    const geometry = new THREE.CylinderGeometry(radius, radius, length, segments, 1, false);
    _quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    _matrix.compose(from.clone().add(to).multiplyScalar(0.5), _quaternion, _scale.set(1, 1, 1));
    return this.add(geometry, material, _matrix, color);
  }

  /** 两点之间的方梁。 */
  beam(material, a, b, width, depth = width, { color = null, bevel = undefined } = {}) {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const length = from.distanceTo(to);
    if (length < 1e-5) return this;
    _quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    _matrix.compose(from.clone().add(to).multiplyScalar(0.5), _quaternion, _scale.set(1, 1, 1));
    return this.add(bevelBox(width, length, depth, bevel), material, _matrix, color);
  }

  /** 沿路径的圆管（线缆、软管）。 */
  pipe(material, points, radius, { segments = 48, radial = 10, color = null } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(curve, segments, radius, radial, false), material, null, color);
  }

  build(parent, { cast = true, receive = true, name = 'V43 set' } = {}) {
    const group = new THREE.Group();
    group.name = name;
    for (const [material, list] of this.buckets) {
      const needsColor = list.some(piece => piece.attributes.color);
      if (needsColor) {
        for (const piece of list) {
          if (piece.attributes.color) continue;
          const data = new Float32Array(piece.attributes.position.count * 3).fill(1);
          piece.setAttribute('color', new THREE.BufferAttribute(data, 3));
        }
      }
      const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
      if (!merged) throw new Error('V43 合并几何失败：属性不一致');
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = cast && !material.transparent;
      mesh.receiveShadow = receive;
      group.add(mesh);
      if (list.length > 1) for (const piece of list) piece.dispose();
    }
    this.buckets.clear();
    parent.add(group);
    return group;
  }
}

// ---------------------------------------------------------------- 环境反射

const environmentCache = new Map();

/**
 * 由天空/地平线/地面/主光颜色生成环境贴图，让金属与漆面有真实反射。
 * 结果按参数缓存，同一场景只生成一次。
 */
export function environmentFor(renderer, {
  sky = '#243a40', horizon = '#6f8f8a', ground = '#101418', key = '#ffffff',
  keyDir = [0.4, 0.8, 0.3], keyStrength = 5, rim = '#ffffff', rimStrength = 0,
} = {}) {
  const id = JSON.stringify([sky, horizon, ground, key, keyDir, keyStrength, rim, rimStrength]);
  if (environmentCache.has(id)) return environmentCache.get(id);
  const scene = new THREE.Scene();
  const dome = new THREE.SphereGeometry(60, 48, 24);
  const position = dome.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const cSky = new THREE.Color(sky), cHorizon = new THREE.Color(horizon), cGround = new THREE.Color(ground), c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / 60;
    if (y >= 0) c.copy(cHorizon).lerp(cSky, Math.pow(y, 0.6));
    else c.copy(cHorizon).lerp(cGround, Math.min(1, -y * 3));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  dome.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const card = (color, strength, dir, size) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide }),
    );
    mesh.position.set(dir[0], dir[1], dir[2]).normalize().multiplyScalar(40);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  card(key, keyStrength, keyDir, 26);
  if (rimStrength) card(rim, rimStrength, [-keyDir[0], 0.35, -keyDir[2]], 18);
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(scene, 0.02).texture;
  generator.dispose();
  scene.traverse(object => {
    object.geometry?.dispose();
    object.material?.dispose();
  });
  environmentCache.set(id, texture);
  return texture;
}
