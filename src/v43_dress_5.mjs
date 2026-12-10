// V43 建模补强 · 第 5 组
// 场地：rebuild-23 泡沫港湾 / rebuild-24 燕影悬架 / rebuild-25 名誉交易厅 /
//       rebuild-26 黑星光学井 / rebuild-27 断开的双桥 / rebuild-28 热异常竖井
// 密度优先：地面与中景铺满，镜头走廊与人物锚点留空。
// 建模用 v43_kit_3d.mjs 的 Builder / M；禁止 Math.random、Date、performance.now。
import { Builder, M, THREE, TAU, rng, bevelBox } from './v43_kit_3d.mjs';
import { fillCity, fillClutter } from './v43_city_fill.mjs';

const ROOMS = new Set(['rebuild-23', 'rebuild-24', 'rebuild-25', 'rebuild-26', 'rebuild-27', 'rebuild-28']);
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
    case 'rebuild-23': foamHarbour(b); break;
    case 'rebuild-24': swallowViaduct(b); break;
    case 'rebuild-25': honourExchange(b); break;
    case 'rebuild-26': starObservatory(b); break;
    case 'rebuild-27': splitBridge(b); break;
    case 'rebuild-28': thermalCore(b); break;
    default: break;
  }
  const group = b.build(scene, { name: 'V43 建模补强 · 第 5 组' });
  return { group, animate: null };
}

// ---------------------------------------------------------------- 通用零件

const _m4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _eul = new THREE.Euler();
const _pos = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

/** 先侧倾/俯仰再绕 Y 偏航的盒体（掀起、塌落的板块）。 */
function tilted(b, material, x, y, z, w, h, d, { yaw = 0, pitch = 0, roll = 0, bevel } = {}) {
  _quat.setFromEuler(_eul.set(pitch, yaw, roll, 'YXZ'));
  _m4.compose(_pos.set(x, y, z), _quat, _one);
  return b.add(bevelBox(w, h, d, bevel), material, _m4);
}

/** 栏杆：立柱 + 两道横杆（沿 XZ 直线段）。 */
function rail(b, mat, x0, z0, x1, z1, y, h = 1.05, spacing = 2.4) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const n = Math.max(2, Math.round(len / spacing) + 1);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    b.cyl(mat, x0 + dx * t, y + h / 2, z0 + dz * t, 0.045, h, { segments: 6 });
  }
  b.rod(mat, [x0, y + h, z0], [x1, y + h, z1], 0.035, { segments: 6 });
  b.rod(mat, [x0, y + h * 0.52, z0], [x1, y + h * 0.52, z1], 0.026, { segments: 6 });
}

/** 梯子：两根立柱 + 横档。axis='x' 表示梯面沿 X 方向排开。 */
function ladder(b, mat, x, y, z, h, axis = 'z') {
  for (const s of [-1, 1]) {
    if (axis === 'x') b.cyl(mat, x, y + h / 2, z + s * 0.22, 0.04, h, { segments: 6 });
    else b.cyl(mat, x + s * 0.22, y + h / 2, z, 0.04, h, { segments: 6 });
  }
  const rungs = Math.max(2, Math.floor(h / 0.32));
  for (let i = 1; i <= rungs; i++) {
    const ry = y + i * (h / (rungs + 1));
    if (axis === 'x') b.cyl(mat, x, ry, z, 0.03, 0.46, { rz: Math.PI / 2, segments: 6 });
    else b.cyl(mat, x, ry, z, 0.03, 0.46, { rx: Math.PI / 2, segments: 6 });
  }
}

/** 木箱 / 货箱（y 为底面）。 */
function crate(b, mat, trim, x, y, z, s = 1, yaw = 0) {
  b.box(mat, x, y + s / 2, z, s * 1.2, s, s * 1.05, { ry: yaw, bevel: 0.05 });
  b.box(trim, x, y + s + 0.03, z, s * 1.24, 0.06, s * 1.09, { ry: yaw, bevel: 0.02 });
}

/** 油桶（y 为底面）。 */
function barrel(b, mat, rim, x, y, z, s = 0.62) {
  b.cyl(mat, x, y + s / 2, z, s * 0.45, s, { segments: 12 });
  b.cyl(rim, x, y + s * 0.24, z, s * 0.47, 0.05, { segments: 12 });
  b.cyl(rim, x, y + s * 0.74, z, s * 0.47, 0.05, { segments: 12 });
}

/** 灯杆：立柱 + 挑臂 + 灯头（发光件很小）。 */
function mast(b, pole, glow, x, y, z, height, yaw = 0, arm = 1.1) {
  b.cyl(pole, x, y + height / 2, z, 0.09, height, { segments: 10 });
  b.cyl(pole, x, y + 0.14, z, 0.22, 0.28, { segments: 12 });
  const ax = x + Math.sin(yaw) * arm, az = z + Math.cos(yaw) * arm;
  b.beam(pole, [x, y + height - 0.12, z], [ax, y + height + 0.1, az], 0.09);
  b.box(glow, ax, y + height, az, 0.44, 0.09, 0.24, { ry: yaw });
  b.box(pole, ax, y + height + 0.08, az, 0.52, 0.07, 0.3, { ry: yaw });
}

/** 系缆桩。 */
function bollard(b, mat, x, y, z, h = 0.55) {
  b.cyl(mat, x, y + h / 2, z, 0.17, h, { segments: 12 });
  b.cyl(mat, x, y + h, z, 0.24, 0.1, { segments: 12 });
  b.cyl(mat, x, y + 0.04, z, 0.27, 0.08, { segments: 12 });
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

/** 集装箱（波纹肋做成少量长条，省零件）。 */
function container(b, mat, trim, x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  b.box(mat, x, y + 1.3, z, 2.44, 2.6, 6.06, { ry: yaw, bevel: 0.05 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lx = sx * 1.2, lz = sz * 3.0;
    b.box(trim, x + lx * c + lz * s, y + 1.3, z - lx * s + lz * c, 0.14, 2.66, 0.14, { ry: yaw, bevel: 0.02 });
  }
  for (let i = -3; i <= 3; i += 2) {
    const lx = i * 0.66, lz = 3.06;
    b.box(trim, x + lx * c + lz * s, y + 1.3, z - lx * s + lz * c, 0.09, 2.3, 0.1, { ry: yaw, bevel: 0 });
  }
}

/** 集装箱堆。 */
function containerStack(b, x, y, z, yaw, colors, trim, stacks, rand) {
  for (let k = 0; k < stacks; k++) {
    const mat = colors[Math.floor(rand() * colors.length)];
    const ox = (rand() - 0.5) * 0.26, oz = (rand() - 0.5) * 0.26;
    container(b, mat, trim, x + ox, y + k * 2.62, z + oz, yaw + (rand() - 0.5) * 0.06);
  }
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
  b.box(glow, ax, y + height + 5.3, az, 0.32, 0.32, 0.32);
  b.rod(trim, [ax, y + height, az], [ax, y + height - 3.2, az], 0.05, { segments: 8 });
  b.box(trim, ax, y + height - 3.4, az, 0.6, 0.4, 0.6, { ry: yaw, bevel: 0.05 });
}

/** 塔式起重机：格构塔身 + 吊臂 + 配重 + 吊钩。 */
function towerCrane(b, mat, trim, glow, x, y, z, height, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [px, pz] = at(sx * 0.62, sz * 0.62);
    b.cyl(mat, px, y + height / 2, pz, 0.09, height, { segments: 6 });
  }
  for (let k = 0; k < Math.floor(height / 2.2); k++) {
    const yy = y + 1.1 + k * 2.2;
    for (const side of [-1, 1]) {
      const [ax, az] = at(side * 0.62, -0.62), [bx, bz] = at(-side * 0.62, -0.62);
      b.rod(trim, [ax, yy, az], [bx, yy + 2.2, bz], 0.05, { segments: 5 });
    }
    const [ax, az] = at(-0.62, 0.62), [bx, bz] = at(0.62, 0.62);
    b.rod(trim, [ax, yy, az], [bx, yy, bz], 0.045, { segments: 5 });
  }
  const [jx, jz] = at(0, 0);
  b.box(mat, jx, y + height + 0.5, jz, 1.5, 1.1, 1.5, { ry: yaw, bevel: 0.06 });
  const [tx, tz] = at(3.4, 0), [cx, cz] = at(-2.1, 0);
  b.beam(mat, [jx, y + height + 1.0, jz], [tx, y + height + 1.0, tz], 0.42, 0.5);
  b.beam(mat, [jx, y + height + 1.0, jz], [cx, y + height + 1.0, cz], 0.42, 0.5);
  b.box(trim, cx, y + height + 1.25, cz, 1.3, 1.0, 1.3, { ry: yaw, bevel: 0.06 });
  b.rod(mat, [jx, y + height + 1.5, jz], [tx, y + height + 1.35, tz], 0.035, { segments: 5 });
  b.rod(trim, [jx, y + height + 1.5, jz], [cx, y + height + 1.35, cz], 0.035, { segments: 5 });
  b.box(glow, jx, y + height + 1.85, jz, 0.24, 0.24, 0.24);
  b.rod(trim, [tx, y + height + 0.95, tz], [tx, y + height - 6.5, tz], 0.035, { segments: 5 });
  b.box(trim, tx, y + height - 6.8, tz, 0.55, 0.5, 0.55, { ry: yaw, bevel: 0.05 });
}

/** 储罐：筒体 + 顶盖 + 环梁 + 爬梯。 */
function tank(b, body, trim, x, y, z, r, h, glow) {
  b.cyl(body, x, y + h / 2, z, r, h, { segments: 20 });
  b.cyl(trim, x, y + h + 0.18, z, r * 1.04, 0.36, { segments: 20, radiusTop: r * 0.25 });
  for (let k = 1; k < 3; k++) b.cyl(trim, x, y + h * k / 3, z, r * 1.05, 0.12, { segments: 20 });
  b.cyl(trim, x, y + 0.12, z, r * 1.06, 0.24, { segments: 20 });
  b.cyl(body, x, y + h + 0.62, z, r * 0.16, 0.9, { segments: 10 });
  b.box(glow, x, y + h + 1.1, z, 0.22, 0.2, 0.22);
  ladder(b, trim, x + r * 1.02, y, z, h, 'x');
}

/** 棚屋：墙 + 坡屋顶 + 门 + 窗 + 山墙。 */
function shed(b, wall, roof, trim, glass, x, y, z, w, d, h, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  b.box(wall, x, y + h / 2, z, w, h, d, { ry: yaw, bevel: 0.06 });
  const [rx, rz] = at(0, 0);
  b.box(roof, rx, y + h + 0.34, rz, w * 1.08, 0.42, d * 1.08, { ry: yaw, bevel: 0.08 });
  for (const sx of [-1, 1]) {
    const [px, pz] = at(sx * w * 0.34, d / 2);
    b.box(trim, px, y + h * 0.52, pz, w * 0.16, h * 0.9, 0.12, { ry: yaw, bevel: 0.02 });
  }
  const [dx, dz] = at(w * 0.22, d / 2 + 0.03);
  b.box(trim, dx, y + h * 0.3, dz, w * 0.2, h * 0.6, 0.1, { ry: yaw, bevel: 0.02 });
  for (let i = 0; i < 3; i++) {
    const [gx, gz] = at(-w * 0.28 + i * w * 0.22, d / 2 + 0.04);
    b.box(glass, gx, y + h * 0.66, gz, w * 0.12, h * 0.2, 0.05, { ry: yaw, bevel: 0 });
  }
  b.box(trim, x, y + h + 0.62, z, w * 0.9, 0.3, d * 0.9, { ry: yaw, bevel: 0.05 });
}

/** 栈桥格栅走道（含两侧栏杆）。 */
function catwalk(b, deck, railMat, x0, z0, x1, z1, y, width = 1.2) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const ang = Math.atan2(dz, dx);
  const steps = Math.max(2, Math.round(len / 2.6));
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    b.box(deck, x0 + dx * t, y, z0 + dz * t, len / steps + 0.06, 0.1, width, { ry: -ang, bevel: 0.02 });
  }
  const nx = Math.sin(ang) * width / 2, nz = -Math.cos(ang) * width / 2;
  rail(b, railMat, x0 + nx, z0 + nz, x1 + nx, z1 + nz, y + 0.05, 1.0, 2.4);
  rail(b, railMat, x0 - nx, z0 - nz, x1 - nx, z1 - nz, y + 0.05, 1.0, 2.4);
}

