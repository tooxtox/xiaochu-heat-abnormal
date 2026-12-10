// V43 建模补强 · 第 4 组
// 只允许修改本文件。契约：dress(scene, context) 每个场地只建一次（WeakMap），之后可逐帧微调。
// 建模用 v43_kit_3d.mjs 的 Builder / M / pbr；禁止 Math.random、Date、performance.now。
import { Builder, M, pbr, THREE, TAU, clamp, rng } from './v43_kit_3d.mjs';
import { fillCity, fillClutter } from './v43_city_fill.mjs';

const ROOMS = new Set(['rebuild-20','rebuild-21','rebuild-22']);
const built = new WeakMap();

export function dress(scene, context) {
  if (!ROOMS.has(context.which)) return;
  let state = built.get(scene);
  if (!state) { state = build(scene, context); built.set(scene, state); }
  state?.animate?.(context);
}

// 与 V40 布景同一套取样函数，保证补建件与原有挡墙 / 机柜 / 桅杆逐件对齐。
const salt = n => Math.sin(n * 117.171 + 7.299) * 25781.4837;
const sample = n => salt(n) - Math.floor(salt(n));

// 环形取点：与原场景一致（x = sin(a)·r, z = cy + cos(a)·r）
const ring = (cy, r, a) => [Math.sin(a) * r, cy + Math.cos(a) * r];
// 切向单位向量（局部 X 方向）
const tangent = a => [Math.cos(a), -Math.sin(a)];
// 径向单位向量（局部 Z 方向）
const radial = a => [Math.sin(a), Math.cos(a)];

const pieceCount = b => { let n = 0; for (const list of b.buckets.values()) n += list.length; return n; };

// ---------------------------------------------------------------- 通用零件

/** 沿轴向的螺栓圈。axis: 'x' | 'y' | 'z' */
function boltRing(b, mat, x, y, z, radius, count, size = 0.04, height = 0.06, axis = 'y') {
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count, c = Math.cos(a) * radius, s = Math.sin(a) * radius;
    if (axis === 'y') b.cyl(mat, x + c, y, z + s, size, height, { segments: 8 });
    else if (axis === 'z') b.cyl(mat, x + c, y + s, z, size, height, { rx: Math.PI / 2, segments: 8 });
    else b.cyl(mat, x, y + c, z + s, size, height, { rz: Math.PI / 2, segments: 8 });
  }
}

/** 法兰盘：盘体 + 螺栓圈 */
function flange(b, disc, bolt, x, y, z, radius, thickness, count, axis = 'z') {
  const opts = axis === 'z' ? { rx: Math.PI / 2 } : axis === 'x' ? { rz: Math.PI / 2 } : {};
  b.cyl(disc, x, y, z, radius, thickness, { ...opts, segments: 24 });
  boltRing(b, bolt, x, y, z, radius * 0.84, count, Math.min(0.05, radius * 0.17), thickness + 0.07, axis);
}

/** 水平走向的方梁：local Z 顺着走向，width 横向、height 竖向 */
function runX(b, mat, a, c, w, h, bevel = 0.02) {
  const dx = c[0] - a[0], dz = c[2] - a[2], len = Math.hypot(dx, dz);
  if (len < 1e-4) return;
  b.box(mat, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, w, h, len, { ry: Math.atan2(dx, dz), bevel });
}

/** 栏杆：立柱 + 上下横杆 + 踢脚板 */
function railing(b, mat, toeMat, a, c, y, { height = 1.05, gap = 1.7, rail = 0.05, toe = true } = {}) {
  const dx = c[0] - a[0], dz = c[2] - a[2], len = Math.hypot(dx, dz);
  if (len < 1e-4) return;
  const n = Math.max(2, Math.round(len / gap));
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = a[0] + dx * t, pz = a[2] + dz * t;
    b.cyl(mat, px, y + height / 2, pz, 0.035, height, { segments: 8 });
    b.box(mat, px, y + 0.025, pz, 0.17, 0.05, 0.17, { bevel: 0.01 });
  }
  b.rod(mat, [a[0], y + height, a[2]], [c[0], y + height, c[2]], rail, { segments: 8 });
  b.rod(mat, [a[0], y + height * 0.55, a[2]], [c[0], y + height * 0.55, c[2]], rail * 0.8, { segments: 8 });
  if (toe) runX(b, toeMat, [a[0], y + 0.08, a[2]], [c[0], y + 0.08, c[2]], 0.04, 0.16, 0.01);
}

/** 格栅板：边框 + 横条 */
function grating(b, frameMat, barMat, x, y, z, w, d, bars = 7) {
  b.box(frameMat, x, y, z, w, 0.07, d, { bevel: 0.02 });
  for (let i = 1; i < bars; i++) {
    const t = i / bars - 0.5;
    b.box(barMat, x, y + 0.05, z + t * d, w * 0.92, 0.03, d / bars * 0.5, { bevel: 0 });
  }
}

/** 阀门：阀体 + 阀盖 + 手轮 + 轮辐 */
function valve(b, bodyMat, wheelMat, x, y, z, size = 0.3) {
  b.cyl(bodyMat, x, y, z, size, size * 1.05, { segments: 16 });
  b.cyl(bodyMat, x, y + size * 0.72, z, size * 0.44, size * 0.46, { segments: 12 });
  b.cyl(wheelMat, x, y + size * 1.02, z, size * 0.74, 0.05, { segments: 18 });
  b.cyl(wheelMat, x, y + size * 1.02, z, size * 0.22, 0.09, { segments: 8 });
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4;
    b.box(wheelMat, x + Math.cos(a) * size * 0.37, y + size * 1.02, z + Math.sin(a) * size * 0.37, size * 0.72, 0.04, 0.05, { ry: a, bevel: 0 });
  }
}

/** 线缆束：若干根管并行 */
function cableBundle(b, mat, points, count = 4, radius = 0.035, spread = 0.085) {
  for (let i = 0; i < count; i++) {
    const off = (i - (count - 1) / 2) * spread;
    b.pipe(mat, points.map(p => [p[0] + off, p[1], p[2] + off * 0.55]), radius, { segments: Math.max(6, points.length * 5), radial: 6 });
  }
}

