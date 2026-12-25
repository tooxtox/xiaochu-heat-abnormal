// V46 Avant-Garde Vocaloid Pop-Anime 2D Asset Registry, Key CG Renderer,
// Hand-Drawn Pop Props (CRT Desk/Chair & Crystalline Light-Flower), and Print Collage Frame.
// 100% pure-time deterministic — zero Math.random(), zero frame history.

const W = 1920, H = 1080;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

// Register all V46 PNG character cutouts, 56 pop-manga FX variants, Climax CG, and prop PNGs.
export function applyV46Assets(data) {
  const charMap = {
    full: 'assets/v46/character/full.png',
    seated: 'assets/v46/character/seated.png',
    calm: 'assets/v46/character/expression-calm.png',
    fear: 'assets/v46/character/expression-fear.png',
    sad: 'assets/v46/character/expression-sad.png',
    peace: 'assets/v46/character/expression-peace.png',
    eyes: 'assets/v46/character/eyes.png',
    hand: 'assets/v46/character/hand.png',
    v16Look: 'assets/v46/character/v16-look.png',
    v16Reach: 'assets/v46/character/v16-reach.png',
    v16Shield: 'assets/v46/character/v16-shield.png',
    v17Dial: 'assets/v46/character/v17-dial.png',
    v17Profile: 'assets/v46/character/v17-profile.png',
    v17Brace: 'assets/v46/character/v17-brace.png',
  };

  Object.assign(data.config.images, charMap, {
    v46CgClimax: 'assets/v46/cg/key-climax.png',
    v46Flower: 'assets/v46/props/light-flower.png',
    v46ChairNight: 'assets/v46/props/chair-night.png',
    v46ChairDay: 'assets/v46/props/chair-day.png',
    v46DeskBack: 'assets/v46/props/desk-back.png',
    v46DeskFront: 'assets/v46/props/desk-front.png',
  });

  // Replace gradeMap with V46's crisp manga-halftone FX PNGs for all 14 character keys
  const fxModes = ['ink', 'mono', 'negative', 'soft'];
  const nextGradeMap = {};
  for (const mode of fxModes) {
    nextGradeMap[mode] = {};
    for (const key of Object.keys(charMap)) {
      const fxKey = `v46_fx_${mode}_${key}`;
      data.config.images[fxKey] = `assets/v46/fx/${key}-${mode}.png`;
      nextGradeMap[mode][key] = fxKey;
    }
  }
  data.config.fxAssets = nextGradeMap;
  // Disable legacy quantized V1 rig layers so V46 crisp HD cutouts render natively
  data.config.v46DisableLegacyRig = true;
}

// Climax Key Visual showcase windows (16:9 hand-drawn pop-anime CG aligned to peak chorus beats)
const CLIMAX_CG_WINDOWS = [
  { start: 68.95, end: 70.60, mode: 'chorus1' },
  { start: 213.55, end: 215.25, mode: 'thermal' },
  { start: 221.90, end: 223.40, mode: 'finale' },
];

export function climaxCgAt(t) {
  for (const w of CLIMAX_CG_WINDOWS) {
    if (t + 1e-8 >= w.start && t + 1e-8 < w.end) {
      return { ...w, age: t - w.start, progress: clamp((t - w.start) / (w.end - w.start)) };
    }
  }
  return null;
}

