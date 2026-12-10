// V43 建模补强 · 第 1 组
// 场地：rebuild-1 观测所圆厅 / corridor 原观测走廊 / relay-gallery 退信继电厅 /
//       rebuild-4 消除环门 / rebuild-5 弯月声学阵列 / rebuild-6 挤压谷
// 密度优先：地面与中景铺满，镜头走廊与人物锚点留空。
// 只允许修改本文件。契约：dress(scene, context) 每个场地只建一次（WeakMap）。
// 建模用 v43_kit_3d.mjs 的 Builder / M / bevelBox；地面密度用 v43_city_fill.mjs。
// 禁止 Math.random、Date、performance.now；随机一律 rng(固定种子)。
import { Builder, M, THREE, TAU, rng, bevelBox } from './v43_kit_3d.mjs';
import { fillCity, fillClutter } from './v43_city_fill.mjs';

const ROOMS = new Set(['rebuild-1', 'corridor', 'relay-gallery', 'rebuild-4', 'rebuild-5', 'rebuild-6']);
const built = new WeakMap();

export function dress(scene, context) {
  if (!ROOMS.has(context.which)) return;
  let state = built.get(scene);
  if (!state) { state = build(scene, context); built.set(scene, state); }
  state?.animate?.(context);
}

// ---------------------------------------------------------------- 通用零件

const _m4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _eul = new THREE.Euler();
const _pos = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

/** 先俯仰/侧倾再偏航的盒体（掀起板块、歪斜残骸）。 */
function tilted(b, material, x, y, z, w, h, d, { yaw = 0, pitch = 0, roll = 0, bevel } = {}) {
  _quat.setFromEuler(_eul.set(pitch, yaw, roll, 'YXZ'));
  _m4.compose(_pos.set(x, y, z), _quat, _one);
  return b.add(bevelBox(w, h, d, bevel), material, _m4);
}

/** 圆柱轴向：y 竖直 / x 沿世界 X / z 沿世界 Z / f 沿 yaw 指定的水平前方。 */
function axisOf(kind, yaw = 0) {
  if (kind === 'x') return { rz: Math.PI / 2 };
  if (kind === 'z') return { rx: Math.PI / 2 };
  if (kind === 'f') return { ry: yaw - Math.PI / 2, rz: -Math.PI / 2 };
  return {};
}

/** 螺栓 / 铆钉。 */
function bolt(b, mat, x, y, z, r = 0.034, len = 0.07, kind = 'y') {
  b.cyl(mat, x, y, z, r, len, { ...axisOf(kind), segments: 8 });
}

/** 螺栓圈。 */
function boltRing(b, mat, x, y, z, radius, count, axis = 'y', r = 0.034, len = 0.07) {
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count, c = Math.cos(a) * radius, s = Math.sin(a) * radius;
    if (axis === 'x') bolt(b, mat, x, y + c, z + s, r, len, 'x');
    else if (axis === 'z') bolt(b, mat, x + c, y + s, z, r, len, 'z');
    else bolt(b, mat, x + c, y, z + s, r, len, 'y');
  }
}

/** 法兰盘：盘体 + 螺栓圈。 */
function flange(b, mat, boltMat, x, y, z, radius, thickness, bolts, axis = 'x') {
  b.cyl(mat, x, y, z, radius, thickness, { ...axisOf(axis), segments: 24 });
  boltRing(b, boltMat, x, y, z, radius * 0.84, bolts, axis, Math.min(0.05, radius * 0.16), thickness + 0.07);
}

/** 立式设备柜：柜体 / 门缝 / 散热格栅 / 屏 / 指示灯 / 底座 / 铭牌 / 铰链 / 顶盖 / 地脚。 */
function cabinet(b, o) {
  const { x, y = 0, z, yaw = 0, w = 1.0, h = 2.0, d = 0.7, body, trim, screen, lamp, plate } = o;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  b.box(body, x, y + h / 2, z, w, h, d, { ry: yaw, bevel: 0.05 });
  b.box(trim, x, y + h + 0.05, z, w * 1.06, 0.1, d * 1.07, { ry: yaw, bevel: 0.02 });
  b.box(trim, x, y + 0.06, z, w * 1.08, 0.12, d * 1.09, { ry: yaw, bevel: 0.02 });
  const px = x + fx * (d / 2 + 0.012), pz = z + fz * (d / 2 + 0.012);
  b.box(trim, px, y + h * 0.66, pz, w * 0.8, h * 0.34, 0.03, { ry: yaw, bevel: 0.01 });
  b.box(screen, px + fx * 0.018, y + h * 0.68, pz + fz * 0.018, w * 0.5, h * 0.16, 0.012, { ry: yaw, bevel: 0 });
  for (let k = 0; k < 4; k++) {
    const o2 = (k - 1.5) * w * 0.16;
    b.cyl(k % 2 ? lamp : trim, px + fx * 0.024 + rx * o2, y + h * 0.4, pz + fz * 0.024 + rz * o2, 0.03, 0.04, { ...axisOf('f', yaw), segments: 10 });
  }
  for (let k = 0; k < 6; k++) {
    const o2 = (k - 2.5) * w * 0.1;
    b.box(trim, px + fx * 0.014 + rx * o2, y + h * 0.2, pz + fz * 0.014 + rz * o2, w * 0.07, h * 0.15, 0.016, { ry: yaw, bevel: 0 });
  }
  b.box(trim, px + fx * 0.04, y + h * 0.5, pz + fz * 0.04, 0.05, 0.28, 0.05, { ry: yaw, bevel: 0.02 });
  for (const hy of [0.22, h * 0.8]) {
    b.box(trim, x - rx * (w / 2 - 0.05) - fx * 0.012, y + hy, z - rz * (w / 2 - 0.05) - fz * 0.012, 0.06, 0.13, 0.09, { ry: yaw, bevel: 0.02 });
  }
  b.box(plate, px + fx * 0.02, y + h * 0.9, pz + fz * 0.02, w * 0.4, 0.09, 0.012, { ry: yaw, bevel: 0 });
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(trim, x + rx * sy * (w / 2 - 0.09) + fx * sz * (d / 2 - 0.09), y + 0.02, z - rz * sy * (w / 2 - 0.09) + fz * sz * (d / 2 - 0.09), 0.035, 0.05, { segments: 8 });
  }
}

/** 横向管排：主管 + 支吊架 + 法兰 + 接头（沿 X 方向的成组管线）。 */
function pipeBank(b, o) {
  const { x0, x1, y, z, count = 3, step = 0.3, radius = 0.12, mat, trim, flangeMat, axis = 'x' } = o;
  const along = axis === 'x' ? [x0, y, z] : [x0, y, z];
  for (let k = 0; k < count; k++) {
    const off = (k - (count - 1) / 2) * step;
    const a = axis === 'x' ? [x0, y + off, z] : [x0, y, z + off];
    const c = axis === 'x' ? [x1, y + off, z] : [x0, y, z + off + (x1 - x0)];
    b.rod(mat, a, c, radius, { segments: 10 });
  }
  const span = axis === 'x' ? x1 - x0 : x1 - x0;
  const n = Math.max(2, Math.round(span / 3.2));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (axis === 'x') {
      const x = x0 + (x1 - x0) * t;
      b.box(trim, x, y + 0.28, z, 0.1, 0.12, count * step + 0.22, { bevel: 0.02 });
      b.box(trim, x, y - 0.34, z, 0.14, 0.5, 0.16, { bevel: 0.02 });
      if (i % 2 === 0) flange(b, flangeMat, trim, x, y, z, radius * 2.1, 0.1, 8, axis);
    } else {
      const z2 = z + (x1 - x0) * t;
      b.box(trim, x, y + 0.28, z2, count * step + 0.22, 0.12, 0.1, { bevel: 0.02 });
      b.box(trim, x, y - 0.34, z2, 0.16, 0.5, 0.14, { bevel: 0.02 });
      if (i % 2 === 0) flange(b, flangeMat, trim, x, y, z2, radius * 2.1, 0.1, 8, 'z');
    }
  }
}

/** 矩形风管：管身 + 法兰环 + 吊杆 + 弯头。 */
function ductRun(b, o) {
  const { x0, x1, y, z, w = 0.7, h = 0.5, mat, trim, axis = 'x', hang = 0 } = o;
  const len = x1 - x0;
  if (axis === 'x') {
    b.box(mat, (x0 + x1) / 2, y, z, len, h, w, { bevel: 0.05 });
    for (let x = x0 + 1.2; x < x1; x += 2.4) {
      b.box(trim, x, y, z, 0.09, h * 1.1, w * 1.08, { bevel: 0.02 });
      if (hang) b.cyl(trim, x, y + h / 2 + hang / 2, z, 0.022, hang, { segments: 6 });
    }
  } else {
    b.box(mat, x0, y, (z + x1) / 2, w, h, len, { bevel: 0.05 });
    for (let z2 = z + 1.2; z2 < x1; z2 += 2.4) {
      b.box(trim, x0, y, z2, w * 1.08, h * 1.1, 0.09, { bevel: 0.02 });
      if (hang) b.cyl(trim, x0, y + h / 2 + hang / 2, z2, 0.022, hang, { segments: 6 });
    }
  }
}

/** 爬梯：两根边梁 + 横档 + 护笼。 */
function ladder(b, mat, x, y, z, height, width = 0.5, facing = 0) {
  const fx = Math.sin(facing), fz = Math.cos(facing);
  const rx = Math.cos(facing), rz = -Math.sin(facing);
  for (const s of [-1, 1]) {
    b.box(mat, x + rx * s * width / 2, y + height / 2, z + rz * s * width / 2, 0.07, height, 0.07, { ry: facing, bevel: 0.015 });
  }
  const rungs = Math.max(3, Math.round(height / 0.32));
  for (let i = 1; i < rungs; i++) {
    b.rod(mat, [x - rx * width / 2, y + height * i / rungs, z - rz * width / 2], [x + rx * width / 2, y + height * i / rungs, z + rz * width / 2], 0.022, { segments: 6 });
  }
  for (let i = 0; i < 4; i++) {
    b.box(mat, x + fx * 0.34, y + height * 0.45 + i * 0.55, z + fz * 0.34, width * 1.1, 0.05, 0.05, { ry: facing, bevel: 0.01 });
  }
}

/** 防护栏杆：立柱 + 上下横杆 + 踢脚板。 */
function railing(b, mat, x0, z0, x1, z1, y, height = 1.05, spacing = 1.8) {
  const dx = x1 - x0, dz = z1 - z0;
  const length = Math.hypot(dx, dz);
  const count = Math.max(2, Math.round(length / spacing));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    b.box(mat, x0 + dx * t, y + height / 2, z0 + dz * t, 0.07, height, 0.07, { bevel: 0.015 });
    b.box(mat, x0 + dx * t, y + 0.02, z0 + dz * t, 0.18, 0.04, 0.18, { bevel: 0.01 });
  }
  b.rod(mat, [x0, y + height, z0], [x1, y + height, z1], 0.035, { segments: 8 });
  b.rod(mat, [x0, y + height * 0.52, z0], [x1, y + height * 0.52, z1], 0.026, { segments: 8 });
}

