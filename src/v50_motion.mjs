import { DIVE_START, IMPACT_BEAT } from './v25_impact.mjs';

// Chosen downbeats on the song's 60 Hz clock (data/v22_rhythm.json).
// Hold a single bank across a phrase, even when the foreground cuts on eighths.
// Gap lengths vary with the performance. The lift and landing of each stroke
// both have zero slope, and the rail returns to its original course between them.
const phrases = [
  // [strength, bank direction, ...frames]
  [.42,  1, 1463, 1562, 1700, 1778, 1936],
  [.54, -1, 2093, 2191, 2309, 2408, 2566, 2684],
  [.74,  1, 2801, 2900, 2998, 3116, 3215, 3293],
  [.93, -1, 3470, 3549, 3667, 3746, 3825, 3904, 4001],
  [.67,  1, 4138, 4238, 4355, 4454, 4552, 4651],
  [.78, -1, 4768, 4867, 4985, 5083, 5201, 5359],
  [.52, -1, 6775, 6874, 6953, 7031],
  [.86,  1, 7149, 7267, 7366, 7444, 7524, 7602],
  [.96, -1, 7720, 7799, 7877, 7957],
  [.66,  1, 11339, 11418, 11536, 11654, 11753, 11831],
  [.82, -1, 11968, 12028, 12125, 12244, 12343],
  [1,    1, 12422, 12500, 12559, 12617, 12697],
  [1,   -1, 12913, 13012, 13109, 13189, 13268],
  [.92,  1, 13366, 13465, 13523, 13621, 13681, 13739],
];
const strokes = phrases.flatMap(([strength, bank, ...frames]) =>
  frames.map(frame => ({ frame, strength, bank })));

function ease(x, a, b) {
  const p = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return p * p * (3 - 2 * p);
}

// The final crossing is one continuous dive under the last six cuts. Open
// the lens on the way down and let the existing horizonTrack handle recoil.
function plunge(camera, t) {
  const p = ease(t, DIVE_START, IMPACT_BEAT);
  const settle = ease(t, IMPACT_BEAT, IMPACT_BEAT + .32);
  const drop = p * p;
  camera.translateZ(-1.55 * drop);
  camera.position.y -= .38 * drop;
  camera.rotateZ(.119 * 4 * p * (1 - p));
  camera.rotateX(-.026 * drop * (1 - settle));
  camera.fov += 6.2 * drop - 5.1 * settle;
}

// Called once on the absolute V49 camera, before projection, celestial
// alignment and the camera-space swallow and portrait meshes.
export function drive(camera, edit, exterior) {
  const { t, stage, p } = edit;
  const id = stage.segment;
  if (id < 3 || id === 15 || id === 21 || id === 22 || id === 28 || id > 32) return;
  if (id === 32) return plunge(camera, t);

  const frame = t * 60;
  const stroke = strokes.find(s => frame >= s.frame - 23 && frame < s.frame + 33);
  if (!stroke) return;
  const f = frame - stroke.frame;
  const gain = stroke.strength;
  const bank = stroke.bank;
  const coast = id === 19 || id === 20 || id === 23 || id === 24;

  // Slow the rail before the snare, pass through the cut at maximum speed,
  // then let the trailing camera catch up. The forward displacement is
  // measured along the avenue, so a change in shot yaw cannot reverse it.
  const load = ease(f, -23, -6);
  const strike = ease(f, -6, 8);
  const recover = ease(f, 8, 33);
  const reach = gain * (-.60 * load + 1.60 * strike - recover);
  const bankIn = gain * (ease(f, -17, 2) - ease(f, 2, 30));
  const sway = bank * bankIn;
  const spread = gain * (ease(f, -6, 3) - ease(f, 3, 24));

  if (exterior) {
    // The slight countersteer keeps nearby poles off the optical axis. The
    // wider focal range on the water lets the wave crests cross the corners.
    camera.position.z -= (3.15 + .75 * p) * reach;
    camera.position.x -= (coast ? .81 : .36) * sway;
    camera.position.y -= (coast ? .32 : .64) * reach;
    camera.rotateY(-.022 * sway);
    camera.rotateX(-.026 * reach);
    camera.rotateZ((coast ? .045 : .077) * sway);
    camera.fov += (coast ? 5.2 : 4.4) * spread + 1.7 * reach;
  } else {
    // Shorter travel inside the sets preserves clearance at doors and rails.
    camera.translateZ(-.30 * reach);
    camera.translateX(-.093 * sway);
    camera.rotateY(-.016 * sway);
    camera.rotateX(-.017 * reach);
    camera.rotateZ(.06 * sway);
    camera.fov += 3.25 * spread + 1.26 * reach;
  }
}
