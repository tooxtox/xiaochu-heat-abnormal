// V43 建模补强 · 第 6 组
// 场地：rebuild-29 重力断层 / rebuild-30 弯月回声庭 / rebuild-31 逼近的防波堤 /
//       impact 黑星触地广场 / rebuild-33 末讯码头 / rebuild-34 停机舱
// 密度优先：每个场地都把地面与中景铺满，镜头走廊与人物锚点留空。
// 建模用 v43_kit_3d.mjs 的 Builder / M；禁止 Math.random、Date、performance.now。
import { Builder, M, THREE, TAU, rng, bevelBox } from './v43_kit_3d.mjs';
import { fillCity, fillClutter } from './v43_city_fill.mjs';

const ROOMS = new Set(['rebuild-29', 'rebuild-30', 'rebuild-31', 'impact', 'rebuild-33', 'rebuild-34']);
const built = new WeakMap();

export function dress(scene, context) {
  if (!ROOMS.has(context.which)) return;
  let state = built.get(scene);
  if (!state) { state = build(scene, context); built.set(scene, state); }
  state?.animate?.(context);
}

function build(scene, context) {
  const b = new Builder();
  switch (context.which) {
    case 'rebuild-29': gravityFault(b); break;
    case 'rebuild-30': brokenVoice(b); break;
    case 'rebuild-31': eclipseApproach(b); break;
    case 'impact': impactPlaza(b); break;
    case 'rebuild-33': signalPier(b); break;
    case 'rebuild-34': shutdownDeck(b); break;
    default: break;
  }
  const group = b.build(scene, { name: 'V43 建模补强 · 第 6 组' });
  return { group, animate: null };
}

// ---------------------------------------------------------------- 通用零件

const _m4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _eul = new THREE.Euler();
const _pos = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

/** 先在自身坐标系里侧倾/俯仰，再绕 Y 偏航的盒体（掀起、塌落的板块）。 */
function tilted(b, material, x, y, z, w, h, d, { yaw = 0, pitch = 0, roll = 0, bevel } = {}) {
  _quat.setFromEuler(_eul.set(pitch, yaw, roll, 'YXZ'));
  _m4.compose(_pos.set(x, y, z), _quat, _one);
  return b.add(bevelBox(w, h, d, bevel), material, _m4);
}

/** 门式起重机：立柱 + 横梁 + 机房 + 拉杆 + 吊钩。 */
function gantry(b, x, y, z, height, span, mat, trim, glow, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  for (const side of [-1, 1]) {
    const [px, pz] = at(side * span / 2, 0);
    b.box(mat, px, y + height / 2, pz, 0.8, height, 0.8, { ry: yaw, bevel: 0.07 });
    b.box(trim, px, y + 0.35, pz, 1.9, 0.7, 2.6, { ry: yaw, bevel: 0.1 });
    for (let k = 0; k < 4; k++) b.box(trim, px, y + height * (0.18 + k * 0.2), pz, 0.94, 0.16, 0.94, { ry: yaw, bevel: 0.03 });
  }
  b.box(mat, x, y + height + 0.55, z, span + 2.4, 1.1, 1.2, { ry: yaw, bevel: 0.09 });
  const [hx, hz] = at(span * 0.2, 0);
  b.box(trim, hx, y + height + 1.75, hz, 1.9, 1.3, 1.6, { ry: yaw, bevel: 0.09 });
  const [ax, az] = at(-span * 0.42, 0);
  b.rod(mat, [hx, y + height + 2.2, hz], [ax, y + height + 5.4, az], 0.13);
  const [bx, bz] = at(span * 0.5, 0);
  b.rod(mat, [hx, y + height + 2.2, hz], [bx, y + height + 3.4, bz], 0.11);
  b.box(glow, ax, y + height + 5.3, az, 0.34, 0.34, 0.34);
  b.rod(trim, [ax, y + height, az], [ax, y + height - 3.2, az], 0.05, { segments: 8 });
  b.box(trim, ax, y + height - 3.4, az, 0.6, 0.4, 0.6, { ry: yaw, bevel: 0.05 });
}

/** 集装箱堆：波纹肋、角件、门框。 */
function containerStack(b, x, y, z, yaw, colors, trim, stacks, rand) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let k = 0; k < stacks; k++) {
    const mat = colors[Math.floor(rand() * colors.length)];
    const ox = (rand() - 0.5) * 0.3, oz = (rand() - 0.5) * 0.3, yy = y + k * 2.62;
    b.box(mat, x + ox, yy + 1.3, z + oz, 2.44, 2.6, 6.06, { ry: yaw, bevel: 0.05 });
    for (let i = -5; i <= 5; i++) {
      const lx = i * 0.52;
      for (const side of [-1, 1]) {
        const lz = side * 1.23;
        b.box(trim, x + ox + lx * c + lz * s, yy + 1.3, z + oz - lx * s + lz * c, 0.07, 2.3, 0.3, { ry: yaw, bevel: 0 });
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = sx * 1.2, lz = sz * 3.0;
      b.box(trim, x + ox + lx * c + lz * s, yy + 1.3, z + oz - lx * s + lz * c, 0.16, 2.68, 0.16, { ry: yaw, bevel: 0.02 });
    }
  }
}

/** 系缆桩。 */
function bollard(b, mat, x, y, z, h = 0.55) {
  b.cyl(mat, x, y + h / 2, z, 0.17, h, { segments: 12 });
  b.cyl(mat, x, y + h, z, 0.24, 0.1, { segments: 12 });
  b.cyl(mat, x, y + 0.04, z, 0.27, 0.08, { segments: 12 });
}

