// V46 Avant-Garde Vocaloid Pop-Anime PNG Asset Pipeline
// Converts generated images into crisp, halo-free transparent RGBA PNGs,
// slices expression & pose atlases cleanly, aligns foot baselines,
// and generates avant-garde manga halftone/duotone FX variants.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BRAIN = 'C:/Users/18980/.gemini/antigravity/brain/13dee5f6-563b-4f0f-aa7c-8cbac4d69180';
const OUT_CHAR = path.join(ROOT, 'assets', 'v46', 'character');
const OUT_FX = path.join(ROOT, 'assets', 'v46', 'fx');
const OUT_CG = path.join(ROOT, 'assets', 'v46', 'cg');
const OUT_PROPS = path.join(ROOT, 'assets', 'v46', 'props');
const OUT_QA = path.join(ROOT, 'work', 'v46');

for (const d of [OUT_CHAR, OUT_FX, OUT_CG, OUT_PROPS, OUT_QA]) mkdirSync(d, { recursive: true });

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

// Remove pure #FFFFFF background using border-seeded BFS + safe interior white-hole
// detection (only holes surrounded predominantly by dark ink or mint hair, never ivory cloth)
// + mathematical white-matte un-premultiplication on the 2px outer anti-aliasing rim.
function matteWhiteBackground(imgData, {
  punchInteriorHoles = true,
  seedBottom = true,
  whiteThresh = 240,
  maxChroma = 16,
} = {}) {
  const { width: w, height: h, data: d } = imgData;
  const n = w * h;
  const bg = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0, tail = 0;

  const isNearWhite = (idx) => {
    const j = idx * 4;
    const r = d[j], g = d[j + 1], b = d[j + 2];
    const mn = Math.min(r, g, b);
    const mx = Math.max(r, g, b);
    return mn >= whiteThresh && (mx - mn) <= maxChroma;
  };

  // Seed BFS from borders (skip bottom border for cropped bust poses whose white apron touches bottom!)
  for (let x = 0; x < w; x++) {
    const edges = seedBottom ? [x, (h - 1) * w + x] : [x];
    for (const idx of edges) {
      if (!bg[idx] && isNearWhite(idx)) { bg[idx] = 1; queue[tail++] = idx; }
    }
  }
  for (let y = 1; y < h - 1; y++) {
    for (const idx of [y * w, y * w + (w - 1)]) {
      if (!bg[idx] && isNearWhite(idx)) { bg[idx] = 1; queue[tail++] = idx; }
    }
  }

  while (head < tail) {
    const cur = queue[head++];
    const x = cur % w, y = (cur - x) / w;
    if (x > 0) { const nb = cur - 1; if (!bg[nb] && isNearWhite(nb)) { bg[nb] = 1; queue[tail++] = nb; } }
    if (x < w - 1) { const nb = cur + 1; if (!bg[nb] && isNearWhite(nb)) { bg[nb] = 1; queue[tail++] = nb; } }
    if (y > 0) { const nb = cur - w; if (!bg[nb] && isNearWhite(nb)) { bg[nb] = 1; queue[tail++] = nb; } }
    if (y < h - 1) { const nb = cur + w; if (!bg[nb] && isNearWhite(nb)) { bg[nb] = 1; queue[tail++] = nb; } }
  }

  // Detect trapped interior pure-white background holes (between hair locks, tail loop, legs).
  // Sample 2-3px outward across the anti-aliased JPG edge to reliably inspect the enclosing color
  // (dark-indigo ink + mint hair vs ivory/cool-blue dress cloth or warm skin).
  if (punchInteriorHoles) {
    const visited = new Uint8Array(n);
    const comp = new Int32Array(n);
    const isHoleWhite = (idx) => {
      const j = idx * 4;
      const r = d[j], g = d[j + 1], b = d[j + 2];
      return Math.min(r, g, b) >= 244 && (Math.max(r, g, b) - Math.min(r, g, b)) <= 12;
    };
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let i = 0; i < n; i++) {
      if (bg[i] || visited[i] || !isHoleWhite(i)) continue;
      let cHead = 0, cTail = 0;
      visited[i] = 1;
      comp[cTail++] = i;
      let inkHit = 0, mintHit = 0, clothHit = 0, skinHit = 0, totalProbe = 0;
      let sumMin = 0;
      while (cHead < cTail) {
        const cur = comp[cHead++];
        const x = cur % w, y = (cur - x) / w;
        const cj = cur * 4;
        sumMin += Math.min(d[cj], d[cj + 1], d[cj + 2]);
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nb = ny * w + nx;
          if (bg[nb]) continue;
          if (isHoleWhite(nb)) {
            if (!visited[nb]) { visited[nb] = 1; comp[cTail++] = nb; }
          } else {
            // Walk 1..10px outward PAST the dark-indigo ink outline to inspect the enclosing fill color.
            // Ignore bright AA pixels BEFORE crossing the dark ink line (dark indigo + white looks cool-blue!).
            let crossedInk = false, foundMint = false, foundCloth = false, foundSkin = false;
            for (let step = 1; step <= 10; step++) {
              const px = x + dx * step, py = y + dy * step;
              if (px < 0 || px >= w || py < 0 || py >= h) break;
              const pj = (py * w + px) * 4;
              const r = d[pj], g = d[pj + 1], b = d[pj + 2];
              const lum = 0.299 * r + 0.587 * g + 0.114 * b;
              if (lum < 140) { crossedInk = true; continue; }
              if (!crossedInk) continue;
              if (g > r + 10 && g > b + 2) { foundMint = true; break; }
              if (r > b + 14 && r >= g && lum > 145) { foundSkin = true; break; }
              if (lum > 180) { foundCloth = true; break; }
              break;
            }
            totalProbe++;
            if (foundMint) mintHit++;
            else if (foundSkin) skinHit++;
            else if (foundCloth) clothHit++;
            else if (crossedInk) inkHit++;
          }
        }
      }
      const meanMin = sumMin / Math.max(1, cTail);
      // Punch out enclosed holes that are very bright pure white (mean >= 249), enclosed mostly
      // by mint hair / dark ink (never inside white stockings, lace sleeves, or eye sclera!).
      if (cTail >= 40 && cTail < n * 0.16 && totalProbe > 0 && meanMin >= 249.0) {
        const mintRatio = mintHit / totalProbe;
        const safeRatio = (mintHit + inkHit) / totalProbe;
        const bodyRatio = (clothHit + skinHit) / totalProbe;
        if ((mintRatio >= 0.42 && bodyRatio < 0.22) || (safeRatio >= 0.85 && mintRatio >= 0.22 && bodyRatio < 0.08)) {
          for (let k = 0; k < cTail; k++) bg[comp[k]] = 1;
        }
      }
    }
  }

  // Zero out background pixels
  for (let i = 0; i < n; i++) {
    if (bg[i]) {
      const j = i * 4;
      d[j] = 0; d[j + 1] = 0; d[j + 2] = 0; d[j + 3] = 0;
    }
  }

  // Distance-2 fringe un-premultiplication against #FFFFFF so dark-indigo outer ink lines
  // composite with ZERO white halo on dark 3D scenes while remaining anti-aliased!
  const dist = new Uint8Array(n);
  dist.fill(9);
  for (let i = 0; i < n; i++) if (bg[i]) dist[i] = 0;
  for (let step = 1; step <= 2; step++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (dist[i] !== 9) continue;
        if (
          (x > 0 && dist[i - 1] === step - 1) ||
          (x < w - 1 && dist[i + 1] === step - 1) ||
          (y > 0 && dist[i - w] === step - 1) ||
          (y < h - 1 && dist[i + w] === step - 1)
        ) {
          dist[i] = step;
        }
      }
    }
  }

  for (let i = 0; i < n; i++) {
    const ds = dist[i];
    if (ds !== 1 && ds !== 2) continue;
    const j = i * 4;
    const r = d[j], g = d[j + 1], b = d[j + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    // Only de-halo near-neutral light AA pixels sitting on the outer contour edge
    if (lum > 115 && chroma < 38) {
      // Un-blend from white (255) toward dark indigo outline (#161C32, lum ~ 29)
      const alpha = ds === 1
        ? clamp((248 - lum) / 145, 0, 1)
        : clamp((252 - lum) / 95, 0.35, 1);
      if (alpha < 0.04) {
        d[j] = 0; d[j + 1] = 0; d[j + 2] = 0; d[j + 3] = 0;
      } else {
        d[j] = Math.round(clamp((r - (1 - alpha) * 255) / alpha, 0, 255));
        d[j + 1] = Math.round(clamp((g - (1 - alpha) * 255) / alpha, 0, 255));
        d[j + 2] = Math.round(clamp((b - (1 - alpha) * 255) / alpha, 0, 255));
        d[j + 3] = Math.round(alpha * 255);
      }
    }
  }

  return imgData;
}

