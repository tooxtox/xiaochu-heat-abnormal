// V38 成片收尾层：按场景段实测的影调表 + 高光柔光 + 暗角 + 颗粒。
//
// 三条硬约束：
//   1. 纯时间求值——只读歌曲时间与当前帧自己的像素，不读前一帧、不用 Math.random、不看系统时钟；
//      同一时刻反复渲染得到同一张图（导出器的确定性闸门照常通过）。
//   2. 不改变任何内容层——歌词、崩坏后期、转场都画完之后才执行，只改影调与质感。
//   3. 影调参数来自 data/v38_grade.json（由 tools/v38_tone_table.mjs 实测生成），
//      不在渲染时做逐帧自动曝光，避免镜头内亮度抽动。
//
// 影调模型（每通道一条 256 项查找表）：
//   out = gain * v^(1/gamma) + (lift + shadowTint) * (1-v)^2 + highlightTint * v^2
//   gamma > 1 抬中间调（机房段过暗），gamma < 1 压中间调（记忆段过曝），
//   gain 收白场，lift 抬黑场但保留高光。

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export const NEUTRAL_TONE = Object.freeze({ lift: 0, gamma: 1, gain: 1, sat: 1 });
export const DEFAULT_FINISH = Object.freeze({ bloom: 0.11, vignette: 0.2, grain: 0.05 });

