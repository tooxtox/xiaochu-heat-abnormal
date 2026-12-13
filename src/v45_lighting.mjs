import * as T from 'three';
import { environmentFor } from './v43_kit_3d.mjs';
export function light(scene, renderer, { top, haze, key, accent, from, density, focus, energy = 3.1 }) {
  scene.fog = new T.FogExp2(haze, density);
  scene.background = new T.Color(haze);
  const env = environmentFor(renderer, { sky: top, horizon: haze, key, rim: accent, rimStrength: 2.8 });
  scene.environment = env;
  scene.environmentIntensity = 0.68;
  const sun = new T.DirectionalLight(key, energy);
  sun.position.fromArray(from).add(new T.Vector3(...focus));
  sun.target.position.fromArray(focus);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 23, bottom: -23, near: 0.2, far: 110 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.037;
  sun.shadow.bias = -0.00016;
  sun.shadow.radius = 3;
  const rim = new T.DirectionalLight(accent, 1.5);
  rim.position.set(-from[0], 6, -25);
  const pulse = new T.PointLight(accent, 52, 18, 2);
  pulse.position.fromArray(focus);
  pulse.position.z += 3;
  scene.add(sun, sun.target, rim, pulse, new T.HemisphereLight(key, top, 1.24));
  scene.userData.characterLight = { key, bounce: accent, shadow: top, sourceX: from[0] > 0 ? 1450 : 465 };
  return pulse;
}
