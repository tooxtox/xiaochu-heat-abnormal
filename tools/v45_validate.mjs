import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright';
import { startServer } from './serve.mjs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { layout, plans } from '../src/v45_sets.mjs';
import { texturePaths } from '../src/v45_materials.mjs';

const root = 'export/v45';
const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const sum = (buf) => createHash('sha256').update(buf).digest('hex');
const { models, textures } = read('assets/model-manifest.json');
for (const [file, entry] of Object.entries(textures)) {
  assert.equal(sum(readFileSync(file)), entry.sha256, file);
}
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const [id, asset] of Object.entries(models)) {
  const bytes = readFileSync(asset.path);
  assert.equal(sum(bytes), asset.sha256, id);
  const doc = await io.read(asset.path);
  const geo = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives());
  assert.equal(
    geo.reduce((n, p) => n + p.getIndices().getCount() / 3, 0),
    asset.triangles,
  );
  for (const p of geo) {
    for (const name of ['POSITION', 'NORMAL', 'TEXCOORD_0'])
      assert(p.getAttribute(name)?.getArray().every(Number.isFinite), id);
    if (id === 'turbine')
      assert(p.getAttribute('TEXCOORD_1') && p.getMaterial().getOcclusionTextureInfo()?.getTexCoord() === 1);
  }
}
for (const name of texturePaths)
  assert.equal(
    readFileSync('assets/textures/' + name + '.ktx2')
      .subarray(1, 7)
      .toString(),
    'KTX 20',
  );
assert.equal(Object.keys(plans).length, 35);
for (const key of Object.keys(plans)) {
  const uses = new Set();
  const put = (name) => {
    assert(models[name], name);
    uses.add(name);
  };
  layout(key === 'relay' ? key : +key, put, put);
  assert(uses.size >= 3, key);
}
console.log(Object.keys(models).length, 'models,', texturePaths.length, 'textures, 35 layouts');
if (process.argv.includes('--shots')) await shots();
if (!process.argv.includes('--assets')) {
  const old = read(root + '/44.json'),
    current = read(root + '/45.json');
  for (const r of [old, current]) {
    assert.equal(r.shots, 195);
    assert.equal(r.lyrics, 126);
    assert.equal(r.stages, 35);
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.warnings, []);
    const modes = r === old ? ['set', 'full'] : ['set', 'near', 'medium', 'far', 'full'];
    assert.equal(r.frames.length, modes.length * 35);
    assert.equal(new Set(r.frames.map((f) => f.id + f.mode)).size, r.frames.length);
    for (const f of r.frames) {
      assert(modes.includes(f.mode));
      const file = root + '/' + r.version + '-' + f.mode + '/' + f.id + '.jpg';
      const bytes = readFileSync(file);
      assert.equal(sum(bytes), f.sha256, file);
      const image = await loadImage(bytes);
      assert.equal(image.width, 1920);
      assert.equal(image.height, 1080);
      if (r === current && ['set', 'full'].includes(f.mode)) {
        assert.equal(f.equal, true, file);
        const ref = old.frames.find((a) => a.mode === f.mode && a.room === f.room);
        assert.equal(ref.time, f.time, file);
        assert(existsSync(root + '/compare-' + f.mode + '/' + f.id + '.jpg'));
      }
    }
  }
  console.log('245 stills checked, 70 same-time pairs and 70 exact repeated frames.');
}
async function shots() {
  const server = await startServer();
  const browser = await chromium.launch({
    executablePath: [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find(existsSync),
    args: [
      '--enable-gpu',
      '--force-high-performance-gpu',
      '--use-angle=vulkan',
      '--disable-accelerated-2d-canvas',
      '--ignore-gpu-blocklist',
    ],
  });
  try {
    const page = await browser.newPage(),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text());
    });
    await page.goto(server.url + '/?v=45&width=480&height=270&export=1');
    await page.waitForFunction(() => window.MV_READY, null, { timeout: 90000 });
    const n = await page.evaluate(() => MVData.shots.shots.length);
    assert.equal(n, 195);
    mkdirSync(root, { recursive: true });
    const records = [],
      sheets = [];
    for (let i = 0; i < n; i++) {
      const { url, ...row } = await page.evaluate(async (i) => {
        const { musicState } = await import('/src/scene_layers.mjs');
        const shot = MVData.shots.shots[i],
          t = (shot.start + shot.end) / 2;
        const cue = MVData.v40Stages.find((s) => s.start <= t && t < s.end);
        const c = document.createElement('canvas');
        c.width = 480;
        c.height = 270;
        const ctx = c.getContext('2d');
        ctx.scale(0.25, 0.25);
        __space(ctx, cue.room, t, shot, musicState(MVData, t), cue);
        return { t, id: shot.id, room: cue.room, ...__space.info, url: c.toDataURL('image/png') };
      }, i);
      const j = i % 50;
      if (!j) sheets.push(createCanvas(5 * 280, 10 * 174));
      const ctx = sheets.at(-1).getContext('2d');
      const bytes = Buffer.from(url.split(',')[1], 'base64');
      const img = await loadImage(bytes);
      const x = (j % 5) * 280,
        y = Math.floor(j / 5) * 174;
      ctx.drawImage(img, x, y, 280, 157);
      ctx.fillStyle = '#dee8ed';
      ctx.fillText('#' + row.id + '  ' + row.t.toFixed(3) + 's  ' + row.room, x + 4, y + 170);
      records.push({ ...row, hash: sum(bytes) });
    }
    assert.deepEqual(errors, []);
    sheets.forEach((s, i) =>
      writeFileSync(root + '/shots-' + (i + 1) + '.jpg', s.toBuffer('image/jpeg', 93)),
    );
    writeFileSync(root + '/shots.json', JSON.stringify(records, null, 2));
    console.log('195 original shot midpoints rendered');
  } finally {
    await browser.close();
    server.server.close();
  }
}
