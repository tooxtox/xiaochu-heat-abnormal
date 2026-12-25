// Segment, subject centre in original camera space, close study distance, sky, key azimuth, haze.
export const plans = {
  1: [[1.9, 1.6, -4], 4, 'watch', -25, 0.018],
  2: [[0, 2.4, -18], 7, 'watch', 13, 0.034],
  relay: [[6.6, 2, -7], 4, 'relay', -18, 0.021],
  3: [[1, 4.35, -17], 8, 'forge', -19, 0.025],
  4: [[1, 4.8, -16], 9, 'forge', 16, 0.022],
  5: [[-1, 4.6, -13], 9, 'dusk', -14, 0.021],
  6: [[2, 1, -32], 6, 'ash', 23, 0.016],
  7: [[1, 1.3, -16], 7, 'ash', -27, 0.023],
  8: [[0, 4, -17], 8, 'watch', 17, 0.019],
  9: [[4, 2.6, -22], 10, 'dusk', -26, 0.017],
  10: [[-3, 3.6, -21], 7, 'night', -9, 0.009],
  11: [[0.6, 5.4, -16], 9, 'night', 19, 0.021],
  12: [[3, 2, -18], 7, 'sand', -18, 0.018],
  13: [[0, 4.8, -14.5], 8, 'relay', 12, 0.026],
  14: [[3, 3, -23], 7, 'night', -14, 0.009],
  15: [[1, 1.25, -8], 4, 'garden', -21, 0.021],
  16: [[2, 1.7, -7], 5, 'salt', 12, 0.027],
  17: [[0, 4, -17], 10, 'sand', -18, 0.023],
  18: [[0, 3, -14], 7, 'dusk', 14, 0.025],
  19: [[1, 1, -16], 6, 'salt', -24, 0.017],
  20: [[4.5, 6, -37], 13, 'night', -18, 0.014],
  21: [[-3.25, 2.05, 1.7], 3.7, 'server', -11, 0.024],
  22: [[-1, 2.2, -10], 5, 'relay', 16, 0.024],
  23: [[2, 1, -16], 9, 'salt', -27, 0.018],
  24: [[5, 8, -43], 13, 'ember', -19, 0.012],
  25: [[0, 4, -23], 10, 'ash', 15, 0.017],
  26: [[1, 7, -30], 11, 'night', -23, 0.011],
  27: [[4, 3, -23], 8, 'ember', 23, 0.016],
  28: [[0, 6, -15], 10, 'core', -18, 0.016],
  29: [[-4, 5, -34], 13, 'ember', 8, 0.013],
  30: [[0, 5, -18], 10, 'ash', -23, 0.019],
  31: [[-6, 4, -52], 12, 'ember', -12, 0.011],
  32: [[0, 6, -38], 15, 'core', 22, 0.012],
  33: [[-2, 3, -29], 8, 'night', -8, 0.015],
  34: [[0, 1.5, -11.5], 8, 'watch', 19, 0.028],
};
// Zenith, suspended dust, key light and reflected light, in sRGB.
const colors = {
  watch: ['08182b', '7997ad', 'ccedff', '74bce7'],
  relay: ['10182c', '59748d', 'b0cee4', '6997c9'],
  night: ['040919', '394f6b', '88b4de', '7398de'],
  salt: ['203246', '9eb4c4', 'dcecf9', '75a5c7'],
  server: ['050d1a', '3c616f', '9dcde0', '49b9ce'],
  forge: ['190e19', '963e25', 'ffb472', 'ff380b'],
  dusk: ['241525', 'a34728', 'ffba79', 'ff500e'],
  ash: ['130f1a', 'a73c1c', 'ffad60', 'ff390a'],
  sand: ['2e1c24', 'aa5432', 'ffc987', 'ff5a19'],
  garden: ['493640', 'ed9853', 'ffdfa5', 'ff8136'],
  ember: ['190b16', 'af2816', 'ff9147', 'ff2606'],
  core: ['100916', '7c1b13', 'ff7237', 'ff2508'],
};
export const roomId = (which) =>
  ({ 'relay-gallery': 'relay', corridor: 2, star: 10, impact: 32 })[which] ?? Number(which.split('-')[1]);
