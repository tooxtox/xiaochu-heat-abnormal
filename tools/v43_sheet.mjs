// 把 v43_stills.mjs 出的纯布景静帧拼成一张带场地名的总览图，用于肉眼验收。
// node tools/v43_sheet.mjs [--prefix v43] [--out export/LAST-SIGNAL-v43-三维布景总览.jpg]
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from './serve.mjs';

const req = createRequire(import.meta.url);
let canvasModule;
try { canvasModule = req('@napi-rs/canvas'); }
catch { canvasModule = createRequire(path.join(process.env.CODEX_NODE_MODULES || path.join(process.cwd(), 'node_modules'), 'package.json'))('@napi-rs/canvas'); }
const { createCanvas, loadImage } = canvasModule;

const argv = process.argv.slice(2);
const arg = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback; };
const prefix = arg('prefix', 'v43');
const out = path.resolve(projectRoot, arg('out', `export/LAST-SIGNAL-${prefix}-三维布景总览.jpg`));
const report = JSON.parse(await readFile(path.join(projectRoot, 'export', `${prefix}-stills.json`), 'utf8'));

const cols = 5, cw = 480, imgH = 270, ch = imgH + 34;
const rows = Math.ceil(report.frames.length / cols);
const sheet = createCanvas(cols * cw, rows * ch + 96), ctx = sheet.getContext('2d');
ctx.fillStyle = '#090C13';
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = '#9DE4C2';
ctx.font = '30px Consolas';
ctx.fillText(`熱異常 / LAST SIGNAL  ·  V${report.version} 三维布景`, 24, 44);
ctx.fillStyle = '#C8CCD1';
ctx.font = '15px Consolas';
ctx.fillText(`${report.frames.length} 个场地  ·  ${report.width}×${report.height} 纯布景抽帧（无人物与歌词）`, 24, 72);

for (let i = 0; i < report.frames.length; i++) {
  const frame = report.frames[i];
  const image = await loadImage(path.resolve(projectRoot, frame.file));
  const x = (i % cols) * cw, y = Math.floor(i / cols) * ch + 96;
  ctx.drawImage(image, x, y, cw, imgH);
  ctx.fillStyle = '#9DE4C2';
  ctx.font = '15px Consolas';
  ctx.fillText(`${String(i + 1).padStart(2, '0')} ${frame.stage ?? ''}`, x + 10, y + imgH + 22);
}
await writeFile(out, await sheet.encode('jpeg', 88));
console.log(`wrote ${path.relative(projectRoot, out)}`);