// Render the 16:9 avant-garde Vocaloid climax key visual with dynamic anime motion & graphic embers
export function drawV46ClimaxCG(c, t, resources, music, cg) {
  const im = resources.v46CgClimax;
  if (!im || !cg) return false;
  const p = cg.progress;
  const hit = music?.onset || 0;
  const snap = Math.exp(-cg.age * 11);
  // Dynamic kinetic camera zoom & gentle drift preserving left negative space for JIZURA lyrics
  const scale = cg.mode === 'thermal'
    ? 1.03 + p * 0.08 + snap * 0.04 + hit * 0.015
    : cg.mode === 'chorus1'
      ? 1.10 - p * 0.06 + snap * 0.03
      : 1.04 + p * 0.07;
  const tx = cg.mode === 'thermal' ? -24 * p : 18 * (p - 0.5);
  const ty = -10 * Math.sin(p * Math.PI) + Math.sin(t * 2.2) * 3;
  const roll = (cg.mode === 'finale' ? -0.014 : 0.01) * Math.sin(p * Math.PI);

  c.save();
  c.translate(W * 0.5 + tx, H * 0.5 + ty);
  c.rotate(roll);
  c.scale(scale, scale);
  c.drawImage(im, -W * 0.5, -H * 0.5, W, H);
  c.restore();

  // Animated 4-point graphic sparks & diagonal anime energy slashes floating over CG
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const u = fract(hash(i * 11.3) + t * (0.28 + hash(i * 5.7) * 0.35));
    const sx = hash(i * 3.1) * W;
    const sy = H * (1.05 - u * 1.15);
    const sz = 4 + hash(i * 7.9) * 11;
    c.globalAlpha = Math.sin(u * Math.PI) * (0.45 + 0.45 * hit);
    c.fillStyle = i % 3 === 0 ? '#8EF0C4' : i % 2 === 0 ? '#FFF3DC' : '#FF425E';
    c.beginPath();
    c.moveTo(sx, sy - sz); c.lineTo(sx + sz * 0.42, sy);
    c.lineTo(sx, sy + sz); c.lineTo(sx - sz * 0.42, sy);
    c.closePath();
    c.fill();
  }
  c.restore();

  // Brief crimson graphic shock ring on entry beat
  if (cg.age < 0.28) {
    const q = cg.age / 0.28;
    const r = 180 + (1 - (1 - q) ** 3) * 820;
    c.save();
    c.strokeStyle = '#FFF3E0';
    c.lineWidth = Math.max(2, 10 * (1 - q));
    c.globalAlpha = (1 - q) * 0.72;
    c.beginPath(); c.arc(W * 0.52, H * 0.36, r, 0, TAU); c.stroke();
    c.strokeStyle = '#EF334D';
    c.lineWidth = Math.max(2, 6 * (1 - q));
    c.beginPath(); c.arc(W * 0.52, H * 0.36, r * 0.84, 0, TAU); c.stroke();
    c.restore();
  }
  return true;
}

// Render V46 hand-drawn pop-anime observatory chair (exact 1536x1024 alignment with seated.png)
export function drawV46Chair(c, resources, x, y, h, daylight = false) {
  const im = daylight ? resources.v46ChairDay : resources.v46ChairNight;
  if (!im) return false;
  const q = h / 1024;
  c.drawImage(im, x - 768 * q, y - 1013 * q, 1536 * q, 1024 * q);
  return true;
}