/** 木箱 / 仪器箱：箱体 + 框边 + 扣件 + 盖 + 铭牌。 */
function crate(b, o) {
  const { x, y = 0, z, w = 1.0, h = 0.8, d = 0.8, yaw = 0, body, trim, plate } = o;
  b.box(body, x, y + h / 2, z, w, h, d, { ry: yaw, bevel: 0.04 });
  for (const s of [-1, 1]) {
    b.box(trim, x + Math.cos(yaw) * s * w * 0.48, y + h / 2, z - Math.sin(yaw) * s * w * 0.48, 0.05, h * 0.96, d * 0.98, { ry: yaw, bevel: 0.012 });
    b.box(trim, x + Math.sin(yaw) * s * d * 0.48, y + h / 2, z + Math.cos(yaw) * s * d * 0.48, w * 0.98, h * 0.96, 0.05, { ry: yaw, bevel: 0.012 });
  }
  b.box(trim, x, y + h + 0.03, z, w * 1.04, 0.06, d * 1.04, { ry: yaw, bevel: 0.02 });
  b.box(plate, x + Math.sin(yaw) * (d / 2 + 0.01), y + h * 0.62, z + Math.cos(yaw) * (d / 2 + 0.01), w * 0.36, 0.14, 0.012, { ry: yaw, bevel: 0 });
}

/** 线盘：两片盘 + 缠线 + 轴。 */
function spool(b, o) {
  const { x, y = 0, z, radius = 0.7, width = 0.5, yaw = 0, mat, trim, core } = o;
  b.cyl(mat, x, y + radius, z, radius, 0.07, { rz: Math.PI / 2, ry: yaw, segments: 18 });
  b.cyl(mat, x, y + radius, z, radius, 0.07, { rz: Math.PI / 2, ry: yaw, segments: 18 });
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  b.cyl(core, x + fx * width / 2, y + radius, z + fz * width / 2, radius, 0.07, { rz: Math.PI / 2, ry: yaw, segments: 18 });
  b.cyl(core, x - fx * width / 2, y + radius, z - fz * width / 2, radius, 0.07, { rz: Math.PI / 2, ry: yaw, segments: 18 });
  b.cyl(trim, x, y + radius, z, radius * 0.55, width * 0.9, { rz: Math.PI / 2, ry: yaw, segments: 16 });
}