/** 圆筒储罐立式组（筒仓群）。 */
function silo(b, body, trim, glow, x, y, z, r, h) {
  b.cyl(body, x, y + h / 2, z, r, h, { segments: 16 });
  b.cyl(trim, x, y + h + 0.22, z, r * 1.08, 0.44, { segments: 16, radiusTop: r * 0.2 });
  b.cyl(trim, x, y + 0.2, z, r * 1.12, 0.4, { segments: 16 });
  for (let k = 1; k < 3; k++) b.cyl(trim, x, y + h * k / 3, z, r * 1.06, 0.11, { segments: 16 });
  ladder(b, trim, x + r * 1.02, y, z, h, 'x');
  b.box(glow, x, y + h + 0.52, z, 0.18, 0.18, 0.18);
}

// ---------------------------------------------------------------- rebuild-23 泡沫港湾

function foamHarbour(b) {
  const rand = rng(2301);
  const dark = M.darkSteel('#2b373f');
  const steel = M.steel('#87959e');
  const rust = M.painted('#8b4f3b');
  const rustDark = M.painted('#5c4437');
  const concrete = M.concrete('#5a6a71');
  const concreteLight = M.concrete('#76878e');
  const wood = M.painted('#6a523f');
  const weed = M.painted('#3d4a38');
  const glow = M.glow('#ffb473', 1.5);
  const glass = M.glow('#ffd7a8', 1.0);
  const lampGlass = M.glow('#ffdfc0', 0.75);
  const rubber = M.rubber('#191c1f');
  const WY = -1.19;

  const palette = {
    road: '#3a4046', kerb: '#5b666f', mark: '#cfc3ad', wallA: '#596a72', wallB: '#6b6155', wallC: '#46545e',
    trim: '#2a323a', window: '#ffbe86', lamp: '#ffcf9c', boxA: '#8a4f3c', boxB: '#3c5b66', boxC: '#6a7057', crate: '#5b6358',
  };

  // 对岸港区：把地平线铺成一座工厂城市
  fillCity(b, {
    x0: -50, x1: 50, z0: -98, z1: -74, y: WY + 0.3, seed: 231, density: 0.9,
    keepOut: [], roadStep: 17, blockHeight: [8, 19], cars: false, palette,
  });

  // 对岸护岸墙、压顶与系缆桩
  for (let i = 0; i < 22; i++) {
    const x = -50 + i * 4.6;
    b.box(concrete, x, WY + 0.8, -73.2, 4.4, 2.6, 2.0, { bevel: 0.06 });
    b.box(concreteLight, x, WY + 2.18, -73.2, 4.5, 0.2, 2.2, { bevel: 0.03 });
    if (i % 3 === 0) bollard(b, dark, x, WY + 2.28, -73.2, 0.5);
    if (i % 5 === 1) mast(b, dark, glow, x, WY + 2.28, -74.6, 6.4, Math.PI, 1.1);
  }

  // 对岸的烟囱、筒仓与塔吊剪影
  for (const [cx, cz, ch] of [[-34, -86, 22], [-6, -90, 27], [21, -84, 19], [40, -88, 24]]) {
    b.cyl(concrete, cx, WY + ch / 2, cz, 1.5, ch, { segments: 14, radiusTop: 0.9 });
    for (let k = 1; k < 4; k++) b.cyl(concreteLight, cx, WY + ch * k / 4, cz, 1.35, 0.36, { segments: 14 });
    b.cyl(rust, cx, WY + ch + 0.5, cz, 1.0, 1.0, { segments: 14 });
    b.box(glow, cx, WY + ch + 1.2, cz, 0.26, 0.26, 0.26);
    for (const s of [-1, 1]) b.rod(dark, [cx, WY + ch - 0.4, cz], [cx + s * 5.5, WY, cz + s * 2.4], 0.06, { segments: 5 });
  }
  for (const [gx, gz] of [[-24, -82], [-19, -83], [8, -86], [12, -84], [33, -80]]) {
    silo(b, concrete, dark, glow, gx, WY + 0.3, gz, 2.4, 13 + rand() * 5);
  }
  towerCrane(b, rust, dark, glow, -42, WY + 0.3, -80, 19, 0.7);
  towerCrane(b, rust, dark, glow, 30, WY + 0.3, -84, 21, -0.5);
  gantry(b, 2, WY + 0.3, -78, 13, 11, dark, steel, glow, 0.1);

  // 左侧船厂：滑道、下水船体、厂房与堆场
  for (let i = 0; i < 9; i++) {
    const z = -22 - i * 4.2;
    b.box(concrete, -44 + i * 0.2, WY + 0.25, z, 9.2, 0.6, 4.0, { bevel: 0.05 });
    b.box(concreteLight, -44 + i * 0.2, WY + 0.6, z - 1.4, 8.8, 0.22, 1.2, { bevel: 0.03 });
  }
  for (let i = 0; i < 9; i++) {
    const z = -24 - i * 3.4;
    b.box(rustDark, -41 + i * 0.5, WY + 2.1 + i * 0.42, z, 5.6 - i * 0.4, 2.6 - i * 0.18, 3.0, { bevel: 0.1 });
    b.box(rust, -41 + i * 0.5, WY + 3.4 + i * 0.42, z, 4.4 - i * 0.35, 0.22, 2.6, { bevel: 0.04 });
  }
  shed(b, concrete, rust, dark, glass, -36, WY + 0.3, -52, 13, 9, 8.5, 0.2);
  shed(b, concreteLight, rustDark, dark, glass, -48, WY + 0.3, -38, 9, 7, 7.0, -0.3);
  towerCrane(b, rust, dark, glow, -30, WY + 0.3, -46, 17, -0.9);
  const boxColors = [M.painted('#8a4f3c'), M.painted('#3c5b66'), M.painted('#6a7057'), M.painted('#8a8478')];
  for (let i = 0; i < 5; i++) containerStack(b, -52 + i * 4.6, WY + 0.3, -60 + (i % 2) * 4, 0.06 + rand() * 0.1, boxColors, dark, 1 + Math.floor(rand() * 2), rand);
  for (let i = 0; i < 5; i++) mast(b, dark, glow, -50 + i * 5.2, WY + 0.3, -28 - (i % 2) * 5, 6.8, 0, 1.2);
  for (let i = 0; i < 8; i++) crate(b, M.painted('#5f6a55'), dark, -50 + rand() * 18, WY + 0.3, -44 + rand() * 12, 1.1 + rand() * 0.5, rand() * TAU);

  // 右侧作业码头：岸壁、集装箱场、门吊、仓库与车辆
  b.box(concrete, 29, WY + 0.2, -54, 22, 2.4, 40, { bevel: 0.1 });
  b.box(concreteLight, 29, WY + 1.45, -54, 22.4, 0.22, 40.4, { bevel: 0.04 });
  for (let i = 0; i < 10; i++) {
    const z = -36 - i * 4.2;
    bollard(b, dark, 18.6, WY + 1.5, z, 0.55);
    b.cyl(rubber, 18.3, WY + 0.5, z, 0.42, 0.3, { rz: Math.PI / 2, segments: 12 });
  }
  for (let i = 0; i < 5; i++) containerStack(b, 22 + (i % 2) * 5.4, WY + 1.5, -40 - i * 5.2, 0.02, boxColors, dark, 2, rand);
  gantry(b, 27, WY + 1.5, -44, 14, 12, dark, steel, glow, 0.06);
  gantry(b, 27, WY + 1.5, -62, 14, 12, dark, steel, glow, -0.05);
  shed(b, concreteLight, rust, dark, glass, 33, WY + 1.5, -58, 10, 8, 7.4, -0.12);
  for (let i = 0; i < 5; i++) mast(b, dark, glow, 20.5, WY + 1.5, -38 - i * 8.4, 7.0, Math.PI, 1.2);
  vehicle(b, 21.5, WY + 1.5, -47, 0.05, M.painted('#8a8478'), dark, rubber, glow, 1);
  vehicle(b, 34.5, WY + 1.5, -51, Math.PI, M.painted('#6d3b34'), dark, rubber, glow, 0);
  vehicle(b, 23.5, WY + 1.5, -64, 1.6, M.painted('#5a5f66'), dark, rubber, glow, 1);
  for (let i = 0; i < 6; i++) barrel(b, rust, dark, 19.4 + (i % 3) * 0.8, WY + 1.5, -66 + i * 1.1, 0.62);

  // 水面：航道浮标、漂浮木排、油污与海藻
  for (let i = 0; i < 11; i++) {
    const x = -30 + i * 6;
    if (Math.abs(x + 12) < 4.5) continue;
    buoy(b, rust, glow, x, WY, -50);
  }
  for (let i = 0; i < 7; i++) {
    const x = -34 + i * 5.4, z = -16 - (i % 3) * 5.5;
    if (Math.hypot(x - 7.46, z + 5.15) < 6) continue;
    for (let k = 0; k < 3; k++) b.cyl(wood, x + k * 0.6, WY + 0.16, z + (k % 2) * 0.3, 0.2, 3.4, { rz: Math.PI / 2, ry: 0.4 * k, segments: 8 });
    b.box(wood, x + 0.7, WY + 0.05, z, 3.2, 0.14, 1.6, { ry: 0.4, bevel: 0.03 });
  }
  for (let i = 0; i < 16; i++) {
    const x = -44 + rand() * 78, z = -22 - rand() * 44;
    if (Math.hypot(x - 7.46, z + 5.15) < 7) continue;
    b.box(weed, x, WY + 0.015, z, 2.2 + rand() * 4.4, 0.03, 1.4 + rand() * 3.2, { ry: rand() * TAU, bevel: 0 });
  }
  for (let i = 0; i < 5; i++) {
    const x = -26 + i * 7.4, z = -30 - (i % 2) * 4;
    if (Math.hypot(x - 7.46, z + 5.15) < 7) continue;
    b.box(M.rubber('#24272b'), x, WY + 0.012, z, 3.4 + rand() * 3, 0.02, 2.2 + rand() * 2, { ry: rand() * TAU, bevel: 0 });
  }

  // 停泊的渔船、拖轮与驳船
  const hull = M.painted('#4d5f66'), deckMat = M.painted('#8a8478');
  b.box(hull, -22, WY + 0.55, -26, 5.6, 1.5, 14.5, { ry: 0.22, bevel: 0.16 });
  b.box(deckMat, -22, WY + 1.36, -26, 5.0, 0.16, 14.0, { ry: 0.22, bevel: 0.04 });
  b.box(M.painted('#7d4f42'), -21.4, WY + 2.4, -21.5, 3.2, 2.0, 3.6, { ry: 0.22, bevel: 0.12 });
  b.box(glass, -20.7, WY + 2.9, -19.75, 2.2, 0.8, 0.08, { ry: 0.22, bevel: 0 });
  b.cyl(rust, -22.6, WY + 3.9, -21.5, 0.32, 3.0, { segments: 10 });
  b.cyl(rust, -22.6, WY + 5.6, -21.5, 0.5, 0.5, { segments: 10 });
  b.box(glow, -22.6, WY + 5.95, -21.5, 0.2, 0.2, 0.2);
  b.cyl(dark, -22.6, WY + 1.6, -29.5, 1.0, 1.1, { rz: Math.PI / 2, ry: 0.22, segments: 14 });
  for (const s of [-1, 1]) b.rod(steel, [-22.6, WY + 4.6, -21.5], [-22.6 + s * 2.6, WY + 1.4, -26], 0.035, { segments: 5 });
  b.box(wood, -23.2, WY + 1.5, -31, 4.4, 0.9, 2.2, { ry: 0.22, bevel: 0.08 });

  b.box(M.painted('#6a4b3e'), 9, WY + 0.5, -26, 3.4, 1.4, 8.4, { ry: -0.18, bevel: 0.14 });
  b.box(deckMat, 9, WY + 1.28, -26, 3.0, 0.14, 8.0, { ry: -0.18, bevel: 0.03 });
  b.box(M.painted('#7d4f42'), 9.6, WY + 2.2, -23.2, 2.2, 1.7, 2.6, { ry: -0.18, bevel: 0.1 });
  b.cyl(rust, 8.7, WY + 3.4, -23.2, 0.28, 1.4, { segments: 10 });
  b.box(glow, 8.7, WY + 4.2, -23.2, 0.18, 0.18, 0.18);
  for (const s of [-1, 1]) b.cyl(rubber, 9 + s * 1.5, WY + 0.4, -26, 0.42, 0.34, { rz: Math.PI / 2, ry: -0.18, segments: 12 });

  b.box(M.painted('#55606b'), -30, WY + 0.4, -40, 7.2, 1.2, 17.5, { ry: 0.06, bevel: 0.12 });
  b.box(deckMat, -30, WY + 1.05, -40, 6.8, 0.12, 17.0, { ry: 0.06, bevel: 0.03 });
  for (let i = 0; i < 3; i++) container(b, boxColors[i % 3], dark, -30 + (i % 2) * 0.3, WY + 1.1, -45 + i * 5.4, 0.06);
  for (const s of [-1, 1]) b.cyl(rubber, -30 + s * 3.2, WY + 0.35, -40, 0.36, 0.3, { rz: Math.PI / 2, ry: 0.06, segments: 12 });

  // 防波堤：栈道板、护桩、抛石、值守棚与灯桩
  for (let i = 0; i < 34; i++) {
    const x = -17 + i * 1.25;
    const z = -1.6 - i * 0.31 + Math.sin(i * 0.16) * 3.3;
    const y = -0.52;
    b.box(wood, x, y + 0.12, z, 1.3, 0.2, 2.2, { ry: 0.1, bevel: 0.03 });
    if (i % 2 === 0) b.box(wood, x, y + 0.24, z + 1.0, 1.2, 0.08, 0.5, { ry: 0.1, bevel: 0.02 });
    if (i % 6 === 3) {
      bollard(b, dark, x, y + 0.2, z + 1.5, 0.48);
      b.cyl(dark, x, y + 0.6, z + 1.5, 0.09, 0.9, { segments: 8 });
    }
    for (const s of [-1, 1]) {
      const s2 = 0.5 + rand() * 0.7;
      tilted(b, s > 0 ? concrete : concreteLight, x + (rand() - 0.5) * 1.4, y - 0.25 + s2 * 0.3, z + s * (2.6 + rand() * 1.2),
        s2 * (1.4 + rand()), s2 * 0.8, s2 * (1.2 + rand()), { yaw: rand() * TAU, pitch: (rand() - 0.5) * 0.6, roll: (rand() - 0.5) * 0.6, bevel: 0.06 });
    }
  }
  // 值守棚（避开人物锚点与镜头走廊）
  for (const [hx, hz, hy] of [[-12.5, -2.1, -0.42], [-3.4, -2.6, -0.45]]) {
    b.box(wood, hx, hy + 1.1, hz, 3.0, 2.2, 2.6, { ry: 0.25, bevel: 0.07 });
    b.box(rustDark, hx, hy + 2.35, hz, 3.4, 0.24, 3.0, { ry: 0.25, bevel: 0.05 });
    b.box(dark, hx + 0.6, hy + 1.5, hz + 1.3, 0.62, 0.42, 0.08, { ry: 0.25, bevel: 0.02 });
    b.box(lampGlass, hx + 0.6, hy + 1.5, hz + 1.35, 0.5, 0.3, 0.05, { ry: 0.25, bevel: 0 });
    b.box(dark, hx - 0.9, hy + 0.95, hz + 1.32, 0.8, 1.9, 0.1, { ry: 0.25, bevel: 0.02 });
    b.cyl(dark, hx + 1.1, hy + 3.1, hz, 0.14, 1.4, { segments: 8 });
  }
  // 堤头灯桩
  b.cyl(concreteLight, 13.6, 0.6, -11.2, 1.05, 2.2, { segments: 14 });
  b.cyl(rust, 13.6, 2.1, -11.2, 0.8, 0.5, { segments: 14 });
  b.cyl(dark, 13.6, 2.52, -11.2, 0.42, 0.5, { segments: 14 });
  b.cyl(lampGlass, 13.6, 2.68, -11.2, 0.32, 0.44, { segments: 14 });
  b.cyl(dark, 13.6, 3.05, -11.2, 0.5, 0.3, { segments: 14, radiusTop: 0.18 });
  b.box(glow, 13.6, 3.3, -11.2, 0.18, 0.18, 0.18);

  fillClutter(b, {
    x0: -54, x1: -26, z0: -60, z1: -20, y: WY + 0.34, seed: 231, density: 0.6,
    keepOut: [{ x: 7.46, z: -5.15, r: 6 }, { x: 10, z: 6, r: 5 }, { x: 9, z: 1, r: 5 }],
    palette: { steel: '#2d3a41', paint: '#55636b', glow: '#ffb473' },
  });
  fillClutter(b, {
    x0: 18, x1: 42, z0: -74, z1: -34, y: WY + 0.34, seed: 232, density: 0.6,
    keepOut: [{ x: 7.46, z: -5.15, r: 6 }, { x: 10, z: 6, r: 5 }, { x: 9, z: 1, r: 5 }],
    palette: { steel: '#2d3a41', paint: '#55636b', glow: '#ffb473' },
  });
}

