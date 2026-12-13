// V43 场景升级通道：对既有三维布景统一做倒角、PBR 材质、阴影与环境反射。
// 只在每个场地第一次使用时执行一次；动画对象保持原有层级与缩放语义。
import * as THREE from '../node_modules/three/build/three.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pbr, bevelBox, bevelBoxUnit, normalizeGeometry, environmentFor, clamp } from './v43_kit_3d.mjs';

const isBox = geometry => geometry.type === 'BoxGeometry' || geometry.type === 'RoundedBoxGeometry';
function boxSize(geometry) {
  const p = geometry.parameters || {};
  return [p.width ?? 1, p.height ?? 1, p.depth ?? 1];
}

function upgradedMaterial(material, hasVertexColor) {
  if (!material || material.userData?.v43) return material;
  if (!(material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial)) return material;
  const standard = material.isMeshStandardMaterial;
  const roughness = standard
    ? clamp(material.roughness, 0.2, 1)
    : material.isMeshPhongMaterial ? clamp(1 - (material.shininess ?? 30) / 120, 0.25, 0.95) : 0.62;
  const metalness = standard ? clamp(material.metalness, 0, 1) : 0.26;
  return pbr({
    color: '#' + material.color.getHexString(),
    roughness,
    metalness,
    emissive: material.emissive ? '#' + material.emissive.getHexString() : '#000000',
    emissiveIntensity: material.emissiveIntensity ?? 0,
    kind: material.transparent ? 'fine' : 'panel',
    vertexColors: !!material.vertexColors || hasVertexColor,
    transparent: !!material.transparent,
    opacity: material.opacity ?? 1,
    side: material.side,
    map: material.map ?? null,
  });
}

function paint(geometry, color) {
  const count = geometry.attributes.position.count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { data[i * 3] = color.r; data[i * 3 + 1] = color.g; data[i * 3 + 2] = color.b; }
  geometry.setAttribute('color', new THREE.BufferAttribute(data, 3));
}

const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _unit = new THREE.Vector3(1, 1, 1);
const _color = new THREE.Color();

/** 把静态实例网格烘焙成一个合并网格，实例缩放写进倒角盒尺寸。 */
function bakeInstanced(mesh, bevel) {
  const base = mesh.geometry;
  const box = isBox(base);
  const [bw, bh, bd] = box ? boxSize(base) : [1, 1, 1];
  const hasColor = !!mesh.instanceColor;
  const normalized = box ? null : normalizeGeometry(base);
  const parts = [];
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, _matrix);
    _matrix.decompose(_position, _quaternion, _scale);
    let geometry;
    if (box && bevel) {
      geometry = bevelBox(Math.abs(bw * _scale.x), Math.abs(bh * _scale.y), Math.abs(bd * _scale.z)).clone();
      geometry.applyMatrix4(new THREE.Matrix4().compose(_position, _quaternion, _unit));
    } else {
      geometry = normalized.clone();
      geometry.applyMatrix4(_matrix);
    }
    if (hasColor) { mesh.getColorAt(i, _color); paint(geometry, _color); }
    parts.push(geometry);
  }
  if (!parts.length) return null;
  const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false);
  if (!merged) return null;
  if (parts.length > 1) for (const part of parts) part.dispose();
  const baked = new THREE.Mesh(merged, upgradedMaterial(mesh.material, hasColor));
  baked.position.copy(mesh.position);
  baked.quaternion.copy(mesh.quaternion);
  baked.scale.copy(mesh.scale);
  baked.name = mesh.name;
  baked.userData = mesh.userData;
  baked.castShadow = !mesh.material.transparent;
  baked.receiveShadow = true;
  mesh.parent.add(baked);
  mesh.parent.remove(mesh);
  return baked;
}