/** 灯杆：立柱 + 挑臂 + 灯头（发光件很小）。 */
function mast(b, pole, glow, x, y, z, height, yaw = 0, arm = 1.1) {
  b.cyl(pole, x, y + height / 2, z, 0.09, height, { segments: 10 });
  b.cyl(pole, x, y + 0.14, z, 0.22, 0.28, { segments: 12 });
  const ax = x + Math.sin(yaw) * arm, az = z + Math.cos(yaw) * arm;
  b.beam(pole, [x, y + height - 0.12, z], [ax, y + height + 0.1, az], 0.09);
  b.box(glow, ax, y + height, az, 0.46, 0.09, 0.24, { ry: yaw });
  b.box(pole, ax, y + height + 0.08, az, 0.54, 0.07, 0.3, { ry: yaw });
}

/** 浮标。 */
function buoy(b, mat, glow, x, y, z) {
  b.cyl(mat, x, y + 0.35, z, 0.7, 0.7, { segments: 14 });
  b.cyl(mat, x, y + 1.1, z, 0.16, 1.1, { segments: 8, radiusTop: 0.08 });
  b.box(glow, x, y + 1.72, z, 0.2, 0.2, 0.2);
}

/** 车辆：0 = 轿车/救援车，1 = 厢式货车。 */
function vehicle(b, x, y, z, yaw, body, trim, rubber, glow, kind = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  if (kind === 0) {
    b.box(body, x, y + 0.5, z, 1.95, 0.7, 4.4, { ry: yaw, bevel: 0.08 });
    const [cx, cz] = at(0, -0.2);
    b.box(body, cx, y + 1.05, cz, 1.72, 0.6, 2.3, { ry: yaw, bevel: 0.14 });
    for (const lz of [2.2, -2.2]) {
      const [bx, bz] = at(0, lz);
      b.box(trim, bx, y + 0.45, bz, 1.78, 0.26, 0.16, { ry: yaw, bevel: 0.03 });
    }
    for (const [lx, lz] of [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]]) {
      const [wx, wz] = at(lx, lz);
      b.cyl(rubber, wx, y + 0.34, wz, 0.34, 0.27, { rz: Math.PI / 2, ry: yaw, segments: 14 });
    }
    const [gx, gz] = at(0, 2.24);
    b.box(glow, gx, y + 0.58, gz, 1.3, 0.12, 0.06, { ry: yaw });
  } else {
    b.box(body, x, y + 1.35, z, 2.3, 2.1, 4.6, { ry: yaw, bevel: 0.08 });
    const [cx, cz] = at(0, 3.0);
    b.box(trim, cx, y + 1.05, cz, 2.2, 1.5, 1.6, { ry: yaw, bevel: 0.1 });
    b.box(body, x, y + 0.42, z, 2.1, 0.3, 6.4, { ry: yaw, bevel: 0.05 });
    for (const [lx, lz] of [[-1.05, 2.9], [1.05, 2.9], [-1.05, -1.5], [1.05, -1.5], [-1.05, -2.6], [1.05, -2.6]]) {
      const [wx, wz] = at(lx, lz);
      b.cyl(rubber, wx, y + 0.42, wz, 0.42, 0.3, { rz: Math.PI / 2, ry: yaw, segments: 14 });
    }
    const [gx, gz] = at(0, 3.82);
    b.box(glow, gx, y + 0.72, gz, 1.5, 0.14, 0.06, { ry: yaw });
  }
}

// ---------------------------------------------------------------- rebuild-29 重力断层