export function design(id) {
  const [focus, distance, palette, x, fog] = plans[id];
  const [top, haze, key, accent] = colors[palette].map((h) => '#' + h);
  const hot = ['forge', 'dusk', 'ash', 'sand', 'garden', 'ember', 'core'].includes(palette);
  const from = [x, hot ? 12 : 19, hot ? -19 : -7];
  const energy = id === 15 ? 4.5 : palette === 'night' ? 1.7 : hot ? 3.4 : 2.25;
  const density = fog * (hot ? 0.86 : 1.08);
  return {
    id,
    hot,
    palette,
    focus,
    distance,
    top,
    haze: id === 2 ? '#789eb4' : haze,
    key,
    accent,
    from,
    density,
    energy,
  };
}

export function layout(id, put, mobile) {
  const sides = [-1, 1],
    pi = Math.PI;
  function floor(
    width = 3,
    count = 10,
    z = 9,
    x = 0,
    y = 0,
    type = [15, 16, 17, 25, 30].includes(id) ? 'plaza' : 'deck',
  ) {
    for (let j = 0; j < count; j++)
      for (let i = 0; i < width; i++) put(type, x + (i - (width - 1) / 2) * 8, y, z - j * 6);
  }
  function walk(x, z, count, y = 0, rails = true) {
    floor(1, count, z, x, y);
    for (let i = 0; i < count; i += 2) put('pier', x, y - 0.37, z - i * 6);
    if (rails)
      for (let i = 0; i < count; i++)
        for (const s of sides) put('rail', x + s * 3.87, y, z - i * 6, 1, pi / 2);
  }
  function skyline(z = -66, y = -6, gap = 0) {
    for (let i = -6; i <= 6; i++) {
      if (Math.abs(i) < gap) continue;
      put('skyline', i * 12, y, z - (i % 3) * 4, [1, 0.44 + 0.09 * (((i + 7) * 11) % 8), 1], 0.07);
      put('skyline', i * 15 + 5, y, z - 28, [1.19, 0.8 + 0.15 * (((i + 9) * 7) % 9), 1.3], -0.12);
    }
  }
  function road(z = 12, n = 12) {
    floor(1, n, z, 0, 0, 'road');
    for (const s of sides) floor(1, n, z, s * 8, -0.055);
  }
  function city(start = -9, n = 5, gap = 13, y = 0) {
    const burnt = design(id).hot;
    for (const s of sides)
      for (let i = 0; i < n; i++) {
        const z = start - 13 * i - (s > 0 ? 3 : 0);
        put(
          (i + s + id) % 3 ? 'shear' : 'tenement',
          s * (gap + (i % 2) * 2),
          y,
          z,
          [1, 0.76 + 0.26 * ((i + id + s + 3) % 4), 1],
          (-s * pi) / 2 + (burnt ? 0.09 * Math.sin(i * 9 + s) : 0),
          burnt ? -0.047 * (1 + ((i + 2 + s) % 4)) : 0,
          burnt ? 0.065 * Math.sin(i * 4 - s) : 0,
        );
        if (i % 2 === 0) put('slab', s * (gap - 5), y, z, 1.45, s * 0.67);
        put('plaza', s * (gap + 0.5), y - 0.03, z, [1.9, 3, 2.17]);
      }
  }
  function hall(n = 7, width = 1.2, start = 6) {
    floor(3, n + 2, start + 6);
    for (let j = 0; j < n; j++) {
      const z = start - j * 6;
      put('gantry', 0, 0, z, width);
      put('canopy', 0, width * 8.04, z - 3, [width, 1, 1]);
      for (const s of sides) {
        put(
          (j + (s > 0 ? 1 : 0)) % 4 ? 'vent' : 'window',
          s * 6.97 * width,
          0,
          z - 3,
          [1.5, 1.78 * width, 1],
          (-s * pi) / 2,
        );
        put('truss', s * 3.83 * width, 7.4 * width, z - 3, [0.5, 0.26, 0.72], pi / 2);
      }
    }
  }
  function ring(type, x, z, r, count, size = 1, arc = pi * 2, y = 0) {
    for (let i = 0; i < count; i++) {
      const a = arc * ((i + 0.5) / count - 0.5);
      put(type, x + Math.sin(a) * r, y, z - Math.cos(a) * r, size, -a);
    }
  }
  function wreck(x, z, k = 1) {
    put('wreck', x, 0.01, z, k, 0.49);
    put('slab', x - 1.4 * k, 0, z + 1.4 * k, 0.75 * k, -0.44);
  }
  if ([6, 7, 12, 24, 27, 29].includes(id)) {
    for (const s of sides)
      for (let i = 0; i < 6; i++)
        put(
          'catenary',
          s * (id === 24 ? 5.65 : id === 27 ? 9.62 : 4.5),
          id === 24 ? 5 : id === 27 ? 1.96 : 0,
          -7 - i * 12,
          1,
          s === 1 ? pi : 0,
        );
  }
  if ([6, 7, 12, 24, 27, 29, 25, 30, 26, 14, 10].includes(id)) {
    for (let i = -3; i <= 3; i++)
      for (let k = 0; k < 5; k++) put('plaza', i * 23, -12, -k * 24, [2.88, 2, 4]);
  }
  if ([5, 8, 10, 14, 17, 25, 26, 30].includes(id)) {
    for (const s of sides)
      for (let i = 0; i < 4; i++) {
        if (id !== 10 && id !== 14) put('lantern', s * (id === 26 ? 3.4 : 9), 0, -5 - i * 8);
        put('rail', s * 10, 0, -4 - i * 6, 1, pi / 2);
      }
  }
  switch (id) {
    case 1:
      floor();
      skyline(-51, -11);
      put('dais', 0, 0.12, 0);
      put('dome', 0, 0, 0, 1.17);
      ring('window', 0, 0, 12, 11, [1.04, 2.16, 1], 3.78);
      ring('rail', 0, 0, 9.6, 6, 1, 3.76);
      ring('console', 0, 0, 6.91, 5, 0.96, 2.52);
      put('scope', 1.9, 0.12, -4, 1.06, -0.51);
      put('dish', 7, 0, -7, 0.91, -0.68);
      put('pump', -5, 0, -3);
      put('stair', -7, 0, -3);
      for (const s of sides) put('gantry', 0, 0, s * 6, 1.54);
      break;
    case 2:
      // Four six-metre bays. The last complete bay stays beyond opaque fog.
      hall(20, 0.87, 24);
      for (const s of sides) {
        for (let i = 0; i < 20; i++) {
          const z = 21 - 6 * i;
          if (i % 4 === 1) put('pump', s * 4.53, 0, z, 0.85, (-s * pi) / 2);
          if (i % 4 === 3) put('breaker', s * 4.65, 0, z, 1.14, (-s * pi) / 2);
        }
      }
      break;
    case 'relay':
      hall(7, 1.84);
      put('scope', 6.6, 0, -7, 1.18, -0.36);
      for (let i = 0; i < 7; i++) {
        put('breaker', -3.3 + i * 2, 0, -14, 1.14);
        put(i % 3 ? 'rack' : 'breaker', 10, 0, -3.2 * i, 1.5, -1.44);
      }
      put('arm', -4, 0, -7, 1.36);
      put('stair', -7, 0, -12);
      put('truss', 3, 6, -14, 1.22);
      for (let j = -3; j <= 3; j++) {
        put('vent', j * 4, 0, -16, [1, 2.73, 1]);
        put('window', j * 4, 13.65, -16, [1, 0.65, 1]);
      }
      break;
    case 3:
      floor();
      for (let i = 0; i < 10; i++) {
        const z = 9 - i * 6;
        for (const s of sides) put('rail', s * 5, 0, z, 1, pi / 2);
        if (i > 1) {
          put('gantry', 0, 0, z, 1.42);
          for (const s of sides) put('exchanger', s * 7.8, 0, z - 3, 1.04, -s * 0.65);
        }
      }
      put('turbine', 1, 4.356, -17, 2.2, -0.22);
      put('exchanger', -3, 0, -24, 1.7);
      break;
    case 4:
      floor(5);
      put('iris', 1, 0, -16, 1.27, -0.18);
      put('lock', 1, 0, -19, 1.6, -0.18);
      for (const s of sides) {
        put('arm', 1 + s * 7, 0, -12, 1.18, -s * 0.73);
        for (let j = 0; j < 4; j++) put('vent', 1 + s * (7 + j * 4), 0, -18, [1, 2, 1]);
      }
      put('gantry', 0, 0, -9, 1.8);
      break;
    case 5:
      floor();
      skyline(-58, -7);
      put('gantry', 0, 0, -19, 1.65);
      put('scope', 4, 0, -8, 1, -0.35);
      put('crescent', -1, 0, -13, 1.15, -0.1);
      for (const s of sides)
        for (let i = 0; i < 3; i++) put('dish', s * (7 + i), 0, -10 - 9 * i, 0.89 + i * 0.25, -s * 0.85);
      put('console', -4.5, 0, -5, 0.92, 0.5);
      break;
    case 6:
      road(12, 16);
      city(-7, 7, 10);
      skyline(-98);
      wreck(2, -32, 1.27);
      wreck(-3.9, -51);
      put('banner', 4, 0, -33);
      put('truss', -1, 9, -40, 1.6, 0, 0, -0.32);
      break;
    case 7:
      for (let i = 0; i < 6; i++) put('pier', 0, -0.38, 8 - i * 12, 1.33);
      road();
      city(-24, 4, 17, -8);
      skyline(-81);
      for (const s of sides) {
        for (let j = 0; j < 5; j++) {
          put('truss', s * 6.9, 0, -10 - j * 12, 1, pi / 2);
          put('banner', s * 6.9, 0, -9 - j * 12, 1.4, s * 0.6);
        }
      }
      wreck(1, -16);
      put('arm', -4, 0, -25, 1.5);
      put('gantry', 0, 0, -33, 1.53);
      break;
    case 8:
      floor(5);
      skyline(-77, -16);
      put('gantry', 0, 0, -30, 2);
      put('arm', -6, 0, -13, 0.71);
      for (let i = -2; i <= 2; i++)
        put('dish', i * 8, 0, -17 - i * i * 3.6, 1.3 - Math.abs(i) * 0.19, -i * 0.45);
      put('console', 5, 0, -7, 1.2, -0.51);
      put('breaker', -6, 0, -8, 1.12);
      break;
    case 9:
    case 23:
      skyline(-74, -9);
      walk(id === 9 ? -6 : 8, 10, 12);
      if (id === 9) {
        put('ferry', 4, 1, -22, 1.62, -0.56, 0.12, -0.48);
        put('arm', -6, 0, -14, 1.57);
        put('truss', 0, 12, -29, 2);
        for (const s of sides) put('gantry', 0, -3, -28 + s * 8, 2.03);
      } else {
        put('ferry', 1, 0.15, -16, 0.94, 0.7);
        put('ferry', -11, 0, -35, 1.52, -0.62);
        put('dish', 9, 0, -24, 0.86);
        put('banner', 5, 0, -9);
      }
      break;
    case 10:
    case 14:
      walk(0, 12, 13);
      for (const s of sides) walk(s * 8, 12, id === 10 ? 6 : 4);
      put('dish', id === 10 ? -3 : 3, 0, id === 10 ? -21 : -23, 0.97, id === 10 ? 0.72 : -0.84);
      put('scope', -1.9, 0, -8, 1.12, 0.23);
      if (id === 14) {
        skyline(-87, -22, 2);
        put('crescent', -8, -2, -46, 2.32);
      } else {
        put('arm', 7, 0, -12);
        skyline(-71, -16, 2);
        city(-20, 4, 25, -10);
      }
      break;
    case 11:
      floor(3);
      put('clock', 0.6, 0, -16, 1.24, 0, 0, 0.09);
      for (const s of sides)
        for (let i = 0; i < 5; i++) put('window', s * 8, 0, -5 - i * 5, [1.25, 2.4, 1], (-s * pi) / 2);
      put('truss', -4, 2, -8, 0.84, 0, 0, -0.43);
      put('slab', -4, 0, -8, 1.21);
      put('gantry', 0, 0, -19, 1.52);
      break;
    case 12:
      floor(5);
      city(-14, 4, 16, -8);
      skyline(-73, -8);
      for (let i = 0; i < 5; i++) put('slab', -4 + i * 3, 0, -12 - i * 2, 1 + i * 0.31, i * 0.64);
      put('rupture', 3, 1.66, -18, 1.37, -0.39, 0.28, -0.4);
      put('shear', -4, -14, -35, 1.51, 0.45, 0, 0.14);
      break;
    case 13:
      walk(0, 9, 5);
      ring('rack', 0, -14.5, 10, 18, 1.6, 4.65);
      ring('breaker', 0, -14.5, 10, 18, 1.6, 4.65, 4.97);
      put('dais', 0, -0.08, -14.5, 1.91);
      put('exchanger', 0, -3, -14.5, 1.79);
      put('scope', 2.5, 0, -4);
      ring('truss', 0, -14.5, 10, 6, 0.91, 2 * pi, -1.33);
      break;
    case 15:
      for (const s of sides) {
        put('lantern', s * 7, 0, -8);
        put('lantern', s * 4, 0, -15);
        put('bench', s * 8, 0, -3, 1, -s * 1.4);
      }
      floor(5);
      put('dome', 0, 0, -6, 1.4);
      skyline(-50, -16);
      ring('window', 0, -6, 14.7, 13, [1.03, 1.4, 1], 3.64);
      ring('fern', 0, -6, 12.6, 15, 1.23, 4);
      put('bench', 1, 0, -8, 1.43, -0.07);
      put('tea', 2.2, 0.89, -7.84, 1.14);
      put('bench', -6, 0, -11, 1.27, 0.79);
      put('fern', -2.3, 0, -8, 1.31);
      put('fern', 5.6, 0, -6, 1.46);
      put('fern', -7, 0, -4.2, 1.84);
      put('stair', 8, 0, -8, 1.56);
      break;
    case 16:
      walk(1, 8, 10);
      for (let j = 0; j < 9; j++) {
        put('salt', 4.14, 0, -4 - j * 4, 0.8 + j * 0.13);
        put('salt', -3, 0, -9 - j * 4, 1.63 - j * 0.11);
      }
      put('salt', 1.95, 0, -7, 0.7);
      put('slab', 0.26, 0, -6);
      break;
    case 17:
      hall(7, 1.72);
      put('scale', 0, 0, -17, 1.24);
      ring('window', 0, -17, 11, 9, [1.15, 2.7, 1], 3.7);
      for (const s of sides) put('stair', s * 5, 0, -9, 1.16);
      break;
    case 18:
      hall(6, 1.03);
      put('lock', 0, 0, -14, 1.68);
      for (const s of sides) {
        put('pump', s * 3.7, 0, -9, 1.27);
        put('vent', s * 5.6, 0, -14, [0.83, 1.73, 1]);
      }
      break;
    case 19:
      walk(-6, 12, 12);
      walk(7, 12, 12);
      for (let i = 0; i < 5; i++) {
        put('pump', -4, 0, -9 - i * 9, 1.33);
        put('truss', 0.6, -2.44, -16 - i * 12, 1.23);
      }
      for (let i = 0; i < 5; i++) put('catenary', -8, 0, 5 - i * 12);
      put('iris', 1, -4.1, -16, 1.13);
      skyline(-79, -14);
      break;
    case 20:
      walk(-7, 9, 9);
      skyline(-86, -8);
      ring('vent', 4, -34, 17, 22, [0.99, 1.53, 1], 4.97, -2.7);
      put('crescent', 4, -3, -38, 2.45);
      put('console', -6, 0, -10, 1.21, 0.61);
      break;
    case 21:
      floor(3, 9, 10);
      for (let i = 0; i < 8; i++) put('canopy', 0, 10.76, 7 - i * 6, [1.66, 1, 1]);
      for (const s of sides) {
        for (let j = 0; j < 18; j++) {
          const x = s * (j < 8 ? 9.8 : j < 10 ? 5.54 : 4.59),
            z = 6 - j * 2.8;
          put(j % 6 === 0 ? 'breaker' : 'rack', x, 0, z, 1.48, (-s * pi) / 2);
          if (j >= 6) put('rack', x, 4.61, z, 1.48, (-s * pi) / 2);
        }
        for (let j = 0; j < 5; j++) put('truss', s * 4.35, 10, 3 - j * 12, 1, pi / 2);
      }
      put('scope', -3.25, 0, 1.7, 1.18, 0.08);
      put('iris', 0, -0.36, -36, 1.09);
      mobile('shuttle', [0, 0, 0], 0.57, (o, t) => {
        const p = TClamp((t - 134.65) / 33.33);
        o.position.set(-3.15 + 5.25 * p + Math.sin(p * 18) * 1.4, 2.2 + Math.sin(p * 10) * 0.9, 2.7 - p * 45);
        o.rotation.set(p * 15, -p * 7.4, p * 2.4);
      });
      put('lock', 0, -3, -59, 2.66);
      mobile('deck', [0, 0, -52.5], 0.81, (o, t) => {
        const u = TClamp((t - 160.13) / 3.94);
        o.position.y = -2.91 + 8.73 * u * u * (3 - 2 * u);
      });
      for (const s of sides) put('exchanger', s * 5.4, -4, -53, 1.44);
      break;
    case 22:
      put('track', 0, 0, -10, 1.32);
      floor(5);
      ring('window', 0, -10, 16, 22, [1.08, 2.7, 1], 5.92);
      ring('rail', 0, -10, 11, 10, 1, 5.46);
      put('arm', -1, 0, -10, 1.56, -0.22);
      put('console', -3, 0, -6, 1.18, 0.41);
      ring('breaker', 0, -10, 13, 11, 1.64, 2.5);
      put('gantry', 0, 0, -18, 1.87);
      break;
    case 24:
      for (let j = 0; j < 4; j++) put('wing', 2, 11.5, -13 - j * 18, 1);
      skyline(-95, -13, 1);
      city(-24, 4, 23, -10);
      walk(2, 12, 14, 5);
      for (let i = 0; i < 6; i++)
        for (const s of sides) put('truss', 2 + s * 4, 4.97, -6 - i * 12, 1, pi / 2);
      for (let i = 0; i < 4; i++) put('gantry', 2, -6, -20 - i * 18, 2.31);
      put('banner', 5, 5, -43, 1.34);
      break;
    case 25:
      for (const s of sides)
        for (let i = 0; i < 8; i++) put('window', s * 13, 0, -6 - i * 4, [1, 2.4, 1], (-s * pi) / 2);
      floor(5);
      put('scale', 0, 0, -23, 1.51);
      ring('scope', 0, -23, 12, 9, 1.23, 3.12);
      for (const s of sides)
        for (let j = 0; j < 4; j++) {
          put('console', s * 7, 0, -5 - j * 4, 1.15, -s * 0.86);
          put('banner', s * 9, 0, -8 - j * 5, 1.45, s < 0 ? Math.PI : 0);
        }
      skyline(-66, -3, 1);
      break;
    case 26:
      walk(-4, 8, 12);
      walk(4, 8, 12);
      skyline(-67, -18, 2);
      city(-20, 4, 24, -14);
      put('iris', 1, 0, -30, 1.85);
      put('dish', -5, 0, -14, 1.04, 0.69);
      for (const s of sides) put('exchanger', s * 12, -6, -29, 2.08);
      break;
    case 27:
      for (const s of sides) {
        walk(s * 6, 12, s === 1 ? 6 : 5, 1.96);
        walk(s * 6, -39, 6, 1.96);
        // The road used to start broken. Its two leading spans are now hit on camera.
        put('deck', s * 6, 1.96, s === 1 ? -24 : -18);
        for (let i = 0; i < 3; i++) put('truss', s * 9.9, 1.97, 9 - 12 * i, 1, pi / 2);
        put('slab', s * 6, 1.96, s === 1 ? -20 : -14, 1.72);
      }
      mobile(
        'truss',
        [5, 0.48, -23],
        1.18,
        (o, t) => (o.rotation.z = -0.22 - 0.38 * TClamp((t - 210) / 2.5)),
      );
      skyline(-72, -14);
      city(-26, 4, 24, -15);
      break;
    case 28:
      for (let i = 0; i < 4; i++) put('gantry', 0, 0, -11 - i * 7, 2.33);
      floor(5);
      put('core', 0, 0, -15, 1.55);
      put('turbine', 0, 7.39, -16, 2.98);
      for (const s of sides) {
        put('arm', s * 8, 0, -10, 1.75, -s * 0.66);
        put('exchanger', s * 11, 0, -17, 1.82);
        put('pump', s * 5, 0, -7, 1.11);
      }
      put('gantry', 0, 0, -23, 2.11);
      break;
    case 29:
      road();
      skyline(-90, -6, 2);
      city(-12, 5, 16);
      put('shear', -5, -3, -34, 1.1, -0.46, 0, 0.31);
      mobile('slab', [2, 0, -19], 2.32, (o, t) => {
        o.position.y = 0.6 + 3 * TClamp((t - 215.24) / 4);
        o.rotation.z = -0.12 - 0.17 * (t - 215.24);
      });
      wreck(-2, -11);
      put('rupture', 5, 1.63, -25, 1.55, 0, 0, 0.39);
      break;
    case 30:
      put('track', 0, 0, -18, 1.69);
      put('dais', 0, 0.12, -18, 1.36);
      floor(5);
      skyline(-71);
      put('crescent', 0, 0, -18, 1.48);
      for (const s of sides) {
        put('dish', s * 8, 0, -16, 1.13, -s * 0.67);
        put('slab', s * 7, 0, -9, 1.41);
      }
      put('rupture', 1, 1.52, -23, 1.39, 0.2, 0, 0.38);
      break;
    case 31:
      walk(0, 19, 20);
      put('pier', -6, -0.1, -52);
      for (let i = 0; i < 8; i++)
        for (const s of sides) {
          if (s < 0 && (i === 4 || i === 5)) continue; // service cut for the tracking dish
          if ((s < 0 && [0, 2, 6].includes(i)) || (s > 0 && [1, 3].includes(i))) {
            put('vent', s * 7, 0, -17 - i * 7, [2, 2.2, 1], (-s * pi) / 2);
          } else {
            mobile('vent', [s * 7, 0, -17 - i * 7], [2, 2.2, 1], (o, t) => {
              o.position.y = -3.1 * TClamp((t - 225.88 - i * 0.47) / 0.38);
              o.rotation.y = (-s * pi) / 2;
            });
          }
          put('truss', s * 7, -2.46, -17 - i * 7, 0.58, pi / 2);
        }
      skyline(-96, -11, 2);
      city(-38, 4, 24, -11);
      put('dish', -6, -0.1, -52, 1.14, 0.85);
      break;
    case 32:
      // The full width of the avenue is tessellated into moving plates in unmoor().
      city(-16, 6, 23);
      skyline(-111, -6, 2);
      put('rupture', 0, 1.26, -42, 2.1, 0, -0.66, 0.27);
      wreck(-4, -26, 1.8);
      wreck(4, -43);
      for (const s of sides) put('shear', s * 18, -3, -50, 1.24, s * 0.43, 0, s * 0.12);
      break;
    case 33:
      walk(-3, 9, 12);
      walk(-11, 9, 6);
      skyline(-97, -16);
      put('dish', -2, 0, -29, 1.2, -0.36);
      put('ferry', 6, 0.1, -20, 1.25, -0.44);
      put('scope', -4, 0, -18, 1.29, -0.52);
      put('banner', -6, 0, -14);
      break;
    case 34:
      hall(6, 1.41);
      ring('breaker', 0, -11.5, 7, 13, 1.11, 3.94);
      put('turbine', 0, 1.48, -11.5, 2.17, 0, -pi / 2);
      for (let i = 0; i < 10; i++) {
        const a = (2 * pi * i) / 10;
        mobile('shutter', [3.49 * Math.cos(a), 2.91 + i * 0.017, -11.5 - 3.49 * Math.sin(a)], 1, (o, t) => {
          const u = TClamp((t - 238.37) / 2.94);
          o.rotation.set(-pi / 2, 0, a + 0.97 * (1 - u * u * (3 - 2 * u)));
        });
      }
      for (const s of sides) put('rail', s * 6, 0, -8, 1, pi / 2);
      break;
    default:
      throw Error('Unmapped venue ' + id);
  }
}
function TClamp(x) {
  return Math.min(1, Math.max(0, x));
}
