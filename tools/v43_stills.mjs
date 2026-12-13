// V43 三维布景静帧：按场地或指定时间出图，用于肉眼验收。
// node tools/v43_stills.mjs [--v 43] [--venues] [--times 12.5,40] [--prefix v43] [--width 1920] [--height 1080] [--out export]
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { projectRoot, startServer } from './serve.mjs';

const root = projectRoot;
const argv = process.argv.slice(2);
const arg = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback; };
const flag = name => argv.includes(`--${name}`);

const version = arg('v', '43');
const width = Number(arg('width', 1920)), height = Number(arg('height', 1080));
const prefix = arg('prefix', `v${version}`);
const outDir = path.resolve(root, arg('out', 'export'));
const dir = path.join(outDir, `${prefix}-stills`);
mkdirSync(dir, { recursive: true });

const browserPath = arg('browser', null) || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const service = await startServer(root);
const browser = await chromium.launch({
  headless: true,
  ...(browserPath ? { executablePath: browserPath } : {}),
  args: ['--enable-gpu', '--enable-accelerated-2d-canvas', '--force-high-performance-gpu', `--use-angle=${arg('angle', 'vulkan')}`, '--ignore-gpu-blocklist'],
});
const report = { version, width, height, frames: [], errors: [], warnings: [] };
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  page.on('pageerror', error => report.errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) report.errors.push(`console: ${message.text()}`);
    if (/CONTEXT_LOST_WEBGL/i.test(message.text())) report.errors.push('WebGL context lost');
    if (message.type() === 'warning' && /THREE|WebGL|shader/i.test(message.text())) report.warnings.push(message.text());
  });
  const extra = arg('query', '');
  await page.goto(`${service.url}/?export=${flag('bare') ? 0 : 1}&width=${width}&height=${height}&v=${version}${extra ? '&' + extra : ''}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => typeof window.renderAt === 'function' && window.MV_READY === true, null, { timeout: 120000 });
  const info = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const debug = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unknown',
      stages: (window.MVData?.v40Stages || []).map(stage => ({ title: stage.title, start: stage.start, end: stage.end })),
    };
  });
  report.renderer = info.renderer;
  console.log(`WebGL renderer: ${info.renderer}`);
  let targets = [];
  if (flag('venues')) {
    targets = info.stages.map((stage, index) => ({
      time: +(stage.start + Math.min(1.6, (stage.end - stage.start) * 0.4)).toFixed(3),
      label: `${String(index + 1).padStart(2, '0')}-${stage.title}`,
    }));
  } else {
    const times = String(arg('times', '')).split(',').map(s => Number(s.trim())).filter(n => Number.isFinite(n));
    if (!times.length) throw new Error('需要 --venues 或 --times');
    targets = times.map(time => ({ time, label: `t${time.toFixed(2).replace('.', 'p')}` }));
  }
  for (const target of targets) {
    const started = Date.now();
    const frame = await page.evaluate(async ({ t, width, height, bare }) => {
      if (bare) {
        // 只画三维布景，不叠人物、歌词与界面，用于验收建模本身。
        const data = window.MVData;
        const stage = (data.v40Stages || []).find(s => t >= s.start && t < s.end) || data.v40Stages[0];
        const shots = data.shots.shots || [];
        const shot = shots.find(s => t >= s.start && t < (s.end ?? Infinity)) || shots[0];
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const context = canvas.getContext('2d');
        context.scale(width / 1920, height / 1080);
        window.__space(context, stage.room, t, shot, { onset: 0.3, energy: 0.5, beat: 0.2 }, stage);
        return { png: canvas.toDataURL('image/png').split(',')[1], stage: stage.title };
      }
      const canvas = document.querySelector('#film');
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      await window.renderAt(t, { width, height });
      return { png: canvas.toDataURL('image/png').split(',')[1], stage: window.MVData?.v40Stages?.find(s => t >= s.start && t < s.end)?.title ?? null };
    }, { t: target.time, width, height, bare: flag('bare') });
    const file = path.join(dir, `${prefix}-${target.label}.png`);
    writeFileSync(file, Buffer.from(frame.png, 'base64'));
    const elapsed = Date.now() - started;
    report.frames.push({ time: target.time, stage: frame.stage, file: path.relative(root, file), ms: elapsed });
    console.log(`${target.label} @ ${target.time}s (${frame.stage}) -> ${path.basename(file)}  ${elapsed}ms`);
  }
} finally {
  await browser.close();
  await new Promise(resolve => service.server.close(resolve));
}
writeFileSync(path.join(outDir, `${prefix}-stills.json`), JSON.stringify(report, null, 1), 'utf8');
if (report.errors.length) { console.error('page errors:'); for (const error of report.errors) console.error('  ' + error); process.exitCode = 1; }
