// Exercise the real venue registry without needing the private lyrics or soundtrack.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareV40Stages } from '../src/v40_stages.mjs';
import { frontRooms } from '../src/v40_front_3d.mjs';
import { middleRooms } from '../src/v40_middle_3d.mjs';
import { finalRooms } from '../src/v40_final_3d.mjs';
import { lightingFor } from '../src/v46_lighting.mjs';
import { M } from '../src/v43_kit_3d.mjs';
import { currentEdition } from '../src/edition.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const { stages } = prepareV40Stages({
  config: read('../config.json'), cues: read('../data/cues.json'), shots: read('../data/v17_front_shots.json'),
}, frontRooms, middleRooms, finalRooms);
assert.equal(currentEdition, 46);
assert.equal(stages.length, 35);
for (const { room } of stages) {
  const { bounce, rim, power, gain } = lightingFor(room);
  assert.ok(bounce.isColor && rim.isColor && power > 0 && gain > 0, room);
}
await import('./check_v45.mjs');
for (const [material, finish] of [
  [M.steel(), 'brushed'], [M.copper(), 'brushed'], [M.concrete(), 'mineral'],
  [M.painted('#395c61'), 'enamel'], [M.glass(), 'plain'], [M.rubber(), 'fine'],
]) assert.equal(material.userData.finish, finish);
console.log('V46 lighting profiles and surface selection passed for ' + stages.length + ' venues');

const { Scene, DirectionalLight, WebGLRenderTarget } = await import('../node_modules/three/build/three.module.js');
const { releaseShadows } = await import('../src/v46_lighting.mjs');
const scene = new Scene();
const light = new DirectionalLight();
scene.add(light);
light.shadow.map = new WebGLRenderTarget(8, 8);
let releases = 0;
light.shadow.map.addEventListener('dispose', () => releases++);
releaseShadows(scene);
releaseShadows(scene);
assert.equal(releases, 1);
assert.equal(light.shadow.map, null);
assert.equal(light.shadow.needsUpdate, true);