function gravityFault(b) {
  const rand = rng(2901);
  const dark = M.darkSteel('#2e2733');
  const steel = M.steel('#8d8090');
  const glow = M.glow('#ffb48f', 1.5);
  const palette = {
    road: '#33293a', kerb: '#5f4c5e', mark: '#c7b3ae', wallA: '#5d4459', wallB: '#6b4a5c', wallC: '#4a3a52',
    trim: '#2b2430', window: '#ffd0ae', lamp: '#ffc9a8', boxA: '#7b3f38', boxB: '#3b5568', boxC: '#6b6f52', crate: '#5b4a56',
  };
  const keep = [{ x: 7, z: 21, r: 9 }, { x: 3.2, z: -7.5, r: 4.5 }];
  for (let z = 26; z > -78; z -= 6) keep.push({ x: 0, z, r: 15.2 });

  // 两侧街区：把 125 米宽的地面铺满
  fillCity(b, { x0: -62, x1: -17, z0: -84, z1: 30, y: 0, seed: 291, density: 1, keepOut: keep, roadStep: 13, blockHeight: [4, 13], palette });
  fillCity(b, { x0: 17, x1: 62, z0: -84, z1: 30, y: 0, seed: 292, density: 1, keepOut: keep, roadStep: 13, blockHeight: [4, 13], palette });

  // 断层中线：贯穿全场的路面、标线与井盖
  b.box(M.concrete('#352b3b'), 0, 0.02, -27, 6.4, 0.05, 112, { bevel: 0 });
  for (const side of [-1, 1]) b.box(M.concrete('#5f4c5e'), side * 3.35, 0.08, -27, 0.3, 0.16, 112, { bevel: 0.03 });
  for (let z = 26; z > -82; z -= 4.2) b.box(M.painted('#c7b3ae'), 0, 0.05, z, 0.18, 0.02, 1.7, { bevel: 0 });
  for (let z = 22; z > -80; z -= 11) {
    b.cyl(dark, 1.5, 0.05, z, 0.42, 0.04, { segments: 16 });
    b.cyl(dark, -1.5, 0.05, z - 5, 0.42, 0.04, { segments: 16 });
  }

  // 断层边缘掀起的路面板块
  const slabA = M.concrete('#4b3d4d'), slabB = M.concrete('#5d4b59');
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1, z = 26 - i * 3.7;
    tilted(b, i % 3 ? slabA : slabB, side * (13.2 + rand() * 2.4), 0.2 + rand() * 0.55, z, 2.6 + rand() * 2.8, 0.36, 3.0 + rand() * 2.4, {
      yaw: (rand() - 0.5) * 0.5, pitch: (rand() - 0.5) * 0.3, roll: -side * (0.1 + rand() * 0.28), bevel: 0.05,
    });
  }

  // 沿主廊的护栏、管线与路灯
  for (let z = 24; z > -78; z -= 3.1) for (const side of [-1, 1]) b.cyl(steel, side * 16.4, 0.7, z, 0.05, 1.4, { segments: 6 });
  for (const side of [-1, 1]) {
    b.rod(steel, [side * 16.4, 1.32, 24], [side * 16.4, 1.32, -78], 0.04, { segments: 6 });
    b.rod(steel, [side * 16.4, 0.72, 24], [side * 16.4, 0.72, -78], 0.03, { segments: 6 });
    b.rod(dark, [side * 17.4, 0.26, 24], [side * 17.4, 0.26, -78], 0.2, { segments: 12 });
    for (let z = 20; z > -78; z -= 6.2) {
      b.box(dark, side * 17.4, 0.14, z, 0.5, 0.28, 0.32, { bevel: 0.03 });
      b.cyl(steel, side * 17.4, 0.26, z - 2.6, 0.3, 0.1, { rx: Math.PI / 2, segments: 14 });
    }
  }
  for (let z = 22; z > -78; z -= 9) for (const side of [-1, 1]) mast(b, dark, glow, side * 15.2, 0, z, 5.8, -side * Math.PI / 2, 1.15);

  // 两侧的龙门吊与储罐群
  gantry(b, -34, 0, -58, 17, 13, dark, steel, glow, 0.2);
  gantry(b, 38, 0, -34, 15, 12, dark, steel, glow, -0.15);
  gantry(b, -40, 0, -8, 13, 11, dark, steel, glow, 0.1);
  for (let i = 0; i < 4; i++) {
    const x = 30 + (i % 2) * 5.2, z = -66 - Math.floor(i / 2) * 5.4;
    b.cyl(steel, x, 3.1, z, 2.2, 6.2, { segments: 22 });
    b.cyl(dark, x, 6.3, z, 2.3, 0.24, { segments: 22 });
    b.cyl(dark, x, 0.14, z, 2.35, 0.28, { segments: 22 });
    for (let k = 0; k < 4; k++) {
      const a = k * TAU / 4 + 0.4;
      b.rod(dark, [x + Math.cos(a) * 2.2, 6.2, z + Math.sin(a) * 2.2], [x + Math.cos(a) * 2.2, 7.6, z + Math.sin(a) * 2.2], 0.07, { segments: 6 });
    }
    b.box(dark, x, 7.7, z, 4.6, 0.14, 4.6, { bevel: 0.04 });
    b.cyl(steel, x, 6.5, z, 0.5, 0.5, { segments: 12 });
  }
}

// ---------------------------------------------------------------- rebuild-30 弯月回声庭

