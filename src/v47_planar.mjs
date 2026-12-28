// V47 2D Planar Editorial MV System — いよわ《熱異常》公式曲绘 × 25時、ナイトコードで。2DMV.
// Replaces V46's loud pop-anime posters, neon stickers, cartoon CRT/flower props, and comic halftones
// with restrained Japanese editorial framing, minimalist 25-ji desk & botanical ink art, live thermal
// anomaly telemetry, and organic analog film/paper texture.
// 100% pure-time deterministic — zero Math.random(), zero frame history.

const W = 1920, H = 1080;
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);

// Register crisp HD Xiaochu character cutouts while intentionally omitting V46's comic halftone FX,
// cartoon pop-CG, neon desk props, and glowing sakura sticker.
export function applyV47Assets(data) {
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
  Object.assign(data.config.images, charMap);

  // Empty style buckets trigger crisp runtime ensurePoseStyle() on the HD cutouts (no coarse comic dots).
  // Preserve clean precomputed eyes FX keys used by v30_montage / v44_rush eye close-up inserts.
  data.config.fxAssets = {
    ink: {},
    mono: {},
    negative: {},
    soft: {},
  };
  data.config.v46DisableLegacyRig = true;
}

// Narrative-locked body/ambient temperature curve (°C) echoing 熱異常's emotional escalation.
export function v47TemperatureAt(t) {
  if (t < 24) return { temp: 36.4 + (t / 24) * 0.6, critical: false, label: null };
  if (t < 64) return { temp: 37.0 + ((t - 24) / 40) * 3.4, critical: t > 46, label: null };
  if (t < 90) return { temp: 40.4 + ((t - 64) / 26) * 2.4, critical: true, label: null };
  if (t < 112) return { temp: 36.8 - Math.sin(((t - 90) / 22) * Math.PI) * 0.3, critical: false, label: null };
  if (t < 150) return { temp: 37.8 + ((t - 112) / 38) * 3.8, critical: t > 128, label: null };
  if (t < 188) return { temp: 37.2 + ((t - 150) / 38) * 1.4, critical: false, label: null };
  if (t < 213.5) return { temp: 38.6 + ((t - 188) / 25.5) * 4.2, critical: t > 202, label: null };
  if (t < 232) return { temp: 42.8 + ((t - 213.5) / 18.5) * 57.1, critical: true, label: 'ERR / OVERHEAT' };
  return { temp: null, critical: false, label: '--.- °C' };
}

// Minimalist 25-ji architectural chair aligned accurately to seated.png (1536x1024 coords).
export function drawV47Chair(c, x, y, h, daylight = false) {
  const q = h / 1024;
  const px = (v) => x + (v - 768) * q;
  const py = (v) => y + (v - 1013) * q;
  const frame = daylight ? '#443F3B' : '#141720';
  const pad = daylight ? '#6D665D' : '#212633';
  const rim = daylight ? 'rgba(244,239,230,0.55)' : 'rgba(218,224,234,0.34)';

  c.save();
  // Soft floor contact shadows
  c.fillStyle = daylight ? 'rgba(56,50,45,0.22)' : 'rgba(6,8,14,0.55)';
  c.beginPath();
  c.ellipse(px(935), y + 4 * q, 235 * q, 18 * q, 0, 0, TAU);
  c.fill();

  // Backrest
  c.fillStyle = frame;
  c.beginPath();
  c.moveTo(px(1022), py(808)); c.lineTo(px(1060), py(512));
  c.lineTo(px(1246), py(546)); c.lineTo(px(1168), py(866));
  c.closePath();
  c.fill();
  c.fillStyle = pad;
  c.beginPath();
  c.moveTo(px(1048), py(524)); c.lineTo(px(1246), py(546));
  c.lineTo(px(1228), py(562)); c.lineTo(px(1045), py(542));
  c.closePath();
  c.fill();

  // Slim architectural metal legs
  c.fillStyle = frame;
  for (const [sx, ex] of [[760, 720], [1118, 1142]]) {
    c.beginPath();
    c.moveTo(px(sx - 14), py(826)); c.lineTo(px(sx + 14), py(826));
    c.lineTo(px(ex + 13), y); c.lineTo(px(ex - 13), y);
    c.closePath();
    c.fill();
  }
  c.strokeStyle = frame;
  c.lineWidth = Math.max(2, 7 * q);
  c.beginPath();
  c.moveTo(px(748), py(924)); c.lineTo(px(1126), py(924));
  c.stroke();

  // Seat cushion with delicate hairline rim
  c.fillStyle = pad;
  c.beginPath();
  c.moveTo(px(714), py(821)); c.lineTo(px(1090), py(798));
  c.lineTo(px(1192), py(826)); c.lineTo(px(806), py(854));
  c.closePath();
  c.fill();
  c.fillStyle = frame;
  c.beginPath();
  c.moveTo(px(806), py(854)); c.lineTo(px(1192), py(826));
  c.lineTo(px(1192), py(854)); c.lineTo(px(806), py(878));
  c.closePath();
  c.fill();
  c.strokeStyle = rim;
  c.lineWidth = Math.max(1, 1.4 * q);
  c.beginPath();
  c.moveTo(px(808), py(853)); c.lineTo(px(1188), py(826));
  c.stroke();
  c.restore();
  return true;
}