// 整数雪崩哈希：同一 (a,b) 永远得到同一个 32 位整数。
function hashInt(a, b) {
  let h = (Math.floor(a) | 0) ^ Math.imul(Math.floor(b) | 0, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

const scratchCache = new Map();
function scratch(resources, key, width, height) {
  const slot = `${key}@${width}x${height}`;
  let canvas = scratchCache.get(slot);
  if (!canvas) {
    canvas = resources.makeCanvas(width, height);
    scratchCache.set(slot, canvas);
    // 尺寸进键；画布一旦创建就不再改尺寸（改 canvas.width 会换一条重采样路径）。
    while (scratchCache.size > 40) scratchCache.delete(scratchCache.keys().next().value);
  }
  return canvas;
}

function reset(ctx, width, height) {
  if (ctx.reset) ctx.reset(); else ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
}

// 当前时间落在哪个场景段（data.cues.scenes 的起点即段起点）。
export function segmentAt(t, data) {
  const scenes = data.cues?.scenes || [];
  let current = null;
  for (const scene of scenes) {
    if (t >= scene.start) current = scene; else break;
  }
  return current;
}

export function segmentKey(scene) {
  return scene ? scene.start.toFixed(3) : null;
}

// 取出这一帧的影调与收尾参数。paper（白底线稿蒙太奇）与 flash（线稿闪光）不做影调，
// 只保留减半的暗角与颗粒，避免把干净的线稿压灰。
export function gradeAt(t, data, flags = {}) {
  const table = data.v38Grade?.segments || null;
  const scene = segmentAt(t, data);
  const entry = (table && scene && table[segmentKey(scene)]) || null;
  const finish = { ...DEFAULT_FINISH, ...(entry?.finish || {}) };
  let tone = entry?.tone ? { ...NEUTRAL_TONE, ...entry.tone } : null;
  if (flags.paper || flags.flash) {
    tone = null;
    finish.bloom = 0;
    finish.vignette *= 0.5;
    finish.grain *= 0.7;
  }
  if (data.v38GradeOff) return null;
  return { scene, look: entry?.look || 'default', tone, finish };
}

export function buildLUTs(tone) {
  const lift = tone.lift || 0, gamma = tone.gamma || 1, gain = tone.gain ?? 1;
  const shadows = tone.shadows || null, highlights = tone.highlights || null;
  const luts = [new Uint8Array(256), new Uint8Array(256), new Uint8Array(256)];
  for (let ch = 0; ch < 3; ch++) {
    const sh = shadows ? shadows[ch] : 0, hi = highlights ? highlights[ch] : 0;
    for (let i = 0; i < 256; i++) {
      const v = i / 255, inv = (1 - v) * (1 - v);
      const o = gain * Math.pow(v, 1 / gamma) + (lift + sh) * inv + hi * v * v;
      luts[ch][i] = Math.max(0, Math.min(255, Math.round(o * 255)));
    }
  }
  return luts;
}

function isNeutral(tone) {
  return !tone || (Math.abs(tone.gamma - 1) < 1e-3 && Math.abs((tone.gain ?? 1) - 1) < 1e-3 &&
    Math.abs(tone.lift || 0) < 1e-4 && Math.abs((tone.sat ?? 1) - 1) < 1e-3 &&
    !tone.shadows && !tone.highlights);
}

// 逐像素影调：只改 RGB，alpha 保持不透明。
//
// 影调在独立草稿画布上做，不在主画布上 getImageData / putImageData：对主画布调用
// putImageData 会让 Chrome 把这块画布切到另一条光栅化路径，之后同一帧的抗锯齿边缘会
// 出现 ±1 的差别——同一时刻在不同渲染历史下就不再逐像素一致。草稿画布用
// willReadFrequently 创建，CPU 光栅化与主画布的 GPU 光栅化互不影响。
function applyTone(c, resources, width, height, tone) {
  const [lr, lg, lb] = buildLUTs(tone);
  const sat = tone.sat ?? 1;
  const buffer = toneCanvas(resources, width, height), bc = buffer.getContext('2d', { willReadFrequently: true });
  reset(bc, width, height);
  bc.drawImage(c.canvas, 0, 0);
  const image = bc.getImageData(0, 0, width, height), d = image.data;
  if (Math.abs(sat - 1) < 1e-3) {
    for (let i = 0, n = d.length; i < n; i += 4) { d[i] = lr[d[i]]; d[i + 1] = lg[d[i + 1]]; d[i + 2] = lb[d[i + 2]]; }
  } else {
    for (let i = 0, n = d.length; i < n; i += 4) {
      const r = lr[d[i]], g = lg[d[i + 1]], b = lb[d[i + 2]];
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      d[i] = l + (r - l) * sat; d[i + 1] = l + (g - l) * sat; d[i + 2] = l + (b - l) * sat;
    }
  }
  bc.putImageData(image, 0, 0);
  c.drawImage(buffer, 0, 0);
}

const toneCache = new Map();
function toneCanvas(resources, width, height) {
  const slot = `tone@${width}x${height}`;
  let canvas = toneCache.get(slot);
  if (!canvas) { canvas = resources.makeCanvas(width, height); toneCache.set(slot, canvas); }
  while (toneCache.size > 4) toneCache.delete(toneCache.keys().next().value);
  return canvas;
}

// 高光柔光：把画面缩小后自乘（v² 隔离高光），再缩小一次得到模糊，最后用 lighter 叠回。
// 不依赖 ctx.filter，两套引擎（浏览器与 @napi-rs/canvas）行为一致。
function applyBloom(c, resources, width, height, strength) {
  const w4 = Math.max(8, Math.round(width / 4)), h4 = Math.max(8, Math.round(height / 4));
  const w8 = Math.max(4, Math.round(w4 / 2)), h8 = Math.max(4, Math.round(h4 / 2));
  const a = scratch(resources, 'bloomA', w4, h4), ac = a.getContext('2d');
  const b = scratch(resources, 'bloomB', w4, h4), bc = b.getContext('2d');
  const d = scratch(resources, 'bloomC', w8, h8), dc = d.getContext('2d');
  const source = c.canvas || c; // 传入的是 2D 上下文，drawImage 需要画布元素
  reset(ac, w4, h4); ac.drawImage(source, 0, 0, w4, h4);
  reset(bc, w4, h4); bc.drawImage(a, 0, 0);
  bc.globalCompositeOperation = 'multiply'; bc.drawImage(a, 0, 0); bc.globalCompositeOperation = 'source-over';
  reset(dc, w8, h8); dc.drawImage(b, 0, 0, w8, h8);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = strength;
  c.drawImage(d, 0, 0, width, height);
  c.restore();
}

const vignetteCache = new Map();
function vignetteCanvas(resources, width, height, strength) {
  const slot = `vig@${width}x${height}@${Math.round(strength * 100)}`;
  let canvas = vignetteCache.get(slot);
  if (!canvas) {
    canvas = resources.makeCanvas(width, height);
    const vc = canvas.getContext('2d');
    reset(vc, width, height);
    const r0 = Math.min(width, height) * 0.34, r1 = Math.hypot(width, height) * 0.62;
    const g = vc.createRadialGradient(width / 2, height / 2, r0, width / 2, height / 2, r1);
    g.addColorStop(0, 'rgba(4,6,12,0)');
    g.addColorStop(0.55, `rgba(4,6,12,${(strength * 0.34).toFixed(4)})`);
    g.addColorStop(1, `rgba(4,6,12,${strength.toFixed(4)})`);
    vc.fillStyle = g; vc.fillRect(0, 0, width, height);
    vignetteCache.set(slot, canvas);
    while (vignetteCache.size > 6) vignetteCache.delete(vignetteCache.keys().next().value);
  }
  return canvas;
}

let grainBank = null;
function grainTiles(resources) {
  if (grainBank) return grainBank;
  grainBank = [];
  for (let k = 0; k < 4; k++) {
    const tile = resources.makeCanvas(256, 256), tc = tile.getContext('2d');
    const image = tc.createImageData(256, 256), d = image.data;
    for (let i = 0; i < 256 * 256; i++) {
      // 以 128 为中心的灰度噪声；overlay 混合时 128 是中性值。
      const n = (hashInt(i, 97 + k * 13) & 63) - 32;
      const v = 128 + Math.round(n * 0.9);
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    tc.putImageData(image, 0, 0);
    grainBank.push(tile);
  }
  return grainBank;
}

// 颗粒：30Hz 换一次相位（60fps 下每两帧换一次，观感更接近胶片而不是噪点闪烁）。
function applyGrain(c, resources, width, height, strength, t) {
  const tiles = grainTiles(resources);
  const frame = Math.floor(t * 30 + 1e-6);
  const tile = tiles[hashInt(frame, 11) % tiles.length];
  const ox = hashInt(frame, 23) % 256, oy = hashInt(frame, 37) % 256;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'overlay'; c.globalAlpha = strength;
  c.translate(-ox, -oy);
  c.fillStyle = c.createPattern(tile, 'repeat');
  c.fillRect(ox, oy, width, height);
  c.restore();
}

// 在所有内容层之后调用。flags: { paper, flash }
export function finishFrame(c, t, data, resources, width, height, flags = {}) {
  const grade = gradeAt(t, data, flags);
  if (!grade) return null;
  const { tone, finish } = grade;
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  if (!isNeutral(tone)) applyTone(c, resources, width, height, tone);
  if (finish.bloom > 0) applyBloom(c, resources, width, height, finish.bloom);
  if (finish.vignette > 0) c.drawImage(vignetteCanvas(resources, width, height, finish.vignette), 0, 0);
  if (finish.grain > 0) applyGrain(c, resources, width, height, finish.grain, t);
  c.restore();
  return grade;
}

export { clamp };
