// V43 建模补强 · 第 3 组
// 场地：rebuild-14 远星观测栈道 / 15 记忆采光中庭 / 16 结晶堤坝 /
//       17 祈愿秤室 / 18 闭锁声闸 / 19 潮汐高架渠
// 只允许修改本文件。契约：dress(scene, context) 每个场地只建一次（WeakMap），之后可逐帧微调。
// 建模用 v43_kit_3d.mjs 的 Builder / M；地面密度用 v43_city_fill.mjs 的 fillClutter。
// 禁止 Math.random、Date、performance.now。
import { Builder, M, pbr, THREE, TAU, clamp, rng } from './v43_kit_3d.mjs';
import { fillClutter } from './v43_city_fill.mjs';

const ROOMS = new Set(['rebuild-14','rebuild-15','rebuild-16','rebuild-17','rebuild-18','rebuild-19']);
const built = new WeakMap();

export function dress(scene, context) {
  if (!ROOMS.has(context.which)) return;
  let state = built.get(scene);
  if (!state) { state = build(scene, context); built.set(scene, state); }
  state?.animate?.(context);
}

// 与 v40_middle_3d.mjs 相同的确定性噪声，用来复刻场地原始建筑的尺寸。
const salt = n => Math.sin(n * 117.171 + 7.299) * 25781.4837;
const sample = n => salt(n) - Math.floor(salt(n));

// ---------------------------------------------------------------- 通用零件

// 圆柱轴向：'y' 竖直，'x' 沿世界 X，'z' 沿世界 Z，'f' 沿 yaw 指定的水平前方。
function axisOf(kind, yaw = 0) {
  if (kind === 'x') return { rz: Math.PI / 2 };
  if (kind === 'z') return { rx: Math.PI / 2 };
  if (kind === 'f') return { ry: yaw - Math.PI / 2, rz: -Math.PI / 2 };
  return {};
}

/** 单颗螺栓/铆钉。 */
function bolt(b, mat, x, y, z, r = 0.034, len = 0.07, kind = 'y') {
  b.cyl(mat, x, y, z, r, len, { ...axisOf(kind), segments: 8 });
}

/** 螺栓圈：axis 决定圆环所在平面（x→YZ 平面，z→XY 平面，y→XZ 平面）。 */
function boltRing(b, mat, x, y, z, radius, count, axis = 'y', r = 0.034, len = 0.07) {
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count, c = Math.cos(a) * radius, s = Math.sin(a) * radius;
    if (axis === 'x') bolt(b, mat, x, y + c, z + s, r, len, 'x');
    else if (axis === 'z') bolt(b, mat, x + c, y + s, z, r, len, 'z');
    else bolt(b, mat, x + c, y, z + s, r, len, 'y');
  }
}

/** 法兰盘：盘体 + 一圈螺栓。 */
function flange(b, mat, boltMat, x, y, z, radius, thickness, bolts, axis = 'x') {
  b.cyl(mat, x, y, z, radius, thickness, { ...axisOf(axis), segments: 24 });
  boltRing(b, boltMat, x, y, z, radius * 0.84, bolts, axis, Math.min(0.05, radius * 0.16), thickness + 0.07);
}

/** 带屏控制柜：屏、按钮、散热格栅、把手、铰链与铭牌。 */
function cabinet(b, o) {
  const { x, y, z, yaw = 0, w = 0.95, h = 1.8, d = 0.62, body, trim, screen, lamp, plate } = o;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  b.box(body, x, y + h / 2, z, w, h, d, { ry: yaw, bevel: 0.05 });
  b.box(trim, x, y + h + 0.045, z, w * 1.05, 0.09, d * 1.06, { ry: yaw, bevel: 0.02 });
  b.box(trim, x, y + 0.055, z, w * 1.06, 0.11, d * 1.08, { ry: yaw, bevel: 0.02 });
  const px = x + fx * (d / 2 + 0.012), pz = z + fz * (d / 2 + 0.012);
  b.box(trim, px, y + h * 0.66, pz, w * 0.78, h * 0.36, 0.028, { ry: yaw, bevel: 0.01 });
  b.box(screen, px + fx * 0.016, y + h * 0.66, pz + fz * 0.016, w * 0.62, h * 0.24, 0.012, { ry: yaw, bevel: 0 });
  for (let k = 0; k < 4; k++) {
    const o2 = (k - 1.5) * w * 0.15;
    b.cyl(k % 2 ? lamp : trim, px + fx * 0.022 + rx * o2, y + h * 0.38, pz + fz * 0.022 + rz * o2, 0.028, 0.035, { ...axisOf('f', yaw), segments: 10 });
  }
  for (let k = 0; k < 5; k++) {
    const o2 = (k - 2) * w * 0.09;
    b.box(trim, px + fx * 0.014 + rx * o2, y + h * 0.19, pz + fz * 0.014 + rz * o2, w * 0.06, h * 0.16, 0.014, { ry: yaw, bevel: 0 });
  }
  b.box(trim, px + fx * 0.038, y + h * 0.5, pz + fz * 0.038, 0.05, 0.26, 0.05, { ry: yaw, bevel: 0.02 });
  for (const hy of [0.2, h * 0.8]) {
    b.box(trim, x - rx * (w / 2 - 0.04) - fx * 0.01, y + hy, z - rz * (w / 2 - 0.04) - fz * 0.01, 0.06, 0.12, 0.09, { ry: yaw, bevel: 0.02 });
  }
  b.box(plate, px + fx * 0.018, y + h * 0.9, pz + fz * 0.018, w * 0.42, 0.085, 0.012, { ry: yaw, bevel: 0 });
}

/** 阀门：法兰短管 + 阀体 + 阀杆 + 手轮 + 铭牌。 */
function valve(b, o) {
  const { x, y, z, axis = 'z', steel, warm, plate, radius = 0.3 } = o;
  b.cyl(warm, x, y, z, radius * 0.72, radius * 1.5, { ...axisOf(axis), segments: 16 });
  b.cyl(steel, x, y + radius * 1.5, z, 0.045, radius * 1.2, { segments: 10 });
  b.cyl(steel, x, y + radius * 2.1, z, radius * 0.62, 0.06, { segments: 18 });
  b.cyl(warm, x, y + radius * 2.1, z, radius * 0.2, 0.1, { segments: 12 });
  b.box(plate, x, y + radius * 0.9, z + radius * 0.74, 0.2, 0.14, 0.02, { bevel: 0 });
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

/** 防护栏杆：立柱 + 上下横杆。 */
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

/** 木箱/仪器箱：箱体 + 框边 + 扣件 + 盖。 */
function crate(b, o) {
  const { x, y, z, w = 1.0, h = 0.8, d = 0.8, yaw = 0, body, trim, plate } = o;
  b.box(body, x, y + h / 2, z, w, h, d, { ry: yaw, bevel: 0.04 });
  for (const s of [-1, 1]) {
    b.box(trim, x + Math.cos(yaw) * s * w * 0.48, y + h / 2, z - Math.sin(yaw) * s * w * 0.48, 0.05, h * 0.96, d * 0.98, { ry: yaw, bevel: 0.012 });
    b.box(trim, x + Math.sin(yaw) * s * d * 0.48, y + h / 2, z + Math.cos(yaw) * s * d * 0.48, w * 0.98, h * 0.96, 0.05, { ry: yaw, bevel: 0.012 });
  }
  b.box(trim, x, y + h + 0.03, z, w * 1.04, 0.06, d * 1.04, { ry: yaw, bevel: 0.02 });
  b.box(plate, x + Math.sin(yaw) * (d / 2 + 0.01), y + h * 0.62, z + Math.cos(yaw) * (d / 2 + 0.01), w * 0.4, 0.16, 0.012, { ry: yaw, bevel: 0 });
}

// ---------------------------------------------------------------- rebuild-14 远星观测栈道

// 拱梁的原始旋转，挂在拱梁上的零件要沿用同一套旋转才不会脱开。
const ARCH_ROT = { rx: -0.08, ry: 0.19, rz: 0.16 };
const ARCH_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ARCH_ROT.rx, ARCH_ROT.ry, ARCH_ROT.z));
function archOffset(dx, dy, dz) {
  const v = new THREE.Vector3(dx, dy, dz).applyQuaternion(ARCH_Q);
  return [v.x, v.y, v.z];
}