// Quiet 25-ji nocturnal studio desk + dark monochrome voice-recorder monitor (replaces neon cartoon CRT!)
export function drawV47SeatedTerminal(c, resources, t, data, x, y, h, drawChar, drawWave) {
  const q = h / 1024;
  const px = (v) => x + (v - 768) * q;
  const py = (v) => y + (v - 1013) * q;

  c.save();
  // Grounded contact shadow under desk & chair
  c.fillStyle = 'rgba(6, 8, 14, 0.52)';
  c.beginPath();
  c.ellipse(px(285), y + 4 * q, 245 * q, 18 * q, 0, 0, TAU);
  c.fill();

  // 1. Chair & slim steel desk legs
  drawV47Chair(c, x, y, h, false);
  c.fillStyle = '#12151E';
  for (const [sx, ex] of [[178, 122], [483, 518]]) {
    c.beginPath();
    c.moveTo(px(sx - 15), py(505)); c.lineTo(px(sx + 15), py(505));
    c.lineTo(px(ex + 14), y); c.lineTo(px(ex - 14), y);
    c.closePath();
    c.fill();
  }

  // 2. Seated Xiaochu
  drawChar();

  // 3. Minimalist matte-slate desktop
  c.fillStyle = '#1F2430';
  c.beginPath();
  c.moveTo(px(-145), py(454)); c.lineTo(px(478), py(454));
  c.lineTo(px(544), py(524)); c.lineTo(px(-88), py(524));
  c.closePath();
  c.fill();
  c.fillStyle = '#11141C';
  c.beginPath();
  c.moveTo(px(-88), py(524)); c.lineTo(px(544), py(524));
  c.lineTo(px(544), py(554)); c.lineTo(px(-88), py(552));
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(218, 224, 234, 0.28)';
  c.lineWidth = Math.max(1, 1.3 * q);
  c.beginPath();
  c.moveTo(px(-88), py(524)); c.lineTo(px(544), py(524));
  c.stroke();

  // Subtle low-profile keyboard under her wrists
  c.fillStyle = '#0D1017';
  c.beginPath();
  c.moveTo(px(296), py(462)); c.lineTo(px(494), py(462));
  c.lineTo(px(516), py(506)); c.lineTo(px(324), py(506));
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(218, 224, 234, 0.22)';
  c.lineWidth = Math.max(0.8, 1.0 * q);
  for (let i = 0; i < 10; i++) {
    c.beginPath();
    c.moveTo(px(314 + i * 18), py(474));
    c.lineTo(px(324 + i * 18), py(492));
    c.stroke();
  }

  // 4. Clean minimalist 25-ji monitor with muted bone-white & vermilion voice-recorder waveform
  const mx = px(-118), my = py(172), mw = 304 * q, mh = 228 * q;
  // Soft subtle screen spill onto desk
  const spill = c.createRadialGradient(mx + mw * 0.5, my + mh, 6, mx + mw * 0.5, my + mh, mw * 0.72);
  spill.addColorStop(0, 'rgba(210, 218, 228, 0.14)');
  spill.addColorStop(1, 'rgba(210, 218, 228, 0)');
  c.fillStyle = spill;
  c.fillRect(mx - mw * 0.2, my + mh * 0.4, mw * 1.4, mh);

  // Thin dark bezel + stand
  c.fillStyle = '#12151E';
  c.fillRect(mx + mw * 0.43, my + mh, mw * 0.14, 54 * q);
  c.fillRect(mx + mw * 0.28, my + mh + 46 * q, mw * 0.44, 10 * q);
  c.fillStyle = '#0B0D14';
  c.fillRect(mx, my, mw, mh);
  c.strokeStyle = 'rgba(214, 220, 230, 0.36)';
  c.lineWidth = Math.max(1, 1.5 * q);
  c.strokeRect(mx, my, mw, mh);

  // Screen interior: stark editorial audio recorder
  c.save();
  c.beginPath(); c.rect(mx + 4 * q, my + 4 * q, mw - 8 * q, mh - 8 * q); c.clip();
  c.strokeStyle = 'rgba(214, 220, 230, 0.08)';
  c.lineWidth = Math.max(0.8, 0.8 * q);
  for (let gx = mx + 28 * q; gx < mx + mw; gx += 32 * q) {
    c.beginPath(); c.moveTo(gx, my); c.lineTo(gx, my + mh); c.stroke();
  }
  // Tiny vermilion REC dot + timecode
  const blink = Math.floor(t * 2) % 2 === 0;
  c.fillStyle = blink ? '#DF3A1E' : 'rgba(223, 58, 30, 0.35)';
  c.beginPath(); c.arc(mx + 18 * q, my + 22 * q, 3.6 * q, 0, TAU); c.fill();
  c.fillStyle = 'rgba(236, 232, 224, 0.86)';
  c.font = `500 ${Math.max(8, Math.round(11.5 * q))}px Consolas, monospace`;
  c.fillText(`REC  00:${t.toFixed(2).padStart(5, '0')}`, mx + 29 * q, my + 26 * q);
  c.fillStyle = 'rgba(182, 188, 200, 0.62)';
  c.font = `400 ${Math.max(7, Math.round(10 * q))}px Consolas, monospace`;
  c.fillText('VOICE MEMO // ARCHIVE 01', mx + 14 * q, my + 52 * q);
  c.fillText('36.6 °C  ·  NOISE FLOOR -48dB', mx + 14 * q, my + 70 * q);
  // Subtle horizontal rule
  c.strokeStyle = 'rgba(236, 232, 224, 0.16)';
  c.beginPath(); c.moveTo(mx + 14 * q, my + 84 * q); c.lineTo(mx + mw - 14 * q, my + 84 * q); c.stroke();
  // Live monochrome bone-white audio wave
  drawWave(c, data, t, mx + 14 * q, my + mh * 0.66, mw - 28 * q, 28 * q, 'rgba(236, 232, 224, 0.82)');
  c.restore();

  c.restore();
  return true;
}

