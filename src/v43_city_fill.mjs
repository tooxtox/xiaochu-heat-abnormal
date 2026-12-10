// V43 城市与地面加密：把空旷的地面铺满街道、车辆、集装箱、路灯、围栏、碎石与低层建筑。
// 纯确定性：同一 seed 与同一参数永远生成同一批零件。调用方用 Builder 累加，不产生 InstancedMesh。
import { Builder, M, pbr, THREE, TAU, clamp, rng } from './v43_kit_3d.mjs';

const inside = (x, z, keepOut) => keepOut.some(area => Math.hypot(x - area.x, z - area.z) < area.r);

function car(b, x, y, z, yaw, body, seed) {
  const dark = M.rubber('#16181b');
  const trim = M.darkSteel('#3c444b');
  b.box(body, x, y + 0.42, z, 1.9, 0.62, 4.3, { ry: yaw });
  b.box(body, x - Math.sin(yaw) * 0.15, y + 0.93, z - Math.cos(yaw) * 0.15, 1.66, 0.5, 2.2, { ry: yaw, bevel: 0.12 });
  b.box(trim, x + Math.sin(yaw) * 2.15, y + 0.42, z + Math.cos(yaw) * 2.15, 1.7, 0.24, 0.16, { ry: yaw });
  b.box(trim, x - Math.sin(yaw) * 2.15, y + 0.42, z - Math.cos(yaw) * 2.15, 1.7, 0.24, 0.16, { ry: yaw });
  for (const [dx, dz] of [[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]]) {
    const cx = x + dx * Math.cos(yaw) + dz * Math.sin(yaw), cz = z - dx * Math.sin(yaw) + dz * Math.cos(yaw);
    b.cyl(dark, cx, y + 0.33, cz, 0.33, 0.26, { rz: Math.PI / 2, ry: yaw, segments: 14 });
  }
  if (seed % 3 === 0) b.box(M.glow('#ffcf8a', 1.4), x + Math.sin(yaw) * 2.2, y + 0.55, z + Math.cos(yaw) * 2.2, 1.3, 0.12, 0.06, { ry: yaw });
}

function container(b, x, y, z, yaw, material, trim) {
  b.box(material, x, y + 1.3, z, 2.44, 2.6, 6.06, { ry: yaw, bevel: 0.05 });
  for (let i = -5; i <= 5; i++) {
    const ox = Math.sin(yaw) * i * 0.52, oz = Math.cos(yaw) * i * 0.52;
    b.box(trim, x + ox * 1 + Math.cos(yaw) * 1.23, y + 1.3, z + oz - Math.sin(yaw) * 1.23, 0.06, 2.3, 0.3, { ry: yaw, bevel: 0 });
    b.box(trim, x + ox - Math.cos(yaw) * 1.23, y + 1.3, z + oz + Math.sin(yaw) * 1.23, 0.06, 2.3, 0.3, { ry: yaw, bevel: 0 });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(trim, x + sx * 1.2 * Math.cos(yaw) + sz * 3.0 * Math.sin(yaw), y + 1.3, z - sx * 1.2 * Math.sin(yaw) + sz * 3.0 * Math.cos(yaw), 0.14, 2.66, 0.14, { ry: yaw, bevel: 0.02 });
  }
}

function lamp(b, x, y, z, yaw, height, pole, glow) {
  b.cyl(pole, x, y + height / 2, z, 0.09, height, { segments: 10 });
  b.cyl(pole, x, y + 0.12, z, 0.2, 0.24, { segments: 12 });
  const ax = x + Math.sin(yaw) * 0.9, az = z + Math.cos(yaw) * 0.9;
  b.beam(pole, [x, y + height - 0.1, z], [ax, y + height + 0.12, az], 0.08);
  b.box(glow, ax, y + height + 0.02, az, 0.5, 0.1, 0.26, { ry: yaw });
  b.box(pole, ax, y + height + 0.1, az, 0.56, 0.08, 0.32, { ry: yaw });
}

