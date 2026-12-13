import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { startServer } from './serve.mjs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const v = process.argv.includes('--old') ? 44 : 45;
const subset = process.argv
  .find((a) => a.startsWith('--only='))
  ?.slice(7)
  .split(',')
  .map(Number);
const fast = process.argv.includes('--bare');
const folder = 'export/v45';
const modes = fast ? ['set'] : v === 44 ? ['set', 'full'] : ['set', 'near', 'medium', 'far', 'full'];
for (const mode of modes) mkdirSync(folder + '/' + v + '-' + mode, { recursive: true });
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
const report = { version: v, frames: [], errors: [], warnings: [] };
const times = [
  2.65, 6.75, 20.45, 26.7, 32.54, 36.87, 43.56, 48.55, 54.33, 59.33, 65.27, 72.85, 77.55, 81.62, 86.74,
  101.67, 113.45, 117.07, 120.37, 125.53, 131.01, 155.5, 175.58, 190.52, 195.47, 200.62, 207.64, 211.46,
  213.63, 217.16, 222.61, 227.53, 230.8, 234.53, 239.8,
];
let page;
try {
  for (let i = 0; i < 35; i++) {
    if (subset && !subset.includes(i + 1)) continue;
    if (!page || (v === 44 && i % 7 === 0)) {
      if (page) await page.close();
      page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
      page.on('pageerror', (e) => {
        console.error(e);
        report.errors.push(e.message);
      });
      page.on('response', (r) => {
        if (r.status() >= 400 && !r.url().includes('favicon')) report.errors.push(r.url());
      });
      page.on('console', (m) => {
        if (m.type() === 'error' && !m.text().includes('404')) report.errors.push(m.text());
        if (m.type() === 'warning' && /GL_|THREE|WebGL/.test(m.text())) report.warnings.push(m.text());
      });
      await page.goto(service.url + '/?v=' + v + '&export=1&width=1920&height=1080');
      await page.waitForFunction(() => window.MV_READY, null, { timeout: 90000 });
      Object.assign(
        report,
        await page.evaluate(() => ({
          gpu: window.v45GPU,
          shots: MVData.shots.shots.length,
          lyrics: MVData.lyrics.lines.length,
          stages: MVData.v40Stages.length,
        })),
      );
    }
    const id = String(i + 1).padStart(2, '0');
    const time = Math.round(times[i] * 60) / 60;
    for (const mode of modes) {
      const { image, ...result } = await page.evaluate(
        async ({ i, t, mode, repeat }) => {
          const cue = MVData.v40Stages[i];
          if (t < cue.start || t >= cue.end) throw Error(cue.title + ' timestamp');
          const { shotAt } = await import('/src/film.mjs'),
            { musicState } = await import('/src/scene_layers.mjs');
          const sh = shotAt(t, MVData),
            music = musicState(MVData, t);
          const canvas = mode === 'full' ? document.querySelector('#film') : document.createElement('canvas');
          canvas.width = 1920;
          canvas.height = 1080;
          const c = canvas.getContext('2d');
          async function draw() {
            const start = performance.now();
            if (mode === 'full') await renderAt(t, { width: 1920, height: 1080 });
            else {
              const entry = __space.prepare?.(cue.room);
              __space.study = entry?.studies?.[mode];
              __space(c, cue.room, t, sh, music, cue);
              __space.study = null;
            }
            c.getImageData(0, 0, 1, 1);
            return performance.now() - start;
          }
          const ms = await draw(),
            info = __space.info,
            image = canvas.toDataURL('image/jpeg', 0.96);
          const pixels = repeat ? c.getImageData(0, 0, 1920, 1080).data : null;
          const warm = repeat ? await draw() : null;
          const repeatPixels = repeat ? c.getImageData(0, 0, 1920, 1080).data : null;
          const other = repeat ? new Uint32Array(repeatPixels.buffer) : null;
          return {
            title: cue.title,
            room: cue.room,
            shot: sh.id,
            from: cue.start,
            to: cue.end,
            ms,
            warm,
            info,
            image,
            equal: repeat ? new Uint32Array(pixels.buffer).every((x, i) => x === other[i], null) : null,
          };
        },
        { i, t: time, mode, repeat: v === 45 && (mode === 'full' || mode === 'set') },
      );
      const bytes = Buffer.from(image.split(',')[1], 'base64');
      writeFileSync(folder + '/' + v + '-' + mode + '/' + id + '.jpg', bytes);
      report.frames.push({
        id,
        time,
        mode,
        ...result,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      });
      console.log(id, mode, result.title, Math.round(result.ms), result.equal);
    }
    try {
      report.frames.at(-1).gpuMiB = Number(
        execFileSync('nvidia-smi', ['--query-gpu=memory.used', '--format=csv,noheader,nounits'], {
          encoding: 'utf8',
          windowsHide: true,
        }).trim(),
      );
    } catch {}
  }
} finally {
  writeFileSync(
    folder + '/' + v + (fast ? '-bare' : '') + (subset ? '-subset' : '') + '.json',
    JSON.stringify(report, null, 2),
  );
  await browser.close();
  service.server.close();
}
if (report.errors.length || report.frames.some((f) => f.equal === false))
  throw Error(JSON.stringify(report.errors) + ' / check equality');