// ---------------------------------------------------------------- rebuild-24 燕影悬架

function swallowViaduct(b) {
  const rand = rng(2401);
  const dark = M.darkSteel('#31222f');
  const steel = M.steel('#8d8290');
  const rust = M.painted('#8b4f4f');
  const rustDark = M.painted('#5e3a45');
  const concrete = M.concrete('#57414c');
  const concreteLight = M.concrete('#6b5461');
  const warn = M.painted('#c0a074');
  const glow = M.glow('#ffb882', 1.5);
  const glass = M.glow('#ffd2ab', 1.0);
  const rubber = M.rubber('#191b1f');

  const palette = {
    road: '#33283a', kerb: '#5b4a5e', mark: '#c7b3ae', wallA: '#5d4459', wallB: '#6b4a5c', wallC: '#4a3a52',
    trim: '#2b2430', window: '#ffc2a1', lamp: '#ffb882', boxA: '#7b3f38', boxB: '#3b5568', boxC: '#6b6f52', crate: '#5b4a56',
  };

  // 镜头走廊与人物锚点
  const keep = [
    { x: -13, z: 23, r: 11 }, { x: -6.5, z: 17, r: 11 }, { x: 0, z: 11, r: 11 },
    { x: 2.45, z: -4, r: 6 },
  ];
  // 下层货运高架的桥墩列（x = 5.7）
  for (let i = 0; i < 20; i++) keep.push({ x: 5.7, z: 15 - i * 4.5, r: 3.2 });
  // 上层桥在 z = -21 的投影
  for (let x = -32; x <= 31; x += 7) keep.push({ x, z: -21, r: 6 });

  // 峡谷两翼的城市街区：左右两条街道网格
  fillCity(b, {
    x0: -34, x1: -14, z0: -66, z1: 22, y: 0, seed: 241, density: 1, keepOut: keep,
    roadStep: 15, blockHeight: [5, 12], cars: true, palette,
  });
  fillCity(b, {
    x0: 14, x1: 62, z0: -66, z1: 22, y: 0, seed: 242, density: 1, keepOut: keep,
    roadStep: 15, blockHeight: [6, 15], cars: true, palette,
  });
  // 高架下方的低矮街区（真实的“城市空洞”）
  fillCity(b, {
    x0: -13, x1: 13, z0: -66, z1: 22, y: 0, seed: 243, density: 1, keepOut: keep,
    roadStep: 13, blockHeight: [2.2, 3.6], cars: true, palette,
  });
  // 更远处的城市带（接上原有的天际线）
  fillCity(b, {
    x0: -72, x1: -40, z0: -112, z1: -66, y: 0, seed: 244, density: 0.9, keepOut: keep,
    roadStep: 18, blockHeight: [8, 20], cars: false, palette,
  });
  fillCity(b, {
    x0: 40, x1: 72, z0: -112, z1: -66, y: 0, seed: 245, density: 0.9, keepOut: keep,
    roadStep: 18, blockHeight: [8, 20], cars: false, palette,
  });

  // 峡谷街面：灯柱、摊位、护栏与摊车
  for (let i = 0; i < 14; i++) {
    const z = 16 - i * 6.2;
    for (const side of [-1, 1]) {
      const x = side * 9.4;
      if (Math.hypot(x - 2.45, z + 4) < 6) continue;
      mast(b, dark, glow, x, 0, z, 6.4, side > 0 ? Math.PI : 0, 1.2);
      b.box(M.painted('#6b4a5c'), x - side * 1.6, 1.1, z + 2.2, 2.4, 2.2, 1.6, { ry: side * 0.2, bevel: 0.06 });
      b.box(warn, x - side * 1.6, 2.35, z + 2.2, 2.7, 0.16, 1.9, { ry: side * 0.2, bevel: 0.04 });
      for (let k = 0; k < 4; k++) b.cyl(M.painted('#8a5a52'), x - side * 1.6 + (k - 1.5) * 0.5, 0.45, z + 1.1, 0.16, 0.9, { segments: 8 });
    }
  }
  for (let i = 0; i < 10; i++) {
    const z = 12 - i * 8.2, side = i % 2 ? 1 : -1;
    const x = side * (3.6 + rand() * 2.4);
    if (Math.hypot(x - 2.45, z + 4) < 6) continue;
    crate(b, M.painted('#5b4a56'), dark, x, 0, z, 1.0 + rand() * 0.6, rand() * TAU);
    crate(b, M.painted('#7b3f38'), dark, x + 0.6, 1.1, z - 0.4, 0.9, rand() * TAU);
  }
  // 桥墩基础的碎石与护墩
  for (let i = 0; i < 20; i++) {
    const z = 15 - i * 4.5;
    b.box(concreteLight, 5.7, 0.2, z, 2.4, 0.4, 2.4, { bevel: 0.05 });
    for (let k = 0; k < 4; k++) {
      const s = 0.28 + rand() * 0.4;
      tilted(b, k % 2 ? concrete : concreteLight, 5.7 + (rand() - 0.5) * 3.4, s * 0.3, z + (rand() - 0.5) * 3.4,
        s * 1.2, s * 0.7, s * 1.1, { yaw: rand() * TAU, pitch: (rand() - 0.5) * 0.5, roll: (rand() - 0.5) * 0.5, bevel: 0.04 });
    }
  }

  // 下层货运高架：枕木、横梁、侧向走道与管线
  for (let i = 0; i < 20; i++) {
    const z = 15 - i * 4.5;
    for (let k = -5; k <= 5; k++) b.box(dark, 5.7 + k * 1.0, 5.03, z, 0.22, 0.12, 3.9, { bevel: 0.02 });
    b.beam(dark, [0.7, 4.36, z], [10.7, 4.36, z], 0.5, 0.7);
    b.beam(dark, [0.7, 3.95, z - 2.1], [10.7, 3.95, z - 2.1], 0.22, 0.3);
    for (const side of [-1, 1]) {
      const x = 5.7 + side * 5.0;
      b.box(dark, x, 5.06, z, 0.7, 0.1, 4.2, { bevel: 0.02 });
      for (let k = -1; k <= 1; k++) b.cyl(steel, x + side * 0.32, 5.55, z + k * 1.4, 0.05, 1.0, { segments: 6 });
      b.rod(steel, [x + side * 0.32, 6.02, z - 1.8], [x + side * 0.32, 6.02, z + 1.8], 0.035, { segments: 6 });
    }
    if (i % 2 === 0) {
      b.box(warn, 5.7 + (i % 4 ? 4.4 : -4.4), 5.6, z + 1.6, 0.6, 0.9, 0.06, { bevel: 0.02 });
      b.box(glow, 5.7 + (i % 4 ? 4.4 : -4.4), 5.6, z + 1.66, 0.34, 0.5, 0.04, { bevel: 0 });
    }
  }
  for (const side of [-1, 1]) {
    const x = 5.7 + side * 5.55;
    b.rod(dark, [x, 5.2, 15], [x, 5.2, -70.5], 0.18, { segments: 10 });
    b.rod(steel, [x, 5.55, 15], [x, 5.55, -70.5], 0.07, { segments: 8 });
  }

  // 上层桥：腹杆、走道、信号机与悬挂横幅
  for (let i = 0; i < 12; i++) {
    const x = -32 + 5.8 * i, y = 9.7 + i * 0.1;
    b.box(dark, x, y + 0.32, -21, 5.5, 0.1, 2.4, { bevel: 0.02 });
    for (let k = -2; k <= 2; k++) b.box(rustDark, x + k * 1.1, y + 0.4, -21, 0.24, 0.08, 2.2, { bevel: 0 });
    b.beam(dark, [x - 2.8, y - 0.2, -21], [x + 2.8, y - 1.0, -21], 0.2, 0.26);
    b.beam(dark, [x + 2.8, y - 0.2, -21], [x - 2.8, y - 1.0, -21], 0.2, 0.26);
    if (i % 3 === 0) {
      b.cyl(dark, x, y + 0.9, -19.4, 0.07, 1.0, { segments: 8 });
      b.box(glow, x, y + 1.42, -19.4, 0.3, 0.16, 0.08, { bevel: 0 });
    }
    if (i % 4 === 1) {
      b.box(M.painted('#6b4a5c'), x, y - 1.5, -21, 1.6, 2.2, 0.06, { bevel: 0.02 });
      b.box(warn, x, y - 1.5, -21.06, 1.0, 1.4, 0.03, { bevel: 0 });
      b.rod(dark, [x, y - 0.3, -21], [x, y - 0.5, -21], 0.05, { segments: 5 });
    }
  }
  for (const side of [-1, 1]) {
    b.rod(steel, [side * 32, 10.6, -19.4], [side * 32, 10.6, -22.6], 0.05, { segments: 6 });
  }

  // 街面车辆与护栏
  for (const [x, z, yaw, kind] of [[-8.5, 8, 0.2, 1], [12.5, 2, -0.4, 0], [-9.5, -18, 1.4, 1], [13.5, -26, -0.2, 0], [8.5, -44, 1.2, 1], [-8.5, -52, 0.3, 0]]) {
    if (Math.hypot(x - 2.45, z + 4) < 7) continue;
    vehicle(b, x, 0, z, yaw, M.painted('#8a8478'), dark, rubber, glow, kind);
  }
  for (const side of [-1, 1]) {
    for (let z = 18; z > -70; z -= 3.4) {
      b.cyl(steel, side * 13.4, 0.55, z, 0.05, 1.1, { segments: 6 });
    }
    b.rod(steel, [side * 13.4, 1.06, 18], [side * 13.4, 1.06, -70], 0.04, { segments: 6 });
    b.rod(dark, [side * 14.6, 0.22, 18], [side * 14.6, 0.22, -70], 0.2, { segments: 10 });
  }

  // 近景街市：左岸的摊棚与货车（填满画面左下角）
  for (let i = 0; i < 7; i++) {
    const x = -30 + (i % 4) * 4.2, z = 12 - i * 3.4;
    if (Math.hypot(x - 2.45, z + 4) < 9) continue;
    const ry = 0.2 + (i % 3) * 0.12;
    b.box(M.painted('#6a4a3e'), x, 0.55, z, 2.4, 1.1, 1.6, { ry, bevel: 0.06 });
    b.box(dark, x, 1.16, z, 2.56, 0.1, 1.76, { ry, bevel: 0.03 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.cyl(dark, x + sx * 1.1 * Math.cos(ry) + sz * 0.7 * Math.sin(ry), 1.85, z - sx * 1.1 * Math.sin(ry) + sz * 0.7 * Math.cos(ry), 0.06, 1.5, { segments: 6 });
    }
    b.box(i % 2 ? M.painted('#7b3f38') : M.painted('#3b5568'), x, 2.68, z, 2.8, 0.12, 2.0, { ry, bevel: 0.05 });
    for (let k = 0; k < 4; k++) b.cyl(k % 2 ? warn : dark, x + (k - 1.5) * 0.55, 0.75, z - 0.5, 0.14, 0.8, { segments: 8 });
    b.box(glow, x, 2.3, z - 0.8, 0.18, 0.22, 0.18);
  }
  vehicle(b, -24.5, 0, 8.5, 1.62, M.painted('#8a8478'), dark, rubber, glow, 1);
  vehicle(b, -28.5, 0, 2.5, 1.58, M.painted('#6d3b34'), dark, rubber, glow, 0);
  vehicle(b, -21.5, 0, -6.5, 1.55, M.painted('#5a5f66'), dark, rubber, glow, 1);
  vehicle(b, 16.5, 0, -12.5, 1.55, M.painted('#3d4f5a'), dark, rubber, glow, 0);

  fillClutter(b, {
    x0: -32, x1: 60, z0: -70, z1: 22, y: 0, seed: 241, density: 0.55,
    keepOut: [{ x: 2.45, z: -4, r: 6 }, { x: -13, z: 23, r: 9 }, { x: 0, z: 11, r: 9 }],
    palette: { steel: '#31222f', paint: '#57414c', glow: '#ffb882' },
  });
}

// ---------------------------------------------------------------- rebuild-25 名誉交易厅

function honourExchange(b) {
  const rand = rng(2501);
  const dark = M.darkSteel('#2f2530');
  const steel = M.steel('#8a8290');
  const stone = M.concrete('#7d6670');
  const stoneDark = M.concrete('#5d4a56');
  const stoneLight = M.concrete('#967d83');
  const cloth = M.painted('#8b4f4e');
  const cloth2 = M.painted('#4f6377');
  const copper = M.copper('#b87a4a');
  const glow = M.glow('#fbc483', 1.4);
  const glass = M.glow('#ffe2ad', 1.0);
  const wood = M.painted('#6a4a3e');

  // 镜头走廊与人物锚点
  const keep = [
    { x: 3.7, z: 18, r: 8 }, { x: 1.2, z: 14, r: 7 }, { x: -2.9, z: 10, r: 7 },
    { x: -3.7, z: -3.5, r: 5 }, { x: 0, z: -26, r: 8 },
  ];

  // 地面铺装：主中殿的石板网格与镶嵌带
  for (let i = 0; i < 7; i++) for (let j = 0; j < 15; j++) {
    const x = -12.2 + i * 4.05, z = 15 - j * 4.0;
    b.box((i + j) % 3 === 0 ? stoneDark : (i * 2 + j) % 2 ? stone : stoneLight, x, 0.03, z, 3.9, 0.06, 3.85, { bevel: 0.02 });
  }
  for (let j = 0; j < 15; j++) {
    b.box(copper, -12.9, 0.05, 15 - j * 4.0, 0.5, 0.04, 3.9, { bevel: 0.01 });
    b.box(copper, 12.9, 0.05, 15 - j * 4.0, 0.5, 0.04, 3.9, { bevel: 0.01 });
  }
  for (let i = 0; i < 7; i++) {
    b.box(copper, -12.2 + i * 4.05, 0.05, -22.5, 3.9, 0.04, 0.45, { bevel: 0.01 });
  }

  // 中殿两侧的交易摊位：柜台、支柱、篷布、货物与灯
  for (let i = 0; i < 8; i++) {
    for (const side of [-1, 1]) {
      const z = 12 - i * 6.4;
      const x = side * 8.2;
      if (Math.hypot(x + 3.7, z + 3.5) < 5) continue;
      const ry = side * 0.14;
      b.box(wood, x, 0.52, z, 2.0, 1.04, 3.2, { ry, bevel: 0.06 });
      b.box(dark, x, 1.08, z, 2.16, 0.1, 3.36, { ry, bevel: 0.03 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        b.cyl(wood, x + sx * 0.9 * Math.cos(ry) + sz * 1.5 * Math.sin(ry), 1.35, z - sx * 0.9 * Math.sin(ry) + sz * 1.5 * Math.cos(ry), 0.07, 2.7, { segments: 6 });
      }
      b.box(i % 2 ? cloth : cloth2, x, 2.78, z, 2.5, 0.12, 3.8, { ry, bevel: 0.05 });
      b.box(i % 2 ? cloth2 : cloth, x, 2.2, z + 1.85, 2.3, 1.2, 0.08, { ry, bevel: 0.03 });
      for (let k = 0; k < 3; k++) {
        const bx = x + (k - 1) * 0.55, bz = z + (k % 2) * 0.5 - 0.3;
        b.box(k % 2 ? M.painted('#8a8478') : copper, bx, 1.2, bz, 0.36, 0.2, 0.36, { ry: rand() * TAU, bevel: 0.03 });
      }
      b.cyl(dark, x, 2.05, z - 1.5, 0.05, 0.6, { segments: 6 });
      b.box(glow, x, 2.42, z - 1.5, 0.2, 0.26, 0.2);
    }
  }

  // 交易大厅的账案、秤与灯台
  for (const [x, z, yaw] of [[-2.6, 6.5, 0.1], [1.8, -0.5, -0.2], [-3.0, -9, 0.15], [2.2, -17, -0.12], [-2.4, -31, 0.05]]) {
    if (Math.hypot(x + 3.7, z + 3.5) < 5.5) continue;
    b.box(wood, x, 0.6, z, 2.6, 1.2, 1.5, { ry: yaw, bevel: 0.07 });
    b.box(dark, x, 1.26, z, 2.74, 0.1, 1.62, { ry: yaw, bevel: 0.03 });
    b.box(cloth, x - 0.3, 1.44, z, 0.9, 0.12, 0.62, { ry: yaw, bevel: 0.02 });
    b.cyl(copper, x + 0.8, 1.5, z, 0.06, 0.5, { segments: 8 });
    b.cyl(copper, x + 0.8, 1.78, z, 0.3, 0.08, { segments: 14 });
    b.cyl(dark, x - 1.05, 1.6, z, 0.05, 0.6, { segments: 8 });
    b.box(glow, x - 1.05, 1.98, z, 0.2, 0.26, 0.2);
  }

  // 列柱细部：柱础、柱头、托臂与壁灯
  for (const sign of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = 10 - i * 8, x = sign * 18;
    b.box(stoneDark, x, 0.35, z, 6.8, 0.7, 8.4, { bevel: 0.07 });
    b.box(stoneLight, x, 0.82, z, 6.2, 0.26, 7.8, { bevel: 0.05 });
    for (const sz of [-1, 1]) {
      b.box(stone, x + sign * 0.4, 4.4, z + sz * 3.2, 1.5, 9.0, 1.5, { bevel: 0.08 });
      b.box(stoneLight, x + sign * 0.4, 8.5, z + sz * 3.2, 1.8, 0.4, 1.8, { bevel: 0.06 });
      b.box(stoneDark, x + sign * 0.4, 0.95, z + sz * 3.2, 1.9, 0.4, 1.9, { bevel: 0.05 });
    }
    b.box(copper, sign * 6.4, 4.74, z, 0.18, 7.1, 0.14, { bevel: 0.02 });
    b.box(glow, sign * 6.35, 5.2, z, 0.05, 0.7, 0.34, { bevel: 0 });
    b.box(dark, sign * 9, 10.9, z, 2.0, 0.6, 2.0, { bevel: 0.06 });
  }

  // 悬挂的旗幡与铁艺灯架（只放在中殿两侧，避开中央视线）
  for (let i = 0; i < 7; i++) {
    const z = 8 - i * 7.6;
    for (const side of [-1, 1]) {
      const x = side * 10.5;
      b.rod(dark, [x, 8.6, z], [x, 8.6, z - 7.6], 0.04, { segments: 5 });
      b.box(i % 2 ? cloth : cloth2, x, 6.9, z - 3.8, 0.06, 3.2, 1.7, { bevel: 0.02 });
      b.cyl(dark, x, 8.1, z - 3.8, 0.05, 0.9, { segments: 6 });
      b.box(glow, x, 7.6, z - 3.8, 0.22, 0.3, 0.22);
    }
  }

  // 侧廊的货架、瓮缸、货箱与火盆
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z = 8 - i * 9.2, x = side * 25.5;
    b.box(wood, x, 1.1, z, 1.2, 2.2, 6.4, { bevel: 0.06 });
    for (let k = 0; k < 3; k++) {
      b.box(dark, x, 0.5 + k * 0.72, z, 1.32, 0.1, 6.5, { bevel: 0.02 });
      for (let j = 0; j < 3; j++) {
        const m = j % 2 ? M.painted('#8a8478') : M.painted('#6b5a48');
        b.cyl(m, x + (j - 1) * 0.02, 0.5 + k * 0.72 + 0.32, z - 2 + j * 2, 0.28, 0.62, { segments: 12 });
      }
    }
    for (let k = 0; k < 3; k++) crate(b, k % 2 ? M.painted('#5b4a56') : wood, dark, x - side * 2.6, 0, z - 2 + k * 2.2, 1.0, 0.1 * k);
    b.cyl(stoneDark, x - side * 1.6, 0.45, z + 4.2, 0.5, 0.9, { segments: 14 });
    b.cyl(glow, x - side * 1.6, 0.98, z + 4.2, 0.34, 0.2, { segments: 12 });
  }

  // 尽头的台阶与高台
  for (let i = 0; i < 4; i++) b.box(stone, 0, 0.18 + i * 0.3, -46 - i * 1.1, 26 - i * 1.4, 0.3, 1.2, { bevel: 0.04 });
  b.box(stoneDark, 0, 1.5, -50.4, 16, 2.4, 3.0, { bevel: 0.07 });
  b.box(copper, 0, 2.85, -50.4, 17, 0.5, 3.6, { bevel: 0.06 });
  for (let i = 0; i < 5; i++) b.box(stone, -6 + i * 3, 4.2, -50.4, 1.2, 2.0, 1.0, { bevel: 0.06 });
  b.box(glow, 0, 4.6, -49.7, 1.0, 1.2, 0.06, { bevel: 0 });
  for (const side of [-1, 1]) rail(b, steel, side * 8, -48.4, side * 8, -52.4, 2.7, 1.05, 2.0);

  fillClutter(b, {
    x0: -30, x1: 30, z0: -46, z1: 20, y: 0, seed: 251, density: 0.8,
    keepOut: [{ x: -3.7, z: -3.5, r: 5 }, { x: 3.7, z: 18, r: 7 }, { x: 0, z: -20, r: 6 }],
    palette: { steel: '#2f2530', paint: '#7d6670', glow: '#fbc483' },
  });
}

// ---------------------------------------------------------------- rebuild-26 黑星光学井

function starObservatory(b) {
  const rand = rng(2601);
  const dark = M.darkSteel('#2b3542');
  const steel = M.steel('#8a9aab');
  const blue = M.painted('#42536e');
  const blue2 = M.painted('#556a86');
  const copper = M.copper('#b07f4c');
  const glow = M.glow('#8debda', 1.4);
  const glass = M.glow('#cce7ef', 1.0);
  const rubber = M.rubber('#181c22');

  const palette = {
    road: '#2b3547', kerb: '#4d5d78', mark: '#c3ccd6', wallA: '#40506c', wallB: '#4e5f74', wallC: '#35455e',
    trim: '#232c3a', window: '#cfe8ef', lamp: '#d8f0e4', boxA: '#7b4a3f', boxB: '#35566a', boxC: '#5f6b58', crate: '#4f5f66',
  };

  const keep = [
    { x: 10, z: 13, r: 9 }, { x: 3.5, z: 8, r: 8 }, { x: -3, z: 3, r: 8 },
    { x: -5.4, z: -8.5, r: 5 }, { x: 1, z: -27, r: 10 },
  ];

  // 城市：井的两翼与井后的街区
  fillCity(b, { x0: -40, x1: -18, z0: -66, z1: -2, y: 0, seed: 261, density: 1, keepOut: keep, roadStep: 16, blockHeight: [5, 13], palette });
  fillCity(b, { x0: 18, x1: 42, z0: -66, z1: -2, y: 0, seed: 262, density: 1, keepOut: keep, roadStep: 16, blockHeight: [5, 14], palette });
  fillCity(b, { x0: -46, x1: 46, z0: -70, z1: -44, y: 0, seed: 263, density: 1, keepOut: keep, roadStep: 16, blockHeight: [6, 16], palette });

  // 远景天际线的补充剪影：无线电塔、水塔、烟囱
  for (let i = 0; i < 9; i++) {
    const x = -46 + i * 11.6, z = -78 - rand() * 16;
    const h = 16 + rand() * 14;
    b.box(blue, x, h / 2, z, 1.1, h, 1.1, { bevel: 0.05 });
    b.box(dark, x, h + 0.4, z, 2.0, 0.7, 2.0, { bevel: 0.05 });
    b.box(glow, x, h + 0.9, z, 0.2, 0.2, 0.2);
    for (let k = 0; k < 3; k++) b.cyl(steel, x, h * (0.3 + k * 0.22), z, 1.5, 0.12, { segments: 12 });
  }
  for (let i = 0; i < 5; i++) {
    const x = -40 + i * 20.5, z = -92 - rand() * 6;
    b.cyl(blue2, x, 7, z, 2.4, 14, { segments: 14 });
    b.cyl(dark, x, 14.3, z, 2.6, 0.6, { segments: 14, radiusTop: 1.2 });
    for (let k = 0; k < 4; k++) b.cyl(steel, x, 2 + k * 3.6, z, 2.5, 0.1, { segments: 14 });
  }

  // 光学井环廊：井沿矮墙、栏杆、铜制观测台
  for (let i = 0; i < 20; i++) {
    const a = i * TAU / 20, a2 = (i + 1) * TAU / 20;
    const x = Math.sin(a) * 17.6, z = -23 + Math.cos(a) * 17.6;
    const x2 = Math.sin(a2) * 17.6, z2 = -23 + Math.cos(a2) * 17.6;
    b.box(blue2, x, 0.42, z, 2.4, 0.84, 2.4, { ry: a, bevel: 0.06 });
    b.box(copper, x, 0.88, z, 2.5, 0.1, 2.5, { ry: a, bevel: 0.03 });
    b.cyl(copper, x, 1.12, z, 0.14, 0.4, { segments: 10 });
    b.cyl(copper, x, 1.36, z, 0.36, 0.12, { segments: 16 });
    b.cyl(copper, x, 1.48, z, 0.06, 0.2, { segments: 8 });
    b.box(glow, x, 1.6, z, 0.12, 0.1, 0.12);
    rail(b, steel, x, z, x2, z2, 0.88, 1.0, 2.6);
  }

  // 井底同心铺装与辐射缝
  for (const [r, w] of [[4.6, 0.22], [9.4, 0.3], [17.0, 0.34], [21.5, 0.4]]) {
    const n = Math.round(r * 4.4);
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n;
      b.box(i % 3 ? blue : blue2, Math.sin(a) * r, 0.02, -23 + Math.cos(a) * r, 2 * Math.PI * r / n - 0.05, 0.04, w, { ry: -a, bevel: 0 });
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    b.box(copper, Math.sin(a) * 13.2, 0.03, -23 + Math.cos(a) * 13.2, 0.16, 0.05, 17.5, { ry: -a, bevel: 0 });
  }

  // 井道步道：格栅、栏杆与线槽
  for (const side of [-1, 1]) {
    const x = side * 5.8;
    for (let i = 0; i < 25; i++) {
      const z = 12 - i * 2.05;
      b.box(dark, x, 0.24, z, 1.5, 0.1, 1.95, { bevel: 0.02 });
      for (let k = -2; k <= 2; k++) b.box(steel, x + k * 0.3, 0.3, z, 0.07, 0.03, 1.85, { bevel: 0 });
      if (i % 2 === 0) {
        b.cyl(steel, x + side * 0.72, 0.75, z, 0.05, 1.05, { segments: 6 });
        b.box(glow, x + side * 0.72, 0.52, z - 0.5, 0.06, 0.16, 0.6, { bevel: 0 });
      }
    }
    for (const sx of [-1, 1]) b.rod(steel, [x + sx * 0.72, 1.26, 12], [x + sx * 0.72, 1.26, -37], 0.035, { segments: 6 });
    b.rod(dark, [x + side * 0.3, 0.16, 12], [x + side * 0.3, 0.16, -37], 0.09, { segments: 8 });
  }

  // 虹膜的地面基座环：整体低于虹膜本体，不切画面
  for (let i = 0; i < 20; i++) {
    const a = i * TAU / 20;
    const x = 1 + Math.cos(a) * 10.4, z = -27 + Math.sin(a) * 10.4;
    b.box(blue2, x, 0.4, z, 1.5, 0.8, 1.5, { ry: -a, bevel: 0.05 });
    b.box(dark, x, 0.84, z, 1.2, 0.1, 1.2, { ry: -a, bevel: 0.02 });
    if (i % 2 === 0) {
      b.cyl(copper, x, 1.06, z, 0.1, 0.36, { segments: 8 });
      b.box(glow, x, 1.28, z, 0.12, 0.1, 0.12);
    }
  }
  // 井两侧的高耸观测塔（落在画面左右两侧，避开虹膜）
  for (const [tx, tz, th] of [[-26, -30, 13], [-31, -46, 16], [30, -40, 14], [-29, -16, 10]]) {
    for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
      b.cyl(steel, tx + dx, th / 2, tz + dz, 0.13, th, { segments: 6 });
    }
    for (let k = 1; k < Math.floor(th / 2.4); k++) {
      const yy = k * 2.4;
      b.rod(dark, [tx - 0.7, yy, tz - 0.7], [tx + 0.7, yy + 2.4, tz - 0.7], 0.07, { segments: 5 });
      b.rod(dark, [tx - 0.7, yy, tz + 0.7], [tx + 0.7, yy, tz + 0.7], 0.06, { segments: 5 });
    }
    b.box(blue, tx, th + 0.3, tz, 2.4, 0.5, 2.4, { bevel: 0.05 });
    b.box(dark, tx, th + 0.72, tz, 1.3, 0.36, 1.3, { bevel: 0.04 });
    b.cyl(steel, tx, th + 1.5, tz, 0.16, 1.2, { segments: 8 });
    b.box(glow, tx, th + 2.2, tz, 0.2, 0.2, 0.2);
  }
  // 左侧的抛物面天线
  b.cyl(steel, -19, 2.2, -38, 0.32, 4.4, { segments: 10 });
  b.cyl(dark, -19, 4.6, -38, 2.0, 0.42, { rx: -0.5, segments: 20 });
  b.cyl(blue2, -19, 4.9, -38, 1.8, 0.22, { rx: -0.5, segments: 20 });
  b.rod(steel, [-19, 4.6, -38], [-19, 6.3, -38.9], 0.07, { segments: 6 });
  b.box(dark, -19, 0.2, -38, 1.4, 0.4, 1.4, { bevel: 0.05 });

  // 光学设备：镜筒架、三脚架、线盘、器材车与工具箱
  for (const [x, z, h, yaw] of [[-17, -44, 3.4, 0.5], [20, -46, 3.0, -0.7], [-24, -30, 3.2, 1.2], [24, -34, 2.8, -1.1], [-15, -22, 3.6, 0.2]]) {
    for (const [dx, dz] of [[-0.8, -0.6], [0.8, -0.6], [0, 0.9]]) {
      const px = x + dx * Math.cos(yaw) + dz * Math.sin(yaw), pz = z - dx * Math.sin(yaw) + dz * Math.cos(yaw);
      b.cyl(steel, px, h / 2, pz, 0.08, h, { segments: 6 });
    }
    b.cyl(blue, x, h + 0.5, z, 0.55, 2.4, { ry: yaw, rz: Math.PI / 2, segments: 14 });
    b.cyl(dark, x + Math.sin(yaw) * 1.3, h + 0.5, z + Math.cos(yaw) * 1.3, 0.62, 0.4, { ry: yaw, rz: Math.PI / 2, segments: 14 });
    b.box(glow, x + Math.sin(yaw) * 1.55, h + 0.5, z + Math.cos(yaw) * 1.55, 0.1, 0.3, 0.3, { ry: yaw, bevel: 0 });
  }
  for (let i = 0; i < 10; i++) {
    const x = -20 + rand() * 40, z = -44 + rand() * 40;
    if (Math.hypot(x + 5.4, z + 8.5) < 7) continue;
    if (Math.hypot(x - 1, z + 27) < 10) continue;
    const kind = i % 3;
    if (kind === 0) {
      b.cyl(M.painted('#8a8478'), x, 0.55, z, 0.62, 0.5, { rz: Math.PI / 2, ry: rand() * TAU, segments: 16 });
      b.cyl(dark, x, 0.55, z, 0.2, 0.56, { rz: Math.PI / 2, ry: rand() * TAU, segments: 10 });
    } else if (kind === 1) {
      b.box(blue, x, 0.75, z, 1.3, 1.5, 1.0, { ry: rand() * TAU, bevel: 0.06 });
      b.box(dark, x, 1.54, z, 1.36, 0.1, 1.06, { ry: rand() * TAU, bevel: 0.03 });
      b.box(glow, x, 0.95, z + 0.52, 0.5, 0.3, 0.04, { ry: rand() * TAU, bevel: 0 });
    } else {
      crate(b, M.painted('#4f5f66'), dark, x, 0, z, 0.9 + rand() * 0.6, rand() * TAU);
      crate(b, M.painted('#7b4a3f'), dark, x + 0.4, 1.0, z - 0.3, 0.8, rand() * TAU);
    }
  }
  for (const [x, z] of [[-30, -42], [-36, -32], [30, -44], [36, -34], [-24, -50], [24, -52]]) {
    mast(b, dark, glow, x, 0, z, 7.4, x < 0 ? 0 : Math.PI, 1.3);
  }

  fillClutter(b, {
    x0: -40, x1: 40, z0: -60, z1: 10, y: 0, seed: 261, density: 0.7,
    keepOut: [{ x: -5.4, z: -8.5, r: 6 }, { x: 10, z: 13, r: 8 }, { x: 1, z: -27, r: 11 }, { x: 5.8, z: -12, r: 5 }, { x: -5.8, z: -12, r: 5 }],
    palette: { steel: '#2b3542', paint: '#42536e', glow: '#8debda' },
  });
}

