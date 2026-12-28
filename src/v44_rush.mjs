import {cadence} from './v45_edit.mjs';
// V44 181.8 BPM Compact-Tension & Simultaneous Combo Choreography Engine.
// Pure-time evaluation from measured rhythm pulses (data/v22_rhythm.json):
//   - Fast BPM-locked camera cuts (1-beat & 8th-note half-beat bursts in ultra-fast bars)
//   - Simultaneous stacking in ultra-fast BPM sections (HYPER_BARS):
//       滤镜 + 白描 (full-frame or contour overlay) + 人物姿态/风格差分 + 特效 +
//       漫画切条分格 (panelCut) + 冲击波环 (shockRing) + 高速流光带 (motionStreaks)
//   - Also supports brief standalone micro-inserts (eye-ink / hand-ink / pose-flash)
//   - Automatic JIZURA dark-ink switching via isRushPaper() on bright paper frames.
import { signalWindowAt, hash2 } from './signal_windows.mjs';
import { glitchPulseAt } from './v22_rhythm.mjs';
import { DIVE_START, DIVE_END } from './v25_impact.mjs';
import { montageAt } from './v30_montage.mjs';
import { ensurePoseStyle } from './v44_sketch.mjs';

const FPS = 60;
const WIDTH = 1920, HEIGHT = 1080;
const MIN_HOLD = 6 / FPS; // 0.10s minimum hold for ultra-fast BPM bursts

const WIDE = { scale: 1.03, panX: 0, panY: 0, roll: 0, push: 0.03 };
const FRAMINGS = [
  { scale: 1.32, panX: -0.092, panY: -0.014, roll: -0.034, push: 0.115 },
  { scale: 1.18, panX: 0.078, panY: -0.028, roll: 0.024, push: 0.068 },
  WIDE,
  { scale: 1.44, panX: 0.074, panY: -0.042, roll: 0.032, push: 0.130 },
  { scale: 1.24, panX: -0.082, panY: 0.024, roll: -0.026, push: 0.076 },
  { scale: 1.38, panX: -0.045, panY: -0.036, roll: 0.040, push: 0.120 },
  { scale: 1.14, panX: 0.062, panY: 0.018, roll: -0.018, push: 0.055 },
  WIDE,
];

// Compact high-energy passages aligned to the real 181.8 BPM song structure.
const PASSAGES = {
  alarm: [[24.38, 34.88], [36.20, 45.70]],
  'burning-city': [[46.68, 56.20], [58.35, 68.15]],
  'first-impact': [[68.96, 90.00]],
  'second-rush': [[112.91, 134.24]],
  'server-pulse': [[149.00, 166.62]],
  'final-rise': [[188.98, 207.00]],
  collapse: [[207.00, 231.60]],
};

// Ultra-fast BPM peak bars where filters, 白描, FX, character 差分, manga cut-ins,
// shockwaves, and streaks stack simultaneously for peak kinetic intensity.
const HYPER_BARS = [
  [51.80, 56.20],   // WHISPER / ANOMALY peak percussion
  [62.45, 68.15],   // BLACK STAR I drop
  [68.96, 75.50],   // First chorus ignition
  [80.00, 89.80],   // First chorus peak
  [116.00, 124.20], // Second verse rush peak
  [128.58, 134.24], // BLACK STAR II drop
  [194.23, 207.00], // Finale escalation (expanded so the entire last section builds!)
  [207.00, 231.60], // Final collapse overdrive
];

// Dedicated thermal title-drop core window (L107 middle cut): keep picture supercharged
// with crimson heat + contour + shockwave while avoiding manga strips covering the title.
const HEAT_TITLE_FROM = 213.98;
const HEAT_TITLE_TO = 214.62;

function isHyperTime(t) {
  for (let i = 0; i < HYPER_BARS.length; i++) {
    if (t >= HYPER_BARS[i][0] && t < HYPER_BARS[i][1]) return true;
  }
  return false;
}

const POSE_POOLS = {
  alarm: ['fear', 'v17Brace', 'v16Look', 'v17Profile', 'v17Dial'],
  'burning-city': ['v17Brace', 'v16Look', 'fear', 'v17Profile', 'v16Shield'],
  'first-impact': ['v16Shield', 'v17Brace', 'v16Reach', 'fear', 'v16Look', 'v17Profile'],
  'second-rush': ['fear', 'v16Look', 'v16Reach', 'v17Profile', 'v16Shield', 'sad', 'v17Brace'],
  'final-rise': ['v16Look', 'v16Reach', 'fear', 'v17Profile', 'v16Shield', 'sad'],
  collapse: ['v16Shield', 'v16Reach', 'v17Brace', 'v16Look', 'fear', 'v17Profile'],
};

export const RIGHT_FACING_POSES = new Set(['v16Look', 'v17Profile']);

const cache = new WeakMap();
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