function brokenVoice(b) {
  const rand = rng(3001);
  const stone = M.concrete('#8f7c8b'), stoneDark = M.concrete('#6a586c'), stoneLight = M.concrete('#a8929a');
  const trim = M.darkSteel('#32283a');
  const glow = M.glow('#ffccaa', 1.3);
  const cz = -16, R1 = 26.6, R2 = 31.8, N = 26, A0 = -1.78, STEP = 3.56 / N;

  // 后方拱廊：立柱 + 额枋 + 压顶（压低到 7.4，给月亮留出天空）
  for (let i = 0; i <= N; i++) {
    const a = A0 + i * STEP, s = Math.sin(a), c = Math.cos(a);
    const x = s * R1, z = cz - c * R1;
    b.box(stoneDark, x, 0.3, z, 1.8, 0.6, 1.8, { ry: -a, bevel: 0.07 });
    b.box(stone, x, 3.1, z, 1.15, 5.0, 1.15, { ry: -a, bevel: 0.08 });
    b.box(stoneLight, x, 3.1, z, 1.26, 0.28, 1.26, { ry: -a, bevel: 0.05 });
    b.box(stoneDark, x, 5.8, z, 1.6, 0.4, 1.6, { ry: -a, bevel: 0.07 });
    if (i < N) {
      const am = a + STEP / 2, mx = Math.sin(am) * R1, mz = cz - Math.cos(am) * R1;
      b.box(stone, mx, 6.5, mz, R1 * STEP + 0.06, 1.0, 1.05, { ry: -am, bevel: 0.07 });
      b.box(stoneDark, mx, 7.2, mz, R1 * STEP + 0.16, 0.4, 1.3, { ry: -am, bevel: 0.05 });
    }
    // 外圈矮墙与方尖碑（避开月亮方向）
    const xw = s * R2, zw = cz - c * R2;
    b.box(stoneDark, xw, 0.7, zw, R2 * STEP + 0.1, 1.4, 0.9, { ry: -a, bevel: 0.08 });
    b.box(stone, xw, 1.55, zw, R2 * STEP + 0.2, 0.3, 1.2, { ry: -a, bevel: 0.05 });
    if (i === 0 || i === 3 || i === 6 || i === 13 || i === 16 || i === 19 || i === 22 || i === 25) {
      b.box(stone, xw, 5.0, zw, 1.0, 6.6, 1.0, { ry: -a, bevel: 0.08 });
      b.box(stoneLight, xw, 8.5, zw, 1.3, 0.4, 1.3, { ry: -a, bevel: 0.06 });
      b.box(glow, xw, 8.95, zw, 0.3, 0.5, 0.3, { ry: -a, bevel: 0.03 });
    } else if (i % 2 === 0) {
      b.box(glow, s * (R2 - 0.48), 0.72, cz - c * (R2 - 0.48), 0.3, 0.9, 0.06, { ry: -a, bevel: 0 });
    }
  }

  // 舞台地面：同心镶嵌环与灯带
  for (const [r, w, mat] of [[3.2, 0.22, stoneLight], [6.4, 0.3, stoneDark], [9.6, 0.36, stoneLight], [11.5, 0.5, stoneDark]]) {
    const n = Math.round(r * 5), len = 2 * Math.PI * r / n - 0.06;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      b.box(mat, Math.sin(a) * r, 0.012, cz - Math.cos(a) * r, len, 0.03, w, { ry: -a, bevel: 0 });
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    b.box(glow, Math.sin(a) * 11.1, 0.04, cz - Math.cos(a) * 11.1, 0.5, 0.05, 0.12, { ry: -a, bevel: 0 });
  }

  // 前景：铺地石、低灯桩、长凳与线缆（镜头从上方掠过，全部低于 1.1）
  for (let i = 0; i < 11; i++) for (let j = 0; j < 7; j++) {
    b.box((i + j) % 2 ? stone : stoneDark, -20 + i * 4, 0.02, 4 + j * 3.2, 3.86, 0.05, 3.06, { bevel: 0.02 });
  }
  for (let z = 5; z <= 23; z += 3) {
    for (const side of [-1, 1]) {
      b.cyl(trim, side * 7.4, 0.4, z, 0.12, 0.8, { segments: 10 });
      b.cyl(glow, side * 7.4, 0.84, z, 0.14, 0.08, { segments: 10 });
      b.cyl(trim, side * 7.4, 0.05, z, 0.2, 0.1, { segments: 10 });
    }
  }
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1, x = side * (11.5 + (i % 3) * 2.2), z = 6 + i * 2.6, ry = side * 0.3;
    b.box(stoneLight, x, 0.28, z, 2.6, 0.14, 0.7, { ry, bevel: 0.04 });
    b.box(trim, x - side * 0.9, 0.14, z, 0.2, 0.28, 0.6, { ry, bevel: 0.02 });
    b.box(trim, x + side * 0.9, 0.14, z, 0.2, 0.28, 0.6, { ry, bevel: 0.02 });
  }
  for (const side of [-1, 1]) {
    b.pipe(trim, [[side * 15.5, 0.06, 24], [side * 15.2, 0.06, 14], [side * 15.8, 0.06, 4], [side * 15.2, 0.06, -6]], 0.07, { segments: 24, radial: 6 });
    b.pipe(trim, [[side * 16.1, 0.06, 24], [side * 16.5, 0.06, 12], [side * 16.0, 0.06, 2], [side * 16.6, 0.06, -8]], 0.05, { segments: 24, radial: 6 });
    mast(b, trim, glow, side * 22, 0, -4, 6.4, side > 0 ? Math.PI : 0, 1.2);
    for (let k = 0; k < 3; k++) b.box(stoneDark, side * (20 + k * 1.4), 0.45, 1.5 - k * 1.2, 1.3, 0.9, 1.3, { ry: 0.3 * k * side, bevel: 0.06 });
  }

  // 拱廊背后的城市天际线（给月亮留出缺口）
  const palette = {
    road: '#3a3040', kerb: '#63536a', mark: '#cbb8b4', wallA: '#5b4658', wallB: '#6a4d5c', wallC: '#48394f',
    trim: '#2c2532', window: '#ffccaa', lamp: '#ffc9a8', boxA: '#7b3f38', boxB: '#3b5568', boxC: '#6b6f52', crate: '#5b4a56',
  };
  const keep = [{ x: -14.7, z: -79, r: 20 }, { x: -14.7, z: -58, r: 14 }, { x: 3.9, z: -4.6, r: 5 }, { x: 0, z: -16, r: 34 }];
  fillCity(b, { x0: -46, x1: 46, z0: -74, z1: -46, y: 0, seed: 301, density: 1, keepOut: keep, roadStep: 13, blockHeight: [13, 28], palette });
  fillCity(b, { x0: -46, x1: -34, z0: -46, z1: 14, y: 0, seed: 302, density: 1, keepOut: keep, roadStep: 13, blockHeight: [6, 16], palette });
  fillCity(b, { x0: 34, x1: 46, z0: -46, z1: 14, y: 0, seed: 303, density: 1, keepOut: keep, roadStep: 13, blockHeight: [6, 16], palette });
}

// ---------------------------------------------------------------- rebuild-31 逼近的防波堤