// ---------------------------------------------------------------- rebuild-27 断开的双桥

function splitBridge(b) {
  const rand = rng(2701);
  const dark = M.darkSteel('#2e2733');
  const steel = M.steel('#8b8290');
  const rust = M.painted('#8a4f4f');
  const rustDark = M.painted('#5e3a45');
  const concrete = M.concrete('#584a58');
  const concreteLight = M.concrete('#6f6070');
  const glow = M.glow('#ffb590', 1.5);
  const glass = M.glow('#a6ecdc', 1.0);
  const rubber = M.rubber('#191b1f');
  const hullMat = M.painted('#3f4a5c');

  const palette = {
    road: '#33283a', kerb: '#5b4a5e', mark: '#c7b3ae', wallA: '#554059', wallB: '#6a4c65', wallC: '#5f4d6e',
    trim: '#2b2430', window: '#eeb4a6', lamp: '#ffcf9c', boxA: '#7b3f38', boxB: '#3b5568', boxC: '#6b6f52', crate: '#5b4a56',
  };

  const keep = [
    { x: 18, z: 24, r: 12 }, { x: 3, z: 19, r: 10 }, { x: -13, z: 16, r: 10 }, { x: -21, z: 15, r: 10 },
    { x: -8.4, z: -4.3, r: 6 }, { x: 0, z: -17, r: 9 },
  ];

  // 对岸港区：接在原有天际线前的一整条港口街区
  fillCity(b, {
    x0: -64, x1: 64, z0: -78, z1: -63, y: -17.5, seed: 271, density: 1, keepOut: keep,
    roadStep: 13, blockHeight: [6, 15], cars: false, lamps: false, palette,
  });

  // 岸壁、门吊、筒仓、储罐与集装箱堆
  for (let i = 0; i < 28; i++) {
    const x = -64 + i * 4.7;
    b.box(concrete, x, -17.0, -60.6, 4.5, 2.4, 2.2, { bevel: 0.06 });
    b.box(concreteLight, x, -15.7, -60.6, 4.6, 0.2, 2.4, { bevel: 0.03 });
    if (i % 5 === 0) mast(b, dark, glow, x, -15.6, -59.2, 6.8, Math.PI, 1.2);
  }
  gantry(b, -22, -17.5, -63, 15, 13, dark, steel, glow, 0.08);
  gantry(b, 10, -17.5, -64, 16, 14, dark, steel, glow, -0.06);
  towerCrane(b, rust, dark, glow, 34, -17.5, -66, 20, -0.6);
  for (const [sx, sz] of [[-42, -68], [-36, -69], [2, -70], [46, -67]]) silo(b, concrete, dark, glow, sx, -17.5, sz, 2.5, 14);
  tank(b, M.painted('#5b5f66'), dark, 26, -17.5, -68, 3.4, 9.5, glow);
  tank(b, M.painted('#5b5f66'), dark, 20, -17.5, -69, 2.8, 8.0, glow);
  const portBoxes = [M.painted('#7b4a3f'), M.painted('#35566a'), M.painted('#5f6b58'), M.painted('#8a8478')];
  for (let i = 0; i < 7; i++) containerStack(b, -54 + i * 7.4, -17.5, -72 + (i % 2) * 4, 0.02, portBoxes, dark, 2, rand);
  for (let i = 0; i < 6; i++) containerStack(b, -46 + i * 7.6, -17.5, -64 - (i % 2) * 3, 0.04, portBoxes, dark, 1, rand);

  // 航道防波堤与两侧灯塔
  for (let i = 0; i < 26; i++) {
    const x = -60 + i * 4.9;
    b.box(concreteLight, x, -18.3, -56, 4.7, 2.4, 4.6, { bevel: 0.08 });
    tilted(b, i % 2 ? concrete : concreteLight, x + (rand() - 0.5) * 2, -19.6, -53.4 + rand() * 1.4,
      1.6 + rand() * 1.4, 1.0, 1.4 + rand(), { yaw: rand() * TAU, pitch: (rand() - 0.5) * 0.6, roll: (rand() - 0.5) * 0.6, bevel: 0.06 });
  }
  for (const [lx, lz] of [[-46, -56], [42, -56]]) {
    b.cyl(concreteLight, lx, -14.0, lz, 1.4, 9.0, { segments: 14, radiusTop: 1.0 });
    for (let k = 1; k < 4; k++) b.cyl(rust, lx, -17.5 + k * 2.2, lz, 1.5, 0.6, { segments: 14 });
    b.cyl(glass, lx, -9.1, lz, 0.95, 1.2, { segments: 14 });
    b.cyl(dark, lx, -8.1, lz, 1.15, 0.5, { segments: 14, radiusTop: 0.3 });
    b.box(glow, lx, -7.6, lz, 0.22, 0.22, 0.22);
    for (let k = 0; k < 4; k++) b.box(glass, lx, -16.4 + k * 2.0, lz + 1.2, 0.2, 0.6, 0.06, { bevel: 0 });
  }

  // 航道里的货船、油轮与拖轮（沿可见水面带排布）
  const shipHull = M.painted('#3f4a5c'), house = M.painted('#8a8478');
  const boxColors = [M.painted('#7b4a3f'), M.painted('#35566a'), M.painted('#5f6b58'), M.painted('#8a8478')];
  const cargoShip = (x, z, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    b.box(shipHull, x, -17.4, z, 7.4, 3.4, 26, { ry: yaw, bevel: 0.22 });
    b.box(dark, x, -15.7, z, 7.6, 0.5, 25.6, { ry: yaw, bevel: 0.08 });
    const [bx, bz] = at(0, 13.6);
    b.box(shipHull, bx, -17.4, bz, 4.2, 3.2, 4.8, { ry: yaw, bevel: 0.2 });
    const [hx, hz] = at(0, -10.6);
    b.box(house, hx, -13.9, hz, 5.4, 3.4, 4.2, { ry: yaw, bevel: 0.12 });
    const [wx, wz] = at(0, -8.3);
    b.box(glass, wx, -12.9, wz, 4.2, 1.0, 0.1, { ry: yaw, bevel: 0 });
    b.cyl(rust, hx, -11.6, hz, 0.7, 2.6, { segments: 12 });
    b.cyl(dark, hx, -10.1, hz, 0.85, 0.4, { segments: 12 });
    b.cyl(steel, hx, -12.4, hz - 0.5, 0.12, 6.4, { segments: 8 });
    for (let i = 0; i < 4; i++) {
      const [cx2, cz2] = at(0, -3.6 + i * 4.4);
      container(b, boxColors[i % 4], dark, cx2, -15.4, cz2, yaw);
    }
    for (const lz of [-12, -2, 8]) {
      const [lx2, lz2] = at(3.2, lz);
      b.box(glow, lx2, -15.42, lz2, 0.16, 0.12, 0.16);
    }
  };
  cargoShip(-26, -46, 0.16);
  cargoShip(-48, -52, -0.1);
  cargoShip(38, -48, 0.08);
  // 油轮
  b.box(M.painted('#4a5a52'), 20, -17.5, -52, 6.4, 3.0, 24, { ry: -0.12, bevel: 0.2 });
  b.box(dark, 20, -15.9, -52, 6.6, 0.4, 23.6, { ry: -0.12, bevel: 0.08 });
  b.box(house, 19.2, -13.8, -42.5, 4.6, 3.2, 4.0, { ry: -0.12, bevel: 0.12 });
  b.cyl(rust, 19.8, -11.4, -42.5, 0.6, 2.4, { segments: 12 });
  for (let i = 0; i < 5; i++) b.cyl(M.painted('#6a6f5a'), 18.6 + (i % 2) * 2.6, -16.0, -56 + i * 4.2, 1.1, 0.9, { segments: 12 });
  // 拖轮
  for (const [tx, tz, ty] of [[-7, -42, 0.2], [14, -40, -0.4]]) {
    b.box(M.painted('#6a4b3e'), tx, -18.1, tz, 3.6, 1.8, 9.0, { ry: ty, bevel: 0.14 });
    b.box(dark, tx, -17.1, tz, 3.2, 0.14, 8.4, { ry: ty, bevel: 0.03 });
    b.box(house, tx, -15.9, tz + 1.6, 2.3, 1.9, 2.8, { ry: ty, bevel: 0.1 });
    b.cyl(rust, tx - 0.5, -14.3, tz + 1.6, 0.28, 1.6, { segments: 10 });
    b.box(glow, tx - 0.5, -13.4, tz + 1.6, 0.18, 0.18, 0.18);
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.cyl(rubber, tx + s * 1.5, -18.9, tz + t * 2.6, 0.4, 0.32, { rz: Math.PI / 2, ry: ty, segments: 12 });
  }
  // 驳船与浮箱
  b.box(M.painted('#55606b'), -34, -18.7, -44, 8.0, 1.4, 20, { ry: 0.08, bevel: 0.14 });
  b.box(dark, -34, -17.9, -44, 7.6, 0.12, 19.4, { ry: 0.08, bevel: 0.03 });
  for (let i = 0; i < 3; i++) container(b, boxColors[i % 3], dark, -34 + (i % 2) * 0.3, -17.8, -50 + i * 6.2, 0.08);

  // 航道浮标与漂浮残骸
  for (let i = 0; i < 11; i++) {
    const x = -40 + i * 8.4, z = -38 - (i % 3) * 9;
    if (Math.hypot(x - 0, z + 17) < 9) continue;
    buoy(b, rust, glow, x, -19, z);
  }
  for (let i = 0; i < 16; i++) {
    const x = -40 + rand() * 84, z = -36 - rand() * 34;
    if (Math.hypot(x - 0, z + 17) < 11) continue;
    b.box(M.rubber('#24272b'), x, -18.96, z, 2.4 + rand() * 3.4, 0.06, 1.6 + rand() * 2.2, { ry: rand() * TAU, bevel: 0 });
  }

  // 双桥的桥塔：水面承台、爬梯、平台与航标灯
  for (const side of [-1, 1]) {
    const x = side * 16, z = -6;
    b.box(concreteLight, x, -18.4, z, 5.2, 2.0, 5.2, { bevel: 0.12 });
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8;
      tilted(b, k % 2 ? concrete : concreteLight, x + Math.cos(a) * 3.0, -19.2, z + Math.sin(a) * 3.0,
        1.5 + rand() * 0.8, 0.9, 1.4 + rand() * 0.6, { yaw: rand() * TAU, pitch: (rand() - 0.5) * 0.5, roll: (rand() - 0.5) * 0.5, bevel: 0.05 });
    }
    b.cyl(concrete, x, -6.5, z, 1.05, 12, { segments: 14 });
    for (let k = 0; k < 4; k++) b.cyl(concreteLight, x, -14 + k * 5, z, 1.15, 0.4, { segments: 14 });
    b.box(dark, x, -18.6, z, 1.6, 0.4, 1.6, { bevel: 0.05 });
    ladder(b, steel, x + 1.12, -18.2, z, 9.6, 'x');
    b.box(dark, x, 4.2, z, 3.0, 0.4, 3.0, { bevel: 0.06 });
    rail(b, steel, x - 1.4, z - 1.4, x + 1.4, z - 1.4, 4.4, 1.0, 1.4);
    rail(b, steel, x - 1.4, z + 1.4, x + 1.4, z + 1.4, 4.4, 1.0, 1.4);
    b.box(glow, x, 12.4, z, 0.3, 0.3, 0.3);
    b.cyl(dark, x, 12.7, z, 0.5, 0.3, { segments: 10 });
  }

  fillClutter(b, {
    x0: -58, x1: 58, z0: -78, z1: -58, y: -17.4, seed: 271, density: 0.6,
    keepOut: [{ x: -8.4, z: -4.3, r: 6 }, { x: 18, z: 24, r: 9 }, { x: 0, z: -17, r: 8 }],
    palette: { steel: '#2e2733', paint: '#584a58', glow: '#ffb590' },
  });
}