/** 工具车：车架 + 抽屉 + 轮子 + 把手 + 台上杂物。 */
function cart(b, o) {
  const { x, y = 0, z, yaw = 0, body, trim, rubber, plate } = o;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  b.box(body, x, y + 0.52, z, 1.05, 0.72, 0.62, { ry: yaw, bevel: 0.04 });
  b.box(trim, x, y + 0.9, z, 1.12, 0.07, 0.7, { ry: yaw, bevel: 0.02 });
  for (let k = 0; k < 3; k++) {
    b.box(trim, x + fx * 0.32, y + 0.24 + k * 0.22, z + fz * 0.32, 0.94, 0.16, 0.04, { ry: yaw, bevel: 0.01 });
    b.box(trim, x + fx * 0.35, y + 0.24 + k * 0.22, z + fz * 0.35, 0.34, 0.03, 0.03, { ry: yaw, bevel: 0 });
  }
  b.rod(trim, [x - rx * 0.5 + fx * 0.2, y + 1.0, z - rz * 0.5 + fz * 0.2], [x + rx * 0.5 + fx * 0.2, y + 1.0, z + rz * 0.5 + fz * 0.2], 0.028, { segments: 8 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.cyl(rubber, x + rx * sx * 0.42 + fx * sz * 0.24, y + 0.1, z - rz * sx * 0.42 + fz * sz * 0.24, 0.11, 0.07, { rz: Math.PI / 2, ry: yaw, segments: 10 });
  }
  b.box(plate, x + rx * 0.2, y + 0.98, z + rz * 0.2, 0.3, 0.05, 0.22, { ry: yaw, bevel: 0 });
}

/** 落地灯柱：柱 + 底座 + 挑臂 + 灯头（发光面很小）。 */
function lightStand(b, o) {
  const { x, y = 0, z, height = 4.2, yaw = 0, pole, glow, trim } = o;
  b.cyl(pole, x, y + height / 2, z, 0.075, height, { segments: 10 });
  b.cyl(trim, x, y + 0.1, z, 0.26, 0.2, { segments: 12 });
  b.cyl(trim, x, y + 0.03, z, 0.34, 0.06, { segments: 12 });
  const ax = x + Math.sin(yaw) * 0.6, az = z + Math.cos(yaw) * 0.6;
  b.beam(pole, [x, y + height - 0.1, z], [ax, y + height + 0.06, az], 0.07);
  b.box(glow, ax, y + height - 0.02, az, 0.36, 0.08, 0.2, { ry: yaw });
  b.box(trim, ax, y + height + 0.04, az, 0.44, 0.07, 0.26, { ry: yaw });
}

/** 桁架梁：上下弦 + 腹杆（沿 X 或 Z）。 */
function truss(b, o) {
  const { x0, x1, y, z, depth = 0.8, width = 0.5, mat, trim, axis = 'x' } = o;
  const span = x1 - x0;
  if (axis === 'x') {
    for (const dy of [depth / 2, -depth / 2]) {
      b.rod(mat, [x0, y + dy, z - width / 2], [x1, y + dy, z - width / 2], 0.06, { segments: 8 });
      b.rod(mat, [x0, y + dy, z + width / 2], [x1, y + dy, z + width / 2], 0.06, { segments: 8 });
    }
    const n = Math.max(2, Math.round(span / 2.2));
    for (let i = 0; i <= n; i++) {
      const x = x0 + span * i / n;
      b.rod(trim, [x, y - depth / 2, z - width / 2], [x, y + depth / 2, z - width / 2], 0.035, { segments: 6 });
      b.rod(trim, [x, y - depth / 2, z + width / 2], [x, y + depth / 2, z + width / 2], 0.035, { segments: 6 });
      b.rod(trim, [x, y - depth / 2, z - width / 2], [x, y - depth / 2, z + width / 2], 0.035, { segments: 6 });
      if (i < n) {
        const x2 = x0 + span * (i + 1) / n;
        b.rod(trim, [x, y - depth / 2, z], [x2, y + depth / 2, z], 0.03, { segments: 6 });
      }
    }
  } else {
    for (const dy of [depth / 2, -depth / 2]) {
      b.rod(mat, [x - width / 2, y + dy, x0], [x - width / 2, y + dy, x1], 0.06, { segments: 8 });
      b.rod(mat, [x + width / 2, y + dy, x0], [x + width / 2, y + dy, x1], 0.06, { segments: 8 });
    }
    const n = Math.max(2, Math.round(span / 2.2));
    for (let i = 0; i <= n; i++) {
      const z2 = x0 + span * i / n;
      b.rod(trim, [x - width / 2, y - depth / 2, z2], [x + width / 2, y - depth / 2, z2], 0.035, { segments: 6 });
      b.rod(trim, [x - width / 2, y + depth / 2, z2], [x + width / 2, y + depth / 2, z2], 0.035, { segments: 6 });
      if (i < n) {
        const z3 = x0 + span * (i + 1) / n;
        b.rod(trim, [x, y - depth / 2, z2], [x, y + depth / 2, z3], 0.03, { segments: 6 });
      }
    }
  }
}

/** 地面格栅盖板（条板 + 边框）。 */
function grate(b, o) {
  const { x, y = 0, z, w = 1.2, d = 0.8, yaw = 0, mat, trim, slats = 7 } = o;
  b.box(trim, x, y + 0.015, z, w + 0.1, 0.03, d + 0.1, { ry: yaw, bevel: 0.01 });
  for (let i = 0; i < slats; i++) {
    const t = (i / (slats - 1) - 0.5) * (d - 0.08);
    b.box(mat, x + Math.sin(yaw) * t, y + 0.04, z + Math.cos(yaw) * t, w, 0.03, 0.06, { ry: yaw, bevel: 0 });
  }
}

/** 油桶：桶身 + 箍 + 盖。 */
function barrel(b, o) {
  const { x, y = 0, z, mat, trim, h = 0.92, r = 0.3 } = o;
  b.cyl(mat, x, y + h / 2, z, r, h, { segments: 14 });
  b.cyl(trim, x, y + h * 0.3, z, r * 1.06, 0.07, { segments: 14 });
  b.cyl(trim, x, y + h * 0.72, z, r * 1.06, 0.07, { segments: 14 });
  b.cyl(trim, x, y + h + 0.02, z, r * 0.92, 0.05, { segments: 14 });
}

// ---------------------------------------------------------------- rebuild-1 观测所圆厅

function buildRotunda(b) {
  const rand = rng(1101);
  const steel = M.steel('#7d8c8d');
  const dark = M.darkSteel('#313b3b');
  const paint = M.painted('#46585a');
  const stone = M.concrete('#5d6b68');
  const rubber = M.rubber('#191d1e');
  const copper = M.copper('#a86f42');
  const mint = M.glow('#8fe6c8', 1.1);
  const warm = M.glow('#ffb473', 1.0);
  const CX = 3.9, CZ = -5;

  // 圆厅地坪：三层同心镶嵌环 + 径向刻度
  for (const [r, w, mat] of [[8.5, 0.28, stone], [10.3, 0.36, dark], [12.8, 0.44, stone]]) {
    const n = Math.round(r * 2.3);
    const len = TAU * r / n - 0.12;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      b.box(mat, CX + Math.sin(a) * r, 0.012, CZ - Math.cos(a) * r, len, 0.03, w, { ry: -a, bevel: 0 });
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    b.box(i % 2 ? dark : stone, CX + Math.sin(a) * 13.6, 0.014, CZ - Math.cos(a) * 13.6, 1.1, 0.03, 0.22, { ry: -a, bevel: 0 });
  }
  // 放射状地面线槽：从圆厅边缘伸向设备区
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + 0.13;
    const r0 = 8.6, r1 = 16.4;
    const steps = 7;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps;
      const rm = (r0 + (r1 - r0) * (t0 + t1) / 2);
      b.box(dark, CX + Math.sin(a) * rm, 0.03, CZ - Math.cos(a) * rm, (r1 - r0) / steps + 0.1, 0.06, 0.34, { ry: -a, bevel: 0.01 });
    }
  }

  // 圆厅玻璃幕墙的框料：竖梃 + 横档 + 压顶，把原本的大块玻璃拆成可读的窗格
  for (let p = 0; p < 16; p++) {
    const ang = p * TAU / 16 + TAU / 32;
    if (Math.sin(ang) >= 0.58) continue;
    const R = 7.79;
    for (const side of [-1, 1]) {
      const a = ang + side * 0.175;
      b.box(steel, CX + R * Math.cos(a), 2.75, CZ + R * Math.sin(a), 0.24, 3.34, 0.15, { ry: -a, bevel: 0.02 });
    }
    b.box(steel, CX + R * Math.cos(ang), 2.75, CZ + R * Math.sin(ang), 0.22, 0.14, 2.86, { ry: -ang, bevel: 0.02 });
    for (const y of [1.2, 4.3]) {
      b.box(dark, CX + R * Math.cos(ang), y, CZ + R * Math.sin(ang), 0.3, 0.18, 2.94, { ry: -ang, bevel: 0.02 });
    }
    b.box(mint, CX + R * Math.cos(ang), 1.34, CZ + R * Math.sin(ang), 0.1, 0.05, 2.7, { ry: -ang, bevel: 0 });
  }

  // 圆厅内环：八组弧形操作台（跳过原有控制台所在的扇区）
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + 0.39;
    let skip = false;
    for (let k = 0; k < 8; k++) {
      if (k === i) continue;
      const ak = k * TAU / 8 + 0.39;
      let d2 = Math.abs(a - ak);
      if (d2 > Math.PI) d2 = TAU - d2;
      if (d2 < 0.55) skip = true;
    }
    if (skip) continue;
    const r = 6.9;
    const px = CX + Math.sin(a) * r, pz = CZ - Math.cos(a) * r;
    b.box(paint, px, 0.42, pz, 1.9, 0.84, 0.78, { ry: -a, bevel: 0.05 });
    b.box(dark, px, 0.87, pz, 2.0, 0.08, 0.86, { ry: -a, bevel: 0.02 });
    b.box(mint, px + Math.sin(-a) * 0.42, 0.92, pz + Math.cos(-a) * 0.42, 1.5, 0.05, 0.24, { ry: -a, bevel: 0 });
    for (let k = 0; k < 3; k++) {
      const t = (k - 1) * 0.52;
      b.box(dark, px + Math.cos(-a) * t, 1.12, pz - Math.sin(-a) * t, 0.44, 0.36, 0.1, { ry: -a, bevel: 0.02 });
      b.box(warm, px + Math.cos(-a) * t + Math.sin(-a) * 0.06, 1.12, pz - Math.sin(-a) * t + Math.cos(-a) * 0.06, 0.34, 0.26, 0.02, { ry: -a, bevel: 0 });
    }
    for (const s of [-1, 1]) b.box(steel, px + Math.cos(-a) * s * 0.85, 0.2, pz - Math.sin(-a) * s * 0.85, 0.12, 0.4, 0.6, { ry: -a, bevel: 0.02 });
  }

  // 望远镜基座：双层圆台 + 围栏 + 电缆接入
  const TX = 5.1, TZ = -5.58;
  for (const [r, h, mat] of [[2.45, 0.16, stone], [1.95, 0.22, dark]]) {
    const n = 20;
    const len = TAU * r / n - 0.06;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      b.box(mat, TX + Math.sin(a) * r, h / 2 + (r > 2.2 ? 0 : 0.16), TZ - Math.cos(a) * r, len, h, 0.42, { ry: -a, bevel: 0.02 });
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + 0.2;
    b.cyl(steel, TX + Math.sin(a) * 2.75, 0.55, TZ - Math.cos(a) * 2.75, 0.045, 1.1, { segments: 8 });
  }
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    b.box(dark, TX + Math.sin(a) * 2.75, 1.08, TZ - Math.cos(a) * 2.75, 0.4, 0.06, 0.14, { ry: -a, bevel: 0 });
  }
  for (let k = 0; k < 4; k++) {
    b.pipe(rubber, [[TX - 1.2 + k * 0.28, 0.08, TZ - 2.2], [TX - 1.6 + k * 0.3, 0.1, TZ - 3.4], [TX - 1.2 + k * 0.3, 0.1, TZ - 4.6], [TX - 0.6 + k * 0.3, 0.12, TZ - 5.4]], 0.05, { segments: 16, radial: 6 });
  }

  // 周界机械墙：远端一排 + 左右两列，围出房间
  const machineUnits = [];
  for (let i = 0; i < 6; i++) machineUnits.push({ x: -15 + i * 6.2, z: -34.5, yaw: 0 });
  for (let i = 0; i < 3; i++) machineUnits.push({ x: 19.4, z: 2 - i * 8.6, yaw: -Math.PI / 2 });
  for (let i = 0; i < 2; i++) machineUnits.push({ x: -19.4, z: 0 - i * 8.6, yaw: Math.PI / 2 });
  machineUnits.forEach((u, i) => {
    const kind = i % 4;
    if (kind === 0) {
      cabinet(b, { x: u.x, z: u.z, yaw: u.yaw, w: 2.4, h: 3.6, d: 1.3, body: paint, trim: dark, screen: mint, lamp: warm, plate: copper });
    } else if (kind === 1) {
      // 立式压力罐
      b.cyl(steel, u.x, 1.9, u.z, 1.0, 3.4, { segments: 20 });
      b.cyl(dark, u.x, 3.66, u.z, 1.08, 0.18, { segments: 20 });
      b.cyl(dark, u.x, 0.22, u.z, 1.12, 0.3, { segments: 20 });
      for (const k of [0.9, 1.9, 2.9]) b.cyl(dark, u.x, k, u.z, 1.06, 0.09, { segments: 20 });
      b.cyl(copper, u.x, 3.95, u.z, 0.22, 0.5, { segments: 12 });
      b.rod(steel, [u.x, 4.2, u.z], [u.x, 5.4, u.z], 0.05, { segments: 8 });
      b.box(paint, u.x + (u.yaw ? 0 : 1.05), 1.9, u.z + (u.yaw ? 1.05 : 0), u.yaw ? 0.6 : 0.12, 1.1, u.yaw ? 1.1 : 0.6, { ry: u.yaw, bevel: 0.03 });
    } else if (kind === 2) {
      // 机组段：底座 + 散热片 + 排气筒
      b.box(dark, u.x, 0.3, u.z, 2.6, 0.6, 1.6, { ry: u.yaw, bevel: 0.05 });
      b.box(paint, u.x, 1.5, u.z, 2.4, 1.8, 1.4, { ry: u.yaw, bevel: 0.05 });
      for (let k = 0; k < 7; k++) {
        const t = (k - 3) * 0.3;
        b.box(dark, u.x + (u.yaw ? 0 : t), 1.5, u.z + (u.yaw ? t : 0), u.yaw ? 1.5 : 0.07, 1.5, u.yaw ? 0.07 : 1.5, { ry: u.yaw, bevel: 0 });
      }
      b.cyl(steel, u.x + (u.yaw ? 0 : 0.8), 3.0, u.z + (u.yaw ? 0.8 : 0), 0.2, 1.4, { segments: 12 });
      b.cyl(dark, u.x + (u.yaw ? 0 : 0.8), 3.75, u.z + (u.yaw ? 0.8 : 0), 0.28, 0.14, { segments: 12 });
    } else {
      // 框架 + 挂柜
      b.box(dark, u.x, 1.7, u.z, 2.5, 3.4, 0.35, { ry: u.yaw, bevel: 0.04 });
      for (const s of [-1, 1]) b.box(steel, u.x + (u.yaw ? 0 : s * 1.1), 1.7, u.z + (u.yaw ? s * 1.1 : 0), u.yaw ? 0.3 : 0.2, 3.4, u.yaw ? 0.2 : 0.3, { ry: u.yaw, bevel: 0.03 });
      cabinet(b, { x: u.x, y: 0.3, z: u.z, yaw: u.yaw, w: 1.0, h: 1.9, d: 0.6, body: paint, trim: dark, screen: mint, lamp: warm, plate: copper });
    }
  });

  // 中场设备岛：变压器组 / 阀组 / 工作台 / 备件区
  const islands = [
    { x: -11.5, z: 3.2 }, { x: -14.5, z: -9.5 }, { x: 14.2, z: -6.5 },
    { x: 11.0, z: -22.5 }, { x: -8.5, z: -25.5 },
  ];
  islands.forEach((p, i) => {
    const kind = i % 3;
    if (kind === 0) {
      b.box(dark, p.x, 0.22, p.z, 3.2, 0.44, 2.4, { ry: 0.2 * i, bevel: 0.05 });
      b.cyl(steel, p.x, 1.4, p.z, 0.85, 2.0, { segments: 18 });
      b.cyl(dark, p.x, 2.48, p.z, 0.92, 0.16, { segments: 18 });
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8;
        b.cyl(copper, p.x + Math.cos(a) * 0.4, 2.75, p.z + Math.sin(a) * 0.4, 0.12, 0.6, { segments: 10 });
        b.cyl(dark, p.x + Math.cos(a) * 0.4, 3.08, p.z + Math.sin(a) * 0.4, 0.17, 0.1, { segments: 10 });
      }
      for (let k = 0; k < 6; k++) {
        const a = k * TAU / 6 + 0.4;
        b.box(paint, p.x + Math.cos(a) * 0.92, 1.3, p.z + Math.sin(a) * 0.92, 0.14, 1.4, 0.9, { ry: -a, bevel: 0.02 });
      }
      b.rod(steel, [p.x, 3.2, p.z], [p.x + 0.6, 4.4, p.z + 0.3], 0.05, { segments: 8 });
    } else if (kind === 1) {
      for (let k = 0; k < 3; k++) {
        const t = (k - 1) * 1.1;
        b.rod(steel, [p.x + t, 1.5, p.z - 1.2], [p.x + t, 1.5, p.z + 1.2], 0.16, { segments: 12 });
        flange(b, dark, steel, p.x + t, 1.5, p.z - 0.6, 0.28, 0.1, 8, 'z');
        b.cyl(copper, p.x + t, 1.5, p.z + 0.1, 0.26, 0.4, { rx: Math.PI / 2, segments: 14 });
        b.cyl(steel, p.x + t, 2.0, p.z + 0.1, 0.05, 0.6, { segments: 8 });
        b.cyl(dark, p.x + t, 2.32, p.z + 0.1, 0.2, 0.06, { segments: 14 });
      }
      b.box(paint, p.x, 0.16, p.z, 3.8, 0.32, 2.0, { bevel: 0.04 });
      for (const s of [-1, 1]) b.box(dark, p.x + s * 1.7, 0.7, p.z, 0.16, 1.1, 0.16, { bevel: 0.02 });
    } else {
      b.box(dark, p.x, 0.4, p.z, 3.0, 0.16, 1.4, { ry: 0.3 * i, bevel: 0.03 });
      for (const s of [-1, 1]) b.box(steel, p.x + s * 1.3, 0.2, p.z, 0.12, 0.4, 1.2, { bevel: 0.02 });
      cart(b, { x: p.x - 0.8, z: p.z + 0.5, yaw: 0.4, body: paint, trim: dark, rubber, plate: copper });
      crate(b, { x: p.x + 1.0, z: p.z - 0.3, w: 0.9, h: 0.7, d: 0.8, yaw: 0.3, body: paint, trim: dark, plate: copper });
      spool(b, { x: p.x + 0.6, z: p.z + 1.1, radius: 0.55, width: 0.4, yaw: 0.5, mat: dark, trim: steel, core: rubber });
    }
  });

  // 顶部桁架与吊灯：给中景加层次
  for (const [z, y] of [[3.5, 8.4], [-16.5, 8.0], [-27.0, 9.6]]) {
    truss(b, { x0: -19, x1: 19, y, z, depth: 0.9, width: 0.6, mat: steel, trim: dark, axis: 'x' });
    for (let x = -16; x <= 16; x += 9.6) {
      b.cyl(dark, x, y + 0.9, z, 0.05, 1.6, { segments: 6 });
      b.box(dark, x, y - 0.7, z, 0.6, 0.26, 0.42, { bevel: 0.04 });
      b.box(mint, x, y - 0.86, z, 0.42, 0.06, 0.28, { bevel: 0 });
    }
  }
  // 顶部检修马道：横跨画面上方，补住圆厅上方的空洞
  b.box(dark, -4, 9.9, -21.5, 26, 0.14, 1.3, { bevel: 0.03 });
  for (let x = -16; x <= 8; x += 3.6) {
    b.box(steel, x, 10.0, -21.5, 0.1, 0.05, 1.2, { bevel: 0 });
  }
  railing(b, steel, -17, -20.85, 9, -20.85, 9.97, 1.0, 3.6);
  for (let x = -16; x <= 8; x += 6.0) {
    b.cyl(dark, x, 11.0, -21.5, 0.045, 2.0, { segments: 6 });
    b.box(dark, x, 12.05, -21.5, 0.5, 0.22, 0.36, { bevel: 0.04 });
    b.box(warm, x, 11.92, -21.5, 0.34, 0.05, 0.22, { bevel: 0 });
  }
  for (let k = 0; k < 4; k++) {
    b.pipe(rubber, [[-16 + k * 0.16, 10.06, -21.5], [-16 + k * 0.16, 10.06, -8], [-16 + k * 0.16, 10.06, 4]], 0.04, { segments: 8, radial: 6 });
  }

  // 背景工业天际线：穿过圆厅上方的空洞，给纵深一个落点
  const skyline = [
    { x: -12.5, z: -30, w: 4.4, d: 4.4, h: 16.5, silo: true },
    { x: -7.0, z: -34, w: 3.6, d: 3.6, h: 12.5, silo: true },
    { x: -2.0, z: -28, w: 6.4, d: 4.2, h: 9.6, silo: false },
    { x: 4.5, z: -32, w: 4.8, d: 4.8, h: 14.5, silo: true },
    { x: 11.5, z: -29, w: 5.6, d: 4.6, h: 10.4, silo: false },
    { x: -18, z: -26, w: 4.2, d: 4.2, h: 13.4, silo: false },
  ];
  skyline.forEach((s, i) => {
    if (s.silo) {
      b.cyl(steel, s.x, s.h / 2, s.z, s.w / 2, s.h, { segments: 18 });
      b.cyl(dark, s.x, s.h + 0.3, s.z, s.w / 2 + 0.2, 0.6, { segments: 18 });
      b.cyl(dark, s.x, 0.4, s.z, s.w / 2 + 0.25, 0.8, { segments: 18 });
      for (let k = 1; k < 3; k++) b.cyl(dark, s.x, (s.h / 4) * k, s.z, s.w / 2 + 0.08, 0.14, { segments: 18 });
      b.cyl(copper, s.x, s.h + 1.1, s.z, 0.26, 1.0, { segments: 10 });
      b.rod(steel, [s.x, s.h + 1.6, s.z], [s.x, s.h + 4.2, s.z], 0.07, { segments: 8 });
    } else {
      b.box(paint, s.x, s.h / 2, s.z, s.w, s.h, s.d, { bevel: 0.1 });
      b.box(dark, s.x, s.h + 0.3, s.z, s.w + 0.4, 0.6, s.d + 0.4, { bevel: 0.08 });
      for (let k = 0; k < 3; k++) b.box(dark, s.x + (k - 1) * s.w * 0.28, s.h + 0.95, s.z, s.w * 0.24, 0.7, s.d * 0.6, { bevel: 0.05 });
      for (let k = 0; k < 4; k++) b.box(warm, s.x - s.w * 0.32 + k * s.w * 0.21, s.h * 0.62, s.z + s.d / 2 + 0.03, 0.5, 0.3, 0.06, { bevel: 0 });
    }
  });

  // 环形灯柱
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.78;
    const r = 14.6;
    lightStand(b, { x: CX + Math.sin(a) * r, z: CZ - Math.cos(a) * r, height: 4.6, yaw: -a + Math.PI, pole: dark, glow: warm, trim: steel });
  }

  // 近景散件与地面杂物
  for (let i = 0; i < 8; i++) {
    const a = rand() * TAU, r = 10 + rand() * 8;
    const x = CX + Math.sin(a) * r, z = CZ - Math.cos(a) * r;
    if (Math.abs(x) < 6 && z > -14 && z < 4) continue;
    if (i % 3 === 0) crate(b, { x, z, w: 0.8 + rand() * 0.5, h: 0.6 + rand() * 0.4, d: 0.7 + rand() * 0.4, yaw: rand() * TAU, body: paint, trim: dark, plate: copper });
    else if (i % 3 === 1) barrel(b, { x, z, mat: paint, trim: dark });
    else spool(b, { x, z, radius: 0.45 + rand() * 0.25, width: 0.36, yaw: rand() * TAU, mat: dark, trim: steel, core: rubber });
  }
  // 左前方低矮作业区：贴着画面下缘铺满
  for (const [x, z] of [[-11.5, 6.0], [-15.5, 2.2], [-13.5, -9.5]]) {
    b.box(dark, x, 0.1, z, 2.6, 0.2, 1.5, { ry: 0.3, bevel: 0.03 });
    b.box(paint, x, 0.62, z, 2.2, 0.84, 1.1, { ry: 0.3, bevel: 0.05 });
    b.box(dark, x, 1.08, z, 2.3, 0.1, 1.2, { ry: 0.3, bevel: 0.02 });
    b.box(mint, x + 0.4, 0.7, z + 0.6, 0.5, 0.26, 0.04, { ry: 0.3, bevel: 0 });
    for (const s of [-1, 1]) b.box(steel, x + s * 0.95, 0.32, z, 0.12, 0.64, 0.9, { ry: 0.3, bevel: 0.02 });
  }

  fillClutter(b, {
    x0: -18, x1: 18, z0: -31, z1: 12, y: 0.01, seed: 111, density: 0.12,
    keepOut: [{ x: CX, z: CZ, r: 9 }, { x: -4.6, z: 8.6, r: 4.5 }, { x: TX, z: TZ, r: 3.4 }],
    palette: { steel: '#3b4344', paint: '#4d5a5b', glow: '#8fe6c8' },
  });
}

