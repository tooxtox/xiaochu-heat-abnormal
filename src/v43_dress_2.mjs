// V43 建模补强 · 第 2 组
// 只允许修改本文件。契约：dress(scene, context) 每个场地只建一次（WeakMap），之后可逐帧微调。
// 建模用 v43_kit_3d.mjs 的 Builder / M / pbr；禁止 Math.random、Date、performance.now。
// 地面与中景用 v43_city_fill.mjs 的 fillCity / fillClutter 补密度。
//
// 负责场地：
//   rebuild-7  燃旗货运高架   rebuild-8  干涉天线场   rebuild-9  倾覆船坞
//   star       黑星外观测台   rebuild-11 坍落的钟廊   rebuild-12 沙下年代地基
//   rebuild-13 垂直终端井
import { Builder, M, pbr, THREE, TAU, clamp, rng } from './v43_kit_3d.mjs';
import { fillCity, fillClutter } from './v43_city_fill.mjs';

const ROOMS = new Set(['rebuild-7','rebuild-8','rebuild-9','star','rebuild-11','rebuild-12','rebuild-13']);
const built = new WeakMap();

export function dress(scene, context) {
  if (!ROOMS.has(context.which)) return;
  let state = built.get(scene);
  if (!state) { state = build(scene, context); built.set(scene, state); }
  state?.animate?.(context);
}

function build(scene, context) {
  const b = new Builder();
  let animate = null;
  switch (context.which) {
    case 'rebuild-7':  animate = buildFlagTerrace(b, scene); break;
    case 'rebuild-8':  buildWhisperArray(b); break;
    case 'rebuild-9':  animate = buildFloodedDock(b, scene); break;
    case 'star':       animate = buildStarExit(b, scene); break;
    case 'rebuild-11': buildBellTower(b); break;
    case 'rebuild-12': buildSandArchive(b); break;
    case 'rebuild-13': animate = buildStackedTerminal(b, scene); break;
    default: break;
  }
  let parts = 0;
  for (const list of b.buckets.values()) parts += list.length;
  const group = b.build(scene, { name: 'V43 建模补强 · 第 2 组' });
  scene.userData.v43Dress2Parts = parts;
  console.info('[v43-dress-2]', context.which, parts);
  return { group, animate };
}

// ---------------------------------------------------------------- 通用小工具

const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _vec = new THREE.Vector3();

/** 局部坐标 → 世界坐标（欧拉 XYZ 旋转 + 平移），用于贴着已有构件走。 */
function place(origin, rot, lx, ly, lz) {
  _euler.set(rot[0] ?? 0, rot[1] ?? 0, rot[2] ?? 0);
  _quat.setFromEuler(_euler);
  return _vec.set(lx, ly, lz).applyQuaternion(_quat).add(origin).clone();
}

/** 圆周螺栓阵列（轴向 Y）。 */
function boltRing(b, mat, x, y, z, count, radius, r = 0.032, h = 0.05, tilt = 0) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + tilt;
    b.cyl(mat, x + Math.cos(a) * radius, y, z + Math.sin(a) * radius, r, h, { segments: 6 });
  }
}

/** 一排螺栓：axis 为 'x' | 'y' | 'z'。 */
function boltRow(b, mat, x, y, z, count, step, axis = 'x', r = 0.03, len = 0.05) {
  for (let i = 0; i < count; i++) {
    const t = (i - (count - 1) / 2) * step;
    if (axis === 'x') b.cyl(mat, x + t, y, z, r, len, { rz: Math.PI / 2, segments: 6 });
    else if (axis === 'y') b.cyl(mat, x, y + t, z, r, len, { segments: 6 });
    else b.cyl(mat, x, y, z + t, r, len, { rx: Math.PI / 2, segments: 6 });
  }
}

/** 栏杆：立柱 + 上下横杆 + 踢脚板（世界坐标直线段）。 */
function railRun(b, mat, ax, ay, az, bx, by, bz, opts = {}) {
  const { height = 1.05, post = 0.055, toe = true, mid = true, spacing = 1.25, top = 0.032 } = opts;
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return;
  const n = Math.max(1, Math.round(len / spacing));
  const ang = Math.atan2(dx, dz);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    b.box(mat, ax + dx * t, ay + height / 2, az + dz * t, post, height, post, { ry: ang });
  }
  b.rod(mat, [ax, ay + height, az], [bx, by + height, bz], top);
  if (mid) b.rod(mat, [ax, ay + height * 0.5, az], [bx, by + height * 0.5, bz], top * 0.72);
  if (toe) b.box(mat, (ax + bx) / 2, ay + 0.07, (az + bz) / 2, 0.035, 0.14, len, { ry: ang });
}

/** 直爬梯（沿局部 X 展开）。 */
function ladder(b, mat, x, z, y0, y1, width = 0.42, ry = 0, rung = 0.3) {
  const half = width / 2;
  const dx = Math.cos(ry) * half, dz = -Math.sin(ry) * half;
  b.rod(mat, [x - dx, y0, z - dz], [x - dx, y1, z - dz], 0.032);
  b.rod(mat, [x + dx, y0, z + dz], [x + dx, y1, z + dz], 0.032);
  const n = Math.max(1, Math.round((y1 - y0) / rung));
  for (let i = 0; i <= n; i++) {
    const y = y0 + (y1 - y0) * (i / n);
    b.rod(mat, [x - dx, y, z - dz], [x + dx, y, z + dz], 0.021);
  }
}

/** 格栅铺板（沿局部 Z 分条）。 */
function grating(b, mat, x, y, z, w, d, count = 8, ry = 0) {
  const step = d / count;
  for (let i = 0; i < count; i++) {
    const off = -d / 2 + step * (i + 0.5);
    b.box(mat, x + Math.sin(ry) * off, y, z + Math.cos(ry) * off, w, 0.034, step * 0.56, { ry });
  }
}

/** 法兰盘：圆盘 + 螺栓圈。 */
function flange(b, mat, boltMat, x, y, z, radius, boltCount, r = 0.034) {
  b.cyl(mat, x, y, z, radius, 0.075, { segments: 20 });
  boltRing(b, boltMat, x, y + 0.045, z, boltCount, radius * 0.76, r, 0.055);
}

/** 沿 X 轴的法兰（竖直安装的管路用法兰）。 */
function flangeX(b, mat, bolt, x, y, z, radius, thickness = 0.12, bolts = 12) {
  b.cyl(mat, x, y, z, radius, thickness, { rz: Math.PI / 2, segments: 22 });
  for (let i = 0; i < bolts; i++) {
    const a = i * TAU / bolts;
    b.cyl(bolt, x, y + Math.cos(a) * radius * 0.84, z + Math.sin(a) * radius * 0.84, 0.04, thickness + 0.07, { rz: Math.PI / 2, segments: 8 });
  }
}

/** 电缆束：几条带卡箍的线缆沿路径走。 */
function cableBundle(b, mat, clampMat, points, count = 3, radius = 0.028, spread = 0.09) {
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * spread;
    b.pipe(mat, points.map(p => [p[0] + off, p[1], p[2]]), radius, { segments: 26, radial: 6 });
  }
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    b.box(clampMat, p[0], p[1] + 0.05, p[2], count * spread + 0.1, 0.05, 0.06);
  }
}

// v40_front_3d.mjs 里同款噪声，用来对齐既有构件的随机位置。
const frac = n => n - Math.floor(n);
const vnoise = n => frac(Math.sin(n * 43.73 + 5.97) * 37728.5);

// ---------------------------------------------------------------- rebuild-7