// Ethereal fine-ink botanical light-flower (replaces V46's pastel rainbow sakura sticker!)
export function drawV47Flower(c, x, y, r, t, daylight = false, opacity = 1, fadeInk = false) {
  const inkAlpha = fadeInk ? opacity * c.globalAlpha : 1;
  c.save();
  c.translate(x, y + Math.sin(t * 1.35) * 4);
  c.rotate(t * 0.045);
  c.globalAlpha *= opacity;

  const ink = daylight ? '#262220' : '#EFECE5';
  const accent = daylight ? '#C93622' : '#DF3A1E';
  const softGlow = daylight ? 'rgba(255, 248, 236, 0.36)' : 'rgba(232, 236, 244, 0.24)';

  // Whisper-soft ambient halo
  const halo = c.createRadialGradient(0, 0, r * 0.06, 0, 0, r * 1.45);
  halo.addColorStop(0, softGlow);
  halo.addColorStop(0.55, daylight ? 'rgba(201, 54, 34, 0.08)' : 'rgba(155, 181, 174, 0.10)');
  halo.addColorStop(1, 'rgba(232, 236, 244, 0)');
  c.save();
  c.globalCompositeOperation = daylight ? 'source-over' : 'lighter';
  c.fillStyle = halo;
  c.beginPath(); c.arc(0, 0, r * 1.45, 0, TAU); c.fill();
  c.restore();

  // Delicate double-ring architectural ink petals (fine botanical engraving look)
  for (let layer = 0; layer < 2; layer++) {
    c.save();
    c.rotate(layer * 0.314 + Math.sin(t * 0.4 + layer) * 0.03);
    const scale = layer === 0 ? 1.0 : 0.68;
    const petals = 5;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU;
      c.save();
      c.rotate(a);
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(r * 0.34 * scale, -r * 0.36 * scale, r * 0.42 * scale, -r * 0.88 * scale, 0, -r * 1.02 * scale);
      c.bezierCurveTo(-r * 0.42 * scale, -r * 0.88 * scale, -r * 0.34 * scale, -r * 0.36 * scale, 0, 0);
      c.fillStyle = daylight ? 'rgba(247, 243, 235, 0.48)' : 'rgba(236, 238, 244, 0.09)';
      c.fill();
      c.strokeStyle = ink;
      c.globalAlpha = inkAlpha * (layer === 0 ? 0.78 : 0.46);
      c.lineWidth = layer === 0 ? 1.5 : 1.0;
      c.stroke();
      // Fine central vein
      c.beginPath();
      c.moveTo(0, -r * 0.12 * scale);
      c.lineTo(0, -r * 0.72 * scale);
      c.globalAlpha = inkAlpha * 0.32;
      c.lineWidth = 0.8;
      c.stroke();
      c.restore();
    }
    c.restore();
  }

  // Subtle vermilion-ember core dot + thin geometric circle
  c.strokeStyle = ink;
  c.globalAlpha = inkAlpha * 0.42;
  c.lineWidth = 0.9;
  c.beginPath(); c.arc(0, 0, r * 0.16, 0, TAU); c.stroke();
  c.fillStyle = accent;
  c.globalAlpha = inkAlpha * 0.86;
  c.beginPath(); c.arc(0, 0, r * 0.055, 0, TAU); c.fill();

  // Slow drifting ash/petal wisps
  for (let i = 0; i < 6; i++) {
    const u = fract(t * 0.16 + i / 6);
    const a = i * 1.05 + u * 0.7;
    const dist = r * (0.65 + u * 1.15);
    const px = Math.cos(a) * dist;
    const py = Math.sin(a) * dist - u * r * 0.6;
    c.save();
    c.globalAlpha = inkAlpha * Math.sin(u * Math.PI) * 0.55;
    c.translate(px, py);
    c.rotate(a + u * 1.4);
    c.strokeStyle = i % 3 === 0 ? accent : ink;
    c.lineWidth = 1.0;
    c.beginPath(); c.ellipse(0, 0, 2.2, 6.5, 0, 0, TAU); c.stroke();
    c.restore();
  }
  c.restore();
  return true;
}

