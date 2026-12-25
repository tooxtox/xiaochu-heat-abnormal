import { smooth } from './v48_print.mjs';
import { cutIn } from './v50_bands.mjs';

// Allow-listed whole shots. Even on the half-beat cuts, the street and
// the swallows can carry a phrase without another portrait in front.
const portraits = new Set([
  1, 3001, 3006, 3013, 3019, 3024, 3036, 3041, 3055, 3066, 3078,
  3086, 29, 32, 1055, 1059, 2000, 48, 49, 4028, 4048, 4091, 4119,
]);
const eyes = new Set([
  3012, 3027, 3063, 3098, 31, 1053, 40, 4032, 4078, 4099, 4118,
]);
const microInserts = new Set([2191, 3667, 7444, 12244]);
const brokenPortraits = new Set([4066, 4074, 4081]);

export function castAt(shot, rush) {
  return {
    portrait: portraits.has(shot.id),
    eye: eyes.has(shot.id),
    micro: microInserts.has(rush?.frame),
    fracture: brokenPortraits.has(shot.id),
  };
}

// Keep a few motifs distinct even in silhouette. These use existing
// frame anchors from the previous cut's panel track.
export const panelStyles = new Map([
  [1784, 'slit'],
  [2418, 'vertical'],
  [3185, 'sweep'],
  [3748, 'slit'],
  [4995, 'split'],
  [7189, 'vertical'],
  [7715, 'slit'],
  [11743, 'reflection'],
  [12441, 'split'],
  [12913, 'sweep'],
  [13385, 'fracture'],
]);

function revealPlate(c, plate, points, edge) {
  c.save();
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath();
  c.clip();
  c.drawImage(plate, 0, 0, 1920, 1080);
  c.strokeStyle = edge;
  c.lineWidth = 4;
  c.stroke();
  c.restore();
}

export function drawPanel51(c, r, e, panel) {
  const style = panelStyles.get(panel.frame);
  if (style === 'sweep' || style === 'fracture') {
    cutIn(c, r, e, {
      ...panel,
      paired: style === 'fracture',
      tear: style === 'fracture' ? .94 : 0,
    });
    return;
  }
  const plate = r.panel51 ??= r.makeCanvas(1920, 1080);
  const ctx = plate.getContext('2d');
  ctx.clearRect(0, 0, 1920, 1080);
  const reveal = smooth((panel.age + .7) / 2.7) * smooth((panel.length - panel.age) / 3);
  const dir = panel.dir;
  const edge = e.heat < .5 ? '#bacde0' : '#f07b52';
  c.save();
  c.globalAlpha = .67 + .33 * reveal;
  if (style === 'vertical') {
    const x = dir > 0 ? 1650 : 270;
    const y = 450;
    const h = 320 * reveal;
    const w = 305;
    ctx.fillStyle = '#181926';
    ctx.fillRect(0, 0, 1920, 1080);
    const pose = r[panel.key === 'eyes' ? 'v17Profile' : panel.key];
    const scale = 1190 / pose.height;
    ctx.drawImage(pose, x - pose.width * scale * .49, y - 410 + 55 * (1 - reveal),
      pose.width * scale, pose.height * scale);
    revealPlate(c, plate, [[x-w/2,y-h], [x+w/2,y-h-83], [x+w/2,y+h-83], [x-w/2,y+h]], edge);
  } else {
    const y = style === 'reflection' ? 748 : panel.y + (style === 'split' ? -32 : 0);
    const h = style === 'reflection' ? 50 : style === 'split' ? 57 : 83;
    const source = r.eyes;
    const width = style === 'reflection' ? 1190 : 1420;
    const length = width * reveal;
    const drift = dir * (1 - reveal) * 180;
    const x = (1920 - width) / 2;
    if (panel.eclipse) {
      cutIn(c, r, e, {...panel, y, paired: false, tear: 0, height: 127});
      c.restore();
      return;
    }
    const rows = style === 'split' ? 2 : 1;
    for (let i = 0; i < rows; i++) {
      const yy = y + i * 110;
      const left = style === 'split' ? (i ? 940 : 170) : x;
      const span = style === 'split' ? 810 : width;
      c.save();
      c.translate((i ? -1 : 1) * drift, 0);
      c.beginPath();
      const shown = Math.min(span, length);
      c.moveTo(left, yy);
      c.lineTo(left + shown, yy - 23);
      c.lineTo(left + shown - 21, yy + h - 23);
      c.lineTo(left, yy + h);
      c.closePath();
      c.clip();
      if (style === 'reflection') {
        c.globalAlpha *= .65;
        c.translate(0, 2 * yy + h);
        c.scale(1, -1);
      }
      c.drawImage(source, i ? 800 : 174, i ? 429 : 490, style === 'split' ? 570 : 1340, 139,
        left, yy - 23, span, h + 23);
      c.strokeStyle = edge;
      c.lineWidth = 4;
      c.stroke();
      c.restore();
    }
  }
  c.restore();
}