function getAlphaBBox(imgData) {
  const { width: w, height: h, data: d } = imgData;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1, bw: Math.max(1, x1 - x0 + 1), bh: Math.max(1, y1 - y0 + 1) };
}

function trimCanvas(srcCanvas, pad = 8) {
  const sctx = srcCanvas.getContext('2d');
  const img = sctx.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
  const bb = getAlphaBBox(img);
  const ow = bb.bw + pad * 2, oh = bb.bh + pad * 2;
  const out = createCanvas(ow, oh);
  out.getContext('2d').drawImage(srcCanvas, bb.x0, bb.y0, bb.bw, bb.bh, pad, pad, bb.bw, bb.bh);
  return out;
}

// Crop off any empty bottom white strip in a bust-pose column so the bottom-cropped
// apron/skirt sits flush on the bottom edge (y = h - 1), preventing BFS from flooding underneath.
function cropBottomWhiteMargin(canvas) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h, data: d } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let lastY = h - 1;
  outer: for (let y = h - 1; y >= 0; y--) {
    let darkCount = 0;
    for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 4;
      if (Math.min(d[j], d[j + 1], d[j + 2]) < 232) darkCount++;
    }
    if (darkCount >= 8) { lastY = Math.max(1, y - 1); break outer; }
  }
  const out = createCanvas(w, lastY + 1);
  out.getContext('2d').drawImage(canvas, 0, 0, w, lastY + 1, 0, 0, w, lastY + 1);
  return out;
}

