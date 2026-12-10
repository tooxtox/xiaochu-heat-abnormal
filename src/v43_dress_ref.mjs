// V43 建模补强 · 参考实现（rebuild-3 热交换筒阵）
// 这是给其他分组看的样板：二级结构（法兰/肋板/走道/管廊）+ 三级细节（螺栓/阀门/线缆/铭牌）
// + 材质分层（漆面 / 裸钢 / 橡胶 / 玻璃 / 发光），全部用 Builder 累加成静态几何。
import { Builder, M, THREE, TAU, rng } from './v43_kit_3d.mjs';
import { fillClutter } from './v43_city_fill.mjs';

const ROOMS = new Set(['rebuild-3']);
const built = new WeakMap();

export function dress(scene, context) {
  if (!ROOMS.has(context.which)) return;
  let state = built.get(scene);
  if (!state) { state = build(scene, context); built.set(scene, state); }
  state?.animate?.(context);
}

// 沿 X 轴的法兰盘 + 螺栓圈
function flangeX(b, material, bolt, x, y, z, radius, thickness = 0.16, bolts = 16) {
  b.cyl(material, x, y, z, radius, thickness, { rz: Math.PI / 2, segments: 28 });
  for (let i = 0; i < bolts; i++) {
    const a = i * TAU / bolts;
    b.cyl(bolt, x, y + Math.cos(a) * radius * 0.86, z + Math.sin(a) * radius * 0.86, 0.055, thickness + 0.09, { rz: Math.PI / 2, segments: 8 });
  }
}

