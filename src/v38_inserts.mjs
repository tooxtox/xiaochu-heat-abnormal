// V38 插镜：眼部与手部。
//
// 相对 V37 的三点变化：
//   1. 插镜不再是一张贴纸：先画进缓存画布，用场景主光做轮廓光与环境光包裹（src/relight.mjs）。
//   2. 手部插镜有了真实空间：记忆段是窗光房间（与 film.mjs 的 memoryRoom 同一套语言），
//      暗场是观测甲板（地平线、远处吸积环、体积光、浮尘），不再是纯黑加几个圆。
//   3. 终章连续插镜不再重复同一构图：按镜头号确定性地区分取景（全景 / 指尖 / 袖口）
//      与运动（推 / 拉 / 横移）。
// 纯时间求值：只依赖歌曲时间与镜头表，不读前一帧、不用 Math.random。
import { palette } from './palette.mjs';
import { drawGradedImage } from './character_fx.mjs';
import { drawRelitImage } from './relight.mjs';
import { STAGE_LIGHT } from './stage_light.mjs';
import { dustMotes, volumeBeam, floatingRubble } from './scene_layers.mjs';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const fract = x => x - Math.floor(x);
const hash = n => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
function alpha(hex, a) {
  const h = String(hex).replace('#', '');
  const n = h.length === 3 ? h.split('').map(x => x + x).join('') : h;
  return `rgba(${parseInt(n.slice(0, 2), 16)},${parseInt(n.slice(2, 4), 16)},${parseInt(n.slice(4, 6), 16)},${a})`;
}
function path(c, points, color, fill = false, w = 1) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  if (fill) { c.closePath(); c.fillStyle = color; c.fill(); } else { c.strokeStyle = color; c.lineWidth = w; c.stroke(); }
}
function line(c, x, y, X, Y, color, w = 1) { path(c, [[x, y], [X, Y]], color, false, w); }
function circle(c, x, y, r, color, w = 1) { c.beginPath(); c.arc(x, y, Math.max(.01, r), 0, TAU); c.strokeStyle = color; c.lineWidth = w; c.stroke(); }
function arc(c, x, y, r, start, length, color, width = 1) { c.beginPath(); c.arc(x, y, Math.max(.01, r), start, start + length); c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
function label(c, s, x, y, size = 18, color = palette.mint) {
  c.font = `${size}px ${/[^\x00-\x7F]/.test(s) ? '"Noto Serif JP",serif' : 'Consolas,monospace'}`;
  c.fillStyle = color; c.fillText(s, x, y);
}

// 记忆段的窗光房间：暖白墙、斜切进来的窗光、百叶影、浮尘与一条窗台。
// 与 film.mjs 的 memoryRoom 用同一套颜色，手因此像在同一个房间里。
function memoryBackdrop(c, t) {
  const g = c.createLinearGradient(0, 0, 1920, 1080);
  g.addColorStop(0, '#F3F1E7'); g.addColorStop(.5, '#E7E9DE'); g.addColorStop(1, '#CDD0C2');
  c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
  // 窗光从右上角斜切进来
  c.save();
  const wash = c.createLinearGradient(1620, 40, 360, 1040);
  wash.addColorStop(0, alpha('#FFF6E2', .66)); wash.addColorStop(.6, alpha('#FFF6E2', .28)); wash.addColorStop(1, alpha('#FFF6E2', 0));
  c.fillStyle = wash;
  c.beginPath(); c.moveTo(1180, 0); c.lineTo(1920, 0); c.lineTo(1920, 430); c.lineTo(540, 1080); c.lineTo(-120, 1080); c.lineTo(-120, 690); c.closePath(); c.fill();
  c.restore();
  // 百叶影：只落在上半部，越往下越淡
  c.save();
  for (let i = 0; i < 12; i++) {
    const y = -250 + i * 74;
    c.globalAlpha = .105 - i * .006; c.fillStyle = '#8E8877';
    c.beginPath(); c.moveTo(-120, y); c.lineTo(1920, y - 520); c.lineTo(1920, y - 476); c.lineTo(-120, y + 44); c.closePath(); c.fill();
  }
  c.restore();
  // 窗框的竖挺与横档投在墙上的影子
  c.save(); c.globalAlpha = .10; c.fillStyle = '#7E786A';
  c.fillRect(1496, 0, 30, 1080);
  c.beginPath(); c.moveTo(-120, 560); c.lineTo(1920, 300); c.lineTo(1920, 336); c.lineTo(-120, 598); c.closePath(); c.fill();
  c.restore();
  // 浮尘只在光里
  dustMotes(c, t, { count: 80, color: '#FFFDF4', area: [240, 60, 1560, 820] });
  // 窗台：给手一个落点
  c.save();
  c.fillStyle = '#C4B9A2'; c.beginPath(); c.moveTo(0, 1080); c.lineTo(0, 934); c.lineTo(1920, 884); c.lineTo(1920, 1080); c.closePath(); c.fill();
  c.fillStyle = '#DCD2BC'; c.beginPath(); c.moveTo(0, 934); c.lineTo(1920, 884); c.lineTo(1920, 910); c.lineTo(0, 962); c.closePath(); c.fill();
  c.restore();
}

// 暗场的观测甲板：地平线、地面网格、远处的吸积环与一束体积光。
function deckBackdrop(c, t, color, light) {
  const g = c.createLinearGradient(0, 0, 0, 1080);
  g.addColorStop(0, '#04080D'); g.addColorStop(.58, '#0A151D'); g.addColorStop(1, '#04070B');
  c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
  // 远处的黑星与吸积环：手对着一个天体，而不是虚空
  const cx = 640, cy = 392;
  c.save(); c.translate(cx, cy); c.rotate(-.32 + Math.sin(t * .031) * .05);
  for (let i = 0; i < 5; i++) {
    const r = 250 + i * 48;
    c.globalAlpha = .17 - i * .026; c.strokeStyle = color; c.lineWidth = 2 + i * 1.4;
    c.beginPath(); c.ellipse(0, 0, r * 1.5, r * .3, 0, 0, TAU); c.stroke();
  }
  c.restore();
  c.save(); c.fillStyle = '#020408'; c.beginPath(); c.arc(cx, cy, 120, 0, TAU); c.fill();
  c.strokeStyle = alpha(color, .6); c.lineWidth = 2; c.stroke();
  c.globalAlpha = .5; c.strokeStyle = alpha(color, .35); c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, 146, 0, TAU); c.stroke();
  c.restore();
  // 地面：透视网格 + 地平线高光
  c.save(); c.strokeStyle = alpha(color, .11); c.lineWidth = 1;
  for (let i = 0; i < 15; i++) { const x = i * 160 - 160; c.beginPath(); c.moveTo(960 + (x - 960) * .16, 702); c.lineTo(x, 1080); c.stroke(); }
  for (let j = 0; j < 6; j++) { const z = (j + 1) / 7, y = 702 + z * z * 378; c.beginPath(); c.moveTo(0, y); c.lineTo(1920, y); c.stroke(); }
  c.restore();
  c.save(); const hz = c.createLinearGradient(0, 664, 0, 724);
  hz.addColorStop(0, alpha(color, 0)); hz.addColorStop(.5, alpha(color, .24)); hz.addColorStop(1, alpha(color, 0));
  c.fillStyle = hz; c.fillRect(0, 664, 1920, 60); c.restore();
  // 体积光从主光一侧打下来
  volumeBeam(c, t, { x: light.sourceX, y: -60, angle: light.sourceX < 960 ? .30 : -.30, spread: 320, length: 1180, color: light.key, strength: .17 });
  floatingRubble(c, t, { count: 9, seed: 17, fill: '#0A1116', rim: color, x0: 60, x1: 1860, y0: 110, y1: 690, opacity: .5 });
  dustMotes(c, t, { count: 60, color: light.key, area: [0, 0, 1920, 760] });
}