// Find clean vertical split columns between 3 side-by-side poses on a white sheet
function findThreeColumnSplits(imgData) {
  const { width: w, height: h, data: d } = imgData;
  const colInk = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    let count = 0;
    for (let y = 0; y < h; y++) {
      const j = (y * w + x) * 4;
      if (Math.min(d[j], d[j + 1], d[j + 2]) < 240) count++;
    }
    colInk[x] = count;
  }
  function minInRange(a, b) {
    let bestX = Math.round((a + b) / 2), bestVal = Infinity;
    for (let x = a; x <= b; x++) {
      if (colInk[x] < bestVal) { bestVal = colInk[x]; bestX = x; }
    }
    return bestX;
  }
  const s1 = minInRange(Math.round(w * 0.25), Math.round(w * 0.42));
  const s2 = minInRange(Math.round(w * 0.58), Math.round(w * 0.75));
  return [[0, s1], [s1, s2], [s2, w]];
}

// Generate avant-garde Vocaloid manga FX variants (ink halftone, mono, pop crimson-ink, cyan-red negative, soft)
function buildFxVariant(srcCanvas, mode) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const out = createCanvas(w, h);
  const ctx = out.getContext('2d');
  ctx.drawImage(srcCanvas, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const n = w * h;
  const luma = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    luma[i] = d[j + 3] < 8 ? 255 : (0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]);
  }

  // 45-degree rotated halftone screen dot pattern
  const halftone = (x, y, pitch = 6.5) => {
    const rx = (x * 0.7071 + y * 0.7071) / pitch;
    const ry = (-x * 0.7071 + y * 0.7071) / pitch;
    const fx = rx - Math.floor(rx) - 0.5;
    const fy = ry - Math.floor(ry) - 0.5;
    return Math.hypot(fx, fy) * 1.4142; // 0 at dot center, ~1 at corner
  };

  if (mode === 'ink') {
    // High-contrast Japanese manga paper (#F7F3E8) + crisp deep-indigo G-pen ink (#12182C)
    // + diagonal comic screentone dots in mid-shadows + subtle crimson eye/blush accent!
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const j = i * 4;
        if (d[j + 3] < 8) continue;
        const r = d[j], g = d[j + 1], b = d[j + 2];
        const l = luma[i];
        const xm = x > 0 ? i - 1 : i, xp = x < w - 1 ? i + 1 : i;
        const ym = y > 0 ? i - w : i, yp = y < h - 1 ? i + w : i;
        const grad = Math.abs(luma[xp] - luma[xm]) + Math.abs(luma[yp] - luma[ym]);
        const isLine = l < 118 || grad > 52;
        const isPinkEye = r > g + 34 && b > g + 12 && l > 70 && l < 230;

        if (isLine) {
          const k = clamp((132 - l) / 80 + (grad - 45) / 120);
          d[j] = Math.round(247 - k * 229);
          d[j + 1] = Math.round(243 - k * 219);
          d[j + 2] = Math.round(232 - k * 188);
        } else if (isPinkEye) {
          // Signature Vocaloid PV pop accent: keep vivid crimson-magenta eyes inside B&W manga ink!
          d[j] = 239; d[j + 1] = 56; d[j + 2] = 94;
        } else if (l < 208) {
          const dotRadius = clamp((212 - l) / 140) * 0.72;
          const hit = halftone(x, y, 6.0) < dotRadius;
          if (hit) { d[j] = 28; d[j + 1] = 36; d[j + 2] = 62; }
          else { d[j] = 246; d[j + 1] = 242; d[j + 2] = 232; }
        } else {
          d[j] = 247; d[j + 1] = 243; d[j + 2] = 232;
        }
      }
    }
  } else if (mode === 'mono') {
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const j = i * 4;
        if (d[j + 3] < 8) continue;
        const l = luma[i];
        const c = clamp((l / 255 - 0.46) * 1.48 + 0.50);
        const dot = l < 165 && halftone(x, y, 7.0) < 0.34 ? 0.84 : 1.0;
        const v = c * dot * 255;
        d[j] = Math.round(v * 0.96);
        d[j + 1] = Math.round(v * 0.98);
        d[j + 2] = Math.min(255, Math.round(v * 1.04));
      }
    }
  } else if (mode === 'negative') {
    // Avant-garde crimson-indigo-mint pop negative (no cheap rainbow)
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const j = i * 4;
        if (d[j + 3] < 8) continue;
        const inv = 1 - luma[i] / 255;
        const c = clamp((inv - 0.38) * 1.45 + 0.48);
        const hit = inv > 0.35 && halftone(x, y, 6.5) < 0.42;
        d[j] = Math.round(hit ? 235 : 18 + c * 155);
        d[j + 1] = Math.round(hit ? 54 : 26 + c * 215);
        d[j + 2] = Math.round(hit ? 82 : 44 + c * 198);
      }
    }
  } else if (mode === 'soft') {
    // Dreamy high-key anime diffusion (warm paper-mint tint, no muddy grey blur)
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      if (d[j + 3] < 8) continue;
      d[j] = Math.min(255, Math.round(d[j] * 0.84 + 44));
      d[j + 1] = Math.min(255, Math.round(d[j + 1] * 0.86 + 40));
      d[j + 2] = Math.min(255, Math.round(d[j + 2] * 0.84 + 42));
    }
  }

  ctx.putImageData(img, 0, 0);
  return out;
}

