// Headless frame-by-frame comparison with the original pre-Eclipse editorial rules.
// Pass a saved cut chart as an optional second reference for the local working version.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { applyV16Edit } from '../src/v16_edit.mjs';
import { applyV17Edit } from '../src/v17_edit.mjs';
import { applyV18Edit } from '../src/v18_edit.mjs';
import { applyV20Edit } from '../src/v20_edit.mjs';
import { applyV24Finale } from '../src/v24_finale.mjs';
import { cameraAt, editorialShotAt, transitionAt } from '../src/transitions.mjs';
import { v44RushAt, isRushPaper } from '../src/v44_rush.mjs';
import { lineArtEntry, montageAt } from '../src/v30_montage.mjs';
import { skies } from '../src/v45_orbits.mjs';
const json = (file) => JSON.parse(readFileSync(new URL('../' + file + '.json', import.meta.url)));
const data = {
  config: json('config'),
  cues: json('data/cues'),
  shots: json('data/shots'),
  lyrics: existsSync(new URL('../data/lyrics.json', import.meta.url)) ? json('data/lyrics') : { lines: [] },
  features: json('data/audio_features'),
  v22Rhythm: json('data/v22_rhythm'),
};
applyV16Edit(data, json('data/v16_cold_shots'), json('data/v16_climax_shots'));
applyV17Edit(data, json('data/v17_front_shots'));
applyV18Edit(data, json('data/v18_shots'));
applyV20Edit(data, json('data/v20_finale_shots'));
applyV24Finale(data);
for (const n of [19, 22, 23, 25, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 40, 44]) data['v' + n] = true;
const old = { ...data };
data.v45 = true;
const reference = process.argv[2] ? JSON.parse(readFileSync(process.argv[2])) : null;
let row = 0,
  lineFrames = 0,
  cutaway = 0;
const windows = new Set(),
  locations = new Set(),
  inserts = new Set(),
  rush = new Set(),
  transitions = new Set();
const frames = Math.ceil(data.config.duration * 60);
for (let i = 0; i < frames; i++) {
  const t = i / 60,
    shot = editorialShotAt(data, t),
    cut = v44RushAt(data, t),
    tr = transitionAt(data, t),
    style = montageAt(data, shot, t);
  const camera = cameraAt(data, t);
  for (const val of [camera.panX, camera.panY, camera.zoom, camera.roll]) assert.ok(Number.isFinite(val));
  const previous = v44RushAt(old, t);
  for (const key of ['frame', 'insert', 'sketch', 'pose', 'start', 'end'])
    assert.equal(cut?.[key], previous?.[key]);
  assert.equal(style, montageAt(old, shot, t));
  assert.deepEqual(tr, transitionAt(old, t));
  if (reference) {
    while (i >= reference[row].end) row++;
    const r = reference[row];
    assert.deepEqual(
      [shot.id, cut?.frame, cut?.insert, cut?.sketch, tr?.type, style],
      [r.shot, r.cut, r.insert, r.sketch, r.tr, r.style],
      String(i),
    );
  }
  if (cut) rush.add(cut.frame);
  if (tr) transitions.add(tr.toShot);
  if (cut?.insert && !style) inserts.add(cut.frame);
  if (style?.endsWith('-city')) {
    const segment = data.cues.scenes.findLast((s) => s.start <= t + 1e-8).segment;
    assert.ok(skies[segment], 'no sky at ' + i);
    if (!windows.has(shot.id)) assert.equal(i, Math.round(60 * lineArtEntry(shot, data)));
    windows.add(shot.id);
    locations.add(segment);
    lineFrames++;
  } else if (
    style === 'eye-ink' ||
    style === 'eye-negative' ||
    (!style && (cut?.sketch || isRushPaper(data, t)))
  )
    cutaway++;
}
assert.equal(frames, 14553);
assert.equal(data.shots.shots.length, 195);
assert.equal(windows.size, 27);
assert.equal(lineFrames, 900);
console.log({
  frames,
  cityCuts: windows.size,
  cityStages: locations.size,
  lineFrames,
  cutawayFrames: cutaway,
  rush: rush.size,
  transitions: transitions.size,
  inserts: inserts.size,
});