function buildStarRail(b) {
  const steel = M.steel('#8e9aa6');
  const dark = M.darkSteel('#2b323a');
  const paint = M.painted('#41586f');
  const warm = M.painted('#7c4c38');
  const rubber = M.rubber('#15181c');
  const copper = M.copper('#a06b42');
  const lamp = M.glow('#bfe0ff', 1.25);
  const signal = M.glow('#ffb877', 1.1);
  const screen = M.glow('#8fe6c8', 1.1);

  for (let i = 0; i < 21; i++) {
    const z = 11 - i * 3.6;
    const x = -2.25 + Math.sin(i * .14) * 3.36;
    const deck = 0.015;

    // 甲板分缝横肋 + 纵向缝条
    for (let k = 0; k < 3; k++) b.box(steel, x, deck + .012, z - 1.28 + k * .88, 4.84, .026, .05, { bevel: .008 });
    for (const side of [-1, 1]) b.box(steel, x + side * 1.22, deck + .01, z, .05, .022, 3.5, { bevel: 0 });

    // 甲板边缘的成排螺栓
    for (const side of [-1, 1]) for (let k = 0; k < 4; k++) bolt(b, steel, x + side * 2.33, deck + .03, z - 1.25 + k * .82, .034, .07);

    // 中央格栅走道
    b.box(dark, x, deck + .018, z, 1.02, .036, 3.3, { bevel: .01 });
    for (let k = 0; k < 5; k++) b.box(steel, x, deck + .04, z - 1.28 + k * .64, .96, .016, .045, { bevel: 0 });

    // 栏杆立柱：底板 + 地脚螺栓 + 中横杆 + 竖向栏条
    for (const side of [-1, 1]) {
      const px = x + side * 2.47;
      b.box(dark, px, deck + .04, z, .28, .08, .29, { bevel: .02 });
      bolt(b, steel, px + side * .09, deck + .09, z + .1, .028, .06);
      bolt(b, steel, px + side * .09, deck + .09, z - .1, .028, .06);
      b.rod(steel, [px, .62, z - 1.78], [px, .62, z + 1.78], .028, { segments: 8 });
      for (const dz of [-.9, .9]) b.cyl(steel, px, .92, z + dz, .022, .6, { segments: 6 });
    }

    // 甲板边缘线缆夹与电缆束
    for (const side of [-1, 1]) {
      b.box(dark, x + side * 2.28, deck + .07, z - .8, .1, .16, .09, { bevel: .02 });
      b.box(dark, x + side * 2.28, deck + .07, z + .8, .1, .16, .09, { bevel: .02 });
    }
    b.pipe(rubber, [[x - 2.3, deck + .1, z - 1.7], [x - 2.32, deck + .11, z], [x - 2.3, deck + .1, z + 1.7]], .045, { segments: 8, radial: 6 });
    b.pipe(copper, [[x + 2.3, deck + .09, z - 1.7], [x + 2.33, deck + .1, z], [x + 2.3, deck + .09, z + 1.7]], .03, { segments: 8, radial: 6 });

    // 每三段一座拱架：线槽、连接座、斜撑与吊灯
    if (i % 3 === 0) {
      const ay = 6.12 - i * .08;
      const az = z - 1.44;
      const tray = archOffset(0, -.24, 0);
      b.box(dark, x + tray[0], ay + tray[1], az + tray[2], 6.3, .12, .24, ARCH_ROT);
      const spout = archOffset(0, -.4, 0);
      b.box(steel, x + spout[0], ay + spout[1], az + spout[2], 1.2, .1, .28, ARCH_ROT);
      for (const side of [-1, 1]) {
        const seat = archOffset(side * 2.05, -.34, 0);
        b.box(dark, x + seat[0], ay + seat[1], az + seat[2], .32, .28, .32, ARCH_ROT);
        const cap = archOffset(side * 2.05, -.52, 0);
        bolt(b, steel, x + cap[0], ay + cap[1], az + cap[2], .036, .08);
        const top = archOffset(side * 1.4, -.22, 0);
        b.beam(dark, [x + top[0], ay + top[1], az + top[2]], [x + side * 2.45, 1.26, z], .06);
      }
      const hub = archOffset(0, -.6, 0);
      b.box(paint, x + hub[0], ay + hub[1], az + hub[2], .5, .3, .34, ARCH_ROT);
      const lens = archOffset(0, -.86, 0);
      b.cyl(lamp, x + lens[0], ay + lens[1], az + lens[2], .13, .1, { segments: 14 });
      const shade = archOffset(0, -.76, 0);
      b.cyl(dark, x + shade[0], ay + shade[1], az + shade[2], .19, .09, { segments: 14 });
      const cable = archOffset(0, -.42, .2);
      b.pipe(rubber, [[x + cable[0] - 1.4, ay + cable[1], az + cable[2]], [x + cable[0], ay + cable[1], az + cable[2]], [x + cable[0] + 1.4, ay + cable[1], az + cable[2]]], .05, { segments: 12, radial: 6 });

      // 立柱顶端接头
      b.cyl(dark, x - 3.65, 5.72 - i * .09, z - 1.56, .34, .3, { segments: 16 });
      boltRing(b, steel, x - 3.65, 5.72 - i * .09, z - 1.56, .26, 6, 'y', .034, .1);
    }
  }

  // 甲板上的仪器：控制柜、接线箱、爬梯、线缆盘与警示灯
  for (const [i, side] of [[2, 1], [7, -1], [13, 1], [17, -1]]) {
    const z = 11 - i * 3.6;
    const x = -2.25 + Math.sin(i * .14) * 3.36 + side * 1.72;
    cabinet(b, { x, y: 0.015, z, yaw: side > 0 ? -Math.PI / 2 : Math.PI / 2, w: .82, h: 1.55, d: .5, body: paint, trim: dark, screen, lamp: signal, plate: warm });
  }
  for (const i of [4, 10, 16]) {
    const z = 11 - i * 3.6;
    const x = -2.25 + Math.sin(i * .14) * 3.36 - 2.05;
    b.box(dark, x, .42, z, .34, .72, .26, { bevel: .04 });
    b.box(warm, x, .84, z, .38, .08, .3, { bevel: .02 });
    bolt(b, steel, x, .3, z + .16, .03, .06, 'z');
    bolt(b, steel, x, .3, z - .16, .03, .06, 'z');
    b.cyl(signal, x, .96, z, .05, .08, { segments: 10 });
  }
  ladder(b, steel, -2.25 + Math.sin(3 * .14) * 3.36 + 2.02, 0.015, 11 - 3 * 3.6, 2.6, .48, Math.PI / 2);
  for (const i of [6, 12]) {
    const z = 11 - i * 3.6;
    const x = -2.25 + Math.sin(i * .14) * 3.36 + 1.6;
    b.cyl(dark, x, .3, z, .46, .6, { rz: Math.PI / 2, segments: 20 });
    for (const s of [-1, 1]) b.cyl(steel, x + s * .32, .3, z, .5, .05, { rz: Math.PI / 2, segments: 20 });
    b.box(paint, x, .63, z, .9, .06, .9, { bevel: .02 });
  }
  for (const i of [1, 5, 9, 15, 19]) {
    const z = 11 - i * 3.6;
    const x = -2.25 + Math.sin(i * .14) * 3.36 + 2.3;
    b.box(dark, x, .34, z, .12, .62, .12, { bevel: .03 });
    b.cyl(signal, x, .72, z, .07, .14, { segments: 12 });
    b.cyl(dark, x, .62, z, .12, .06, { segments: 12 });
  }

  // 甲板上的零散器材：跟着栈道走向铺，避免落到栈道之外的空中
  const rand = rng(1401);
  for (let i = 0; i < 21; i++) {
    const z = 11 - i * 3.6;
    const x = -2.25 + Math.sin(i * .14) * 3.36;
    for (let k = 0; k < 2; k++) {
      const px = x + (rand() - 0.5) * 3.0;
      const pz = z + (rand() - 0.5) * 2.4;
      if (Math.hypot(px + 2.58, pz + 7.8) < 2.2) continue;
      const roll = rand();
      if (roll < 0.42) {
        b.box(paint, px, .22, pz, .5 + rand() * .3, .44, .4 + rand() * .2, { ry: rand() * TAU, bevel: .04 });
        b.box(dark, px, .46, pz, .54, .05, .44, { ry: rand() * TAU, bevel: .02 });
      } else if (roll < 0.74) {
        b.cyl(dark, px, .18, pz, .2, .36, { segments: 14 });
        b.cyl(steel, px, .38, pz, .24, .05, { segments: 16 });
      } else {
        for (let j = 0; j < 4; j++) b.box(warm, px + (rand() - .5) * .8, .06 + j * .09, pz + (rand() - .5) * .6, .3 + rand() * .3, .08, .28, { ry: rand() * TAU, bevel: .02 });
      }
    }
  }
}