/** 燃旗货运高架：旗杆塔、货运箱组、灯塔、栈桥桁架、堆场街道与前景设施。 */
function buildFlagTerrace(b, scene) {
  const steel = M.steel('#8d949c');
  const dark = M.darkSteel('#3f474e');
  const rust = M.painted('#7d4539');
  const ochre = M.painted('#a8724a');
  const concrete = M.concrete('#75736e');
  const rubber = M.rubber('#1b1e21');
  const copper = M.copper('#b87a4a');
  const lamp = M.glow('#ffa055', 1.2);
  const glass = M.glass('#9fd8d0');
  const rand = rng(7021);

  /* ---- 旗杆：基座法兰 / 加强筋 / 套环 / 检修平台 / 爬梯 / 拉索 ---- */
  const mx = 3.5, mz = -12.4;
  b.box(steel, mx, 0.035, mz, 1.05, 0.09, 1.05);
  boltRing(b, dark, mx, 0.1, mz, 8, 0.4, 0.042, 0.07);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.78;
    b.box(dark, mx + Math.cos(a) * 0.4, 0.42, mz + Math.sin(a) * 0.4, 0.055, 0.66, 0.36, { ry: -a });
  }
  for (const y of [2.35, 5.9, 8.6]) {
    b.cyl(steel, mx, y, mz, 0.2, 0.1, { segments: 18 });
    b.cyl(dark, mx, y + 0.07, mz, 0.145, 0.06, { segments: 14 });
    boltRing(b, steel, mx, y + 0.055, mz, 6, 0.165, 0.028, 0.05);
  }
  for (const s of [-1, 1]) b.box(dark, mx + s * 0.92, 4.55, mz, 0.62, 0.08, 1.55);
  b.box(dark, mx, 4.55, mz - 0.95, 2.46, 0.08, 0.5);
  grating(b, steel, mx, 4.61, mz, 2.3, 1.4, 9);
  railRun(b, ochre, mx - 1.5, 4.59, mz + 0.78, mx + 1.5, 4.59, mz + 0.78, { height: 0.98, spacing: 0.9 });
  railRun(b, ochre, mx + 1.2, 4.59, mz - 0.78, mx + 1.2, 4.59, mz + 0.78, { height: 0.98, spacing: 0.9 });
  railRun(b, ochre, mx - 1.2, 4.59, mz - 0.78, mx - 1.2, 4.59, mz + 0.78, { height: 0.98, spacing: 0.9 });
  ladder(b, steel, mx - 0.42, mz, 0.06, 4.55, 0.4, Math.PI / 2);
  b.cyl(dark, mx + 0.16, 9.32, mz, 0.13, 0.1, { rz: Math.PI / 2, segments: 14 });
  b.rod(copper, [mx + 0.16, 9.26, mz], [mx + 0.16, 9.26, mz - 0.5], 0.022);
  b.pipe(rubber, [[mx + 0.16, 9.22, mz - 0.42], [mx + 0.3, 7.6, mz - 0.3], [mx + 0.22, 6.4, mz - 0.12]], 0.022, { segments: 18, radial: 6 });
  const anchors = [[0.7, -9.0], [6.5, -9.0], [3.5, -16.6]];
  for (const [ax, az] of anchors) {
    b.box(steel, ax, 0.03, az, 0.46, 0.07, 0.46);
    boltRing(b, dark, ax, 0.08, az, 4, 0.17, 0.03, 0.05);
    b.cyl(dark, ax, 0.2, az, 0.09, 0.3, { segments: 12 });
    b.rod(dark, [ax, 0.32, az], [mx, 6.9, mz], 0.022);
    b.cyl(steel, (ax + mx) / 2, 3.6, (az + mz) / 2, 0.06, 0.24, { segments: 10 });
  }

  /* ---- 灯塔（对应场景里的点光源 6.6,6.4,-10.7） ---- */
  const lx = 6.6, lz = -10.7;
  b.box(steel, lx, 0.03, lz, 0.72, 0.08, 0.72);
  boltRing(b, dark, lx, 0.09, lz, 6, 0.26, 0.034, 0.06);
  b.cyl(rust, lx, 3.1, lz, 0.085, 6.0, { segments: 14 });
  b.cyl(dark, lx, 0.35, lz, 0.13, 0.6, { segments: 14 });
  b.cyl(steel, lx, 1.6, lz, 0.12, 0.08, { segments: 14 });
  b.box(dark, lx + 0.19, 1.55, lz, 0.28, 0.42, 0.24);
  b.box(ochre, lx + 0.33, 1.55, lz, 0.03, 0.14, 0.1);
  b.box(dark, lx, 6.38, lz, 0.92, 0.4, 0.46);
  b.box(steel, lx, 6.66, lz, 1.02, 0.1, 0.58);
  b.box(lamp, lx, 6.36, lz - 0.24, 0.6, 0.2, 0.03);
  b.box(glass, lx, 6.36, lz - 0.27, 0.56, 0.17, 0.02);
  b.box(dark, lx, 6.62, lz - 0.3, 1.0, 0.08, 0.16);
  b.pipe(rubber, [[lx + 0.12, 6.2, lz], [lx + 0.12, 1.8, lz + 0.02], [lx + 0.12, 0.2, lz + 0.22], [lx + 0.5, 0.12, lz + 0.5]], 0.03, { segments: 24, radial: 6 });
  ladder(b, steel, lx - 0.28, lz, 0.1, 6.3, 0.36, Math.PI / 2, 0.34);

  /* ---- 8 个货箱：托脚 / 角件 / 加强肋 / 门五金 / 铭牌 ---- */
  for (let i = 0; i < 8; i++) {
    const cx = (i % 2) ? 4.5 : -5.1;
    const cz = -7.1 - i * 2.55;
    const ry = Math.cos(i) * 0.38;
    const cos = Math.cos(ry), sin = Math.sin(ry);
    const wx = (lx2, lz2) => cx + lx2 * cos + lz2 * sin;
    const wz = (lx2, lz2) => cz + lz2 * cos - lx2 * sin;
    const detail = i < 5;
    for (const s of [-1, 1]) {
      b.box(dark, wx(0, s * 0.58), 0.135, wz(0, s * 0.58), 2.7, 0.27, 0.18, { ry });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box(steel, wx(sx * 1.26, sz * 0.74), 0.11, wz(sx * 1.26, sz * 0.74), 0.2, 0.22, 0.2, { ry });
    }
    const ribs = detail ? 7 : 3;
    for (let k = 0; k < ribs; k++) {
      const off = (k - (ribs - 1) / 2) * (2.2 / ribs);
      for (const sz of [-1, 1]) {
        b.box(rust, wx(off, sz * 0.87), 0.64, wz(off, sz * 0.87), 0.1, 0.6, 0.05, { ry });
      }
    }
    if (detail) {
      for (const hy of [0.45, 0.86]) {
        b.cyl(steel, wx(1.42, 0.62), hy, wz(1.42, 0.62), 0.045, 0.22, { segments: 10 });
      }
      b.rod(dark, [wx(1.44, -0.4), 0.35, wz(1.44, -0.4)], [wx(1.44, -0.4), 0.95, wz(1.44, -0.4)], 0.022);
      b.box(dark, wx(1.47, -0.4), 0.66, wz(1.47, -0.4), 0.08, 0.1, 0.24, { ry });
      b.box(ochre, wx(0.1, 0.885), 0.78, wz(0.1, 0.885), 0.52, 0.16, 0.02, { ry });
      b.box(dark, wx(-0.1, -0.885), 0.5, wz(-0.1, -0.885), 0.36, 0.22, 0.02, { ry });
    }
  }

  /* ---- 甲板：缘石 / 接缝盖板 / 纵向管线 / 排水格栅 ---- */
  for (let k = 0; k < 8; k++) {
    const z = 6 - k * 4.3;
    for (const s of [-1, 1]) {
      b.box(concrete, s * 9.72, 0.09, z, 0.26, 0.19, 4.2);
      b.box(steel, s * 9.42, 0.16, z, 0.08, 0.3, 4.0);
    }
    b.box(steel, 0, 0.012, z - 2.14, 19.4, 0.03, 0.3);
    for (const s of [-1, 1]) b.box(dark, s * 9.0, -0.14, z - 2.14, 0.24, 0.34, 0.22);
  }
  for (const s of [-1, 1]) {
    b.pipe(rust, [[s * 8.45, 0.22, 6.2], [s * 8.45, 0.22, -24.0]], 0.085, { segments: 30, radial: 8 });
    b.pipe(dark, [[s * 8.72, 0.16, 6.2], [s * 8.72, 0.16, -24.0]], 0.055, { segments: 30, radial: 8 });
    for (let k = 0; k < 8; k++) {
      const z = 5 - k * 4.3;
      b.box(steel, s * 8.6, 0.06, z, 0.62, 0.12, 0.16);
      b.cyl(dark, s * 8.45, 0.26, z, 0.12, 0.07, { segments: 12 });
    }
  }
  for (const gz of [2.4, -5.2, -12.8, -20.4]) {
    b.box(dark, -6.8, 0.02, gz, 0.78, 0.05, 0.78);
    grating(b, steel, -6.8, 0.06, gz, 0.7, 0.7, 7);
  }

  /* ---- 右侧安全栏杆 ---- */
  railRun(b, ochre, 9.3, 0.0, 5.4, 9.3, 0.0, -23.2, { height: 1.05, spacing: 1.5 });
  for (let k = 0; k < 6; k++) {
    const z = 4.4 - k * 4.6;
    b.box(steel, 9.3, 0.05, z, 0.26, 0.1, 0.26);
    b.cyl(ochre, 9.3, 0.72, z, 0.05, 0.9, { segments: 10 });
  }

  /* ---- 远端门式桁架 ---- */
  const gz = -20.5;
  for (const s of [-1, 1]) {
    b.box(dark, s * 8.4, 3.6, gz, 0.42, 7.2, 0.42);
    b.box(steel, s * 8.4, 0.08, gz, 0.9, 0.18, 0.9);
    b.rod(rust, [s * 8.4, 0.4, gz - 0.3], [s * 8.4, 6.9, gz], 0.09);
    b.rod(rust, [s * 8.4, 0.4, gz + 0.3], [s * 8.4, 6.9, gz], 0.09);
    for (let k = 0; k < 4; k++) {
      const y = 1.2 + k * 1.7;
      b.rod(rust, [s * 8.4, y, gz - 0.3], [s * 8.4, y + 1.4, gz + 0.3], 0.055);
    }
    b.box(steel, s * 8.4, 7.3, gz, 0.66, 0.26, 0.66);
  }
  b.box(rust, 0, 7.5, gz, 17.6, 0.52, 0.5);
  b.box(steel, 0, 7.82, gz, 17.2, 0.14, 0.66);
  for (let k = 0; k < 12; k++) {
    const x = (k - 5.5) * 1.42;
    b.rod(dark, [x, 7.28, gz - 0.24], [x + 0.7, 7.28, gz + 0.24], 0.035);
  }
  b.box(dark, 2.2, 7.2, gz, 1.3, 0.36, 1.0);
  b.box(steel, 2.2, 6.98, gz, 1.05, 0.1, 0.8);
  b.rod(dark, [2.2, 6.95, gz], [2.2, 3.4, gz], 0.03);
  b.box(dark, 2.2, 3.2, gz, 0.34, 0.5, 0.3);
  b.rod(dark, [2.2, 3.05, gz], [2.2, 2.7, gz], 0.022);
  ladder(b, steel, -8.0, gz, 0.2, 7.4, 0.4, 0, 0.36);

  /* ---- 前景堆场：控制柜 / 线缆盘 / 混凝土护栏 / 枕木 ---- */
  b.box(dark, 1.1, 0.78, -5.6, 1.15, 1.56, 0.72);
  b.box(steel, 1.1, 0.79, -5.23, 0.95, 1.4, 0.03);
  b.box(rust, 1.1, 1.22, -5.2, 0.92, 0.16, 0.02);
  for (const hy of [0.42, 1.12]) b.cyl(steel, 0.66, hy, -5.2, 0.035, 0.16, { segments: 8 });
  b.box(dark, 1.52, 0.8, -5.22, 0.06, 0.22, 0.08);
  for (let k = 0; k < 5; k++) b.box(dark, 1.1, 0.3 + k * 0.09, -5.21, 0.74, 0.03, 0.04);
  b.box(lamp, 1.44, 1.5, -5.2, 0.07, 0.07, 0.03);
  b.box(ochre, 1.1, 1.42, -5.22, 0.44, 0.12, 0.02);
  b.pipe(rubber, [[1.6, 0.5, -5.6], [2.6, 0.14, -5.0], [4.4, 0.12, -4.4]], 0.035, { segments: 20, radial: 6 });
  b.cyl(dark, 2.9, 0.55, -1.4, 0.62, 0.06, { rz: Math.PI / 2, segments: 22 });
  b.cyl(dark, 2.9, 0.55, -2.2, 0.62, 0.06, { rz: Math.PI / 2, segments: 22 });
  b.cyl(rust, 2.9, 0.55, -1.8, 0.44, 0.72, { rz: Math.PI / 2, segments: 22 });
  b.cyl(dark, 2.9, 0.55, -1.8, 0.17, 0.9, { rz: Math.PI / 2, segments: 14 });
  b.box(dark, 2.9, 0.06, -1.8, 1.5, 0.12, 0.2);
  for (const s of [-1, 1]) b.box(steel, 2.9, 0.2, -1.8 + s * 0.62, 0.7, 0.4, 0.12);
  for (let k = 0; k < 3; k++) {
    const z = 1.4 - k * 2.05;
    b.box(concrete, -7.9, 0.42, z, 0.56, 0.84, 1.9);
    b.box(steel, -7.9, 0.87, z, 0.5, 0.08, 1.7);
  }
  for (let k = 0; k < 4; k++) {
    b.box(M.painted('#6a4a38'), -6.4 + (k % 2) * 0.1, 0.09 + Math.floor(k / 2) * 0.17, -2.6, 2.3, 0.16, 0.24);
  }
  for (const s of [-1, 1]) b.box(dark, -6.4 + s * 0.9, 0.19, -2.6, 0.14, 0.38, 0.34);
  for (const [px, pz] of [[3.4, -0.4], [3.4, -3.4], [6.2, -6.8]]) {
    b.cyl(ochre, px, 0.45, pz, 0.1, 0.9, { segments: 12 });
    b.cyl(dark, px, 0.06, pz, 0.2, 0.12, { segments: 12 });
    b.cyl(lamp, px, 0.95, pz, 0.075, 0.12, { segments: 12 });
  }

  /* ---- 远景楼顶设备 ---- */
  for (let i = 0; i < 14; i++) {
    const x = (vnoise(i * 3 + 1) - 0.5) * 84;
    const z = -34 - vnoise(i * 5 + 2) * 90;
    if (Math.abs(x) < 14 && z > -52) continue;
    const h = 5 + vnoise(i * 7 + 3) * 22;
    b.box(steel, x, h - 9.4, z, 2.0, 0.22, 1.6);
    b.box(dark, x + 1.4, h - 8.6, z, 0.5, 0.7, 0.5);
    b.rod(dark, [x - 1.2, h - 9.2, z + 0.9], [x - 1.6, h - 11.4, z + 1.3], 0.05);
  }

  /* ---- 堆场街道：把甲板铺满货柜、车辆、路灯与围挡 ---- */
  fillCity(b, {
    x0: -9.3, x1: 9.3, z0: -23.6, z1: 5.6, y: 0, seed: 71, density: 0.78,
    roadStep: 6.4, blocks: false, blockHeight: [3, 6],
    cars: true, containers: true, lamps: true, rubbleCount: 1,
    keepOut: [
      { x: -3.4, z: -10, r: 2.6 }, { x: 3.5, z: -12.4, r: 2.8 }, { x: 6.6, z: -10.7, r: 1.6 },
      { x: -4, z: -3, r: 2.2 }, { x: 4.7, z: -2, r: 1.9 }, { x: 4.5, z: -7.2, r: 1.7 },
      { x: -5.4, z: -9, r: 1.7 }, { x: 2.9, z: -13, r: 1.4 },
      { x: -4.3, z: -5, r: 2.3 }, { x: 4.6, z: -11, r: 2.3 }, { x: -6, z: -14, r: 1.8 },
      { x: -0.1, z: -23, r: 2.2 }, { x: -2.4, z: -2.3, r: 1.8 },
      { x: 1.1, z: -5.6, r: 1.5 }, { x: 2.9, z: -1.8, r: 1.5 }, { x: -7.9, z: -0.6, r: 2.4 },
      { x: 3.4, z: -0.4, r: 1.1 }, { x: 3.4, z: -3.4, r: 1.1 }, { x: 6.2, z: -6.8, r: 1.1 },
      { x: -6.4, z: -2.6, r: 1.6 },
      { x: -5.1, z: -7.1, r: 1.9 }, { x: 4.5, z: -9.65, r: 1.9 }, { x: -5.1, z: -12.2, r: 1.9 },
      { x: 4.5, z: -12.2, r: 1.9 }, { x: -5.1, z: -17.3, r: 1.9 }, { x: 4.5, z: -14.75, r: 1.9 },
      { x: -5.1, z: -20.0, r: 1.9 }, { x: 4.5, z: -17.3, r: 1.9 },
      { x: -2.3, z: 3.4, r: 3.2 }, { x: -1.8, z: -2.0, r: 2.6 },
    ],
    palette: {
      road: '#3a3238', kerb: '#5b4e4e', mark: '#c4a98c',
      wallA: '#6a4b4b', wallB: '#7d5c48', wallC: '#4b4048',
      trim: '#3a3038', window: '#e8a765', lamp: '#e8c79a',
      boxA: '#7b3f38', boxB: '#4a5f6a', boxC: '#6b6f52', crate: '#6a5347',
    },
  });
  fillClutter(b, {
    x0: -9.0, x1: 9.0, z0: -23.0, z1: 5.0, y: 0, seed: 72, density: 0.55,
    keepOut: [{ x: -3.4, z: -10, r: 2.4 }, { x: 3.5, z: -12.4, r: 2.4 }, { x: 6.6, z: -10.7, r: 1.4 }],
    palette: { steel: '#463a3c', paint: '#7a5344', glow: '#ffa055' },
  });

  // 顶灯塔上的旋转警示灯
  const beacon = new THREE.Group();
  const bb = new Builder();
  bb.cyl(M.glow('#ff7a3c', 1.3), 0, 0, 0, 0.1, 0.22, { segments: 12 });
  bb.cyl(M.darkSteel('#2c3339'), 0, -0.15, 0, 0.13, 0.08, { segments: 12 });
  bb.build(beacon, { name: 'V43 旋转警示灯' });
  beacon.position.set(lx, 6.86, lz);
  scene.add(beacon);
  return context => { beacon.rotation.y = context.t * 2.4; };
}

// ---------------------------------------------------------------- rebuild-8