function eclipseApproach(b) {
  const rand = rng(3101);
  const dark = M.darkSteel('#2c2530');
  const steel = M.steel('#8b7f8a');
  const concrete = M.concrete('#6f5a66');
  const glow = M.glow('#ffb48f', 1.5);
  const palette = {
    road: '#33293a', kerb: '#5f4c5e', mark: '#c7b3ae', wallA: '#5d4459', wallB: '#6b4a5c', wallC: '#4a3a52',
    trim: '#2b2430', window: '#ffbe9b', lamp: '#ffb48f', boxA: '#7b3f38', boxB: '#3b5568', boxC: '#6b6f52', crate: '#5b4a56',
  };
  const keep = [{ x: 2.7, z: -12, r: 5 }];
  for (let z = 24; z > -80; z -= 8) keep.push({ x: 0, z, r: 14 });

  // 两侧码头陆地：把空旷的水面换成港区
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -72 : 26, x1 = side < 0 ? -26 : 72;
    b.box(concrete, (x0 + x1) / 2, -2.3, -63, x1 - x0, 2.2, 154, { bevel: 0.12 });
    b.box(M.concrete('#584650'), side * 26.3, -1.12, -63, 0.6, 0.24, 154, { bevel: 0.04 });
    fillCity(b, { x0, x1, z0: -138, z1: 12, y: -1.2, seed: 311 + side, density: 1, keepOut: keep, roadStep: 16, blockHeight: [4, 14], palette });
  }

  // 堤身两侧的抛石护坡
  for (let z = 20; z > -84; z -= 3.4) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const s = 0.5 + rand() * 1.1;
        tilted(b, k % 3 ? M.concrete('#5a4753') : M.concrete('#6d5964'), side * (7.6 + rand() * 6.5), -3.3 + rand() * 0.9 + s * 0.2, z + (rand() - 0.5) * 3,
          s * (0.8 + rand() * 0.7), s * 0.7, s * (0.7 + rand() * 0.6), { yaw: rand() * TAU, pitch: (rand() - 0.5) * 0.8, roll: (rand() - 0.5) * 0.8, bevel: 0.06 });
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, z = -6 - i * 13;
    buoy(b, M.painted('#8a3b3b'), glow, side * (15 + (i % 3) * 2.4), -3.4, z);
  }

  // 堤面：伸缩缝、车道线、线槽与设备箱
  const joint = M.darkSteel('#2a232d'), mark = M.painted('#c7b3ae');
  for (let i = 0; i < 20; i++) {
    const z = 18 - 5.3 * i;
    b.box(joint, 0, 0.012, z - 2.66, 12.0, 0.03, 0.14, { bevel: 0 });
    for (const side of [-1, 1]) b.box(mark, side * 2.9, 0.012, z, 0.16, 0.03, 1.9, { bevel: 0 });
    b.box(mark, 0, 0.012, z + 2.6, 0.16, 0.03, 1.9, { bevel: 0 });
  }
  for (const side of [-1, 1]) {
    b.box(joint, side * 5.1, 0.06, -32, 0.5, 0.12, 100, { bevel: 0.03 });
    for (let z = 16; z > -82; z -= 2.6) b.box(steel, side * 5.1, 0.13, z, 0.56, 0.03, 0.12, { bevel: 0 });
  }
  for (let i = 0; i < 8; i++) {
    const z = 12 - i * 13, side = i % 2 ? 1 : -1, x = side * 4.3;
    if (Math.hypot(x - 2.7, z + 12) < 5) continue;
    b.box(M.painted('#4f4350'), x, 0.45, z, 1.0, 0.9, 1.5, { bevel: 0.06 });
    b.box(joint, x, 0.93, z, 1.06, 0.08, 1.56, { bevel: 0.03 });
    b.box(glow, x - side * 0.52, 0.62, z - 0.3, 0.03, 0.2, 0.4, { bevel: 0 });
    b.cyl(steel, x, 0.12, z + 1.1, 0.1, 0.24, { segments: 8 });
  }

  // 港区门吊与堤尾双灯塔
  gantry(b, -44, -1.2, -26, 21, 15, dark, steel, glow, 0.25);
  gantry(b, 42, -1.2, -52, 23, 16, dark, steel, glow, -0.2);
  gantry(b, -52, -1.2, -96, 20, 15, dark, steel, glow, 0.1);
  gantry(b, 50, -1.2, -118, 22, 16, dark, steel, glow, -0.1);
  for (const side of [-1, 1]) {
    const x = side * 10.4, z = -84;
    b.box(concrete, x, 0.8, z, 3.2, 8.4, 3.2, { bevel: 0.12 });
    b.box(M.concrete('#584650'), x, 5.2, z, 3.6, 0.4, 3.6, { bevel: 0.08 });
    b.cyl(steel, x, 8.6, z, 1.1, 6.4, { segments: 16, radiusTop: 0.8 });
    b.cyl(dark, x, 11.9, z, 1.5, 0.3, { segments: 18 });
    b.cyl(glow, x, 12.5, z, 0.5, 0.9, { segments: 12 });
    b.cyl(dark, x, 13.1, z, 0.9, 0.2, { segments: 14, radiusTop: 0.2 });
  }
}

// ---------------------------------------------------------------- impact 黑星触地广场