function rubble(b, x, y, z, rand, material, trim, count = 9) {
  for (let i = 0; i < count; i++) {
    const s = 0.18 + rand() * 0.75;
    b.box(i % 4 ? material : trim, x + (rand() - 0.5) * 3.4, y + s * 0.32, z + (rand() - 0.5) * 3.4, s * (0.7 + rand()), s * 0.55, s * (0.6 + rand() * 0.8), {
      ry: rand() * TAU, rx: (rand() - 0.5) * 0.7, rz: (rand() - 0.5) * 0.7, bevel: 0.03,
    });
  }
}

function lowRise(b, x, y, z, w, d, h, yaw, wall, trim, glass, rand) {
  b.box(wall, x, y + h / 2, z, w, h, d, { ry: yaw, bevel: 0.06 });
  b.box(trim, x, y + h + 0.14, z, w + 0.24, 0.28, d + 0.24, { ry: yaw, bevel: 0.05 });
  b.box(trim, x, y + 0.2, z, w + 0.18, 0.4, d + 0.18, { ry: yaw, bevel: 0.05 });
  const floors = Math.max(1, Math.floor(h / 2.6));
  for (let f = 0; f < floors; f++) {
    const fy = y + 1.5 + f * 2.6;
    if (fy > y + h - 0.8) break;
    for (const side of [-1, 1]) {
      const lit = rand() > 0.55;
      b.box(lit ? glass : trim, x + side * (w / 2 + 0.02) * Math.cos(yaw), fy, z - side * (w / 2 + 0.02) * Math.sin(yaw), 0.06, 0.9, d * 0.72, { ry: yaw, bevel: 0 });
      b.box(lit ? glass : trim, x + side * (d / 2 + 0.02) * Math.sin(yaw), fy, z + side * (d / 2 + 0.02) * Math.cos(yaw), w * 0.72, 0.9, 0.06, { ry: yaw, bevel: 0 });
    }
  }
  // 屋顶设备
  const units = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < units; i++) {
    const ux = (rand() - 0.5) * w * 0.6, uz = (rand() - 0.5) * d * 0.6;
    b.box(trim, x + ux * Math.cos(yaw) + uz * Math.sin(yaw), y + h + 0.55, z - ux * Math.sin(yaw) + uz * Math.cos(yaw), 1.1 + rand() * 1.2, 0.7, 0.9 + rand() * 0.9, { ry: yaw + rand() * 0.4, bevel: 0.05 });
  }
  b.cyl(trim, x + w * 0.22, y + h + 0.9, z - d * 0.18, 0.55, 1.4, { segments: 14 });
}

/**
 * 在地面上铺一层城市细节。
 * @param {Builder} b 建模累加器
 * @param {object} o
 *   x0,x1,z0,z1 地面范围；y 地面高度；seed 固定种子；density 0..1；
 *   keepOut [{x,z,r}] 禁放区（人物锚点、镜头走廊）；roadStep 街道间距；
 *   blocks 是否加低层建筑；blockHeight [min,max]；palette 配色；lamps 是否加路灯
 */