/** 带屏控制柜 */
function controlCabinet(b, body, dark, screenMat, plateMat, x, y, z, w, h, d, facing = 'z') {
  b.box(body, x, y + h / 2, z, w, h, d, { bevel: 0.05 });
  b.box(dark, x, y + h + 0.05, z, w + 0.1, 0.1, d + 0.1, { bevel: 0.03 });
  b.box(dark, x, y + 0.06, z, w + 0.16, 0.12, d + 0.16, { bevel: 0.03 });
  const s = facing === 'z' ? 1 : 0;
  if (s) {
    b.box(dark, x, y + h * 0.68, z + d / 2 + 0.03, w * 0.66, h * 0.34, 0.05, { bevel: 0.01 });
    b.box(screenMat, x, y + h * 0.68, z + d / 2 + 0.06, w * 0.54, h * 0.24, 0.02, { bevel: 0 });
    for (let k = 0; k < 5; k++) b.cyl(k % 2 ? screenMat : dark, x - w * 0.28 + k * w * 0.14, y + h * 0.24, z + d / 2 + 0.05, 0.03, 0.04, { rx: Math.PI / 2, segments: 8 });
    for (let k = 0; k < 6; k++) b.box(dark, x, y + h * 0.12, z + d / 2 + 0.02, w * 0.7, h * 0.04, 0.03, { bevel: 0 });
    b.box(plateMat, x, y + h * 0.9, z + d / 2 + 0.03, w * 0.34, h * 0.08, 0.02, { bevel: 0 });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(dark, x + sx * w * 0.42, y + 0.04, z + sz * d * 0.38, 0.07, 0.08, { segments: 8 });
}

/** 直爬梯 */
function ladder(b, mat, x, z, y0, y1, width = 0.5, rungs = 6) {
  for (const s of [-1, 1]) b.rod(mat, [x + s * width / 2, y0, z], [x + s * width / 2, y1, z], 0.035, { segments: 8 });
  for (let i = 0; i < rungs; i++) {
    const y = y0 + (y1 - y0) * (i + 0.5) / rungs;
    b.rod(mat, [x - width / 2, y, z], [x + width / 2, y, z], 0.025, { segments: 6 });
  }
}

// ---------------------------------------------------------------- rebuild-20 蚀星蓄水池

function buildCistern(b) {
  const steel = M.steel('#7c869c');
  const dark = M.darkSteel('#333b4d');
  const paint = M.painted('#5b6280');
  const paint2 = M.painted('#7d6a73');
  const concrete = M.concrete('#6d6f85');
  const copper = M.copper('#a5724d');
  const rubber = M.rubber('#191c25');
  const lamp = M.glow('#ffd9a8', 1.25);
  const cool = M.glow('#a6d6ef', 1.15);
  const CY = -12.8, CR = 19, SEG = 30;

  // —— 1. 环形挡墙：内侧加强肋、托架、泄水口、螺栓排
  for (let i = 0; i < SEG; i++) {
    const a = i * TAU / SEG;
    const h = 3.1 + sample(i * 47) * 3.9;
    const [rx, rz] = ring(CY, CR - 0.48, a);
    const [tx, tz] = tangent(a);
    for (const s of [-1, 1]) {
      b.box(paint, rx + tx * s * 1.05, (h - 0.63) * 0.5, rz + tz * s * 1.05, 0.34, h - 0.63, 0.11, { ry: a, bevel: 0.03 });
      b.rod(steel, [rx + tx * s * 1.05, h - 0.28, rz + tz * s * 1.05],
        [rx + tx * s * 1.05 + radial(a)[0] * 0.07, h - 0.28, rz + tz * s * 1.05 + radial(a)[1] * 0.07], 0.036, { segments: 6 });
    }
    b.box(dark, rx, h - 0.46, rz, 0.92, 0.15, 0.2, { ry: a, bevel: 0.03 });
    b.box(rubber, rx, 0.34, rz, 0.3, 0.24, 0.09, { ry: a, bevel: 0.01 });
    for (let k = 0; k < 3; k++) {
      const y = 0.75 + k * 0.95;
      if (y > h - 0.5) break;
      b.rod(steel, [rx, y, rz], [rx + radial(a)[0] * 0.07, y, rz + radial(a)[1] * 0.07], 0.032, { segments: 6 });
    }
  }

  // —— 2. 环形检修走道：格栅、踢脚板、立柱、双横杆、壁灯
  const WR = 17.72, WD = 0.92;
  for (let i = 0; i < SEG; i++) {
    const a = i * TAU / SEG, a2 = (i + 1) * TAU / SEG;
    const [dx, dz] = ring(CY, WR, a), [ex, ez] = ring(CY, WR, a2);
    const [ix, iz] = ring(CY, WR - WD / 2, a);
    const [jx, jz] = ring(CY, WR - WD / 2, a2);
    runX(b, dark, [dx, 0.0, dz], [ex, 0.0, ez], WD, 0.09, 0.02);
    runX(b, steel, [ix, 0.13, iz], [jx, 0.13, jz], 0.05, 0.2, 0.01);
    b.rod(steel, [ix, 0.13, iz], [jx, 0.13, jz], 0.03, { segments: 6 });
    b.rod(steel, [ix, 1.07, iz], [jx, 1.07, jz], 0.045, { segments: 8 });
    b.rod(steel, [ix, 0.62, iz], [jx, 0.62, jz], 0.036, { segments: 8 });
    if (i % 2 === 0) {
      const [tx, tz] = tangent(a);
      for (let k = 1; k < 4; k++) {
        const t = (k / 4 - 0.5) * 3.4;
        b.box(steel, (dx + ex) / 2 + tx * t, 0.06, (dz + ez) / 2 + tz * t, 0.5, 0.03, 0.86, { ry: a, bevel: 0 });
      }
    }
    if (i % 5 === 0) {
      const [px, pz] = ring(CY, WR - WD / 2 + 0.1, a);
      b.cyl(dark, px, 0.55, pz, 0.05, 1.1, { segments: 8 });
      b.box(dark, px, 1.16, pz, 0.2, 0.12, 0.2, { bevel: 0.02 });
      b.box(lamp, px, 1.1, pz, 0.14, 0.07, 0.14, { bevel: 0 });
      b.box(paint2, px, 0.7, pz, 0.16, 0.3, 0.1, { ry: a, bevel: 0.01 });
    }
  }

  // —— 3. 中央长堤（deck）：栏杆、舱口、阀组、线槽、控制台、踏步
  const deckX = -5.3, deckW = 4.6, deckZ0 = -12.37, deckZ1 = 10.63;
  railing(b, steel, paint2, [deckX - deckW / 2 + 0.15, 0, deckZ0 + 0.2], [deckX - deckW / 2 + 0.15, 0, -4.0], 0.02, { height: 1.02, gap: 1.6 });
  railing(b, steel, paint2, [deckX + deckW / 2 - 0.15, 0, deckZ0 + 0.2], [deckX + deckW / 2 - 0.15, 0, deckZ1 - 0.2], 0.02, { height: 1.02, gap: 1.6 });
  for (let i = 0; i < 5; i++) {
    const z = deckZ0 + 1.6 + i * 4.4;
    b.box(dark, deckX + 0.6, 0.03, z, 1.3, 0.06, 1.0, { bevel: 0.02 });
    b.box(paint, deckX + 0.6, 0.07, z, 1.16, 0.05, 0.86, { bevel: 0.02 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(steel, deckX + 0.6 + sx * 0.5, 0.1, z + sz * 0.36, 0.035, 0.05, { segments: 6 });
    b.rod(steel, [deckX + 0.3, 0.12, z], [deckX + 0.9, 0.12, z], 0.025, { segments: 6 });
  }
  for (const dz of [-1, 1]) {
    const px = deckX + dz * 1.45;
    b.cyl(steel, px, 0.62, -9.4, 0.28, 1.2, { segments: 16 });
    b.cyl(copper, px, 1.18, -9.4, 0.28, 0.42, { rx: Math.PI / 2, segments: 16 });
    flange(b, dark, steel, px, 0.62, -8.72, 0.44, 0.09, 10, 'z');
    flange(b, dark, steel, px, 0.62, -10.08, 0.44, 0.09, 10, 'z');
    valve(b, paint2, steel, px, 1.55, -9.4, 0.26);
    b.cyl(steel, px, 1.28, -9.0, 0.11, 0.16, { rx: Math.PI / 2, segments: 12 });
    b.cyl(cool, px, 1.28, -8.93, 0.09, 0.03, { rx: Math.PI / 2, segments: 12 });
    b.box(dark, px, 0.3, -9.4, 0.5, 0.6, 0.5, { bevel: 0.04 });
    b.cyl(steel, px, 0.06, -9.4, 0.34, 0.12, { segments: 12 });
  }
  for (let i = 0; i < 12; i++) {
    const z = deckZ0 + 0.6 + i * 1.9;
    b.box(dark, deckX - 1.9, 0.62, z, 0.26, 0.08, 1.85, { bevel: 0.02 });
    b.box(steel, deckX - 1.9, 0.68, z, 0.2, 0.03, 1.8, { bevel: 0 });
    if (i % 3 === 0) b.box(steel, deckX - 1.9, 0.5, z, 0.08, 0.3, 0.08, { bevel: 0.01 });
  }
  controlCabinet(b, paint, dark, cool, paint2, deckX - 0.9, 0.02, 2.2, 0.8, 1.6, 0.7, 'z');
  for (let i = 0; i < 8; i++) b.box(paint2, deckX + 1.7, 0.012, deckZ0 + 1.2 + i * 2.6, 0.34, 0.02, 1.1, { bevel: 0 });
  for (let i = 0; i < 6; i++) b.box(dark, deckX - 2.1, -0.28 - i * 0.02, 4.2 - i * 0.42, 1.3, 0.08, 0.36, { bevel: 0.02 });
  for (const sx of [-1, 1]) b.rod(steel, [deckX + sx * 0.68, 0.08, 5.0], [deckX + sx * 0.68, -0.55, 2.6], 0.04, { segments: 8 });
  railing(b, steel, paint2, [deckX + 0.75, 0, 5.2], [deckX + 0.75, -0.5, 2.6], 0.02, { height: 0.95, gap: 0.9, toe: false });

  // —— 4. 进水口（光柱落点）：钟形罩、笼架、平台、爬梯、灯
  const IX = -2, IZ = -12;
  b.cyl(dark, IX, -0.42, IZ, 1.12, 0.6, { radiusTop: 0.76, segments: 24 });
  flange(b, steel, dark, IX, -0.2, IZ, 1.22, 0.1, 14, 'y');
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    b.rod(steel, [IX + Math.cos(a) * 1.12, -0.72, IZ + Math.sin(a) * 1.12], [IX + Math.cos(a) * 1.12, 0.62, IZ + Math.sin(a) * 1.12], 0.045, { segments: 6 });
  }
  for (const yy of [-0.5, 0.5]) {
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, a2 = (i + 1) * TAU / 8;
      b.rod(steel, [IX + Math.cos(a) * 1.12, yy, IZ + Math.sin(a) * 1.12], [IX + Math.cos(a2) * 1.12, yy, IZ + Math.sin(a2) * 1.12], 0.035, { segments: 6 });
    }
  }
  grating(b, dark, steel, IX, 0.58, IZ, 2.6, 2.6, 9);
  railing(b, steel, paint2, [IX - 1.25, 0, IZ - 1.25], [IX + 1.25, 0, IZ - 1.25], 0.62, { height: 0.95, gap: 0.9 });
  railing(b, steel, paint2, [IX - 1.25, 0, IZ - 1.25], [IX - 1.25, 0, IZ + 1.25], 0.62, { height: 0.95, gap: 0.9 });
  ladder(b, steel, IX + 1.4, IZ, -0.62, 0.62, 0.5, 7);
  b.cyl(dark, IX, 1.7, IZ - 1.1, 0.06, 2.2, { segments: 8 });
  b.box(dark, IX, 2.78, IZ - 1.1, 0.3, 0.16, 0.3, { bevel: 0.02 });
  b.box(lamp, IX, 2.7, IZ - 1.1, 0.2, 0.1, 0.2, { bevel: 0 });

  // —— 5. 通往黑星的航道标杆
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const x = -4.2 + t * 8.4, z = -15 - t * 21;
    b.cyl(dark, x, 0.05, z, 0.34, 0.5, { segments: 12 });
    b.cyl(paint2, x, 0.95, z, 0.075, 1.4, { segments: 8 });
    for (let k = 0; k < 3; k++) b.box(steel, x, 0.5 + k * 0.38, z, 0.3, 0.05, 0.3, { bevel: 0.01 });
    b.box(i % 2 ? lamp : cool, x, 1.72, z, 0.16, 0.12, 0.16, { bevel: 0 });
    b.box(dark, x, 0.32, z, 0.44, 0.08, 0.44, { bevel: 0.02 });
  }

  // —— 6. 系缆桩群与浮排
  for (let i = 0; i < 4; i++) {
    const a = 0.7 + i * 0.62, [x, z] = ring(CY, 13.6 + i * 0.8, a);
    for (let k = 0; k < 3; k++) {
      const ox = (k - 1) * 0.36;
      b.cyl(dark, x + ox, 0.45, z, 0.09, 2.2, { segments: 8 });
    }
    b.box(dark, x, 1.5, z, 1.0, 0.1, 0.6, { bevel: 0.03 });
    b.rod(steel, [x - 0.36, 1.05, z], [x + 0.36, 1.05, z], 0.05, { segments: 6 });
    b.cyl(paint2, x, -0.15, z, 0.62, 0.3, { segments: 12 });
  }
  for (let i = 0; i < 3; i++) {
    const [x, z] = ring(CY, 9.5 + i * 3.4, 1.9 + i * 0.5);
    b.box(paint2, x, -0.42, z, 2.6, 0.28, 1.8, { bevel: 0.04 });
    b.box(dark, x, -0.24, z, 2.4, 0.12, 1.7, { bevel: 0.02 });
    for (const sx of [-1, 1]) b.cyl(steel, x + sx * 1.1, -0.3, z, 0.22, 0.2, { segments: 10 });
    b.box(steel, x + 1.0, 0.05, z, 0.16, 0.7, 0.16, { bevel: 0.02 });
    b.box(lamp, x + 1.0, 0.42, z, 0.12, 0.08, 0.12, { bevel: 0 });
  }

  // —— 7. 通往进水口的高架管廊
  for (let k = 0; k < 2; k++) {
    const ox = k * 0.46;
    b.pipe(steel, [[deckX + 1.9, 0.75 + ox, -8.6], [IX - 1.6, 0.95 + ox, -10.4], [IX - 0.6, 0.9 + ox, IZ + 0.2]], 0.16, { segments: 16, radial: 10 });
    flange(b, dark, steel, IX - 0.9, 0.9 + ox, IZ + 0.05, 0.3, 0.08, 8, 'z');
    b.box(dark, IX - 1.4, 0.4, IZ - 0.2, 0.2, 1.0, 0.2, { bevel: 0.02 });
    b.box(dark, deckX + 1.6, 0.38, -8.9, 0.5, 0.9, 0.5, { bevel: 0.04 });
  }

  // —— 8. 地面杂物：长堤作业面 + 水面漂浮物
  fillClutter(b, {
    x0: -7.4, x1: -3.2, z0: -12.0, z1: 10.0, y: 0.02, seed: 2041, density: 1,
    keepOut: [{ x: -4.75, z: -3.85, r: 1.8 }, { x: -4.8, z: 1.5, r: 1.4 }],
    palette: { steel: '#39404f', paint: '#5b6280', glow: '#9fd0e8' },
  });
  fillClutter(b, {
    x0: -15.0, x1: 7.0, z0: -24.0, z1: 9.0, y: -0.6, seed: 2052, density: 0.55,
    keepOut: [{ x: -5.5, z: -4, r: 2.4 }, { x: -3.0, z: -10, r: 2.0 }, { x: 0, z: -18, r: 2.0 }],
    palette: { steel: '#333a49', paint: '#565d78', glow: '#8fb9d8' },
  });
}

