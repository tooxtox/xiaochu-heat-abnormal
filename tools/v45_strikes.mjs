// Check actual set placements, the shared contact clock, and backwards seeks without a browser.
import assert from 'node:assert/strict';
import * as T from 'three';
import { design, layout } from '../src/v45_sets.mjs';
import { bindDamage, blackStar, strikes } from '../src/v45_blackstar.mjs';
import { releaseAt } from '../src/v45_release.mjs';
import { contextAt, stageCamera, stageTransition } from '../src/v45_edit.mjs';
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
  // The fan must include strokes longer than the full screen diagonal in every quadrant.
  const quadrants = new Set();
  scene.traverse((obj) => {
    const brush = obj.geometry?.getAttribute('brush');
    if (!brush) return;
    const points = obj.geometry.getAttribute('position');
    for (let n = 0; n < brush.count; n++) {
      if (points.getX(n) > 2.04) quadrants.add((4 + Math.floor((brush.getX(n) * 2) / Math.PI)) % 4);
    }
  });
  assert.deepEqual([...quadrants].sort(), [0, 1, 2, 3]);
  const contacts = timeline.filter((e) => e[4] !== 'ground');
  assert.equal(contacts.length, targetsInSet.length);
  const rest = sample(timeline[0][0] - 1);
  for (const [i, [t]] of contacts.entries()) {
    assert.ok(releaseAt(id, t - 0.22).charge > 0.9);
    assert.equal(releaseAt(id, t).attack, 1);
    assert.ok(releaseAt(id, t + 0.05).punch > 0.45);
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
const stages = ['corridor', 'rebuild-3', 'star', 'impact', 'rebuild-33'].map((room, i) => ({
  room,
  start: 10 * i,
  end: 10 * (i + 1),
  id: 1,
}));
const data = { v45: true, v40Stages: stages };
const shot = { id: 101, mode: 'world', start: 10, end: 14 };
assert.equal(contextAt({ ...data, v45: false }, 10), null);
assert.equal(contextAt(data, 10).id, 3);
assert.equal(stageCamera(contextAt(data, 3), shot, 3, null, 1).enabled, false);
assert.equal(stageTransition(data, 10, shot, { id: 100 }, 10 - 1 / 60).type, 'exposure-cut');
assert.equal(stageTransition(data, 20, { ...shot, start: 20, end: 23 }, shot, 20 - 1 / 60), null);
assert.equal(stageTransition(data, 40, { ...shot, start: 40, end: 43 }, shot, 40 - 1 / 60), null);
console.log(
  Object.keys(strikes).length,
  'venues,',
  targets,
  'structural failures, reversible damage and impact verified',
);