function saveCanvas(canvas, filePath) {
  writeFileSync(filePath, canvas.toBuffer('image/png'));
}

// Fit matted image into exact target dimensions while matching vertical bottom foot ratio
function fitToCanvas(srcCanvas, targetW, targetH, targetBottomY, topMargin = 22) {
  const trimmed = trimCanvas(srcCanvas, 4);
  const out = createCanvas(targetW, targetH);
  const ctx = out.getContext('2d');
  const maxW = targetW - 40;
  const maxH = targetBottomY - topMargin;
  const scale = Math.min(maxW / trimmed.width, maxH / trimmed.height);
  const dw = Math.round(trimmed.width * scale);
  const dh = Math.round(trimmed.height * scale);
  const dx = Math.round((targetW - dw) / 2);
  const dy = Math.round(targetBottomY - dh);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(trimmed, dx, dy, dw, dh);
  return out;
}

async function processSingleCutout(srcFile, outFile, opts = {}) {
  if (!existsSync(srcFile)) { console.warn('SKIP missing:', srcFile); return null; }
  const im = await loadImage(srcFile);
  const c = createCanvas(im.width, im.height);
  const ctx = c.getContext('2d');
  ctx.drawImage(im, 0, 0);
  const img = ctx.getImageData(0, 0, im.width, im.height);
  matteWhiteBackground(img, opts);
  ctx.putImageData(img, 0, 0);

  let finalCanvas = c;
  if (opts.targetW && opts.targetH) {
    finalCanvas = fitToCanvas(c, opts.targetW, opts.targetH, opts.targetBottomY ?? (opts.targetH - 12), opts.topMargin ?? 24);
  } else if (opts.trim) {
    finalCanvas = trimCanvas(c, opts.pad ?? 12);
  }
  saveCanvas(finalCanvas, outFile);
  console.log('WROTE', path.relative(ROOT, outFile), `${finalCanvas.width}x${finalCanvas.height}`);
  return finalCanvas;
}

