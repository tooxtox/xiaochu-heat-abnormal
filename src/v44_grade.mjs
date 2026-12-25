// V44 Cinematic Film Grading & BPM Filter Engine.
// Pure-time deterministic finishing pass: scene-matched 64^3 3D LUTs (filmic S-curve,
// split-toning, selective crimson/mint preservation), BPM momentary filter looks
// (bleach bypass, crimson heat, cyan alert, duotone negative), soft HDR-feel highlight
// halation bloom, refined oval vignette, and 30Hz integer-hashed film grain.
// Never uses putImageData on the main canvas (preserves Chrome raster determinism).

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const smooth = (from, to, value) => {
  const x = clamp((value - from) / (to - from));
  return x * x * (3 - 2 * x);
};

function hashInt(a, b) {
  let h = (Math.floor(a) | 0) ^ Math.imul(Math.floor(b) | 0, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function buildLut(spec) {
  const {
    sat = 0.96,
    contrast = 0.16,
    lift = 0.01,
    gamma = 1.02,
    gain = 1.0,
    shadow = [0, 0, 0],
    highlight = [0, 0, 0],
    redBoost = 0,
    cyanBoost = 0,
    invert = false,
  } = spec;

  const curve = new Float32Array(256);
  const shMask = new Float32Array(256);
  const hiMask = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    let v = i / 255;
    if (invert) v = 1 - v;
    // Lift + gamma exposure curve
    let t = clamp(lift + (1 - lift) * Math.pow(v, 1 / gamma));
    // Filmic S-curve contrast without harsh clipping
    const s = t * t * (3 - 2 * t);
    t = clamp((t + (s - t) * contrast) * gain);
    curve[i] = t * 255;
    shMask[i] = smooth(0.015, 0.22, t) * (1 - smooth(0.32, 0.72, t));
    hiMask[i] = smooth(0.42, 0.92, t);
  }

  // 6-bit-per-channel 3D LUT (1 MiB). Sub-step 2-bit luma is restored at apply time
  // so smooth gradients and sky domes retain full 8-bit smoothness without banding.
  const table = new Uint32Array(64 ** 3);
  const ch = v => Math.max(0, Math.min(252, Math.round(v)));

  for (let r = 0; r < 256; r += 4) {
    for (let g = 0; g < 256; g += 4) {
      for (let b = 0; b < 256; b += 4) {
        const sr = invert ? 252 - r : r;
        const sg = invert ? 252 - g : g;
        const sb = invert ? 252 - b : b;
        const luma = (77 * sr + 150 * sg + 29 * sb + 128) >> 8;
        const level = curve[luma];

        // Selective hue masks keep crimson/amber accents and Xiaochu's mint crisp.
        const redBias = smooth(18, 118, sr - Math.max(sg, sb)) * smooth(0.08, 0.35, luma / 255);
        const cyanBias = smooth(14, 96, Math.min(sg, sb) - sr) * smooth(0.08, 0.40, luma / 255);
        const localSat = sat + redBias * redBoost + cyanBias * cyanBoost;

        const sh = shMask[luma];
        const hi = hiMask[luma];

        let or = level + (sr - luma) * localSat + shadow[0] * sh + highlight[0] * hi;
        let og = level + (sg - luma) * localSat + shadow[1] * sh + highlight[1] * hi;
        let ob = level + (sb - luma) * localSat + shadow[2] * sh + highlight[2] * hi;

        if (redBias > 0 && redBoost > 0) {
          or += redBias * redBoost * 18;
          og += redBias * redBoost * 3;
          ob -= redBias * redBoost * 6;
        }

        if (invert) {
          // Stylish controlled indigo/crimson-ivory duotone negative (avoids garish neon).
          const invL = level / 255;
          or = or * 0.58 + (16 + invL * 224) * 0.42;
          og = og * 0.52 + (18 + invL * 212) * 0.48;
          ob = ob * 0.62 + (30 + invL * 214) * 0.38;
        }

        table[(r << 10) | (g << 4) | (b >> 2)] = ch(or) | (ch(og) << 8) | (ch(ob) << 16);
      }
    }
  }
  return table;
}

// Scene-matched cinematic looks: cohesive, vibrant where intended, never muddy grey.
const PRESETS = {
  // V47 熱異常 (Official Artwork × 25-ji Nightcord de. 2DMV) disciplined film-grade palettes
  'v47-nocturne': {
    sat: 0.72, contrast: 0.16, lift: 0.012, gamma: 1.03, gain: 0.99,
    shadow: [-3, -1, 5], highlight: [2, 2, 4], redBoost: 0.28, cyanBoost: 0.06,
    bloom: 0.052, bloomTint: '#D8DFE8', vignette: 0.20, grain: 0.022,
  },
  'v47-bleached': {
    sat: 0.58, contrast: 0.16, lift: 0.008, gamma: 1.00, gain: 0.97,
    shadow: [2, 1, 0], highlight: [7, 4, -2], redBoost: 0.34, cyanBoost: 0.02,
    bloom: 0.045, bloomTint: '#F2EBE0', vignette: 0.14, grain: 0.018,
  },
  'v47-fever': {
    sat: 0.86, contrast: 0.20, lift: 0.008, gamma: 1.025, gain: 0.99,
    shadow: [2, -4, -4], highlight: [14, 4, -7], redBoost: 0.36, cyanBoost: 0.02,
    bloom: 0.088, bloomTint: '#E85A2B', vignette: 0.24, grain: 0.026,
  },
  'v47-eclipse': {
    sat: 0.74, contrast: 0.21, lift: 0.006, gamma: 1.03, gain: 0.98,
    shadow: [-3, -2, 4], highlight: [8, 4, 2], redBoost: 0.36, cyanBoost: 0.04,
    bloom: 0.072, bloomTint: '#E26A46', vignette: 0.24, grain: 0.024,
  },
  'v47-epilogue': {
    sat: 0.54, contrast: 0.13, lift: 0.014, gamma: 1.03, gain: 0.96,
    shadow: [-3, 0, 5], highlight: [1, 2, 4], redBoost: 0.14, cyanBoost: 0.08,
    bloom: 0.062, bloomTint: '#C8D2DC', vignette: 0.22, grain: 0.020,
  },
  // V46 Avant-Garde Vocaloid Pop-Anime PV high-purity 4-color palettes
  'pop-indigo': {
    sat: 1.12, contrast: 0.14, lift: 0.012, gamma: 1.03, gain: 1.01,
    shadow: [-6, 1, 13], highlight: [4, 7, 5], redBoost: 0.26, cyanBoost: 0.22,
    bloom: 0.075, bloomTint: '#9AF6D8', vignette: 0.14, grain: 0.014,
  },
  'pop-eclipse': {
    sat: 1.15, contrast: 0.18, lift: 0.008, gamma: 1.03, gain: 1.01,
    shadow: [-6, -2, 13], highlight: [9, 4, 2], redBoost: 0.36, cyanBoost: 0.18,
    bloom: 0.09, bloomTint: '#FF6478', vignette: 0.17, grain: 0.015,
  },
  'pop-crimson': {
    sat: 1.16, contrast: 0.17, lift: 0.010, gamma: 1.035, gain: 1.01,
    shadow: [4, -4, 11], highlight: [11, 5, -3], redBoost: 0.30, cyanBoost: 0.20,
    bloom: 0.095, bloomTint: '#FF706E', vignette: 0.16, grain: 0.015,
  },
  'pop-memory': {
    sat: 1.08, contrast: 0.10, lift: 0.014, gamma: 1.02, gain: 1.01,
    shadow: [5, 1, 9], highlight: [8, 5, -2], redBoost: 0.12, cyanBoost: 0.24,
    bloom: 0.085, bloomTint: '#FFE9C6', vignette: 0.10, grain: 0.010,
  },
  'pop-epilogue': {
    sat: 1.02, contrast: 0.12, lift: 0.012, gamma: 1.03, gain: 1.00,
    shadow: [-5, 2, 12], highlight: [2, 7, 8], redBoost: 0.08, cyanBoost: 0.28,
    bloom: 0.105, bloomTint: '#8EF0C4', vignette: 0.15, grain: 0.012,
  },
  polar: {
    sat:.78, contrast:.11, lift:.018, gamma:1.045, gain:.98,
    shadow:[-5,0,9],highlight:[-4,2,7],redBoost:.14,cyanBoost:.08,
    bloom:.033,bloomTint:'#cedfff',vignette:.18,grain:.025,
  },
  eclipse: {
    sat:.89,contrast:.135,lift:.016,gamma:1.045,gain:.96,
    shadow:[-5,1,9],highlight:[3,1,4],redBoost:.12,cyanBoost:.052,
    bloom:.028,bloomTint:'#f9d5da',vignette:.17,grain:.023,
  },
  cinder: {
    sat:.92,contrast:.13,lift:.018,gamma:1.055,gain:.966,
    shadow:[0,-3,4],highlight:[9,1,-8],redBoost:.068,cyanBoost:.035,
    bloom:.039,bloomTint:'#ffad64',vignette:.2,grain:.027,
  },
  aftermath: {
    sat:.64,contrast:.08,lift:.022,gamma:1.045,gain:.95,
    shadow:[-3,2,6],highlight:[-3,3,6],redBoost:.025,cyanBoost:.076,
    bloom:.026,bloomTint:'#c8ddec',vignette:.21,grain:.022,
  },
  frost: {
    sat: 0.82, contrast: 0.13, lift: 0.012, gamma: 1.055, gain: 0.975,
    shadow: [-5, 1, 8], highlight: [-4, 2, 6], redBoost: 0.05, cyanBoost: 0.055,
    bloom: 0.05, bloomTint: '#C5DDFA', vignette: 0.23, grain: 0.028,
  },
  combustion: {
    sat: 0.98, contrast: 0.16, lift: 0.01, gamma: 1.035, gain: 0.975,
    shadow: [1, -3, 4], highlight: [6, 0, -10], redBoost: 0.055, cyanBoost: 0.03,
    bloom: 0.078, bloomTint: '#FF8432', vignette: 0.24, grain: 0.032,
  },
  observatory: {
    sat: 0.96, contrast: 0.16, lift: 0.014, gamma: 1.04, gain: 1.01,
    shadow: [-5, 2, 8], highlight: [4, 7, 5], redBoost: 0.12, cyanBoost: 0.14,
    bloom: 0.11, bloomTint: null, vignette: 0.19, grain: 0.032,
  },
  warning: {
    sat: 0.96, contrast: 0.20, lift: 0.008, gamma: 1.05, gain: 1.02,
    shadow: [-6, -1, 9], highlight: [11, 5, -5], redBoost: 0.24, cyanBoost: 0.08,
    bloom: 0.13, bloomTint: '#FF9E70', vignette: 0.22, grain: 0.036,
  },
  void: {
    sat: 1.02, contrast: 0.25, lift: 0.004, gamma: 1.03, gain: 1.02,
    shadow: [-4, -3, 7], highlight: [12, 3, -3], redBoost: 0.36, cyanBoost: 0.08,
    bloom: 0.15, bloomTint: '#FF6B78', vignette: 0.25, grain: 0.038,
  },
  memory: {
    sat: 0.94, contrast: 0.14, lift: 0.012, gamma: 0.98, gain: 0.96,
    shadow: [2, 2, 7], highlight: [7, 4, -4], redBoost: 0.06, cyanBoost: 0.12,
    bloom: 0.10, bloomTint: '#FFE6BE', vignette: 0.15, grain: 0.026,
  },
  server: {
    sat: 0.95, contrast: 0.14, lift: 0.024, gamma: 1.07, gain: 0.96,
    shadow: [-6, 3, 11], highlight: [-2, 5, 8], redBoost: 0.10, cyanBoost: 0.18,
    bloom: 0.11, bloomTint: '#8BE8DE', vignette: 0.20, grain: 0.028,
  },
  climax: {
    sat: 1.04, contrast: 0.26, lift: 0.004, gamma: 1.04, gain: 1.03,
    shadow: [-7, -2, 8], highlight: [15, 4, -5], redBoost: 0.40, cyanBoost: 0.10,
    bloom: 0.17, bloomTint: '#FF7064', vignette: 0.25, grain: 0.042,
  },
  epilogue: {
    sat: 0.84, contrast: 0.12, lift: 0.010, gamma: 1.03, gain: 0.99,
    shadow: [-5, 2, 8], highlight: [2, 6, 7], redBoost: 0.05, cyanBoost: 0.16,
    bloom: 0.13, bloomTint: '#9DE4C2', vignette: 0.22, grain: 0.030,
  },
  // BPM momentary filter looks (triggered on tight beat cuts for kinetic contrast)
  bleach: {
    sat: 0.34, contrast: 0.46, lift: 0.0, gamma: 1.03, gain: 1.07,
    shadow: [-5, -1, 8], highlight: [8, 9, 6], redBoost: 0.34, cyanBoost: 0.12,
    bloom: 0.15, bloomTint: '#E9F2F0', vignette: 0.30, grain: 0.052,
  },
  'crimson-heat': {
    sat: 0.78, contrast: 0.32, lift: 0.0, gamma: 1.01, gain: 1.02,
    shadow: [5, -6, -1], highlight: [18, 2, -6], redBoost: 0.54, cyanBoost: -0.06,
    bloom: 0.13, bloomTint: '#FF455E', vignette: 0.29, grain: 0.044,
  },
  'cyan-alert': {
    sat: 0.48, contrast: 0.34, lift: 0.008, gamma: 1.06, gain: 1.04,
    shadow: [-11, 3, 14], highlight: [-5, 13, 16], redBoost: 0.08, cyanBoost: 0.42,
    bloom: 0.16, bloomTint: '#7CECE0', vignette: 0.27, grain: 0.044,
  },
  'duo-invert': {
    sat: 0.42, contrast: 0.28, lift: 0.02, gamma: 1.0, gain: 0.96,
    shadow: [-4, 2, 10], highlight: [10, 4, 2], redBoost: 0.25, cyanBoost: 0.15,
    invert: true, bloom: 0.08, bloomTint: null, vignette: 0.24, grain: 0.040,
  },
};

function selectBasePreset(t, data) {
  if (globalThis.__space?.gradeFor) {
    const cue = data.v40Stages?.find(s => t + 1e-8 >= s.start && t + 1e-8 < s.end);
    if (cue) return PRESETS[globalThis.__space.gradeFor(cue.room)];
  }
  const scenes = data.cues?.scenes || [];
  let scene = scenes[0] || { id: 1, segment: 1 };
  const time = t + 1e-8;
  for (let i = 0; i < scenes.length; i++) {
    if (scenes[i].start <= time) scene = scenes[i];
    else break;
  }
  if (scene.segment === 21) return PRESETS.server;
  if (scene.id === 11 || scene.segment === 33) return PRESETS.epilogue;
  if (scene.id === 7) return PRESETS.memory;
  if (scene.id === 8 || scene.id === 9) return PRESETS.climax;
  if (scene.id === 5) return PRESETS.void;
  if (scene.id === 3 || scene.id === 4 || scene.id === 6) return PRESETS.warning;
  return PRESETS.observatory;
}

const scratchCache = new WeakMap();
function getWorkCanvas(c, resources, key, width, height, readFrequent = false) {
  let map = scratchCache.get(c);
  if (!map) { map = new Map(); scratchCache.set(c, map); }
  const slot = `${key}@${width}x${height}`;
  let entry = map.get(slot);
  if (!entry) {
    const canvas = resources.makeCanvas(width, height);
    const ctx = canvas.getContext('2d', readFrequent ? { willReadFrequently: true } : undefined);
    entry = { canvas, ctx };
    map.set(slot, entry);
    while (map.size > 12) map.delete(map.keys().next().value);
  }
  return entry;
}

function applySoftBloom(c, resources, width, height, strength, tint) {
  if (strength <= 0.005) return;
  const w4 = Math.max(8, Math.round(width / 4)), h4 = Math.max(8, Math.round(height / 4));
  const w8 = Math.max(4, Math.round(w4 / 2)), h8 = Math.max(4, Math.round(h4 / 2));
  const a = getWorkCanvas(c, resources, 'bloomA', w4, h4);
  const b = getWorkCanvas(c, resources, 'bloomB', w4, h4);
  const d = getWorkCanvas(c, resources, 'bloomC', w8, h8);

  a.ctx.setTransform(1, 0, 0, 1, 0, 0);
  a.ctx.globalAlpha = 1;
  a.ctx.globalCompositeOperation = 'copy';
  a.ctx.drawImage(c.canvas, 0, 0, w4, h4);

  // Square luminance (v^2) isolates bright highlights cleanly without muddying mids.
  b.ctx.setTransform(1, 0, 0, 1, 0, 0);
  b.ctx.globalAlpha = 1;
  b.ctx.globalCompositeOperation = 'copy';
  b.ctx.drawImage(a.canvas, 0, 0);
  b.ctx.globalCompositeOperation = 'multiply';
  b.ctx.drawImage(a.canvas, 0, 0);
  if (tint) {
    b.ctx.globalCompositeOperation = 'source-atop';
    b.ctx.globalAlpha = 0.24;
    b.ctx.fillStyle = tint;
    b.ctx.fillRect(0, 0, w4, h4);
    b.ctx.globalAlpha = 1;
  }
  b.ctx.globalCompositeOperation = 'source-over';

  d.ctx.setTransform(1, 0, 0, 1, 0, 0);
  d.ctx.globalAlpha = 1;
  d.ctx.globalCompositeOperation = 'copy';
  d.ctx.drawImage(b.canvas, 0, 0, w8, h8);

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = strength;
  c.drawImage(d.canvas, 0, 0, width, height);
  c.restore();
}

let grainBank = null;
function getGrainTiles(resources) {
  if (grainBank) return grainBank;
  grainBank = [];
  for (let k = 0; k < 4; k++) {
    const tile = resources.makeCanvas(256, 256);
    const tc = tile.getContext('2d');
    const image = tc.createImageData(256, 256);
    const d = image.data;
    for (let i = 0; i < 256 * 256; i++) {
      const n = (hashInt(i, 131 + k * 17) & 63) - 32;
      const v = 128 + Math.round(n * 0.85);
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    tc.putImageData(image, 0, 0);
    grainBank.push(tile);
  }
  return grainBank;
}

function applyFilmGrain(c, resources, width, height, strength, t) {
  if (strength <= 0.002) return;
  const tiles = getGrainTiles(resources);
  const frame = Math.floor(t * 30 + 1e-6);
  const tile = tiles[hashInt(frame, 19) % tiles.length];
  const ox = hashInt(frame, 29) % 256;
  const oy = hashInt(frame, 43) % 256;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'overlay';
  c.globalAlpha = strength;
  c.translate(-ox, -oy);
  c.fillStyle = c.createPattern(tile, 'repeat');
  c.fillRect(ox, oy, width, height);
  c.restore();
}

export function finishApocalypse(c, t, data, resources, width, height, flags = {}) {
  if (data.v38GradeOff) return;

  const basePreset = selectBasePreset(t, data);
  const rawLook = data.v47 && flags.filterLook === 'cyan-alert' ? 'bleach' : flags.filterLook;
  const filterOverride = (!data.v45 || data.v46 || data.v47) && rawLook && PRESETS[rawLook] ? PRESETS[rawLook] : null;
  const preset = filterOverride || basePreset;

  // Preserve clean white paper & flash frames; allow BPM filter LUTs to tint dark
  // `noir-ink` / `crimson-ink` sketch combos when explicitly paired in ultra-fast BPM bursts!
  const skipLut = Boolean(flags.paper || flags.flash || (flags.sketch && !filterOverride));

  if (!skipLut) {
    const work = getWorkCanvas(c, resources, 'lut', width, height, true);
    const ctx = work.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(c.canvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    const table = preset.table ??= buildLut(preset);
    const frame = ctx.getImageData(0, 0, width, height);
    const rgba = new DataView(frame.data.buffer, frame.data.byteOffset, frame.data.byteLength);
    for (let i = 0; i < rgba.byteLength; i += 4) {
      const pixel = rgba.getUint32(i, true);
      const key = ((pixel & 0xfc) << 10) | ((pixel & 0xfc00) >> 4) | ((pixel & 0xfc0000) >> 18);
      const fine = (2 * (pixel & 3) + 5 * ((pixel >> 8) & 3) + ((pixel >> 16) & 3) + 4) >> 3;
      const rgb = table[key] + fine * 0x010101;
      rgba.setUint32(i, (pixel & 0xff000000) | rgb, true);
    }
    ctx.putImageData(frame, 0, 0);

    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'copy';
    c.drawImage(work.canvas, 0, 0);
    c.restore();
  }

  // Photographic highlight halation (suppressed on paper lineart; restrained on ink char pops).
  const bloomStrength = flags.paper || flags.flash ? 0
    : flags.sketch ? preset.bloom * 0.42
    : flags.charInk ? preset.bloom * 0.55
    : preset.bloom;
  if (bloomStrength > 0 && !(data.v45 && bloomStrength < .045)) {
    applySoftBloom(c, resources, width, height, bloomStrength, preset.bloomTint);
  }

  // Refined oval vignette.
  const vig = flags.paper ? preset.vignette * 0.42 : flags.flash ? preset.vignette * 0.5 : preset.vignette;
  if (vig > 0.01) {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const radius = Math.hypot(width, height) * 0.59;
    const edge = c.createRadialGradient(width * 0.5, height * 0.48, height * 0.30, width * 0.5, height * 0.48, radius);
    edge.addColorStop(0, 'rgba(5,8,14,0)');
    edge.addColorStop(0.58, `rgba(5,8,14,${(vig * 0.28).toFixed(4)})`);
    edge.addColorStop(1, `rgba(5,8,14,${vig.toFixed(4)})`);
    c.fillStyle = edge;
    c.fillRect(0, 0, width, height);
    c.restore();
  }

  // Subtle 30Hz deterministic film grain.
  const grain = flags.paper ? 0.024 : flags.flash ? preset.grain * 0.6 : preset.grain;
  applyFilmGrain(c, resources, width, height, grain, t);
}