// ---------------------------------------------------------------- rebuild-28 热异常竖井

function thermalCore(b) {
  const rand = rng(2801);
  const dark = M.darkSteel('#3a2b34');
  const steel = M.steel('#93808a');
  const rust = M.painted('#8a4f4f');
  const rustDark = M.painted('#5e3a45');
  const concrete = M.concrete('#5e4450');
  const concreteLight = M.concrete('#755862');
  const warn = M.painted('#c9a05a');
  const glow = M.glow('#fca997', 1.5);
  const glass = M.glow('#f8d5c4', 1.0);
  const rubber = M.rubber('#191b1f');
  const GY = -9.1;

  const keep = [
    { x: 12, z: 16, r: 10 }, { x: 2, z: 13, r: 9 }, { x: -8, z: 10, r: 9 },
    { x: -7.8, z: -2.8, r: 5 }, { x: 1, z: -15, r: 12 },
  ];

  // —— 主平台：地坪分格、排水沟与警示带
  for (let i = 0; i < 12; i++) for (let j = 0; j < 16; j++) {
    const x = -33 + i * 6, z = -45 + j * 5;
    if (Math.hypot(x - 1, z + 15) < 12) continue;
    b.box((i + j) % 4 === 0 ? concreteLight : concrete, x, GY + 0.03, z, 5.8, 0.06, 4.8, { bevel: 0.02 });
  }
  for (let i = 0; i <= 12; i++) b.box(dark, -33 + i * 6, GY + 0.05, -45 + 40, 0.12, 0.05, 80, { bevel: 0 });
  for (let j = 0; j <= 16; j++) b.box(dark, 0, GY + 0.05, -45 + j * 5, 72, 0.05, 0.12, { bevel: 0 });
  for (let i = 0; i < 3; i++) {
    b.box(dark, 0, GY + 0.08, -44 + i * 2.4, 70, 0.1, 0.4, { bevel: 0.02 });
    for (let k = 0; k < 34; k++) b.box(steel, -34 + k * 2.05, GY + 0.14, -44 + i * 2.4, 1.8, 0.04, 0.34, { bevel: 0 });
  }

  // —— 冷却塔
  for (const [cx, cz] of [[-22, -38], [24, -40]]) {
    b.cyl(concrete, cx, GY + 4.6, cz, 3.6, 9.2, { segments: 20, radiusTop: 3.0 });
    for (let k = 1; k < 4; k++) b.cyl(concreteLight, cx, GY + k * 2.4, cz, 3.5, 0.26, { segments: 20 });
    b.cyl(dark, cx, GY + 9.5, cz, 3.2, 1.0, { segments: 20 });
    b.cyl(steel, cx, GY + 10.2, cz, 2.4, 0.7, { segments: 16 });
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6;
      b.box(dark, cx + Math.cos(a) * 2.2, GY + 10.6, cz + Math.sin(a) * 2.2, 0.8, 0.5, 0.3, { ry: -a, bevel: 0.04 });
    }
    for (let k = 0; k < 16; k++) {
      const a = k * TAU / 16;
      b.box(steel, cx + Math.cos(a) * 3.62, GY + 2.2 + (k % 3) * 2.6, cz + Math.sin(a) * 3.62, 0.16, 1.8, 0.3, { ry: -a, bevel: 0 });
    }
    b.cyl(dark, cx, GY + 0.3, cz, 4.2, 0.6, { segments: 20 });
    ladder(b, steel, cx + 3.7, GY, cz, 9.6, 'x');
  }

  // —— 泵组与阀排
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (15 + Math.floor(i / 2) * 6.5), z = -20 - (i % 3) * 9;
    b.box(concreteLight, x, GY + 0.16, z, 4.4, 0.32, 2.8, { bevel: 0.05 });
    b.cyl(steel, x - 0.8, GY + 0.85, z, 0.62, 1.4, { rz: Math.PI / 2, segments: 16 });
    b.cyl(rust, x + 0.8, GY + 0.85, z, 0.62, 1.4, { rz: Math.PI / 2, segments: 16 });
    b.box(dark, x, GY + 0.85, z, 1.0, 0.5, 1.1, { bevel: 0.05 });
    b.cyl(steel, x + 1.9, GY + 0.7, z, 0.42, 0.5, { rz: Math.PI / 2, segments: 14 });
    b.cyl(warn, x + 1.9, GY + 1.1, z, 0.5, 0.1, { rz: Math.PI / 2, segments: 14 });
    b.cyl(dark, x + 1.9, GY + 1.2, z, 0.16, 0.12, { segments: 10 });
    b.pipe(steel, [[x - 1.8, GY + 0.85, z], [x - 2.6, GY + 0.85, z], [x - 2.6, GY + 2.2, z - 2]], 0.16, { segments: 12, radial: 8 });
  }

  // —— 高位管廊与阀组（避开中央反应堆笼架；分段留缝，不形成贯穿画面的长条）
  for (const side of [-1, 1]) {
    const x = side * 15.5;
    for (let k = 0; k < 6; k++) {
      const z0 = -46 + k * 8.4, z1 = z0 + 6.4;
      b.rod(steel, [x, GY + 3.4, z0], [x, GY + 3.4, z1], 0.24, { segments: 8 });
      b.rod(rust, [x + side * 0.9, GY + 3.1, z0], [x + side * 0.9, GY + 3.1, z1], 0.18, { segments: 8 });
    }
    for (let z = -44; z < 4; z += 5.5) {
      b.box(dark, x, GY + 1.6, z, 0.5, 3.2, 0.5, { bevel: 0.05 });
      b.box(steel, x, GY + 3.3, z, 2.6, 0.16, 0.5, { bevel: 0.02 });
      b.cyl(warn, x + side * 0.9, GY + 3.4, z, 0.3, 0.36, { rz: Math.PI / 2, segments: 12 });
      b.cyl(dark, x + side * 0.9, GY + 3.62, z, 0.1, 0.1, { segments: 8 });
    }
  }

  // —— 开关柜与变压器
  for (let i = 0; i < 5; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (29 + (i % 2) * 4.5), z = -30 - i * 6.5;
    b.box(concreteLight, x, GY + 0.14, z, 3.6, 0.28, 2.6, { bevel: 0.04 });
    b.box(M.painted('#6a5a62'), x, GY + 1.5, z, 3.0, 2.5, 2.0, { bevel: 0.07 });
    for (let k = 0; k < 7; k++) b.box(dark, x - 1.55, GY + 0.5 + k * 0.3, z, 0.08, 0.2, 1.8, { bevel: 0 });
    b.box(glass, x - 1.56, GY + 2.1, z, 0.05, 0.5, 0.9, { bevel: 0 });
    b.cyl(steel, x + 1.1, GY + 3.2, z, 0.16, 1.6, { segments: 8 });
    for (let k = 0; k < 4; k++) b.cyl(rust, x, GY + 0.6 + k * 0.55, z + 1.05, 0.24, 0.5, { segments: 12 });
  }

  // —— 立式储罐
  for (const [tx, tz, tr, th] of [[-30, -14, 2.6, 7.4], [-30, -6, 2.2, 6.2], [30, -12, 2.8, 8.0]]) {
    tank(b, M.painted('#6a5f66'), dark, tx, GY, tz, tr, th, glow);
  }

  // —— 上层检修栈桥（接住已有的高位走道）与通往主平台的钢梯
  for (let i = 0; i < 12; i++) {
    const z = 13 - i * 1.8;
    b.box(dark, -8.6, -0.06, z, 4.0, 0.08, 1.7, { bevel: 0.02 });
    for (let k = -3; k <= 3; k++) b.box(steel, -8.6 + k * 0.5, -0.01, z, 0.07, 0.03, 1.6, { bevel: 0 });
    b.cyl(steel, -10.62, 0.55, z - 0.85, 0.05, 1.05, { segments: 6 });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const z = 13 - i * 1.8;
      b.cyl(steel, -8.6 + side * 1.95, 0.55, z, 0.045, 1.05, { segments: 6 });
    }
    b.rod(steel, [-8.6 + side * 1.95, 1.06, 13.4], [-8.6 + side * 1.95, 1.06, -6.7], 0.035, { segments: 6 });
    b.rod(dark, [-8.6 + side * 1.2, 0.12, 13.4], [-8.6 + side * 1.2, 0.12, -6.7], 0.1, { segments: 8 });
  }
  // 钢梯：从主平台爬到栈桥
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const x = -15.5 + t * 0.0, y = GY + 0.2 + t * 8.8, z = 14.5 - t * 9.5;
    b.box(dark, x, y, z, 2.2, 0.1, 0.55, { bevel: 0.02 });
    b.cyl(steel, x - 1.0, y + 0.5, z, 0.05, 1.0, { segments: 6 });
    b.cyl(steel, x + 1.0, y + 0.5, z, 0.05, 1.0, { segments: 6 });
  }
  for (const side of [-1, 1]) {
    b.rod(steel, [-15.5 + side * 1.0, GY + 0.7, 14.5], [-15.5 + side * 1.0, GY + 9.5, 5.0], 0.035, { segments: 6 });
  }
  for (const side of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(dark, -15.5 + side * 1.0, GY + 4.6, 9.8 + sz * 2.2, 0.16, 9.2, 0.16, { bevel: 0.04 });
  }

  // —— 围栏、警示牌与沟盖
  for (const side of [-1, 1]) {
    for (let z = -46; z < 30; z += 3.4) {
      b.cyl(dark, side * 34.5, GY + 0.75, z, 0.05, 1.5, { segments: 6 });
      if (Math.round(z) % 7 === 0) b.box(warn, side * 34.5, GY + 1.1, z, 0.06, 0.5, 0.5, { bevel: 0 });
    }
    b.rod(dark, [side * 34.5, GY + 1.42, -46], [side * 34.5, GY + 1.42, 30], 0.04, { segments: 6 });
    b.rod(dark, [side * 34.5, GY + 0.78, -46], [side * 34.5, GY + 0.78, 30], 0.03, { segments: 6 });
  }
  for (let i = 0; i < 12; i++) {
    const x = -30 + i * 6, z = -46 + (i % 2) * 90;
    if (Math.hypot(x - 1, z + 15) < 13) continue;
    b.box(dark, x, GY + 0.2, z, 3.4, 0.4, 2.4, { bevel: 0.05 });
    for (let k = 0; k < 5; k++) b.box(steel, x - 1.4 + k * 0.7, GY + 0.42, z, 0.5, 0.04, 2.1, { bevel: 0 });
  }

  // —— 远端的厂房、烟囱与塔吊（背景剪影）
  shed(b, concrete, rustDark, dark, glass, 0, GY, -44, 22, 7, 9.5, 0);
  for (const [cx, cz, ch] of [[-16, -46, 18], [16, -46, 22]]) {
    b.cyl(concrete, cx, GY + ch / 2, cz, 1.3, ch, { segments: 12, radiusTop: 0.85 });
    for (let k = 1; k < 4; k++) b.cyl(rust, cx, GY + ch * k / 4, cz, 1.2, 0.4, { segments: 12 });
    b.box(glow, cx, GY + ch + 0.4, cz, 0.22, 0.22, 0.22);
  }
  towerCrane(b, rust, dark, glow, -26, GY, -30, 18, 0.8);
  gantry(b, 26, GY, -26, 12, 10, dark, steel, glow, -0.1);
  for (let i = 0; i < 6; i++) {
    const x = -32 + i * 13, z = -8 - (i % 2) * 6;
    if (Math.hypot(x - 1, z + 15) < 13) continue;
    mast(b, dark, glow, x, GY, z, 7.6, i % 2 ? Math.PI : 0, 1.3);
  }

  // —— 料箱、气瓶、工具车与备件
  for (let i = 0; i < 14; i++) {
    const x = -32 + rand() * 64, z = -46 + rand() * 60;
    if (Math.hypot(x - 1, z + 15) < 13) continue;
    if (Math.hypot(x + 7.8, z + 2.8) < 6) continue;
    const kind = i % 4;
    if (kind === 0) {
      crate(b, M.painted('#6b5a48'), dark, x, GY, z, 1.1 + rand() * 0.6, rand() * TAU);
      crate(b, M.painted('#5b4a56'), dark, x + 0.5, GY + 1.2, z - 0.3, 0.9, rand() * TAU);
    } else if (kind === 1) {
      for (let k = 0; k < 5; k++) b.cyl(k % 2 ? M.painted('#3d6a5a') : M.painted('#6a6f52'), x + (k - 2) * 0.32, GY + 0.8, z, 0.16, 1.5, { segments: 10 });
      b.box(dark, x, GY + 0.12, z, 1.8, 0.24, 0.6, { bevel: 0.03 });
      b.box(dark, x, GY + 1.6, z, 1.8, 0.06, 0.5, { bevel: 0.02 });
    } else if (kind === 2) {
      vehicle(b, x, GY, z, rand() * TAU, M.painted('#8a8478'), dark, rubber, glow, 1);
    } else {
      for (let k = 0; k < 4; k++) barrel(b, k % 2 ? rust : M.painted('#6a6f52'), dark, x + k * 0.7, GY, z, 0.62);
    }
  }

  fillClutter(b, {
    x0: -34, x1: 34, z0: -47, z1: 20, y: GY, seed: 281, density: 0.85,
    keepOut: [{ x: -7.8, z: -2.8, r: 6 }, { x: 12, z: 16, r: 8 }, { x: 1, z: -15, r: 13 }],
    palette: { steel: '#3a2b34', paint: '#5e4450', glow: '#fca997' },
  });
}