// ---------------------------------------------------------------- corridor 原观测走廊

function buildCorridor(b) {
  const rand = rng(1201);
  const steel = M.steel('#7b8c8a');
  const dark = M.darkSteel('#2e3839');
  const paint = M.painted('#41565a');
  const rubber = M.rubber('#161b1c');
  const copper = M.copper('#a46c3f');
  const mint = M.glow('#8fe6c8', 1.15);
  const warm = M.glow('#ffb473', 1.05);
  const BAY = 4.55, Z0 = 12, BAYS = 19;

  // 顶部结构：连续顶板 + 横梁 + 灯带 + 桥架 + 喷淋管
  b.box(dark, 0, 6.52, -28, 14, 0.22, 88, { bevel: 0.04 });
  for (let i = 0; i <= BAYS; i++) {
    const z = Z0 - i * BAY;
    b.box(steel, 0, 6.18, z, 13.4, 0.26, 0.3, { bevel: 0.03 });
    for (const s of [-1, 1]) b.box(dark, s * 5.4, 5.92, z, 0.24, 0.34, 0.24, { bevel: 0.03 });
    for (const s of [-1, 1]) {
      b.box(mint, s * 1.7, 6.06, z - 1.1, 1.7, 0.05, 0.14, { bevel: 0 });
      b.box(dark, s * 1.7, 6.12, z - 1.1, 2.0, 0.1, 0.26, { bevel: 0.02 });
    }
  }
  ductRun(b, { x0: -9, x1: 9, y: 5.5, z: 4.4, w: 0.62, h: 0.48, mat: paint, trim: dark, axis: 'x' });
  ductRun(b, { x0: -9, x1: 9, y: 5.5, z: -40.4, w: 0.62, h: 0.48, mat: paint, trim: dark, axis: 'x' });
  pipeBank(b, { x0: -9, x1: 9, y: 5.62, z: 1.2, count: 4, step: 0.26, radius: 0.11, mat: copper, trim: dark, flangeMat: steel });
  pipeBank(b, { x0: -9, x1: 9, y: 5.62, z: -22.2, count: 3, step: 0.24, radius: 0.1, mat: steel, trim: dark, flangeMat: copper });
  for (const side of [-1, 1]) {
    b.box(dark, side * 4.7, 5.72, -28, 0.44, 0.1, 84, { bevel: 0.02 });
    for (let z = 10; z > -70; z -= 3.6) {
      b.box(steel, side * 4.7, 5.8, z, 0.5, 0.05, 0.06, { bevel: 0 });
      b.cyl(dark, side * 4.7, 6.1, z, 0.018, 0.62, { segments: 6 });
    }
    for (let k = 0; k < 4; k++) b.pipe(rubber, [[side * 4.55 + k * 0.1, 5.78, 12], [side * 4.55 + k * 0.1, 5.78, -10], [side * 4.55 + k * 0.1, 5.78, -40], [side * 4.55 + k * 0.1, 5.78, -70]], 0.028, { segments: 8, radial: 6 });
  }

  // 侧壁设备：每个柱位一套线管 / 接线盒 / 壁灯 / 标牌
  for (let i = 0; i < BAYS; i++) {
    const z = Z0 - i * BAY;
    for (const side of [-1, 1]) {
      const x = side * 6.16;
      for (let k = 0; k < 3; k++) {
        b.rod(k === 1 ? copper : steel, [x, 0.35, z - 1.9 + k * 0.16], [x, 5.62, z - 1.9 + k * 0.16], 0.055, { segments: 8 });
      }
      for (let k = 0; k < 2; k++) {
        b.box(dark, x, 1.4 + k * 2.4, z - 1.86, 0.1, 0.12, 0.26, { bevel: 0.02 });
      }
      b.box(paint, x - side * 0.06, 2.5, z - 1.9, 0.26, 0.44, 0.3, { bevel: 0.03 });
      b.box(mint, x - side * 0.2, 2.5, z - 1.9, 0.04, 0.16, 0.2, { bevel: 0 });
      b.box(dark, x - side * 0.1, 3.7, z - 1.9, 0.16, 0.3, 0.1, { ry: 0, bevel: 0.02 });
      b.box(warm, x - side * 0.19, 3.7, z - 1.9, 0.04, 0.1, 0.08, { bevel: 0 });
    }
  }

  // 横向门架：给走廊做出层次
  for (const z of [-8.5, -22.5, -36.5, -50.5, -64.5]) {
    for (const side of [-1, 1]) {
      b.box(paint, side * 6.1, 2.7, z, 0.34, 5.4, 0.5, { bevel: 0.05 });
      b.box(dark, side * 6.1, 0.14, z, 0.7, 0.28, 0.86, { bevel: 0.03 });
      b.box(steel, side * 6.1, 4.2, z, 0.42, 0.5, 0.58, { bevel: 0.03 });
    }
    b.box(paint, 0, 5.35, z, 12.6, 0.5, 0.42, { bevel: 0.05 });
    b.box(dark, 0, 5.05, z, 12.9, 0.16, 0.56, { bevel: 0.03 });
    b.box(mint, 0, 4.92, z + 0.3, 2.4, 0.1, 0.06, { bevel: 0 });
    b.box(warm, 0, 5.62, z, 0.5, 0.16, 0.34, { bevel: 0.02 });
  }

  // 地面：线槽 / 格栅 / 警示条 / 杂物
  for (const side of [-1, 1]) {
    b.box(dark, side * 5.0, 0.035, -28, 0.5, 0.07, 84, { bevel: 0.02 });
    for (let z = 12; z > -70; z -= 2.2) b.box(steel, side * 5.0, 0.08, z, 0.56, 0.03, 0.14, { bevel: 0 });
  }
  for (let i = 0; i < BAYS; i++) {
    const z = Z0 - i * BAY;
    grate(b, { x: 0, z: z - 0.6, w: 2.2, d: 1.2, mat: steel, trim: dark, slats: 5 });
    for (const side of [-1, 1]) {
      b.box(paint, side * 3.5, 0.012, z - 2.2, 0.9, 0.024, 0.14, { bevel: 0 });
      b.box(paint, side * 3.5, 0.012, z - 2.62, 0.9, 0.024, 0.14, { bevel: 0 });
    }
  }
  for (const z of [2.6, -6.4, -20.6, -34.6, -48.6, -62.6]) {
    b.box(dark, 0, 0.014, z, 8.4, 0.028, 0.5, { bevel: 0 });
    for (let k = 0; k < 7; k++) b.box(copper, -3.6 + k * 1.2, 0.03, z, 0.5, 0.02, 0.5, { ry: 0.7, bevel: 0 });
  }
  for (let i = 0; i < 12; i++) {
    const z = 10 - rand() * 78;
    const side = rand() > 0.5 ? 1 : -1;
    const x = side * (3.2 + rand() * 2.2);
    if (Math.abs(x) < 2.6 && z > -4) continue;
    const kind = i % 4;
    if (kind === 0) cart(b, { x, z, yaw: rand() * TAU, body: paint, trim: dark, rubber, plate: copper });
    else if (kind === 1) crate(b, { x, z, w: 0.8 + rand() * 0.4, h: 0.6 + rand() * 0.3, d: 0.7, yaw: rand() * TAU, body: paint, trim: dark, plate: copper });
    else if (kind === 2) spool(b, { x, z, radius: 0.5, width: 0.38, yaw: rand() * TAU, mat: dark, trim: steel, core: rubber });
    else barrel(b, { x, z, mat: paint, trim: dark });
  }
  fillClutter(b, {
    x0: -5.6, x1: 5.6, z0: -66, z1: 12, y: 0.01, seed: 121, density: 0.3,
    keepOut: [{ x: 0, z: 8.6, r: 3.4 }, { x: 0, z: 2.4, r: 2.6 }, { x: 0, z: -34, r: 5 }],
    palette: { steel: '#333c3d', paint: '#45595c', glow: '#8fe6c8' },
  });
}

