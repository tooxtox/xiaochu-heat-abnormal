// V38 影调表：实测每个场景段的亮度分布，按目标区间反解影调参数，写入 data/v38_grade.json。
//
//   node tools/v38_tone_table.mjs            # 实测（关闭收尾层）→ 生成 data/v38_grade.json
//   node tools/v38_tone_table.mjs --audit    # 再测一遍（开启收尾层），打印前后对照
//   node tools/v38_tone_table.mjs --samples 8 --width 480 --height 270
//
// 为什么不在渲染时做自动曝光：逐帧自动曝光会让镜头内亮度随内容抽动，而且同一时刻
// 必须先渲完整段才能求统计量，破坏可寻址性。表是静态数据，渲染时只查表。
import { chromium } from 'playwright';
import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { projectRoot, startServer } from './serve.mjs';
import { segmentKey } from '../src/grade.mjs';

const root = projectRoot;
const argv = process.argv.slice(2);
const arg = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback; };
const flag = name => argv.includes(`--${name}`);
const samples = Number(arg('samples', 6));
const width = Number(arg('width', 480)), height = Number(arg('height', 270));
const edition = arg('edition', '38');
const outFile = path.join(root, 'data/v38_grade.json');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// 每个 look 的目标区间。default 不动：只有实测明显越界才处理。
// corridor 只在被压死时抬（数据走廊本身是暗调，但字与界面很亮）；memory 收白场并加中间调反差；
// server 用增益把 p99 拉到目标（房间整体偏暗时 gamma 抬不动窄带分布）。
const LOOKS = {
  server: { mean: 0.24, p99: 0.80, sat: 1.06, darkGamma: [1.0, 1.6], finish: { bloom: 0.16, vignette: 0.24, grain: 0.06 } },
  corridor: { mean: 0.16, p99: 0.70, sat: 1.04, darkGamma: [1.0, 1.5], finish: { bloom: 0.12, vignette: 0.22, grain: 0.055 } },
  memory: { mean: 0.72, p99: 0.92, sat: 1.0, brightGamma: [0.8, 1.0], finish: { bloom: 0.06, vignette: 0.16, grain: 0.045 } },
  transmission: { mean: 0.26, p99: 0.72, sat: 1.05, darkGamma: [1.0, 1.4], finish: { bloom: 0.14, vignette: 0.22, grain: 0.055 } },
  shutdown: { mean: 0.13, p99: 0.62, sat: 1.0, darkGamma: [1.0, 1.4], finish: { bloom: 0.08, vignette: 0.26, grain: 0.06 } },
  default: { mean: null, finish: { bloom: 0.11, vignette: 0.2, grain: 0.05 } },
};

function lookOf(scene) {
  if (scene.id === 10 && scene.start < 200) return 'server';      // 机房间奏（3D 机房）
  if (scene.id === 10) return 'transmission';                      // 最后的城市与信号
  if (scene.id === 7) return 'memory';                              // 窗边记忆 / 白底插镜
  if (scene.id === 11) return 'shutdown';                           // 逐盏熄灭的结尾
  if (scene.id === 2) return 'corridor';                            // 数据走廊
  return 'default';
}

// 实测 → 影调参数。out = (v*gain)^(1/gamma) + lift*(1-v)^2。
// 先用 gain 把 p99 带到目标白场，再用 gamma 把平均亮度带到目标：gamma = ln(mean*gain) / ln(target)。
function derive(stats, look) {
  const target = LOOKS[look];
  if (!target || target.mean === null) {
    // default：只有明显压死（且不是片头淡入）或明显过曝才动手。
    if (stats.mean < 0.05 && stats.start > 1) return derive(stats, 'corridor');
    if (stats.brightFrac > 0.7) return derive(stats, 'memory');
    return null;
  }
  const { mean, p99 } = stats;
  const tooDark = mean < target.mean - 0.03, tooBright = mean > target.mean + 0.05;
  // 每个 look 只处理自己声明的方向：只有暗向目标的 look 不去压亮段，反之亦然。
  if (!(tooDark && target.darkGamma) && !(tooBright && target.brightGamma)) return null;
  let gain = 1, gamma = 1, lift = 0;
  if (tooDark) {
    gain = clamp(target.p99 / Math.max(p99, 0.05), 1, 2.4);
    gamma = clamp(Math.log(clamp(mean * gain, 1e-3, 0.98)) / Math.log(target.mean), target.darkGamma[0], target.darkGamma[1]);
    lift = 0.012;
  } else {
    gain = clamp(target.p99 / Math.max(p99, 0.2), 0.72, 1);
    gamma = clamp(Math.log(clamp(mean * gain, 1e-3, 0.98)) / Math.log(target.mean), target.brightGamma[0], target.brightGamma[1]);
  }
  const tone = { lift: +lift.toFixed(4), gamma: +gamma.toFixed(4), gain: +gain.toFixed(4), sat: target.sat ?? 1 };
  return Math.abs(tone.gamma - 1) < 0.01 && Math.abs(tone.gain - 1) < 0.01 ? null : tone;
}

