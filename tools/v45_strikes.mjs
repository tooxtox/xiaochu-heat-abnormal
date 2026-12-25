// Check actual set placements, the shared contact clock, and backwards seeks without a browser.
import assert from 'node:assert/strict';
import * as T from 'three';
import { design, layout } from '../src/v45_sets.mjs';
import { bindDamage, blackStar, strikes } from '../src/v45_blackstar.mjs';
import { skies } from '../src/v45_orbits.mjs';
import { createDischarge, inkPhase } from '../src/v45_radiation.mjs';
import { branchFloats, writeBranches } from '../src/v35_city_ink_wrap.mjs';
import { unmoor, horizonTrack } from '../src/v45_tide.mjs';
import { cadence } from '../src/v45_edit.mjs';
import { IMPACT_BEAT } from '../src/v25_impact.mjs';

let targets = 0;
for (const [key, timeline] of Object.entries(strikes)) {
  const id = +key;
  const scene = new T.Scene(),
    placements = new Map(),
    updates = [],
    targetsInSet = [];
  layout(
    id,
    (name, x, y, z) => {
      if (!placements.has(name)) placements.set(name, []);
      placements.get(name).push(new T.Matrix4().makeTranslation(x, y, z));
    },
    () => {},
  );
  bindDamage(id, placements, scene, (pivot) => targetsInSet.push(pivot), updates);
  const draw = blackStar(scene, design(id));
  const camera = new T.PerspectiveCamera(45, 16 / 9, 0.12, 260);
  camera.position.set(3, 5, 10);
  const sample = (time) => {
    updates.forEach((fn) => fn(time));
    draw(time, camera, { star: new T.Vector3(0, 16, -48) }, 0, { start: 225.85, end: 229.633333 }, false);
    scene.updateMatrixWorld();
    return targetsInSet.map((p) => p.matrixWorld.toArray());
  };
  sample(timeline[0][0]);
  assert.equal(scene.userData.blackStar.weather.ink, false);
  assert.ok(scene.userData.star);
  draw(timeline[0][0], camera, {}, 0, { start: 0, end: 243 }, false, { age: 0.21, duration: 0.4 });
  assert.equal(scene.userData.blackStar.weather.ink, true);
  const contacts = timeline.filter((e) => e[4] !== 'ground');
  assert.equal(contacts.length, targetsInSet.length);
  const rest = sample(timeline[0][0] - 1);
  for (const [i, [t]] of contacts.entries()) {
    const before = sample(t - 0.1);
    assert.equal(scene.userData.blackStar.active, t);
    assert.deepEqual(before[i], rest[i]);
    assert.deepEqual(sample(t)[i], rest[i]);
    const after = sample(t + 0.6);
    assert.notDeepEqual(after[i], rest[i]);
    assert.deepEqual(sample(t - 0.1), before);
    assert.deepEqual(sample(t + 0.6), after);
    targets++;
  }
  if (id === 32) {
    assert.equal(timeline.at(-1)[0], IMPACT_BEAT);
    sample(IMPACT_BEAT + 0.15);
    assert.ok(scene.userData.star);
    const endRadius = scene.userData.blackStar.radius;
    const centre = scene.userData.star.clone();
    sample(IMPACT_BEAT - 0.15);
    assert.deepEqual(scene.userData.star, centre);
    assert.ok(scene.userData.blackStar.radius < endRadius);
    assert.ok(endRadius > 48);
  }
}
assert.equal(targets, 37);
assert.equal(Object.keys(skies).length, 21);
assert.ok(skies[33][3] >= skies[32][3]);
// A single depth-tested V35 mesh belongs to the scene, including on seeks.
{
  const scene = new T.Scene();
  const draw = createDischarge(scene, 19);
  const camera = new T.PerspectiveCamera(45, 16 / 9, 0.12, 260);
  const star = new T.Vector3(5, 18, -75);
  const lines = scene.getObjectByName('V35 city discharge');
  assert.ok(lines.isLineSegments && lines.material.depthTest && !lines.material.depthWrite);
  assert.ok(!lines.visible);
  const cue = { age: 0, duration: 0.5 };
  draw(cue, camera, star, 19);
  assert.ok(lines.visible && lines.geometry.drawRange.count > 0);
  const snapshot = () => lines.geometry.attributes.position.array.slice(0, lines.geometry.drawRange.count * 3);
  const start = snapshot();
  cue.age = 0.42;
  draw(cue, camera, star, 19);
  const full = snapshot();
  assert.equal(full.length, branchFloats);
  draw(cue, camera, star, 19.01);
  assert.ok(snapshot().every((v,i) => Math.abs(v-full[i]) < 0.011));
  draw(cue, camera, new T.Vector3(0, 0, 8), 19);
  assert.ok(!lines.visible);
  draw({ ...cue, age: 0 }, camera, star, 19);
  assert.deepEqual(snapshot(), start);
  draw(null, camera, star, 19);
  assert.ok(!lines.visible);
}
const vertices = new Float32Array(branchFloats);
const drawStroke = (age) => {
  const ink = { age, duration: 0.5 };
  const written = writeBranches(vertices, ink, inkPhase(ink), { x: 0, y: 0, z: 0 }, 12, -21);
  return Array.from(vertices.subarray(0, written));
};
const early = drawStroke(0),
  finished = drawStroke(0.4);
assert.equal(finished.length, (13 * 7 + 7 * 3) * 6);
assert.ok(finished.length > early.length);
assert.deepEqual(drawStroke(0), early);
assert.deepEqual(drawStroke(0.4), finished);
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(45, 16 / 9, 0.12, 260);
const update = unmoor(scene);
for (const o of scene.children) {
  assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite));
}
for (let n = 0; n < 6; n++) {
  const shot = { id: 4114 + n };
  const t = 229.64 + n * 0.33;
  horizonTrack({ camera, shot, t });
  update(t);
  assert.ok(camera.position.z > 7);
}
const raw = {
  start: 210.3,
  duration: 1 / 6,
  angle: { push: 0.1, scale: 1, panX: 0.05, roll: 0.01 },
  fx: {},
  isHalf: true,
};
assert.ok(cadence({ ...raw, age: 0.16 }).angle.scale > cadence({ ...raw, age: 0 }).angle.scale);
console.log(
  '21 star venues, 37 structural failures, V35 discharge, six horizon cuts and reversible movement verified',
);