// ---------------------------------------------------------------- rebuild-21 信号分层机房

function buildVault(b, context) {
  const steel = M.steel('#8fa3b4');
  const dark = M.darkSteel('#2c3744');
  const paint = M.painted('#42586e');
  const paint2 = M.painted('#5c7285');
  const concrete = M.concrete('#4c5f6d');
  const copper = M.copper('#b0764a');
  const rubber = M.rubber('#171b21');
  const glow = M.glow('#a8dcf0', 1.2);
  const warm = M.glow('#ffc98a', 1.15);

  // —— 1. 机柜列：侧板、角柱、地脚、门框、铰链、把手、铭牌、线缆
  const sections = {};
  const mark = label => { sections[label] = pieceCount(b); };
  mark('机柜列');
  for (let i = 0; i < 7; i++) {
    const z = 7.5 - i * 4.1;
    for (const sign of [-1, 1]) {
      const x = sign * (7.65 + sample(i * 13 + sign) * 0.83);
      const inner = x - sign * 1.0;
      b.box(dark, inner, 2.28, z, 0.1, 4.5, 1.45, { bevel: 0.03 });
      for (let k = 0; k < 2; k++) b.rod(steel, [inner - sign * 0.06, 0.8 + k * 1.9, z + 0.62], [inner - sign * 0.14, 0.8 + k * 1.9, z + 0.62], 0.035, { segments: 6 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(steel, x + sx * 0.92, 0.08, z + sz * 0.68, 0.085, 0.16, { segments: 8 });
      for (const sx of [-1, 1]) b.box(paint2, x + sx * 0.98, 2.3, z + 1.02, 0.12, 4.5, 0.14, { bevel: 0.02 });
      b.box(paint2, x, 4.5, z + 1.02, 2.1, 0.14, 0.14, { bevel: 0.02 });
      b.box(paint2, x, 0.12, z + 1.02, 2.1, 0.14, 0.14, { bevel: 0.02 });
      for (let k = 0; k < 3; k++) b.box(steel, x - sign * 0.92, 0.7 + k * 1.5, z + 1.06, 0.12, 0.22, 0.1, { bevel: 0.02 });
      b.box(steel, x + sign * 0.86, 2.2, z + 1.14, 0.07, 0.5, 0.08, { bevel: 0.02 });
      b.box(paint2, x, 3.95, z + 1.08, 0.6, 0.16, 0.03, { bevel: 0 });
      b.box(dark, x - sign * 0.55, 4.85, z - 0.4, 0.5, 0.4, 0.5, { bevel: 0.03 });
      cableBundle(b, rubber, [[x - sign * 0.55, 4.6, z - 0.4], [x - sign * 0.55, 5.6, z - 0.2], [x - sign * 0.55, 6.2, z + 0.4]], 3, 0.035, 0.08);
      b.box(glow, x - sign * 0.55, 4.88, z - 0.6, 0.16, 0.05, 0.03, { bevel: 0 });
    }
  }

  // —— 2. 顶部横梁：吊架、线槽、线缆束、接线盒、灯
  mark('顶部横梁');
  for (let i = 0; i < 7; i++) {
    const z = 7.5 - i * 4.1;
    for (const sx of [-1, 1]) {
      b.cyl(steel, sx * 9.4, 8.0, z, 0.055, 2.9, { segments: 8 });
      b.box(dark, sx * 9.4, 6.86, z, 0.3, 0.18, 0.3, { bevel: 0.02 });
      b.box(paint2, sx * 9.4, 6.4, z, 0.5, 0.34, 0.5, { bevel: 0.03 });
    }
    b.box(dark, 0, 6.28, z, 20.0, 0.1, 0.42, { bevel: 0.02 });
    for (let k = 0; k < 5; k++) b.box(steel, -8.0 + k * 4.0, 6.22, z, 0.1, 0.16, 0.44, { bevel: 0 });
    cableBundle(b, rubber, [[-9.6, 6.2, z + 0.3], [0, 6.16, z + 0.3], [9.6, 6.2, z + 0.3]], 3, 0.04, 0.1);
    for (const sx of [-1, 1]) {
      b.box(dark, sx * 3.2, 6.2, z + 0.32, 0.42, 0.3, 0.36, { bevel: 0.03 });
      b.box(warm, sx * 3.2, 6.02, z + 0.32, 0.2, 0.06, 0.04, { bevel: 0 });
      b.box(glow, sx * 7.4, 6.22, z + 0.28, 1.6, 0.05, 0.04, { bevel: 0 });
    }
  }

  // —— 3. 电缆沟：盖板、走道格栅、线槽、梯子、接线盒、检修灯
  mark('电缆沟');
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = -16 - i * 2.1;
      b.box(dark, sign * 3.95, -0.55, z, 0.3, 1.1, 1.9, { bevel: 0.03 });
      b.box(paint2, sign * 4.16, -0.5, z, 0.1, 0.8, 1.7, { bevel: 0.02 });
      for (let k = 0; k < 2; k++) b.rod(steel, [sign * 4.22, -0.75 + k * 0.55, z + 0.8], [sign * 4.3, -0.75 + k * 0.55, z + 0.8], 0.03, { segments: 6 });
      b.box(steel, sign * 3.6, 0.02, z, 0.5, 0.06, 1.8, { bevel: 0.02 });
      if (i % 2 === 0) b.box(dark, sign * 3.6, 0.07, z, 0.42, 0.03, 1.7, { bevel: 0 });
      if (i % 4 === 0) {
        b.box(paint, sign * 4.3, -1.3, z, 0.36, 0.7, 0.5, { bevel: 0.03 });
        b.box(warm, sign * 4.14, -1.3, z, 0.03, 0.1, 0.2, { bevel: 0 });
      }
    }
    b.box(dark, sign * 3.9, -2.9, -30, 0.36, 0.36, 29, { bevel: 0.03 });
    for (let i = 0; i < 6; i++) b.box(steel, sign * 3.9, -2.9, -17 - i * 4.8, 0.42, 0.44, 0.14, { bevel: 0.01 });
    ladder(b, steel, sign * 3.35, -20.5, -3.4, 0.05, 0.5, 6);
    ladder(b, steel, sign * 3.35, -36.5, -3.4, 0.05, 0.5, 6);
  }
  for (let i = 0; i < 8; i++) {
    const z = 10 - i * 3.4;
    grating(b, dark, steel, -5.1, 0.03, z, 2.0, 1.7, 4);
    grating(b, dark, steel, 5.1, 0.03, z, 2.0, 1.7, 4);
  }

  // —— 4. 侧墙：竖肋、横向带、螺栓、检修口、壁灯
  mark('侧墙');
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = 12.0 - i * 2.5;
      b.box(paint, sign * 11.75, 3.4, z, 0.34, 6.8, 0.5, { bevel: 0.03 });
      b.box(dark, sign * 11.52, 0.42, z, 0.14, 0.84, 0.62, { bevel: 0.02 });
      for (let k = 0; k < 2; k++) b.rod(steel, [sign * 11.66, 0.35 + k * 0.5, z], [sign * 11.58, 0.35 + k * 0.5, z], 0.028, { segments: 6 });
      b.box(paint2, sign * 11.6, 1.0, z + 0.34, 0.1, 0.5, 0.36, { bevel: 0.02 });
      b.box(dark, sign * 11.58, 2.2, z, 0.08, 0.12, 1.2, { bevel: 0.01 });
    }
    b.box(paint2, sign * 11.6, 6.9, -1.0, 0.36, 0.3, 27, { bevel: 0.03 });
    b.box(dark, sign * 11.6, 3.5, -1.0, 0.22, 0.16, 27, { bevel: 0.02 });
    for (let i = 0; i < 6; i++) {
      const z = 9.5 - i * 4.4;
      b.box(dark, sign * 11.4, 4.6, z, 0.3, 0.34, 0.8, { bevel: 0.03 });
      b.box(glow, sign * 11.26, 4.6, z, 0.03, 0.14, 0.5, { bevel: 0 });
    }
    ladder(b, steel, sign * 11.3, -12.5, 0.05, 6.6, 0.5, 14);
  }

  // —— 5. 下层平台：管廊、阀组、机架、接线箱、护栏、灯
  mark('下层平台');
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = -16 - i * 5.6;
      const x = sign * (6.4 + i * 0.45);
      b.cyl(steel, x, -2.4, z, 0.2, 4.2, { rx: Math.PI / 2, segments: 12 });
      flange(b, dark, steel, x, -2.4, z + 2.1, 0.32, 0.08, 8, 'z');
      b.box(dark, x, -3.2, z, 0.4, 0.5, 0.4, { bevel: 0.03 });
      b.box(paint2, x + sign * 0.42, -2.4, z, 0.16, 0.6, 0.6, { bevel: 0.03 });
      if (i % 2 === 0) {
        b.cyl(paint2, x + sign * 0.62, -2.4, z, 0.26, 0.5, { rx: Math.PI / 2, segments: 14 });
        b.cyl(steel, x + sign * 0.62, -2.0, z, 0.05, 0.55, { segments: 8 });
        b.cyl(dark, x + sign * 0.62, -1.7, z, 0.22, 0.05, { segments: 14 });
      }
      b.box(dark, sign * 8.2, -3.0, z, 0.9, 2.2, 1.2, { bevel: 0.04 });
      for (let k = 0; k < 2; k++) b.box(steel, sign * 8.2, -2.5 + k * 0.6, z + 0.62, 0.8, 0.12, 0.04, { bevel: 0 });
      if (i % 3 === 0) b.box(warm, sign * 8.2, -1.9, z + 0.64, 0.2, 0.06, 0.03, { bevel: 0 });
      b.box(steel, sign * 12.4, -2.7, z, 0.1, 1.4, 0.4, { bevel: 0.02 });
      b.box(glow, sign * 12.3, -1.95, z, 0.03, 0.12, 0.28, { bevel: 0 });
    }
    railing(b, steel, paint2, [sign * 4.4, -3.48, -14.5], [sign * 4.4, -3.48, -45.5], -3.46, { height: 1.02, gap: 3.2, rail: 0.05 });
    for (let i = 0; i < 6; i++) {
      const z = -15.5 - i * 5.2;
      b.box(dark, sign * 6.0, -3.42, z, 0.4, 0.12, 0.5, { bevel: 0.02 });
      b.box(steel, sign * 6.0, -3.34, z, 0.32, 0.04, 0.44, { bevel: 0 });
    }
    ladder(b, steel, sign * 4.0, -18.0, -3.46, 0.05, 0.55, 9);
    ladder(b, steel, sign * 4.0, -40.0, -3.46, 0.05, 0.55, 9);
    cableBundle(b, rubber, [[sign * 5.0, -3.2, -14], [sign * 5.0, -3.2, -30], [sign * 5.0, -3.2, -46]], 4, 0.045, 0.11);
  }

  // —— 6. 升降井：围护、导轨支架、井口平台、绞盘、护笼
  mark('升降井');
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -46.5 - i * 1.8;
      b.box(paint, sign * 6.5, 3.0, z, 0.24, 18.0, 1.4, { bevel: 0.03 });
      b.box(dark, sign * 6.32, 3.0, z, 0.08, 17.6, 0.9, { bevel: 0.02 });
      for (let k = 0; k < 2; k++) b.rod(steel, [sign * 6.34, -3.4 + k * 7.6, z], [sign * 6.26, -3.4 + k * 7.6, z], 0.035, { segments: 6 });
    }
    for (let i = 0; i < 6; i++) {
      const y = -3.4 + i * 3.2;
      b.box(steel, sign * 6.2, y, -50, 0.5, 0.3, 0.7, { bevel: 0.02 });
      b.rod(steel, [sign * 5.85, y, -51.2], [sign * 6.1, y, -51.2], 0.04, { segments: 6 });
    }
    b.box(dark, sign * 6.0, 12.4, -50, 1.4, 0.9, 6.4, { bevel: 0.04 });
    b.cyl(steel, sign * 5.9, 11.4, -50, 0.5, 0.2, { rx: Math.PI / 2, segments: 20 });
    b.cyl(dark, sign * 5.9, 11.4, -50, 0.16, 0.34, { rx: Math.PI / 2, segments: 12 });
  }
  grating(b, dark, steel, 0, -3.5, -46.0, 13.0, 3.2, 8);
  railing(b, steel, paint2, [-6.4, -3.5, -44.4], [6.4, -3.5, -44.4], -3.48, { height: 1.02, gap: 2.2 });
  railing(b, steel, paint2, [-6.4, -3.5, -44.4], [-6.4, -3.5, -47.6], -3.48, { height: 1.02, gap: 1.8 });
  railing(b, steel, paint2, [6.4, -3.5, -44.4], [6.4, -3.5, -47.6], -3.48, { height: 1.02, gap: 1.8 });
  for (let i = 0; i < 5; i++) {
    const x = -4.8 + i * 2.4;
    b.box(paint2, x, -3.44, -44.5, 1.2, 0.04, 0.5, { bevel: 0 });
  }
  b.box(dark, 0, 0.06, -45.4, 11.6, 0.12, 0.7, { bevel: 0.02 });
  for (let i = 0; i < 6; i++) b.box(steel, -4.6 + i * 1.85, 0.14, -45.4, 0.14, 0.1, 0.72, { bevel: 0.01 });

  // —— 7. 操作台与光学孔：接线盒、线缆、环座螺栓、屏幕
  mark('操作台与光学孔');
  controlCabinet(b, paint, dark, glow, paint2, -3.25, 0.02, 3.7, 0.9, 1.5, 0.6, 'z');
  b.box(dark, -2.6, 0.16, 2.85, 1.2, 0.12, 0.5, { bevel: 0.02 });
  b.cyl(steel, -2.6, 0.5, 2.85, 0.08, 0.7, { segments: 8 });
  b.cyl(dark, -2.6, 0.88, 2.85, 0.36, 0.08, { segments: 14 });
  b.box(glow, -2.6, 0.92, 2.85, 0.4, 0.03, 0.3, { bevel: 0 });
  cableBundle(b, rubber, [[-3.25, 1.5, 3.4], [-3.4, 2.4, 2.0], [-3.6, 3.4, 0.6]], 4, 0.04, 0.09);
  flange(b, dark, steel, 0, 3.1, -25.8, 2.6, 0.12, 18, 'z');
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    b.box(paint2, Math.cos(a) * 2.75, 3.1 + Math.sin(a) * 2.75, -25.9, 0.3, 0.3, 0.5, { ry: a, bevel: 0.02 });
  }
  b.box(dark, 0, 0.9, -25.8, 0.9, 1.8, 0.9, { bevel: 0.04 });
  cableBundle(b, rubber, [[0, 1.8, -25.8], [0, 0.4, -24.0], [0, 0.2, -18.0]], 5, 0.04, 0.1);

  // —— 8. 地面杂物：走道与下层
  mark('地面杂物');
  fillClutter(b, {
    x0: -6.5, x1: -4.0, z0: -13.0, z1: 13.0, y: 0.0, seed: 2141, density: 1,
    keepOut: [{ x: -4.9, z: 1.0, r: 1.6 }, { x: -5.6, z: 7.0, r: 1.4 }],
    palette: { steel: '#2c3744', paint: '#42586e', glow: '#a8dcf0' },
  });
  fillClutter(b, {
    x0: 4.0, x1: 6.5, z0: -13.0, z1: 13.0, y: 0.0, seed: 2147, density: 1,
    keepOut: [{ x: 5.6, z: -1.0, r: 2.2 }, { x: 5.2, z: 4.0, r: 1.6 }],
    palette: { steel: '#2c3744', paint: '#42586e', glow: '#a8dcf0' },
  });
  fillClutter(b, {
    x0: -15.0, x1: -4.6, z0: -45.0, z1: -14.5, y: -3.46, seed: 2153, density: 0.6,
    keepOut: [{ x: -8.0, z: -27.0, r: 2.0 }],
    palette: { steel: '#26313d', paint: '#3d5266', glow: '#a8dcf0' },
  });
  fillClutter(b, {
    x0: 4.6, x1: 15.0, z0: -45.0, z1: -14.5, y: -3.46, seed: 2159, density: 0.6,
    keepOut: [{ x: 8.0, z: -33.0, r: 2.0 }],
    palette: { steel: '#26313d', paint: '#3d5266', glow: '#a8dcf0' },
  });
}