/** 干涉天线场：天线基座、墙阵面板、线缆梯道、备件天线与地面设备。 */
function buildWhisperArray(b) {
  const steel = M.steel('#8d949c');
  const dark = M.darkSteel('#3c4a4f');
  const teal = M.painted('#2f5a5e');
  const pale = M.painted('#7f9a96');
  const concrete = M.concrete('#71767a');
  const rubber = M.rubber('#1b1e21');
  const copper = M.copper('#b87a4a');
  const lamp = M.glow('#8fe0c2', 1.1);
  const glass = M.glass('#9fd8d0');

  /* ---- 8 座天线的基座总成 ---- */
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.4) * 2.48 + vnoise(i) * 0.34;
    const z = -17.8 + Math.cos(i * 0.71) * 5.9;
    b.box(steel, x, 0.0, z, 0.96, 0.09, 0.88);
    boltRing(b, dark, x, 0.07, z, 6, 0.35, 0.034, 0.06);
    b.cyl(dark, x, 1.82, z, 0.4, 0.12, { segments: 20 });
    boltRing(b, steel, x, 1.9, z, 8, 0.31, 0.026, 0.045);
    b.box(dark, x + 0.34, 1.42, z, 0.3, 0.46, 0.38);
    b.cyl(steel, x + 0.34, 1.76, z, 0.12, 0.3, { segments: 12 });
    b.cyl(dark, x + 0.34, 1.94, z, 0.09, 0.1, { segments: 10 });
    b.box(pale, x + 0.5, 1.42, z, 0.04, 0.2, 0.2);
    b.box(teal, x - 0.3, 1.2, z + 0.26, 0.3, 0.4, 0.18);
    b.cyl(steel, x - 0.3, 1.2, z + 0.36, 0.04, 0.1, { rx: Math.PI / 2, segments: 8 });
    b.pipe(rubber, [[x - 0.3, 1.0, z + 0.3], [x - 0.34, 0.4, z + 0.42], [x - 0.5, 0.1, z + 0.6]], 0.03, { segments: 18, radial: 6 });
    for (const cy of [0.55, 0.8]) b.box(steel, x - 0.32, cy, z + 0.34, 0.1, 0.05, 0.1);
    b.box(pale, x, 0.12, z + 0.46, 0.14, 0.06, 0.04);
    b.box(M.painted('#a8724a'), x, 1.62, z + 0.24, 0.34, 0.12, 0.03);
    ladder(b, steel, x, z - 0.3, 0.06, 1.7, 0.34, Math.PI / 2, 0.3);
    b.box(dark, x - 0.62, 0.55, z - 0.1, 0.36, 1.1, 0.5);
    b.box(steel, x - 0.62, 1.14, z - 0.1, 0.42, 0.08, 0.56);
    b.cyl(copper, x - 0.62, 0.3, z - 0.36, 0.05, 0.5, { rx: Math.PI / 2, segments: 8 });
    // 基座法兰与支撑肋
    for (const s of [-1, 1]) {
      b.box(dark, x + s * 0.32, 0.55, z, 0.08, 0.86, 0.5);
    }
    b.cyl(steel, x, 0.22, z, 0.26, 0.34, { segments: 14 });
    boltRing(b, dark, x, 0.4, z, 6, 0.19, 0.026, 0.045);
  }

  /* ---- 21 面墙阵面板 ---- */
  for (let i = 0; i < 21; i++) {
    const a = (i - 10) * 0.101;
    const x = 13.2 * Math.sin(a);
    const z = -29 + 9.5 * (1 - Math.cos(a));
    const ry = -a;
    b.box(dark, x, 4.3, z + 0.225, 0.07, 6.6, 0.03, { ry });
    b.box(pale, x, 5.4, z + 0.225, 1.34, 0.1, 0.04, { ry });
    boltRow(b, steel, x, 0.9, z + 0.235, 2, 1.1, 'x', 0.03, 0.05);
    boltRow(b, steel, x, 7.4, z + 0.235, 2, 1.1, 'x', 0.03, 0.05);
    b.pipe(rubber, [[x - 0.68, 0.3, z + 0.27], [x - 0.68, 3.4, z + 0.27], [x - 0.68, 6.9, z + 0.27]], 0.028, { segments: 22, radial: 6 });
    for (const cy of [1.6, 5.6]) b.box(steel, x - 0.68, cy, z + 0.29, 0.1, 0.05, 0.08, { ry });
    b.box(lamp, x + 0.5, 6.4, z + 0.24, 0.09, 0.09, 0.03, { ry });
    b.box(pale, x + 0.36, 1.6, z + 0.24, 0.44, 0.16, 0.02, { ry });
    if (i % 4 === 0) {
      b.box(dark, x + 0.2, 7.2, z + 0.26, 0.5, 0.24, 0.06, { ry });
      b.cyl(steel, x + 0.2, 7.2, z + 0.32, 0.04, 0.14, { rx: Math.PI / 2, segments: 8 });
    }
    // 面板加强肋与检修爬梯
    for (let k = 0; k < 2; k++) b.box(steel, x - 0.3 + k * 0.6, 4.6, z + 0.238, 0.08, 5.4, 0.03, { ry });
    if (i === 4 || i === 13) {
      ladder(b, steel, x + 0.72, z + 0.3, 0.2, 7.2, 0.36, -a + Math.PI / 2, 0.5);
      b.box(steel, x + 0.72, 7.28, z + 0.3, 0.44, 0.08, 0.44, { ry });
    }
  }

  /* ---- 沿墙阵的线缆梯道 ---- */
  for (let i = 0; i < 20; i++) {
    const a0 = (i - 10) * 0.101, a1 = (i - 9) * 0.101;
    const x0 = 13.2 * Math.sin(a0), z0 = -29 + 9.5 * (1 - Math.cos(a0));
    const x1 = 13.2 * Math.sin(a1), z1 = -29 + 9.5 * (1 - Math.cos(a1));
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(x1 - x0, z1 - z0);
    b.box(dark, mx, 0.52, mz, 0.5, 0.05, len, { ry: ang });
    b.rod(steel, [x0, 0.62, z0], [x1, 0.62, z1], 0.026);
    b.rod(steel, [x0, 0.42, z0], [x1, 0.42, z1], 0.026);
    b.box(steel, mx, 0.3, mz, 0.1, 0.5, 0.12, { ry: ang });
    b.box(teal, mx, 0.34, mz, 0.16, 0.22, 0.2, { ry: ang });
  }

  /* ---- 控制小屋（左中景） ---- */
  const hx = -12.6, hz = -2.6;
  b.box(concrete, hx, 0.08, hz, 4.4, 0.2, 3.4);
  b.box(teal, hx, 1.42, hz, 4.0, 2.5, 3.0);
  b.box(dark, hx, 2.74, hz, 4.3, 0.16, 3.3);
  b.box(steel, hx, 1.4, hz + 1.52, 1.0, 2.1, 0.06);
  b.box(pale, hx + 0.05, 1.55, hz + 1.56, 0.86, 0.62, 0.02);
  b.cyl(steel, hx + 0.42, 1.4, hz + 1.58, 0.035, 0.14, { rx: Math.PI / 2, segments: 8 });
  for (let k = 0; k < 4; k++) b.box(dark, hx - 1.3, 0.9 + k * 0.12, hz + 1.53, 0.9, 0.05, 0.04);
  b.rod(steel, [hx + 1.6, 2.85, hz - 1.1], [hx + 1.6, 5.2, hz - 1.1], 0.05);
  b.rod(dark, [hx + 1.6, 4.4, hz - 1.1], [hx + 1.0, 4.4, hz - 1.1], 0.02);
  b.rod(dark, [hx + 1.6, 4.1, hz - 1.1], [hx + 1.0, 4.1, hz - 1.1], 0.02);
  b.box(lamp, hx + 1.6, 5.3, hz - 1.1, 0.08, 0.08, 0.08);
  // 小屋侧面的管路与爬梯
  b.pipe(rubber, [[hx - 2.1, 0.4, hz + 1.4], [hx - 2.1, 2.4, hz + 1.4]], 0.05, { segments: 10, radial: 6 });
  b.box(dark, hx - 2.1, 1.4, hz + 1.4, 0.24, 0.3, 0.24);
  ladder(b, steel, hx + 1.9, hz + 0.9, 0.2, 2.7, 0.36, 0, 0.3);

  /* ---- 备用小天线 ---- */
  b.cyl(dark, 11.4, 0.1, -4.4, 0.52, 0.16, { segments: 18 });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.4;
    b.rod(steel, [11.4 + Math.cos(a) * 0.45, 0.16, -4.4 + Math.sin(a) * 0.45], [11.4, 1.5, -4.4], 0.035);
  }
  b.cyl(pale, 11.4, 1.62, -4.4, 0.56, 0.16, { rx: 1.15, radiusTop: 0.09, segments: 18 });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    b.box(steel, 11.4 + Math.cos(a) * 0.54, 1.62 + Math.sin(a) * 0.54 * Math.cos(1.15), -4.4 + Math.sin(a) * 0.54 * Math.sin(1.15), 0.08, 0.08, 0.08, { rx: 1.15 });
  }
  b.rod(dark, [11.4, 1.5, -4.4], [11.4, 2.05, -4.4], 0.03);
  b.cyl(copper, 11.4, 2.06, -4.4, 0.11, 0.14, { segments: 12 });

  /* ---- 地面线缆与接线盒 ---- */
  for (let k = 0; k < 8; k++) {
    const z = 6.4 - k * 4.1;
    b.box(dark, -7.4, 0.06, z, 0.62, 0.14, 0.42);
    b.box(steel, -7.4, 0.15, z, 0.5, 0.06, 0.34);
    b.cyl(lamp, -7.16, 0.12, z, 0.035, 0.03, { rz: Math.PI / 2, segments: 8 });
  }
  b.pipe(rubber, [[-7.4, 0.16, 6.6], [-7.4, 0.16, -14.2]], 0.045, { segments: 26, radial: 7 });
  b.pipe(rubber, [[-7.62, 0.1, 6.6], [-7.62, 0.1, -14.2]], 0.032, { segments: 26, radial: 6 });

  /* ---- 配重块、工具箱与料架 ---- */
  for (let k = 0; k < 9; k++) {
    const x = -5.6 + (k % 3) * 0.72;
    const y = 0.08 + Math.floor(k / 3) * 0.24;
    b.box(concrete, x, y, 6.6, 0.66, 0.22, 0.5);
    b.cyl(dark, x, y + 0.12, 6.6, 0.05, 0.06, { rx: Math.PI / 2, segments: 8 });
  }
  b.box(teal, 6.8, 0.32, 4.4, 1.1, 0.64, 0.62);
  b.box(steel, 6.8, 0.66, 4.4, 1.16, 0.08, 0.68);
  b.box(dark, 6.8, 0.4, 4.72, 0.08, 0.14, 0.05);
  b.box(pale, 6.8, 0.46, 4.72, 0.44, 0.14, 0.02);
  // 料架
  for (let k = 0; k < 3; k++) {
    b.box(steel, -9.4, 0.24 + k * 0.52, 4.0, 2.6, 0.07, 1.2);
    for (let m = 0; m < 3; m++) b.box(dark, -10.2 + m * 0.8, 0.44 + k * 0.52, 4.0, 0.56, 0.34, 0.9);
  }
  for (const sx of [-1.3, 1.3]) for (const sz of [-0.55, 0.55]) b.box(steel, -9.4 + sx, 0.86, 4.0 + sz, 0.09, 1.72, 0.09);

  /* ---- 地面杂物 ---- */
  fillClutter(b, {
    x0: -13.5, x1: 13.5, z0: -37.0, z1: 9.0, y: 0, seed: 81, density: 1.15,
    keepOut: [
      { x: -2.75, z: -11.75, r: 2.6 },
      { x: 0, z: -12, r: 3.0 }, { x: 0, z: -18, r: 3.0 }, { x: 0, z: -24, r: 3.0 },
      { x: -12.6, z: -2.6, r: 3.0 }, { x: 11.4, z: -4.4, r: 2.0 },
    ],
    palette: { steel: '#33434a', paint: '#3f6a68', glow: '#8fe0c2' },
  });
}

// ---------------------------------------------------------------- rebuild-9