function impactPlaza(b) {
  const rand = rng(4101);
  const dark = M.darkSteel('#2b2530');
  const steel = M.steel('#8d8090');
  const concrete = M.concrete('#5c4f5e'), concreteLight = M.concrete('#6e5f6c');
  const glow = M.glow('#ff8a6a', 1.5);
  const warm = M.painted('#8a3b3b');
  const IX = 0, IZ = -38;

  // 环形废墟：三层向外掀起的铺地板块
  for (let ring = 0; ring < 3; ring++) {
    const r = 6.2 + ring * 3.4, n = 20 + ring * 8;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + ring * 0.21;
      const w = 2.2 + rand() * 1.6, d = 1.6 + rand() * 1.3, lift = (0.16 + rand() * 0.3) * (1 + ring * 0.5);
      tilted(b, i % 3 ? concrete : concreteLight, IX + Math.sin(a) * r, 0.12 + lift * 0.5, IZ - Math.cos(a) * r, w, 0.3, d, {
        yaw: -a + (rand() - 0.5) * 0.3, pitch: 0.14 + rand() * 0.3 + ring * 0.05, roll: (rand() - 0.5) * 0.25, bevel: 0.05,
      });
    }
  }

  // 隔离墩
  for (let i = 0; i < 26; i++) {
    const a = i * TAU / 26, x = IX + Math.sin(a) * 19.5, z = IZ - Math.cos(a) * 19.5;
    b.box(i % 2 ? M.painted('#b9a48f') : warm, x, 0.42, z, 2.5, 0.84, 0.6, { ry: -a, bevel: 0.08 });
    b.box(dark, x, 0.06, z, 2.7, 0.12, 0.8, { ry: -a, bevel: 0.03 });
  }

  // 广场家具：花坛与长凳
  for (let i = 0; i < 8; i++) {
    const z = 14 - i * 6.2;
    for (const side of [-1, 1]) {
      const x = side * 10.5;
      if (Math.hypot(x - IX, z - IZ) < 21) continue;
      b.box(concrete, x, 0.35, z, 3.2, 0.7, 1.6, { bevel: 0.08 });
      b.box(dark, x, 0.74, z, 3.0, 0.1, 1.4, { bevel: 0.03 });
      b.box(M.painted('#4d5a48'), x, 0.95, z, 2.6, 0.5, 1.0, { bevel: 0.1 });
      b.box(M.painted('#b9a48f'), x - side * 2.4, 0.3, z, 0.7, 0.5, 2.4, { bevel: 0.06 });
      b.box(dark, x - side * 2.4, 0.08, z, 0.5, 0.16, 2.0, { bevel: 0.02 });
    }
  }

  // 售货亭与灯杆
  for (const [x, z] of [[-13, 6], [13.5, -6], [-14, -14], [14, 10]]) {
    b.box(M.painted('#3f4a55'), x, 1.4, z, 2.8, 2.8, 2.8, { bevel: 0.1 });
    b.box(dark, x, 2.9, z, 3.2, 0.22, 3.2, { bevel: 0.05 });
    b.box(glow, x, 1.7, z + 1.42, 1.6, 0.9, 0.05, { bevel: 0 });
    b.box(M.painted('#b9a48f'), x, 0.9, z + 1.6, 2.4, 0.12, 0.6, { bevel: 0.03 });
    for (const sx of [-1, 1]) b.box(dark, x + sx * 1.3, 1.4, z, 0.12, 2.4, 2.4, { bevel: 0.03 });
  }
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    mast(b, dark, glow, side * 15.5, 0, 16 - i * 5.4, 7.2, -side * Math.PI / 2, 1.4);
  }

  // 救援车辆
  const bodies = [warm, M.painted('#b9a48f'), M.painted('#3d4f5a'), M.painted('#5a5f66')];
  const rubber = M.rubber('#16181b');
  [[-6, 8, 0.3, 0], [7, 3, -0.4, 1], [-8, -8, 1.2, 0], [9, -15, 2.4, 1], [-4, -14, 0.1, 0], [5, 13, 1.6, 1], [-11, 16, -0.2, 1], [12, -2, 0.9, 0]]
    .forEach(([x, z, yaw, kind], i) => vehicle(b, x, 0, z, yaw, bodies[i % bodies.length], dark, rubber, glow, kind));

  // 广场尽头的纪念拱廊
  for (let i = 0; i < 11; i++) {
    const x = -18 + i * 3.6, z = -64;
    b.box(concrete, x, 0.4, z, 1.7, 0.8, 1.7, { bevel: 0.08 });
    b.box(concreteLight, x, 3.6, z, 1.1, 5.6, 1.1, { bevel: 0.08 });
    b.box(concrete, x, 6.6, z, 1.5, 0.45, 1.5, { bevel: 0.06 });
  }
  b.box(concreteLight, 0, 7.2, -64, 38, 0.8, 1.3, { bevel: 0.08 });
  b.box(concrete, 0, 7.85, -64, 38.6, 0.35, 1.7, { bevel: 0.06 });

  fillClutter(b, {
    x0: -21, x1: 21, z0: -80, z1: 18, y: 0, seed: 411, density: 1.15,
    keepOut: [{ x: IX, z: IZ, r: 7 }, { x: 0, z: 10, r: 5 }],
    palette: { steel: '#3a3140', paint: '#55465a', glow: '#ff8a6a' },
  });
}

// ---------------------------------------------------------------- rebuild-33 末讯码头

