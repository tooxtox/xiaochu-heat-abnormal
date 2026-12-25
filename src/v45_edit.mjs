// V44 supplies every cut, pose, panel, insert and transition. Modulate only the
// dolly and the amount of smear inside the existing beat / half-beat intervals.
const clamp = (x) => Math.min(1, Math.max(0, x));
export function cadence(cut) {
  const u = clamp(cut.age / cut.duration);
  const run = cut.hyper || cut.isHalf;
  const ink = cut.sketch || cut.insert?.endsWith('-ink');
  const kick = Math.exp(-cut.age * 23);
  const push = run ? 0.068 : 0.039;
  // One direction per phrase. Brief counter-travel on entry then accelerate into the cut.
  const sign = Math.floor(cut.start / 1.32) % 2 ? -1 : 1;
  const tracking = cut.actorDetail ? 0.42 : 1;
  const slide = tracking * sign * (u * u - 0.21 * kick);
  return {
    ...cut,
    angle: {
      ...cut.angle,
      push: cut.angle.push * 0.68,
      scale: 1 + (cut.angle.scale - 1) * 0.77 + tracking * push * u * u,
      panX: cut.angle.panX * 0.69 + slide * (run ? 0.049 : 0.025),
      roll: cut.angle.roll * 0.73 + slide * 0.006,
    },
    fx: {
      ...cut.fx,
      shockRing: false,
      slash: false,
      shutter: cut.fx.shutter * 0.26,
      speedlines: ink ? 0 : cut.fx.speedlines * (run ? 0.65 : 0.36),
      motionStreaks: !ink && run && cut.fx.motionStreaks,
      chroma: ink ? 0 : cut.fx.chroma * 0.39,
    },
    sketchOverlay: cut.sketchOverlay
      ? { ...cut.sketchOverlay, strength: cut.sketchOverlay.strength * 0.46 }
      : null,
  };
}

// Accelerate in depth through the whole venue. The background does not snap
// back when a new beat swaps the foreground character or reading plane.
export function trackRun(camera, id, t, cue) {
  if (![6, 7, 9, 10, 12, 14, 19, 23, 24, 25, 26, 27, 29, 30, 31].includes(id)) return;
  const p = clamp((t - cue.start) / (cue.end - cue.start));
  const length = id === 31 ? 6.8 : id === 27 ? 4.1 : id >= 23 ? 2.65 : 1.35;
  camera.translateZ(-length * p * (0.39 + 0.61 * p));
  camera.updateMatrixWorld();
}