/** 倾覆船坞：系缆桩、码头面、舰桥细部、远景港区城市、浮体围栏。 */
function buildFloodedDock(b, scene) {
  const steel = M.steel('#8b9299');
  const dark = M.darkSteel('#3a4048');
  const teal = M.painted('#2c5058');
  const pale = M.painted('#7d908f');
  const concrete = M.concrete('#6e7276');
  const rubber = M.rubber('#191c1f');
  const copper = M.copper('#b87a4a');
  const lamp = M.glow('#ffc47a', 1.2);
  const glass = M.glass('#9fd8d0');

  /* ---- 码头：缘石、护舷、系缆桩 ---- */
  for (let i = 0; i < 18; i++) {
    const z = 11 - i * 2.8;
    b.box(concrete, -6.26, 0.46, z, 0.34, 0.2, 2.7);
    b.box(dark, -6.44, 0.5, z, 0.12, 0.26, 2.6);
    b.box(steel, -1.28, 0.44, z, 0.16, 0.14, 2.6);
    b.box(dark, -3.7, 0.38, z, 4.6, 0.03, 2.4);
    for (let k = 0; k < 4; k++) b.box(steel, -5.6 + k * 1.25, 0.41, z, 0.1, 0.03, 2.3);
    if (i % 2 === 0) {
      b.box(lamp, -5.9, 0.44, z - 1.0, 0.07, 0.03, 0.07);
      b.box(pale, -5.9, 0.5, z - 1.28, 0.3, 0.14, 0.02);
    }
    const bx = -1.37;
    if (i % 3 !== 0) {
      b.box(steel, bx, 0.41, z, 0.62, 0.08, 0.62);
      boltRing(b, dark, bx, 0.47, z, 4, 0.21, 0.03, 0.05);
      b.cyl(dark, bx, 0.68, z, 0.19, 0.44, { segments: 14 });
      b.cyl(steel, bx, 0.92, z, 0.26, 0.09, { segments: 14 });
      b.box(dark, bx, 0.83, z, 0.52, 0.12, 0.16);
    } else {
      b.box(steel, bx, 0.97, z, 0.56, 0.1, 0.18);
      b.cyl(steel, bx, 1.04, z, 0.24, 0.07, { segments: 14 });
      boltRing(b, dark, bx, 1.0, z, 4, 0.2, 0.028, 0.045);
    }
    if (i % 2 === 1) {
      b.box(rubber, -0.86, -0.05, z, 0.12, 1.1, 0.72);
      b.rod(steel, [-0.95, 0.42, z - 0.3], [-0.86, 0.28, z - 0.3], 0.02);
      b.rod(steel, [-0.95, 0.42, z + 0.3], [-0.86, 0.28, z + 0.3], 0.02);
    }
  }
  for (const lz of [4.6, -12.6, -29.0]) {
    ladder(b, steel, -0.78, lz, -0.5, 0.5, 0.4, Math.PI / 2, 0.28);
    b.box(dark, -0.82, 0.48, lz, 0.14, 0.06, 0.44);
  }
  b.pipe(rubber, [[-5.5, 0.46, 11.4], [-5.5, 0.46, -36.6]], 0.05, { segments: 30, radial: 7 });
  b.pipe(dark, [[-5.78, 0.42, 11.4], [-5.78, 0.42, -36.6]], 0.034, { segments: 30, radial: 6 });
  for (let i = 0; i < 10; i++) b.box(steel, -5.62, 0.4, 9.6 - i * 5.0, 0.5, 0.1, 0.12);

  /* ---- 舰体细部 ---- */
  for (const sign of [-1, 1]) {
    for (let k = 0; k < 9; k++) {
      const wx = 4.5 + sign * (1.2 + k * 1.1);
      b.box(dark, wx, 1.1, -21.62, 0.14, 2.1, 0.16);
      b.box(dark, wx, 1.1, -25.36, 0.14, 2.1, 0.16);
      b.rod(steel, [wx, 0.2, -21.6], [wx, 0.2, -25.4], 0.05);
    }
    b.box(steel, 4.5 + sign * 6.6, 0.12, -23.5, 12.0, 0.14, 3.76);
    railRun(b, pale, 4.5 + sign * 0.4, 1.42, -25.28, 4.5 + sign * 10.1, 1.42, -25.28, { height: 0.96, spacing: 1.25 });
    railRun(b, pale, 4.5 + sign * 0.4, 1.42, -21.72, 4.5 + sign * 10.1, 1.42, -21.72, { height: 0.96, spacing: 1.25 });
    const hx = 4.5 + sign * 4.9;
    for (let k = 0; k < 6; k++) {
      b.box(glass, hx - 2.4 + k * 0.96, 2.12, -21.68, 0.62, 0.44, 0.04);
      b.box(steel, hx - 2.4 + k * 0.96, 2.12, -21.64, 0.68, 0.5, 0.03);
    }
    for (let k = 0; k < 5; k++) b.box(glass, hx - 2.0 + k * 1.0, 2.12, -25.32, 0.62, 0.44, 0.04);
    b.box(dark, hx + 2.0, 1.95, -21.66, 0.9, 1.9, 0.06);
    b.box(pale, hx + 2.0, 1.4, -21.62, 0.84, 0.12, 0.02);
    for (let k = 0; k < 5; k++) b.box(dark, hx + 2.0, 1.0 + k * 0.14, -21.62, 0.72, 0.05, 0.04);
    b.box(steel, 4.5 + sign * 3.65, 2.81, -21.98, 4.9, 0.1, 2.0);
    railRun(b, pale, 4.5 + sign * 1.4, 2.88, -21.0, 4.5 + sign * 5.9, 2.88, -21.0, { height: 0.92, spacing: 1.2 });
    b.box(dark, 4.5 + sign * 2.95, 3.37, -22.27, 1.2, 0.74, 1.26);
    b.box(steel, 4.5 + sign * 2.95, 3.78, -22.27, 1.3, 0.12, 1.34);
    for (let k = 0; k < 3; k++) b.cyl(dark, 4.5 + sign * (2.6 + k * 0.36), 3.92, -22.27, 0.1, 0.3, { segments: 10 });
    b.rod(steel, [4.5 + sign * 2.4, 3.6, -22.27], [4.5 + sign * 2.4, 5.6, -22.27], 0.035);
    b.box(lamp, 4.5 + sign * 2.4, 5.66, -22.27, 0.09, 0.09, 0.09);
    ladder(b, steel, 4.5 + sign * 6.9, -21.6, 1.5, 3.2, 0.42, Math.PI / 2, 0.28);
  }

  /* ---- 远景龙门吊 ---- */
  const cranes = [[-17, -46, 17], [15, -63, 20], [-5, -84, 15], [24, -55, 13]];
  for (const [cx, cz, ch] of cranes) {
    for (const s of [-1, 1]) {
      const lx = cx + s * 3.4;
      b.box(dark, lx, ch * 0.5, cz, 0.6, ch, 0.6);
      b.box(steel, lx, 0.3, cz, 1.6, 0.6, 1.6);
      for (let k = 0; k < 5; k++) {
        b.rod(pale, [lx, 1.2 + k * (ch / 5), cz - 0.3], [lx, 1.2 + (k + 1) * (ch / 5), cz + 0.3], 0.09);
      }
    }
    b.box(pale, cx, ch + 0.5, cz, 8.4, 0.8, 0.8);
    b.box(dark, cx, ch + 1.05, cz, 3.2, 0.8, 1.5);
    b.box(steel, cx, ch + 1.5, cz, 3.4, 0.16, 1.7);
    b.rod(dark, [cx, ch + 0.1, cz], [cx, ch - 6.4, cz], 0.05);
    b.box(dark, cx, ch - 6.7, cz, 0.5, 0.7, 0.4);
    b.rod(dark, [cx, ch - 7.0, cz], [cx, ch - 8.4, cz], 0.03);
    b.box(lamp, cx, ch + 1.62, cz, 0.16, 0.12, 0.16);
  }

  /* ---- 前景：绞盘、工具柜、枕木、缆绳 ---- */
  b.box(dark, -4.6, 0.47, -1.0, 1.5, 0.2, 1.1);
  b.cyl(steel, -4.6, 0.78, -1.0, 0.36, 0.9, { rz: Math.PI / 2, segments: 18 });
  b.cyl(dark, -4.6, 0.78, -1.0, 0.16, 1.1, { rz: Math.PI / 2, segments: 12 });
  for (const s of [-1, 1]) b.box(steel, -4.6 + s * 0.6, 0.68, -1.0, 0.14, 0.6, 0.9);
  b.rod(dark, [-4.6, 0.78, -0.5], [-4.6, 1.2, -0.1], 0.028);
  b.box(dark, -5.6, 0.95, 1.4, 1.1, 1.16, 0.62);
  b.box(steel, -5.6, 1.56, 1.4, 1.18, 0.08, 0.7);
  b.box(pale, -5.6, 1.2, 1.73, 0.5, 0.16, 0.02);
  b.box(dark, -5.24, 1.0, 1.72, 0.07, 0.2, 0.06);
  for (let k = 0; k < 4; k++) b.box(M.painted('#6a4a38'), -6.0, 0.45 + k * 0.17, 3.2, 2.2, 0.16, 0.26);
  b.pipe(rubber, [[-3.2, 0.42, 2.6], [-2.6, 0.42, 1.6], [-2.9, 0.42, 0.4], [-3.8, 0.42, -0.2]], 0.045, { segments: 26, radial: 7 });
  b.box(concrete, -1.0, 0.5, 3.6, 0.7, 0.32, 0.7);

  /* ---- 水面浮体围栏 ---- */
  for (let k = 0; k < 11; k++) {
    const x = 0.4 + k * 1.9;
    b.cyl(rubber, x, -0.3, -3.6, 0.26, 1.5, { rz: Math.PI / 2, segments: 12 });
    b.cyl(steel, x, -0.3, -3.6, 0.12, 1.56, { rz: Math.PI / 2, segments: 10 });
  }
  b.rod(dark, [0.4, -0.3, -3.6], [20.3, -0.3, -3.6], 0.02);

  /* ---- 浮式工作平台与驳船 ---- */
  b.box(dark, 8.6, -0.36, -8.4, 4.4, 0.22, 3.2);
  for (let k = 0; k < 8; k++) b.box(rubber, 6.7 + k * 0.55, -0.24, -8.4, 0.4, 0.26, 3.0);
  b.box(steel, 8.6, -0.2, -8.4, 4.5, 0.1, 3.3);
  b.box(teal, 9.8, 0.2, -8.4, 1.2, 0.8, 1.0);
  b.box(pale, 9.8, 0.42, -7.88, 0.9, 0.3, 0.03);
  b.cyl(copper, 8.0, 0.4, -8.4, 0.09, 1.2, { segments: 10 });
  b.box(lamp, 8.0, 1.05, -8.4, 0.1, 0.1, 0.1);
  // 驳船（右侧水面中景）
  b.box(dark, 13.6, -0.28, -12.6, 9.0, 0.7, 3.6);
  b.box(rubber, 13.6, -0.62, -12.6, 9.2, 0.28, 3.8);
  b.box(steel, 13.6, 0.12, -12.6, 9.1, 0.12, 3.7);
  for (let k = 0; k < 3; k++) b.box(teal, 10.6 + k * 2.9, 1.42, -12.6, 2.5, 2.5, 2.5);
  for (let k = 0; k < 6; k++) b.box(dark, 10.6 + k * 0.45, 1.42, -11.35, 0.14, 2.4, 0.12);
  b.cyl(dark, 16.8, 1.9, -12.6, 0.09, 3.6, { segments: 10 });
  b.box(lamp, 16.8, 3.76, -12.6, 0.1, 0.1, 0.1);
  b.box(pale, 16.8, 3.0, -12.6, 0.3, 0.16, 0.02);

  /* ---- 远景港区城市：把水岸之外的中景铺满 ---- */
  fillCity(b, {
    x0: -52, x1: 52, z0: -118, z1: -44, y: -0.3, seed: 91, density: 0.52,
    roadStep: 22, blocks: true, blockHeight: [6, 17],
    cars: true, lamps: true, containers: false, rubbleCount: 0,
    keepOut: [
      { x: -2.45, z: -8.4, r: 6 }, { x: 4.5, z: -23.5, r: 16 },
      { x: 2, z: 2, r: 8 },
    ],
    palette: {
      road: '#2b3138', kerb: '#4c545c', mark: '#b6b2a0',
      wallA: '#4d545d', wallB: '#5a4e4c', wallC: '#3f4a4c',
      trim: '#2f363c', window: '#e3a463', lamp: '#e2c496',
      crate: '#575d52',
    },
  });
  fillClutter(b, {
    x0: -6.0, x1: -1.4, z0: -36.0, z1: 10.0, y: 0.38, seed: 92, density: 1.2,
    keepOut: [{ x: -2.45, z: -8.4, r: 2.2 }],
    palette: { steel: '#39424a', paint: '#4c5a58', glow: '#ffc47a' },
  });

  // 码头上的缓慢扫描雷达
  const scanner = new THREE.Group();
  const sb = new Builder();
  sb.box(M.darkSteel('#3a4048'), 0, 0, 0, 1.5, 0.22, 0.18);
  sb.box(M.painted('#a8724a'), 0.55, 0.14, 0, 0.3, 0.26, 0.22);
  sb.cyl(M.steel('#8b9299'), -0.62, 0.14, 0, 0.09, 0.2, { segments: 10 });
  sb.build(scanner, { name: 'V43 扫描雷达' });
  scanner.position.set(-6.05, 2.5, 3.0);
  scene.add(scanner);
  b.rod(steel, [-6.05, 0.4, 3.0], [-6.05, 2.5, 3.0], 0.07);
  b.box(dark, -6.05, 0.5, 3.0, 0.5, 0.2, 0.5);
  return context => { scanner.rotation.y = context.t * 0.9; };
}

// ---------------------------------------------------------------- star

