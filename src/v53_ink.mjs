import { Vector3 } from 'three';
import { createCityInkRays } from './v35_city_ink_wrap.mjs';
import { inkPhase } from './v45_radiation.mjs';
import { smooth } from './v48_print.mjs';

// Absolute frames on the V51 edit. The longer white holds leave room for
// the V45 ground pattern to develop. The red cuts have shorter tails.
const cityCues = [
  [578, 24, 'paper-city'], [1621, 24, 'red-city'], [1936, 19, 'paper-city'],
  [2309, 25, 'red-city'], [2566, 23, 'paper-city'], [2801, 24, 'red-city'],
  [2998, 20, 'paper-city'], [3225, 19, 'red-city'], [3470, 20, 'paper-city'],
  [3608, 29, 'paper-city'], [4001, 34, 'red-city'], [4138, 25, 'paper-city'],
  [4242, 15, 'red-city'], [4435, 27, 'red-city'], [4592, 36, 'paper-city'],
  [4828, 28, 'red-city'], [5103, 20, 'red-city'], [5300, 35, 'paper-city'],
  [6933, 25, 'paper-city'], [7278, 25, 'red-city'], [7621, 30, 'paper-city'],
  [7915, 22, 'paper-city'], [8585, 28, 'paper-city'], [9155, 27, 'paper-city'],
  [11418, 27, 'paper-city'], [11674, 24, 'paper-city'], [11930, 23, 'red-city'],
  [12163, 25, 'red-city'], [12417, 24, 'paper-city'], [12620, 22, 'red-city'],
  [12771, 22, 'red-city'], [12939, 22, 'red-city'], [13071, 19, 'red-city'],
  [13268, 24, 'paper-city'], [13410, 20, 'red-city'], [13536, 24, 'red-city'],
  [13641, 19, 'paper-city'],
];

// A different print on the head of an existing portrait, eye, or hand shot.
// The low-density V51 cast track remains the authority on screen time.
const actorCues = new Map([
  [3012, [1463,9,'eye-ink']], [3013, [1504,11,'portrait-rgb']],
  [3019, [1838,10,'portrait-rgb']], [3024, [2054,8,'hand-ink']],
  [3027, [2212,11,'eye-negative']], [3041, [2851,14,'portrait-afterimage']],
  [3063, [3924,9,'eye-mono']], [3066, [4051,14,'portrait-rgb']],
  [3078, [4513,13,'portrait-afterimage']], [3086, [4886,9,'hand-ink']],
  [3098, [5359,10,'eye-ink']], [1053, [7090,8,'eye-ink']],
  [1055, [7169,13,'portrait-rgb']], [4028, [12205,16,'portrait-afterimage']],
  [4032, [12302,12,'eye-negative']], [4078, [13130,10,'eye-mono']],
  [4099, [13503,8,'eye-negative']],
]);

function cueAt(entry, frame) {
  if (!entry || frame < entry[0] || frame >= entry[0] + entry[1]) return null;
  const [start, length, style] = entry, elapsed = frame - start;
  const opening = style === 'paper-city' ? 5 : 3;
  return {start, length, style, age:elapsed / 60, elapsed,
    mix:smooth((elapsed+1)/opening)*smooth((length-elapsed)/5)};
}

export function inkCue53(time) {
  const frame=time*60+1e-7;
  for (const cue of cityCues) {
    if (cue[0]>frame) break;
    const result=cueAt(cue,frame);
    if (result) return result;
  }
  return null;
}

export function actorCue53(time,shotId) {
  return cueAt(actorCues.get(shotId),time*60+1e-7);
}

export const changeRanges53 = [...cityCues, ...actorCues.values()].map(([frame,count])=>[frame,count]);

const meshes = new WeakMap(), ndc = new Vector3(), fallback = new Vector3();
export function activateInkGeometry(scene,camera,edit,wrap) {
  const {progress,seconds}=inkPhase(wrap);
  const star=scene.userData.star, radius=scene.userData.blackStar?.radius ?? 0;
  const valid=star?.isVector3&&radius>0;
  const position=valid?star:fallback.set(0,0,-27).applyMatrix4(camera.matrixWorld);
  let rays=meshes.get(scene);
  if (valid) {
    if (!rays) {
      rays=createCityInkRays();
      rays.rays.name='V45 ink discharge';
      scene.add(rays.rays);
      meshes.set(scene,rays);
    }
    ndc.copy(position).project(camera);
    const visible=Math.abs(ndc.z)<1&&Math.abs(ndc.x)<1.16&&Math.abs(ndc.y)<1.13;
    const sea=[19,20,23,24].includes(edit.stage.segment);
    const floor=edit.outside&&!sea?-12.3:.12;
    rays.update(wrap,{progress,surge:0,deflection:0},visible?position:null,radius,floor,18+edit.stage.segment*.37);
  }
  return {
    position, radius, progress, seconds,
    sweep:valid?40+115*progress:22+74*progress,
    finish(){if(rays)rays.rays.visible=false},
  };
}