function build(scene, context) {
  const b = new Builder();
  const steel = M.steel('#8b9299');
  const dark = M.darkSteel('#2e3338');
  const paint = M.painted('#4b5560');
  const warm = M.painted('#7a4a3c');
  const rubber = M.rubber('#15171a');
  const copper = M.copper('#b0703f');
  const glow = M.glow('#ff9a4d', 1.5);
  const screen = M.glow('#8fe6c8', 1.2);
  const rand = rng(303);

  // —— 筒体端盖：原来只是一个光秃秃的圆盘，加端盖法兰、螺栓圈、中心轴头与加强肋
  for (let i = 0; i < 7; i++) {
    const z = -2.7 - i * 5.7, side = i % 2 ? -1 : 1, x = side * (5.7 + i * 0.13);
    for (const end of [-1, 1]) {
      const ex = x + end * 3.3;
      flangeX(b, steel, dark, ex, 3.8, z, 2.62, 0.2, 24);
      flangeX(b, dark, steel, ex + end * 0.16, 3.8, z, 1.75, 0.14, 14);
      b.cyl(steel, ex + end * 0.34, 3.8, z, 0.62, 0.5, { rz: Math.PI / 2, segments: 20 });
      b.cyl(copper, ex + end * 0.62, 3.8, z, 0.24, 0.2, { rz: Math.PI / 2, segments: 14 });
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8;
        b.beam(dark, [ex + end * 0.2, 3.8 + Math.cos(a) * 0.7, z + Math.sin(a) * 0.7], [ex + end * 0.2, 3.8 + Math.cos(a) * 2.45, z + Math.sin(a) * 2.45], 0.1, 0.16);
      }
      // 端盖上的铭牌与压力表
      b.box(warm, ex + end * 0.26, 5.35, z - 0.9, 0.05, 0.34, 0.62, { bevel: 0.01 });
      b.cyl(steel, ex + end * 0.3, 4.5, z + 1.1, 0.17, 0.08, { rz: Math.PI / 2, segments: 16 });
      b.cyl(screen, ex + end * 0.35, 4.5, z + 1.1, 0.13, 0.02, { rz: Math.PI / 2, segments: 16 });
    }
    // 筒体支座：鞍座肋板与地脚螺栓
    for (const sx of [-1.9, 1.9]) {
      b.box(dark, x + sx, 1.5, z, 0.22, 1.5, 3.1, { bevel: 0.04 });
      for (const sz of [-1.3, 1.3]) b.cyl(steel, x + sx, 0.42, z + sz, 0.09, 0.22, { segments: 10 });
    }
  }

  // —— 中央走道：格栅、踢脚板、扶手
  for (let z = 4; z > -42; z -= 2) {
    b.box(dark, 0, 0.06, z, 2.6, 0.12, 1.96, { bevel: 0.02 });
    for (let k = -3; k <= 3; k++) b.box(steel, k * 0.36, 0.13, z, 0.06, 0.03, 1.9, { bevel: 0 });
    for (const side of [-1, 1]) {
      b.box(steel, side * 1.3, 0.22, z, 0.05, 0.2, 1.96, { bevel: 0.01 });
      b.cyl(steel, side * 1.3, 0.62, z + 0.9, 0.035, 1.1, { segments: 8 });
      b.cyl(steel, side * 1.3, 0.62, z - 0.9, 0.035, 1.1, { segments: 8 });
    }
  }
  for (const side of [-1, 1]) {
    b.rod(steel, [side * 1.3, 1.16, 4], [side * 1.3, 1.16, -42], 0.04, { segments: 8 });
    b.rod(steel, [side * 1.3, 0.72, 4], [side * 1.3, 0.72, -42], 0.028, { segments: 8 });
  }

  // —— 地面管廊：两条主管 + 法兰 + 阀门 + 支管
  for (const side of [-1, 1]) {
    const px = side * 3.5;
    b.rod(steel, [px, 0.42, 5], [px, 0.42, -44], 0.22, { segments: 14 });
    for (let z = 4; z > -44; z -= 3.4) {
      flangeX(b, dark, steel, px, 0.42, z, 0.36, 0.1, 10);
      b.box(dark, px, 0.14, z + 1.2, 0.5, 0.28, 0.3, { bevel: 0.03 });
    }
    for (let z = 1; z > -44; z -= 6.8) {
      b.cyl(warm, px, 0.42, z, 0.34, 0.5, { rx: Math.PI / 2, segments: 16 });
      b.cyl(steel, px, 0.95, z, 0.06, 0.7, { segments: 10 });
      b.cyl(warm, px, 1.32, z, 0.3, 0.06, { segments: 18 });
      b.cyl(dark, px, 1.36, z, 0.12, 0.05, { segments: 12 });
    }
    for (let i = 0; i < 7; i++) {
      const z = -2.7 - i * 5.7, drumX = (i % 2 ? -1 : 1) * (5.7 + i * 0.13);
      if (Math.sign(drumX) !== side) continue;
      b.pipe(copper, [[px, 0.42, z + 1.4], [px + side * 0.6, 0.9, z + 1.2], [drumX - side * 2.6, 1.5, z + 0.9], [drumX - side * 2.4, 2.4, z + 0.5]], 0.11, { segments: 20, radial: 10 });
    }
  }

  // —— 顶部线槽与吊架
  for (const side of [-1, 1]) {
    const cx = side * 2.6;
    b.box(dark, cx, 9.3, -19, 0.7, 0.12, 48, { bevel: 0.02 });
    for (let z = 4; z > -42; z -= 3) {
      b.box(steel, cx, 9.2, z, 0.74, 0.05, 0.06, { bevel: 0 });
      b.cyl(steel, cx - 0.3, 9.9, z, 0.02, 1.3, { segments: 6 });
      b.cyl(steel, cx + 0.3, 9.9, z, 0.02, 1.3, { segments: 6 });
    }
    for (let k = 0; k < 5; k++) b.pipe(rubber, [[cx - 0.22 + k * 0.11, 9.4, 4], [cx - 0.22 + k * 0.11, 9.42, -20], [cx - 0.22 + k * 0.11, 9.4, -42]], 0.03, { segments: 6, radial: 6 });
  }

  // —— 沿走道的控制柜：屏、按钮、铭牌、散热格栅
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1, z = 1.5 - i * 6.4, x = side * 2.05;
    b.box(paint, x, 0.95, z, 0.9, 1.9, 1.5, { bevel: 0.05 });
    b.box(dark, x, 1.95, z, 0.96, 0.1, 1.56, { bevel: 0.03 });
    b.box(dark, x - side * 0.46, 1.35, z, 0.04, 0.62, 1.1, { bevel: 0.01 });
    b.box(screen, x - side * 0.47, 1.38, z - 0.1, 0.02, 0.42, 0.78, { bevel: 0 });
    for (let k = 0; k < 5; k++) b.cyl(k % 2 ? glow : steel, x - side * 0.47, 0.92, z - 0.5 + k * 0.24, 0.035, 0.04, { rz: Math.PI / 2, segments: 10 });
    for (let k = 0; k < 6; k++) b.box(dark, x - side * 0.47, 0.55, z - 0.5 + k * 0.2, 0.02, 0.2, 0.06, { bevel: 0 });
    b.box(warm, x - side * 0.47, 1.82, z + 0.42, 0.02, 0.1, 0.3, { bevel: 0 });
  }

  // —— 地面：排水格栅、警示条与杂物
  for (let z = 2; z > -42; z -= 5) {
    b.box(rubber, 0, 0.02, z, 1.1, 0.04, 0.5, { bevel: 0 });
    for (let k = -3; k <= 3; k++) b.box(steel, k * 0.14, 0.045, z, 0.04, 0.02, 0.46, { bevel: 0 });
  }
  for (const side of [-1, 1]) {
    for (let z = 5; z > -42; z -= 1.6) b.box(warm, side * 4.3, 0.012, z, 0.34, 0.02, 0.9, { bevel: 0 });
  }
  fillClutter(b, {
    x0: -12.5, x1: 12.5, z0: -42, z1: 5, y: 0, seed: 33, density: 1,
    keepOut: [{ x: -2.6, z: -4, r: 2.6 }, { x: 0, z: 2, r: 3.2 }, { x: 0, z: -6, r: 2.4 }],
    palette: { steel: '#3a3f46', paint: '#54495a', glow: '#ff9a4d' },
  });

  const group = b.build(scene, { name: 'V43 建模补强 · 参考（热交换筒阵）' });
  return { group, animate: null };
}
