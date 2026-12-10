// Verify the 3D location layout against the unchanged V38 editorial data.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { applyV16Edit } from '../src/v16_edit.mjs';
import { applyV17Edit } from '../src/v17_edit.mjs';
import { applyV18Edit } from '../src/v18_edit.mjs';
import { applyV20Edit } from '../src/v20_edit.mjs';
import { applyV24Finale } from '../src/v24_finale.mjs';
import { prepareV40Stages, v40StageAt } from '../src/v40_stages.mjs';
import { frontRooms } from '../src/v40_front_3d.mjs';
import { middleRooms } from '../src/v40_middle_3d.mjs';
import { finalRooms } from '../src/v40_final_3d.mjs';

const read = async file => readFile(new URL(file, import.meta.url));
const json = async file => JSON.parse(await read(file));
const [config,cues,shots,lyrics,v16Cold,v16Climax,v17,v18,v20,provenance,audio] = await Promise.all([
  json('../config.json'),json('../data/cues.json'),json('../data/shots.json'),json('../data/lyrics.json'),
  json('../data/v16_cold_shots.json'),json('../data/v16_climax_shots.json'),json('../data/v17_front_shots.json'),
  json('../data/v18_shots.json'),json('../data/v20_finale_shots.json'),json('../assets/audio/provenance.json'),
  read('../assets/audio/song.m4a'),
]);
const data = { config,cues,shots,lyrics };
applyV16Edit(data,v16Cold,v16Climax);
applyV17Edit(data,v17);
applyV18Edit(data,v18);
applyV20Edit(data,v20);
applyV24Finale(data);
const timelineBefore = JSON.stringify([data.cues.scenes,data.shots.shots,data.lyrics.lines]);
const { stages,factories } = prepareV40Stages(data,frontRooms,middleRooms,finalRooms);
assert.equal(JSON.stringify([data.cues.scenes,data.shots.shots,data.lyrics.lines]),timelineBefore);
assert.equal(data.shots.shots.length,195);
assert.equal(data.lyrics.lines.length,126);
assert.equal(createHash('sha256').update(audio).digest('hex'),provenance.sha256.toLowerCase());
assert.equal(stages.length,35);
assert.equal(Object.keys(factories).length,32);
assert.equal(stages[0].start,0);
assert.equal(stages.at(-1).end,config.duration);
const cutTimes=new Set([...data.cues.scenes,...data.shots.shots].map(cue=>cue.start.toFixed(8)));
for(const [i,stage] of stages.entries()){
  assert.equal(stage.end,stages[i+1]?.start??config.duration);
  assert.ok(cutTimes.has(stage.start.toFixed(8)),`${stage.room} starts off the original cut`);
}
const frameCount=Math.ceil(config.duration*config.fps);
const visits=[];
for(let frame=0;frame<frameCount;frame++){
  const stage=v40StageAt(stages,frame/config.fps);
  if(visits.at(-1)!==stage.room)visits.push(stage.room);
}
assert.deepEqual(visits,stages.map(stage=>stage.room));
assert.equal(new Set(visits).size,visits.length);
console.log(`V40: ${visits.length} independent 3D locations, ${frameCount} frames, ${data.shots.shots.length} original cuts and ${data.lyrics.lines.length} timed lyric lines.`);
