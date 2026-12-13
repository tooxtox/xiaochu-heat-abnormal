import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function random(seed = 9351) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function bundle(root, parts, material) {
  if (!parts.length) return;
  const mesh = new T.Mesh(mergeGeometries(parts), material);
  mesh.receiveShadow = true;
  root.add(mesh);
  for (const p of parts) p.dispose();
  return mesh;
}
function cable(path, gauge) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))), 16, gauge, 6);
}

function rime(root, points) {
  const facets = [];
  for (const [x, y, z, w, h, seed] of points) {
    const rand = random(seed);
    // Freeze-thaw leaves long clusters underneath the lip with short irregular tips between.
    for (let i = 0; i < Math.ceil(w * 7); i++) {
      const dx = i * 0.14;
      const length = (0.13 + rand() ** 2) * h * (0.68 + 0.32 * Math.cos(dx * 4.6));
      const r = 0.025 + length * 0.085;
      const profile = [0.97, 1.06, 0.62, 0.38, 0.01];
      const rings = [];
      for (let j = 0; j < 5; j++) {
        const row = [];
        const t = j / 4;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const radius = r * profile[j] * (0.73 + rand() * 0.37);
          row.push([
            x + dx + radius * Math.cos(a) + t * 0.033,
            y - t * length,
            z + radius * Math.sin(a) + 0.023 * Math.sin(dx * 7 + t),
          ]);
        }
        rings.push(row);
        if (j)
          for (let k = 0; k < 6; k++) {
            const a = rings[j - 1],
              b = rings[j],
              l = (k + 1) % 6;
            facets.push(...a[k], ...a[l], ...b[k], ...b[k], ...a[l], ...b[l]);
          }
      }
    }
  }
  if (!facets.length) return;
  const ice = new T.BufferGeometry();
  ice.setAttribute('position', new T.Float32BufferAttribute(facets, 3));
  ice.computeVertexNormals();
  const matte = new T.MeshStandardMaterial({
    color: 0xb1d3ed,
    emissive: 0x263946,
    roughness: 0.21,
    metalness: 0.35,
    side: T.DoubleSide,
  });
  root.add(new T.Mesh(ice, matte));
}

// Original stencil. Vector paths keep the repeated number independent of installed fonts.
function marker() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 208;
  const c = cv.getContext('2d');
  c.fillStyle = '#101e2a';
  c.fillRect(0, 0, 512, 208);
  c.fillStyle = '#78afcc';
  c.fillRect(0, 0, 512, 7);
  c.fillRect(0, 201, 512, 7);
  c.strokeStyle = '#b8e1f4';
  c.lineWidth = 17;
  c.stroke(
    new Path2D(
      'M 86 45 L 108 61 V 145 L 86 163 H 49 L 29 145 V 61 L 49 45 Z M 146 71 V 59 L 166 45 H 209 L 228 65 V 86 L 146 145 V 163 H 237',
    ),
  );
  c.stroke(new Path2D('M 318 124 L 372 72 L 426 124'));
  c.lineWidth = 5;
  c.stroke(new Path2D('M 273 36 V 172 M 296 146 H 455 M 296 155 H 455'));
  for (let i = 0; i < 6; i++) c.fillRect(482, 40 + i * 23, 16, 9);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function passage(root, scene) {
  const cables = [],
    ice = [],
    signs = [],
    tracks = [];
  for (let i = 0; i < 5; i++) {
    const z = 12 - 24 * i;
    signs.push(new T.PlaneGeometry(2.82, 1.146).translate(0, 5.64, z + 0.56));
    ice.push([-1.38, 5.08, z + 0.55, 2.76, 0.46, 45]);
    for (const s of [-1, 1]) {
      cables.push(
        cable(
          [
            [s * 1.22, 6.16, z + 0.5],
            [s * 1.27, 6.64, z + 0.48],
            [s * 1.33, 7.33, z + 0.36],
          ],
          0.034,
        ),
      );
      for (let j = 0; j < 4; j++) {
        const a = z + j * 6 - 6;
        const sag = j === 1 ? (s > 0 ? 1.75 : 1.23) : 0.64;
        const x = s * 4.42;
        for (let k = 0; k < 3; k++) {
          const b = x - s * k * 0.136;
          cables.push(
            cable(
              [
                [b, 5.6, a],
                [b - s * 0.22, 5.6 - sag - k * 0.17, a - 3],
                [b, 5.6, a - 6],
              ],
              0.035 + k * 0.015,
            ),
          );
        }
        tracks.push(
          new T.PlaneGeometry(0.058, j === 1 ? 4.5 : 1.35)
            .rotateX(-Math.PI / 2)
            .translate(s * 2.05, 0.016, a - 2.43),
        );
        for (let k = 0; k < 5; k++) {
          const lip = 4.14 + k * 0.21;
          ice.push([
            s * lip - 0.065,
            4.96 + (5.22 - lip) * 1.29 + 0.17,
            a + 0.37,
            0.21,
            1.34,
            (j + 3 + s) * 7 + k,
          ]);
        }
      }
    }
  }
  const signsMesh = bundle(root, signs, new T.MeshBasicMaterial({ map: marker() }));
  signsMesh.userData.ownMap = true;
  bundle(root, cables, new T.MeshStandardMaterial({ color: 0x0a121b, roughness: 0.64 }));
  bundle(root, tracks, new T.MeshBasicMaterial({ color: 0x8cc3dc }));
  rime(root, ice);
  const cold = new T.PointLight(0x8dcffe, 62, 17, 2);
  cold.position.set(-2, 5.74, -2);
  scene.add(cold);
}