async function processOpaque(srcFile, outFile, targetW, targetH) {
  if (!existsSync(srcFile)) { console.warn('SKIP missing:', srcFile); return null; }
  const im = await loadImage(srcFile);
  const w = targetW || im.width, h = targetH || im.height;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, 0, 0, w, h);
  saveCanvas(c, outFile);
  console.log('WROTE', path.relative(ROOT, outFile), `${w}x${h}`);
  return c;
}

async function main() {
  const charCanvases = {};

  // 1. Full standing (align bottom shoes at y=1526 in 1024x1536 matching FOOTPRINT.full)
  charCanvases.full = await processSingleCutout(
    path.join(BRAIN, 'xiaochu_vocaloid_2dmv_v3_1797495209780.jpg'),
    path.join(OUT_CHAR, 'full.png'),
    { targetW: 1024, targetH: 1536, targetBottomY: 1526, topMargin: 18, punchInteriorHoles: true },
  );

  // 2. Seated (align bottom shoe at y=1012 in 1536x1024 matching FOOTPRINT.seated)
  charCanvases.seated = await processSingleCutout(
    path.join(BRAIN, 'xiaochu_seated_vocaloid_2dmv_1797495397939.jpg'),
    path.join(OUT_CHAR, 'seated.png'),
    { targetW: 1536, targetH: 1024, targetBottomY: 1012, topMargin: 24, punchInteriorHoles: true },
  );

  // 3. Macro eyes (opaque 1672x941 matching EYE_CROPS coordinates in v38_inserts.mjs)
  charCanvases.eyes = await processOpaque(
    path.join(BRAIN, 'xiaochu_eyes_2dmv_1797495105216.jpg'),
    path.join(OUT_CHAR, 'eyes.png'),
    1672,
    941,
  );

  // 4. Hand closeup (1536x1024 transparent cutout preserving exact right-edge cuff entry!)
  {
    const src = path.join(BRAIN, 'xiaochu_hand_pv_cutout_1797495115991.jpg');
    if (existsSync(src)) {
      const im = await loadImage(src);
      const c = createCanvas(1536, 1024);
      const ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(im, 0, 0, 1536, 1024);
      const img = ctx.getImageData(0, 0, 1536, 1024);
      matteWhiteBackground(img, { punchInteriorHoles: true });
      ctx.putImageData(img, 0, 0);
      saveCanvas(c, path.join(OUT_CHAR, 'hand.png'));
      charCanvases.hand = c;
      console.log('WROTE assets/v46/character/hand.png 1536x1024');
    }
  }

  // 5. 2x2 Expression Atlas -> 4 crisp 1024x1024 transparent PNGs
  {
    const src = path.join(BRAIN, 'xiaochu_expressions_2dmv_atlas_v3_1797495586978.jpg');
    if (existsSync(src)) {
      const im = await loadImage(src);
      const hw = Math.floor(im.width / 2), hh = Math.floor(im.height / 2);
      const quads = [
        ['calm', 0, 0],
        ['fear', hw, 0],
        ['sad', 0, hh],
        ['peace', hw, hh],
      ];
      for (const [name, qx, qy] of quads) {
        const cell = createCanvas(hw, hh);
        cell.getContext('2d').drawImage(im, qx, qy, hw, hh, 0, 0, hw, hh);
        const ctx = cell.getContext('2d');
        const img = ctx.getImageData(0, 0, hw, hh);
        matteWhiteBackground(img, { punchInteriorHoles: true });
        ctx.putImageData(img, 0, 0);
        // Upscale neatly with high-quality Lanczos-like canvas resample to 1024x1024 anchored at bottom
        const fitted = fitToCanvas(cell, 1024, 1024, 1024, 16);
        saveCanvas(fitted, path.join(OUT_CHAR, `expression-${name}.png`));
        charCanvases[name] = fitted;
        console.log(`WROTE assets/v46/character/expression-${name}.png 1024x1024`);
      }
    }
  }

  // 6. V16 3-pose sheet -> look, reach, shield
  {
    const src = path.join(BRAIN, 'xiaochu_pose_atlas_2dmv_1797496144467.jpg');
    if (existsSync(src)) {
      const im = await loadImage(src);
      const full = createCanvas(im.width, im.height);
      full.getContext('2d').drawImage(im, 0, 0);
      const splits = findThreeColumnSplits(full.getContext('2d').getImageData(0, 0, im.width, im.height));
      const names = ['v16Look', 'v16Reach', 'v16Shield'];
      const outNames = ['v16-look.png', 'v16-reach.png', 'v16-shield.png'];
      for (let i = 0; i < 3; i++) {
        const [x0, x1] = splits[i];
        const cw = x1 - x0;
        let cell = createCanvas(cw, im.height);
        cell.getContext('2d').drawImage(im, x0, 0, cw, im.height, 0, 0, cw, im.height);
        cell = cropBottomWhiteMargin(cell);
        const ctx = cell.getContext('2d');
        const img = ctx.getImageData(0, 0, cell.width, cell.height);
        matteWhiteBackground(img, { punchInteriorHoles: true, seedBottom: false });
        ctx.putImageData(img, 0, 0);
        const trimmed = trimCanvas(cell, 6);
        // Normalize height to 1080 preserving exact aspect ratio so close-ups are razor sharp!
        const scale = 1080 / trimmed.height;
        const out = createCanvas(Math.round(trimmed.width * scale), 1080);
        const octx = out.getContext('2d');
        octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = 'high';
        octx.drawImage(trimmed, 0, 0, out.width, out.height);
        saveCanvas(out, path.join(OUT_CHAR, outNames[i]));
        charCanvases[names[i]] = out;
        console.log(`WROTE assets/v46/character/${outNames[i]} ${out.width}x${out.height}`);
      }
    }
  }

  // 7. V17 3-pose sheet -> dial, profile, brace
  {
    const src = path.join(BRAIN, 'xiaochu_pose_atlas_v18_2dmv_1797496151726.jpg');
    if (existsSync(src)) {
      const im = await loadImage(src);
      const full = createCanvas(im.width, im.height);
      full.getContext('2d').drawImage(im, 0, 0);
      const splits = findThreeColumnSplits(full.getContext('2d').getImageData(0, 0, im.width, im.height));
      const names = ['v17Dial', 'v17Profile', 'v17Brace'];
      const outNames = ['v17-dial.png', 'v17-profile.png', 'v17-brace.png'];
      for (let i = 0; i < 3; i++) {
        const [x0, x1] = splits[i];
        const cw = x1 - x0;
        let cell = createCanvas(cw, im.height);
        cell.getContext('2d').drawImage(im, x0, 0, cw, im.height, 0, 0, cw, im.height);
        cell = cropBottomWhiteMargin(cell);
        const ctx = cell.getContext('2d');
        const img = ctx.getImageData(0, 0, cell.width, cell.height);
        matteWhiteBackground(img, { punchInteriorHoles: true, seedBottom: false });
        ctx.putImageData(img, 0, 0);
        const trimmed = trimCanvas(cell, 6);
        const scale = 1080 / trimmed.height;
        const out = createCanvas(Math.round(trimmed.width * scale), 1080);
        const octx = out.getContext('2d');
        octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = 'high';
        octx.drawImage(trimmed, 0, 0, out.width, out.height);
        saveCanvas(out, path.join(OUT_CHAR, outNames[i]));
        charCanvases[names[i]] = out;
        console.log(`WROTE assets/v46/character/${outNames[i]} ${out.width}x${out.height}`);
      }
    }
  }

  // 8. Key CGs (1920x1080 PNG)
  const cgSources = [
    ['key-climax.png', 'xiaochu_heat_abnormal_climax_kv_v2_1797496252077.jpg'],
    ['key-memory.png', process.env.V46_MEMORY_CG || ''],
    ['key-finale.png', process.env.V46_FINALE_CG || ''],
  ];
  for (const [outName, srcName] of cgSources) {
    if (!srcName) continue;
    const p = path.isAbsolute(srcName) ? srcName : path.join(BRAIN, srcName);
    await processOpaque(p, path.join(OUT_CG, outName), 1920, 1080);
  }

  // 9. Props (transparent PNG cutouts)
  const flowerSrc = path.join(BRAIN, 'memory_light_flower_1797496414737.jpg');
  const flowerCanvas = await processSingleCutout(
    flowerSrc,
    path.join(OUT_PROPS, 'light-flower.png'),
    { trim: true, pad: 16, punchInteriorHoles: false },
  );
  if (flowerCanvas) charCanvases['prop:flower'] = flowerCanvas;

  // 10. Precompute V46 pop-manga FX assets for all character keys
  const fxModes = ['ink', 'mono', 'negative', 'soft'];
  const charOnlyKeys = Object.keys(charCanvases).filter(k => !k.startsWith('prop:'));
  for (const key of charOnlyKeys) {
    const canvas = charCanvases[key];
    if (!canvas) continue;
    for (const mode of fxModes) {
      const fx = buildFxVariant(canvas, mode);
      saveCanvas(fx, path.join(OUT_FX, `${key}-${mode}.png`));
    }
  }
  console.log(`Generated ${charOnlyKeys.length * fxModes.length} V46 FX PNGs`);

  // 10b. QA sheet for V46 pop-manga FX (sample 4 poses x 4 modes)
  {
    const sampleKeys = ['full', 'fear', 'v16Reach', 'eyes'].filter(k => charCanvases[k]);
    const cw = 360, ch = 360;
    const fxQa = createCanvas(fxModes.length * cw, sampleKeys.length * ch);
    const fctx = fxQa.getContext('2d');
    fctx.fillStyle = '#12182B';
    fctx.fillRect(0, 0, fxQa.width, fxQa.height);
    for (let r = 0; r < sampleKeys.length; r++) {
      for (let c = 0; c < fxModes.length; c++) {
        const im = await loadImage(path.join(OUT_FX, `${sampleKeys[r]}-${fxModes[c]}.png`));
        const s = Math.min((cw - 24) / im.width, (ch - 44) / im.height);
        const dw = Math.round(im.width * s), dh = Math.round(im.height * s);
        fctx.drawImage(im, c * cw + Math.round((cw - dw) / 2), r * ch + 32 + Math.round((ch - 40 - dh) / 2), dw, dh);
        fctx.fillStyle = '#8EF0C4';
        fctx.font = '700 16px Consolas, monospace';
        fctx.fillText(`${sampleKeys[r]} · ${fxModes[c]}`, c * cw + 12, r * ch + 22);
      }
    }
    saveCanvas(fxQa, path.join(OUT_QA, 'qa-fx.png'));
    console.log('WROTE work/v46/qa-fx.png');
  }

  // 11. Build dark-navy QA contact sheet so we can visually verify zero halos & zero trapped holes!
  const keys = Object.keys(charCanvases).filter(k => charCanvases[k]);
  const cols = 4, cellW = 420, cellH = 420;
  const rows = Math.ceil(keys.length / cols);
  const qa = createCanvas(cols * cellW, rows * cellH);
  const qctx = qa.getContext('2d');
  qctx.fillStyle = '#12182B';
  qctx.fillRect(0, 0, qa.width, qa.height);
  // Subtle crimson stripe behind cutouts to reveal any semi-transparent haze or white fringe immediately
  qctx.fillStyle = '#EF334D';
  for (let r = 0; r < rows; r++) qctx.fillRect(0, r * cellH + cellH * 0.45, qa.width, 32);
  keys.forEach((k, idx) => {
    const col = idx % cols, row = Math.floor(idx / cols);
    const im = charCanvases[k];
    const s = Math.min((cellW - 30) / im.width, (cellH - 50) / im.height);
    const dw = Math.round(im.width * s), dh = Math.round(im.height * s);
    qctx.drawImage(im, col * cellW + Math.round((cellW - dw) / 2), row * cellH + 34 + Math.round((cellH - 44 - dh) / 2), dw, dh);
    qctx.fillStyle = '#8EF0C4';
    qctx.font = '700 18px Consolas, monospace';
    qctx.fillText(`${k} (${im.width}x${im.height})`, col * cellW + 14, row * cellH + 24);
  });
  saveCanvas(qa, path.join(OUT_QA, 'qa-cutouts.png'));
  console.log('WROTE work/v46/qa-cutouts.png');
}

main().catch(e => { console.error(e); process.exit(1); });