// ---------------------------------------------------------------- relay-gallery 退信继电厅

function buildRelayGallery(b) {
  const rand = rng(1301);
  const steel = M.steel('#83918c');
  const dark = M.darkSteel('#2c3538');
  const paint = M.painted('#4a5a5e');
  const stone = M.concrete('#5a6663');
  const rubber = M.rubber('#171c1d');
  const copper = M.copper('#a86f42');
  const mint = M.glow('#8fe6c8', 1.1);
  const amber = M.glow('#ffb06a', 1.05);

  // 地面：环厅铺装 + 线槽 + 区域标线
  for (const [r, w, mat] of [[13.6, 0.3, stone], [9.4, 0.24, dark]]) {
    const n = Math.round(r * 2.6);
    const len = TAU * r / n - 0.14;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      b.box(mat, Math.sin(a) * r, 0.012, -10 - Math.cos(a) * r, len, 0.03, w, { ry: -a, bevel: 0 });
    }
  }
  for (const [x0, x1, z] of [[-13, 13, -6.5], [-13, 13, 1.5], [-12.5, 12.5, -12.0]]) {
    b.box(dark, (x0 + x1) / 2, 0.03, z, x1 - x0, 0.06, 0.4, { bevel: 0.02 });
    for (let x = x0 + 0.8; x < x1; x += 1.6) b.box(steel, x, 0.07, z, 0.5, 0.03, 0.44, { bevel: 0 });
  }
  for (let i = 0; i < 12; i++) {
    b.box(i % 2 ? copper : paint, -11 + i * 1.9, 0.014, 4.2, 0.8, 0.028, 0.16, { bevel: 0 });
  }

  // 后部高背柜墙（收口构图）
  for (let i = 0; i < 7; i++) {
    const x = 14.4 + (i % 2) * 1.5;
    const z = -17 + Math.floor(i / 2) * 4.6;
    cabinet(b, { x, z, yaw: -Math.PI / 2, w: 2.0, h: 3.2, d: 1.2, body: paint, trim: dark, screen: mint, lamp: amber, plate: copper });
  }
  for (let i = 0; i < 5; i++) {
    cabinet(b, { x: -11.6, z: -4 - i * 3.1, yaw: Math.PI / 2, w: 1.6, h: 2.6, d: 0.9, body: paint, trim: dark, screen: mint, lamp: amber, plate: copper });
  }

  // 中景继电柜列（人物锚点 5.35,-2.6 留空）
  for (let i = 0; i < 5; i++) {
    const x = 1.2 + i * 2.1;
    cabinet(b, { x, z: -14.4, yaw: 0, w: 1.7, h: 2.4, d: 0.85, body: paint, trim: dark, screen: mint, lamp: amber, plate: copper });
    b.box(dark, x, 2.52, -14.4, 1.8, 0.09, 0.95, { bevel: 0.02 });
  }
  for (let i = 0; i < 4; i++) {
    const x = -9.6 + i * 2.0;
    cabinet(b, { x, z: -10.4, yaw: 0.25, w: 1.6, h: 2.1, d: 0.8, body: paint, trim: dark, screen: mint, lamp: amber, plate: copper });
  }
  // 继电柜之间的线束与桥架
  for (let i = 0; i < 5; i++) {
    const x = 1.2 + i * 2.1;
    for (let k = 0; k < 4; k++) {
      b.pipe(rubber, [[x + 0.6, 2.6, -14.4], [x + 0.9, 3.2, -14.0], [x + 0.9, 3.6, -13.2], [x + 0.9, 3.6, -12.4]], 0.035, { segments: 10, radial: 6 });
    }
  }
  b.box(dark, 5.4, 3.7, -13.4, 12, 0.14, 0.5, { bevel: 0.03 });
  for (let x = 0; x <= 11; x += 1.6) b.box(steel, x, 3.8, -13.4, 0.06, 0.05, 0.56, { bevel: 0 });

  // 左侧墙：线管、爬梯、灯
  for (let z = 6; z > -28; z -= 2.6) {
    for (let k = 0; k < 3; k++) b.rod(k === 1 ? copper : steel, [-12.75, 0.3, z], [-12.75, 8.2, z], 0.05, { segments: 8 });
    b.box(paint, -12.66, 2.2, z, 0.3, 0.5, 0.34, { bevel: 0.03 });
    b.box(mint, -12.5, 2.2, z, 0.04, 0.18, 0.22, { bevel: 0 });
    b.box(dark, -12.7, 5.6, z, 0.22, 0.36, 0.12, { bevel: 0.02 });
    b.box(amber, -12.58, 5.6, z, 0.04, 0.12, 0.09, { bevel: 0 });
  }
  ladder(b, steel, -12.4, 0, -16.5, 8.0, 0.55, Math.PI / 2);

  // 顶部桥架与吊挂
  for (const z of [-17.5, -9.5, -1.5, 5.5]) {
    b.box(dark, 0, 7.4, z, 24, 0.12, 0.5, { bevel: 0.03 });
    for (let x = -11; x <= 11; x += 1.5) b.box(steel, x, 7.5, z, 0.06, 0.05, 0.56, { bevel: 0 });
    for (const x of [-9, 0, 9]) b.cyl(dark, x, 7.9, z, 0.022, 1.0, { segments: 6 });
  }
  for (let k = 0; k < 4; k++) {
    b.pipe(rubber, [[-11.8 + k * 0.12, 7.62, -18.4], [-11.8 + k * 0.12, 7.62, -6], [-11.8 + k * 0.12, 7.62, 6], [-11.8 + k * 0.12, 7.62, 12]], 0.032, { segments: 10, radial: 6 });
  }
  ductRun(b, { x0: -9, x1: 9, y: 6.9, z: -3.2, w: 0.6, h: 0.46, mat: paint, trim: dark, axis: 'x', hang: 0.7 });

  // 右侧结构墙：柱列 + 横梁 + 高窗，补住画面右上的空洞
  for (let z = 4; z > -26; z -= 3.4) {
    b.box(paint, 16.4, 4.3, z, 0.5, 8.6, 0.6, { bevel: 0.05 });
    b.box(dark, 16.4, 0.16, z, 0.9, 0.32, 1.0, { bevel: 0.03 });
    b.box(stone, 16.4, 7.0, z, 0.66, 0.7, 0.76, { bevel: 0.04 });
    b.box(amber, 16.05, 3.1, z, 0.05, 0.34, 0.42, { bevel: 0 });
  }
  for (const y of [2.4, 5.2, 7.9]) {
    b.box(dark, 16.4, y, -11, 0.56, 0.34, 30, { bevel: 0.03 });
    for (let z = 3; z > -25; z -= 2.2) b.box(steel, 16.4, y + 0.2, z, 0.62, 0.05, 0.12, { bevel: 0 });
  }
  for (const z of [-2.0, -11.0, -20.0]) {
    b.box(paint, 8.5, 8.5, z, 16.5, 0.6, 0.7, { bevel: 0.05 });
    b.box(dark, 8.5, 8.2, z, 16.8, 0.18, 0.86, { bevel: 0.03 });
    for (const x of [1.5, 8.5, 15.5]) b.cyl(dark, x, 8.9, z, 0.05, 0.8, { segments: 6 });
  }
  // 后墙之上与右侧远处的体量
  for (const [x, z, w, d, h] of [[-6, -25, 7.0, 4.0, 7.5], [4, -27, 5.0, 4.0, 6.0], [11.5, -24, 4.2, 4.2, 8.6]]) {
    b.box(paint, x, h / 2, z, w, h, d, { bevel: 0.08 });
    b.box(dark, x, h + 0.25, z, w + 0.4, 0.5, d + 0.4, { bevel: 0.06 });
    for (let k = 0; k < 3; k++) b.box(dark, x + (k - 1) * w * 0.28, h + 0.8, z, w * 0.22, 0.6, d * 0.6, { bevel: 0.05 });
    for (let k = 0; k < 3; k++) b.box(amber, x - w * 0.3 + k * w * 0.3, h * 0.66, z + d / 2 + 0.03, 0.5, 0.24, 0.05, { bevel: 0 });
  }

  // 地面设备岛与杂物
  const spots = [[-8.2, 2.6], [12.4, 3.4], [-6.0, -3.4], [9.8, -8.6], [-11.5, -14.0], [3.4, -8.2]];
  spots.forEach(([x, z], i) => {
    if (Math.hypot(x - 5.35, z + 2.6) < 3.2) return;
    const kind = i % 3;
    if (kind === 0) {
      b.box(dark, x, 0.16, z, 2.2, 0.32, 1.3, { ry: 0.2 * i, bevel: 0.04 });
      b.cyl(steel, x, 0.95, z, 0.55, 1.4, { segments: 16 });
      b.cyl(dark, x, 1.68, z, 0.6, 0.12, { segments: 16 });
      b.cyl(copper, x, 1.9, z, 0.16, 0.36, { segments: 10 });
      for (let k = 0; k < 5; k++) {
        const a = k * TAU / 5;
        b.box(paint, x + Math.cos(a) * 0.66, 0.95, z + Math.sin(a) * 0.66, 0.1, 1.0, 0.5, { ry: -a, bevel: 0.02 });
      }
    } else if (kind === 1) {
      cart(b, { x, z, yaw: 0.3 * i, body: paint, trim: dark, rubber, plate: copper });
      crate(b, { x: x + 1.1, z: z + 0.3, w: 0.9, h: 0.7, d: 0.75, yaw: 0.4, body: paint, trim: dark, plate: copper });
      spool(b, { x: x - 0.2, z: z - 1.2, radius: 0.5, width: 0.4, yaw: 0.2, mat: dark, trim: steel, core: rubber });
    } else {
      for (let k = 0; k < 3; k++) b.cyl(k % 2 ? paint : steel, x + (k - 1) * 0.36, 0.75, z, 0.16, 1.4, { segments: 12 });
      b.box(dark, x, 0.12, z, 1.5, 0.24, 0.5, { bevel: 0.03 });
      b.box(dark, x, 1.2, z, 1.5, 0.06, 0.44, { bevel: 0.02 });
    }
  });
  for (let i = 0; i < 14; i++) {
    const x = -12 + rand() * 24, z = -18 + rand() * 26;
    if (Math.hypot(x - 5.35, z + 2.6) < 3.4) continue;
    if (z > 3.4) continue;
    const kind = i % 3;
    if (kind === 0) crate(b, { x, z, w: 0.75 + rand() * 0.5, h: 0.6 + rand() * 0.35, d: 0.7, yaw: rand() * TAU, body: paint, trim: dark, plate: copper });
    else if (kind === 1) barrel(b, { x, z, mat: paint, trim: dark });
    else spool(b, { x, z, radius: 0.44, width: 0.36, yaw: rand() * TAU, mat: dark, trim: steel, core: rubber });
  }
  fillClutter(b, {
    x0: -13, x1: 15, z0: -19, z1: 6, y: 0.01, seed: 131, density: 0.5,
    keepOut: [{ x: 5.35, z: -2.6, r: 3.6 }, { x: -4, z: 6.5, r: 3.4 }, { x: 7.25, z: -5.43, r: 3.2 }],
    palette: { steel: '#323b3d', paint: '#4c5b5d', glow: '#8fe6c8' },
  });
}

