// Automated V46 vs V45 visual QA, shader error audit, and pixel-identical determinism check.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { startServer } from './serve.mjs';

if (existsSync('C:/Windows/Fonts/msyh.ttc')) GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc');

const OUT = 'export/v46';
mkdirSync(OUT + '/v46', { recursive: true });
mkdirSync(OUT + '/v45', { recursive: true });

const SHOTS = [
  ['01_opening',      2.65,   '01 观测所圆厅 (开场+桌椅)'],
  ['02_corridor',     6.75,   '02 原观测走廊 (循环+侧脸)'],
  ['03_exchanger',    26.70,  '04 热交换筒阵 (暖色+贴花)'],
  ['04_blackstar',    65.27,  '11 黑星外观测台 (夜场+黑星)'],
  ['05_chorus_cg',    69.50,  '12 第一副歌 (V46关键帧CG)'],
  ['06_eyes_macro',   86.74,  '15 远星栈道 (黑星倒映双眸)'],
  ['07_memory_hand',  101.67, '16 记忆中庭 (手部+结晶光花)'],
  ['08_crystal_ink',  113.45, '17 结晶堤坝 (动态姿态+漫画网点)'],
  ['09_prayer_face',  117.07, '18 祈愿秤室 (高清表情特写)'],
  ['10_server_full',  155.50, '22 分层机房 (全身站姿落地)'],
  ['11_thermal_cg',   214.15, '29 熱異常核心 (高潮CG+题字)'],
  ['12_finale_pier',  234.53, '34 末讯码头 (尾声+光花信号)'],
];

const ALL35 = process.argv.includes('--all35');
const ALL35_TIMES = [
  2.65, 6.75, 20.45, 26.7, 32.54, 36.87, 43.56, 48.55, 54.33, 59.33, 65.27, 72.85, 77.55, 81.62, 86.74,
  101.67, 113.45, 117.07, 120.37, 125.53, 131.01, 155.5, 175.58, 190.52, 195.47, 200.62, 207.64, 211.46,
  213.63, 217.16, 222.61, 227.53, 230.8, 234.53, 239.8,
];

const W = ALL35 ? 960 : 1280, H = ALL35 ? 540 : 720;
const service = await startServer();
const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: [
    '--disable-accelerated-2d-canvas',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--force-high-performance-gpu',
    '--use-angle=vulkan',
  ],
});

const summary = { v46: { errors: [], warnings: [], determinism: [] }, v45: { errors: [] } };