// ---------------------------------------------------------------- rebuild-15 记忆采光中庭

function buildMemoryAtrium(b) {
  const steel = M.steel('#a89e90');
  const dark = M.darkSteel('#3b352e');
  const paint = M.painted('#8a7359');
  const cool = M.painted('#5d6b6c');
  const warm = M.painted('#a3643f');
  const rubber = M.rubber('#1b1815');
  const copper = M.copper('#a5713f');
  const glass = M.glass('#cfe2da');
  const lamp = M.glow('#ffd9a0', 1.25);
  const screen = M.glow('#9fe0c8', 1.1);

  for (let i = 0; i < 9; i++) {
    const z = 7 - i * 4.5;
    for (const sign of [-1, 1]) {
      const px = sign * 11.5;

      // 壁柱：柱础 + 法兰 + 地脚螺栓 + 柱身竖肋 + 柱头托座
      b.box(paint, px, .12, z, .96, .24, .95, { bevel: .05 });
      b.box(steel, px, .27, z, .68, .07, .68, { bevel: .02 });
      for (const dx of [-.22, .22]) for (const dz of [-.22, .22]) bolt(b, steel, px + dx, .32, z + dz, .036, .08);
      b.box(dark, px - sign * .24, 3.6, z, .1, 6.9, .46, { bevel: .02 });
      b.box(paint, px, 7.44, z, .78, .3, .78, { bevel: .04 });
      b.beam(dark, [px - sign * .2, 7.1, z], [px - sign * .62, 7.5, z], .07);

      // 壁灯与墙身管线
      b.box(dark, px - sign * .2, 2.36, z + .52, .14, .3, .16, { bevel: .03 });
      b.cyl(lamp, px - sign * .28, 2.36, z + .52, .07, .12, { segments: 10 });
      b.cyl(dark, px - sign * .22, 2.42, z + .52, .12, .06, { segments: 12 });
      b.pipe(copper, [[px - sign * .34, 5.6, z + 2.1], [px - sign * .34, 5.6, z - 2.1]], .07, { segments: 10, radial: 8 });
      b.pipe(rubber, [[px - sign * .42, 5.34, z + 2.1], [px - sign * .42, 5.34, z - 2.1]], .045, { segments: 10, radial: 6 });
      for (const dz of [-1.4, 1.4]) b.box(dark, px - sign * .38, 5.46, z + dz, .2, .1, .08, { bevel: .02 });

      // 阶梯展台上的画轴与画框
      for (let tier = 0; tier < 4; tier++) {
        const sx = sign * (8.9 + tier * .67);
        const top = .18 + tier * .17 + (.35 + tier * .34) / 2;
        if ((i + tier) % 2) continue;
        b.box(dark, sx, top + .03, z - 2.22, .6, .06, 4.1, { bevel: .015 });
        for (let k = 0; k < 3; k++) {
          b.cyl(paint, sx, top + .12, z - 3.4 + k * 1.1, .07, .62, { rx: Math.PI / 2, segments: 10 });
          b.cyl(steel, sx, top + .12, z - 3.4 + k * 1.1, .03, .66, { rx: Math.PI / 2, segments: 8 });
        }
        b.box(warm, sx, top + .28, z - 3.9, .46, .34, .1, { bevel: .02 });
      }

      // 柱脚的管线槽
      b.box(dark, px - sign * .48, .09, z, .3, .18, 1.1, { bevel: .03 });
      b.box(steel, px - sign * .48, .19, z, .26, .03, 1.0, { bevel: .01 });
    }

    // 地面：排水槽、检修盖板、地面标识带
    b.box(dark, 0, -.005, z - 1.2, 21.6, .05, .34, { bevel: .012 });
    for (let k = 0; k < 14; k++) b.box(steel, -9.9 + k * 1.52, .03, z - 1.2, .06, .03, .3, { bevel: 0 });
    for (const dx of [-6.2, 4.4]) {
      b.box(steel, dx, .0, z + .8, 1.1, .04, 1.1, { bevel: .015 });
      b.box(dark, dx, .025, z + .8, .82, .02, .82, { bevel: .01 });
      for (let k = 0; k < 4; k++) bolt(b, steel, dx + (k % 2 ? .42 : -.42), .05, z + .8 + (k < 2 ? .42 : -.42), .03, .05);
    }
    b.box(warm, 0, .008, z + 2.4, 19.4, .015, .09, { bevel: 0 });
    b.box(warm, 0, .008, z - 4.2, 19.4, .015, .09, { bevel: 0 });

    // 顶棚：井格梁、吊挂线槽、吊灯与风口
    for (let k = 0; k < 4; k++) b.box(dark, -6.6 + k * 4.4, 9.18, z, .16, .16, 4.3, { bevel: .03 });
    b.box(dark, 0, 9.26, z - 2.2, 21.6, .1, .18, { bevel: .02 });
    for (const dx of [-8.4, 8.4]) {
      b.cyl(steel, dx, 8.35, z - 2.2, .022, 1.7, { segments: 6 });
      b.box(dark, dx, 7.42, z - 2.2, .5, .18, .5, { bevel: .04 });
      b.cyl(lamp, dx, 7.26, z - 2.2, .16, .1, { segments: 14 });
    }
    b.box(cool, 0, 9.05, z + 1.6, 2.4, .22, 1.1, { bevel: .04 });
    for (let k = 0; k < 5; k++) b.box(steel, -1 + k * .5, 8.93, z + 1.6, .34, .04, .9, { bevel: 0 });
    b.pipe(rubber, [[-10.2, 8.9, z + .3], [-10.2, 8.86, z - 3.4]], .05, { segments: 8, radial: 6 });
  }

  // 走道两侧的展柜：玻璃罩 + 搁板 + 说明牌
  for (const [x, z] of [[-7.6, 4.4], [7.6, -.6], [-7.6, -5.8], [7.6, -11], [-7.6, -16.2], [7.6, -21.4]]) {
    b.box(cool, x, .52, z, 1.1, 1.04, 2.4, { bevel: .05 });
    b.box(dark, x, 1.06, z, 1.18, .1, 2.5, { bevel: .02 });
    b.box(glass, x, 1.5, z, 1.0, .8, 2.2, { bevel: .02 });
    b.box(warm, x, 1.14, z + 1.24, .6, .12, .03, { bevel: 0 });
    for (let k = 0; k < 3; k++) b.box(dark, x, 1.18 + k * .24, z, .94, .03, 2.1, { bevel: 0 });
    for (const sx of [-1, 1]) b.box(steel, x + sx * .52, .26, z, .08, .52, 2.3, { bevel: .02 });
  }

  // 中央展台：低矮的展品基座与说明牌
  for (const [x, z] of [[-3.4, 3.2], [2.6, -1.2], [-1.6, -6.6], [3.9, -9.4], [-4.6, -13.2], [1.2, -17.6]]) {
    b.box(paint, x, .26, z, 2.3, .52, 1.5, { bevel: .05 });
    b.box(dark, x, .55, z, 2.4, .08, 1.6, { bevel: .02 });
    b.box(glass, x, .78, z, 1.6, .38, .9, { bevel: .02 });
    b.box(warm, x, .95, z - .74, .7, .12, .04, { bevel: 0 });
    for (const sx of [-1, 1]) b.box(steel, x + sx * .95, .2, z, .1, .4, 1.3, { bevel: .02 });
  }

  // 采光井区域：下沉台阶、护栏与档案箱
  for (let k = 0; k < 5; k++) b.box(paint, 0, .06 + k * .16, -19.6 - k * .62, 10.6, .16, .64, { bevel: .03 });
  railing(b, steel, -5.3, -19.2, 5.3, -19.2, .72, 1.0, 1.5);
  for (const [x, z] of [[-3.6, -22.4], [3.2, -21.4], [-1.2, -24.2], [4.4, -25.4]]) {
    crate(b, { x, y: 0, z, w: 1.2, h: .9, d: .9, yaw: .2, body: paint, trim: dark, plate: warm });
    b.box(cool, x + .1, .96, z, 1.0, .12, .8, { bevel: .02 });
  }
  b.box(dark, 0, 3.2, -25.4, 1.8, 1.0, .8, { bevel: .05 });
  b.box(copper, 0, 3.8, -25.4, 1.6, .18, .7, { bevel: .03 });

  // 挂件：横幅、吊灯与吊索
  for (const [x, z] of [[-8.8, 4.6], [8.6, -4.4], [-7.6, -12.6], [7.4, -18.2]]) {
    b.cyl(dark, x, 7.0, z, .05, 4.2, { segments: 8 });
    b.box(dark, x, 5.78, z, .12, .12, 1.22, { bevel: .02 });
    b.box(warm, x, 4.9, z, .04, 1.6, 1.1, { bevel: 0 });
    b.box(dark, x, 4.12, z, .08, .08, 1.18, { bevel: .02 });
    b.cyl(lamp, x, 8.1, z, .22, .16, { segments: 16 });
    b.cyl(dark, x, 8.24, z, .3, .08, { segments: 16 });
  }
  for (let k = 0; k < 6; k++) {
    b.pipe(rubber, [[-9 + k * .22, 8.9, 6], [-9 + k * .22, 8.4, -2], [-9 + k * .22, 8.9, -12]], .028, { segments: 8, radial: 5 });
  }

  fillClutter(b, {
    x0: -10.4, x1: 10.4, z0: -26, z1: 8, y: .01, seed: 1502, density: 1.2,
    keepOut: [{ x: 2.85, z: -2.75, r: 2.2 }, { x: -6.5, z: 8, r: 2.8 }, { x: 5.5, z: 1.8, r: 2.8 }],
    palette: { steel: '#4a443c', paint: '#7d6a55', glow: '#ffd9a0' },
  });
}