function expandPulses(rhythm) {
  const raw = rhythm.pulses || [];
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i];
    out.push(p);
    const next = raw[i + 1];
    if (!next) continue;
    const dt = next.time - p.time;
    if (p.kind === 'beat' && next.kind === 'beat' && dt >= 0.27 && dt <= 0.40) {
      const win = rhythm.windows.find(r => p.time >= r.from && p.time < r.to);
      if (!win) continue;
      const hyper = isHyperTime(p.time);
      const intense =
        (win.id === 'collapse' && (p.tier >= 2 || i % 2 === 0)) ||
        (win.id === 'final-rise' && p.time >= 194.23 && (p.tier >= 2 || i % 3 === 0)) ||
        (hyper && (p.tier >= 3 || (p.tier === 2 && i % 3 === 0))) ||
        (win.id === 'first-impact' && p.tier >= 3) ||
        (win.id === 'second-rush' && p.tier >= 3);
      if (intense) {
        const halfFrame = Math.round((p.frame + next.frame) * 0.5);
        const halfTime = halfFrame / FPS;
        if (halfTime - p.time >= MIN_HOLD && next.time - halfTime >= MIN_HOLD) {
          out.push({
            time: halfTime,
            frame: halfFrame,
            strength: Math.max(0.72, p.strength * 0.90),
            tier: p.tier >= 3 ? 2 : 1,
            kind: 'half',
            synthetic: true,
          });
        }
      }
    }
  }
  return out;
}