// 四种取景：整幅 / 左眼偏上 / 右眼偏上 / 左眼特写。
// 裁切宽度不小于 960：原图 1672 宽，放大超过 2.2 倍后线条会明显发虚。
const EYE_CROPS = [[0, 0, 1672, 941], [60, 240, 1120, 630], [500, 150, 1120, 630], [0, 320, 960, 540]];
const EYE_MAX_UPSCALE = 2.2;

export function eyeInsertV38(c, t, resources, scene, shot, color, urbanBackdrop = false) {
  const im = resources.eyes || resources.fear; if (!im) return;
  const p = clamp((t - shot.start) / (shot.end - shot.start)), q = smooth(p);
  const light = STAGE_LIGHT[scene.id] || STAGE_LIGHT[5];
  c.save();
  c.fillStyle = urbanBackdrop ? '#090C1360' : palette.black; c.fillRect(0, 0, 1920, 1080);
  const [sx, sy, sw, sh] = EYE_CROPS[shot.id % 4], dir = shot.id % 2 ? 1 : -1, motion = (shot.id + (shot.id >> 2)) % 4;
  // 四种运动：推近 / 拉远 / 横移 / 缓慢滚转。z 被放大倍率封顶，特写不再糊成一片。
  let z = 1.16, px = 0, py = 0, roll = 0;
  if (motion === 0) { z = 1.12 + q * .2; px = dir * (q - .5) * 120; py = (q - .5) * 40; }
  else if (motion === 1) { z = 1.34 - q * .2; px = dir * (q - .5) * 60; }
  else if (motion === 2) { z = 1.2; px = dir * (q - .5) * 320; py = (q - .5) * 30; }
  else { z = 1.16 + q * .1; py = (q - .5) * 30; roll = (q - .5) * .09 * dir; }
  z = Math.min(z, EYE_MAX_UPSCALE * sw / 1920);
  if (resources.iris61) {
    const mx = Math.max(0, (z-1)*960 - Math.abs(roll)*540 - 6);
    const my = Math.max(0, (z-1)*540 - Math.abs(roll)*960 - 2);
    px = clamp(px, -mx, mx);
    py = clamp(py, -my, my);
  }
  c.translate(960 + px + Math.sin(t * .7) * 4, 540 + py); c.rotate(roll); c.scale(z, z);
  // 终章里每三个眼部镜头换一个负片处理，避免同一张图连续出现
  const negative = scene.id >= 8 && shot.id % 3 === 0;
  const previousFx = resources.fx;
  if (negative) resources.fx = { mode: 'blueprint', amount: 1, pulse: 0, t };
  const key = resources.eyes ? 'eyes' : 'fear';
  drawRelitImage(c, resources, key, [sx, sy, sw, sh, -960, -540, 1920, 1080], light, { drawGradedImage, rim: .42, wrap: .18 });
  if (key === 'eyes') resources.iris61?.(c,sx,sy,sw,sh,negative?'eye-negative':'eye-color');
  resources.fx = previousFx;
  if (!resources.iris61 && scene.id >= 5 && !resources.v46 && !resources.v47) for (const [ix, iy] of [[447, 590], [1236, 468]]) {
    if (ix < sx || ix > sx + sw || iy < sy || iy > sy + sh) continue;
    const x = (ix - sx) / sw * 1920 - 960, y = (iy - sy) / sh * 1080 - 540, r = 32 * 1672 / sw, grow = (scene.id >= 8 ? 1.3 : .9) * (1 + .16 * Math.sin(q * Math.PI));
    c.save(); c.beginPath(); c.ellipse(x, y, r * 2.5, r * 2.5, 0, 0, TAU); c.clip(); c.fillStyle = '#090C13CC'; c.beginPath(); c.arc(x, y, r * grow, 0, TAU); c.fill();
    c.globalAlpha = .72; circle(c, x, y, r * grow + 10, color, 1); arc(c, x, y, r * grow + 21, t * .4, Math.PI * .8, color, 1); arc(c, x, y, r * grow + 28, -t * .28, Math.PI * .35, color, .6);
    for (let i = 0; i < 17; i++) { const a = hash(i) * TAU + t * .35, rad = r * (.3 + fract(hash(i + 10) - t * .15) * 1.5); c.globalAlpha = .2 + hash(i + 20) * .55; c.fillStyle = color; c.fillRect(x + Math.cos(a) * rad, y + Math.sin(a) * rad * .7, 1.5, 1.5); }
    c.globalAlpha = .7; c.translate(x, y); c.rotate(t * .18); line(c, -r * 2, 0, r * 2, 0, color, .8); c.restore();
  }
  c.restore();
  if (shot.rhythm?.beatLocked && (scene.id === 8 || scene.id === 9)) {
    const exposure = c.createLinearGradient(0, 0, 1920, 1080);
    exposure.addColorStop(0, '#37121EC4'); exposure.addColorStop(.5, '#2C101D87'); exposure.addColorStop(1, '#521826B3');
    c.fillStyle = exposure; c.fillRect(0, 0, 1920, 1080);
  }
  resources.drawLyricBack?.(c);
  const matte = 28 + q * 45; c.fillStyle = palette.black; c.fillRect(0, 0, 1920, matte); c.fillRect(0, 1080 - matte, 1920, matte);
  const g = c.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, '#090C1380'); g.addColorStop(.2, '#090C1300'); g.addColorStop(.72, '#090C1300'); g.addColorStop(1, '#090C13B0'); c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
  c.save(); c.globalAlpha = .24; const sweep = fract(p * .8 + .1) * 1920; line(c, sweep, matte + 25, sweep, 1080 - matte - 25, color, .8); line(c, 90, 945, 90 + q * 500, 945, color, 1.5); c.restore();
  if (!resources.lyricActive) label(c, scene.id >= 8 ? '瞳の奥で、世界がほどける。' : '観測記録 / OPTICAL MEMORY', 92, 990, 26, scene.id >= 8 ? palette.paper : palette.mint);
}