// ---------------------------------------------------------------- rebuild-4 消除环门

function buildDeletionGate(b) {
  const rand = rng(1401);
  const steel = M.steel('#94867e');
  const dark = M.darkSteel('#332c30');
  const paint = M.painted('#5b4a48');
  const rust = M.painted('#8a5a42');
  const stone = M.concrete('#6b5a54');
  const rubber = M.rubber('#191516');
  const copper = M.copper('#b0753f');
  const amber = M.glow('#ff9a5c', 1.1);
  const cool = M.glow('#9fd8c8', 1.0);

  // 地面：环门周围的放射分区与设备基础
  for (let i = 0; i < 36; i++) {
    const a = i * TAU / 36;
    const r = 6.6;
    b.box(i % 3 ? stone : paint, 1.5 + Math.sin(a) * r, 0.012, -15 - Math.cos(a) * r, 1.0, 0.03, 0.22, { ry: -a, bevel: 0 });
  }
  for (const [r, mat] of [[5.3, paint], [9.2, stone]]) {
    const n = Math.round(r * 3);
    const len = TAU * r / n - 0.16;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      b.box(mat, 1.5 + Math.sin(a) * r, 0.014, -15 - Math.cos(a) * r, len, 0.03, 0.3, { ry: -a, bevel: 0 });
    }
  }
  for (let i = 0; i < 6; i++) {
    b.box(dark, -20 + i * 7.4, 0.03, -15, 0.6, 0.06, 52, { bevel: 0.02 });
    for (let z = 4; z > -38; z -= 3.4) b.box(steel, -20 + i * 7.4, 0.07, z, 0.66, 0.03, 0.12, { bevel: 0 });
  }
  for (let z = 3; z > -38; z -= 4.2) {
    b.box(paint, 0, 0.014, z, 40, 0.028, 0.12, { bevel: 0 });
  }

  // 左右两列变压器机组
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * (15.2 + (i % 2) * 3.4);
      const z = 2.5 - Math.floor(i / 2) * 8.4 - (i % 2) * 3.2;
      b.box(dark, x, 0.2, z, 3.4, 0.4, 2.6, { ry: 0.06 * i, bevel: 0.05 });
      b.box(paint, x, 1.9, z, 3.0, 2.6, 2.2, { bevel: 0.07 });
      for (let k = 0; k < 5; k++) {
        b.box(dark, x + side * 1.55, 1.9, z - 0.9 + k * 0.42, 0.16, 2.1, 0.09, { bevel: 0 });
      }
      for (const dz of [-0.7, 0.7]) {
        b.cyl(copper, x, 3.5, z + dz, 0.24, 0.9, { segments: 14 });
        for (let k = 0; k < 4; k++) {
          b.cyl(rust, x, 3.75 + k * 0.16, z + dz, 0.38, 0.07, { segments: 16 });
        }
        b.cyl(dark, x, 4.28, z + dz, 0.16, 0.16, { segments: 12 });
      }
      b.box(rust, x, 1.4, z + side * 1.12, 1.1, 0.7, 0.06, { bevel: 0.02 });
      b.box(cool, x - 0.3, 2.6, z + side * 1.13, 0.4, 0.22, 0.04, { bevel: 0 });
      b.rod(steel, [x + side * 1.2, 4.3, z], [x + side * 2.4, 4.3, z], 0.06, { segments: 8 });
    }
  }

  // 环门基座周围的设备：控制柜、阀组、气瓶架（避开人物锚点 -3.4,-8）
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const x = 1.5 + Math.sin(a) * 7.8, z = -15 - Math.cos(a) * 7.8;
    cabinet(b, { x, z, yaw: -a, w: 1.4, h: 2.2, d: 0.8, body: paint, trim: dark, screen: cool, lamp: amber, plate: copper });
    b.cyl(steel, x + Math.cos(a) * 1.2, 0.55, z - Math.sin(a) * 1.2, 0.28, 1.1, { segments: 14 });
    b.cyl(dark, x + Math.cos(a) * 1.2, 1.16, z - Math.sin(a) * 1.2, 0.32, 0.12, { segments: 14 });
    b.cyl(copper, x + Math.cos(a) * 1.2, 1.32, z - Math.sin(a) * 1.2, 0.14, 0.2, { segments: 10 });
  }

  // 后墙管道与走道
  for (const y of [1.6, 3.4, 5.2, 7.0]) {
    b.rod(steel, [-12.4, y, -25.3], [16.8, y, -25.3], 0.12, { segments: 10 });
    for (let x = -11; x < 17; x += 3.6) {
      b.box(dark, x, y, -25.1, 0.12, 0.26, 0.12, { bevel: 0.02 });
      if ((x + 12) % 7.2 < 0.1) flange(b, dark, steel, x, y, -25.3, 0.22, 0.1, 8, 'x');
    }
  }
  ductRun(b, { x0: -12.4, x1: 16.8, y: 8.3, z: -25.0, w: 0.7, h: 0.55, mat: paint, trim: dark, axis: 'x' });
  b.box(dark, 2.0, 4.6, -24.4, 29, 0.14, 1.1, { bevel: 0.03 });
  for (let x = -11; x <= 16; x += 1.6) b.box(steel, x, 4.7, -24.4, 0.06, 0.05, 1.0, { bevel: 0 });
  railing(b, steel, -11, -23.9, 16, -23.9, 4.68, 1.05, 1.8);
  for (const x of [-8, -1, 6, 13]) {
    b.box(paint, x, 8.9, -25.0, 1.4, 0.7, 0.7, { bevel: 0.06 });
    b.box(amber, x, 8.5, -24.6, 0.8, 0.1, 0.1, { bevel: 0 });
  }

  // 顶部吊车
  truss(b, { x0: -21, x1: 21, y: 10.2, z: -11.5, depth: 1.1, width: 0.8, mat: steel, trim: dark, axis: 'x' });
  for (const x of [-18, 0, 18]) b.box(dark, x, 10.9, -11.5, 0.4, 1.4, 0.4, { bevel: 0.04 });
  b.box(paint, 4.5, 9.4, -11.5, 2.2, 1.0, 1.6, { bevel: 0.06 });
  b.rod(steel, [4.5, 8.9, -11.5], [4.5, 5.4, -11.5], 0.05, { segments: 8 });
  b.box(dark, 4.5, 5.2, -11.5, 0.8, 0.5, 0.6, { bevel: 0.05 });

  // 左侧中场设备列：补住环门左边的空地
  for (let i = 0; i < 4; i++) {
    const x = -13.5 - (i % 2) * 3.0;
    const z = -4.5 - i * 5.6;
    b.box(dark, x, 0.2, z, 2.8, 0.4, 2.2, { ry: 0.1 * i, bevel: 0.05 });
    b.box(paint, x, 1.7, z, 2.4, 2.6, 1.8, { bevel: 0.07 });
    for (let k = 0; k < 4; k++) b.box(rust, x + 1.22, 1.7, z - 0.6 + k * 0.4, 0.12, 1.8, 0.16, { bevel: 0.02 });
    b.cyl(copper, x - 0.4, 3.2, z, 0.2, 0.7, { segments: 12 });
    b.cyl(dark, x - 0.4, 3.62, z, 0.26, 0.14, { segments: 12 });
    b.box(cool, x + 0.5, 2.4, z + 0.92, 0.42, 0.22, 0.04, { bevel: 0 });
    b.rod(steel, [x - 0.9, 3.5, z], [x - 0.9, 5.2, z], 0.05, { segments: 8 });
    b.box(dark, x - 0.9, 5.3, z, 0.6, 0.2, 0.6, { bevel: 0.04 });
  }
  // 远景体量：后墙之外的塔群与烟囱
  for (const [x, z, w, d, h] of [[-17, -30, 6.0, 5.0, 15.0], [-9, -34, 4.6, 4.6, 11.0], [0, -31, 5.4, 4.4, 13.5], [8, -35, 4.4, 4.4, 17.0], [17, -29, 5.8, 4.6, 12.0], [-24, -27, 5.0, 4.4, 9.5]]) {
    b.box(paint, x, h / 2, z, w, h, d, { bevel: 0.1 });
    b.box(dark, x, h + 0.3, z, w + 0.5, 0.6, d + 0.5, { bevel: 0.08 });
    for (let k = 0; k < 3; k++) b.box(dark, x + (k - 1) * w * 0.28, h + 0.95, z, w * 0.22, 0.7, d * 0.6, { bevel: 0.05 });
    b.cyl(steel, x + w * 0.22, h + 1.8, z, 0.55, 3.0, { segments: 12 });
    for (let k = 0; k < 3; k++) b.box(amber, x - w * 0.3 + k * w * 0.3, h * 0.68, z + d / 2 + 0.03, 0.5, 0.26, 0.05, { bevel: 0 });
  }

  // 灯塔
  for (const [x, z] of [[-8.5, 2.5], [9.5, -1.0], [-4.5, -20.5], [16.5, -18.0], [-17.5, -14.0]]) {
    lightStand(b, { x, z, height: 5.2, yaw: Math.atan2(1.5 - x, -15 - z), pole: dark, glow: amber, trim: steel });
  }

  // 杂物与作业现场
  for (let i = 0; i < 16; i++) {
    const x = -20 + rand() * 40, z = 2 - rand() * 26;
    if (Math.hypot(x + 3.4, z + 8) < 3.2) continue;
    if (Math.hypot(x - 1.5, z + 15) < 6.5) continue;
    const kind = i % 4;
    if (kind === 0) cart(b, { x, z, yaw: rand() * TAU, body: paint, trim: dark, rubber, plate: copper });
    else if (kind === 1) crate(b, { x, z, w: 0.9 + rand() * 0.5, h: 0.7 + rand() * 0.4, d: 0.8, yaw: rand() * TAU, body: paint, trim: dark, plate: copper });
    else if (kind === 2) barrel(b, { x, z, mat: rust, trim: dark });
    else {
      for (let k = 0; k < 3; k++) b.cyl(k % 2 ? paint : steel, x + (k - 1) * 0.34, 0.72, z, 0.15, 1.35, { segments: 10 });
      b.box(dark, x, 0.11, z, 1.5, 0.22, 0.5, { bevel: 0.03 });
    }
  }
  fillClutter(b, {
    x0: -21, x1: 21, z0: -24, z1: 6, y: 0.01, seed: 141, density: 0.4,
    keepOut: [{ x: -3.4, z: -8, r: 3.2 }, { x: 1.5, z: -15, r: 6.4 }, { x: -9, z: 5.4, r: 3.4 }],
    palette: { steel: '#3a3033', paint: '#5e4a48', glow: '#ff9a5c' },
  });
}

