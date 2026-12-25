// Generate bold-ink cel-shaded pop-anime observatory console desk & chair PNGs
// aligned precisely to assets/v46/character/seated.png (1536x1024 coordinate space).
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'assets', 'v46', 'props');
mkdirSync(OUT, { recursive: true });
GlobalFonts.registerFromPath(path.join(ROOT, 'assets', 'fonts', 'NotoSansJP.ttf'), 'NotoSansJP');

const INK = '#13192E';

function poly(ctx, pts, fill, stroke = INK, lw = 4.5) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke && lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

function halftoneClip(ctx, pts, color, step = 10, r = 2.4) {
  ctx.save();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = color;
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const [x, y] of pts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
    const off = ((Math.round(y / step) & 1) ? step * 0.5 : 0);
    for (let x = Math.floor(minX / step) * step + off; x <= maxX; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawChair(daylight = false) {
  // Exact 1536x1024 coordinate space matching seated.png!
  const canvas = createCanvas(1536, 1024);
  const ctx = canvas.getContext('2d');

  const body = daylight ? '#9A7D68' : '#23344D';
  const bodyShade = daylight ? '#6D5244' : '#141D32';
  const cushion = daylight ? '#F6EBDC' : '#DCE8F5';
  const cushionShade = daylight ? '#D5BCA7' : '#96B0CC';
  const accent = daylight ? '#FF9F64' : '#8AF0C4';

  // Back frame strut & legs (behind Xiaochu)
  poly(ctx, [[744, 816], [784, 816], [734, 1012], [696, 1012]], bodyShade);
  poly(ctx, [[1088, 816], [1128, 816], [1162, 1012], [1124, 1012]], bodyShade);
  // Diagonal cross brace
  poly(ctx, [[724, 916], [1142, 902], [1144, 922], [722, 936]], body);
  // Rubber feet pads
  poly(ctx, [[691, 1002], [739, 1002], [741, 1016], [689, 1016]], INK, INK, 2);
  poly(ctx, [[1119, 1002], [1167, 1002], [1169, 1016], [1117, 1016]], INK, INK, 2);

  // Backrest frame + anime curved cel cushion
  poly(ctx, [[1012, 812], [1052, 496], [1254, 534], [1174, 868]], body);
  halftoneClip(ctx, [[1012, 812], [1052, 496], [1254, 534], [1174, 868]], bodyShade + '88', 11, 2.3);
  poly(ctx, [[1040, 520], [1232, 554], [1166, 830], [1024, 792]], cushion);
  poly(ctx, [[1145, 540], [1232, 554], [1166, 830], [1095, 812]], cushionShade, null, 0);
  poly(ctx, [[1040, 520], [1232, 554], [1166, 830], [1024, 792]], null, INK, 4.5);
  // Accent stripe along top rim
  poly(ctx, [[1046, 502], [1248, 539], [1242, 556], [1042, 520]], accent);

  // Seat deck + padded cel top
  poly(ctx, [[698, 824], [1092, 796], [1202, 828], [802, 858]], cushion);
  poly(ctx, [[802, 858], [1202, 828], [1202, 866], [802, 892]], body);
  halftoneClip(ctx, [[802, 858], [1202, 828], [1202, 866], [802, 892]], bodyShade + '99', 9, 2.1);
  poly(ctx, [[698, 824], [802, 858], [802, 892], [698, 854]], bodyShade);
  // Accent edge piping
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(806, 856); ctx.lineTo(1196, 827); ctx.stroke();

  return canvas;
}

function drawDesk() {
  // Exact 1536x1024 coordinate space matching seated.png!
  // Drawn in two passes: legs (behind Xiaochu) and desktop + CRT monitor + mechanical keyboard (front).
  const back = createCanvas(1536, 1024);
  const bctx = back.getContext('2d');

  // Heavy industrial anime desk legs & cable tray
  poly(bctx, [[132, 520], [182, 520], [134, 1012], [86, 1012]], '#17233B');
  poly(bctx, [[162, 520], [182, 520], [134, 1012], [116, 1012]], '#2B4063', null, 0);
  poly(bctx, [[132, 520], [182, 520], [134, 1012], [86, 1012]], null, INK, 4.5);

  poly(bctx, [[446, 520], [496, 520], [538, 1012], [488, 1012]], '#17233B');
  poly(bctx, [[474, 520], [496, 520], [538, 1012], [518, 1012]], '#2B4063', null, 0);
  poly(bctx, [[446, 520], [496, 520], [538, 1012], [488, 1012]], null, INK, 4.5);

  // Under-desk diagonal truss bar & hanging cables
  poly(bctx, [[146, 628], [488, 628], [492, 652], [142, 652]], '#22334F');
  bctx.strokeStyle = INK;
  bctx.lineWidth = 7;
  bctx.beginPath(); bctx.moveTo(210, 572); bctx.quadraticCurveTo(255, 765, 148, 865); bctx.stroke();
  bctx.strokeStyle = '#EF334D';
  bctx.lineWidth = 3.5;
  bctx.beginPath(); bctx.moveTo(232, 572); bctx.quadraticCurveTo(300, 750, 165, 850); bctx.stroke();

  // Desktop slab + mechanical keyboard + CRT monitor on BACK layer so Xiaochu's typing fingertips
  // naturally sit ON TOP of the keys while her knees sit cleanly underneath the apron!
  const topPts = [[12, 466], [528, 468], [596, 542], [58, 542]];
  poly(bctx, topPts, '#DCE8F4');
  poly(bctx, [[275, 467], [528, 468], [596, 542], [338, 542]], '#B9CFE4', null, 0);
  poly(bctx, topPts, null, INK, 5);
  poly(bctx, [[12, 466], [58, 542], [58, 584], [12, 504]], '#131C30');

  // Mechanical anime keyboard right under Xiaochu's typing fingers
  poly(bctx, [[296, 476], [520, 476], [546, 526], [326, 526]], '#172238', INK, 4);
  for (let row = 0; row < 3; row++) {
    const t0 = 0.16 + row * 0.28;
    const t1 = t0 + 0.19;
    for (let col = 0; col < 10; col++) {
      const u0 = 0.05 + col * 0.091;
      const u1 = u0 + 0.072;
      const lerp2 = (u, t) => [
        (296 + (520 - 296) * u) * (1 - t) + (326 + (546 - 326) * u) * t,
        476 * (1 - t) + 526 * t,
      ];
      const keyColor = (row === 0 && col === 0) ? '#EF334D' : (row === 2 && col >= 7) ? '#8AF0C4' : '#F4EFE4';
      poly(bctx, [lerp2(u0, t0), lerp2(u1, t0), lerp2(u1, t1), lerp2(u0, t1)], keyColor, INK, 1.5);
    }
  }

  // Retro-anime dual-bezel CRT Observatory Monitor on left of desk
  poly(bctx, [[132, 440], [228, 440], [244, 480], [116, 480]], '#243550', INK, 4.5);
  poly(bctx, [[18, 210], [62, 182], [304, 182], [282, 442], [36, 442]], '#23344E', INK, 5);
  halftoneClip(bctx, [[18, 210], [62, 182], [96, 182], [62, 442], [36, 442]], '#131C30', 10, 2.3);
  poly(bctx, [[48, 190], [322, 190], [334, 450], [58, 450]], '#EDF2F7', INK, 5);
  poly(bctx, [[296, 190], [322, 190], [334, 450], [308, 450]], '#BACDE2', null, 0);
  poly(bctx, [[48, 190], [322, 190], [334, 450], [58, 450]], null, INK, 5);
  poly(bctx, [[70, 214], [302, 214], [312, 412], [78, 412]], '#101B2B', INK, 4);
  poly(bctx, [[56, 412], [118, 412], [120, 438], [58, 438]], '#EF334D', INK, 2.5);
  bctx.fillStyle = '#FAF4E8';
  bctx.font = '700 14px Consolas, monospace';
  bctx.fillText('REC●', 66, 430);
  for (const [lx, col] of [[242, '#8AF0C4'], [264, '#8AF0C4'], [286, '#EF334D']]) {
    bctx.fillStyle = col;
    bctx.beginPath(); bctx.arc(lx, 430, 6, 0, Math.PI * 2); bctx.fill();
    bctx.strokeStyle = INK; bctx.lineWidth = 2; bctx.stroke();
  }
  poly(bctx, [[278, 162], [344, 170], [336, 228], [270, 220]], '#FFE08A', INK, 3);
  bctx.strokeStyle = INK; bctx.lineWidth = 2;
  bctx.beginPath(); bctx.moveTo(286, 186); bctx.lineTo(326, 191); bctx.moveTo(284, 200); bctx.lineTo(320, 204); bctx.stroke();

  // Front layer: only the front desk apron cleanly overlapping near knee edge
  const front = createCanvas(1536, 1024);
  const fctx = front.getContext('2d');
  const apronPts = [[58, 542], [596, 542], [596, 588], [58, 584]];
  poly(fctx, apronPts, '#1E2D47');
  halftoneClip(fctx, apronPts, '#10172A', 9, 2.2);
  poly(fctx, apronPts, null, INK, 5);
  fctx.fillStyle = '#8AF0C4';
  fctx.fillRect(68, 548, 518, 6);
  poly(fctx, [[82, 560], [186, 560], [186, 579], [82, 579]], '#EF334D', INK, 2.5);
  fctx.fillStyle = '#FAF4E8';
  fctx.font = '700 13px Consolas, monospace';
  fctx.fillText('OBS // 01', 96, 574);

  return { back, front };
}

const chairNight = drawChair(false);
const chairDay = drawChair(true);
const { back, front } = drawDesk();

writeFileSync(path.join(OUT, 'chair-night.png'), chairNight.toBuffer('image/png'));
writeFileSync(path.join(OUT, 'chair-day.png'), chairDay.toBuffer('image/png'));
writeFileSync(path.join(OUT, 'desk-back.png'), back.toBuffer('image/png'));
writeFileSync(path.join(OUT, 'desk-front.png'), front.toBuffer('image/png'));
console.log('Generated pop-anime chair & desk PNGs in', OUT);

// Composite QA preview with seated.png to verify exact hand-to-keyboard & skirt-to-chair alignment!
const seatedPath = path.join(ROOT, 'assets', 'v46', 'character', 'seated.png');
const seated = await loadImage(seatedPath);
const qa = createCanvas(1536, 1024);
const qctx = qa.getContext('2d');
qctx.fillStyle = '#18243E';
qctx.fillRect(0, 0, 1536, 1024);
qctx.drawImage(chairNight, 0, 0);
qctx.drawImage(back, 0, 0);
qctx.drawImage(seated, 0, 0);
qctx.drawImage(front, 0, 0);
writeFileSync(path.join(ROOT, 'work', 'v46', 'qa-seated-desk.png'), qa.toBuffer('image/png'));
console.log('WROTE work/v46/qa-seated-desk.png');