function buildCuts(data, shots, rhythm) {
  const cuts = [];
  const pulses = expandPulses(rhythm);
  let shotIndex = 0, beatIndex = 0, section = null, take = 0;
  let lastPaper = -10, lastInvert = -10, lastContrast = -10, lastInsert = -10, lastPanel = -10;

  for (const pulse of pulses) {
    const start = pulse.time;
    const window = rhythm.windows.find(range => start >= range.from && start < range.to);
    const burst = PASSAGES[window?.id]?.find(([from, to]) => start >= from && start < to);
    if (!burst) continue;
    if (section !== burst) {
      section = burst;
      beatIndex = 0;
    }

    const isHalf = pulse.kind === 'half';
    const beat = isHalf ? beatIndex : beatIndex++;

    if (window.id === 'server-pulse' && (isHalf || pulse.tier < 3)) continue;
    if ((window.id === 'alarm' || window.id === 'burning-city') && !isHalf && !isHyperTime(start) && pulse.tier === 1 && beat % 2 === 1) continue;

    while (shotIndex + 1 < shots.length && shots[shotIndex + 1].start <= start + 1e-8) shotIndex++;
    const shot = shots[shotIndex];
    if (!shot) continue;
    if (start >= DIVE_START - 0.05 && start < DIVE_END) continue;

    const sceneEntry = shots[shotIndex - 1]?.segment !== shot.segment;
    const hyper = isHyperTime(start);
    const isCollapse = window.id === 'collapse';
    const isFinaleArc = window.id === 'final-rise' || isCollapse;
    const inHeatTitle = start >= HEAT_TITLE_FROM && start < HEAT_TITLE_TO;
    const incomingLead = sceneEntry && !isFinaleArc ? 0.20 : (shot.musicPacing === 'held' && !isFinaleArc ? 0.22 : MIN_HOLD * 0.85);
    const end = Math.min(shot.end, burst[1]);

    if (start < 188.98 && start < shot.start + incomingLead - 1e-8) continue;
    if (end - start < MIN_HOLD - 1e-8) continue;

    const previous = cuts.at(-1);
    if (previous && previous.end > start) {
      if (start - previous.start < MIN_HOLD - 1e-8) continue;
      previous.end = start;
    }

    const wId = window.id;
    const isServer = wId === 'server-pulse';
    const isClimax = wId === 'first-impact' || wId === 'collapse' || (wId === 'final-rise' && start >= 199.0);
    const existingMontage = Boolean(montageAt(data, shot, start + 0.02));
    const h0 = hash2(pulse.frame, 17);
    const h1 = hash2(pulse.frame, 43);
    const h2 = hash2(pulse.frame, 89);
    const h3 = hash2(pulse.frame, 131);
    const h4 = hash2(pulse.frame, 197);

    // 1. Dynamic Framing Cut
    const angle = FRAMINGS[take++ % FRAMINGS.length];
    const level = window.level * (0.78 + 0.22 * pulse.strength);

    // 2. Character Pose / Expression 差分
    let pose = null;
    const pool = POSE_POOLS[wId];
    if (pool && !isServer && !existingMontage && (shot.mode === 'portrait' || shot.mode === 'wide' || shot.mode === 'world')) {
      const idx = (take + Math.floor(h0 * pool.length)) % pool.length;
      pose = pool[idx];
      if (pose === previous?.pose) pose = pool[(idx + 1) % pool.length];
    }

    // 3. Fast BPM Micro-Insert Cuts (eye / hand / pose-flash)
    let insert = null;
    const contrastReady = (start - lastContrast) >= (hyper ? 0.78 : 1.10);
    const canInsert = !isServer && !existingMontage && !inHeatTitle && !['eye', 'hand'].includes(shot.mode)
      && contrastReady
      && (start - lastInsert) >= (hyper ? 1.05 : 1.85)
      && (end - start) >= 0.14;
    if (canInsert && (pulse.tier >= 3 || (hyper && isHalf && h1 < 0.42) || (wId === 'second-rush' && beat % 6 === 2))) {
      if (h1 < 0.32) insert = (start - lastPaper >= 1.30) ? 'eye-ink' : 'eye-crimson';
      else if (h1 < 0.56) insert = 'eye-color';
      else if (h1 < 0.78) insert = 'pose-flash';
      else insert = (start - lastPaper >= 1.30) ? 'hand-ink' : 'hand-reach';
      lastInsert = start;
      lastContrast = start;
    }

    // 4. Full-Frame 白描 OR Simultaneous Contour 白描 Overlay (sketchOverlay)
    // In ultra-fast BPM sections (hyper), sketchOverlay stacks SIMULTANEOUSLY on top
    // of colored filters, character 差分, manga cut-in panels, and kinetic FX!
    let sketch = null;
    let sketchOverlay = null;
    if (!existingMontage && !isServer && !insert && contrastReady) {
      const wantsFullSketch =
        (pulse.tier >= 3 && h2 < (hyper ? 0.52 : 0.44)) ||
        (isHalf && isClimax && h2 < 0.34) ||
        (wId === 'second-rush' && beat % 6 === 4 && h2 < 0.58);
      if (wantsFullSketch) {
        if (h3 < 0.34 && (start - lastPaper) >= 1.35) {
          sketch = 'paper-ink';
          lastPaper = start;
        } else if (h3 < 0.72 && (wId === 'first-impact' || wId === 'collapse' || wId === 'burning-city')) {
          sketch = 'crimson-ink';
        } else {
          sketch = 'noir-ink';
        }
        lastContrast = start;
      }
    }
    if (insert === 'eye-ink' || insert === 'hand-ink') lastPaper = start;

    // Simultaneous glowing 白描 contour overlay in hyper-BPM bursts!
    if (inHeatTitle && !existingMontage) {
      sketch = null;
      sketchOverlay = { tone: 'crimson', strength: 0.78 };
    } else if (hyper && !isServer && !sketch && !existingMontage && insert !== 'eye-ink' && insert !== 'hand-ink') {
      if (pulse.tier >= 2 || isHalf || h2 < 0.56) {
        const warm = wId === 'collapse' || wId === 'first-impact' || wId === 'burning-city' || (wId === 'final-rise' && start >= 198.0);
        sketchOverlay = {
          tone: h4 < 0.42 ? (warm ? 'crimson' : 'cyan') : (h4 < 0.74 ? 'silver' : 'cyan'),
          strength: pulse.tier >= 3 || isHalf ? 0.68 : 0.50,
        };
      }
    }

    // 5. Character Style 差分 (simultaneously allowed with filters, sketchOverlay & FX!)
    let charStyle = null;
    if (insert === 'pose-flash') {
      charStyle = 'ink';
    } else if (!isServer && !sketch && !existingMontage) {
      if (hyper && (pulse.tier >= 3 || (isHalf && h2 > 0.44))) {
        charStyle = h3 < 0.58 ? 'ink' : (h3 < 0.86 ? 'mono' : 'negative');
      } else if (pulse.tier >= 3 && h2 > 0.54) {
        charStyle = 'ink';
      } else if (isClimax && isHalf && h2 > 0.66) {
        charStyle = 'mono';
      }
    }

    // 6. Momentary BPM Filter Switching (now stacks simultaneously with charStyle,
    // sketchOverlay, panelCut, FX, and even dark noir-ink/crimson-ink in hyper bars!)
    let filter = null;
    const isBrightPaper = sketch === 'paper-ink' || insert === 'eye-ink' || insert === 'hand-ink';
    if (inHeatTitle && !existingMontage) {
      filter = 'crimson-heat';
    } else if (!existingMontage && !isBrightPaper) {
      if (isServer) {
        filter = 'cyan-alert';
      } else if (hyper && pulse.tier >= 3 && h3 < 0.36 && (start - lastInvert) >= 1.50 && (start - lastContrast) >= 0.72) {
        filter = 'duo-invert';
        lastInvert = start;
        lastContrast = start;
      } else if (hyper && (pulse.tier >= 2 || isHalf || Boolean(sketchOverlay) || Boolean(charStyle))) {
        // Simultaneous filter stacking in ultra-fast BPM bars!
        const mod = (beat + (isHalf ? 1 : 0)) % 4;
        if (mod === 0) filter = (wId === 'alarm' || (wId === 'final-rise' && start < 199.0)) ? 'cyan-alert' : 'crimson-heat';
        else if (mod === 1) filter = 'bleach';
        else if (mod === 2) filter = (h1 < 0.55) ? 'crimson-heat' : 'cyan-alert';
        else filter = 'bleach';
      } else if (!sketch && (pulse.tier >= 2 || isHalf)) {
        const mod = (beat + (isHalf ? 2 : 0)) % 5;
        if (mod === 0) filter = (wId === 'alarm' || wId === 'final-rise') ? 'cyan-alert' : 'crimson-heat';
        else if (mod === 2) filter = 'bleach';
        else if (mod === 4 && isClimax) filter = (h1 < 0.5) ? 'crimson-heat' : 'bleach';
      }
    }

    // 7. Simultaneous Manga Split-Panel Cut-In (漫画切条分格: flashes eye or pose 差分
    // in a bordered cinematic strip OVER the filtered + sketched + FX scene!)
    let panelCut = null;
    if (hyper && !isServer && !insert && !existingMontage && !inHeatTitle && (start - lastPanel) >= (isCollapse ? 0.52 : 0.62)) {
      if (pulse.tier >= 3 || (isHalf && h4 < 0.60) || (isCollapse && beat % 2 === 1) || (wId === 'final-rise' && start >= 196.0 && beat % 3 === 1)) {
        const panelPose = pool ? pool[(take + 2) % pool.length] : 'fear';
        panelCut = {
          kind: h0 < 0.56 ? 'eye-strip' : 'pose-strip',
          ink: h3 < 0.55, // alternates crisp 白描 strip vs vivid color strip!
          pose: panelPose,
          band: h1 < 0.5 ? 'upper' : 'mid', // always above subtitle safe zone (y < 840)
          tilt: (pulse.frame % 2 ? 1 : -1) * 0.032,
        };
        lastPanel = start;
      }
    }

    // 8. Kinetic FX Package (all stackable simultaneously!)
    const heavy = pulse.tier >= 3 || (hyper && (isHalf || pulse.tier >= 2));
    const fx = {
      speedlines: isServer ? 0.35 : clamp(level * (heavy ? 1.2 : 0.78), 0.30, 1.25),
      shutter: isServer ? 0.18 : (heavy ? (hyper ? 1.05 : 0.74) : (pulse.tier >= 2 ? 0.42 : 0)),
      chroma: isServer ? 0.28 : (heavy ? (hyper ? 1.10 : 0.78) : (isHalf ? 0.58 : 0.30)),
      echo: !isServer && (heavy || hyper || Boolean(pose) || Boolean(charStyle)),
      slash: !isServer && (pulse.tier >= 3 || (hyper && (isHalf || h0 < 0.55))),
      halftone: Boolean(sketch) || Boolean(sketchOverlay) || charStyle === 'ink' || filter === 'bleach',
      shockRing: !isServer && (pulse.tier >= 3 || (hyper && isHalf && h4 < 0.65)),
      motionStreaks: !isServer && (hyper || heavy),
    };

    const actorDetail = ['portrait', 'eye', 'hand'].includes(shot.mode) || Boolean(insert);

    cuts.push({
      start, end, shotId: shot.id, windowId: wId, level, frame: pulse.frame,
      tier: pulse.tier, isHalf, hyper, actorDetail, angle,
      pose, insert, sketch, sketchOverlay, charStyle, filter, panelCut, fx,
      seed: pulse.frame,
    });
  }
  return cuts;
}

