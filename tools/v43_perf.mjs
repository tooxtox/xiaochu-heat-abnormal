// V43 导出管线耗时剖析：分别测量 renderAt（3D + 2D 图层）与 toDataURL（PNG 编码 + 回传）。
// node tools/v43_perf.mjs [--v 43] [--times 216.8,217.5,218.2]
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { projectRoot, startServer } from './serve.mjs';

const root = projectRoot;
const argv = process.argv.slice(2);
const arg = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback; };
const version = arg('v', '43');
const times = String(arg('times', '216.8,217.5,218.2')).split(',').map(Number);
const width = 1920, height = 1080;

const browserPath = ['C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const service = await startServer(root);
const browser = await chromium.launch({
  headless: true,
  ...(browserPath ? { executablePath: browserPath } : {}),
  args: ['--enable-gpu', '--enable-accelerated-2d-canvas', '--force-high-performance-gpu', '--use-angle=vulkan', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await page.goto(`${service.url}/?export=1&width=${width}&height=${height}&v=${version}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => typeof window.renderAt === 'function' && window.MV_READY === true, null, { timeout: 120000 });
  for (const t of times) {
    const result = await page.evaluate(async ({ t, width, height }) => {
      const canvas = document.querySelector('#film');
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      await window.renderAt(t, { width, height });           // 预热（建场景、升级、阴影）
      const a = performance.now();
      await window.renderAt(t, { width, height });
      const b = performance.now();
      const png = canvas.toDataURL('image/png');
      const c = performance.now();
      const raw = canvas.getContext('2d').getImageData(0, 0, width, height).data;
      const d = performance.now();
      return { renderMs: +(b - a).toFixed(1), pngMs: +(c - b).toFixed(1), readMs: +(d - c).toFixed(1), pngBytes: Math.round(png.length * 0.75), rawBytes: raw.length };
    }, { t, width, height });
    console.log(`t=${t}  renderAt=${result.renderMs}ms  toDataURL=${result.pngMs}ms  getImageData=${result.readMs}ms  png=${(result.pngBytes / 1e6).toFixed(2)}MB  raw=${(result.rawBytes / 1e6).toFixed(2)}MB`);
  }
} finally {
  await browser.close();
  await new Promise(resolve => service.server.close(resolve));
}
