// V44 白描 (Line-Art / Manga Ink Sketch) & Dynamic Character Style Engine.
// 100% pure-time deterministic:
//   - Lazily derives and caches crisp `ink` (白描网点), `mono`, and `negative` variants
//     for v16/v17 dynamic poses that lack precomputed assets/character/fx/ PNGs.
//   - Renders fast full-frame Sobel + Bayer-halftone 白描 cuts in three moods:
//       * `paper-ink`   — warm manga paper + deep charcoal-indigo ink lines
//       * `noir-ink`    — obsidian black ground + crisp silver/mint white ink lines
//       * `crimson-ink` — dark burgundy void + searing vermilion-crimson ink lines

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

// 4x4 ordered Bayer dithering matrix (values 0..15) for crisp anime/manga screentone.
const BAYER4 = new Uint8Array([
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
]);

// Cache derived pose styles once per (resources, pose, style) so zero per-frame cost.
const poseStyleCache = new WeakMap();

export function ensurePoseStyle(resources, pose, style) {
  if (!resources || !pose || !style || !resources.makeCanvas) return null;
  const source = resources[pose];
  if (!source) return null;

  let bank = poseStyleCache.get(resources);
  if (!bank) {
    bank = new Map();
    poseStyleCache.set(resources, bank);
  }
  const slot = `${style}:${pose}`;
  if (bank.has(slot)) return bank.get(slot);

  const w = source.naturalWidth || source.width;
  const h = source.naturalHeight || source.height;
  if (!w || !h) return null;

  const canvas = resources.makeCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const count = w * h;

  if (style === 'mono') {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 4) continue;
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      // Punchy high-contrast monochrome preserving crisp anime linework
      const c = clamp((l / 255 - 0.48) * 1.38 + 0.50) * 255;
      d[i] = c; d[i + 1] = c * 0.99; d[i + 2] = Math.min(255, c * 1.03);
    }
  } else if (style === 'negative') {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 4) continue;
      const r = 255 - d[i], g = 255 - d[i + 1], b = 255 - d[i + 2];
      // Cool teal-indigo negative matching precomputed assets/character/fx/*-negative.png
      d[i] = clamp((r * 0.68 + g * 0.12) / 255) * 255;
      d[i + 1] = clamp((g * 0.86 + b * 0.14) / 255) * 255;
      d[i + 2] = clamp((b * 0.96 + g * 0.12) / 255) * 255;
    }
  } else if (style === 'ink') {
    const luma = new Float32Array(count);
    for (let i = 0, j = 0; i < count; i++, j += 4) {
      luma[i] = d[j + 3] < 12 ? 255 : (0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]);
    }
    for (let y = 0, i = 0; y < h; y++) {
      const rowOff = (y & 3) << 2;
      for (let x = 0; x < w; x++, i++) {
        const j = i * 4;
        const a = d[j + 3];
        if (a < 10) continue;

        const xm = x > 0 ? i - 1 : i;
        const xp = x < w - 1 ? i + 1 : i;
        const ym = y > 0 ? i - w : i;
        const yp = y < h - 1 ? i + w : i;
        const gx = luma[xp] - luma[xm];
        const gy = luma[yp] - luma[ym];
        const grad = Math.abs(gx) + Math.abs(gy);

        // Preserve original anime ink strokes (dark pixels) + crisp edge detection
        const l = luma[i];
        const darkLine = clamp((132 - l) / 72);
        const edge = clamp((grad - 26) / 68);
        const inkStrength = clamp(Math.max(darkLine * 1.15, edge * 1.12));

        // Clean manga paper fill with subtle halftone screentone in mid-dark shadows
        const bayer = (BAYER4[rowOff | (x & 3)] + 0.5) / 16;
        const tone = l < 192 && (1 - l / 215) > bayer * 0.72 ? 0.20 : 0.0;
        const shade = clamp(Math.max(inkStrength, tone));

        const v = Math.round(238 - shade * 218);
        d[j] = v;
        d[j + 1] = Math.max(0, v - 1);
        d[j + 2] = Math.max(0, v - 4);
      }
    }
  } else {
    bank.set(slot, source);
    return source;
  }

  ctx.putImageData(img, 0, 0);
  bank.set(slot, canvas);
  return canvas;
}

