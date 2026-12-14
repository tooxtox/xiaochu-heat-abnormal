// Check actual set placements, the shared contact clock, and backwards seeks without a browser.
import assert from 'node:assert/strict';
import * as T from 'three';
import { design, layout } from '../src/v45_sets.mjs';
import { bindDamage, blackStar, strikes } from '../src/v45_blackstar.mjs';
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
    assert.equal(scene.userData.star, null);
    sample(IMPACT_BEAT - 0.15);
    assert.ok(scene.userData.star);
  }
}
assert.equal(targets, 37);
console.log(
  Object.keys(strikes).length,
  'venues,',
  targets,
  'beam contacts, reversible damage and impact verified',
);
