import * as T from 'three';
import {montageAt, lineArtEntry} from './v30_montage.mjs';
import {createCityInkRays} from './v35_city_ink_wrap.mjs';
import {inkPhase} from './v45_radiation.mjs';

// This is the original V45 montage and its original shot clock.
export function montage54(data, shot, time) {
  const style = montageAt(data, shot, time);
  if (!style) return null;
  const entry = lineArtEntry(shot, data) ?? shot.start;
  return {style, entry, age: Math.max(0, time - entry), duration: shot.end - entry};
}

const discharges = new WeakMap();
const projected = new T.Vector3();
const localOrigin = new T.Vector3();
const heading = new T.Vector3();

function dischargeFor(scene) {
  if (discharges.has(scene)) return discharges.get(scene);
  const group = new T.Group();
  group.name = 'Black star ink discharge';
  const lines = createCityInkRays();
  const core = new T.Mesh(new T.SphereGeometry(1, 32, 20), new T.MeshBasicMaterial({color: 0x0000ff, toneMapped: false}));
  group.add(lines.rays, core);
  scene.add(group);
  const state = {group, lines, core, origin: new T.Vector3()};
  discharges.set(scene, state);
  return state;
}

export function discharge54(scene, camera, edit, wrap) {
  const {group, lines, core, origin} = dischargeFor(scene);
  const star = scene.userData.star;
  const starRadius = scene.userData.blackStar?.radius ?? 0;
  if (star && starRadius > 0) projected.copy(star).project(camera);
  const framed = star && starRadius > 0 && Math.abs(projected.z) < 1 && Math.abs(projected.x) < .92 && Math.abs(projected.y) < .86;
  const radius = framed ? starRadius : 2.05;
  if (framed) origin.copy(star);
  else origin.set(.16, .33, .44).unproject(camera);

  // Place the source at a visible distance if the scene's horizon is off camera.
  // Depth still occludes the resulting branches and the eclipse core.
  if (!framed) origin.sub(camera.position).normalize().multiplyScalar(19).add(camera.position);
  group.position.copy(origin);
  camera.getWorldDirection(heading);
  group.rotation.y = Math.atan2(-heading.x, -heading.z);
  group.visible = true;
  core.visible = !framed;
  core.scale.setScalar(radius);
  const phase = inkPhase(wrap);
  const sea = [19, 20, 23, 24].includes(edit.stage.segment);
  const floor = (edit.outside && !sea ? -12.3 : .12) - origin.y;
  lines.update({...wrap, fromCore: true}, phase, localOrigin, radius, Math.min(-radius, floor), 18 + edit.stage.segment * .37);
  return {
    position: origin, radius, ...phase, sweep: 4 + 151 * phase.progress, markCore: true,
    finish() { group.visible = false; },
  };
}