// Gallery-grade Japanese Editorial Opening Title Card (replaces V46 pop-poster & V45 colliding boxes)
export function drawV47OpeningTitle(c, t, hasLyrics) {
  if (hasLyrics) return;
  const age = Math.max(0, t - 1.85);
  const intro = ease(age / 0.65);
  if (intro <= 0.001) return;

  c.save();
  c.globalAlpha *= intro;

  const ox = 112, oy = 210;

  // Delicate architectural vertical accent hairline + vermilion thermal index tick
  c.strokeStyle = 'rgba(238, 234, 226, 0.28)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(ox - 24, oy - 16);
  c.lineTo(ox - 24, oy + 412);
  c.stroke();

  c.fillStyle = '#DF3A1E';
  c.fillRect(ox - 25.5, oy - 16, 3, 52);

  // Subtle top editorial metadata line
  c.fillStyle = 'rgba(226, 230, 238, 0.80)';
  c.font = '500 14px Consolas, monospace';
  c.fillText('ARCHIVE  01   /   25:00   /   36.6 °C', ox, oy + 4);

  // Main Title in serene editorial Mincho (subtle dark readability shadow, zero cartoon offset!)
  c.save();
  c.shadowColor = 'rgba(6, 8, 14, 0.86)';
  c.shadowBlur = 22;
  c.fillStyle = '#F5F2EB';
  c.font = '600 132px "Noto Serif JP", serif';
  c.fillText('熱異常', ox - 4, oy + 158);
  c.restore();

  // Delicate spaced English title + 1px hairline rule
  c.fillStyle = '#E84626';
  c.font = '600 17px Consolas, monospace';
  const sub = 'H E A T   A B N O R M A L';
  c.fillText(sub, ox + 2, oy + 206);

  c.strokeStyle = 'rgba(238, 234, 226, 0.34)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(ox, oy + 232);
  c.lineTo(ox + 420, oy + 232);
  c.stroke();

  // Poetic Japanese epigraph
  c.save();
  c.shadowColor = 'rgba(6, 8, 14, 0.80)';
  c.shadowBlur = 12;
  c.fillStyle = '#F2EFE8';
  c.font = '500 26px "Noto Serif JP", serif';
  c.fillText('世界の終わりを、記録する。', ox, oy + 278);
  c.restore();

  // Quiet fading voice-recorder / observer note (clean, unboxed, spacious)
  const lines = [
    'OBSERVER   :   XIAOCHU',
    'MEDIUM     :   VOICE ARCHIVE / LAST SIGNAL',
    'THERMAL    :   NOMINAL  36.6 °C',
  ];
  c.font = '500 14px Consolas, monospace';
  lines.forEach((ln, i) => {
    const appear = clamp((age - 0.18 - i * 0.18) / 0.35);
    if (appear <= 0) return;
    c.fillStyle = i === 2 ? `rgba(232, 70, 38, ${0.92 * appear})` : `rgba(214, 220, 232, ${0.78 * appear})`;
    c.fillText(ln, ox, oy + 340 + i * 28);
  });

  c.restore();
}