// ---------------------------------------------------------------- rebuild-22 回路换轨场

function buildSwitchyard(b) {
  const steel = M.steel('#8b8078');
  const dark = M.darkSteel('#332e2e');
  const paint = M.painted('#6b5b56');
  const paint2 = M.painted('#8a6a5c');
  const concrete = M.concrete('#6a6062');
  const copper = M.copper('#b3713f');
  const rubber = M.rubber('#1c1a1a');
  const lamp = M.glow('#ffb877', 1.25);
  const warm = M.glow('#ffd7a0', 1.15);
  const CY = -9.52;

  // —— 1. 场坪：伸缩缝、排水沟、盖板、警示标线、砂堆
  for (let i = 0; i < 12; i++) {
    const z = 12 - i * 3.4;
    b.box(dark, 0, -0.005, z, 46, 0.03, 0.16, { bevel: 0 });
  }
  for (let i = 0; i < 6; i++) {
    const x = -20 + i * 8;
    b.box(dark, x, -0.005, -7, 0.16, 0.03, 41, { bevel: 0 });
  }
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    const x = Math.cos(a) * 9.4, z = CY + Math.sin(a) * 9.4;
    b.box(dark, x, 0.02, z, 2.2, 0.08, 0.5, { ry: -a, bevel: 0.02 });
    for (let k = 0; k < 5; k++) b.box(steel, x - Math.cos(a) * 0.9 + k * 0.45, 0.08, z - Math.sin(a) * 0.9, 0.1, 0.03, 0.46, { ry: -a, bevel: 0 });
  }
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14;
    b.box(paint2, Math.cos(a) * 11.5, 0.012, CY + Math.sin(a) * 11.5, 0.4, 0.02, 1.4, { ry: -a, bevel: 0 });
  }
  for (let i = 0; i < 6; i++) {
    const x = -18 + i * 7.2, z = 8.5 - (i % 2) * 17;
    b.box(concrete, x, 0.28, z, 2.6, 0.55, 2.0, { ry: i * 0.7, bevel: 0.06 });
    b.box(dark, x, 0.54, z, 2.3, 0.08, 1.7, { ry: i * 0.7, bevel: 0.03 });
  }

  // —— 2. 轨道与道岔：钢轨、轨枕、尖轨、扳道杆、平衡重
  const trackAngles = [0.33, 1.24, 2.15, 3.06];
  for (const a of trackAngles) {
    const ux = Math.cos(a), uz = -Math.sin(a);
    for (const g of [-0.72, 0.72]) {
      const ox = ux * g, oz = uz * g;
      b.box(steel, ox, 0.09, 0, 0.09, 0.16, 7.4, { ry: a, bevel: 0.01 });
      b.box(dark, ox, 0.015, 0, 0.17, 0.04, 7.4, { ry: a, bevel: 0 });
    }
    for (let i = 0; i < 11; i++) {
      const t = -3.4 + i * 0.68;
      b.box(dark, ux * t, 0.045, uz * t, 2.5, 0.1, 0.24, { ry: a, bevel: 0.02 });
    }
    const bx = ux * 8.9, bz = uz * 8.9;
    b.box(steel, bx + ux * 0.05, 0.1, bz + uz * 0.05, 0.06, 0.13, 1.8, { ry: a + 0.06, bevel: 0.01 });
    b.box(steel, bx - ux * 0.05, 0.1, bz - uz * 0.05, 0.06, 0.13, 1.8, { ry: a - 0.06, bevel: 0.01 });
    b.box(dark, bx, 0.06, bz, 1.3, 0.1, 1.1, { ry: a, bevel: 0.02 });
    const lx = bx + ux * 1.5 + uz * 1.3, lz = bz + uz * 1.5 - ux * 1.3;
    b.box(dark, lx, 0.24, lz, 0.34, 0.48, 0.34, { ry: a, bevel: 0.03 });
    b.cyl(steel, lx, 0.72, lz, 0.05, 0.5, { segments: 8 });
    b.cyl(paint2, lx + ux * 0.42, 0.95, lz + uz * 0.42, 0.22, 0.16, { rx: Math.PI / 2, segments: 12 });
    b.box(steel, lx, 0.5, lz, 0.2, 0.05, 0.2, { ry: a, bevel: 0 });
  }

  // —— 3. 寄存器环：底座螺栓、支架、铭牌、馈线
  for (let i = 0; i < 11; i++) {
    const a = i * TAU / 11;
    const x = Math.cos(a) * 5.77, z = CY + Math.sin(a) * 5.77;
    b.box(dark, x, 0.28, z, 0.42, 0.56, 0.42, { ry: -a, bevel: 0.03 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(steel, x + sx * 0.14, 0.56, z + sz * 0.14, 0.035, 0.06, { segments: 6 });
    b.box(paint, x, 1.66, z, 0.3, 1.5, 0.3, { ry: -a, bevel: 0.03 });
    b.box(steel, x, 2.72, z, 1.62, 0.12, 0.7, { ry: -a, bevel: 0.02 });
    b.box(paint2, x, 2.1, z + 0.32, 0.5, 0.14, 0.04, { ry: -a, bevel: 0 });
    b.pipe(rubber, [[x, 1.5, z], [x * 1.06, 0.6, z], [x * 0.72, 0.3, CY + (z - CY) * 0.72]], 0.05, { segments: 10, radial: 6 });
    b.box(dark, x * 1.06, 0.4, z, 0.16, 0.8, 0.16, { ry: -a, bevel: 0.02 });
  }

  // —— 4. 中枢：基座法兰、螺栓圈、护笼、接线盘、控制柜
  b.box(dark, 0, 0.3, CY, 2.7, 0.6, 2.7, { bevel: 0.05 });
  b.cyl(paint2, 0, 0.68, CY, 1.32, 0.16, { segments: 24 });
  boltRing(b, steel, 0, 0.72, CY, 1.16, 16, 0.05, 0.1, 'y');
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    b.rod(steel, [Math.cos(a) * 1.55, 0.66, CY + Math.sin(a) * 1.55], [Math.cos(a) * 1.55, 4.2, CY + Math.sin(a) * 1.55], 0.045, { segments: 6 });
  }
  for (const yy of [0.8, 2.6, 4.1]) {
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10, a2 = (i + 1) * TAU / 10;
      b.rod(steel, [Math.cos(a) * 1.55, yy, CY + Math.sin(a) * 1.55], [Math.cos(a2) * 1.55, yy, CY + Math.sin(a2) * 1.55], 0.04, { segments: 6 });
    }
  }
  b.cyl(dark, 0, 4.3, CY, 1.6, 0.12, { segments: 20 });
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    b.box(steel, Math.cos(a) * 1.2, 4.42, CY + Math.sin(a) * 1.2, 0.24, 0.2, 0.24, { ry: a, bevel: 0.02 });
  }
  b.box(dark, 0, 1.1, CY - 1.9, 1.4, 2.2, 0.6, { bevel: 0.05 });
  for (let k = 0; k < 6; k++) b.box(steel, 0, 0.4 + k * 0.42, CY - 2.22, 1.2, 0.1, 0.04, { bevel: 0 });
  b.box(lamp, 0, 1.9, CY - 2.22, 0.5, 0.12, 0.03, { bevel: 0 });
  b.box(paint2, 0, 2.4, CY - 2.24, 0.7, 0.16, 0.03, { bevel: 0 });
  controlCabinet(b, paint, dark, warm, paint2, 2.6, 0.2, CY + 1.4, 1.0, 1.8, 0.7, 'x');
  b.cyl(steel, 2.6, 2.4, CY + 1.4, 0.05, 0.7, { segments: 8 });
  b.box(dark, 2.6, 2.8, CY + 1.4, 0.24, 0.12, 0.24, { bevel: 0.02 });
  b.box(lamp, 2.6, 2.76, CY + 1.4, 0.16, 0.08, 0.16, { bevel: 0 });

  // —— 5. 桅杆：底板、地脚螺栓、加劲肋、接线盒、爬梯
  for (let i = 0; i < 14; i++) {
    const a = i * TAU / 14 + 0.12;
    const x = 12.8 * Math.cos(a), z = CY + 12.8 * Math.sin(a);
    const y = 5.4 + sample(i * 17) * 5;
    b.box(dark, x, 0.14, z, 1.3, 0.28, 1.3, { ry: a, bevel: 0.04 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(steel, x + sx * 0.48, 0.2, z + sz * 0.48, 0.045, 0.28, { segments: 6 });
    for (const s of [-1, 1]) {
      b.box(paint2, x + Math.cos(a) * s * 0.42, 0.85, z + Math.sin(a) * s * 0.42, 0.14, 1.2, 0.5, { ry: a, bevel: 0.03 });
      b.box(steel, x + Math.cos(a) * s * 0.3, 1.3, z + Math.sin(a) * s * 0.3, 0.1, 0.1, 0.6, { ry: a, bevel: 0.02 });
    }
    b.box(dark, x + Math.cos(a) * 0.62, 1.5, z + Math.sin(a) * 0.62, 0.34, 0.5, 0.34, { ry: a, bevel: 0.03 });
    b.box(warm, x + Math.cos(a) * 0.8, 1.62, z + Math.sin(a) * 0.8, 0.04, 0.12, 0.2, { ry: a, bevel: 0 });
    ladder(b, steel, x - Math.sin(a) * 0.42, z + Math.cos(a) * 0.42, 0.3, y - 0.6, 0.42, Math.max(4, Math.round(y / 0.8)));
    b.box(steel, x, y + 0.2, z, 0.9, 0.16, 0.9, { ry: a, bevel: 0.03 });
    b.box(dark, x, y + 0.45, z, 0.5, 0.34, 0.5, { ry: a, bevel: 0.03 });
  }

  // —— 6. 围栏与场坪设备
  for (let i = 0; i < 26; i++) {
    const a = i * TAU / 26;
    const x = Math.cos(a) * 18.5, z = CY + Math.sin(a) * 18.5;
    b.cyl(dark, x, 1.0, z, 0.055, 2.0, { segments: 8 });
    b.box(dark, x, 0.06, z, 0.3, 0.12, 0.3, { bevel: 0.02 });
    if (i % 4 === 0) {
      b.box(steel, x + Math.cos(a) * 0.1, 1.5, z + Math.sin(a) * 0.1, 0.06, 1.4, 0.06, { ry: -a, bevel: 0 });
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = i * TAU / 26, a2 = (i + 1) * TAU / 26;
    const x = Math.cos(a) * 18.5, z = CY + Math.sin(a) * 18.5;
    const x2 = Math.cos(a2) * 18.5, z2 = CY + Math.sin(a2) * 18.5;
    b.rod(steel, [x, 1.85, z], [x2, 1.85, z2], 0.03, { segments: 6 });
    b.rod(steel, [x, 1.0, z], [x2, 1.0, z2], 0.025, { segments: 6 });
    b.rod(steel, [x, 0.3, z], [x2, 0.3, z2], 0.025, { segments: 6 });
  }
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + 0.3;
    const x = Math.cos(a) * 15.5, z = CY + Math.sin(a) * 15.5;
    b.box(paint, x, 0.85, z, 1.3, 1.7, 1.1, { ry: -a, bevel: 0.05 });
    b.box(dark, x, 1.74, z, 1.4, 0.1, 1.2, { ry: -a, bevel: 0.03 });
    for (let k = 0; k < 4; k++) b.box(steel, x - Math.sin(a) * 0.6, 0.5 + k * 0.34, z + Math.cos(a) * 0.6, 1.1, 0.1, 0.04, { ry: -a, bevel: 0 });
    b.box(warm, x + Math.cos(a) * 0.68, 1.35, z + Math.sin(a) * 0.68, 0.04, 0.14, 0.3, { ry: -a, bevel: 0 });
    b.cyl(dark, x, 2.0, z, 0.24, 0.4, { segments: 12 });
  }

  // —— 7. 备件：线盘、砂箱、工具箱
  for (let i = 0; i < 3; i++) {
    const a = 2.3 + i * 0.7;
    const x = Math.cos(a) * 7.2, z = CY + Math.sin(a) * 7.2;
    b.cyl(dark, x, 0.55, z, 0.62, 0.28, { rx: Math.PI / 2, segments: 16 });
    b.cyl(steel, x, 0.55, z, 0.24, 0.34, { rx: Math.PI / 2, segments: 12 });
    b.box(paint2, x, 0.16, z, 1.4, 0.3, 1.2, { ry: -a, bevel: 0.03 });
  }

  // —— 8. 城市/工业背景：街道、集装箱堆、车辆、低层建筑、路灯、碎石
  fillCity(b, {
    x0: -21.5, x1: 21.5, z0: -26.0, z1: 12.5, y: -0.01, seed: 2244, density: 1,
    roadStep: 12.5, blocks: true, blockHeight: [3.4, 8.6], lamps: true, cars: true,
    containers: true, rubbleCount: 1,
    keepOut: [
      { x: 0, z: CY, r: 15.6 },
      { x: 3.2, z: -4.88, r: 2.6 },
      { x: 6.02, z: -0.56, r: 2.4 },
      { x: 2.6, z: -5.2, r: 3.0 },
    ],
    palette: {
      road: '#3a3437', kerb: '#4e464a', mark: '#c9a173', wallA: '#6b5a54', wallB: '#7b6a5d',
      wallC: '#584d50', trim: '#332d2c', window: '#ffb06a', lamp: '#ffc98a',
      boxA: '#7b3f38', boxB: '#3f5560', boxC: '#6b6f52', crate: '#5f5748',
    },
  });
  fillClutter(b, {
    x0: -15.5, x1: 15.5, z0: -24.0, z1: 5.0, y: 0.0, seed: 2261, density: 1,
    keepOut: [{ x: 0, z: CY, r: 9.4 }, { x: 3.2, z: -4.88, r: 2.4 }, { x: 6.02, z: -0.56, r: 2.2 }],
    palette: { steel: '#3a3230', paint: '#6b5b56', glow: '#ffb877' },
  });
}

// ---------------------------------------------------------------- 入口

function build(scene, context) {
  const b = new Builder();
  switch (context.which) {
    case 'rebuild-20': buildCistern(b); break;
    case 'rebuild-21': buildVault(b, context); break;
    case 'rebuild-22': buildSwitchyard(b); break;
    default: break;
  }
  const total = pieceCount(b);
  const group = b.build(scene, { name: 'V43 建模补强 · 第 4 组' });
  group.userData.parts = total;
  return { group, animate: null, total };
}