// ---------------------------------------------------------------- rebuild-16 结晶堤坝

function buildSaltLevee(b) {
  const steel = M.steel('#a8adb8');
  const dark = M.darkSteel('#333845');
  const paint = M.painted('#6e7386');
  const warm = M.painted('#7a6d80');
  const rubber = M.rubber('#191b20');
  const copper = M.copper('#9a7350');
  const lamp = M.glow('#d8c4ff', 1.2);
  const screen = M.glow('#a8e0d0', 1.1);

  // 堤顶栏杆：立柱底座 + 地脚螺栓 + 线缆夹 + 柱帽
  for (const side of [-1, 1]) {
    const x = side * 4.39;
    for (let i = 0; i < 15; i++) {
      const z = 11 - i * 3.15;
      b.box(dark, x, .02, z, .3, .1, .3, { bevel: .02 });
      for (const dz of [-.1, .1]) bolt(b, steel, x, .09, z + dz, .032, .07);
      b.box(steel, x, 1.34, z, .22, .08, .22, { bevel: .02 });
      b.box(dark, x, .8, z, .2, .12, .2, { bevel: .02 });
      b.cyl(steel, x + side * .11, .86, z, .035, .2, { rz: Math.PI / 2, segments: 8 });
      b.box(paint, x, 1.46, z, .13, .22, .13, { bevel: .02 });
      b.cyl(lamp, x, 1.62, z, .05, .08, { segments: 10 });
    }
    // 堤顶路缘与伸缩缝
    for (let i = 0; i < 15; i++) {
      const z = 9.4 - i * 3.15;
      b.box(paint, side * 4.16, .07, z, .28, .14, 3.0, { bevel: .03 });
      b.box(dark, side * 4.16, .145, z - 1.4, .3, .02, .07, { bevel: 0 });
    }
    b.rod(steel, [side * 4.39, 1.28, 11], [side * 4.39, 1.28, -33], .03, { segments: 8 });
  }

  // 堤面铺装：伸缩缝、排水边沟与中线
  for (let i = 0; i < 8; i++) {
    const z = 9.4 - i * 6.3;
    b.box(paint, 0, .006, z, 8.2, .018, .045, { bevel: 0 });
    b.box(paint, 0, .006, z - 3.15, 8.2, .018, .045, { bevel: 0 });
  }
  for (const side of [-1, 1]) b.box(dark, side * 3.95, .012, -10, .18, .03, 40, { bevel: .01 });

  // 闸门站：门框 + 闸板 + 丝杆 + 蜗轮箱 + 手轮 + 地脚
  for (const [gx, gz] of [[6.4, 4.4], [6.9, -9.4], [-6.8, -15.2], [7.4, -24.2]]) {
    b.box(dark, gx, .9, gz, 2.6, 1.8, .5, { bevel: .05 });
    b.box(paint, gx, .95, gz + .28, 2.2, 1.5, .12, { bevel: .02 });
    for (let k = 0; k < 5; k++) b.box(dark, gx, .35 + k * .32, gz + .35, 2.1, .1, .08, { bevel: 0 });
    for (const sx of [-1, 1]) {
      b.box(dark, gx + sx * 1.4, .9, gz, .26, 2.1, .6, { bevel: .04 });
      bolt(b, steel, gx + sx * 1.4, .12, gz, .04, .1);
    }
    b.cyl(steel, gx, 2.1, gz, .07, 1.1, { segments: 10 });
    b.cyl(warm, gx, 2.75, gz, .32, .34, { segments: 18 });
    b.cyl(steel, gx, 2.92, gz, .42, .06, { segments: 20 });
    b.cyl(dark, gx, 2.92, gz, .12, .12, { segments: 12 });
    b.box(paint, gx, 2.1, gz + .34, .9, .12, .03, { bevel: 0 });
  }

  // 沿堤的卤水主管：法兰、管夹、支墩与阀门
  const px = 7.4;
  b.rod(copper, [px, .62, 13], [px, .62, -46], .26, { segments: 16 });
  for (let i = 0; i < 13; i++) {
    const z = 11 - i * 4.4;
    flange(b, dark, steel, px, .62, z, .38, .1, 8, 'z');
    b.box(dark, px, .18, z, .5, .36, .42, { bevel: .04 });
    b.box(paint, px, .38, z, .6, .06, .5, { bevel: .02 });
  }
  for (const z of [7.2, -3.2, -13.6, -28.2]) valve(b, { x: px, y: .62, z, axis: 'z', steel, warm, plate: paint, radius: .3 });

  // 远处的输电塔列，给平坦盐滩做出纵深
  for (let i = 0; i < 9; i++) {
    const z = 8 - i * 8.4;
    const bx = 13.5 + Math.sin(i * .7) * 3.2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.beam(dark, [bx + sx * .62, -.38, z + sz * .62], [bx + sx * .18, 7.4, z + sz * .18], .09);
    }
    for (let k = 0; k < 6; k++) {
      const yy = .2 + k * 1.25;
      const rr = .62 - (yy / 7.8) * .44;
      b.box(dark, bx, yy, z, rr * 2, .07, .07, { bevel: 0 });
      b.box(dark, bx, yy, z, .07, .07, rr * 2, { bevel: 0 });
      b.beam(dark, [bx - rr, yy, z], [bx + rr, yy + 1.2, z], .05);
    }
    for (const sx of [-1, 1]) {
      b.box(dark, bx + sx * 1.5, 7.1, z, 1.5, .1, .1, { bevel: .02 });
      for (const sz of [-1, 1]) b.cyl(warm, bx + sx * 1.5, 6.6, z + sz * .3, .07, .7, { segments: 8 });
    }
    b.box(paint, bx, 7.9, z, .5, .5, .5, { bevel: .05 });
    b.cyl(lamp, bx, 8.2, z, .06, .1, { segments: 10 });
  }
  for (let i = 0; i < 8; i++) {
    const z = 8 - i * 8.4 + 4.2;
    b.pipe(rubber, [[13.5 + Math.sin(i * .7) * 3.2, 6.6, z], [13.5 + Math.sin((i + 1) * .7) * 3.2, 6.6, z + 4.2]], .05, { segments: 8, radial: 5 });
  }

  // 盐壳板：打散大片平涂
  for (let i = 0; i < 58; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (6.4 + (i * 1.37) % 13);
    const z = 8 - (i * 2.91) % 52;
    const w = 1.1 + (i % 5) * .5;
    b.box(i % 3 ? paint : warm, x, -.36, z, w, .05, w * .8, { ry: (i * .37) % 1.5, bevel: .02 });
  }

  // 水位标尺与测量桩
  for (const [x, z] of [[5.2, 6.4], [-5.2, 1.2], [5.6, -10.6], [-5.6, -18.2], [5.2, -28.4]]) {
    b.box(dark, x, .55, z, .12, 1.8, .12, { bevel: .02 });
    for (let k = 0; k < 6; k++) b.box(k % 2 ? paint : dark, x + .07, .2 + k * .26, z, .02, .12, .13, { bevel: 0 });
    b.box(paint, x, 1.52, z, .3, .2, .3, { bevel: .03 });
  }

  // 泵房与电机
  for (const [x, z] of [[9.6, -4.4], [-9.4, -14.2], [10.8, -30.6]]) {
    b.box(paint, x, .55, z, 2.2, 1.9, 1.6, { bevel: .06 });
    b.box(dark, x, 1.55, z, 2.3, .16, 1.7, { bevel: .03 });
    b.cyl(steel, x, 1.95, z, .42, .62, { segments: 18 });
    b.cyl(dark, x, 1.95, z, .46, .1, { segments: 18 });
    b.cyl(copper, x, .55, z + 1.0, .16, .8, { rx: Math.PI / 2, segments: 12 });
    for (let k = 0; k < 4; k++) b.box(dark, x - .8 + k * .53, .9, z + .81, .34, .06, .03, { bevel: 0 });
    b.box(screen, x + .7, 1.1, z + .81, .34, .2, .02, { bevel: 0 });
  }

  fillClutter(b, {
    x0: -15, x1: -5.4, z0: -44, z1: 11, y: -.375, seed: 1603, density: 1.2,
    keepOut: [{ x: 1.74, z: -3.48, r: 2.4 }, { x: -1.37, z: 9.2, r: 2.8 }],
    palette: { steel: '#3b4049', paint: '#6a6f80', glow: '#d8c4ff' },
  });
  fillClutter(b, {
    x0: 5.4, x1: 15, z0: -44, z1: 11, y: -.375, seed: 1604, density: 1.2,
    keepOut: [{ x: 1.74, z: -3.48, r: 2.4 }],
    palette: { steel: '#3b4049', paint: '#6a6f80', glow: '#d8c4ff' },
  });
}