// Render V46 retro-anime CRT console desk + live animated mint waveform inside the CRT screen!
export function drawV46SeatedTerminal(c, resources, t, data, x, y, h, drawChar, drawWave) {
  const chair = resources.v46ChairNight;
  const back = resources.v46DeskBack;
  const front = resources.v46DeskFront;
  if (!chair || !back || !front) return false;

  const q = h / 1024;
  const ox = x - 768 * q;
  const oy = y - 1013 * q;
  const dw = 1536 * q;
  const dh = 1024 * q;

  // Soft anime floor contact shadow under chair & desk legs
  c.save();
  c.fillStyle = 'rgba(12, 18, 38, 0.55)';
  c.beginPath();
  c.ellipse(ox + 305 * q, y + 4 * q, 255 * q, 20 * q, 0, 0, TAU);
  c.ellipse(ox + 925 * q, y + 4 * q, 250 * q, 22 * q, 0, 0, TAU);
  c.fill();
  c.restore();

  // 1. Chair & desk back layer (CRT monitor + mechanical keyboard + legs)
  c.drawImage(chair, ox, oy, dw, dh);
  c.drawImage(back, ox, oy, dw, dh);

  // 2. Live animated glowing mint anime OS display INSIDE the CRT monitor screen (x=76..304, y=218..406)
  c.save();
  const sx = ox + 78 * q, sy = oy + 218 * q, sw = 224 * q, sh = 186 * q;
  c.beginPath(); c.rect(sx, sy, sw, sh); c.clip();
  // Crisp mint grid
  c.strokeStyle = 'rgba(138, 240, 196, 0.16)';
  c.lineWidth = Math.max(1, q);
  for (let gx = sx; gx < sx + sw; gx += 26 * q) {
    c.beginPath(); c.moveTo(gx, sy); c.lineTo(gx, sy + sh); c.stroke();
  }
  for (let gy = sy; gy < sy + sh; gy += 26 * q) {
    c.beginPath(); c.moveTo(sx, gy); c.lineTo(sx + sw, gy); c.stroke();
  }
  // Header strip & live telemetry text
  c.fillStyle = '#8AF0C4';
  c.fillRect(sx, sy, sw, 24 * q);
  c.fillStyle = '#10182B';
  c.font = `700 ${Math.max(9, Math.round(13 * q))}px Consolas, monospace`;
  c.fillText('XIAOCHU // OBS-01', sx + 10 * q, sy + 17 * q);
  c.fillStyle = '#8AF0C4';
  c.font = `700 ${Math.max(8, Math.round(12 * q))}px Consolas, monospace`;
  c.fillText('CHANNEL: DEEP SPACE', sx + 10 * q, sy + 46 * q);
  c.fillText('PACKET : MEMORY.ARC', sx + 10 * q, sy + 66 * q);
  c.fillStyle = '#FF4B64';
  c.fillText(Math.floor(t * 2) % 2 ? 'AWAITING SIGNAL _' : 'AWAITING SIGNAL', sx + 10 * q, sy + 88 * q);
  // Live audio waveform inside CRT
  drawWave(c, data, t, sx + 10 * q, sy + 144 * q, sw - 20 * q, 26 * q, '#8AF0C4');
  // Subtle CRT scan bar
  c.fillStyle = 'rgba(138, 240, 196, 0.14)';
  c.fillRect(sx, sy + fract(t * 0.45) * sh, sw, 6 * q);
  c.restore();

  // 3. Seated Xiaochu (hands visibly hover over the mechanical keys!)
  drawChar();

  // 4. Front desk apron neatly overlapping lower knee edge
  c.drawImage(front, ox, oy, dw, dh);
  return true;
}

// Render V46 crystalline glowing mint Light-Flower PNG with orbiting anime sparkles
export function drawV46Flower(c, resources, x, y, r, t, color, opacity = 1) {
  const im = resources.v46Flower;
  if (!im) return false;
  c.save();
  c.translate(x, y + Math.sin(t * 1.9) * 5);
  c.rotate(Math.sin(t * 0.55) * 0.12);
  c.globalAlpha *= opacity;

  // Luminous soft pop halo behind crystalline petals
  const glow = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.55);
  glow.addColorStop(0, 'rgba(142, 240, 196, 0.55)');
  glow.addColorStop(0.5, 'rgba(242, 154, 194, 0.18)');
  glow.addColorStop(1, 'rgba(142, 240, 196, 0)');
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = glow;
  c.beginPath(); c.arc(0, 0, r * 1.55, 0, TAU); c.fill();
  c.restore();

  // Crisp faceted anime crystal flower PNG
  const size = r * 2.35 * (0.96 + 0.04 * Math.sin(t * 2.6));
  const aspect = im.width / im.height;
  c.drawImage(im, -size * aspect * 0.5, -size * 0.5, size * aspect, size);

  // Orbiting 4-point anime sparkles & drifting geometric diamond petals
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + t * (i % 2 ? 0.55 : -0.42);
    const rr = r * (0.95 + 0.35 * Math.sin(t * 1.4 + i * 2.1));
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    const sp = (4 + (i % 3) * 3) * (0.6 + 0.4 * Math.sin(t * 4.5 + i * 1.7));
    c.fillStyle = i % 3 === 0 ? '#F7A8CC' : '#E8FFF6';
    c.beginPath();
    c.moveTo(px, py - sp); c.lineTo(px + sp * 0.32, py - sp * 0.32);
    c.lineTo(px + sp, py); c.lineTo(px + sp * 0.32, py + sp * 0.32);
    c.lineTo(px, py + sp); c.lineTo(px - sp * 0.32, py + sp * 0.32);
    c.lineTo(px - sp, py); c.lineTo(px - sp * 0.32, py - sp * 0.32);
    c.closePath();
    c.fill();
  }
  c.restore();
  return true;
}