export function v44RushAt(data, time) {
  const shots = data.v44 && data.shots?.shots, rhythm = data.v22Rhythm;
  if (!shots?.length || !rhythm) return null;
  let entry = cache.get(data);
  if (entry?.shots !== shots || entry.rhythm !== rhythm) {
    entry = { shots, rhythm, cuts: buildCuts(data, shots, rhythm) };
    cache.set(data, entry);
  }
  const t = time + 1e-8;
  let lo = 0, hi = entry.cuts.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (entry.cuts[mid].start <= t) lo = mid + 1;
    else hi = mid;
  }
  const cut = entry.cuts[lo - 1];
  if (!cut || t >= cut.end) return null;
  const age = Math.max(0, time - cut.start);
  const filter = cut.filter === 'duo-invert' && age > 6 / FPS ? 'bleach' : cut.filter;
  const timed={ ...cut, filter, age, duration: Math.max(1 / FPS, cut.end - cut.start) };
  // Keep the original music grid and all following cut seeds. Only the standalone palm is retired.
  if(data.v62&&timed.insert?.startsWith('hand-')){
    timed.insert=null;
    timed.actorDetail=false;
  }
  return data.v45?cadence(timed):timed;
}

export function isRushPaper(data, time) {
  const cut = v44RushAt(data, time);
  if (!cut) return false;
  return cut.sketch === 'paper-ink' || cut.insert === 'eye-ink' || cut.insert === 'hand-ink';
}

export function v44RushCamera(camera, cut) {
  if (!cut || !camera.enabled) return camera;
  const { age, angle, actorDetail, insert } = cut;
  if (insert) {
    const recoil = Math.exp(-age * 24);
    return {
      ...camera,
      zoom: 1.02 + 0.065 * recoil,
      roll: (cut.seed % 2 ? 1 : -1) * 0.016 * recoil,
      panX: 0,
      panY: 0,
      anchorX: 0.5,
      anchorY: 0.48,
    };
  }
  const intensity = cut.level * (actorDetail ? 0.68 : 1.0);
  const impact = Math.exp(-age * 22);
  const zoom = camera.zoom * (1 + (angle.scale - 1 + angle.push * impact) * intensity);
  const roll = camera.roll + angle.roll * intensity * (1 + impact * 0.52);
  const anchorX = actorDetail ? camera.anchorX : 0.5;
  const anchorY = actorDetail ? camera.anchorY : 0.48;
  const turn = Math.abs(Math.sin(roll));
  const marginX = Math.max(0, WIDTH * Math.min(anchorX, 1 - anchorX) * (zoom - 1) - HEIGHT * turn - 2);
  const marginY = Math.max(0, HEIGHT * Math.min(anchorY, 1 - anchorY) * (zoom - 1) - WIDTH * turn - 2);
  const panX = clamp(camera.panX * 0.35 + WIDTH * angle.panX * intensity * (1 + impact * 0.48), -marginX, marginX);
  const panY = clamp(camera.panY * 0.35 + HEIGHT * angle.panY * intensity, -marginY, marginY);
  return { ...camera, zoom, roll, panX, panY, anchorX, anchorY };
}