// ---------------------------------------------------------------- rebuild-17 祈愿秤室

function buildPrayerWeights(b) {
  const steel = M.steel('#9a8d7c');
  const dark = M.darkSteel('#332e2c');
  const paint = M.painted('#7d6a58');
  const cool = M.painted('#5a4a55');
  const warm = M.painted('#a3643f');
  const rubber = M.rubber('#191614');
  const copper = M.copper('#a06f3e');
  const lamp = M.glow('#ffc47e', 1.25);
  const screen = M.glow('#8fe6c8', 1.1);
  const gy = -1.21; // 侧平台顶面

  for (let i = 0; i < 12; i++) {
    const z = 5 - i * 3.55;
    for (const sign of [-1, 1]) {
      const px = sign * 4.42;

      // 柱础 + 法兰 + 地脚螺栓 + 柱身竖肋 + 柱头
      b.box(paint, px, .12, z, .78, .24, .8, { bevel: .05 });
      b.box(steel, px, .27, z, .56, .07, .58, { bevel: .02 });
      for (const dx of [-.18, .18]) for (const dz of [-.19, .19]) bolt(b, steel, px + dx, .32, z + dz, .034, .08);
      for (const dz of [-.14, .14]) b.box(dark, px - sign * .26, 4.4, z + dz, .08, 8.0, .1, { bevel: .02 });
      b.box(dark, px, 8.62, z, .6, .22, .7, { bevel: .04 });
      b.box(cool, px - sign * .3, 2.36, z + .34, .1, .44, .22, { bevel: .02 });
      b.cyl(lamp, px - sign * .38, 2.36, z + .34, .07, .1, { segments: 10 });
      b.box(warm, px - sign * .26, 1.3, z + .32, .03, .34, .46, { bevel: 0 });

      // 柱侧的铃与绳
      b.cyl(copper, px - sign * .42, 2.9, z - .3, .18, .3, { segments: 16 });
      b.cyl(dark, px - sign * .42, 3.12, z - .3, .05, .12, { segments: 8 });
      b.pipe(rubber, [[px - sign * .42, 3.16, z - .3], [px - sign * .42, 4.6, z - .3]], .018, { segments: 6, radial: 5 });
    }

    // 屋脊吊链：链环 + 滑轮 + 配重导轨
    b.cyl(dark, 0, 8.86, z, .09, .34, { segments: 10 });
    b.cyl(steel, 0, 8.62, z, .16, .1, { segments: 14 });
    for (const sx of [-1, 1]) {
      b.rod(dark, [sx * .3, 8.5, z], [sx * .3, 5.72, z], .028, { segments: 6 });
      for (let k = 0; k < 6; k++) b.cyl(steel, sx * .3, 8.3 - k * .46, z, .055, .05, { segments: 8 });
      b.box(dark, sx * 4.6, 4.74, z, .34, .22, .34, { bevel: .04 });
      b.cyl(warm, sx * 4.75, 4.62, z, .13, .12, { segments: 12 });
      b.box(dark, sx * 4.75, 4.4, z, .5, .12, .5, { bevel: .03 });
      b.box(steel, sx * 4.75, 4.18, z, .3, .3, .3, { bevel: .04 });
    }
  }

  // 供台与烛台：连排小件把中景填满
  for (const [x, z] of [[-3.0, 2.6], [3.0, -1.4], [-3.0, -5.6], [3.0, -9.8], [-3.0, -14], [3.0, -18.2]]) {
    b.box(paint, x, .52, z, 1.1, .06, 1.9, { bevel: .02 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(dark, x + sx * .46, .25, z + sz * .8, .07, .5, .07, { bevel: .015 });
    b.box(dark, x, .18, z, .9, .05, 1.6, { bevel: .015 });
    for (let k = 0; k < 5; k++) {
      const cz = z - .7 + k * .35;
      b.cyl(copper, x + .1, .62, cz, .05, .14, { segments: 8 });
      b.cyl(lamp, x + .1, .72, cz, .035, .07, { segments: 8 });
    }
    b.box(cool, x, .58, z + .96, .7, .12, .06, { bevel: 0 });
    b.box(warm, x + .38, .62, z - .3, .2, .3, .2, { bevel: .02 });
  }

  // 侧廊的许愿牌架（落在侧平台上）
  for (let i = 0; i < 10; i++) {
    const z = 3 - i * 3.4;
    for (const sign of [-1, 1]) {
      const x = sign * 5.9;
      b.box(dark, x, gy + .75, z, .12, 1.5, 2.2, { bevel: .02 });
      b.box(paint, x + sign * .18, gy + .75, z, .06, 1.3, 2.0, { bevel: .015 });
      for (let k = 0; k < 6; k++) {
        const py = gy + .28 + (k % 3) * .46;
        const pz = z - .8 + Math.floor(k / 3) * 1.6;
        b.box(k % 2 ? warm : cool, x + sign * .24, py, pz, .03, .3, .26, { ry: (k * .3) % .4, bevel: 0 });
      }
      b.box(steel, x + sign * .1, gy + 1.55, z, .2, .1, 2.3, { bevel: .02 });
      b.box(dark, x, gy + .04, z, .3, .08, 2.4, { bevel: .02 });
    }
  }

  // 侧平台上的家具：长凳、箱柜、香炉与经卷
  for (let i = 0; i < 8; i++) {
    const z = 2 - i * 4.6;
    for (const sign of [-1, 1]) {
      const x = sign * (7.6 + (i % 3) * .9);
      b.box(paint, x, gy + .82, z, .9, .08, 2.4, { bevel: .02 });
      for (const sz of [-1, 1]) b.box(dark, x, gy + .4, z + sz * 1.0, .6, .8, .12, { bevel: .02 });
      b.box(cool, x, gy + .92, z, .8, .2, 1.9, { bevel: .02 });
      b.cyl(copper, x, gy + 1.12, z, .24, .16, { segments: 16 });
      b.cyl(lamp, x, gy + 1.22, z, .15, .06, { segments: 14 });
      for (let k = 0; k < 4; k++) b.cyl(warm, x + .34, gy + 1.0 + k * .02, z - .5 + k * .3, .06, .5, { rx: Math.PI / 2, segments: 8 });
      b.box(dark, x, gy + .05, z, 1.0, .1, 2.5, { bevel: .02 });
    }
  }

  // 地面铺装与中轴标识
  for (let i = 0; i < 18; i++) b.box(dark, 0, .005, 8 - i * 2.4, 8.2, .02, .06, { bevel: 0 });
  for (const dx of [-2.1, 2.1]) b.box(warm, dx, .012, -10, .1, .02, 36, { bevel: 0 });
  for (let i = 0; i < 9; i++) b.box(cool, 0, .012, 6 - i * 4.2, 2.2, .018, .3, { bevel: 0 });

  // 大钟与钟架
  b.box(dark, 0, 6.6, -22.6, .3, 3.4, .3, { bevel: .04 });
  b.beam(dark, [0, 8.2, -22.6], [-1.3, 7.4, -22.6], .12);
  b.beam(dark, [0, 8.2, -22.6], [1.3, 7.4, -22.6], .12);
  b.cyl(copper, 0, 6.5, -22.6, .62, 1.1, { segments: 24 });
  b.cyl(dark, 0, 6.02, -22.6, .66, .12, { segments: 24 });
  b.cyl(steel, 0, 7.1, -22.6, .12, .3, { segments: 12 });
  b.pipe(rubber, [[0, 6.0, -22.6], [0, 5.4, -22.6]], .04, { segments: 6, radial: 5 });
  b.cyl(warm, 0, 5.3, -22.6, .1, .22, { segments: 12 });

  fillClutter(b, {
    x0: -4.2, x1: 4.2, z0: -30, z1: 9, y: .0, seed: 1704, density: 1.2,
    keepOut: [{ x: 0, z: 9.7, r: 2.6 }, { x: 0, z: 5.5, r: 2.2 }],
    palette: { steel: '#3b332c', paint: '#7a6856', glow: '#ffc47e' },
  });
}

// ---------------------------------------------------------------- rebuild-18 闭锁声闸

function buildAcousticLocks(b) {
  const steel = M.steel('#9a8e94');
  const dark = M.darkSteel('#2f2733');
  const paint = M.painted('#7d4f5c');
  const cool = M.painted('#4e3a48');
  const warm = M.painted('#a3643f');
  const rubber = M.rubber('#17131a');
  const copper = M.copper('#9c6446');
  const lamp = M.glow('#ff9e9a', 1.2);
  const screen = M.glow('#ffd0a0', 1.1);

  for (let i = 0; i < 7; i++) {
    const z = 2.2 - i * 4.7;
    const zp = z + .28;

    // 门框：门柱加劲肋 + 铰链座 + 导轨 + 门槛板
    for (const sign of [-1, 1]) {
      const px = sign * 6.43;
      b.box(dark, px, 1.0, zp, .58, 1.6, .78, { bevel: .04 });
      for (const dz of [-.3, .3]) b.box(dark, px, 3.6, zp + dz, .6, 3.4, .1, { bevel: .02 });
      for (let k = 0; k < 3; k++) b.box(cool, px, .5 + k * .5, zp + .41, .5, .12, .06, { bevel: .015 });
      for (const hy of [2.6, 3.5, 4.4]) b.cyl(copper, px - sign * .32, hy, zp, .11, .3, { rz: Math.PI / 2, segments: 12 });
      b.box(warm, px - sign * .32, 5.2, zp + .4, .06, .5, .04, { bevel: 0 });
      b.cyl(lamp, px - sign * .34, 5.55, zp, .06, .1, { segments: 10 });
    }
    // 门楣与吊挂
    b.box(dark, 0, 6.34, zp, 12.4, .3, .5, { bevel: .04 });
    for (const dx of [-4.6, -1.6, 1.6, 4.6]) {
      b.box(steel, dx, 6.1, zp, .34, .34, .58, { bevel: .04 });
      for (const dz of [-.2, .2]) bolt(b, steel, dx, 6.1, zp + dz, .034, .08, 'z');
    }
    // 门槛轨与警示条
    b.box(steel, 0, .02, zp, 12.2, .08, .5, { bevel: .02 });
    for (let k = 0; k < 12; k++) b.box(warm, -5.5 + k, .07, zp + .24, .5, .03, .12, { bevel: 0 });
    // 控制立柱（低于门扇高度，不会与旋转门叶相交）
    for (const sign of [-1, 1]) {
      const cx = sign * 5.55;
      b.box(paint, cx, .68, zp - .9, .5, 1.36, .42, { bevel: .04 });
      b.box(dark, cx, 1.4, zp - .9, .56, .08, .48, { bevel: .02 });
      b.box(screen, cx, 1.06, zp - 1.12, .3, .22, .02, { bevel: 0 });
      for (let k = 0; k < 3; k++) b.cyl(k ? lamp : steel, cx - .14 + k * .14, .84, zp - 1.13, .028, .035, { ...axisOf('f'), segments: 10 });
      b.box(warm, cx, .48, zp - 1.13, .26, .1, .02, { bevel: 0 });
      b.box(dark, cx, .06, zp - .9, .62, .12, .54, { bevel: .02 });
    }
  }

  // 地面：中央线槽格栅 + 检修盖板 + 警示带
  b.box(dark, 0, .012, -12, 1.5, .07, 30, { bevel: .015 });
  for (let k = 0; k < 26; k++) b.box(steel, 0, .05, 2.6 - k * 1.16, 1.42, .022, .07, { bevel: 0 });
  for (let i = 0; i < 8; i++) {
    const z = 3 - i * 4;
    for (const dx of [-3.4, 3.4]) {
      b.box(steel, dx, .015, z, 1.5, .05, 1.5, { bevel: .015 });
      b.box(dark, dx, .04, z, 1.2, .02, 1.2, { bevel: .01 });
      for (const s of [-1, 1]) for (const t of [-1, 1]) bolt(b, steel, dx + s * .62, .07, z + t * .62, .032, .06);
    }
    b.box(warm, -5.4, .012, z, .34, .02, 2.4, { bevel: 0 });
    b.box(warm, 5.4, .012, z, .34, .02, 2.4, { bevel: 0 });
  }

  // 顶部线槽、风管与吊架
  for (const dx of [-2.2, 2.2]) {
    b.box(dark, dx, 5.85, -12, .62, .12, 30, { bevel: .02 });
    for (let k = 0; k < 15; k++) {
      b.box(steel, dx, 5.78, 2.4 - k * 2, .66, .04, .06, { bevel: 0 });
      b.cyl(steel, dx - .22, 6.35, 2.4 - k * 2, .022, 1.05, { segments: 6 });
      b.cyl(steel, dx + .22, 6.35, 2.4 - k * 2, .022, 1.05, { segments: 6 });
    }
    for (let k = 0; k < 4; k++) b.pipe(rubber, [[dx - .2 + k * .13, 5.95, 2.6], [dx - .2 + k * .13, 5.95, -26]], .028, { segments: 6, radial: 5 });
  }
  b.cyl(cool, 0, 5.9, -12, .52, 30, { rx: Math.PI / 2, segments: 18 });
  for (let k = 0; k < 9; k++) b.cyl(steel, 0, 5.9, 2.4 - k * 3.2, .58, .07, { rx: Math.PI / 2, segments: 18 });
  for (const z of [1.2, -7.4, -16]) {
    b.box(dark, 0, 6.2, z, 1.4, .3, .5, { bevel: .04 });
    b.cyl(steel, 0, 6.55, z, .03, .7, { segments: 6 });
    b.cyl(lamp, 0, 5.95, z, .16, .1, { segments: 14 });
  }

  // 液压站与软管束
  for (const [x, z] of [[4.7, 3.4], [-4.7, -5.2], [4.9, -15.4], [-4.6, -22.6]]) {
    b.box(paint, x, .55, z, 1.5, 1.1, 1.1, { bevel: .05 });
    b.box(dark, x, 1.16, z, 1.6, .12, 1.2, { bevel: .02 });
    b.cyl(steel, x - .42, 1.5, z, .26, .56, { segments: 16 });
    b.cyl(copper, x + .42, 1.5, z, .26, .56, { segments: 16 });
    for (let k = 0; k < 4; k++) b.cyl(dark, x - .42 + k * .28, 1.82, z, .24, .06, { segments: 14 });
    b.cyl(warm, x, 1.86, z, .05, .3, { segments: 8 });
    b.box(screen, x + .4, .95, z + .56, .34, .2, .02, { bevel: 0 });
    for (let k = 0; k < 3; k++) b.pipe(rubber, [[x - .3 + k * .2, 1.5, z + .5], [x - .3 + k * .2, .5, z + 1.4], [x - .3 + k * .2, .16, z + 2.4]], .045, { segments: 12, radial: 6 });
  }

  // 远端设备舱
  b.box(dark, 0, 1.6, -27.6, 9.2, 3.2, .7, { bevel: .05 });
  for (let k = 0; k < 7; k++) {
    b.box(cool, -3.6 + k * 1.2, 1.6, -28.0, .9, 2.4, .16, { bevel: .03 });
    b.box(dark, -3.6 + k * 1.2, 1.6, -28.1, .78, 2.2, .06, { bevel: .02 });
    b.cyl(k % 2 ? lamp : steel, -3.6 + k * 1.2, 2.9, -28.16, .04, .04, { ...axisOf('f'), segments: 8 });
  }
  b.box(paint, 0, 3.5, -27.6, 9.4, .4, .9, { bevel: .04 });
  b.pipe(copper, [[-4.2, 3.1, -27.2], [-4.2, 5.6, -27.2], [4.2, 5.6, -27.2]], .08, { segments: 12, radial: 8 });

  fillClutter(b, {
    x0: -5.6, x1: 5.6, z0: -26, z1: 6, y: .0, seed: 1805, density: 1.1,
    keepOut: [{ x: -1.85, z: -.85, r: 2.2 }, { x: .65, z: 9.15, r: 2.6 }],
    palette: { steel: '#382f3c', paint: '#6f4a56', glow: '#ff9e9a' },
  });
}

// ---------------------------------------------------------------- rebuild-19 潮汐高架渠

function buildTidalAqueduct(b) {
  const steel = M.steel('#94a3ab');
  const dark = M.darkSteel('#26333b');
  const paint = M.painted('#4a6b73');
  const warm = M.painted('#6a5a4e');
  const rubber = M.rubber('#141a1d');
  const copper = M.copper('#9c6a42');
  const lamp = M.glow('#a8d8e8', 1.2);
  const signal = M.glow('#ffb877', 1.1);
  const screen = M.glow('#ffe0a8', 1.1);

  // 左岸前景：系缆桩、护栏、垃圾栅、起重机、货箱与工具柜
  for (const z of [7.4, 3.2, -1.0, -5.2, -9.4, -13.6, -17.8]) {
    b.cyl(dark, -11.3, .42, z, .17, .78, { segments: 14 });
    b.cyl(steel, -11.3, .84, z, .26, .12, { segments: 16 });
    b.box(paint, -11.3, .05, z, .56, .1, .56, { bevel: .02 });
    for (const s of [-1, 1]) for (const t of [-1, 1]) bolt(b, steel, -11.3 + s * .19, .11, z + t * .19, .03, .06);
  }
  railing(b, steel, -11.5, 9.4, -11.5, -20, .01, 1.05, 2.4);
  railing(b, steel, -7.9, 9.4, -7.9, -20, .01, 1.05, 2.4);
  for (const z of [7.6, 1.2, -5.4]) {
    b.box(dark, -7.78, .55, z, .3, 1.1, 2.4, { bevel: .03 });
    for (let k = 0; k < 7; k++) b.box(steel, -7.62, .12 + k * .16, z, .06, .06, 2.2, { bevel: 0 });
    b.box(paint, -7.74, 1.18, z, .4, .16, 2.6, { bevel: .03 });
    b.box(warm, -7.74, .6, z, .06, .3, 1.1, { bevel: 0 });
  }
  // 起重机：塔身 + 吊臂 + 拉索 + 配重 + 吊钩
  b.box(dark, -10.1, 1.4, -11.4, 1.5, 2.8, 1.5, { bevel: .05 });
  b.box(paint, -10.1, 2.9, -11.4, 1.7, .2, 1.7, { bevel: .03 });
  for (const s of [-1, 1]) {
    b.beam(dark, [-10.1 + s * .55, 2.9, -11.4], [-10.1 + s * .3, 7.4, -11.4], .13);
    b.beam(dark, [-10.1 + s * .55, 2.9, -11.4], [-10.1 + s * .62, 2.9, -11.4], .09);
  }
  b.beam(dark, [-10.1, 7.3, -11.4], [-6.2, 9.1, -11.4], .16);
  b.beam(dark, [-10.1, 7.3, -11.4], [-12.6, 6.4, -11.4], .14);
  b.pipe(rubber, [[-6.2, 9.1, -11.4], [-6.2, 4.4, -11.4]], .04, { segments: 8, radial: 6 });
  b.cyl(steel, -6.2, 4.3, -11.4, .12, .5, { segments: 12 });
  b.cyl(dark, -6.2, 4.0, -11.4, .2, .18, { segments: 12 });
  b.box(warm, -12.6, 6.2, -11.4, 1.1, .7, 1.0, { bevel: .04 });
  b.cyl(lamp, -10.1, 7.7, -11.4, .1, .14, { segments: 12 });
  for (let k = 0; k < 4; k++) b.beam(dark, [-10.7 + k * .4, 1.0, -12.2], [-10.7 + k * .4, 1.0, -10.6], .07);
  // 货箱与工具
  for (const [x, z, w, h, d, yaw] of [
    [-9.6, 5.2, 2.4, 1.3, 1.3, .12], [-9.5, 3.4, 1.2, .9, 1.0, -.3], [-9.7, -3.6, 2.6, 1.2, 1.2, .05],
    [-9.4, -8.2, 1.6, 1.1, 1.1, .4], [-9.8, -16.2, 2.2, 1.4, 1.3, -.12], [-9.5, -18.4, 1.3, .9, 1.1, .2],
  ]) {
    b.box(warm, x, .04 + h / 2, z, w, h, d, { ry: yaw, bevel: .05 });
    b.box(dark, x, .04 + h + .05, z, w * 1.03, .1, d * 1.03, { ry: yaw, bevel: .02 });
    for (const s of [-1, 1]) b.box(dark, x + Math.cos(yaw) * s * w * .48, .04 + h / 2, z - Math.sin(yaw) * s * w * .48, .07, h * .94, d * .98, { ry: yaw, bevel: .015 });
    for (let k = 0; k < 3; k++) b.box(paint, x + Math.sin(yaw) * (d / 2 + .01), .25 + k * .38, z + Math.cos(yaw) * (d / 2 + .01), w * .5, .1, .02, { ry: yaw, bevel: 0 });
  }
  for (const [x, z, yaw] of [[-8.6, .6, -.2], [-8.5, -12.2, .3], [-8.7, -20.4, -.4]]) {
    cabinet(b, { x, y: .02, z, yaw, w: .9, h: 1.5, d: .55, body: paint, trim: dark, screen, lamp: signal, plate: warm });
  }
  for (const [x, z] of [[-9.4, 6.4], [-9.5, -3.6], [-9.6, -12.4], [-9.4, -19.4]]) {
    b.cyl(dark, x, 2.6, z, .07, 5.2, { segments: 10 });
    b.cyl(dark, x, .12, z, .18, .24, { segments: 12 });
    b.beam(dark, [x, 5.1, z], [x + .8, 5.35, z], .07);
    b.box(lamp, x + .8, 5.25, z, .46, .09, .24, { bevel: .02 });
    b.box(dark, x + .8, 5.34, z, .52, .07, .3, { bevel: .02 });
  }
  // 管材堆与油桶
  for (let k = 0; k < 7; k++) {
    const y = .14 + Math.floor(k / 3) * .28;
    const ox = (k % 3) * .3;
    b.cyl(paint, -10.2 + ox, y, -14.6, .13, 2.6, { rx: Math.PI / 2, segments: 12 });
  }
  for (let k = 0; k < 5; k++) b.cyl(warm, -8.9, .42, -6.4 + k * .44, .28, .84, { segments: 16 });

  // 桥墩：承台 + 翼墙 + 爬梯 + 水位标
  for (let i = 0; i < 6; i++) {
    const z = 11 - i * 10.6;
    for (const px of [-6.5, 6.3]) {
      b.box(dark, px, -1.5, z, 1.3, .9, 1.7, { bevel: .05 });
      b.box(paint, px, .5, z, .72, 3.2, 1.26, { bevel: .05 });
      b.box(dark, px, 2.2, z, .82, .3, 1.36, { bevel: .03 });
      b.box(warm, px, -.2, z + .66, .5, .9, .06, { bevel: 0 });
      for (const sz of [-1, 1]) bolt(b, steel, px, 2.38, z + sz * .5, .034, .07);
      ladder(b, steel, px + .48, -1.6, z, 3.6, .46, -Math.PI / 2);
    }
  }

  // 桥面：伸缩缝、落水管、检修走道与灯柱
  for (let i = 0; i < 6; i++) {
    const z = 11 - i * 10.6;
    b.box(dark, -.3, 2.92, z, 22.6, .06, .5, { bevel: .02 });
    for (let k = 0; k < 18; k++) b.box(steel, -10.9 + k * 1.22, 2.96, z, .1, .03, .44, { bevel: 0 });
    for (const px of [-8.4, 8.4]) {
      b.cyl(paint, px, 3.5, z, .07, 1.2, { segments: 10 });
      b.box(dark, px, 4.12, z, .5, .12, .3, { bevel: .02 });
      b.box(lamp, px, 4.02, z, .42, .07, .24, { bevel: .02 });
      b.pipe(copper, [[px, 2.9, z + .4], [px, 1.6, z + .5], [px, .2, z + .6]], .06, { segments: 10, radial: 7 });
    }
    b.box(dark, 3.4, 2.36, z, 1.1, .22, 22.6, { bevel: .02 });
    for (let k = 0; k < 10; k++) b.box(steel, 3.4, 2.24, z - 10 + k * 2.2, 1.0, .02, .07, { bevel: 0 });
  }

  // 水面：浮标、系缆、栈桥、货箱驳船与导向桩
  for (const [x, z] of [[-3.6, -2.4], [2.4, -9.8], [-4.8, -17.2], [1.6, -24.6], [-2.2, -31.4], [3.2, -38.2]]) {
    b.cyl(warm, x, -1.42, z, .34, .62, { segments: 16 });
    b.cyl(dark, x, -1.08, z, .07, .5, { segments: 8 });
    b.cyl(signal, x, -.8, z, .07, .12, { segments: 10 });
    b.pipe(rubber, [[x, -1.7, z], [x + .9, -1.75, z + 1.4], [x + 1.6, -1.7, z + 2.8]], .035, { segments: 10, radial: 6 });
  }
  for (let i = 0; i < 8; i++) {
    const z = 4 - i * 5.4;
    for (const px of [-4.2, 4.2]) {
      b.cyl(dark, px, -1.0, z, .14, 1.6, { segments: 10 });
      b.cyl(steel, px, -.16, z, .2, .12, { segments: 12 });
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = -4 - i * 6.2;
    b.box(dark, -6.0, -1.66, z, 5.2, .18, 1.2, { bevel: .03 });
    for (let k = 0; k < 9; k++) b.box(steel, -8.2 + k * .55, -1.55, z, .1, .03, 1.1, { bevel: 0 });
    for (const s of [-1, 1]) b.cyl(dark, -6.0 + s * 2.3, -1.82, z, .22, .34, { rx: Math.PI / 2, segments: 12 });
  }
  b.box(warm, -6.0, -1.2, -12, 1.4, .7, 1.1, { bevel: .04 });
  b.box(paint, -5.4, -1.22, -16.4, 1.2, .64, 1.0, { bevel: .04 });
  b.box(dark, -6.8, -1.22, -20.2, 1.1, .6, .9, { bevel: .04 });

  // 原有楼群的屋顶设备、阳台与外挂梯（高度与 v40 原始建筑保持一致）
  for (let i = 0; i < 12; i++) {
    const z = 11 - i * 5.3;
    for (let j = 0; j < 3; j++) {
      const bx = 13.75 + j * 3.2;
      const h = 3.2 + sample(i * 37 + j) * 9;
      const w = 2.75 + sample(i + j * 19);
      b.box(dark, bx, h + .45, z, 1.1, .5, .9, { ry: .2, bevel: .04 });
      b.cyl(paint, bx + .7, h + .9, z + .5, .3, 1.1, { segments: 12 });
      b.cyl(dark, bx + .7, h + 1.48, z + .5, .32, .08, { segments: 12 });
      b.box(steel, bx - .8, h + .7, z - .4, .7, .8, .5, { bevel: .04 });
      for (let k = 0; k < 3; k++) b.box(dark, bx - .8, h + .4 + k * .22, z - .16, .58, .06, .04, { bevel: 0 });
      b.box(paint, bx - w * .5, h - 1.2, z + 1.2, .5, .1, 1.2, { bevel: .02 });
      b.rod(steel, [bx - w * .5, h - .6, z + 1.2], [bx - w * .5, h - .1, z + 1.2], .025, { segments: 6 });
    }
  }

  // 更远一层的浮空楼群，给天际线补密度
  for (let i = 0; i < 9; i++) {
    const z = 2 - i * 6.4;
    for (let j = 0; j < 2; j++) {
      const bx = 23.5 + j * 5.2;
      const h = 5 + ((i * 13 + j * 7) % 10);
      b.box(paint, bx, h / 2 - .54, z, 3.4, h, 3.8, { bevel: .05 });
      b.box(dark, bx, h - .38, z, 3.6, .32, 4.0, { bevel: .04 });
      for (let f = 0; f < Math.max(1, Math.floor(h / 2.6)); f++) {
        b.box(dark, bx, .9 + f * 2.4, z - 1.92, 2.6, 1.0, .05, { bevel: 0 });
        b.box(lamp, bx, .9 + f * 2.4, z - 1.95, 2.2, .74, .03, { bevel: 0 });
      }
      b.box(dark, bx + .7, h + .1, z + .8, 1.1, .6, .9, { ry: .3, bevel: .04 });
      b.cyl(steel, bx - .9, h + .1, z - .7, .34, .9, { segments: 12 });
    }
  }

  fillClutter(b, {
    x0: -11.6, x1: -7.2, z0: -22, z1: 10, y: .02, seed: 1907, density: 1.2,
    keepOut: [{ x: -5.35, z: 2.05, r: 2.2 }, { x: -7.9, z: 14.2, r: 2.6 }],
    palette: { steel: '#2c3a42', paint: '#4e6a70', glow: '#a8d8e8' },
  });
}

// ---------------------------------------------------------------- 分发

function build(scene, context) {
  const b = new Builder();
  let count = 0;
  const add = b.add.bind(b);
  b.add = (...args) => { count++; return add(...args); };

  switch (context.which) {
    case 'rebuild-14': buildStarRail(b); break;
    case 'rebuild-15': buildMemoryAtrium(b); break;
    case 'rebuild-16': buildSaltLevee(b); break;
    case 'rebuild-17': buildPrayerWeights(b); break;
    case 'rebuild-18': buildAcousticLocks(b); break;
    case 'rebuild-19': buildTidalAqueduct(b); break;
    default: break;
  }

  const group = b.build(scene, { name: 'V43 建模补强 · 第 3 组' });
  group.userData.parts = count;
  return { group, animate: null };
}