export function fillCity(b, o) {
  const {
    x0, x1, z0, z1, y = 0, seed = 1, density = 1, keepOut = [], roadStep = 14,
    blocks = true, blockHeight = [3, 9], lamps = true, cars = true, containers = true, rubbleCount = 1,
    palette = {},
  } = o;
  const rand = rng(seed * 7919 + 13);
  const road = M.concrete(palette.road ?? '#2a2c31');
  const kerb = M.concrete(palette.kerb ?? '#4a4d52');
  const mark = M.painted(palette.mark ?? '#b9b39c');
  const wall = [M.painted(palette.wallA ?? '#4b4f55'), M.painted(palette.wallB ?? '#5b4f4a'), M.painted(palette.wallC ?? '#3f4a4c')];
  const trim = M.darkSteel(palette.trim ?? '#30363b');
  const glass = M.glow(palette.window ?? '#ffb673', 1.1);
  const pole = M.darkSteel('#23272b');
  const lampGlow = M.glow(palette.lamp ?? '#ffd9a6', 2.2);
  const containerColors = [M.painted(palette.boxA ?? '#7b3f38'), M.painted(palette.boxB ?? '#35566a'), M.painted(palette.boxC ?? '#6b6f52')];
  const vehicleColors = [M.painted('#5a5f66'), M.painted('#6d3b34'), M.painted('#3d4f5a'), M.painted('#8a8478')];

  // 街道网格
  for (let x = x0 + roadStep / 2; x < x1; x += roadStep) {
    b.box(road, x, y + 0.03, (z0 + z1) / 2, 5.2, 0.06, z1 - z0, { bevel: 0 });
    for (const side of [-1, 1]) b.box(kerb, x + side * 2.75, y + 0.09, (z0 + z1) / 2, 0.3, 0.18, z1 - z0, { bevel: 0.03 });
    for (let z = z0 + 2; z < z1 - 2; z += 4.2) if (!inside(x, z, keepOut)) b.box(mark, x, y + 0.065, z, 0.16, 0.02, 1.6, { bevel: 0 });
  }
  for (let z = z0 + roadStep / 2; z < z1; z += roadStep) {
    b.box(road, (x0 + x1) / 2, y + 0.035, z, x1 - x0, 0.06, 5.2, { bevel: 0 });
    for (const side of [-1, 1]) b.box(kerb, (x0 + x1) / 2, y + 0.095, z + side * 2.75, x1 - x0, 0.18, 0.3, { bevel: 0.03 });
    for (let x = x0 + 2; x < x1 - 2; x += 4.2) if (!inside(x, z, keepOut)) b.box(mark, x, y + 0.07, z, 1.6, 0.02, 0.16, { bevel: 0 });
  }

  // 街区内填物
  for (let gx = x0; gx < x1 - roadStep * 0.4; gx += roadStep) {
    for (let gz = z0; gz < z1 - roadStep * 0.4; gz += roadStep) {
      const cx = gx + roadStep * 0.5 + 2.8, cz = gz + roadStep * 0.5 + 2.8;
      if (inside(cx, cz, keepOut)) continue;
      const roll = rand();
      if (blocks && roll < 0.42 * density) {
        const w = 4 + rand() * 4.5, d = 4 + rand() * 4.5, h = blockHeight[0] + rand() * (blockHeight[1] - blockHeight[0]);
        lowRise(b, cx + (rand() - 0.5) * 2.4, y, cz + (rand() - 0.5) * 2.4, w, d, h, (rand() - 0.5) * 0.5, wall[Math.floor(rand() * wall.length)], trim, glass, rand);
      } else if (containers && roll < 0.62 * density) {
        const stacks = 1 + Math.floor(rand() * 3);
        for (let s = 0; s < stacks; s++) {
          const yaw = rand() > 0.5 ? 0 : Math.PI / 2;
          container(b, cx + (rand() - 0.5) * 5, y + s * 2.62, cz + (rand() - 0.5) * 5, yaw + (rand() - 0.5) * 0.15, containerColors[Math.floor(rand() * containerColors.length)], trim);
        }
      } else if (roll < 0.8 * density) {
        for (let i = 0; i < 2 + Math.floor(rand() * 3); i++) {
          const px = cx + (rand() - 0.5) * 6, pz = cz + (rand() - 0.5) * 6;
          if (!inside(px, pz, keepOut)) b.box(M.painted(palette.crate ?? '#575d52'), px, y + 0.5, pz, 1 + rand() * 0.6, 1, 1 + rand() * 0.6, { ry: rand() * TAU, bevel: 0.04 });
        }
      }
      if (rubbleCount && rand() < 0.55 * density) rubble(b, cx + (rand() - 0.5) * 5, y, cz + (rand() - 0.5) * 5, rand, wall[0], trim, 6 + Math.floor(rand() * 6));
    }
  }

  // 沿街车辆与路灯
  for (let x = x0 + roadStep / 2; x < x1; x += roadStep) {
    for (let z = z0 + 3; z < z1 - 3; z += 7.5) {
      const px = x + (rand() > 0.5 ? 1.6 : -1.6);
      if (cars && rand() < 0.34 * density && !inside(px, z, keepOut)) car(b, px, y, z, rand() > 0.5 ? 0 : Math.PI, vehicleColors[Math.floor(rand() * vehicleColors.length)], Math.floor(rand() * 9));
      if (lamps && rand() < 0.5 * density && !inside(x + 2.9, z, keepOut)) lamp(b, x + 2.9, y, z, -Math.PI / 2, 5.2 + rand() * 1.2, pole, lampGlow);
    }
  }
  for (let z = z0 + roadStep / 2; z < z1; z += roadStep) {
    for (let x = x0 + 3; x < x1 - 3; x += 7.5) {
      const pz = z + (rand() > 0.5 ? 1.6 : -1.6);
      if (cars && rand() < 0.3 * density && !inside(x, pz, keepOut)) car(b, x, y, pz, Math.PI / 2 + (rand() - 0.5) * 0.1, vehicleColors[Math.floor(rand() * vehicleColors.length)], Math.floor(rand() * 9));
      if (lamps && rand() < 0.45 * density && !inside(x, z + 2.9, keepOut)) lamp(b, x, y, z + 2.9, 0, 5.2 + rand() * 1.2, pole, lampGlow);
    }
  }
}