// Anchor the deposits to the actual deck edges and undersides of the instruments.
const deposits = {
  1: [
    [-5, 0, -3],
    [3, 0, -5],
    [7, 0, -6],
  ],
  relay: [
    [-4, 0, -7],
    [8, 0, -7],
    [-1, 0, -13],
  ],
  8: [
    [-5, 0, -8],
    [1, 0, -17],
    [7, 0, -11],
  ],
  10: [
    [-3, 0, -8],
    [3, 0, -16],
    [-2, 0, -20],
  ],
  11: [
    [-4, 0, -8],
    [1, 0, -16],
    [6, 0, -4],
  ],
  13: [
    [3, 0, -5],
    [-3, 0, -10],
  ],
  14: [
    [3, 0, -12],
    [-2, 0, -8],
    [2, 0, -20],
  ],
  16: [
    [-1, 0, -6],
    [3, 0, -8],
    [2, 0, -17],
  ],
  19: [
    [-9, 0, -2],
    [-4, 0, -9],
    [5, 0, -6],
  ],
  20: [
    [-5, 0, -10],
    [-10, 0, -4],
  ],
  21: [
    [-4, 0, -15],
    [4, 0, -23],
    [-4, 0, -32],
  ],
  22: [
    [-5, 0, -6],
    [1, 0, -11],
    [6, 0, -7],
  ],
  23: [
    [5.6, 0, -9],
    [10, 0, -13],
    [7, 0, -26],
  ],
  26: [
    [-5, 0, -12],
    [2, 0, -27],
    [6, 0, -10],
  ],
  33: [
    [-6, 0, -14],
    [-2, 0, -29],
    [-9, 0, -3],
  ],
  34: [
    [-5, 0, -9],
    [5, 0, -10],
  ],
};
export function accretions(scene, id) {
  const rand = random(),
    banks = [];
  for (const [x, y, z] of deposits[id]) {
    for (let j = 0; j < 6; j++) {
      const drift = new T.PlaneGeometry(1, 1, 16, 10).rotateX(-Math.PI / 2);
      const p = drift.attributes.position;
      const span = 1.41 + rand() * 1.52,
        thick = (j === 0 ? 0.45 : 0.065) + rand() * 0.13;
      const offset = j === 0 ? 0 : rand() * 3 - 1.5;
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i),
          b = p.getZ(i);
        const bulge = 1 - 4 * (a * a + b * b) + 0.22 * Math.sin(a * 17 + b * 13) + rand() * 0.28 - 0.25;
        p.setXYZ(
          i,
          x + a * span + offset + 0.49 * Math.sin(3 * b),
          y + thick * bulge * (0.75 + 0.28 * rand()) - 0.023,
          z + b * span * (j === 0 ? 1.1 : 0.54) + offset * 1.3,
        );
      }
      drift.computeVertexNormals();
      banks.push(drift);
    }
  }
  bundle(scene, banks, new T.MeshStandardMaterial({ color: 0x819bb0, roughness: 0.94, flatShading: true }));
}
export function scorch(scene, id, sources) {
  const rand = random(351),
    rods = [],
    plates = [];
  // Sharp broken flanges, twisted reinforcing wire and delaminated scraps.
  for (const [x, y, z, h] of sources) {
    const floor = y >= 1 ? y : 0;
    if (y < 0 || id === 15 || id === 9 || y === 6) continue;
    const radius = Math.min(h, 6);
    for (let i = 0; i < 24; i++) {
      const a = rand() * Math.PI * 2,
        reach = radius * (0.19 + 0.54 * rand());
      const dx = x + reach * Math.sin(a),
        dz = z + reach * Math.cos(a);
      const span = radius * (0.08 + 0.26 * rand());
      const panel = new T.PlaneGeometry(span, span * 0.41, 7, 2);
      const p = panel.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const u = p.getX(k) / span,
          v = p.getY(k) / span;
        p.setXYZ(
          k,
          span * (u + 0.12 * rand()),
          span * (v + 0.08 * rand()),
          span * (u * u * 0.68 + v * u * 0.67),
        );
      }
      panel.computeVertexNormals();
      panel
        .rotateX(-1.27 + rand() * 0.86)
        .rotateY(a)
        .translate(dx, floor + 0.065, dz);
      plates.push(panel);
      if (i < 6)
        rods.push(
          cable(
            [
              [dx, floor, dz],
              [dx + 0.17, floor + 0.23, dz + 0.16],
              [dx + 0.26 + 0.41 * Math.sin(a), floor + span * 0.88, dz + 0.17],
              [dx + 0.36 + Math.sin(a), floor + span * 1.43, dz + 0.37],
            ],
            0.014 + rand() * 0.03,
          ),
        );
    }
  }
  const charred = new T.MeshStandardMaterial({
    color: 0x2b2426,
    roughness: 0.67,
    metalness: 0.46,
    side: T.DoubleSide,
  });
  bundle(scene, plates, charred);
  bundle(scene, rods, charred);
}
