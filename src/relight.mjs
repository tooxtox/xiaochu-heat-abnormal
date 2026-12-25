// 人物与插镜的场景光整合：主光渐变、边缘轮廓光、环境光包裹（light wrap）与落地压暗。
//
// 为什么需要：角色是透明底立绘，直接贴进场景会像一张贴纸。这里在角色自己的缓存画布上
// （不碰主画布）做四件事，全部只依赖当前帧：
//   1. 主光渐变      —— 朝光一侧叠 key 色，背光一侧压 shadow 色（沿用 V18 的 STAGE_LIGHT）。
//   2. 轮廓光        —— 取角色 alpha 与「朝光方向平移后的 alpha」的差集，得到朝光侧的一条边，
//                       填 key 色后用 lighter 叠回去；再叠一条更宽更淡的边做衰减。
//   3. 环境光包裹    —— 把角色身后的背景缩小成 32×32（天然模糊），只保留在角色两侧边缘带里，
//                       让背景色「溢」到角色边缘上。
//   4. 落地压暗      —— 底部一段纵向渐变，把脚压进地面。
// 纯时间求值：只读当前帧像素，不读前一帧、不用 Math.random。

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

const scratchCache = new Map();
export function scratchCanvas(resources, key, width, height) {
  const slot = `${key}@${width}x${height}`;
  let canvas = scratchCache.get(slot);
  if (!canvas) {
    canvas = resources.makeCanvas(width, height);
    scratchCache.set(slot, canvas);
    // 尺寸进键；画布一旦创建就不再改尺寸（改 canvas.width 会换一条重采样路径）。
    while (scratchCache.size > 24) scratchCache.delete(scratchCache.keys().next().value);
  }
  return canvas;
}

function reset(ctx, width, height) {
  if (ctx.reset) ctx.reset(); else ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function hexToRgb(hex) {
  const h = String(hex).replace('#', '');
  const n = h.length === 3 ? h.split('').map(x => x + x).join('') : h;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}
function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }

// local：缓存画布的 2D 上下文（角色已经画在里面）；canvas：缓存画布本身。
// opts: { width, height, raster, artWidth, pad, light, left, mono, rim, wrap, ground, wrapSource, resources }
export function relight(local, canvas, opts) {
  const { width, height, raster = 1, artWidth = width / raster, pad = 0, light, left, mono = false, pop = false, film25 = false, resources } = opts;
  const rim = opts.rim ?? 0.5, wrap = opts.wrap ?? 0.2, ground = opts.ground ?? 0;
  const keyColor = mono ? '#D1D1D1' : light.key, bounce = mono ? '#5B5B5B' : light.bounce, shadow = mono ? '#171717' : light.shadow;
  local.save();
  local.setTransform(1, 0, 0, 1, 0, 0);

  if (film25 && !mono) {
    // V47 25-ji × 熱異常 atmospheric character integration: delicate directional shade + subtle
    // ambient veil so Xiaochu's pale celadon/ivory palette melts organically into each 3D venue.
    const g = local.createLinearGradient(left ? pad * raster : width - pad * raster, 0, left ? width - pad * raster : pad * raster, 0);
    g.addColorStop(0, rgba(keyColor, 0.20));
    g.addColorStop(0.44, 'rgba(255,255,255,0)');
    g.addColorStop(0.74, rgba(bounce, 0.14));
    g.addColorStop(1, rgba(shadow, 0.34));
    local.globalCompositeOperation = 'source-atop';
    local.fillStyle = g;
    local.fillRect(0, 0, width, height);
    local.fillStyle = rgba(shadow, 0.08);
    local.fillRect(0, 0, width, height);
  } else if (pop && !mono) {
    // V46 Pop-Anime Cel Relighting: crisp colored multiply shadow + clean bright anime key tint
    // so bold dark-indigo ink and luminous mint/ivory stay razor sharp without grey washout!
    const g = local.createLinearGradient(left ? pad * raster : width - pad * raster, 0, left ? width - pad * raster : pad * raster, 0);
    g.addColorStop(0, rgba(keyColor, 0.16));
    g.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.addColorStop(0.75, rgba(bounce, 0.12));
    g.addColorStop(1, rgba(shadow, 0.26));
    local.globalCompositeOperation = 'source-atop';
    local.fillStyle = g;
    local.fillRect(0, 0, width, height);
  } else {
    // 1. 主光渐变（沿用原有做法：横向 key → bounce → shadow）。
    const g = local.createLinearGradient(left ? pad * raster : width - pad * raster, 0, left ? width - pad * raster : pad * raster, 0);
    g.addColorStop(0, rgba(keyColor, .30)); g.addColorStop(.39, rgba(keyColor, .025));
    g.addColorStop(.67, rgba(bounce, .145)); g.addColorStop(1, rgba(shadow, .34));
    local.globalCompositeOperation = 'source-atop'; local.fillStyle = g; local.fillRect(0, 0, width, height);
  }

  // 4. 落地压暗：只压脚下一段，角色因此「站」在地上而不是浮着。
  if (ground > 0) {
    const v = local.createLinearGradient(0, height * .58, 0, height);
    v.addColorStop(0, rgba(shadow, 0)); v.addColorStop(1, rgba(shadow, ground));
    local.fillStyle = v; local.fillRect(0, height * .58, width, height * .42);
  }
  local.globalCompositeOperation = 'source-over';

  // 2. 轮廓光：alpha 减去朝光方向平移后的 alpha = 朝光侧的边。
  if (rim > 0) {
    const dir = left ? 1 : -1;
    const tmp = scratchCanvas(resources, 'rim', width, height), tctx = tmp.getContext('2d');
    const shift = Math.max(3, Math.round(height * (pop ? .0055 : .0075)));
    const passes = pop ? [[1, rim * 1.15]] : [[1, rim], [2.6, rim * .42]];
    for (const [scale, strength] of passes) {
      reset(tctx, width, height);
      tctx.drawImage(canvas, 0, 0);
      tctx.globalCompositeOperation = 'destination-out';
      // 光从左上/右上打下来：横向平移为主，纵向也带一点，让头顶与肩线都有边。
      tctx.drawImage(canvas, dir * shift * scale, shift * .55 * scale);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = keyColor; tctx.fillRect(0, 0, width, height);
      local.globalCompositeOperation = 'lighter'; local.globalAlpha = clamp(strength, 0, 1);
      local.drawImage(tmp, 0, 0);
    }
    local.globalAlpha = 1; local.globalCompositeOperation = 'source-over';
  }

  // 3. 环境光包裹：把身后的背景缩小（天然模糊）后只留在两侧边缘带里。
  const src = opts.wrapSource;
  if (wrap > 0 && src && src.canvas && src.sw > 2 && src.sh > 2) {
    const bg = scratchCanvas(resources, 'wrapBg', 32, 32), bctx = bg.getContext('2d');
    reset(bctx, 32, 32);
    bctx.drawImage(src.canvas, src.sx, src.sy, src.sw, src.sh, 0, 0, 32, 32);
    const band = scratchCanvas(resources, 'wrapBand', width, height), wctx = band.getContext('2d');
    const s = Math.max(6, Math.round(height * .022));
    reset(wctx, width, height);
    wctx.drawImage(canvas, 0, 0);
    wctx.globalCompositeOperation = 'destination-out';
    wctx.drawImage(canvas, s, 0); wctx.drawImage(canvas, -s, 0);
    wctx.globalCompositeOperation = 'source-in';
    wctx.drawImage(bg, 0, 0, width, height);
    local.globalCompositeOperation = 'lighter'; local.globalAlpha = clamp(wrap, 0, 1);
    local.drawImage(band, 0, 0);
    local.globalAlpha = 1; local.globalCompositeOperation = 'source-over';
  }
  local.restore();
}

