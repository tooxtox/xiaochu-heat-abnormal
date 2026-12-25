// Generate crisp avant-garde Vocaloid Pop-Anime industrial signage decals (1024x256 PNG) for V46.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'assets', 'v46', 'decals');
mkdirSync(OUT, { recursive: true });

GlobalFonts.registerFromPath(path.join(ROOT, 'assets', 'fonts', 'NotoSansJP.ttf'), 'NotoSansJP');
GlobalFonts.registerFromPath(path.join(ROOT, 'assets', 'fonts', 'NotoSerifJP.ttf'), 'NotoSerifJP');

function drawHalftoneCorner(ctx, x, y, w, h, color, step = 10) {
  ctx.save();
  ctx.fillStyle = color;
  for (let gx = 0; gx < w; gx += step) {
    for (let gy = 0; gy < h; gy += step) {
      const f = 1 - Math.hypot(gx / w, gy / h);
      if (f <= 0.12) continue;
      ctx.beginPath();
      ctx.arc(x + gx + step * 0.5, y + gy + step * 0.5, Math.max(1.2, 3.6 * f), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawSign({ file, bg, accent, ink, paper, jp, sub, code, badge }) {
  const W = 1024, H = 256;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // Solid deep ink backdrop + crisp graphic frame
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle halftone accent in top-right corner
  drawHalftoneCorner(ctx, W - 260, 14, 240, 140, accent + '38', 12);

  // Outer bold poster border & double inner ink rule
  ctx.strokeStyle = accent;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = paper;
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  // Left graphic hazard stripe block (Eva / Vocaloid PV pop energy)
  ctx.save();
  ctx.beginPath();
  ctx.rect(34, 34, 184, H - 68);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.fillRect(34, 34, 184, H - 68);
  ctx.fillStyle = ink;
  for (let x = -120; x < 340; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + 22, H);
    ctx.lineTo(x + 92, 0);
    ctx.lineTo(x + 70, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(34, 34, 184, H - 68);

  // Badge pill on top-left of text area
  ctx.fillStyle = accent;
  ctx.fillRect(244, 38, 178, 34);
  ctx.fillStyle = ink;
  ctx.font = '700 21px Consolas, "NotoSansJP", sans-serif';
  ctx.fillText(badge, 256, 62);

  // Serial stamp on top-right
  ctx.fillStyle = paper;
  ctx.font = '700 22px Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(code, W - 42, 62);
  ctx.textAlign = 'left';

  // Bold Japanese pop-poster main headline with subtle graphic offset shadow
  ctx.font = '900 88px "NotoSansJP", sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(jp, 248, 168);
  ctx.fillStyle = paper;
  ctx.fillText(jp, 243, 163);

  // Bottom separator rule + English technical subtitle
  ctx.fillStyle = accent;
  ctx.fillRect(244, 184, W - 286, 4);
  ctx.fillStyle = accent;
  ctx.font = '700 24px Consolas, "NotoSansJP", monospace';
  ctx.fillText(sub, 244, 217);

  // Registration ticks
  ctx.strokeStyle = paper;
  ctx.lineWidth = 2;
  for (const [cx, cy] of [[W - 58, 206]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.moveTo(cx - 16, cy); ctx.lineTo(cx + 16, cy);
    ctx.moveTo(cx, cy - 16); ctx.lineTo(cx, cy + 16);
    ctx.stroke();
  }

  writeFileSync(path.join(OUT, file), canvas.toBuffer('image/png'));
}

drawSign({
  file: 'heat.png',
  bg: '#160D1E',
  accent: '#FF3B54',
  ink: '#120918',
  paper: '#FAF4E8',
  jp: '熱異常・高温注意',
  sub: 'THERMAL ANOMALY // COOLANT HX-03',
  code: 'WARN // 03',
  badge: 'CRITICAL',
});

drawSign({
  file: 'lock.png',
  bg: '#11192E',
  accent: '#FFB545',
  ink: '#101526',
  paper: '#FAF4E8',
  jp: '隔離扉・第０２',
  sub: 'INTERLOCK BULKHEAD // OBSERVATORY',
  code: 'GATE // 02',
  badge: 'LOCKED',
});

drawSign({
  file: 'panel.png',
  bg: '#101A2C',
  accent: '#78F0C4',
  ink: '#0E1526',
  paper: '#FAF4E8',
  jp: '配電制御・系統Ｂ',
  sub: 'SIGNAL AUXILIARY BUS // ARCHIVE-07',
  code: 'NODE // 07',
  badge: 'ONLINE',
});

console.log('Generated 3 V46 pop-anime decals in', OUT);