async function captureVersion(v) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const bucket = v === 46 ? summary.v46 : summary.v45;
  page.on('pageerror', (e) => { console.error(`[v${v} pageerror]`, e.message); bucket.errors.push(e.message); });
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('favicon')) {
      console.error(`[v${v} HTTP ${r.status()}]`, r.url());
      bucket.errors.push(`HTTP ${r.status()} ${r.url()}`);
    }
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('404')) {
      console.error(`[v${v} console.error]`, m.text());
      bucket.errors.push(m.text());
    }
    if (v === 46 && m.type() === 'warning' && /GL_|THREE|WebGL|shader/i.test(m.text())) {
      console.warn(`[v46 gl warn]`, m.text());
      bucket.warnings.push(m.text());
    }
  });

  await page.goto(`${service.url}/?v=${v}&export=1&width=${W}&height=${H}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.MV_READY === true, null, { timeout: 120000 });

  for (const [id, rawT, label] of SHOTS) {
    const t = Math.round(rawT * 60) / 60;
    const res = await page.evaluate(async ({ t, W, H, checkDet }) => {
      await window.renderAt(t, { width: W, height: H });
      const canvas = document.querySelector('#film');
      const ctx = canvas.getContext('2d');
      let equal = null;
      if (checkDet) {
        const a = new Uint32Array(ctx.getImageData(0, 0, W, H).data.buffer);
        await window.renderAt(t, { width: W, height: H });
        const b = new Uint32Array(ctx.getImageData(0, 0, W, H).data.buffer);
        equal = a.length === b.length && a.every((x, i) => x === b[i]);
      }
      return { jpg: canvas.toDataURL('image/jpeg', 0.94), equal };
    }, { t, W, H, checkDet: v === 46 });

    writeFileSync(`${OUT}/v${v}/${id}.jpg`, Buffer.from(res.jpg.split(',')[1], 'base64'));
    if (v === 46) summary.v46.determinism.push({ id, t, equal: res.equal });
    console.log(`v${v} ${id} (${t.toFixed(2)}s) ${res.equal !== null ? `det=${res.equal}` : ''} — ${label}`);
  }
  await page.close();
}

try {
  if (ALL35) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.on('pageerror', (e) => { console.error('[v46 pageerror]', e.message); summary.v46.errors.push(e.message); });
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.url().includes('favicon')) summary.v46.errors.push(`HTTP ${r.status()} ${r.url()}`);
    });
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('404')) summary.v46.errors.push(m.text());
      if (m.type() === 'warning' && /GL_|THREE|WebGL|shader/i.test(m.text())) summary.v46.warnings.push(m.text());
    });
    await page.goto(`${service.url}/?v=46&export=1&width=${W}&height=${H}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.MV_READY === true, null, { timeout: 120000 });

    const cols = 5, rows = 7, tw = 384, th = 216, head = 24, pad = 6;
    const sheet = createCanvas(cols * (tw + pad) + pad, rows * (th + head + pad) + 42);
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#0E1426';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.fillStyle = '#8AF0C4';
    ctx.font = '700 20px Consolas, "Microsoft YaHei", sans-serif';
    ctx.fillText('V46 ALL 35 VENUES — FULL RENDER VISUAL CHECK', 14, 28);

    for (let i = 0; i < ALL35_TIMES.length; i++) {
      const t = Math.round(ALL35_TIMES[i] * 60) / 60;
      const res = await page.evaluate(async ({ i, t, W, H }) => {
        const cue = window.MVData.v40Stages[i];
        await window.renderAt(t, { width: W, height: H });
        const canvas = document.querySelector('#film');
        return { title: cue.title, room: cue.room, jpg: canvas.toDataURL('image/jpeg', 0.90) };
      }, { i, t, W, H });
      const im = await loadImage(Buffer.from(res.jpg.split(',')[1], 'base64'));
      const c = i % cols, r = Math.floor(i / cols);
      const x = pad + c * (tw + pad), y = 40 + r * (th + head + pad);
      ctx.fillStyle = '#FAF4E8';
      ctx.font = '700 13px Consolas, "Microsoft YaHei", sans-serif';
      ctx.fillText(`${String(i + 1).padStart(2, '0')} ${res.title} (${t.toFixed(1)}s)`, x + 4, y + 17);
      ctx.drawImage(im, x, y + head, tw, th);
      console.log(`v46 ${String(i + 1).padStart(2, '0')} (${t.toFixed(2)}s) — ${res.title} [${res.room}]`);
    }
    writeFileSync(`${OUT}/v46-all35.jpg`, sheet.toBuffer('image/jpeg', 90));
    await page.close();
    console.log('ALL35 SUMMARY:', JSON.stringify({ errors: summary.v46.errors.length, warnings: summary.v46.warnings.length }));
    if (summary.v46.errors.length) process.exitCode = 1;
  } else {
  await captureVersion(46);
  await captureVersion(45);

  // Build 2 high-res side-by-side comparison sheets (6 rows each: V45 left vs V46 right)
  for (let sheet = 0; sheet < 2; sheet++) {
    const slice = SHOTS.slice(sheet * 6, sheet * 6 + 6);
    const tw = 640, th = 360, head = 34;
    const canvas = createCanvas(tw * 2 + 12, slice.length * (th + head) + 46);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0E1426';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#8AF0C4';
    ctx.font = '700 22px Consolas, sans-serif';
    ctx.fillText('V45 (BEFORE · PBR 3D)', 16, 30);
    ctx.fillStyle = '#FF4B64';
    ctx.fillText('V46 (AFTER · VOCALOID POP-ANIME PV)', tw + 24, 30);

    for (let r = 0; r < slice.length; r++) {
      const [id, rawT, label] = slice[r];
      const y = 46 + r * (th + head);
      ctx.fillStyle = '#FAF4E8';
      ctx.font = '700 17px Consolas, "Microsoft YaHei", sans-serif';
      ctx.fillText(`${id} · ${rawT.toFixed(2)}s · ${label}`, 16, y + 23);
      const im45 = await loadImage(`${OUT}/v45/${id}.jpg`);
      const im46 = await loadImage(`${OUT}/v46/${id}.jpg`);
      ctx.drawImage(im45, 0, y + head, tw, th);
      ctx.drawImage(im46, tw + 12, y + head, tw, th);
    }
    writeFileSync(`${OUT}/compare-${sheet + 1}.jpg`, canvas.toBuffer('image/jpeg', 92));
  }
  writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(summary, null, 2));
  console.log('SUMMARY:', JSON.stringify({
    v46Errors: summary.v46.errors.length,
    v46Warnings: summary.v46.warnings.length,
    v45Errors: summary.v45.errors.length,
    determinismAllPass: summary.v46.determinism.every(d => d.equal),
  }));
  if (summary.v46.errors.length || summary.v45.errors.length) process.exitCode = 1;
  }
} finally {
  await browser.close();
  await new Promise(r => service.server.close(r));
}