export function drawV44MicroInsert(c, t, resources, data, scene, shot, music, cut) {
  if (!cut?.insert) return false;
  const { insert, age, seed, pose } = cut;
  const snap = Math.exp(-age * 16);

  if (insert === 'eye-ink' || insert === 'eye-crimson' || insert === 'eye-color') {
    const img = insert === 'eye-ink'
      ? (resources.fx_ink_eyes || resources.eyes)
      : insert === 'eye-crimson'
        ? (resources.fx_mono_eyes || resources.eyes)
        : resources.eyes;
    if (!img) return false;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const crops = [
      [0, 0, iw, ih],
      [iw * 0.04, ih * 0.20, iw * 0.68, ih * 0.68],
      [iw * 0.28, ih * 0.14, iw * 0.68, ih * 0.68],
    ];
    const [sx, sy, sw, sh] = crops[seed % crops.length];
    const zoom = 1.04 + 0.13 * snap;
    const side = seed % 2 ? 1 : -1;

    c.save();
    c.fillStyle = insert === 'eye-ink' ? '#F1EDE4' : '#090C13';
    c.fillRect(0, 0, WIDTH, HEIGHT);
    c.translate(WIDTH * 0.5 + side * snap * 22, HEIGHT * 0.5);
    c.rotate(side * 0.022 * (0.4 + snap));
    c.scale(zoom, zoom);
    c.drawImage(img, sx, sy, sw, sh, -WIDTH * 0.5, -HEIGHT * 0.5, WIDTH, HEIGHT);
    resources.iris61?.(c,sx,sy,sw,sh,insert);
    c.restore();

    if (insert === 'eye-crimson') {
      c.save();
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = 0.72;
      c.fillStyle = '#E63956';
      c.fillRect(0, 0, WIDTH, HEIGHT);
      c.restore();
    }
    const matte = 54 + 28 * snap;
    c.save();
    c.fillStyle = insert === 'eye-ink' ? '#141923' : '#07090F';
    c.fillRect(0, 0, WIDTH, matte);
    c.fillRect(0, HEIGHT - matte, WIDTH, matte);
    c.strokeStyle = insert === 'eye-ink' ? 'rgba(20,25,35,0.35)' : 'rgba(237,139,80,0.42)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(96, HEIGHT * 0.5); c.lineTo(290, HEIGHT * 0.5);
    c.moveTo(WIDTH - 290, HEIGHT * 0.5); c.lineTo(WIDTH - 96, HEIGHT * 0.5);
    c.stroke();
    c.restore();
    return true;
  }

  if (insert === 'hand-ink' || insert === 'hand-reach') {
    const img = insert === 'hand-ink'
      ? (resources.fx_ink_hand || resources.hand)
      : resources.hand;
    if (!img) return false;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const zoom = 1.02 + 0.14 * snap;

    c.save();
    if (insert === 'hand-ink') {
      c.fillStyle = '#F2EFE6';
      c.fillRect(0, 0, WIDTH, HEIGHT);
    } else if (!resources.frontSpace?.(c, 'city', t, shot, music, scene)) {
      c.fillStyle = '#0B0F17';
      c.fillRect(0, 0, WIDTH, HEIGHT);
    } else {
      c.fillStyle = 'rgba(9,12,19,0.55)';
      c.fillRect(0, 0, WIDTH, HEIGHT);
    }
    c.translate(WIDTH * 0.52 - snap * 36, HEIGHT * 0.54 + snap * 18);
    c.rotate(-0.04 + snap * 0.045);
    c.scale(zoom, zoom);
    c.drawImage(img, 0, 0, iw, ih, -WIDTH * 0.46, -HEIGHT * 0.45, WIDTH * 0.92, HEIGHT * 0.92);
    c.restore();

    c.save();
    c.strokeStyle = insert === 'hand-ink' ? '#141923' : '#9DE4C2';
    c.globalAlpha = 0.55;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(640, 390, 96 + snap * 38, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    return true;
  }

  if (insert === 'pose-flash') {
    const key = (pose && resources[pose]) ? pose : (resources.v16Reach ? 'v16Reach' : 'fear');
    const inkImg = resources.gradeMap?.ink?.[key]
      ? resources[resources.gradeMap.ink[key]]
      : ensurePoseStyle(resources, key, 'ink');
    const baseImg = resources[key] || resources.fear;
    if (!baseImg) return false;

    const side = RIGHT_FACING_POSES.has(key) ? -1 : 1;
    const cx = side < 0 ? 700 : 1240;
    const h = 1140 + 70 * snap;
    const w = h * (baseImg.naturalWidth || baseImg.width) / (baseImg.naturalHeight || baseImg.height);
    const x = cx - w * 0.5;
    const y = HEIGHT - h + 68;

    c.save();
    if (!resources.frontSpace?.(c, 'city', t, shot, music, scene)) {
      c.fillStyle = '#0D0812';
      c.fillRect(0, 0, WIDTH, HEIGHT);
    }
    const grad = c.createLinearGradient(0, 0, WIDTH, HEIGHT);
    grad.addColorStop(0, 'rgba(10,12,20,0.78)');
    grad.addColorStop(1, 'rgba(34,12,22,0.70)');
    c.fillStyle = grad;
    c.fillRect(0, 0, WIDTH, HEIGHT);

    c.fillStyle = cut.windowId === 'alarm' ? 'rgba(157,228,194,0.18)' : 'rgba(217,59,74,0.24)';
    c.beginPath();
    c.moveTo(cx - 420, 0); c.lineTo(cx + 220, 0);
    c.lineTo(cx + 80, HEIGHT); c.lineTo(cx - 560, HEIGHT);
    c.closePath(); c.fill();

    if (inkImg) {
      c.save();
      c.globalCompositeOperation = 'screen';
      c.globalAlpha = 0.45 * (0.4 + snap);
      c.drawImage(inkImg, x - side * (26 + 34 * snap), y - 6, w, h);
      c.restore();
    }

    const drawImg = (seed % 2 === 0 && inkImg) ? inkImg : baseImg;
    c.drawImage(drawImg, x, y, w, h);
    c.restore();
    return true;
  }

  return false;
}

/**
 * Draw simultaneous manga split-panel cut-in strip (漫画切条分格) over the scene
 * during ultra-fast BPM combo beats. Keeps above the subtitle safe zone.
 */
function drawPanelCutIn(c, resources, cut, w, h) {
  const p = cut?.panelCut;
  if (!p || !resources) return;
  const age = cut.age;
  if (age > 0.24) return;
  const enter = clamp(age / 0.032);
  const exit = clamp((0.24 - age) / 0.055);
  const alpha = Math.min(enter, exit);
  if (alpha < 0.04) return;

  const snap = Math.exp(-age * 18);
  const unit = w / WIDTH;
  const stripH = Math.round(h * 0.23 * (0.85 + 0.15 * enter));
  const cy = p.band === 'upper' ? h * 0.24 : h * 0.56;
  const slide = (1 - enter) * w * 0.14 * (p.tilt > 0 ? 1 : -1);

  let img = null;
  if (p.kind === 'eye-strip') {
    img = p.ink ? (resources.fx_ink_eyes || resources.eyes) : resources.eyes;
  } else {
    const key = resources[p.pose] ? p.pose : 'fear';
    img = p.ink
      ? (resources.gradeMap?.ink?.[key] ? resources[resources.gradeMap.ink[key]] : ensurePoseStyle(resources, key, 'ink'))
      : resources[key];
  }
  if (!img) return;

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const accent = (cut.windowId === 'alarm' || cut.windowId === 'final-rise') ? '#9DE4C2' : '#E8435A';

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = alpha * 0.94;
  c.translate(w * 0.5 + slide, cy);
  c.rotate(p.tilt);

  // Outer manga frame border
  const bw = w * 1.12;
  const halfH = stripH * 0.5;
  c.fillStyle = '#07090F';
  c.fillRect(-bw * 0.5, -halfH - 5 * unit, bw, stripH + 10 * unit);

  // Clipped inner strip image
  c.save();
  c.beginPath();
  c.rect(-bw * 0.5, -halfH, bw, stripH);
  c.clip();

  c.fillStyle = p.ink ? '#ECE8DE' : '#111520';
  c.fillRect(-bw * 0.5, -halfH, bw, stripH);

  if (p.kind === 'eye-strip') {
    const zoom = 1.05 + 0.12 * snap;
    const drawW = bw * 0.88 * zoom;
    const drawH = drawW * (ih / iw);
    c.drawImage(img, -drawW * 0.5 + snap * 20 * unit, -drawH * 0.48, drawW, drawH);
  } else {
    // Tight anime face & eyes framing centered vertically inside the cut-in strip
    const drawH = stripH * 2.35 * (1 + 0.08 * snap);
    const drawW = drawH * (iw / ih);
    const dx = (RIGHT_FACING_POSES.has(p.pose) ? -w * 0.12 : w * 0.12) - drawW * 0.5;
    c.drawImage(img, dx, -drawH * 0.39, drawW, drawH);
    // Horizontal graphic accent lines inside strip
    c.strokeStyle = p.ink ? 'rgba(20,25,35,0.22)' : 'rgba(232,67,90,0.30)';
    c.lineWidth = Math.max(1, unit * 1.6);
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(-bw * 0.5, i * stripH * 0.18);
      c.lineTo(bw * 0.5, i * stripH * 0.18);
      c.stroke();
    }
  }
  c.restore();

  // Sharp neon/crimson edge rules framing the manga strip
  c.fillStyle = accent;
  c.fillRect(-bw * 0.5, -halfH - 4 * unit, bw, Math.max(2, 3 * unit));
  c.fillRect(-bw * 0.5, halfH + 1 * unit, bw, Math.max(2, 3 * unit));
  c.restore();
}