/** 黑星外观测台：甲板铺板、观测平台、线缆沟、仪器环、地面城市街区。 */
function buildStarExit(b, scene) {
  const steel = M.steel('#8d949c');
  const dark = M.darkSteel('#3c3640');
  const plum = M.painted('#5b3247');
  const rose = M.painted('#8e5560');
  const concrete = M.concrete('#6f6a70');
  const rubber = M.rubber('#1b1e21');
  const copper = M.copper('#b87a4a');
  const lamp = M.glow('#ff8f6a', 1.1);
  const glass = M.glass('#9fd8d0');

  /* ---- 近景甲板铺板 ---- */
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 9; c++) {
      const x = (c - 4) * 4.1;
      const z = -1 - r * 4.05;
      b.box(steel, x, -3.18, z, 3.98, 0.07, 3.93);
      if ((r + c) % 3 === 0) {
        b.box(dark, x, -3.13, z, 3.4, 0.03, 3.34);
        b.box(rose, x, -3.11, z - 1.2, 2.2, 0.04, 0.5);
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        b.cyl(dark, x + sx * 1.78, -3.12, z + sz * 1.78, 0.05, 0.05, { segments: 6 });
      }
    }
  }

  /* ---- 右侧观测平台 ---- */
  const px = 13.4, pz = -7.4, deckY = -1.62;
  b.cyl(dark, px, deckY - 0.16, pz, 5.4, 0.32, { segments: 24 });
  b.cyl(steel, px, deckY + 0.02, pz, 5.3, 0.06, { segments: 24 });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    b.box(steel, px + Math.cos(a) * 3.2, deckY + 0.06, pz + Math.sin(a) * 3.2, 2.6, 0.03, 0.5, { ry: -a });
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.3;
    b.cyl(dark, px + Math.cos(a) * 4.5, -2.45, pz + Math.sin(a) * 4.5, 0.16, 1.6, { segments: 12 });
    b.box(steel, px + Math.cos(a) * 4.5, -3.15, pz + Math.sin(a) * 4.5, 0.5, 0.16, 0.5);
  }
  for (let k = 0; k < 16; k++) {
    const a0 = (k / 16) * TAU, a1 = ((k + 1) / 16) * TAU;
    const x0 = px + Math.cos(a0) * 5.25, z0 = pz + Math.sin(a0) * 5.25;
    const x1 = px + Math.cos(a1) * 5.25, z1 = pz + Math.sin(a1) * 5.25;
    b.rod(steel, [x0, deckY + 1.06, z0], [x1, deckY + 1.06, z1], 0.035);
    b.rod(steel, [x0, deckY + 0.55, z0], [x1, deckY + 0.55, z1], 0.026);
    if (k % 2 === 0) b.box(steel, x0, deckY + 0.53, z0, 0.06, 1.06, 0.06);
    b.box(rose, (x0 + x1) / 2, deckY + 0.12, (z0 + z1) / 2, 0.05, 0.24, 1.0, { ry: Math.atan2(x1 - x0, z1 - z0) });
  }
  for (let k = 0; k < 9; k++) {
    b.box(steel, px - 5.7, -3.1 + k * 0.175, pz + 2.6 - k * 0.24, 1.5, 0.08, 0.34);
  }
  for (const s of [-1, 1]) {
    b.rod(dark, [px - 5.7 + s * 0.75, -3.2, pz + 2.8], [px - 5.7 + s * 0.75, -1.55, pz + 0.9], 0.06);
    b.rod(steel, [px - 5.7 + s * 0.75, -2.0, pz + 2.6], [px - 5.7 + s * 0.75, -0.45, pz + 1.0], 0.032);
  }
  b.cyl(dark, px + 1.4, deckY + 0.55, pz - 0.8, 0.42, 1.1, { segments: 16 });
  b.cyl(steel, px + 1.4, deckY + 1.5, pz - 0.8, 0.3, 1.4, { rx: 0.9, radiusTop: 0.12, segments: 18 });
  b.cyl(glass, px + 1.4, deckY + 1.9, pz - 1.35, 0.22, 0.06, { rx: 0.9, segments: 18 });
  b.box(plum, px - 1.6, deckY + 0.55, pz - 1.2, 1.3, 1.1, 0.6);
  b.box(lamp, px - 1.6, deckY + 0.75, pz - 0.88, 0.6, 0.3, 0.03);
  b.box(dark, px - 1.6, deckY + 0.18, pz - 0.88, 1.2, 0.16, 0.04);
  b.pipe(rubber, [[px - 1.6, deckY + 0.1, pz - 1.2], [px - 1.6, -3.1, pz - 1.2], [px - 4.4, -3.1, pz - 1.2]], 0.04, { segments: 22, radial: 6 });

  /* ---- 左侧线缆沟与检修井 ---- */
  for (let k = 0; k < 9; k++) {
    const z = 2.4 - k * 3.2;
    const x = -8.6 - k * 0.55;
    for (const s of [-1, 1]) b.box(concrete, x + s * 0.95, -3.05, z, 0.28, 0.34, 3.2);
    b.box(dark, x, -3.19, z, 1.7, 0.1, 3.15);
    if (k % 3 !== 1) {
      b.box(steel, x, -3.12, z, 1.6, 0.08, 3.0);
      b.box(rose, x, -3.06, z, 0.4, 0.04, 2.6);
    }
    for (const s of [-1, 1]) b.cyl(copper, x + s * 0.4, -3.1, z, 0.04, 3.1, { rx: Math.PI / 2, segments: 8 });
  }
  b.box(dark, -12.4, -3.02, -14.0, 2.4, 0.4, 2.4);
  b.box(steel, -12.4, -2.8, -14.0, 2.2, 0.06, 2.2);
  b.box(rose, -13.7, -2.5, -13.0, 2.1, 0.06, 2.1, { rx: 1.1 });
  ladder(b, steel, -12.4, -15.3, -3.1, -1.4, 0.4, 0, 0.3);
  for (const s of [-1, 1]) b.rod(dark, [-12.4 + s * 1.0, -2.9, -12.8], [-12.4 + s * 1.0, -1.6, -12.8], 0.035);

  /* ---- 围绕黑星的仪器环 ---- */
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + 0.18;
    const x = 2.8 + Math.cos(a) * 18.5;
    const z = -38 + Math.sin(a) * 18.5;
    b.box(steel, x, -3.14, z, 0.9, 0.14, 0.9);
    b.cyl(dark, x, -2.72, z, 0.13, 0.74, { segments: 12 });
    b.box(plum, x, -2.3, z, 0.36, 0.26, 0.36);
    b.cyl(steel, x, -2.1, z, 0.19, 0.12, { rx: 0.6, radiusTop: 0.07, segments: 14 });
    b.cyl(lamp, x, -2.0, z + 0.1, 0.045, 0.03, { rx: 0.6, segments: 8 });
    b.pipe(rubber, [[x, -3.1, z], [x + 1.2, -3.08, z + 0.6], [2.8 + Math.cos(a) * 9, -3.06, -38 + Math.sin(a) * 9]], 0.028, { segments: 22, radial: 6 });
  }
  b.cyl(dark, 2.8, -3.12, -38, 1.7, 0.2, { segments: 20 });
  b.cyl(steel, 2.8, -2.98, -38, 1.4, 0.1, { segments: 20 });

  /* ---- 远景天线塔 ---- */
  for (let k = 0; k < 7; k++) {
    const x = (vnoise(k * 11 + 5) - 0.5) * 90;
    const z = -48 - vnoise(k * 13 + 7) * 46;
    const h = 8 + vnoise(k * 17 + 9) * 9;
    const base = -3.2;
    for (const s of [-1, 1]) {
      b.rod(steel, [x + s * 0.55, base, z], [x + s * 0.22, base + h, z], 0.05);
      b.rod(steel, [x + s * 0.22, base + h, z], [x - s * 0.22, base + h, z], 0.04);
    }
    for (let m = 0; m < 5; m++) {
      const y = base + (m / 5) * h;
      b.rod(steel, [x - 0.45, y, z], [x + 0.45, y + h / 5, z], 0.025);
    }
    b.box(dark, x, base + h + 0.2, z, 0.22, 0.4, 0.22);
    b.cyl(lamp, x, base + h + 0.44, z, 0.055, 0.08, { segments: 8 });
  }

  /* ---- 前景压舱块与警示桩 ---- */
  for (let k = 0; k < 6; k++) {
    b.box(concrete, -4.4 + (k % 3) * 0.9, -3.08 + Math.floor(k / 3) * 0.36, 6.6, 0.82, 0.34, 0.6);
    b.box(dark, -4.4 + (k % 3) * 0.9, -3.24 + Math.floor(k / 3) * 0.36, 6.6, 0.86, 0.05, 0.64);
  }
  for (const [sx, sz] of [[-2.2, 3.2], [2.6, 4.4], [-6.4, 0.6]]) {
    b.cyl(rose, sx, -2.7, sz, 0.1, 1.0, { segments: 12 });
    b.cyl(dark, sx, -3.16, sz, 0.22, 0.14, { segments: 12 });
    b.cyl(lamp, sx, -2.16, sz, 0.07, 0.12, { segments: 10 });
  }

  /* ---- 地面街区：把观测台周围铺成密实的废墟城区 ---- */
  fillCity(b, {
    x0: -36, x1: 36, z0: -74, z1: 12, y: -3.23, seed: 101, density: 0.52,
    roadStep: 13, blocks: true, blockHeight: [5, 15],
    cars: true, lamps: true, containers: true, rubbleCount: 1,
    keepOut: [
      { x: 5.3, z: 8.5, r: 9 },
      { x: 4.4, z: 0, r: 7 }, { x: 2.6, z: -10, r: 7 }, { x: 0.6, z: -22, r: 8 }, { x: -1.2, z: -32, r: 8 },
      { x: 2.8, z: -38, r: 11 },
      { x: 13.4, z: -7.4, r: 7.5 },
      { x: -12.4, z: -14, r: 4.5 }, { x: -8.6, z: 2.4, r: 4.0 },
      { x: 4, z: -5, r: 2.4 }, { x: -4, z: -9, r: 2.4 }, { x: 1, z: -24, r: 3.0 },
      { x: 6, z: -30, r: 3.0 }, { x: -7, z: -32, r: 3.0 }, { x: -6, z: -11, r: 2.6 },
    ],
    palette: {
      road: '#2c2430', kerb: '#4a3d4a', mark: '#c08a7c',
      wallA: '#4a3444', wallB: '#5c3a40', wallC: '#39303e',
      trim: '#2d2430', window: '#e08a63', lamp: '#e0ab8c',
      boxA: '#6b3a45', boxB: '#3d4a5c', boxC: '#5f5a45', crate: '#5a4a45',
    },
  });
  fillClutter(b, {
    x0: -30, x1: 30, z0: -64, z1: 10, y: -3.23, seed: 102, density: 0.42,
    keepOut: [
      { x: 5.3, z: 8.5, r: 8 }, { x: 2.6, z: -10, r: 6 }, { x: 0.6, z: -22, r: 7 },
      { x: 2.8, z: -38, r: 10 }, { x: 13.4, z: -7.4, r: 7 },
    ],
    palette: { steel: '#3a3038', paint: '#5e3c46', glow: '#ff8f6a' },
  });

  // 观测台顶部的旋转扫描头
  const scanner = new THREE.Group();
  const sb = new Builder();
  sb.box(M.darkSteel('#3c3640'), 0, 0, 0, 0.9, 0.16, 0.14);
  sb.box(M.painted('#8e5560'), 0.3, 0.1, 0, 0.26, 0.22, 0.18);
  sb.build(scanner, { name: 'V43 扫描头' });
  scanner.position.set(px + 1.4, deckY + 2.3, pz - 0.8);
  scene.add(scanner);
  b.cyl(steel, px + 1.4, deckY + 2.15, pz - 0.8, 0.06, 0.32, { segments: 10 });
  return context => { scanner.rotation.y = context.t * 1.1; };
}

// ---------------------------------------------------------------- rebuild-11

