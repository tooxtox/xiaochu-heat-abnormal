// Editorial decisions follow the room actually rendered by the V40 router.
// All durations are evaluated on the song clock; no dependence on the previous render.
import { roomId, design } from './v45_sets.mjs';
import { strikes, releaseAt } from './v45_release.mjs';
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
};
const profiles = new Map();
const locked = new Set([1, 2, 15, 21, 33, 34]);
const pushIn = new Set([3, 5, 7, 9, 12, 17, 24, 27, 29, 31, 32]);
// Establish the source or show the consequence before cutting back to the observer.
// Leave the lyric, character performance and original shot clock on their own tracks.
const vistas = new Set([
  3061, 3093, 1060, 4000, 4020, 4040, 4048, 4049, 4050, 4051, 4067, 4070, 4075, 4103, 4105, 4107, 4111,
]);
export function landscape(data, t, shot) {
  return Boolean(data.v45 && vistas.has(shot.id) && contextAt(data, t)?.star);
}
export function contextAt(data, t) {
  if (!data.v45 || !data.v40Stages) return null;
  let i = data.v40Stages.length - 1;
  while (i > 0 && data.v40Stages[i].start > t + 1e-8) i--;
  const cue = data.v40Stages[i];
  if (!profiles.has(cue.room)) {
    const id = roomId(cue.room);
    const { hot, palette, from } = design(id);
    const still = locked.has(id),
      star = Boolean(strikes[id]);
    const direction = Math.sign(from[0]);
    profiles.set(cue.room, {
      id,
      hot,
      palette,
      still,
      star,
      direction,
      tint: star ? (hot ? '#ff8656' : '#ff576c') : hot ? '#ffa767' : '#acd4f5',
    });
  }
  return { ...profiles.get(cue.room), cue };
}
export function rushForRoom(data, t, cut) {
  const room = contextAt(data, t);
  if (!room) return cut;
  if (room.still && (room.id !== 21 || cut.isHalf)) return null;
  const hero = room.star;
  const keepInk = !hero && !room.still && cut.tier >= 3 && !cut.isHalf;
  const accent = keepInk && !cut.insert;
  const fx = {
    ...cut.fx,
    speedlines: hero || room.still ? 0 : cut.fx.speedlines * (room.hot ? 0.58 : 0.26),
    motionStreaks: room.hot && accent,
    shockRing: false,
    slash: false,
    chroma: hero || room.still ? 0 : cut.fx.chroma * 0.31,
    shutter: room.still || hero ? 0 : cut.fx.shutter * 0.25,
    halftone: keepInk && cut.fx.halftone,
  };
  return {
    ...cut,
    fx,
    filter: null,
    level: cut.level * (hero ? 0.42 : room.hot ? 0.82 : 0.59),
    sketch: keepInk ? cut.sketch : null,
    sketchOverlay:
      !hero && !keepInk && !cut.insert && cut.sketchOverlay ? { ...cut.sketchOverlay, strength: 0.26 } : null,
    panelCut: accent ? cut.panelCut : null,
    insert: hero || cut.isHalf ? null : cut.insert,
    charStyle: hero ? null : cut.charStyle,
  };
}

export function stageCamera(room, shot, t, rush, impact) {
  const { id, cue, still, hot, star, direction } = room;
  const p = clamp((t - shot.start) / Math.max(0.01, shot.end - shot.start));
  const base = {
    shotId: shot.id,
    mode: shot.mode,
    scene: cue.id,
    progress: p,
    anchorX: 0.5,
    anchorY: 0.5,
    zoom: 1,
    panX: 0,
    panY: 0,
    roll: 0,
    impact: 0,
    enabled: false,
  };
  // The corridor is a closed 3D dolly move. A second zoom would break its loop.
  if (id === 2 || id === 1 || id === 34 || t >= 241.25) return base;
  const travel = smooth((t - cue.start) / (cue.end - cue.start));
  const detail = shot.mode === 'eye' || shot.mode === 'hand' || rush?.insert;
  const level = still ? 0 : (rush?.level ?? shot.rhythm?.level ?? 0.32);
  const kick = Math.exp(-Math.max(0, rush?.age ?? t - shot.start) * 18) * level;
  const drift = Math.sin((t - cue.start) * 0.8);
  const movement = pushIn.has(id) ? smooth(p) : travel;
  const { charge, attack, punch } = releaseAt(id, t);
  const hit = star ? attack : Math.max(kick, impact * level);
  const zoom = still
    ? 1.012 + 0.014 * travel
    : star
      ? 1.03 + 0.022 * movement + 0.027 * charge + 0.037 * attack + 0.054 * punch
      : 1.024 + (detail ? 0.023 : hot ? 0.055 : 0.036) * movement + hit * (hot ? 0.046 : 0.025);
  const roll = still ? 0 : direction * (star ? 0.009 * punch : (hot ? 0.004 : 0.0014) * drift + 0.004 * kick);
  const mx = Math.max(0, 960 * (zoom - 1) - 550 * Math.abs(roll) - 2);
  const my = Math.max(0, 540 * (zoom - 1) - 980 * Math.abs(roll) - 2);
  // Keep the optical axis stable for the entire room, with a short recoil on each break.
  return {
    ...base,
    enabled: true,
    zoom,
    roll,
    impact: hit,
    panX: direction * mx * (star ? 0.18 * punch : detail ? 0.08 : 0.35 * (1 - 2 * travel)),
    panY: my * (star ? 0.31 * punch : 0.13 * drift),
  };
}

export function stageTransition(data, t, to, from, outgoingTime) {
  const room = contextAt(data, t);
  const old = contextAt(data, outgoingTime);
  const entry = room.id !== old.id;
  const age = t - to.start;
  // No double exposure across the lyric accents, ink inserts or the impact cut.
  if (age < -1e-8 || room.star || old.id === 32 || room.id === 2 || to.end - to.start < 0.4) return null;
  const held = room.still || to.musicPacing === 'held';
  if (!entry && (!held || room.id === 21 || to.mode === 'eye' || to.mode === 'hand')) return null;
  const frames = held ? (room.id === 33 ? 18 : 12) : old.hot !== room.hot ? 8 : 6;
  const duration = Math.min(frames / 60, (to.end - to.start) * 0.28);
  if (age >= duration) return null;
  return {
    type: held ? 'still-dissolve' : 'exposure-cut',
    fromShot: from.id,
    toShot: to.id,
    start: to.start,
    cut: to.start,
    end: to.start + duration,
    outgoingTime,
    duration,
    progress: clamp(age / duration),
    eased: smooth(age / duration),
    tint: room.tint,
    direction: room.direction,
    scene: room.cue.id,
  };
}
export function exposeCut(c, outgoing, incoming, tr, w, h) {
  const p = tr.eased;
  c.drawImage(outgoing, 0, 0, w, h);
  c.globalAlpha = p;
  c.drawImage(incoming, 0, 0, w, h);
  if (tr.type === 'exposure-cut') {
    // A slanted sliver of the arriving light crosses the lens, without a full white frame.
    const x = w * (0.5 + tr.direction * (p - 0.5) * 1.58);
    const g = c.createLinearGradient(x - w * 0.18, 0, x + w * 0.18, h * 0.14);
    g.addColorStop(0, tr.tint + '00');
    g.addColorStop(0.48, tr.tint + '5f');
    g.addColorStop(0.51, tr.tint + 'ad');
    g.addColorStop(1, tr.tint + '00');
    c.globalAlpha = Math.sin(Math.PI * p) * 0.39;
    c.globalCompositeOperation = 'screen';
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
}