// Clean, non-overlapping V46 Opening Title Card for Scene 1 (fixes V45 text collision bug!)
export function drawV46OpeningCard(c, t, data, color, hasLyrics) {
  if (hasLyrics) return;
  const age = Math.max(0, t - 1.9);
  const intro = ease(age / 0.55);
  c.save();
  c.globalAlpha *= intro;

  // Crisp graphic Vocaloid PV title block on upper-left with bold indigo offset shadow
  const ox = 92, oy = 178;
  // Graphic crimson accent tag strip
  c.fillStyle = '#EF334D';
  c.fillRect(ox, oy, 236, 30);
  c.strokeStyle = '#12182C';
  c.lineWidth = 3;
  c.strokeRect(ox, oy, 236, 30);
  c.fillStyle = '#FAF4E8';
  c.font = '700 15px Consolas, monospace';
  c.fillText('ARCHIVE // 0001  REC●', ox + 12, oy + 20);

  // Oversized pop-poster "LAST" + "SIGNAL" with hard dark-indigo drop shadow
  c.font = '900 148px "Noto Sans JP", Consolas, sans-serif';
  c.fillStyle = '#12182C';
  c.fillText('LAST', ox + 8, oy + 168);
  c.fillStyle = '#FAF4E8';
  c.fillText('LAST', ox, oy + 160);

  c.fillStyle = '#12182C';
  c.fillText('SIGNAL', ox + 8, oy + 306);
  c.fillStyle = '#8AF0C4';
  c.fillText('SIGNAL', ox, oy + 298);

  // Crisp Japanese subtitle pill
  c.fillStyle = '#12182C';
  c.fillRect(ox, oy + 326, 444, 48);
  c.strokeStyle = '#8AF0C4';
  c.lineWidth = 2.5;
  c.strokeRect(ox, oy + 326, 444, 48);
  c.fillStyle = '#FAF4E8';
  c.font = '700 26px "Noto Serif JP", serif';
  c.fillText('世界の終わりを、記録する。', ox + 18, oy + 359);

  // Clean non-overlapping boot log card below (replaces colliding V45 terminal box!)
  const bx = ox, by = oy + 398, bw = 444, bh = 186;
  c.fillStyle = 'rgba(16, 24, 44, 0.90)';
  c.fillRect(bx, by, bw, bh);
  c.strokeStyle = '#8AF0C4';
  c.lineWidth = 3;
  c.strokeRect(bx, by, bw, bh);
  // Top header bar
  c.fillStyle = '#8AF0C4';
  c.fillRect(bx, by, bw, 32);
  c.fillStyle = '#12182C';
  c.font = '700 15px Consolas, monospace';
  c.fillText('SYSTEM TEMPERATURE : NOMINAL', bx + 14, by + 21);

  const logs = [
    '> INITIALIZING LAST NODE...',
    '> OBSERVER : XIAOCHU [ONLINE]',
    '> CHANNEL  : DEEP SPACE ARCHIVE',
    '> STATUS   : RECORDING MEMORY_',
  ];
  c.font = '700 16px Consolas, monospace';
  logs.forEach((line, i) => {
    const start = 0.25 + i * 0.42;
    if (t > start) {
      const typed = line.slice(0, Math.floor((t - start) * 42));
      c.fillStyle = i === 3 ? '#EF334D' : i === 1 ? '#FAF4E8' : '#8AF0C4';
      c.fillText(typed, bx + 16, by + 66 + i * 31);
    }
  });
  c.restore();
}