/** 坍落的钟廊：柱础与柱头、钟体机架、地面走线、脚手架与坍塌碎石。 */
function buildBellTower(b) {
  const steel = M.steel('#8b8f99');
  const dark = M.darkSteel('#333a4a');
  const slate = M.painted('#4a5065');
  const violet = M.painted('#6b6d84');
  const concrete = M.concrete('#5f6270');
  const rubber = M.rubber('#1b1e21');
  const copper = M.copper('#b87a4a');
  const lamp = M.glow('#b79bf0', 1.1);
  const glass = M.glass('#9fd8d0');

  /* ---- 24 根柱 ---- */
  for (let i = 0; i < 12; i++) {
    const z = -2 - i * 4.1;
    for (const side of [-1, 1]) {
      const x = side * (6.4 + i * 0.08);
      const near = i < 8;
      b.box(concrete, x, 0.06, z, 1.62, 0.2, 0.98);
      boltRing(b, dark, x, 0.18, z, 4, 0.42, 0.032, 0.05);
      b.box(dark, x, 12.92, z, 1.56, 0.34, 0.9);
      b.box(slate, x, 12.6, z, 1.34, 0.3, 0.74);
      for (const y of [4.3, 8.5]) {
        b.box(steel, x, y, z, 1.34, 0.14, 0.7);
        boltRow(b, dark, x, y + 0.09, z + 0.36, 2, 0.6, 'x', 0.028, 0.045);
      }
      // 柱身竖向凹槽（壁柱肋）
      for (const s of [-1, 1]) {
        b.box(dark, x + s * 0.44, 6.4, z + 0.31, 0.13, 11.4, 0.05);
      }
      const ix = x - side * 0.63;
      b.box(dark, ix, 2.3, z, 0.06, 0.62, 0.46);
      b.cyl(steel, ix - side * 0.04, 2.3, z + 0.12, 0.028, 0.16, { rz: Math.PI / 2, segments: 8 });
      b.pipe(rubber, [[ix, 0.35, z - 0.28], [ix, 6.4, z - 0.28], [ix, 12.4, z - 0.28]], 0.032, { segments: 26, radial: 6 });
      for (const cy of [2.0, 6.0, 10.0]) b.box(steel, ix, cy, z - 0.28, 0.11, 0.06, 0.11);
      b.box(violet, ix - side * 0.05, 6.9, z, 0.07, 0.26, 0.2);
      b.cyl(lamp, ix - side * 0.08, 6.9, z, 0.05, 0.04, { rz: Math.PI / 2, segments: 8 });
      // 柱间壁龛与石瓮
      if (near) {
        const nx = x + side * 1.5;
        b.box(dark, nx, 2.2, z, 0.9, 1.5, 0.3);
        b.box(violet, nx, 2.2, z - 0.16, 0.72, 1.3, 0.06);
        b.cyl(concrete, nx, 0.9, z + 0.5, 0.22, 0.5, { segments: 14 });
        b.cyl(concrete, nx, 1.18, z + 0.5, 0.3, 0.1, { segments: 14 });
      }
    }
  }

  /* ---- 屋架拉杆与檐口 ---- */
  for (let i = 0; i < 9; i++) {
    const z = -2 - i * 4.1;
    b.rod(steel, [-6.5, 11.5, z], [6.5, 11.5, z], 0.042);
    b.cyl(dark, 0, 11.5, z, 0.09, 0.5, { rz: Math.PI / 2, segments: 12 });
    b.rod(dark, [-0.6, 11.5, z], [-0.28, 11.5, z], 0.03);
    b.rod(dark, [0.6, 11.5, z], [0.28, 11.5, z], 0.03);
    if (i % 3 === 1) {
      b.rod(steel, [-6.2, 8.6, z], [6.2, 8.6, z], 0.032);
      b.rod(steel, [-6.2, 8.6, z], [-6.2, 11.5, z], 0.028);
      b.rod(steel, [6.2, 8.6, z], [6.2, 11.5, z], 0.028);
    }
  }
  for (let i = 0; i < 12; i++) {
    const z = -2 - i * 4.1;
    b.box(slate, 0, 12.12, z, 13.2, 0.2, 0.78);
    b.box(dark, 0, 12.3, z - 0.3, 13.0, 0.16, 0.2);
    b.box(steel, 0, 12.24, z + 0.44, 12.6, 0.08, 0.16);
  }

  /* ---- 钟体与绞盘机架 ---- */
  const bz = -16.4;
  b.box(dark, 0, 11.42, bz, 9.2, 0.34, 0.56);
  b.box(steel, 0, 11.22, bz, 9.0, 0.1, 0.7);
  for (const s of [-1, 1]) {
    b.box(violet, 0.99 + s * 2.42, 11.62, bz, 0.52, 0.62, 0.74);
    b.cyl(steel, 0.99 + s * 2.42, 11.55, bz, 0.15, 0.9, { rx: Math.PI / 2, segments: 14 });
    b.cyl(dark, 0.99 + s * 2.42, 11.55, bz, 0.08, 1.0, { rx: Math.PI / 2, segments: 10 });
    boltRing(b, steel, 0.99 + s * 2.42, 11.92, bz, 4, 0.19, 0.03, 0.05);
  }
  b.cyl(dark, 4.6, 10.6, bz, 0.42, 1.1, { rz: Math.PI / 2, segments: 18 });
  b.cyl(steel, 4.6, 10.6, bz, 0.5, 0.08, { rz: Math.PI / 2, segments: 18 });
  b.box(violet, 4.6, 9.5, bz, 1.4, 1.5, 0.7);
  b.cyl(steel, 5.5, 10.6, bz, 0.44, 0.08, { rz: Math.PI / 2, segments: 20 });
  b.rod(dark, [5.5, 10.6, bz], [5.5, 9.4, bz], 0.05);
  b.box(dark, 5.5, 9.2, bz, 0.3, 0.3, 0.24);
  b.pipe(copper, [[4.6, 11.0, bz], [2.2, 11.32, bz], [0.99, 11.5, bz]], 0.026, { segments: 20, radial: 6 });
  b.pipe(copper, [[0.99, 11.2, bz], [0.99, 9.2, bz]], 0.024, { segments: 8, radial: 6 });
  b.pipe(rubber, [[0.99, 11.2, bz + 0.1], [0.99, 9.2, bz + 0.1]], 0.02, { segments: 8, radial: 5 });
  // 机架平台与爬梯
  b.box(steel, 4.6, 8.72, bz, 3.4, 0.1, 1.8);
  railRun(b, violet, 3.0, 8.77, bz - 0.85, 6.2, 8.77, bz - 0.85, { height: 0.92, spacing: 1.0 });
  railRun(b, violet, 3.0, 8.77, bz + 0.85, 6.2, 8.77, bz + 0.85, { height: 0.92, spacing: 1.0 });
  ladder(b, steel, 6.0, bz, 0, 8.7, 0.42, Math.PI / 2, 0.32);

  /* ---- 地面：分格板、线缆、路缘 ---- */
  for (let i = 0; i < 12; i++) {
    const z = -2 - i * 4.1;
    b.box(dark, 0, -0.03, z - 1.9, 15.4, 0.03, 0.1);
    b.box(slate, 0, -0.04, z, 1.1, 0.03, 3.9);
  }
  b.pipe(rubber, [[-5.0, 0.02, 1.4], [-5.0, 0.02, -47.4]], 0.042, { segments: 34, radial: 7 });
  b.pipe(dark, [[-5.24, 0.02, 1.4], [-5.24, 0.02, -47.4]], 0.03, { segments: 34, radial: 6 });
  for (let i = 0; i < 10; i++) b.box(steel, -5.12, 0.0, 0.4 - i * 4.6, 0.42, 0.08, 0.12);
  for (const s of [-1, 1]) {
    b.box(concrete, s * 7.4, 0.08, -24.6, 0.3, 0.2, 46.4);
    b.box(steel, s * 7.16, 0.16, -24.6, 0.1, 0.12, 46.0);
  }

  /* ---- 脚手架（左侧近景） ---- */
  const sx = -5.3;
  for (let k = 0; k < 4; k++) {
    const z = 1.4 - k * 2.6;
    for (const s of [-1, 1]) {
      b.rod(steel, [sx + s * 0.9, -0.05, z], [sx + s * 0.9, 6.4, z], 0.045);
      b.box(dark, sx + s * 0.9, 0.02, z, 0.28, 0.1, 0.28);
    }
    for (const y of [2.0, 4.1, 6.2]) {
      b.rod(steel, [sx - 0.9, y, z], [sx + 0.9, y, z], 0.038);
      b.rod(steel, [sx - 0.9, y, z], [sx + 0.9, y, z - 2.6], 0.03);
      b.box(steel, sx - 0.9, y + 0.05, z, 0.2, 0.1, 0.2);
    }
    b.box(M.painted('#6a4a38'), sx, 2.06, z, 1.9, 0.07, 0.3);
    b.box(M.painted('#6a4a38'), sx, 4.16, z, 1.9, 0.07, 0.3);
    b.box(M.painted('#6a4a38'), sx, 6.26, z, 1.9, 0.07, 0.3);
  }
  b.rod(steel, [sx - 0.9, 0.1, 1.4], [sx + 0.9, 6.3, 1.4], 0.03);
  b.rod(steel, [sx + 0.9, 0.1, -6.4], [sx - 0.9, 6.3, -6.4], 0.03);
  ladder(b, steel, sx + 1.3, 1.4, -0.05, 6.3, 0.42, Math.PI / 2, 0.32);
  // 第二组脚手架（右侧中景）
  const sx2 = 5.6;
  for (let k = 0; k < 3; k++) {
    const z = -6.0 - k * 2.8;
    for (const s of [-1, 1]) {
      b.rod(steel, [sx2 + s * 0.8, -0.05, z], [sx2 + s * 0.8, 4.6, z], 0.04);
    }
    for (const y of [1.9, 3.9]) {
      b.rod(steel, [sx2 - 0.8, y, z], [sx2 + 0.8, y, z], 0.034);
      b.rod(steel, [sx2 - 0.8, y, z], [sx2 + 0.8, y, z - 2.8], 0.028);
    }
    b.box(M.painted('#6a4a38'), sx2, 1.96, z, 1.7, 0.07, 0.3);
  }

  /* ---- 坍塌碎石与倒伏的拱券 ---- */
  for (let k = 0; k < 22; k++) {
    const x = 4.2 + vnoise(k * 3 + 2) * 2.4;
    const z = 0.6 - vnoise(k * 5 + 4) * 6.4;
    const s = 0.3 + vnoise(k * 7 + 6) * 0.8;
    b.box(concrete, x, s * 0.4, z, s, s * 0.8, s * 0.9, { ry: vnoise(k * 11) * 1.4, rz: (vnoise(k * 13) - 0.5) * 0.6 });
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 0.9;
    const cx = 2.6 + Math.cos(a) * 2.4, cy = 0.3 + Math.sin(a) * 2.2, cz = -2.4 - k * 0.42;
    b.box(concrete, cx, cy, cz, 0.9, 0.5, 0.6, { ry: -a * 0.5, rz: -a + Math.PI / 2 });
  }
  for (let k = 0; k < 5; k++) {
    b.rod(dark, [3.4 + vnoise(k) * 1.4, 0.2, -1.2 - k * 0.9], [4.2 + vnoise(k * 3) * 1.6, 1.6 + vnoise(k * 5) * 1.2, -1.6 - k * 0.9], 0.035);
  }
  b.box(dark, 2.6, 0.42, -2.2, 1.3, 0.84, 0.8);
  b.box(violet, 2.6, 0.86, -2.2, 1.4, 0.08, 0.9);
  b.box(lamp, 2.6, 0.62, -1.78, 0.34, 0.16, 0.03);

  /* ---- 地面杂物 ---- */
  fillClutter(b, {
    x0: -7.0, x1: 7.0, z0: -46.0, z1: 2.0, y: 0, seed: 111, density: 1.35,
    keepOut: [
      { x: -3.6, z: -11.4, r: 2.4 },
      { x: 0, z: -16.4, r: 3.4 },
      { x: -5.3, z: 0.5, r: 2.6 }, { x: 4.4, z: -1.4, r: 2.6 },
    ],
    palette: { steel: '#3b4353', paint: '#4d5067', glow: '#b79bf0' },
  });
}

// ---------------------------------------------------------------- rebuild-12