const fxBuffers = new WeakMap();
function getChromaBuffers(c, resources, width, height) {
  let state = fxBuffers.get(c);
  if (state && state.width === width && state.height === height) return state;
  const make = resources?.makeCanvas;
  if (!make) return null;
  const sw = Math.max(320, Math.round(width * 0.5));
  const sh = Math.max(180, Math.round(height * 0.5));
  const src = make(sw, sh), ch = make(sw, sh);
  state = {
    width, height, sw, sh,
    src, srcCtx: src.getContext('2d'),
    ch, chCtx: ch.getContext('2d'),
  };
  fxBuffers.set(c, state);
  return state;
}

function drawChromaticPunch(c, resources, width, height, power, side) {
  if (power < 0.08) return;
  const buf = getChromaBuffers(c, resources, width, height);
  if (!buf) return;
  const { sw, sh, src, srcCtx, ch, chCtx } = buf;
  const shift = Math.round((5 + 19 * power) * (width / WIDTH)) * side;

  srcCtx.setTransform(1, 0, 0, 1, 0, 0);
  srcCtx.globalCompositeOperation = 'copy';
  srcCtx.drawImage(c.canvas, 0, 0, sw, sh);

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'screen';
  for (const [color, dir] of [['#ff2442', 1], ['#22e6f0', -1]]) {
    chCtx.setTransform(1, 0, 0, 1, 0, 0);
    chCtx.globalCompositeOperation = 'copy';
    chCtx.drawImage(src, 0, 0);
    chCtx.globalCompositeOperation = 'multiply';
    chCtx.fillStyle = color;
    chCtx.fillRect(0, 0, sw, sh);
    chCtx.globalCompositeOperation = 'source-over';

    c.globalAlpha = clamp(power * 0.28, 0, 0.32);
    c.drawImage(ch, shift * dir, -dir * Math.round(power * 2), width, height);
  }
  c.restore();
}