// Deterministic fine archival paper / 35mm analog grain tile (cached once)
let grainTile = null;
function getGrainTile(resources) {
  if (grainTile || !resources?.makeCanvas) return grainTile;
  const tile = resources.makeCanvas(128, 128);
  const ctx = tile.getContext('2d');
  const img = ctx.createImageData(128, 128);
  const d = img.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const i = (y * 128 + x) * 4;
      const n = hash(x * 19.31 + y * 73.17);
      const fiber = Math.sin(x * 0.22 + n * 1.9) * 5 + (n - 0.5) * 24;
      const v = clamp(Math.round(128 + fiber), 96, 162);
      d[i] = v + 2; d[i + 1] = v + 1; d[i + 2] = v - 2; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  grainTile = tile;
  return tile;
}

// Refined 25-ji × 熱異常 Planar Editorial Frame, Thermal Telemetry, and Atmospheric Texture.
// Replaces both the legacy sci-fi HUD and V46's comic halftone/crosshair border.
export function drawV47EditorialFrame(c, t, data, resources, width, height, flags = {}) {
  if (t < (data.v61 ? 2.75 : 1.9)) return;
  const scaleX = width / W, scaleY = height / H;
  const paper = Boolean(flags.paper);
  const bleached = Boolean(flags.bleached) || paper;
  const hot = Boolean(flags.hot);
  const letterbox = Boolean(flags.letterbox);
  const duration = data.config?.duration || 242.538333;

  const ink = bleached ? 'rgba(28, 25, 24, 0.72)' : 'rgba(236, 232, 224, 0.74)';
  const rule = bleached ? 'rgba(28, 25, 24, 0.20)' : 'rgba(236, 232, 224, 0.18)';
  const accent = bleached ? '#C93622' : '#DF3A1E';

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);

  // 1. Subtle organic paper / 35mm film surface texture unifying 3D background & 2D Xiaochu
  const tile = getGrainTile(resources);
  if (tile && !flags.flash) {
    c.save();
    c.globalCompositeOperation = 'overlay';
    c.globalAlpha = bleached ? 0.048 : 0.028;
    c.fillStyle = c.createPattern(tile, 'repeat');
    c.fillRect(0, 0, width, height);
    c.restore();
  }

  c.scale(scaleX, scaleY);

  // 2. Subtle thermal edge scorch / nocturnal vignette framing
  if (!flags.flash && !paper) {
    const vig = c.createRadialGradient(W * 0.5, H * 0.48, H * 0.42, W * 0.5, H * 0.5, W * 0.64);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, hot ? 'rgba(26, 6, 6, 0.34)' : bleached ? 'rgba(54, 46, 38, 0.14)' : 'rgba(6, 8, 14, 0.32)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);
  }

  // 3. Quiet cinematic matte letterbox bars on reflective/eye/memory/epilogue shots
  if (letterbox) {
    const barH = 34;
    c.fillStyle = '#090A0F';
    c.fillRect(0, 0, W, barH);
    c.fillRect(0, H - barH, W, barH);
  }

  // 4. Whisper-thin editorial hairline frame & corner marks (classic 25-ji 2DMV poise)
  const padX = 44, padY = letterbox ? 46 : 36;
  c.strokeStyle = rule;
  c.lineWidth = 1;
  // Top & bottom subtle hairlines
  c.beginPath();
  c.moveTo(padX, padY + 22); c.lineTo(W - padX, padY + 22);
  c.moveTo(padX, H - padY - 10); c.lineTo(W - padX, H - padY - 10);
  c.stroke();

  // Whisper-thin song progress hairline + single vermilion playhead tick along bottom rule
  const prog = clamp(t / duration);
  c.fillStyle = hot ? accent : (bleached ? 'rgba(28, 25, 24, 0.46)' : 'rgba(236, 232, 224, 0.44)');
  c.fillRect(padX, H - padY - 10.5, (W - padX * 2) * prog, 1.5);
  c.fillStyle = accent;
  c.fillRect(padX + (W - padX * 2) * prog - 2, H - padY - 13, 4, 6);

  // 5. Minimal clinical top-margin metadata (REC dot + live Thermal Anomaly °C + clean timecode)
  const therm = v47TemperatureAt(t);
  const tempStr = therm.label || `${therm.temp.toFixed(1)} °C`;
  const recPulse = Math.floor(t * 2) % 2 === 0;

  c.fillStyle = recPulse || therm.critical ? accent : (bleached ? 'rgba(201,54,34,0.35)' : 'rgba(223,58,30,0.35)');
  c.beginPath();
  c.arc(padX + 5, padY + 7, 3.2, 0, TAU);
  c.fill();

  c.font = '500 12px Consolas, monospace';
  c.textAlign = 'left';
  c.fillStyle = ink;
  c.fillText('REC', padX + 16, padY + 11);

  c.fillStyle = therm.critical ? accent : ink;
  c.fillText(`TEMP  ${tempStr}`, padX + 66, padY + 11);

  // Subtle Japanese title stamp in top center-left on non-eye wide scenes
  if (flags.sceneLabel) {
    c.fillStyle = bleached ? 'rgba(28, 25, 24, 0.44)' : 'rgba(236, 232, 224, 0.42)';
    c.font = '400 11.5px "Noto Serif JP", serif';
    c.fillText(`熱異常   —   ${flags.sceneLabel}`, padX + 210, padY + 11);
  }

  // Clean monospace timecode on top-right
  const mins = Math.floor(t / 60).toString().padStart(2, '0');
  const secs = (t % 60).toFixed(2).padStart(5, '0');
  c.textAlign = 'right';
  c.fillStyle = ink;
  c.font = '500 12px Consolas, monospace';
  c.fillText(`${mins}:${secs}`, W - padX, padY + 11);

  // Opening / ending smooth fade
  if (t < 2.65) {
    c.fillStyle = '#090A0F';
    c.globalAlpha = 1 - ease((t - 1.9) / 0.75);
    c.fillRect(0, 0, W, H);
  } else if (t > duration - 1.25) {
    c.fillStyle = '#090A0F';
    c.globalAlpha = ease((t - (duration - 1.25)) / 1.2);
    c.fillRect(0, 0, W, H);
  }

  c.restore();
}