/** 沙下年代地基：发掘场平台、探方、支护木框、界桩、砂障与测绘设备。 */
function buildSandArchive(b) {
  const steel = M.steel('#8d949c');
  const dark = M.darkSteel('#4a4239');
  const sand = M.painted('#a08a63');
  const ochre = M.painted('#b08b52');
  const pad = M.concrete('#8a7d63');
  const rubber = M.rubber('#1b1e21');
  const copper = M.copper('#b87a4a');
  const lamp = M.glow('#ffd08a', 1.2);
  const glass = M.glass('#9fd8d0');
  const sandHeight = (x, z) => -0.37 + Math.sin(x * 0.091 + z * 0.16) * 0.31 + Math.cos(x * 0.157 - z * 0.13) * 0.38;

  /* ---- 探方平台：把沙地整平成发掘作业面（低矮的工地台地，四周留沙坡） ---- */
  const padTop = 0.05;
  const padX0 = -18, padX1 = 22, padZ0 = -54, padZ1 = -27;
  b.box(pad, (padX0 + padX1) / 2, padTop - 1.7, (padZ0 + padZ1) / 2, padX1 - padX0, 3.4, padZ1 - padZ0);
  // 边缘压顶与压条
  for (let k = 0; k < 10; k++) {
    const x = padX0 + 1.2 + k * 4;
    b.box(pad, x, padTop + 0.14, padZ1 + 0.3, 3.6, 0.28, 0.55);
    b.box(dark, x, padTop + 0.28, padZ1 + 0.3, 3.4, 0.05, 0.38);
  }
  for (let k = 0; k < 7; k++) {
    const z = padZ1 - 1.4 - k * 4;
    b.box(pad, padX0 - 0.3, padTop + 0.14, z, 0.55, 0.28, 3.6);
    b.box(pad, padX1 + 0.3, padTop + 0.14, z, 0.55, 0.28, 3.6);
  }
  // 三级沙坡把台地边缘埋进沙里
  for (let k = 0; k < 3; k++) {
    b.box(pad, padX0 - 0.9 - k * 1.0, padTop - 0.32 - k * 0.4, (padZ0 + padZ1) / 2, 1.1, 0.4, padZ1 - padZ0 + 2 * k);
    b.box(pad, padX1 + 0.9 + k * 1.0, padTop - 0.32 - k * 0.4, (padZ0 + padZ1) / 2, 1.1, 0.4, padZ1 - padZ0 + 2 * k);
    b.box(pad, (padX0 + padX1) / 2, padTop - 0.32 - k * 0.4, padZ0 - 0.9 - k * 1.0, padX1 - padX0 + 2 * k, 0.4, 1.1);
  }
  // 上台地的土坡踏步
  for (let k = 0; k < 6; k++) {
    b.box(pad, 6, padTop - 0.28 - k * 0.38, padZ1 + 0.4 + k * 0.85, 4.6, 0.38, 1.0);
  }

  /* ---- 石碑基座与发掘坑支护 ---- */
  const steleOrigin = new THREE.Vector3(2.9, 2.57, -17.6);
  const steleRot = [-0.20, 0.28, -0.17];
  const sandAtStele = sandHeight(2.9, -17.6);
  for (let k = 0; k < 2; k++) {
    const p = place(steleOrigin, steleRot, 0, -2.78 + k * 0.42, 0.16);
    b.box(pad, p.x, p.y, p.z, 7.4 - k * 0.5, 0.44, 1.5 - k * 0.3, { rx: steleRot[0], ry: steleRot[1], rz: steleRot[2] });
  }
  for (const s of [-1, 1]) {
    const p = place(steleOrigin, steleRot, s * 3.44, 0, 0);
    b.box(dark, p.x, p.y, p.z, 0.16, 5.34, 0.6, { rx: steleRot[0], ry: steleRot[1], rz: steleRot[2] });
    const q = place(steleOrigin, steleRot, 0, s * 2.66, 0);
    b.box(dark, q.x, q.y, q.z, 6.9, 0.16, 0.6, { rx: steleRot[0], ry: steleRot[1], rz: steleRot[2] });
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const p = place(steleOrigin, steleRot, sx * 3.3, sy * 2.5, 0.3);
    b.box(ochre, p.x, p.y, p.z, 0.34, 0.34, 0.12, { rx: steleRot[0], ry: steleRot[1], rz: steleRot[2] });
    for (const d of [-0.11, 0.11]) {
      const q = place(steleOrigin, steleRot, sx * 3.3 + d, sy * 2.5, 0.37);
      b.cyl(steel, q.x, q.y, q.z, 0.028, 0.04, { rx: steleRot[0] + Math.PI / 2, ry: steleRot[1], rz: steleRot[2], segments: 8 });
    }
  }
  const pitW = 11, pitD = 9;
  for (let k = 0; k < 9; k++) {
    const t = (k / 8 - 0.5) * pitW;
    for (const s of [-1, 1]) {
      const p = place(steleOrigin, [0, 0, 0], t, sandAtStele + 0.52, s * pitD * 0.5);
      b.box(dark, p.x, p.y, p.z, 1.02, 1.0, 0.14);
      b.box(steel, p.x, p.y + 0.54, p.z, 1.04, 0.1, 0.2);
    }
  }
  for (let k = 0; k < 7; k++) {
    const t = (k / 6 - 0.5) * pitD;
    for (const s of [-1, 1]) {
      const p = place(steleOrigin, [0, 0, 0], s * pitW * 0.5, sandAtStele + 0.52, t);
      b.box(dark, p.x, p.y, p.z, 0.14, 1.0, 1.02);
      b.box(steel, p.x, p.y + 0.54, p.z, 0.2, 0.1, 1.04);
    }
  }
  for (const s of [-1, 1]) {
    b.box(steel, 2.9, sandAtStele + 1.02, -17.6 + s * pitD * 0.5, pitW + 0.4, 0.16, 0.24);
    b.box(steel, 2.9 + s * pitW * 0.5, sandAtStele + 1.02, -17.6, 0.24, 0.16, pitD + 0.4);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(dark, 2.9 + sx * pitW * 0.5, sandAtStele + 0.5, -17.6 + sz * pitD * 0.5, 0.26, 1.1, 0.26);
  }
  for (const off of [-2.6, 0, 2.6]) {
    b.cyl(steel, 2.9, sandAtStele + 0.72, -17.6 + off, 0.11, 5.4, { rz: Math.PI / 2, segments: 14 });
    b.box(dark, 2.9 - 2.6, sandAtStele + 0.72, -17.6 + off, 0.2, 0.36, 0.36);
    b.box(dark, 2.9 + 2.6, sandAtStele + 0.72, -17.6 + off, 0.2, 0.36, 0.36);
  }

  /* ---- 前景发掘方 ---- */
  const pits = [[-1.4, -2.4], [3.9, -4.6], [-3.6, -7.6], [1.2, -9.2], [5.6, -10.4]];
  for (const [px, pz] of pits) {
    const gy = sandHeight(px, pz);
    for (const s of [-1, 1]) {
      b.box(M.painted('#6a4a38'), px + s * 1.5, gy + 0.18, pz, 0.14, 0.36, 3.2);
      b.box(M.painted('#6a4a38'), px, gy + 0.18, pz + s * 1.5, 3.2, 0.36, 0.14);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.box(ochre, px + sx * 1.5, gy + 0.2, pz + sz * 1.5, 0.2, 0.5, 0.2);
    }
    b.box(dark, px, gy + 0.1, pz, 2.9, 0.18, 2.9);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      b.box(sand, px + Math.cos(a) * 1.9, gy + 0.22, pz + Math.sin(a) * 1.9, 0.9, 0.42, 0.9, { ry: a });
    }
    b.box(M.painted('#6a4a38'), px, gy + 0.36, pz, 0.7, 0.08, 3.0);
  }

  /* ---- 界桩与拉线 ---- */
  const pegs = [];
  for (let k = 0; k < 5; k++) {
    const px = -7.2 + k * 3.1;
    const pz = -1.4;
    const gy = sandHeight(px, pz);
    b.box(ochre, px, gy + 0.3, pz, 0.09, 0.62, 0.09);
    b.box(lamp, px, gy + 0.62, pz, 0.07, 0.07, 0.07);
    pegs.push([px, gy + 0.52, pz]);
  }
  for (let k = 0; k < pegs.length - 1; k++) b.rod(dark, pegs[k], pegs[k + 1], 0.014);

  /* ---- 砂障 ---- */
  for (let k = 0; k < 13; k++) {
    const z = 2.0 - k * 3.3;
    const gy = sandHeight(17.5, z);
    b.box(M.painted('#6a4a38'), 17.5, gy + 0.66, z, 0.09, 1.34, 0.09);
    b.box(dark, 17.5, gy + 0.02, z, 0.28, 0.1, 0.28);
    if (k < 12) {
      const gz = 2.0 - (k + 1) * 3.3;
      const gy2 = sandHeight(17.5, gz);
      for (const h of [0.4, 0.78, 1.16]) b.rod(dark, [17.5, gy + h, z], [17.5, gy2 + h, gz], 0.014);
    }
  }
  for (let k = 0; k < 10; k++) {
    const z = 0.5 - k * 3.4;
    const gy = sandHeight(-19.5, z);
    b.box(M.painted('#6a4a38'), -19.5, gy + 0.62, z, 0.09, 1.26, 0.09);
    if (k < 9) {
      const gz = 0.5 - (k + 1) * 3.4;
      const gy2 = sandHeight(-19.5, gz);
      for (const h of [0.36, 0.72, 1.08]) b.rod(dark, [-19.5, gy + h, z], [-19.5, gy2 + h, gz], 0.014);
    }
  }

  /* ---- 测绘设备 ---- */
  const tx = -6.4, tz = -8.6;
  const ty = sandHeight(tx, tz);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    b.rod(steel, [tx + Math.cos(a) * 0.5, ty, tz + Math.sin(a) * 0.5], [tx, ty + 1.32, tz], 0.032);
  }
  b.cyl(dark, tx, ty + 1.42, tz, 0.13, 0.2, { segments: 12 });
  b.box(dark, tx, ty + 1.66, tz, 0.26, 0.3, 0.42);
  b.cyl(glass, tx, ty + 1.66, tz - 0.24, 0.09, 0.1, { rx: Math.PI / 2, segments: 14 });
  b.box(ochre, tx, ty + 1.2, tz, 0.4, 0.3, 0.02);
  const wx = 6.4, wz = -6.2, wy = sandHeight(wx, wz);
  b.box(dark, wx, wy + 0.32, wz, 1.9, 0.64, 1.0);
  b.box(steel, wx, wy + 0.68, wz, 1.7, 0.1, 0.86);
  for (let k = 0; k < 5; k++) b.box(steel, wx - 0.6 + k * 0.3, wy + 0.36, wz - 0.51, 0.16, 0.4, 0.03);
  b.cyl(rubber, wx + 0.1, wy + 0.36, wz + 0.55, 0.24, 0.3, { rz: Math.PI / 2, segments: 14 });
  b.pipe(rubber, [[wx + 0.1, wy + 0.4, wz + 0.9], [wx - 0.4, wy + 0.2, wz + 1.6], [wx - 1.6, wy + 0.14, wz + 2.4]], 0.05, { segments: 22, radial: 7 });
  b.box(steel, wx, wy + 0.05, wz, 2.1, 0.1, 1.2);
  for (let k = 0; k < 8; k++) {
    b.box(sand, 4.4 + (k % 4) * 0.5, wy + 0.12 + Math.floor(k / 4) * 0.24, -2.2, 0.48, 0.22, 0.34, { ry: (vnoise(k) - 0.5) * 0.5 });
  }
  for (const [ox, oz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) {
    const px = 2.9 + ox, pz = -17.6 + oz;
    const gy = sandHeight(px, pz);
    b.rod(steel, [px, gy, pz], [px, gy + 2.4, pz], 0.05);
  }
  b.box(sand, 2.9, sandAtStele + 2.5, -17.6, 4.2, 0.07, 3.2);
  for (const [ox, oz] of [[-1.6, -1.2], [1.6, -1.2]]) {
    const px = 2.9 + ox, pz = -17.6 + oz;
    b.rod(dark, [px, sandAtStele + 2.5, pz], [px + ox * 0.4, sandAtStele + 1.2, pz], 0.018);
  }

  /* ---- 断裂石板上的浮雕与露筋 ---- */
  for (let i = 0; i < 16; i++) {
    const z = -9 - i * 2.55;
    const x = (i % 2 ? -1 : 1) * (8.4 + vnoise(i) * 22);
    const h = (vnoise(i * 5) * 0.75 + 0.25) * 9;
    const y = sandHeight(x, z);
    const ry = i * 0.36, rz = (vnoise(i * 37) - 0.5) * 0.65;
    for (let k = 0; k < 3; k++) {
      b.box(ochre, x + (vnoise(i * 9 + k) - 0.5) * 1.6, y + h * (0.72 - k * 0.09), z + 0.9,
        1.0 + vnoise(i * 9 + k) * 0.9, 0.06, 0.05, { ry, rz });
    }
    b.rod(copper, [x + 0.4, y + h * 0.62, z + 0.85], [x + 0.8, y + h * 0.62 + 1.3, z + 1.5], 0.035);
    b.box(pad, x + 1.5, y + 0.2, z + 1.2, 0.9, 0.5, 0.7, { ry: ry * 0.6 });
  }

  /* ---- 远景探方标记 ---- */
  for (let k = 0; k < 10; k++) {
    const x = (vnoise(k * 21 + 3) - 0.5) * 58;
    const z = -26 - vnoise(k * 23 + 5) * 40;
    const gy = sandHeight(x, z);
    b.box(ochre, x, gy + 0.44, z, 0.08, 0.9, 0.08);
    b.box(lamp, x, gy + 0.92, z, 0.08, 0.08, 0.08);
    b.box(pad, x, gy + 0.08, z, 0.4, 0.16, 0.4);
  }

  /* ---- 工地营区：板房、料仓、塔吊、停靠的工程车 ---- */
  const oy = sandHeight(-9.5, -15.5);
  b.box(M.painted('#6d6a5c'), -9.5, oy + 1.3, -15.5, 6.2, 2.6, 2.6);
  b.box(dark, -9.5, oy + 2.68, -15.5, 6.4, 0.16, 2.8);
  for (let k = 0; k < 4; k++) b.box(steel, -11.6 + k * 1.4, oy + 1.5, -14.18, 0.08, 1.5, 0.05);
  b.box(glass, -7.4, oy + 1.5, -14.16, 1.6, 0.9, 0.05);
  b.box(ochre, -11.2, oy + 1.1, -14.16, 0.9, 1.9, 0.06);
  b.cyl(steel, -10.7, oy + 1.1, -14.12, 0.03, 0.18, { rz: Math.PI / 2, segments: 8 });
  b.box(dark, -9.5, oy + 2.95, -15.9, 1.3, 0.5, 1.1);
  b.box(lamp, -9.5, oy + 3.22, -15.9, 0.5, 0.06, 0.5);
  for (const s of [-1, 1]) b.box(dark, -9.5 + s * 2.6, oy + 0.16, -15.5, 0.5, 0.32, 2.4);
  // 料仓与筒仓
  const sy2 = sandHeight(9.5, -17.5);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.6;
    b.rod(steel, [9.5 + Math.cos(a) * 1.5, sy2, -17.5 + Math.sin(a) * 1.5], [9.5 + Math.cos(a) * 1.0, sy2 + 3.2, -17.5 + Math.sin(a) * 1.0], 0.09);
  }
  b.cyl(steel, 9.5, sy2 + 4.1, -17.5, 1.5, 2.6, { segments: 18 });
  b.cyl(dark, 9.5, sy2 + 5.5, -17.5, 1.6, 0.2, { segments: 18 });
  b.cyl(steel, 9.5, sy2 + 5.72, -17.5, 1.2, 0.24, { radiusTop: 0.2, segments: 18 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.6;
    b.rod(dark, [9.5 + Math.cos(a) * 1.5, sy2 + 0.1, -17.5 + Math.sin(a) * 1.5], [9.5 + Math.cos(a) * 1.52, sy2 + 3.2, -17.5 + Math.sin(a) * 1.52], 0.05);
  }
  b.pipe(rubber, [[9.5, sy2 + 3.0, -17.5], [9.5, sy2 + 0.2, -16.2], [7.4, sy2 + 0.16, -15.0]], 0.06, { segments: 16, radial: 6 });
  // 塔吊
  const cy2 = sandHeight(-13.5, -22.5);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.78;
    b.rod(steel, [-13.5 + Math.cos(a) * 0.8, cy2, -22.5 + Math.sin(a) * 0.8], [-13.5 + Math.cos(a) * 0.34, cy2 + 7.4, -22.5 + Math.sin(a) * 0.34], 0.08);
  }
  for (let k = 0; k < 6; k++) {
    const y = cy2 + 0.8 + k * 1.1;
    b.rod(steel, [-13.5 - 0.6, y, -22.5 - 0.6], [-13.5 + 0.6, y + 0.9, -22.5 + 0.6], 0.035);
    b.rod(steel, [-13.5 - 0.6, y, -22.5 + 0.6], [-13.5 + 0.6, y + 0.9, -22.5 - 0.6], 0.035);
  }
  b.box(steel, -13.5, cy2 + 7.6, -22.5, 1.5, 0.5, 1.5);
  b.box(dark, -13.5, cy2 + 7.9, -19.4, 0.34, 0.3, 6.4);
  b.box(steel, -13.5, cy2 + 8.06, -19.4, 0.4, 0.08, 6.4);
  b.rod(dark, [-13.5, cy2 + 7.4, -17.2], [-13.5, cy2 + 3.2, -17.2], 0.03);
  b.box(dark, -13.5, cy2 + 2.9, -17.2, 0.3, 0.5, 0.3);
  b.box(lamp, -13.5, cy2 + 8.12, -16.3, 0.1, 0.1, 0.1);
  // 停靠的工程车
  const vy = sandHeight(7.6, -3.6);
  b.box(ochre, 7.6, vy + 0.9, -3.6, 2.4, 1.5, 5.2);
  b.box(dark, 7.6, vy + 1.8, -4.4, 2.2, 1.0, 1.9);
  b.box(glass, 7.6, vy + 1.9, -3.42, 1.9, 0.7, 0.06);
  b.box(dark, 7.6, vy + 0.5, -0.9, 2.5, 0.4, 0.3);
  for (const [dx, dz] of [[-1.15, 1.7], [1.15, 1.7], [-1.15, -1.7], [1.15, -1.7]]) {
    b.cyl(rubber, 7.6 + dx, vy + 0.45, -3.6 + dz, 0.45, 0.34, { rz: Math.PI / 2, segments: 12 });
  }
  b.box(steel, 7.6, vy + 1.1, -1.9, 2.2, 0.1, 1.6);

  /* ---- 发掘场作业区：中景铺成低矮的工地营区（不是市中心） ---- */
  fillCity(b, {
    x0: -17, x1: 21, z0: -53, z1: -28, y: padTop, seed: 121, density: 0.5,
    roadStep: 11, blocks: true, blockHeight: [3, 6.5],
    cars: true, lamps: true, containers: true, rubbleCount: 1,
    keepOut: [
      { x: 2.9, z: -17.6, r: 8 },
      { x: -4.5, z: -11, r: 3.0 },
      { x: 17.5, z: 0, r: 4 }, { x: -19.5, z: 0, r: 4 },
    ],
    palette: {
      road: '#4a4034', kerb: '#6b5c46', mark: '#c6b58c',
      wallA: '#7a6a50', wallB: '#8a7455', wallC: '#5f5645',
      trim: '#4a4238', window: '#e0a45e', lamp: '#d9bb84',
      boxA: '#7b5a3a', boxB: '#4a5f66', boxC: '#6b6f52', crate: '#7d6a4e',
    },
  });
  fillClutter(b, {
    x0: -12, x1: 12, z0: -20, z1: 4, y: 0, seed: 122, density: 0.6,
    keepOut: [
      { x: -4.5, z: -11, r: 2.4 }, { x: 2.9, z: -17.6, r: 5.5 },
      { x: -6.4, z: -8.6, r: 1.8 }, { x: 6.4, z: -6.2, r: 1.8 },
    ],
    palette: { steel: '#4a4239', paint: '#7a6547', glow: '#ffd08a' },
  });
}

