import * as T from 'three';
import { environmentFor } from './v43_kit_3d.mjs';
export function light(scene, renderer, { top, haze, key, accent, from, density, focus, energy, hot, id }) {
  scene.fog = new T.FogExp2(haze, density);
  scene.background = new T.Color(haze);
  const env = environmentFor(renderer, {
    sky: top,
    horizon: haze,
    key,
    rim: accent,
    rimStrength: hot ? 1.18 : 0.68,
  });
  scene.environment = env;
  scene.environmentIntensity = id === 15 ? 0.48 : hot ? 0.23 : 0.34;
  const sun = new T.DirectionalLight(key, energy);
  sun.position.fromArray(from).add(new T.Vector3(...focus));
  sun.target.position.fromArray(focus);
  sun.castShadow = id !== 2;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 23, bottom: -23, near: 0.2, far: 110 });
  // Nothing in these rooms moves in light space. Animated fog and embers do not cast.
  if ([1, 'relay', 3, 4, 5, 8, 9, 11, 13, 15, 16, 17, 18, 19, 22, 23, 28, 30, 33].includes(id)) {
    sun.shadow.autoUpdate = false;
    sun.shadow.needsUpdate = true;
  }
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.037;
  sun.shadow.bias = -0.00016;
  sun.shadow.radius = 3;
  const rim = new T.DirectionalLight(accent, hot ? 1.24 : 0.69);
  rim.position.set(-from[0], 4, 17);
  const pulse = new T.PointLight(accent, 52, 18, 2);
  pulse.position.fromArray(focus);
  pulse.position.z += 3;
  scene.add(
    sun,
    sun.target,
    rim,
    pulse,
    new T.HemisphereLight(hot ? '#aa92a0' : key, top, id === 15 ? 1.54 : hot ? 0.64 : 0.91),
  );
  scene.userData.characterLight = { key, bounce: accent, shadow: top, sourceX: from[0] > 0 ? 1450 : 465 };
  return pulse;
}