export function handInsertV38(c, t, resources, scene, shot, color, flower, urbanBackdrop = false) {
  const memory = scene.id === 7, light = STAGE_LIGHT[scene.id] || STAGE_LIGHT[2];
  const p = clamp((t - shot.start) / (shot.end - shot.start)), q = smooth(p);
  c.save();
  if (urbanBackdrop) { c.fillStyle = resources.v47 && memory ? 'rgba(239,234,224,0.28)' : '#090C1352'; c.fillRect(0, 0, 1920, 1080); }
  else if (memory) memoryBackdrop(c, t);
  else deckBackdrop(c, t, color, light);
  resources.drawLyricBack?.(c);
  // 取景：0 全景 / 1 指尖特写 / 2 袖口特写；运动：推 / 拉 / 横移。
  // 有花（记忆段与最后的松手）时保持完整手部与袖口全景，避免裁切指尖或花朵。
  const hasFlower = scene.id === 7 || scene.id === 10;
  const frame = hasFlower ? 0 : (shot.id % 3), motion = (shot.id >> 1) % 3;
  const hand = resources.hand, iw = hand ? hand.width : 1550, ih = hand ? hand.height : 1033;
  const crop = frame === 1 ? [0, 0, iw * .76, ih * .76] : frame === 2 ? [iw * .38, ih * .30, iw * .62, ih * .62] : [0, 0, iw, ih];
  const zoom = hasFlower ? 1.04 + q * .08 : motion === 0 ? .94 + q * .12 : motion === 1 ? 1.08 - q * .12 : 1.0;
  const tx = hasFlower ? 1165 + q * 65 : 1010 + (motion === 2 ? (q - .5) * 150 : q * 110);
  const ty = hasFlower ? 660 - q * 55 : 655 - (motion === 2 ? (q - .5) * 40 : q * 95);
  c.save(); c.translate(tx, ty); c.rotate(-.055 + q * .09 + Math.sin(t * .8) * .008); c.scale(zoom, zoom);
  if (hand) drawRelitImage(c, resources, 'hand', [crop[0], crop[1], crop[2], crop[3], -760, -430, 1550, 1033], light, { drawGradedImage, rim: .46, wrap: .2 });
  else if (resources.full) c.drawImage(resources.full, 300, 390, 170, 210, -600, -200, 900, 1112);
  if (hasFlower) {
    const release = scene.id === 10 ? smooth((p - .12) / .78) : smooth((p - .32) / .68), fx = -320 + release * 180, fy = -300 - release * 260;
    const petalCol = resources.v47 ? (memory ? '#262220' : '#EFECE4') : (memory ? palette.teal : palette.mint);
    flower(c, fx, fy, (memory ? 130 : 85) * (1 - release * .25), t + q * 8, petalCol, .9 * (1 - release * .6));
    for (let i = 0; i < 36; i++) {
      const seed = hash(i), phase = fract(p * .8 + seed), a = seed * TAU + p * 1.5, r = 50 + hash(i + 7) * 90 + release * 200;
      const x = -320 + Math.cos(a) * r + release * (160 + hash(i + 8) * 180), y = -300 + Math.sin(a) * r * .65 - release * (120 + hash(i + 13) * 380);
      c.save(); c.translate(x, y); c.rotate(a + p * 3); c.globalAlpha = Math.sin(phase * Math.PI) * (.25 + release * .4); path(c, [[-2, -6], [4, 0], [-2, 7], [-5, 0]], resources.v47 && i % 5 === 0 ? '#C93622' : petalCol, true); c.restore();
    }
  } else if (frame !== 2) {
    const acquire = smooth(p / .38), r = 90 + Math.sin(t * 1.6) * 5; circle(c, -300, -280, r, color, 2); arc(c, -300, -280, r + 22, t * .7, Math.PI * 1.3, color, 2);
    c.save(); c.globalAlpha = .65; line(c, -500 + acquire * 70, -280, -100 - acquire * 70, -280, color, 1); line(c, -300, -450 + acquire * 65, -300, -110 - acquire * 65, color, 1);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - t * .4; line(c, -300 + Math.cos(a) * 145, -280 + Math.sin(a) * 145, -300 + Math.cos(a) * 164, -280 + Math.sin(a) * 164, color, 1.2); } c.restore();
    for (let i = 0; i < 16; i++) { const f = fract(t * .2 + i / 16), x = -760 + f * 460, y = -460 + f * 180 + Math.sin(f * Math.PI) * 90; c.save(); c.globalAlpha = Math.sin(f * Math.PI) * .65; c.fillStyle = color; c.fillRect(x, y, 3, 3); line(c, x - 12, y - 7, x, y, color, .6); c.restore(); }
    label(c, scene.id === 4 ? 'DELETE / RETRY' : 'UNANSWERED SIGNAL', -470, -470, 20, color);
  } else {
    // 袖口特写：把读数贴在袖口上，而不是悬在指尖
    label(c, scene.id === 4 ? 'DELETE / RETRY' : 'UNANSWERED SIGNAL', 120, -330, 20, color);
    line(c, 120, -312, 520, -312, color, 1);
  }
  c.restore();
  if (!resources.lyricActive) {
    label(c, scene.id === 10 ? '最後の記憶を、手放す。' : scene.id === 7 ? '保存された、小さな花。' : '触れても、応答はない。', 100, 225, 34, memory ? palette.teal : palette.paper);
    label(c, `RECORD ${String(shot.id).padStart(3, '0')} / HAND STUDY`, 105, 272, 13, memory ? palette.teal : color);
  }
  c.restore();
}