function setupShadows(scene, renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const bounds = new THREE.Box3().setFromObject(scene);
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  const radius = clamp(sphere.radius, 8, 70);
  let key = null, hemisphere = null;
  scene.traverse(object => {
    if (object.isDirectionalLight && !key) key = object;
    if (object.isHemisphereLight && !hemisphere) hemisphere = object;
  });
  const override = scene.userData.v43?.key;
  if (!key) {
    const color = override?.color ?? (hemisphere ? '#' + hemisphere.color.getHexString() : '#ffffff');
    key = new THREE.DirectionalLight(color, override?.intensity ?? 1.15);
    const dir = new THREE.Vector3(...(override?.dir ?? [0.45, 1, 0.35])).normalize();
    key.position.copy(sphere.center).addScaledVector(dir, radius * 2);
    scene.add(key);
    scene.add(key.target);
    key.target.position.copy(sphere.center);
  } else if (override?.intensity) {
    key.intensity = override.intensity;
  }
  const direction = key.position.clone().sub(key.target.position).normalize();
  key.target.position.copy(sphere.center);
  key.position.copy(sphere.center).addScaledVector(direction, radius * 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  const camera = key.shadow.camera;
  camera.left = -radius; camera.right = radius; camera.top = radius; camera.bottom = -radius;
  camera.near = 0.5; camera.far = radius * 4.4;
  camera.updateProjectionMatrix();
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = radius * 0.0012;
  key.shadow.radius = 2.2;
  return key;
}

function setupEnvironment(scene, renderer, key, look) {
  const background = scene.background instanceof THREE.Color ? scene.background : new THREE.Color('#101418');
  let sky = null, ground = null, hemisphere = null;
  scene.traverse(object => { if (object.isHemisphereLight && !hemisphere) hemisphere = object; });
  if (hemisphere) { sky = hemisphere.color; ground = hemisphere.groundColor; }
  const cSky = sky ? sky.clone() : background.clone();
  const cGround = ground ? ground.clone() : background.clone().multiplyScalar(0.35);
  const horizon = background.clone().lerp(cSky, 0.5);
  if (look) {
    horizon.lerp(look.bounce, 0.38);
    cGround.lerp(look.bounce, 0.12);
  }
  const direction = key
    ? key.position.clone().sub(key.target.position).normalize()
    : new THREE.Vector3(0.45, 1, 0.35).normalize();
  const keyColor = key ? '#' + key.color.getHexString() : '#ffffff';
  scene.environment = environmentFor(renderer, {
    sky: '#' + cSky.getHexString(),
    horizon: '#' + horizon.getHexString(),
    ground: '#' + cGround.getHexString(),
    key: keyColor,
    keyDir: [direction.x, direction.y, direction.z],
    keyStrength: look ? 4.6 : 4,
    rim: look?.rim,
    rimStrength: look ? look.power * 4.2 : 0,
  });
  scene.environmentIntensity = (scene.userData.v43?.envIntensity ?? 0.95) * (look?.gain ?? 1);
  if (hemisphere) hemisphere.intensity *= scene.userData.v43?.ambientScale ?? 0.9;
  if (!scene.userData.v43?.noFill) {
    // 背光侧的补光：让暗部结构读得出来，不改变场地原有的主光方向。
    const tint = cGround.clone().lerp(cSky, 0.5);
    const fill = new THREE.DirectionalLight(tint, scene.userData.v43?.fillIntensity ?? 0.5);
    fill.position.set(-direction.x, 0.4, -direction.z).multiplyScalar(40);
    if (look) {
      // Offset the kicker from the fill so that curved metal reads against the sky.
      fill.color.lerp(look.bounce, 0.35);
      fill.intensity *= 0.76;
      const rim = new THREE.DirectionalLight(look.rim, look.power);
      rim.name = 'V46 rim';
      rim.position.set(-direction.x + direction.z * 0.6, 0.28, -direction.z - direction.x * 0.6);
      if (Math.hypot(direction.x, direction.z) < 0.05) rim.position.set(-0.6, 0.28, -1);
      scene.add(rim);
    }
    scene.add(fill);
  }
}

/**
 * @param {THREE.Scene} scene
 * @param {{renderer: THREE.WebGLRenderer, look?: object, dynamic?: Set<string>, bevel?: boolean, shadows?: boolean, env?: boolean}} options
 */
export function upgradeScene(scene, { renderer, look = null, dynamic = new Set(), bevel = true, shadows = true, env = true } = {}) {
  if (scene.userData.v43Upgraded) return scene;
  scene.userData.v43Upgraded = true;
  const override = scene.userData.v43 ?? {};
  const bevelOn = bevel && override.bevel !== false;
  const meshes = [];
  scene.traverse(object => { if (object.isMesh) meshes.push(object); });
  for (const mesh of meshes) {
    const material = Array.isArray(mesh.material) ? null : mesh.material;
    if (!material || material.userData?.v43) continue;
    // Material.prototype 自带空的 onBeforeCompile，只有被覆盖过才算自定义着色器。
    const customShader = typeof material.onBeforeCompile === 'function'
      && material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile;
    if (material.isShaderMaterial || customShader) continue;
    if (material.isMeshBasicMaterial) { mesh.castShadow = false; mesh.receiveShadow = false; continue; }
    if (!(material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial)) continue;
    const animated = dynamic.has(mesh.uuid) || (mesh.isInstancedMesh && mesh.instanceMatrix.usage === THREE.DynamicDrawUsage);
    if (mesh.isInstancedMesh && !animated) {
      const baked = bakeInstanced(mesh, bevelOn);
      if (baked) continue;
    }
    if (bevelOn && !mesh.isInstancedMesh && isBox(mesh.geometry)) {
      const [w, h, d] = boxSize(mesh.geometry);
      mesh.geometry = bevelBoxUnit(Math.abs(w * mesh.scale.x), Math.abs(h * mesh.scale.y), Math.abs(d * mesh.scale.z));
    }
    mesh.material = upgradedMaterial(material, false);
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = true;
  }
  let key = null;
  if (shadows && override.shadows !== false) key = setupShadows(scene, renderer);
  if (env && override.env !== false) {
    if (!key) scene.traverse(object => { if (object.isDirectionalLight && !key) key = object; });
    setupEnvironment(scene, renderer, key, look);
  }
  return scene;
}