// Half-resolution full-frame 白描 work buffer cache (never resizes once allocated).
const sketchBuffers = new WeakMap();
function getSketchBuffer(resources, width, height) {
  const w = Math.max(320, Math.round(width * 0.5));
  const h = Math.max(180, Math.round(height * 0.5));
  let map = sketchBuffers.get(resources);
  if (!map) { map = new Map(); sketchBuffers.set(resources, map); }
  const slot = `${w}x${h}`;
  let entry = map.get(slot);
  if (!entry) {
    const canvas = resources.makeCanvas(w, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    entry = { canvas, ctx, w, h, luma: new Float32Array(w * h) };
    map.set(slot, entry);
    while (map.size > 4) map.delete(map.keys().next().value);
  }
  return entry;
}

/**
 * Full-frame deterministic 白描 (manga line-art / technical ink) filter.
 * Modes:
 *   - 'paper-ink'   : warm white manga paper + dark charcoal-navy ink + screentone
 *   - 'noir-ink'    : deep obsidian ink + razor-sharp chalk-white / mint contours
 *   - 'crimson-ink' : dark crimson-black void + glowing vermilion contour lines
 */
export function applySketchFrame(c, resources, width, height, mode = 'noir-ink', age = 0, level = 1) {
  if (!resources?.makeCanvas) return false;
  const buf = getSketchBuffer(resources, width, height);
  const { canvas, ctx, w, h, luma } = buf;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(c.canvas, 0, 0, w, h);

  const frame = ctx.getImageData(0, 0, w, h);
  const d = frame.data;
  const total = w * h;

  for (let i = 0, j = 0; i < total; i++, j += 4) {
    luma[i] = d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114;
  }

  const paper = mode === 'paper-ink';
  const crimson = mode === 'crimson-ink';
  // Brief crisp entry emphasis right on the beat without harsh strobing
  const snap = Math.exp(-Math.max(0, age) * 16) * 0.18 * level;

  for (let y = 0, i = 0; y < h; y++) {
    const rowOff = (y & 3) << 2;
    const ym = y > 0 ? -w : 0;
    const yp = y < h - 1 ? w : 0;
    for (let x = 0; x < w; x++, i++) {
      const xm = x > 0 ? -1 : 0;
      const xp = x < w - 1 ? 1 : 0;

      // Hybrid central-difference + Sobel operator for razor-thin, crisp Japanese ink contours
      const tl = luma[i + ym + xm], tc = luma[i + ym], tr = luma[i + ym + xp];
      const ml = luma[i + xm],      mc = luma[i],      mr = luma[i + xp];
      const bl = luma[i + yp + xm], bc = luma[i + yp], br = luma[i + yp + xp];

      const cdx = mr - ml, cdy = bc - tc;
      const sx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const sy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
      const mag = (Math.abs(cdx) + Math.abs(cdy)) * 1.45 + (Math.abs(sx) + Math.abs(sy)) * 0.42;
      const edge = clamp((mag - 38) / 118);

      const j = i * 4;
      const bayer = (BAYER4[rowOff | (x & 3)] + 0.5) / 16;

      if (paper) {
        // Warm Japanese paper (#F1EDE4) with crisp charcoal-indigo ink & delicate halftone
        const darkFill = mc < 48 ? 0.48 : (mc < 118 && (1 - mc / 126) > bayer * 0.88 ? 0.16 : 0);
        const ink = clamp(Math.max(edge * (1.16 + snap), darkFill));
        const base = 242 - (1 - mc / 255) * 12;
        d[j]     = Math.round(base - ink * 222);
        d[j + 1] = Math.round(base - 3 - ink * 218);
        d[j + 2] = Math.round(base - 10 - ink * 206);
      } else if (crimson) {
        // Obsidian crimson ground with fine glowing vermilion/coral linework
        const glow = clamp(Math.pow(edge, 1.15) * (1.22 + snap * 1.2));
        const fill = mc > 188 ? (mc - 188) / 67 * 0.18 : 0;
        const tone = mc > 105 && (mc / 255) > bayer * 0.94 ? 0.08 : 0;
        const k = clamp(glow + fill + tone);
        d[j]     = Math.min(255, Math.round(13 + k * 236));
        d[j + 1] = Math.min(255, Math.round(7 + glow * 50 + fill * 112));
        d[j + 2] = Math.min(255, Math.round(12 + glow * 68 + fill * 86));
      } else {
        // Noir-ink: deep midnight-slate ground + fine luminous silver-mint contour lines
        const glow = clamp(Math.pow(edge, 1.18) * (1.20 + snap * 1.15));
        const hi = mc > 205 ? (mc - 205) / 50 * 0.16 : 0;
        const mint = (x + y) % 3 === 0 ? 0.18 : 0.0;
        const k = clamp(glow + hi);
        d[j]     = Math.min(255, Math.round(10 + k * (220 - mint * 38)));
        d[j + 1] = Math.min(255, Math.round(13 + k * (232 + mint * 12)));
        d[j + 2] = Math.min(255, Math.round(20 + k * (230 - mint * 14)));
      }
      d[j + 3] = 255;
    }
  }

  ctx.putImageData(frame, 0, 0);

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'copy';
  c.drawImage(canvas, 0, 0, width, height);
  c.restore();
  return true;
}

/**
 * Crisp 白描 contour overlay composited ON TOP of a colored/filtered frame.
 * Allows filters, character 差分, and line-art contours to appear simultaneously
 * in ultra-fast BPM sections without erasing color grading or character art.
 * Tones: 'silver' (chalk white/mint), 'crimson' (fiery red/coral), 'cyan' (icy cyan).
 */
export function applySketchOverlay(c, resources, width, height, tone = 'silver', strength = 0.55) {
  if (!resources?.makeCanvas || strength <= 0.02) return false;
  const buf = getSketchBuffer(resources, width, height);
  const { canvas, ctx, w, h, luma } = buf;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'copy';
  ctx.drawImage(c.canvas, 0, 0, w, h);

  const frame = ctx.getImageData(0, 0, w, h);
  const d = frame.data;
  const total = w * h;
  for (let i = 0, j = 0; i < total; i++, j += 4) {
    luma[i] = d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114;
  }

  const rgb = tone === 'crimson' ? [255, 76, 98]
    : tone === 'cyan' ? [126, 238, 224]
    : [238, 244, 236];

  for (let y = 0, i = 0; y < h; y++) {
    const ym = y > 0 ? -w : 0;
    const yp = y < h - 1 ? w : 0;
    for (let x = 0; x < w; x++, i++) {
      const xm = x > 0 ? -1 : 0;
      const xp = x < w - 1 ? 1 : 0;
      const cdx = luma[i + xp] - luma[i + xm];
      const cdy = luma[i + yp] - luma[i + ym];
      const mag = Math.abs(cdx) + Math.abs(cdy);
      const edge = clamp((mag - 30) / 76);
      const j = i * 4;
      if (edge <= 0.01) {
        d[j] = 0; d[j + 1] = 0; d[j + 2] = 0; d[j + 3] = 0;
      } else {
        const k = Math.pow(edge, 1.15);
        d[j] = rgb[0];
        d[j + 1] = rgb[1];
        d[j + 2] = rgb[2];
        d[j + 3] = Math.round(k * 255);
      }
    }
  }
  ctx.putImageData(frame, 0, 0);

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'screen';
  c.globalAlpha = clamp(strength, 0, 0.85);
  c.drawImage(canvas, 0, 0, width, height);
  c.restore();
  return true;
}