// ---------------------------------------------------------------- rebuild-13

/** 垂直终端井：外环立柱法兰、径向拉杆、中轴分段环、环廊栏杆、井口平台。 */
function buildStackedTerminal(b, scene) {
  const steel = M.steel('#8d949c');
  const dark = M.darkSteel('#39474a');
  const teal = M.painted('#2d5257');
  const pale = M.painted('#7c948f');
  const concrete = M.concrete('#6a716f');
  const rubber = M.rubber('#1b1e21');
  const copper = M.copper('#b87a4a');
  const lamp = M.glow('#8fe0c2', 1.1);
  const glass = M.glass('#9fd8d0');
  const centerZ = -14.5;

  /* ---- 22 根外环立柱 ---- */
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    const x = Math.cos(a) * 10.4;
    const z = centerZ + Math.sin(a) * 10.4;
    b.box(steel, x, -6.3, z, 0.62, 0.2, 0.72, { ry: -a });
    boltRing(b, dark, x, -6.16, z, 4, 0.22, 0.03, 0.05);
    for (const y of [-1.6, 3.2, 8.0, 12.8]) {
      b.box(dark, x, y, z, 0.52, 0.12, 0.61, { ry: -a });
      b.box(steel, x, y + 0.09, z, 0.42, 0.05, 0.51, { ry: -a });
      for (const s of [-1, 1]) {
        b.cyl(dark, x + Math.cos(a) * s * 0.2, y + 0.11, z + Math.sin(a) * s * 0.2, 0.026, 0.05, { segments: 6 });
      }
    }
    const a2 = ((i + 1) / 22) * TAU;
    const x2 = Math.cos(a2) * 10.4;
    const z2 = centerZ + Math.sin(a2) * 10.4;
    for (const y of [1.2, 9.4]) b.rod(steel, [x, y, z], [x2, y, z2], 0.05);
  }

  /* ---- 中轴：分段法兰环 + 辐板 + 爬梯 + 电缆 ---- */
  for (let k = 0; k < 10; k++) {
    const y = -4.02 + k * 2.05;
    b.cyl(dark, 0, y, centerZ, 1.72, 0.1, { segments: 28 });
    for (let m = 0; m < 4; m++) {
      const a = (m / 4) * TAU + 0.4;
      b.box(steel, Math.cos(a) * 1.56, y, centerZ + Math.sin(a) * 1.56, 0.34, 0.08, 0.14, { ry: -a });
    }
    boltRing(b, steel, 0, y + 0.08, centerZ, 10, 1.56, 0.032, 0.05);
  }
  b.cyl(dark, 0, 19.2, centerZ, 1.66, 0.3, { segments: 28 });
  b.cyl(steel, 0, 19.42, centerZ, 1.2, 0.14, { segments: 24 });
  ladder(b, steel, 1.62, centerZ, -4.6, 19.0, 0.44, 0, 0.55);
  for (let k = 0; k < 6; k++) {
    const y = -4.0 + k * 3.9;
    b.cyl(steel, 1.62, y, centerZ, 0.52, 0.05, { rz: Math.PI / 2, segments: 16, open: true });
  }
  b.pipe(rubber, [[1.35, -5.0, centerZ + 0.7], [1.35, 18.6, centerZ + 0.7]], 0.05, { segments: 30, radial: 7 });
  b.pipe(dark, [[1.46, -5.0, centerZ + 0.55], [1.46, 18.6, centerZ + 0.55]], 0.034, { segments: 30, radial: 6 });
  for (let k = 0; k < 8; k++) b.box(steel, 1.4, -4.2 + k * 2.9, centerZ + 0.62, 0.34, 0.06, 0.14);
  // 中轴舱门与铭牌
  b.box(teal, 0, -3.0, centerZ + 1.46, 1.2, 1.8, 0.12);
  b.box(steel, 0, -3.0, centerZ + 1.54, 0.9, 1.5, 0.05);
  b.cyl(copper, 0.52, -3.0, centerZ + 1.56, 0.03, 0.2, { rz: Math.PI / 2, segments: 8 });
  for (let k = 0; k < 5; k++) b.box(dark, 0, -3.5 + k * 0.28, centerZ + 1.57, 0.7, 0.05, 0.04);
  b.box(pale, -0.3, -2.2, centerZ + 1.57, 0.4, 0.12, 0.02);

  /* ---- 环廊栏杆 ---- */
  for (const level of [3, 6]) {
    const y = level * 2.05 - 4.17;
    const n = 23;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + level * 0.14;
      const a1 = ((i + 1) / n) * TAU + level * 0.14;
      const x0 = Math.cos(a0) * 8.42, z0 = centerZ + Math.sin(a0) * 8.42;
      const x1 = Math.cos(a1) * 8.42, z1 = centerZ + Math.sin(a1) * 8.42;
      if (i % 2 === 0) b.box(pale, x0, y + 0.62, z0, 0.07, 1.06, 0.07, { ry: -a0 });
      b.rod(pale, [x0, y + 1.12, z0], [x1, y + 1.12, z1], 0.035);
      b.rod(pale, [x0, y + 0.58, z0], [x1, y + 0.58, z1], 0.026);
      if (level === 3) {
        b.box(teal, (x0 + x1) / 2, y + 0.1, (z0 + z1) / 2, 0.05, 0.2, 2.2, { ry: Math.atan2(x1 - x0, z1 - z0) });
      }
    }
  }

  /* ---- 环廊放射梁与平台细节 ---- */
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    for (const y of [0.0, 8.1]) {
      b.rod(steel, [Math.cos(a) * 7.3, y - 0.2, centerZ + Math.sin(a) * 7.3],
        [Math.cos(a) * 10.4, y - 0.2, centerZ + Math.sin(a) * 10.4], 0.07);
    }
  }
  for (const level of [0, 3, 6, 9]) {
    const y = level * 2.05 - 4.17;
    for (let i = 0; i < 23; i++) {
      const a = (i / 23) * TAU + level * 0.14;
      const x = Math.cos(a) * 7.8, z = centerZ + Math.sin(a) * 7.8;
      b.box(dark, x, y + 0.16, z, 1.4, 0.2, 0.5, { ry: -a });
      if (i % 3 === 0) {
        b.box(teal, x, y + 0.9, z, 0.9, 1.2, 0.5, { ry: -a });
        b.box(lamp, x + Math.cos(a) * 0.28, y + 1.1, z + Math.sin(a) * 0.28, 0.4, 0.2, 0.03, { ry: -a });
        b.box(pale, x, y + 0.4, z, 0.6, 0.18, 0.03, { ry: -a });
      }
    }
  }
  // 每层环廊的线槽与设备箱（隔层布置，避免整圈堆满）
  for (const level of [1, 4, 7]) {
    const y = level * 2.05 - 4.17;
    for (let i = 0; i < 23; i += 2) {
      const a = (i / 23) * TAU + level * 0.14;
      const x = Math.cos(a) * 8.2, z = centerZ + Math.sin(a) * 8.2;
      b.box(dark, x, y + 0.42, z, 0.3, 0.24, 3.7, { ry: -a });
      if (i % 6 === 0) {
        b.box(concrete, x - Math.cos(a) * 0.9, y + 0.5, z - Math.sin(a) * 0.9, 0.7, 0.9, 0.7, { ry: -a });
        b.box(pale, x - Math.cos(a) * 0.9, y + 0.98, z - Math.sin(a) * 0.9, 0.78, 0.06, 0.78, { ry: -a });
        b.box(lamp, x - Math.cos(a) * 1.26, y + 0.72, z - Math.sin(a) * 1.26, 0.06, 0.12, 0.2, { ry: -a });
      }
    }
  }
  // 层间短梯
  for (const [la, lz] of [[0.6, -8.0], [3.1, -20.0], [5.0, -6.5], [7.4, -21.0]]) {
    const a = la;
    const x = Math.cos(a) * 8.0, z = centerZ + Math.sin(a) * 8.0;
    const y0 = (lz < -14 ? 4 : 2) * 2.05 - 4.17, y1 = (lz < -14 ? 7 : 5) * 2.05 - 4.17;
    ladder(b, steel, x, z, y0, y1, 0.42, -a + Math.PI / 2, 0.46);
    for (let k = 0; k < 4; k++) {
      const y = y0 + (y1 - y0) * (k / 3);
      b.box(steel, x + Math.cos(a) * 0.5, y, z + Math.sin(a) * 0.5, 0.9, 0.08, 0.12, { ry: -a });
    }
  }

  /* ---- 井口平台 ---- */
  b.box(dark, 1.7, 0.02, -6.5, 5.8, 0.05, 9.75);
  grating(b, steel, 1.7, 0.07, -6.5, 5.6, 9.5, 22);
  for (const s of [-1, 1]) {
    b.box(steel, 1.7 + s * 2.86, 0.16, -6.5, 0.14, 0.22, 9.7);
    b.box(pale, 1.7 + s * 2.86, 0.3, -6.5, 0.1, 0.06, 9.5);
  }
  for (const bz of [-3.2, -6.0, -9.2]) {
    b.cyl(pale, -1.05, 0.45, bz, 0.11, 0.9, { segments: 12 });
    b.cyl(dark, -1.05, 0.06, bz, 0.22, 0.12, { segments: 12 });
    b.cyl(lamp, -1.05, 0.94, bz, 0.07, 0.1, { segments: 10 });
  }
  b.box(teal, 4.1, 0.6, -4.4, 1.1, 1.1, 0.6);
  b.box(pale, 4.1, 0.85, -4.08, 0.8, 0.42, 0.03);
  b.box(dark, 4.1, 0.28, -4.08, 1.0, 0.2, 0.04);
  b.cyl(steel, 3.58, 0.62, -4.07, 0.03, 0.16, { rz: Math.PI / 2, segments: 8 });
  b.pipe(rubber, [[4.6, 0.2, -4.4], [5.4, 0.12, -6.0], [5.4, 0.12, -10.4]], 0.04, { segments: 20, radial: 6 });
  b.box(concrete, -0.2, 0.2, -10.2, 1.2, 0.4, 0.9);
  b.box(pale, -0.2, 0.42, -10.2, 1.0, 0.04, 0.7);

  /* ---- 井底杂物 ---- */
  fillClutter(b, {
    x0: -9.5, x1: 9.5, z0: -25.0, z1: -4.5, y: -4.05, seed: 131, density: 1.2,
    keepOut: [{ x: 0, z: -14.5, r: 3.2 }, { x: 1.7, z: -6.7, r: 2.2 }],
    palette: { steel: '#31403f', paint: '#3f6462', glow: '#8fe0c2' },
  });
  fillClutter(b, {
    x0: -1.0, x1: 4.4, z0: -11.0, z1: -2.0, y: 0.06, seed: 132, density: 1.4,
    keepOut: [{ x: 1.7, z: -6.7, r: 1.6 }],
    palette: { steel: '#39474a', paint: '#3f6462', glow: '#8fe0c2' },
  });

  // 井底旋转的检修臂
  const arm = new THREE.Group();
  const ab = new Builder();
  ab.box(M.darkSteel('#39474a'), 1.6, 0, 0, 3.2, 0.16, 0.3);
  ab.box(M.painted('#2d5257'), 3.1, 0.16, 0, 0.6, 0.34, 0.4);
  ab.box(M.glow('#8fe0c2', 1.1), 3.42, 0.16, 0, 0.04, 0.12, 0.16);
  ab.box(M.steel('#8d949c'), -0.3, 0, 0, 0.7, 0.42, 0.7);
  ab.build(arm, { name: 'V43 检修臂' });
  arm.position.set(0, -3.55, centerZ);
  scene.add(arm);
  b.cyl(dark, 0, -3.78, centerZ, 0.8, 0.3, { segments: 20 });
  return context => { arm.rotation.y = context.t * 0.42; };
}