// Avant-Garde Vocaloid Pop-Anime Print Registration & Subtle Collage Border Frame.
// Carefully confined to outer screen margins so it NEVER obstructs faces or JIZURA lyrics.
let paperTile = null;
function getPaperTile(resources) {
  if (paperTile || !resources?.makeCanvas) return paperTile;
  const tile = resources.makeCanvas(128, 128);
  const ctx = tile.getContext('2d');
  const img = ctx.createImageData(128, 128);
  const d = img.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4;
      const n = hash(x * 13.7 + y * 57.3);
      const fiber = Math.sin(x * 0.35 + n * 2.5) * 8 + (n - 0.5) * 26;
      const v = clamp(Math.round(132 + fiber), 96, 172);
      d[i] = v + 3; d[i + 1] = v + 1; d[i + 2] = v - 4; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  paperTile = tile;
  return tile;
}

export function drawV46PopFrame(c, t, data, resources, width, height, flags = {}) {
  if (t < 2.2) return;
  const scaleX = width / W, scaleY = height / H;
  const paper = Boolean(flags.paper);
  const hot = Boolean(flags.hot);
  const accent = paper ? '#EF334D' : hot ? '#FF425E' : '#8AF0C4';
  const ink = paper ? '#14192D' : '#FAF4E8';

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);

  // 1. Subtle printed Japanese anime paper fiber texture uniting 3D NPR + 2D art + typography
  const tile = getPaperTile(resources);
  if (tile && !flags.flash) {
    c.save();
    c.globalCompositeOperation = 'overlay';
    c.globalAlpha = paper ? 0.045 : 0.032;
    c.fillStyle = c.createPattern(tile, 'repeat');
    c.fillRect(0, 0, width, height);
    c.restore();
  }

  // 2. Crisp graphic print crop/registration marks & micro halftone corner triangles
  c.scale(scaleX, scaleY);
  c.globalAlpha = 0.62;
  c.strokeStyle = accent;
  c.lineWidth = 2;

  // Offset print registration targets at left/right mid-margins
  for (const [cx, cy] of [[24, 540], [1896, 540]]) {
    c.beginPath();
    c.arc(cx, cy, 7, 0, TAU);
    c.moveTo(cx - 12, cy); c.lineTo(cx + 12, cy);
    c.moveTo(cx, cy - 12); c.lineTo(cx, cy + 12);
    c.stroke();
  }

  // Subtle manga comic halftone dots tucked cleanly into outer top-right / bottom-left corners
  c.fillStyle = accent;
  c.globalAlpha = paper ? 0.22 : 0.14;
  const step = 13;
  for (let gx = 0; gx < 140; gx += step) {
    for (let gy = 0; gy < 92; gy += step) {
      const f = 1 - Math.hypot(gx / 140, gy / 92);
      if (f <= 0.18) continue;
      const r = 2.8 * f;
      c.beginPath(); c.arc(W - 14 - gx, 14 + gy, r, 0, TAU); c.fill();
      c.beginPath(); c.arc(14 + gx, H - 14 - gy, r, 0, TAU); c.fill();
    }
  }

  // Thin crisp outer anime print frame hairline
  c.globalAlpha = paper ? 0.36 : 0.22;
  c.strokeStyle = ink;
  c.lineWidth = 1.5;
  c.strokeRect(18, 18, W - 36, H - 36);

  c.restore();
}