// ---------------------------------------------------------------- rebuild-5 弯月声学阵列

function buildAcousticArray(b) {
  const rand = rng(1501);
  const steel = M.steel('#9b8e9c');
  const dark = M.darkSteel('#332c3a');
  const paint = M.painted('#5a4a5c');
  const velvet = M.painted('#7a5568');
  const stone = M.concrete('#6a5d68');
  const rubber = M.rubber('#191519');
  const copper = M.copper('#b0753f');
  const lilac = M.glow('#e2b6f0', 1.05);
  const warm = M.glow('#ffb98f', 1.0);

  // 舞台：环门喇叭正下方
  const SX = 2.4, SZ = -9.4;
  b.box(dark, SX, 0.22, SZ, 10.4, 0.44, 6.4, { bevel: 0.06 });
  b.box(velvet, SX, 0.46, SZ, 9.8, 0.06, 5.9, { bevel: 0.02 });
  b.box(stone, SX, 0.24, SZ + 3.4, 10.6, 0.5, 0.5, { bevel: 0.05 });
  for (let i = 0; i < 9; i++) {
    b.box(lilac, SX - 4.2 + i * 1.05, 0.5, SZ + 3.3, 0.5, 0.05, 0.1, { bevel: 0 });
  }
  for (const s of [-1, 1]) {
    b.box(stone, SX + s * 2.8, 0.12, SZ + 4.4, 2.6, 0.24, 1.2, { bevel: 0.04 });
    b.box(stone, SX + s * 2.8, 0.24, SZ + 5.0, 2.6, 0.24, 0.6, { bevel: 0.04 });
  }

  // 大喇叭的支撑塔架
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = SX + sx * 4.1, z = SZ - 4.6 + sz * 4.1;
    b.box(dark, x, 3.1, z, 0.34, 6.2, 0.34, { bevel: 0.04 });
    b.box(stone, x, 0.16, z, 0.8, 0.32, 0.8, { bevel: 0.04 });
  }
  truss(b, { x0: SX - 4.4, x1: SX + 4.4, y: 6.3, z: SZ - 4.6, depth: 0.7, width: 0.5, mat: steel, trim: dark, axis: 'x' });
  truss(b, { x0: SX - 4.4, x1: SX + 4.4, y: 6.3, z: SZ + 4.6, depth: 0.7, width: 0.5, mat: steel, trim: dark, axis: 'x' });
  for (const sx of [-1, 1]) {
    b.rod(steel, [SX + sx * 4.1, 6.3, SZ - 4.6], [SX + sx * 4.1, 6.3, SZ + 4.6], 0.05, { segments: 8 });
    b.rod(steel, [SX + sx * 4.1, 6.3, SZ + 4.6], [SX + sx * 1.0, 5.4, SZ + 0.6], 0.045, { segments: 8 });
  }
  // 副喇叭：开口锥体，喇叭口朝向观众席（+Z）
  for (const [x, z] of [[SX - 8.4, SZ - 5.2], [SX + 8.4, SZ - 5.2], [SX - 8.4, SZ + 5.2], [SX + 8.4, SZ + 5.2]]) {
    b.cyl(steel, x, 3.2, z - 0.2, 0.22, 1.6, { segments: 14 });
    b.cyl(dark, x, 4.1, z, 0.3, 2.0, { rx: Math.PI / 2, segments: 20, radiusTop: 1.25, open: true });
    b.cyl(copper, x, 4.1, z + 0.95, 1.3, 0.12, { rx: Math.PI / 2, segments: 22, open: true });
    b.cyl(dark, x, 4.1, z - 0.98, 0.32, 0.12, { rx: Math.PI / 2, segments: 14 });
    b.box(dark, x, 0.12, z - 0.2, 1.1, 0.24, 1.1, { bevel: 0.03 });
  }

  // 内圈声学板列：只放在 z < -14，避免挡住镜头与人物锚点
  for (let i = 0; i < 12; i++) {
    const z = -14.5 - i * 2.6;
    for (const side of [-1, 1]) {
      const x = side * 5.7;
      b.box(paint, x, 3.6, z, 0.9, 7.2, 0.24, { ry: side * 0.05, bevel: 0.05 });
      b.box(dark, x + side * 0.34, 3.6, z, 0.22, 6.6, 0.06, { ry: side * 0.05, bevel: 0.01 });
      b.box(lilac, x + side * 0.38, 0.5, z, 0.06, 0.05, 0.5, { bevel: 0 });
    }
  }

  // 观众席：条凳与座椅
  for (let row = 0; row < 5; row++) {
    const z = 3.4 - row * 1.9;
    for (const side of [-1, 1]) {
      const x = side * (8.6 + row * 0.5);
      b.box(velvet, x, 0.48, z, 1.5, 0.12, 0.62, { bevel: 0.04 });
      b.box(dark, x, 0.74, z - 0.28, 1.42, 0.5, 0.1, { bevel: 0.03 });
      for (const s of [-1, 1]) b.box(steel, x + s * 0.6, 0.24, z, 0.1, 0.48, 0.5, { bevel: 0.02 });
      b.box(paint, x, 0.9, z + 0.1, 1.4, 0.06, 0.4, { bevel: 0.01 });
    }
  }

  // 侧廊设备：音柜 / 琴体 / 储架
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = side * (11.5 + (i % 3) * 1.9);
      const z = -6 - i * 5.4;
      const kind = i % 3;
      if (kind === 0) {
        cabinet(b, { x, z, yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2, w: 1.8, h: 2.6, d: 1.0, body: paint, trim: dark, screen: lilac, lamp: warm, plate: copper });
      } else if (kind === 1) {
        b.box(dark, x, 1.5, z, 2.2, 3.0, 1.3, { bevel: 0.06 });
        b.box(velvet, x, 3.05, z, 2.3, 0.12, 1.4, { bevel: 0.02 });
        for (let k = 0; k < 5; k++) b.box(stone, x + side * 1.05, 0.9 + k * 0.5, z, 0.1, 0.36, 1.0, { bevel: 0.02 });
        b.cyl(copper, x, 3.4, z, 0.2, 0.5, { segments: 12 });
      } else {
        b.box(dark, x, 0.18, z, 2.6, 0.36, 1.2, { bevel: 0.04 });
        for (let k = 0; k < 4; k++) b.cyl(k % 2 ? steel : copper, x - 0.8 + k * 0.55, 1.2, z, 0.17, 1.7, { segments: 12 });
        b.box(dark, x, 0.42, z, 2.7, 0.14, 1.3, { bevel: 0.03 });
      }
    }
  }

  // 远处延伸的声学板列，制造纵深
  for (let i = 0; i < 12; i++) {
    const z = -40 - i * 2.5;
    for (const side of [-1, 1]) {
      const x = side * (6.9 + Math.sin(i * 0.5) * 0.8);
      b.box(paint, x, 4.2, z, 1.1, 8.4, 0.28, { ry: side * 0.22, bevel: 0.05 });
      b.box(dark, x + side * 0.3, 4.2, z, 0.2, 7.6, 0.06, { ry: side * 0.22, bevel: 0.01 });
      b.box(lilac, x + side * 0.36, 0.55, z, 0.06, 0.05, 0.5, { bevel: 0 });
    }
  }

  // 顶部悬吊吸音板
  for (let i = 0; i < 9; i++) {
    const z = -4 - i * 4.4;
    for (const side of [-1, 1]) {
      const x = side * 3.4;
      tilted(b, velvet, x, 6.6, z, 3.0, 0.14, 2.2, { yaw: side * 0.2, pitch: 0.32, bevel: 0.04 });
      b.cyl(dark, x, 7.6, z, 0.016, 1.8, { segments: 6 });
    }
  }
  // 顶部灯架网格：补住画面上方的大片空天
  for (const z of [-16.5, -24.5, -32.5]) {
    truss(b, { x0: -15, x1: 15, y: 9.4, z, depth: 0.7, width: 0.5, mat: steel, trim: dark, axis: 'x' });
    for (const x of [-11, -4, 3, 10]) {
      b.cyl(dark, x, 10.1, z, 0.04, 1.4, { segments: 6 });
      b.box(dark, x, 8.9, z, 0.5, 0.3, 0.4, { bevel: 0.04 });
      b.box(warm, x, 8.7, z, 0.32, 0.05, 0.24, { bevel: 0 });
    }
  }
  for (const x of [-8, 0, 8]) {
    b.rod(steel, [x, 9.4, -36], [x, 9.4, -4], 0.05, { segments: 8 });
  }
  // 远处体量：声学厅尽头的背景
  for (const [x, z, w, d, h] of [[-12, -48, 5.0, 4.4, 9.0], [2, -52, 6.2, 4.6, 7.2], [12, -46, 4.6, 4.4, 10.4]]) {
    b.box(paint, x, h / 2, z, w, h, d, { bevel: 0.08 });
    b.box(dark, x, h + 0.25, z, w + 0.4, 0.5, d + 0.4, { bevel: 0.06 });
    for (let k = 0; k < 3; k++) b.box(lilac, x - w * 0.3 + k * w * 0.3, h * 0.62, z + d / 2 + 0.03, 0.55, 0.4, 0.05, { bevel: 0 });
  }

  // 地面：线槽、弧形月牙镶嵌、灯桩
  for (const r of [16.5, 19.5]) {
    const n = Math.round(r * 2.4);
    const len = TAU * r / n - 0.18;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      b.box(stone, Math.sin(a) * r, 0.012, -20 - Math.cos(a) * r, len, 0.03, 0.34, { ry: -a, bevel: 0 });
    }
  }
  for (let i = 0; i < 14; i++) {
    b.box(dark, -0.4, 0.03, 4 - i * 2.6, 0.5, 0.06, 2.2, { bevel: 0.02 });
  }
  for (const z of [4.5, -2.5, -9.5, -16.5, -23.5]) {
    for (const side of [-1, 1]) {
      b.cyl(dark, side * 1.9, 0.45, z, 0.09, 0.9, { segments: 10 });
      b.cyl(lilac, side * 1.9, 0.94, z, 0.12, 0.08, { segments: 10 });
      b.cyl(stone, side * 1.9, 0.06, z, 0.22, 0.12, { segments: 12 });
    }
  }

  // 器乐与杂物
  for (let i = 0; i < 14; i++) {
    const x = -12 + rand() * 24, z = 2 - rand() * 30;
    if (Math.hypot(x + 3.9, z + 11.6) < 3.0) continue;
    if (Math.hypot(x - SX, z - SZ) < 6.5) continue;
    const kind = i % 4;
    if (kind === 0) cart(b, { x, z, yaw: rand() * TAU, body: paint, trim: dark, rubber, plate: copper });
    else if (kind === 1) crate(b, { x, z, w: 0.85 + rand() * 0.5, h: 0.65 + rand() * 0.4, d: 0.75, yaw: rand() * TAU, body: paint, trim: dark, plate: copper });
    else if (kind === 2) spool(b, { x, z, radius: 0.46, width: 0.38, yaw: rand() * TAU, mat: dark, trim: steel, core: rubber });
    else {
      b.cyl(steel, x, 0.6, z, 0.03, 1.2, { segments: 8 });
      b.cyl(dark, x, 1.2, z, 0.22, 0.05, { segments: 12, radiusTop: 0.08 });
      b.cyl(dark, x, 0.04, z, 0.2, 0.08, { segments: 12 });
    }
  }
  fillClutter(b, {
    x0: -19, x1: 19, z0: -50, z1: 8, y: 0.01, seed: 151, density: 0.5,
    keepOut: [{ x: -3.9, z: -11.6, r: 3.2 }, { x: SX, z: SZ, r: 7.2 }, { x: 6.3, z: 6.8, r: 3.6 }],
    palette: { steel: '#3a3240', paint: '#5c4d5e', glow: '#e2b6f0' },
  });
}