/**
 * 非城市场地的地面杂物：管线、线槽、箱体、支架与碎屑。
 */
export function fillClutter(b, o) {
  const { x0, x1, z0, z1, y = 0, seed = 1, density = 1, keepOut = [], palette = {} } = o;
  const rand = rng(seed * 104729 + 7);
  const steel = M.darkSteel(palette.steel ?? '#343b41');
  const paint = M.painted(palette.paint ?? '#4d5560');
  const rubber = M.rubber('#17191c');
  const glow = M.glow(palette.glow ?? '#8fe6c8', 1.3);
  const area = (x1 - x0) * (z1 - z0);
  const count = Math.round(clamp(area / 22, 6, 90) * density);
  for (let i = 0; i < count; i++) {
    const x = x0 + rand() * (x1 - x0), z = z0 + rand() * (z1 - z0);
    if (inside(x, z, keepOut)) continue;
    const roll = rand();
    if (roll < 0.3) {
      const length = 1.5 + rand() * 4, yaw = rand() * TAU;
      b.rod(steel, [x, y + 0.18, z], [x + Math.sin(yaw) * length, y + 0.18, z + Math.cos(yaw) * length], 0.09 + rand() * 0.08, { segments: 10 });
      for (let k = 0; k <= 2; k++) b.box(rubber, x + Math.sin(yaw) * length * k / 2, y + 0.12, z + Math.cos(yaw) * length * k / 2, 0.34, 0.24, 0.2, { ry: yaw, bevel: 0.03 });
    } else if (roll < 0.55) {
      const w = 0.7 + rand() * 1.2, h = 0.6 + rand() * 0.9, d = 0.7 + rand() * 1.1;
      b.box(paint, x, y + h / 2, z, w, h, d, { ry: rand() * TAU, bevel: 0.05 });
      b.box(steel, x, y + h + 0.04, z, w * 0.86, 0.08, d * 0.86, { ry: rand() * TAU, bevel: 0.02 });
      if (rand() > 0.5) b.box(glow, x, y + h * 0.62, z + d * 0.51, w * 0.3, 0.08, 0.03, { bevel: 0 });
    } else if (roll < 0.78) {
      const yaw = rand() * TAU;
      b.box(steel, x, y + 0.5, z, 1.8, 1.0, 0.12, { ry: yaw, bevel: 0.03 });
      b.box(steel, x, y + 0.05, z, 2.0, 0.1, 0.5, { ry: yaw, bevel: 0.02 });
    } else {
      rubble(b, x, y, z, rand, paint, steel, 4 + Math.floor(rand() * 5));
    }
  }
}
