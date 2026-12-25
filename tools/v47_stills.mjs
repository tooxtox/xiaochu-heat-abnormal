// Automated V47 vs V46 visual QA, shader error audit, and pixel-identical determinism check.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { startServer } from './serve.mjs';

if (existsSync('C:/Windows/Fonts/msyh.ttc')) GlobalFonts.registerFromPath('C:/Windows/Fonts/msyh.ttc');

const OUT = 'export/v47';
mkdirSync(OUT + '/v47', { recursive: true });
mkdirSync(OUT + '/v46', { recursive: true });

const SHOTS = [
  ['01_opening',      2.65,   '01 观测所圆厅 (开场+25時桌椅+明朝题字)'],
  ['02_corridor',     6.75,   '02 原观测走廊 (夜色炭青+极简排版)'],
  ['03_exchanger',    26.70,  '04 热交换筒阵 (焦灼朱红+热浪畸变)'],
  ['04_blackstar',    65.27,  '11 黑星外观测台 (夜空黑星+朱蚀)'],
  ['05_chorus_drop',  69.50,  '12 第一副歌 (去橙色斜带+明朝体)'],
  ['06_eyes_macro',   86.74,  '15 远星栈道 (眼部特写+2.35暗幅)'],
  ['07_memory_hand',  101.67, '16 记忆中庭 (公式曲绘漂白纸灰+线描光花)'],
  ['08_crystal_ink',  113.45, '17 结晶堤坝 (漂白高调+细墨线)'],
  ['09_prayer_face',  117.07, '18 祈愿秤室 (焦灼炭黑朱红+柔和人像融合)'],
  ['10_server_full',  155.50, '22 分层机房 (25時冷炭机房+全身落地)'],
  ['11_thermal_core', 214.15, '29 熱異常核心 (黑日日蚀+明朝主标题)'],
  ['12_finale_pier',  234.53, '34 末讯码头 (夜色静谧尾声+细墨花)'],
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

const summary = { v47: { errors: [], warnings: [], determinism: [] }, v46: { errors: [] } };

async function captureVersion(v) {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const bucket = v === 47 ? summary.v47 : summary.v46;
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
    if (v === 47 && m.type() === 'warning' && /GL_|THREE|WebGL|shader/i.test(m.text())) {
      console.warn(`[v47 gl warn]`, m.text());
      bucket.warnings.push(m.text());
    }
  });

  await page.goto(`${service.url}/?v=${v}&export=1&width=${W}&height=${H}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.MV_READY === true, null, { timeout: 120000 });

  for (const [id, rawT, label] of SHOTS) {
    const t = Math.round(rawT * 60) / 60;
    const res = await page.evaluate(async ({ t, W, H, checkDet }) => {
      // One warmup draw per sample matches render.mjs per-sample warm()
      await window.renderAt(t, { width: W, height: H });
      const canvas = document.querySelector('#film');
      const ctx = canvas.getContext('2d');
      let equal = null;
      if (checkDet) {
        await window.renderAt(t, { width: W, height: H });
        const a = new Uint32Array(ctx.getImageData(0, 0, W, H).data.buffer);
        await window.renderAt(t, { width: W, height: H });
        const b = new Uint32Array(ctx.getImageData(0, 0, W, H).data.buffer);
        equal = a.length === b.length && a.every((x, i) => x === b[i]);
      }
      return { jpg: canvas.toDataURL('image/jpeg', 0.94), equal };
    }, { t, W, H, checkDet: v === 47 });

    writeFileSync(`${OUT}/v${v}/${id}.jpg`, Buffer.from(res.jpg.split(',')[1], 'base64'));
    if (v === 47) summary.v47.determinism.push({ id, t, equal: res.equal });
    console.log(`v${v} ${id} (${t.toFixed(2)}s) ${res.equal !== null ? `det=${res.equal}` : ''} — ${label}`);
  }
  await page.close();
}

try {
  if (ALL35) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    page.on('pageerror', (e) => { console.error('[v47 pageerror]', e.message); summary.v47.errors.push(e.message); });
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.url().includes('favicon')) summary.v47.errors.push(`HTTP ${r.status()} ${r.url()}`);
    });
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('404')) summary.v47.errors.push(m.text());
      if (m.type() === 'warning' && /GL_|THREE|WebGL|shader/i.test(m.text())) summary.v47.warnings.push(m.text());
    });
    await page.goto(`${service.url}/?v=47&export=1&width=${W}&height=${H}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.MV_READY === true, null, { timeout: 120000 });

    const cols = 5, rows = 7, tw = 384, th = 216, head = 24, pad = 6;
    const sheet = createCanvas(cols * (tw + pad) + pad, rows * (th + head + pad) + 42);
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#0D0E14';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.fillStyle = '#EFECE4';
    ctx.font = '700 20px Consolas, "Microsoft YaHei", sans-serif';
    ctx.fillText('V47 ALL 35 VENUES — 熱異常公式曲绘 × 25時 MV VISUAL CHECK', 14, 28);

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
      ctx.fillStyle = '#EFECE4';
      ctx.font = '700 13px Consolas, "Microsoft YaHei", sans-serif';
      ctx.fillText(`${String(i + 1).padStart(2, '0')} ${res.title} (${t.toFixed(1)}s)`, x + 4, y + 17);
      ctx.drawImage(im, x, y + head, tw, th);
      console.log(`v47 ${String(i + 1).padStart(2, '0')} (${t.toFixed(2)}s) — ${res.title} [${res.room}]`);
    }
    writeFileSync(`${OUT}/v47-all35.jpg`, sheet.toBuffer('image/jpeg', 90));
    await page.close();
    console.log('ALL35 SUMMARY:', JSON.stringify({ errors: summary.v47.errors.length, warnings: summary.v47.warnings.length }));
    if (summary.v47.errors.length) process.exitCode = 1;
  } else {
    await captureVersion(47);
    await captureVersion(46);

    for (let sheet = 0; sheet < 2; sheet++) {
      const slice = SHOTS.slice(sheet * 6, sheet * 6 + 6);
      const tw = 640, th = 360, head = 34;
      const canvas = createCanvas(tw * 2 + 12, slice.length * (th + head) + 46);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0D0E14';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#9EA4B0';
      ctx.font = '700 21px Consolas, sans-serif';
      ctx.fillText('V46 (BEFORE · POP-ANIME PV)', 16, 30);
      ctx.fillStyle = '#DF3A1E';
      ctx.fillText('V47 (AFTER · HEAT ABNORMAL × 25-JI MV)', tw + 24, 30);

      for (let r = 0; r < slice.length; r++) {
        const [id, rawT, label] = slice[r];
        const y = 46 + r * (th + head);
        ctx.fillStyle = '#EFECE4';
        ctx.font = '700 17px Consolas, "Microsoft YaHei", sans-serif';
        ctx.fillText(`${id} · ${rawT.toFixed(2)}s · ${label}`, 16, y + 23);
        const im46 = await loadImage(`${OUT}/v46/${id}.jpg`);
        const im47 = await loadImage(`${OUT}/v47/${id}.jpg`);
        ctx.drawImage(im46, 0, y + head, tw, th);
        ctx.drawImage(im47, tw + 12, y + head, tw, th);
      }
      writeFileSync(`${OUT}/compare-${sheet + 1}.jpg`, canvas.toBuffer('image/jpeg', 92));
    }
    writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(summary, null, 2));
    console.log('SUMMARY:', JSON.stringify({
      v47Errors: summary.v47.errors.length,
      v47Warnings: summary.v47.warnings.length,
      v46Errors: summary.v46.errors.length,
      determinismAllPass: summary.v47.determinism.every(d => d.equal),
    }));
    if (summary.v47.errors.length || summary.v46.errors.length) process.exitCode = 1;
  }
} finally {
  await browser.close();
  await new Promise(r => service.server.close(r));
}