// ---------------------------------------------------------------- rebuild-6 挤压谷

function buildChasm(b) {
  const rand = rng(1601);
  const steel = M.steel('#94808a');
  const dark = M.darkSteel('#342a33');
  const paint = M.painted('#5e4550');
  const stone = M.concrete('#6d5560');
  const rust = M.painted('#8a5140');
  const rubber = M.rubber('#191317');
  const copper = M.copper('#b0753f');
  const warn = M.glow('#ff8f74', 1.1);
  const cool = M.glow('#9fd0d8', 0.9);
  const palette = {
    road: '#3a2c38', kerb: '#6a5460', mark: '#cbb8b0', wallA: '#5d4453', wallB: '#6b4a5c', wallC: '#4a3a52',
    trim: '#2b2430', window: '#ffb694', lamp: '#ffb08f', boxA: '#7b3f38', boxB: '#35566a', boxC: '#6b6f52', crate: '#5b4a56',
  };

  // —— 谷底废城：两侧用 fillCity 把地面铺满（保持纯时间求值）
  fillCity(b, { x0: -30, x1: -9.5, z0: -46, z1: 2, y: -1.6, seed: 161, density: 0.8, keepOut: [{ x: 0, z: 0, r: 9 }], roadStep: 15, blockHeight: [3, 9], palette });
  fillCity(b, { x0: 9.5, x1: 30, z0: -46, z1: 2, y: -1.6, seed: 162, density: 0.8, keepOut: [{ x: 0, z: 0, r: 9 }], roadStep: 15, blockHeight: [3, 9], palette });

  // —— 栈道面：格栅、警示条、铆接板、线缆
  for (let z = 7; z > -118; z -= 4) {
    b.box(dark, 0, -0.05, z, 5.0, 0.06, 1.9, { bevel: 0 });
    for (let k = -2; k <= 2; k++) b.box(steel, k * 0.95, -0.01, z, 0.08, 0.04, 1.84, { bevel: 0 });
    if (((z | 0) % 8) === 0) {
      b.box(paint, 0, -0.015, z + 0.8, 4.6, 0.05, 0.16, { bevel: 0 });
      for (const side of [-1, 1]) b.cyl(steel, side * 2.5, -0.02, z + 0.8, 0.06, 0.08, { segments: 8 });
    }
    if (((z | 0) % 16) === 0) {
      grate(b, { x: 0, y: 0.0, z: z - 1.6, w: 1.6, d: 1.0, mat: steel, trim: dark, slats: 5 });
    }
  }
  for (const side of [-1, 1]) {
    b.box(dark, side * 2.25, -0.02, -56, 0.34, 0.06, 126, { bevel: 0.02 });
    for (let z = 6; z > -118; z -= 3.2) b.box(steel, side * 2.25, 0.01, z, 0.4, 0.03, 0.1, { bevel: 0 });
    for (let z = 5; z > -118; z -= 8) {
      b.box(paint, side * 2.72, 0.28, z, 0.16, 0.5, 0.16, { bevel: 0.02 });
      b.box(warn, side * 2.72, 0.62, z, 0.08, 0.16, 0.16, { bevel: 0 });
    }
  }

  // —— 栈道下方管束与支吊架
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      b.rod(k === 1 ? copper : steel, [side * (2.0 + k * 0.28), -0.75, 7], [side * (2.0 + k * 0.28), -0.75, -118], 0.13, { segments: 10 });
    }
    for (let z = 6; z > -118; z -= 8) {
      b.box(dark, side * 2.35, -0.62, z, 0.7, 0.14, 0.12, { bevel: 0.02 });
      b.box(steel, side * 2.35, -0.5, z, 0.1, 0.3, 0.1, { bevel: 0.02 });
    }
  }

  // —— 谷壁上的残破格构塔架
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = 2 - i * 17.5;
      const x = side * (10.5 + (i % 3) * 2.2);
      const h = 6.0 + (i % 4) * 2.6;
      for (const sx of [-1, 1]) {
        b.rod(steel, [x + sx * 0.55, -1.4, z], [x + sx * 0.55, h - 1.4, z], 0.1, { segments: 8 });
      }
      for (let k = 0; k < 4; k++) {
        const y = -1.0 + k * (h / 4);
        b.rod(steel, [x - 0.55, y, z], [x + 0.55, y, z], 0.06, { segments: 6 });
        if (k < 3) b.rod(dark, [x - 0.55, y, z], [x + 0.55, y + h / 4, z], 0.05, { segments: 6 });
      }
      b.box(stone, x, h - 1.3, z, 1.5, 0.24, 1.5, { bevel: 0.05 });
      b.box(warn, x + side * 0.6, h - 2.2, z, 0.06, 0.24, 0.24, { bevel: 0 });
      b.rod(rust, [x, h - 1.2, z], [x + side * 1.6, h + 0.6, z], 0.06, { segments: 6 });
    }
    // 沿谷壁的输料管道
    for (let k = 0; k < 3; k++) {
      b.rod(k === 1 ? rust : steel, [side * 10.4, -0.4 + k * 0.42, 8], [side * 10.4, -0.4 + k * 0.42, -118], 0.12, { segments: 12 });
    }
    for (let z = 6; z > -118; z -= 8) {
      b.box(dark, side * 10.4, -1.4, z, 0.9, 1.6, 0.22, { bevel: 0.04 });
      b.box(steel, side * 10.4, 0.62, z, 0.26, 0.18, 0.26, { bevel: 0.03 });
    }
  }

  // —— 跨谷悬索与断裂桥段
  for (let i = 0; i < 5; i++) {
    const z = -12 - i * 22;
    const sag = 1.2 + (i % 3) * 0.45;
    b.pipe(dark, [[-9, 6.2, z], [-4.5, 6.2 - sag, z + 1.2], [0, 6.2 - sag * 1.6, z + 2.0], [4.5, 6.2 - sag, z + 1.2], [9, 6.2, z]], 0.035, { segments: 22, radial: 6 });
    for (const side of [-1, 1]) {
      b.cyl(steel, side * 9, 6.6, z, 0.13, 1.4, { segments: 12 });
      b.cyl(dark, side * 9, 7.35, z, 0.18, 0.14, { segments: 12 });
      b.cyl(copper, side * 8.6, 6.0, z, 0.11, 0.26, { segments: 10 });
    }
  }

  // —— 栈道上的设备箱（避开闸门区与人物锚点）
  for (let i = 0; i < 14; i++) {
    const z = 5 - i * 8.8;
    const side = i % 2 ? 1 : -1;
    if (z > -12 && z < -8) continue;
    if (Math.hypot(side * 1.3 + 1.55, z + 10) < 3.2) continue;
    const x = side * 1.35;
    b.box(dark, x, 0.42, z, 0.9, 0.84, 0.7, { bevel: 0.04 });
    b.box(paint, x, 0.87, z, 0.96, 0.08, 0.76, { bevel: 0.02 });
    b.box(cool, x, 0.6, z + 0.36, 0.4, 0.2, 0.03, { bevel: 0 });
    b.box(rubber, x - side * 0.3, 0.5, z + 0.36, 0.12, 0.3, 0.03, { bevel: 0 });
    b.cyl(steel, x + 0.28, 0.98, z - 0.2, 0.05, 0.3, { segments: 8 });
  }
  for (let i = 0; i < 8; i++) {
    const z = 3 - i * 15;
    const side = i % 2 ? 1 : -1;
    b.cyl(rust, side * 2.0, 0.34, z, 0.16, 0.68, { segments: 12 });
    b.cyl(dark, side * 2.0, 0.72, z, 0.2, 0.08, { segments: 12 });
  }

  // —— 谷底远处的废墟天际线，撑住画面上方的空白
  for (const [x, z, w, d, h] of [[-17, -46, 6.0, 5.0, 18.0], [-6, -52, 5.0, 4.4, 14.0], [6, -48, 6.4, 5.0, 21.0], [17, -44, 5.4, 4.6, 16.0], [-28, -42, 5.6, 4.8, 13.0], [26, -50, 5.2, 4.6, 17.0]]) {
    b.box(paint, x, h / 2 - 1.6, z, w, h, d, { bevel: 0.1 });
    b.box(dark, x, h - 1.4, z, w + 0.5, 0.6, d + 0.5, { bevel: 0.08 });
    for (let k = 0; k < 3; k++) b.box(dark, x + (k - 1) * w * 0.28, h - 0.7, z, w * 0.22, 0.7, d * 0.6, { bevel: 0.05 });
    b.cyl(rust, x + w * 0.2, h - 0.4, z, 0.4, 2.2, { segments: 12 });
    for (let k = 0; k < 3; k++) b.box(warn, x - w * 0.3 + k * w * 0.3, h * 0.5 - 1.6, z + d / 2 + 0.03, 0.55, 0.28, 0.05, { bevel: 0 });
  }

  // —— 谷底碎屑
  fillClutter(b, {
    x0: -26, x1: 26, z0: -60, z1: 4, y: -1.5, seed: 163, density: 0.2,
    keepOut: [{ x: 0, z: 0, r: 7 }, { x: -1.55, z: -10, r: 3 }],
    palette: { steel: '#3a2e36', paint: '#5a4450', glow: '#ff8f74' },
  });
}

// ---------------------------------------------------------------- 分发

function build(scene, context) {
  const b = new Builder();
  let count = 0;
  const add = b.add.bind(b);
  b.add = (...args) => { count++; return add(...args); };

  switch (context.which) {
    case 'rebuild-1': buildRotunda(b); break;
    case 'corridor': buildCorridor(b); break;
    case 'relay-gallery': buildRelayGallery(b); break;
    case 'rebuild-4': buildDeletionGate(b); break;
    case 'rebuild-5': buildAcousticArray(b); break;
    case 'rebuild-6': buildChasm(b); break;
    default: break;
  }

  const group = b.build(scene, { name: 'V43 建模补强 · 第 1 组' });
  group.userData.parts = count;
  scene.userData.v43Dress1Parts = count;
  console.info('[v43-dress-1]', context.which, count);
  return { group, animate: null };
}