export function drawV44Rush(c, t, data, w, h, resources = null, {panels = true} = {}) {
  if (!data.v44) return;
  const cut = v44RushAt(data, t);
  if (data.v45 && !cut) return;
  const pulse = glitchPulseAt(data, t);
  const burst = PASSAGES[pulse?.windowId]?.some(([from, to]) => t >= from && t < to);
  const accent = burst && pulse && pulse.tier >= (t < 209.98 ? 3 : 2) && pulse.age < 0.13;
  const age = cut ? cut.age : (accent ? pulse.age : Infinity);
  if (!Number.isFinite(age)) return;

  const level = cut?.level ?? pulse.level;
  const seed = cut?.seed ?? pulse?.index ?? 1;
  const side = (Math.floor(seed / 2) % 2) ? 1 : -1;
  const fx = cut?.fx ?? {
    speedlines: 0.7, shutter: accent ? 0.5 : 0, chroma: accent ? 0.6 : 0,
    slash: false, halftone: false, shockRing: false, motionStreaks: false,
  };
  const paper = cut?.sketch === 'paper-ink' || cut?.insert === 'eye-ink' || cut?.insert === 'hand-ink';
  const unit = w / WIDTH;
  const warm = cut?.windowId === 'collapse' || cut?.windowId === 'first-impact' || cut?.windowId === 'burning-city';

  // 1. Crisp Red-Cyan Chromatic Aberration Punch on beat entry
  if (fx.chroma > 0 && age < 0.12 && !paper) {
    const chromaPower = fx.chroma * Math.exp(-age * 22) * level;
    drawChromaticPunch(c, resources, w, h, chromaPower, side);
  }

  // 2. Simultaneous Manga Split-Panel Cut-In (stacks right over filtered/sketched frame!)
  if (panels && cut?.panelCut) {
    drawPanelCutIn(c, resources, cut, w, h);
  }

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';

  // 3. Directional High-Speed Motion Streaks (流光速度带)
  if (fx.motionStreaks && age < 0.14) {
    const k = (1 - age / 0.14) ** 1.5;
    c.save();
    c.globalCompositeOperation = paper ? 'source-over' : 'lighter';
    for (let i = 0; i < 10; i++) {
      const y = h * (0.08 + hash2(seed, i * 19 + 5) * 0.76);
      const len = w * (0.16 + hash2(seed, i * 23 + 9) * 0.34) * (0.5 + 0.7 * k);
      const x = ((hash2(seed, i * 31 + 3) + side * age * 2.2) % 1 + 1) % 1 * (w + len) - len;
      c.globalAlpha = k * (0.14 + hash2(seed, i * 11) * 0.22);
      c.fillStyle = paper ? '#141923' : (i % 3 === 0 ? '#9DE4C2' : warm ? '#FF755E' : '#E9EDE5');
      c.fillRect(x, y, len, Math.max(1, unit * (i % 4 === 0 ? 3.2 : 1.5)));
    }
    c.restore();
  }

  // 4. Concentric Geometric Shockwave Ring + Lock Brackets (冲击波环)
  if (fx.shockRing && age < 0.16) {
    const p = age / 0.16;
    const easeOut = 1 - (1 - p) ** 3;
    const cx = w * (cut?.actorDetail ? (side > 0 ? 0.64 : 0.36) : 0.5);
    const cy = h * 0.46;
    const r = Math.min(w, h) * (0.12 + easeOut * 0.46);
    c.save();
    c.globalCompositeOperation = paper ? 'source-over' : 'lighter';
    c.strokeStyle = paper ? '#D93B4A' : (warm ? '#FF6B66' : '#9DE4C2');
    c.globalAlpha = (1 - p) * 0.58;
    c.lineWidth = Math.max(1.2, unit * (4.2 * (1 - p) + 1));
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = (1 - p) * 0.34;
    c.lineWidth = Math.max(1, unit * 1.4);
    c.beginPath(); c.arc(cx, cy, r * 0.74, 0, Math.PI * 2); c.stroke();
    c.restore();
  }

  // 5. Dynamic Anime Radial Speedlines (集中线)
  if (fx.speedlines > 0 && age < 0.145) {
    const gain = fx.speedlines * (1 - age / 0.145) ** 1.7;
    const count = Math.round(18 + 20 * clamp(fx.speedlines));
    const cx = w * (cut?.actorDetail ? (side > 0 ? 0.62 : 0.38) : 0.5);
    const cy = h * 0.47;

    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (hash2(seed, i * 3) - 0.5) * 0.11;
      const r0 = Math.min(w, h) * (0.39 + hash2(seed, i * 7 + 1) * 0.24 - age * 0.35);
      const r1 = r0 + Math.hypot(w, h) * (0.24 + hash2(seed, i * 11 + 2) * 0.22);
      const x0 = cx + Math.cos(a) * r0 * 1.32;
      const y0 = cy + Math.sin(a) * r0 * 0.92;
      const x1 = cx + Math.cos(a) * r1 * 1.32;
      const y1 = cy + Math.sin(a) * r1 * 0.92;

      c.globalAlpha = clamp(gain * (0.22 + hash2(seed, i * 13) * 0.36), 0, 0.72);
      c.strokeStyle = paper
        ? (i % 5 === 0 ? '#D93B4A' : '#141923')
        : (i % 4 === 0 ? '#E9EDE5' : warm ? '#F0715B' : '#9DE4C2');
      c.lineWidth = Math.max(0.8, unit * (i % 4 === 0 ? 2.8 : 1.3));
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
  }

  // 6. Diagonal Kinetic Cut Slash
  if (fx.slash && age < 0.085) {
    const k = (1 - age / 0.085) ** 1.5;
    const offset = (hash2(seed, 51) - 0.5) * w * 0.42;
    const x0 = w * 0.5 + offset - side * w * 0.36;
    const x1 = w * 0.5 + offset + side * w * 0.36;
    c.save();
    c.globalCompositeOperation = paper ? 'source-over' : 'lighter';
    c.strokeStyle = paper ? '#D93B4A' : (cut?.windowId === 'alarm' ? '#9DE4C2' : '#FF7F6B');
    c.globalAlpha = k * 0.64;
    c.lineWidth = Math.max(2, unit * (3.5 + 7 * k));
    c.beginPath(); c.moveTo(x0, 0); c.lineTo(x1, h); c.stroke();
    c.strokeStyle = paper ? '#141923' : '#FFFFFF';
    c.globalAlpha = k * 0.82;
    c.lineWidth = Math.max(1, unit * 1.8);
    c.beginPath(); c.moveTo(x0 + 4 * unit, 0); c.lineTo(x1 + 4 * unit, h); c.stroke();
    c.restore();
  }

  // 7. Cinema Scope Letterbox Shutter Slam
  if (fx.shutter > 0 && age < 0.18 && !cut?.insert) {
    const slam = Math.exp(-age * 17) * fx.shutter;
    const bar = Math.round(h * 0.068 * slam);
    if (bar >= 2) {
      c.globalAlpha = clamp(0.88 * slam + 0.10, 0, 0.94);
      c.fillStyle = '#06080E';
      c.fillRect(0, 0, w, bar);
      c.fillRect(0, h - bar, w, bar);
      c.fillStyle = paper ? '#D93B4A' : '#9DE4C2';
      c.globalAlpha = 0.42 * slam;
      c.fillRect(0, bar, w, Math.max(1, Math.round(unit * 1.5)));
      c.fillRect(0, h - bar - Math.max(1, Math.round(unit * 1.5)), w, Math.max(1, Math.round(unit * 1.5)));
    }
  }

  // 8. Manga Halftone Corner Accents
  if (fx.halftone) {
    const step = Math.max(8, Math.round(14 * unit));
    const maxR = Math.max(1.5, 3.2 * unit);
    c.fillStyle = paper ? '#141923' : '#E9EDE5';
    c.globalAlpha = paper ? 0.22 : 0.14;
    for (const cy of [0, h]) {
      for (let gx = 0; gx < w * 0.22; gx += step) {
        for (let gy = 0; gy < h * 0.16; gy += step) {
          const falloff = 1 - Math.hypot(gx / (w * 0.22), gy / (h * 0.16));
          if (falloff <= 0.15) continue;
          const r = maxR * falloff;
          const py = cy === 0 ? gy + step * 0.5 : h - gy - step * 0.5;
          c.beginPath(); c.arc(gx + step * 0.5, py, r, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(w - gx - step * 0.5, py, r, 0, Math.PI * 2); c.fill();
        }
      }
    }
  }

  // 9. Signal Gate Slip
  const signal = signalWindowAt(t);
  if (signal && accent && age < 0.085) {
    const slipGain = level * (1 - age / 0.085) ** 1.5;
    const x = side > 0 ? w * 0.89 : 0;
    const y = h * (0.08 + (seed % 7) * 0.11);
    c.globalAlpha = slipGain * (signal.kind === 'medium' ? 0.42 : 0.68);
    c.fillStyle = '#0D0A12';
    c.fillRect(x, y, w * 0.11, h * 0.082);
    c.fillStyle = '#D93B4A';
    c.fillRect(x, y, w * 0.11, Math.max(1.5, unit * 3.5));
  }

  c.restore();
}
