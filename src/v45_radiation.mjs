import { createCityInkRays } from './v35_city_ink_wrap.mjs';
import { Vector3 } from 'three';

export function inkPhase(ink) {
  return {
    ink: !!ink,
    seconds: ink?.age ?? 0,
    progress: ink ? Math.min(1, ink.age / Math.max(0.1, ink.duration - 0.025)) : 0,
    surge: 0,
    deflection: 0,
  };
}

// The V45 street and wall pass reads depth in v45_npr. Share V35's actual
// LineSegments for the airborne part, before the paper palette and foreground.
export function createDischarge(scene, baseRadius) {
  const { rays, update } = createCityInkRays();
  rays.name = 'V35 city discharge';
  rays.layers.set(1);
  rays.visible = false;
  scene.add(rays);
  const ndc = new Vector3();
  return (ink, camera, position, radius) => {
    const phase = inkPhase(ink);
    if (ink) ndc.copy(position).project(camera);
    const inView = ink && Math.abs(ndc.z) < 1 && Math.abs(ndc.x) < 1.16 && Math.abs(ndc.y) < 1.13;
    update(ink, phase, inView ? position : null, radius, 0.12, baseRadius);
    return phase;
  };
}