// 插镜（手、眼）用：把一张图先画进缓存画布，打光后再贴回主画布。
// args 与 drawGradedImage 相同：4 项 [dx, dy, dw, dh] 或 8 项 [sx, sy, sw, sh, dx, dy, dw, dh]。
export function drawRelitImage(c, resources, key, args, light, opts = {}) {
  const original = resources[key];
  const { drawGradedImage } = opts;
  if (!original || !light || !resources.makeCanvas || !drawGradedImage) { drawGradedImage(c, resources, key, args); return; }
  const cropped = args.length >= 8;
  const sx = cropped ? args[0] : 0, sy = cropped ? args[1] : 0;
  const sw = cropped ? args[2] : original.width, sh = cropped ? args[3] : original.height;
  const dx = cropped ? args[4] : args[0], dy = cropped ? args[5] : args[1];
  const dw = cropped ? args[6] : args[2], dh = cropped ? args[7] : args[3];
  const m = c.getTransform(), raster = clamp(Math.hypot(m.a, m.b), .25, 1);
  const pad = 24;
  const w = Math.ceil((dw + pad * 2) * raster), h = Math.ceil((dh + pad * 2) * raster);
  const canvas = scratchCanvas(resources, `relit:${key}`, w, h), local = canvas.getContext('2d');
  reset(local, w, h);
  local.scale(raster, raster); local.translate(pad, pad);
  drawGradedImage(local, resources, key, [sx, sy, sw, sh, 0, 0, dw, dh]);
  const cx = m.a * (dx + dw / 2) + m.c * (dy + dh / 2) + m.e, cy = m.b * (dx + dw / 2) + m.d * (dy + dh / 2) + m.f;
  const scale = Math.hypot(m.a, m.b);
  const tone = resources.fxOverride?.style || resources.fx?.mode;
  relight(local, canvas, {
    width: w, height: h, raster, artWidth: dw, pad: pad * raster, light,
    left: cx > light.sourceX, mono: ['mono', 'ink', 'print', 'fade'].includes(tone),
    pop: Boolean(resources.v46),
    film25: Boolean(resources.v47),
    rim: opts.rim ?? 0.5, wrap: resources.v46 ? 0.12 : resources.v47 ? 0.24 : (opts.wrap ?? 0.2), ground: 0, resources,
    wrapSource: { canvas: c.canvas, sx: cx - dw * scale / 2, sy: cy - dh * scale / 2, sw: dw * scale, sh: dh * scale },
  });
  c.save();
  c.drawImage(canvas, dx - pad, dy - pad, w / raster, h / raster);
  c.restore();
}