const browserPath = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const service = await startServer(root);
const browser = await chromium.launch({ headless: true, ...(browserPath ? { executablePath: browserPath } : {}) });
const measure = async (gradeOn) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${service.url}/?export=1&width=${width}&height=${height}&v=${edition}${gradeOn ? '' : '&grade=0'}`, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => typeof window.renderAt === 'function' && window.MV_READY === true, null, { timeout: 120000 });
  const scenes = await page.evaluate(() => window.MVData.cues.scenes.map(s => ({ id: s.id, start: s.start, label: s.label })));
  const duration = await page.evaluate(() => window.MVData.config.duration);
  const rows = [];
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i], end = scenes[i + 1]?.start ?? duration;
    const span = end - scene.start, stats = [];
    for (let k = 0; k < samples; k++) {
      const t = +(scene.start + span * (k + 0.5) / samples).toFixed(4);
      const s = await page.evaluate(async ({ t, width, height }) => {
        await window.renderAt(t, { width, height });
        const d = document.querySelector('#film').getContext('2d').getImageData(0, 0, width, height).data;
        const hist = new Uint32Array(256); let sum = 0, dark = 0, bright = 0;
        const n = d.length / 4;
        for (let p = 0; p < d.length; p += 4) {
          const l = Math.round(0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]);
          hist[l]++; sum += l; if (l < 24) dark++; if (l > 200) bright++;
        }
        const pick = q => { let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * q) return v; } return 255; };
        return { mean: sum / n / 255, p05: pick(0.05) / 255, p50: pick(0.5) / 255, p95: pick(0.95) / 255, p99: pick(0.99) / 255, darkFrac: dark / n, brightFrac: bright / n };
      }, { t, width, height });
      stats.push(s);
    }
    const avg = key => stats.reduce((a, s) => a + s[key], 0) / stats.length;
    rows.push({
      key: segmentKey(scene), id: scene.id, label: scene.label, start: scene.start, end, look: lookOf(scene),
      mean: avg('mean'), p05: avg('p05'), p50: avg('p50'), p95: avg('p95'), p99: avg('p99'), darkFrac: avg('darkFrac'), brightFrac: avg('brightFrac'),
    });
  }
  await page.close();
  return { rows, errors };
};

try {
  if (flag('audit')) {
    const table = JSON.parse(readFileSync(outFile, 'utf8'));
    const before = await measure(false), after = await measure(true);
    console.log('segment        look      mean    p95     p99     dark%   bright%');
    for (let i = 0; i < before.rows.length; i++) {
      const b = before.rows[i], a = after.rows[i];
      console.log(`${b.key.padEnd(8)} ${String(b.id).padStart(2)} ${b.look.padEnd(9)} ${b.mean.toFixed(3)}→${a.mean.toFixed(3)}  ${b.p95.toFixed(2)}→${a.p95.toFixed(2)}  ${b.p99.toFixed(2)}→${a.p99.toFixed(2)}  ${(b.darkFrac * 100).toFixed(0).padStart(3)}→${(a.darkFrac * 100).toFixed(0).padStart(3)}  ${(b.brightFrac * 100).toFixed(0).padStart(3)}→${(a.brightFrac * 100).toFixed(0).padStart(3)}  ${b.label}`);
    }
    const mean = rows => rows.reduce((s, r) => s + r.mean * (r.end - r.start), 0) / rows.reduce((s, r) => s + (r.end - r.start), 0);
    console.log(`weighted mean ${mean(before.rows).toFixed(3)} → ${mean(after.rows).toFixed(3)}`);
    if (after.errors.length) { console.error('page errors:'); for (const e of after.errors) console.error('  ' + e); process.exitCode = 1; }
  } else {
    const { rows, errors } = await measure(false);
    const segments = {};
    for (const row of rows) {
      const tone = derive(row, row.look);
      const entry = { look: row.look, finish: LOOKS[row.look].finish };
      if (tone) entry.tone = tone;
      segments[row.key] = entry;
      console.log(`${row.key.padEnd(8)} ${String(row.id).padStart(2)} ${row.look.padEnd(9)} mean=${row.mean.toFixed(3)} p95=${row.p95.toFixed(2)} p99=${row.p99.toFixed(2)} dark=${(row.darkFrac * 100).toFixed(0)}% bright=${(row.brightFrac * 100).toFixed(0)}%  ${tone ? JSON.stringify(tone) : '(untouched)'}  ${row.label}`);
    }
    const table = {
      schemaVersion: 1,
      note: 'V38 影调表：tools/v38_tone_table.mjs 实测生成；渲染时只查表，不做逐帧自动曝光。',
      measuredAt: { width, height, samples, edition },
      segments,
    };
    writeFileSync(outFile, JSON.stringify(table, null, 1), 'utf8');
    console.log(`wrote ${path.relative(root, outFile)} with ${Object.keys(segments).length} segments (${Object.values(segments).filter(s => s.tone).length} toned).`);
    if (errors.length) { console.error('page errors:'); for (const e of errors) console.error('  ' + e); process.exitCode = 1; }
  }
} finally {
  await browser.close();
  await new Promise(resolve => service.server.close(resolve));
}
