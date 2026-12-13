import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { existsSync, readFileSync, writeFileSync, mkdirSync, globSync, statSync } from 'node:fs';
import { validateBytes } from 'gltf-validator';
import path from 'node:path';
import { createHash } from 'node:crypto';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const manifest = {
  generator: 'Blender 4.5.17 LTS / tools/build_models.py',
  license: 'Original geometry and textures, see LICENSE',
  models: {},
  textures: {},
  source: 'tools/modeling/paint.py and decals.py. Type from bundled Noto Sans JP (OFL).',
};
// A test rebuild must not unregister previously shipped models.
const indexPath = 'assets/model-manifest.json';
const rawFiles = globSync('work/v45/raw/*/*.glb');
if (!rawFiles.length) throw Error('Run tools/build_models.py first');
if (existsSync(indexPath) && !process.argv.includes('--clean-index')) {
  manifest.models = JSON.parse(readFileSync(indexPath, 'utf8')).models;
}
for (const file of globSync('assets/textures/*/*').sort()) {
  if (!/\.(ktx2|png)$/.test(file)) continue;
  const data = readFileSync(file);
  manifest.textures[file.replaceAll('\\', '/')] = {
    bytes: data.length,
    sha256: createHash('sha256').update(data).digest('hex'),
  };
}
for (const src of globSync('work/v45/raw/*/*.glb').sort()) {
  const name = path.basename(src, '.glb'),
    category = path.basename(path.dirname(src));
  const raw = readFileSync(src);
  const result = await validateBytes(raw, { maxIssues: 1000 });
  if (result.issues.numErrors)
    throw Error(name + JSON.stringify(result.issues.messages.filter((m) => !m.severity).slice(0, 4)));
  const doc = await io.read(src);
  const dst = 'assets/models/' + category + '/' + name + '.glb';
  mkdirSync(path.dirname(dst), { recursive: true });
  await doc.transform(
    dedup(),
    prune({ keepAttributes: true }),
    weld(),
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium',
      quantizePosition: 16,
      quantizeNormal: 12,
      quantizeTexcoord: 16,
    }),
  );
  await io.write(dst, doc);
  const root = (await io.read(dst)).getRoot();
  let triangles = 0;
  for (const m of root.listMeshes())
    for (const p of m.listPrimitives()) {
      for (const semantic of ['POSITION', 'NORMAL', 'TEXCOORD_0']) {
        const a = p.getAttribute(semantic);
        if (!a || !a.getArray().every(Number.isFinite)) throw Error(name + ' ' + semantic);
      }
      triangles += p.getIndices().getCount() / 3;
    }
  const bytes = statSync(dst).size;
  const materials = root.listMaterials().map((m) => m.getName());
  manifest.models[name] = {
    path: dst,
    triangles,
    materials,
    rawBytes: raw.length,
    bytes,
    sha256: createHash('sha256').update(readFileSync(dst)).digest('hex'),
  };
  console.log(
    name,
    triangles,
    raw.length,
    bytes,
    root.listTextures().length,
    'textures',
    result.issues.numWarnings,
    'warnings',
  );
}
if (!manifest.models.turbine) throw Error('Run Blender test first');
writeFileSync('assets/model-manifest.json', JSON.stringify(manifest, null, 2) + '\n');
