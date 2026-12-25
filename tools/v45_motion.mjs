// Render real Three.js backgrounds on the MV clock, with a separate loop continuity test.
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { startServer } from './serve.mjs';
import assert from 'node:assert/strict';

const folder = 'export/v45';
const fps = 30;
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
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('404')) errors.push(msg.text());
  });
  await page.goto(service.url + '/?v=45&export=1&width=1280&height=720');
  await page.waitForFunction(() => window.MV_READY, null, { timeout: 90000 });
  await page.evaluate(async (showInk) => {
    const { musicState } = await import('/src/scene_layers.mjs');
    const { shotAt } = await import('/src/film.mjs');
    const { montageAt, lineArtEntry, drawFinaleMontage } = await import('/src/v30_montage.mjs');
    const resources = {
      makeCanvas: (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }),
      frontSpace: (ctx, which, t, shot, music, cue, ink) => __space(ctx, cue.room, t, shot, music, cue, ink),
    };
    resources.frontSpace.depthInk = true;
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.scale(2 / 3, 2 / 3);
    window.sampleBackground = (t) => {
      const cue = MVData.v40Stages.find((s) => t >= s.start && t < s.end);
      const shot = shotAt(t, MVData),
        music = musicState(MVData, t);
      const style = showInk && montageAt(MVData, shot, t);
      if (style && style.endsWith('-city')) {
        drawFinaleMontage(
          ctx,
          t,
          resources,
          cue,
          shot,
          music,
          style,
          lineArtEntry(shot, MVData),
          true,
          true,
          true,
        );
      } else __space(ctx, cue.room, t, shot, music, cue);
      return ctx;
    };
  }, process.argv.includes('--tide'));
  const loop = await page.evaluate(() => {
    function pixels(t) {
      return sampleBackground(t).getImageData(0, 0, 1280, 720).data;
    }
    function diff(a, b) {
      let sum = 0,
        peak = 0;
      for (let i = 0; i < a.length; i++) {
        const n = Math.abs(a[i] - b[i]);
        sum += n;
        peak = Math.max(peak, n);
      }
      return { mae: sum / (a.length * 0.75), peak };
    }
    const t = MVData.v40Stages[1].start;
    const repeat = [0, 0.5, 1.25, 2.5, 3.75].map((d) => diff(pixels(t + d), pixels(t + d + 4)));
    const across = [4, 8].map((d) => {
      const a = [-2, -1, 0, 1, 2].map((i) => pixels(t + d + i / 60));
      return a.slice(1).map((b, i) => diff(a[i], b).mae);
    });
    return { repeat, across };
  });
  mkdirSync(folder, { recursive: true });
  console.log(JSON.stringify(loop));
  writeFileSync(folder + '/loop.json', JSON.stringify(loop, null, 2));
  assert.deepEqual(errors, []);
  for (const sample of loop.repeat) assert.equal(sample.peak, 0);
  for (const row of loop.across) assert(row[1] > 0 && row[1] < 1.5 * Math.max(row[0], row[2]));
  if (!process.argv.includes('--check')) {
    const field = process.argv.includes('--eclipse');
    const sequences = process.argv.includes('--tide')
      ? {
          'tide-sets': [
            [43, 1],
            [48, 1],
            [54, 1],
            [57.55, 1],
            [65, 3],
            [70, 1],
            [76.25, 1],
            [88, 1],
            [113, 1],
            [126.7, 1.5],
            [130, 1],
            [189.5, 1],
            [195.35, 1.5],
            [199.6, 1],
            [206, 1.5],
            [210, 1.5],
            [215.5, 1],
            [221, 1],
            [226, 2],
            [228, 4],
            [232, 2],
          ],
        }
      : field || process.argv.includes('--star')
        ? {
            [field ? 'eclipse' : 'black-star']: [
              [62.8, 4],
              [86.8, 1],
              [129.5, 2],
              [194.7, 2],
              [201, 1],
              [206.3, 1.5],
              [210, 2.5],
              [215.5, 1.5],
              [225.9, 2.5],
              [229.6, 2],
            ],
          }
        : {
            corridor: [[2.75, 8]], // two full cycles, including the internal seam
            weather: [
              [1, 1.5],
              [53.35, 2],
              [47.4, 2],
              [210.18, 2],
              [212.8, 2],
              [233.1, 2],
            ],
          };
    for (const [name, clips] of Object.entries(sequences)) {
      const dir = 'work/v45/' + name;
      mkdirSync(dir, { recursive: true });
      let frame = 0;
      for (const [time, duration] of clips) {
        for (let i = 0; i < fps * duration; i++) {
          const encoded = await page.evaluate(
            (t) => sampleBackground(t).canvas.toDataURL('image/jpeg', 0.95).split(',')[1],
            time + i / fps,
          );
          writeFileSync(
            dir + '/' + String(frame++).padStart(4, '0') + '.jpg',
            Buffer.from(encoded, 'base64'),
          );
        }
        console.log(name, frame);
      }
      execFileSync(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-y',
          '-framerate',
          String(fps),
          '-i',
          dir + '/%04d.jpg',
          '-frames:v',
          String(frame),
          '-c:v',
          'libx264',
          '-crf',
          '15',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          folder + '/' + name + '.mp4',
        ],
        { windowsHide: true },
      );
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  service.server.close();
}