function signalPier(b) {
  const rand = rng(3301);
  const dark = M.darkSteel('#27323a');
  const steel = M.steel('#7f949a');
  const concrete = M.concrete('#5d6f78');
  const glow = M.glow('#d9f0b8', 1.4);
  const palette = {
    road: '#2c3a44', kerb: '#4f6470', mark: '#c4cfc8', wallA: '#47606c', wallB: '#526a72', wallC: '#3d5561',
    trim: '#243038', window: '#d9e2ba', lamp: '#e6f0c0', boxA: '#7b4a3f', boxB: '#35566a', boxC: '#5f6b58', crate: '#4f5f66',
  };
  const keep = [
    { x: 2.5, z: -3.1, r: 3.2 }, { x: -18, z: 18, r: 8 }, { x: -11, z: 10, r: 7 }, { x: -5, z: 3, r: 5.5 },
    { x: -0.8, z: -37, r: 5.5 },
  ];

  // 两侧码头陆地
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -88 : 24, x1 = side < 0 ? -24 : 88;
    b.box(concrete, (x0 + x1) / 2, -1.05, -48, x1 - x0, 2.7, 164, { bevel: 0.12 });
    b.box(M.concrete('#48585f'), side * 24.3, 0.36, -48, 0.6, 0.2, 164, { bevel: 0.04 });
    fillCity(b, { x0, x1, z0: -128, z1: 32, y: 0.3, seed: 331 + side, density: 1, keepOut: keep, roadStep: 20, blockHeight: [4, 13], palette });
  }

  // 栈桥面：系缆桩、灯桩、货箱、舱盖
  for (let z = 18; z > -28; z -= 4) {
    for (const side of [-1, 1]) {
      const x = side * 3.5;
      if (Math.hypot(x - 2.5, z + 3.1) < 3.4) continue;
      if (Math.hypot(x + 5, z - 3) < 6) continue;
      bollard(b, dark, x, 0.28, z, 0.5);
    }
  }
  for (const z of [14, 2, -10, -22]) mast(b, dark, glow, 3.3, 0.28, z, 4.2, -Math.PI / 2, 1.0);
  const crateA = M.painted('#4f5f66'), crateB = M.painted('#6b5a48');
  for (const [x, z, s, yaw] of [[-1.6, 12, 1.2, 0.2], [1.4, 8, 1.0, -0.3], [-1.2, -8, 1.3, 0.1], [1.2, -14, 1.1, 0.4], [-1.5, -20, 1.4, -0.2], [0.8, -24, 1.0, 0.3]]) {
    b.box(x > 0 ? crateA : crateB, x, 0.28 + s / 2, z, s * 1.2, s, s * 1.1, { ry: yaw, bevel: 0.05 });
    b.box(dark, x, 0.28 + s + 0.03, z, s * 1.24, 0.06, s * 1.14, { ry: yaw, bevel: 0.02 });
  }
  for (let z = 14; z > -28; z -= 8) {
    b.box(dark, 0, 0.31, z, 2.6, 0.08, 2.0, { bevel: 0.03 });
    for (let k = -2; k <= 2; k++) b.box(steel, k * 0.5, 0.36, z, 0.08, 0.03, 1.8, { bevel: 0 });
  }

  // 站台：集装箱堆与门吊
  const colors = [M.painted('#7b4a3f'), M.painted('#35566a'), M.painted('#5f6b58'), M.painted('#8a8478')];
  for (const [x, z, yaw, n] of [[6.2, -33, 0.05, 2], [6.4, -41, -0.04, 3], [-6.6, -41.5, 0.06, 2], [-6.4, -33.5, 0, 1]]) {
    containerStack(b, x, 0.41, z, yaw, colors, dark, n, rand);
  }
  gantry(b, 0, 0.41, -42.5, 9, 14, dark, steel, glow, 0);

  // 侧栈桥与靠泊的驳船
  for (const [x, z, s] of [[-9, -31, 1.2], [-11.2, -30.4, 1.0], [-13.4, -31.6, 1.3]]) {
    b.box(crateA, x, 0.62 + s / 2, z, s * 1.2, s, s * 1.1, { ry: rand() * 0.6, bevel: 0.05 });
  }
  b.box(M.painted('#3d4f5a'), -19.2, -0.7, -31, 4.6, 1.6, 12.5, { bevel: 0.12 });
  b.box(dark, -19.2, 0.14, -31, 4.8, 0.12, 12.7, { bevel: 0.04 });
  b.box(M.painted('#8a8478'), -19.2, 0.9, -35, 3.4, 1.4, 3.0, { bevel: 0.1 });
  for (let i = -3; i <= 3; i++) b.box(dark, -19.2, -0.2, -31 + i * 1.7, 4.7, 0.1, 0.2, { bevel: 0 });
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    buoy(b, M.painted('#8a3b3b'), glow, side * (12 + (i % 3) * 2.2), -1.4, 14 - i * 15);
  }
}

// ---------------------------------------------------------------- rebuild-34 停机舱