// Restrained 25-ji × iyowa planar beat punctuation (replaces noisy anime speedlines & neon comic cut-ins)
export function drawV47BeatAccent(c, t, cut, width, height, flags = {}) {
  if (!cut) return;
  const age = cut.age ?? 0;
  if (age > 0.24) return;
  const decay = Math.exp(-age * 16);
  const bleached = Boolean(flags.bleached || flags.paper);
  const hot = Boolean(flags.hot);

  c.save();
  c.setTransform(width / W, 0, 0, height / H, 0, 0);

  // 1. Hair-fine expanding Black-Sun / solar eclipse resonance circle on strong downbeats
  if (cut.tier >= 3 && !flags.paper) {
    const p = clamp(age / 0.24);
    const r = 140 + (1 - (1 - p) ** 3) * 460;
    c.strokeStyle = hot ? '#DF3A1E' : (bleached ? '#262220' : '#E6E2D9');
    c.globalAlpha = (1 - p) * 0.34;
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(W * 0.5, H * 0.48, r, 0, TAU);
    c.stroke();
  }

  // 2. Single crisp editorial architectural split hairline flashing briefly on impact
  if (cut.tier >= 2) {
    const vert = cut.seed % 2 === 0;
    c.strokeStyle = hot ? '#E84324' : (bleached ? '#262220' : '#ECE8E0');
    c.globalAlpha = decay * 0.28;
    c.lineWidth = 1.0;
    c.beginPath();
    if (vert) {
      const x = cut.seed % 4 < 2 ? W * 0.34 : W * 0.66;
      c.moveTo(x, 60); c.lineTo(x, H - 60);
    } else {
      const y = cut.seed % 4 < 2 ? H * 0.28 : H * 0.72;
      c.moveTo(60, y); c.lineTo(W - 60, y);
    }
    c.stroke();
  }

  c.restore();
}