function shutdownDeck(b) {
  const rand = rng(3401);
  const dark = M.darkSteel('#232e36');
  const steel = M.steel('#7d939a');
  const plateA = M.painted('#4a6068'), plateB = M.painted('#42565e'), plateC = M.painted('#55707a');
  const glow = M.glow('#afdfcc', 1.3);
  const rubber = M.rubber('#14181b');
  const warn = M.painted('#c9b458'), warnDark = M.painted('#2a3238');

  // 甲板钢板与接缝
  for (let i = 0; i < 10; i++) for (let j = 0; j < 14; j++) {
    b.box((i * 3 + j) % 5 === 0 ? plateC : (i + j) % 2 ? plateA : plateB, -22.5 + i * 5, 0.012, -36 + j * 5, 4.9, 0.03, 4.9, { bevel: 0 });
  }
  for (let i = 0; i <= 10; i++) b.box(dark, -25 + i * 5, 0.02, -4, 0.1, 0.05, 70, { bevel: 0 });
  for (let j = 0; j <= 14; j++) b.box(dark, 0, 0.02, -39 + j * 5, 51, 0.05, 0.1, { bevel: 0 });

  // 虹膜周围的警示环与系留环
  for (let i = 0; i < 56; i++) {
    const a = i * TAU / 56;
    b.box(i % 2 ? warn : warnDark, Math.sin(a) * 8.9, 0.03, -11.5 - Math.cos(a) * 8.9, 0.98, 0.03, 0.6, { ry: -a, bevel: 0 });
  }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) {
    const x = -20 + i * 5, z = -34 + j * 5;
    if (Math.hypot(x, z + 11.5) < 10) continue;
    b.cyl(steel, x, 0.05, z, 0.22, 0.06, { segments: 12 });
    b.cyl(dark, x, 0.07, z, 0.12, 0.07, { segments: 10 });
  }

  // 舱壁：肋板、管线、检修走道
  const wall = M.painted('#3c5058');
  b.box(wall, 0, 7, -39.4, 51, 14, 0.8, { bevel: 0.1 });
  for (const side of [-1, 1]) b.box(wall, side * 25.9, 7, -4, 0.8, 14, 70, { bevel: 0.1 });
  for (let i = 0; i <= 14; i++) {
    const x = -25 + i * 3.57;
    b.box(steel, x, 6.6, -38.7, 0.5, 13.2, 0.7, { bevel: 0.06 });
    b.box(dark, x, 0.4, -38.6, 0.9, 0.8, 1.0, { bevel: 0.06 });
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j <= 19; j++) {
      const z = -38 + j * 3.6;
      b.box(steel, side * 25.2, 6.6, z, 0.7, 13.2, 0.5, { bevel: 0.06 });
      b.box(dark, side * 25.1, 0.4, z, 1.0, 0.8, 0.9, { bevel: 0.06 });
    }
    [2.6, 4.4, 9.2, 11.4].forEach((y, k) => b.rod(k % 2 ? steel : dark, [side * 24.8, y, -38], [side * 24.8, y, 30], 0.14, { segments: 10 }));
  }
  [3.2, 5.0, 9.6, 11.8].forEach((y, k) => b.rod(k % 2 ? steel : dark, [-25, y, -38.6], [25, y, -38.6], 0.15, { segments: 10 }));
  b.box(dark, 0, 6.2, -37.6, 46, 0.14, 1.6, { bevel: 0.03 });
  for (let x = -22; x <= 22; x += 2.2) {
    b.cyl(steel, x, 6.9, -36.9, 0.04, 1.3, { segments: 6 });
    b.box(steel, x, 6.15, -37.6, 0.1, 0.12, 1.5, { bevel: 0 });
  }
  b.rod(steel, [-22, 7.5, -36.9], [22, 7.5, -36.9], 0.05, { segments: 6 });
  b.rod(steel, [-22, 7.0, -36.9], [22, 7.0, -36.9], 0.035, { segments: 6 });
  for (let x = -20; x <= 20; x += 5) b.box(glow, x, 5.6, -38.45, 1.4, 0.14, 0.06, { bevel: 0 });

  // 甲板设备：工具车、气瓶架、线盘、拖车
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (11 + rand() * 9), z = -34 + rand() * 58;
    if (Math.hypot(x, z + 11.5) < 11) continue;
    const kind = i % 3;
    if (kind === 0) {
      const ry = rand() * TAU;
      b.box(M.painted('#b34a3c'), x, 0.55, z, 1.5, 0.9, 0.9, { ry, bevel: 0.06 });
      b.box(dark, x, 1.03, z, 1.56, 0.06, 0.96, { ry, bevel: 0.02 });
      for (const [dx, dz] of [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]]) b.cyl(rubber, x + dx, 0.14, z + dz, 0.14, 0.1, { rz: Math.PI / 2, segments: 10 });
    } else if (kind === 1) {
      for (let k = 0; k < 4; k++) b.cyl(k % 2 ? M.painted('#3d6a5a') : M.painted('#6a6f52'), x + (k - 1.5) * 0.34, 0.75, z, 0.15, 1.4, { segments: 10 });
      b.box(dark, x, 0.12, z, 1.5, 0.24, 0.5, { bevel: 0.03 });
      b.box(dark, x, 1.2, z, 1.5, 0.06, 0.4, { bevel: 0.02 });
    } else {
      const ry = rand() * TAU;
      b.cyl(M.painted('#8a8478'), x, 0.6, z, 0.6, 0.5, { rz: Math.PI / 2, ry, segments: 16 });
      b.cyl(dark, x, 0.6, z, 0.2, 0.56, { rz: Math.PI / 2, ry, segments: 10 });
    }
  }
  vehicle(b, -15, 0, -26, 0.4, M.painted('#b9a48f'), dark, rubber, glow, 1);
  vehicle(b, 16, 0, 6, -0.6, M.painted('#3d6a5a'), dark, rubber, glow, 1);
  vehicle(b, -14, 0, 12, 1.9, M.painted('#5a5f66'), dark, rubber, glow, 0);
  for (const side of [-1, 1]) {
    b.pipe(rubber, [[side * 9.5, 0.1, 26], [side * 10.2, 0.1, 12], [side * 9.2, 0.1, -2], [side * 10.4, 0.1, -18], [side * 9.6, 0.1, -34]], 0.09, { segments: 30, radial: 8 });
    b.pipe(rubber, [[side * 10.1, 0.08, 26], [side * 9.4, 0.08, 10], [side * 10.6, 0.08, -6], [side * 9.8, 0.08, -22], [side * 10.3, 0.08, -36]], 0.06, { segments: 30, radial: 6 });
  }

  fillClutter(b, {
    x0: -24, x1: 24, z0: -37, z1: 29, y: 0, seed: 341, density: 0.7,
    keepOut: [{ x: 0, z: -11.5, r: 10.5 }, { x: -8.5, z: -4, r: 3 }, { x: 8.8, z: -4, r: 3 }],
    palette: { steel: '#2c3a42', paint: '#46595f', glow: '#afdfcc' },
  });
}
