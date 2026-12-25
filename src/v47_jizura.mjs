// V47 Editorial Mincho Typography System — いよわ《熱異常》× 25時、ナイトコードで。2DMV.
// Overhauls JIZURA plans, layouts, treatments, and decorations to eliminate diagonal orange banners,
// chunky comic outlines, hot-pink gradients, and sci-fi clutter — replacing them with razor-clean
// Japanese Mincho serif editorial layouts and an iconic Black-Sun thermal centerpiece.

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// Replace loud/cluttered JIZURA layouts (especially `diag` orange diagonal tape & `crossBands`)
// with clean, refined Japanese editorial Mincho compositions.
const LAYOUT_REMAP = {
  diag: 'tyBaseline',
  crossBands: 'headlineDeck',
  frameBox: 'edgeFrame',
  glitchGrid: 'swissGrid',
  fisheye: 'ring',
  zoomRepeat: 'depthStack',
  zigzag: 'staircase',
  scatter: 'tyMargin',
  knCollide: 'headlineDeck',
  knSeesaw: 'splitHalves',
  knSwapCenter: 'tyLineFocus',
  knRhythmCuts: 'headlineDeck',
  knFlowSnap: 'tyBaseline',
  knReflow: 'swissGrid',
  knPathRide: 'arcTop',
  tunnel: 'depthStack',
  stack: 'center',
  condensed: 'center',
  tyCropGiant: 'center',
  tyCross: 'tyLineFocus',
  tyKeySplit: 'tyBaseline',
  huge: 'center',
  perspective: 'tyLineFocus',
};

// Replace chunky cartoon/bubble/neon text treatments with pure editorial Mincho clarity.
const TREAT_REMAP = {
  neonOutline: 'none',
  doubleOutline: 'tyHeadRules',
  outlineOffset: 'none',
  outlineFill: 'none',
  shadowStack: 'none',
  fauxBold: 'tyHeadBig',
  gradientV: 'none',
  gradientSweep: 'none',
  extrude: 'tyHeadRules',
  splitColor: 'none',
  glitchSplit: 'none',
  cutShift: 'none',
  echoOutline: 'fadeChars',
  monoGrid: 'tyIndexSup',
  dotted: 'emphasisDots',
  stencilGap: 'tyHollowKey',
  hatch: 'none',
  strike: 'underline',
  waterline: 'fadeChars',
  reflection: 'fadeChars',
  glow: 'none',
  outline: 'none',
  inline: 'tyHeadRules',
};

// Whitelist of restrained 25-ji / iyowa editorial graphic marks (strip speedlines, sparks, comic bursts).
const CLEAN_DECOR_MAP = {
  ruledLines: 'ruledLines',
  brackets: 'brackets',
  bracketsJP: 'bracketsJP',
  cropMarks: 'cropMarks',
  guides: 'guides',
  rings: 'rings',
  orbitDots: 'orbitDots',
  dimension: 'dimension',
  rulerEdge: 'rulerEdge',
  indexNum: 'indexNum',
  watermarkKanji: 'watermarkKanji',
  constellation: 'orbitDots',
  sonarArcs: 'rings',
  atomOrbit: 'rings',
  concentricSquares: 'cropMarks',
  timecodeBar: 'ruledLines',
  dataColumns: 'guides',
  grid: 'guides',
  waveLine: 'ruledLines',
  sunRays: 'rings',
  rainStreaks: 'guides',
  rainRipples: 'rings',
};

// Tone down jumpy/cartoonish camera moves and holds for poised Niigo 2DMV cadence.
const CAM_REMAP = {
  earthquake: 'beatPunch',
  shakeHard: 'beatPunch',
  crashZoom: 'dollyIn',
  barrelRoll: 'orbitDrift',
  vertigo: 'focusIn',
  knTiltKick: 'push',
  knShearKick: 'push',
  knReadPan: 'panL',
  whipIn: 'dollyIn',
  snapPan: 'panL',
};

const HOLD_REMAP = {
  flashBox: 'still',
  glitchJump: 'jitter',
  echoTrail: 'drift',
  knBeatLean: 'breathe',
  knWordRide: 'drift',
  knWordPulse: 'breathe',
  beatHop: 'breathe',
  glowFlicker: 'breathe',
};

function cleanDecor(list) {
  if (!Array.isArray(list)) {
    const mapped = CLEAN_DECOR_MAP[list];
    return mapped ? [mapped] : [];
  }
  const out = [];
  for (const item of list) {
    const mapped = CLEAN_DECOR_MAP[item];
    if (mapped && !out.includes(mapped)) out.push(mapped);
    if (out.length >= 2) break;
  }
  return out;
}

function sanitizeLine(d) {
  if (d.id === 'L107') {
    return {
      ...d,
      layout: 'center',
      enter: 'cut',
      hold: 'still',
      exit: 'cut',
      treat: 'none',
      cam: 'push',
      decor: ['ruledLines'],
      fx: { motion: 0.48, glitch: 0.10, chroma: 0.12, decor: 0.20 },
      cutTech: {
        0: { layout: 'tyBaseline', enter: 'tyLineWipe', hold: 'still', exit: 'cut', treat: 'none', cam: 'dollyIn' },
        1: { layout: 'center', enter: 'cut', hold: 'still', exit: 'cut', treat: 'none', cam: 'push' },
        2: { layout: 'tyLineFocus', enter: 'cut', hold: 'breathe', exit: 'dissolve', treat: 'none', cam: 'dollyIn' },
      },
    };
  }
  const next = {
    ...d,
    layout: LAYOUT_REMAP[d.layout] || d.layout || 'vcols',
    treat: TREAT_REMAP[d.treat] ?? d.treat ?? 'none',
    cam: CAM_REMAP[d.cam] || d.cam || 'push',
    hold: HOLD_REMAP[d.hold] || d.hold || 'breathe',
    decor: cleanDecor(d.decor),
  };
  if (d.fx) {
    next.fx = {
      ...d.fx,
      glitch: Math.min(d.fx.glitch ?? 0.16, 0.18),
      chroma: Math.min(d.fx.chroma ?? 0.16, 0.18),
      decor: Math.min(d.fx.decor ?? 0.26, 0.28),
    };
  }
  if (d.cutTech) {
    const ct = {};
    for (const [k, tech] of Object.entries(d.cutTech)) {
      ct[k] = {
        ...tech,
        ...(tech.layout ? { layout: LAYOUT_REMAP[tech.layout] || tech.layout } : {}),
        ...(tech.treat ? { treat: TREAT_REMAP[tech.treat] ?? tech.treat } : {}),
        ...(tech.cam ? { cam: CAM_REMAP[tech.cam] || tech.cam } : {}),
        ...(tech.hold ? { hold: HOLD_REMAP[tech.hold] || tech.hold } : {}),
        ...(tech.decor ? { decor: CLEAN_DECOR_MAP[tech.decor] || 'ruledLines' } : {}),
      };
    }
    next.cutTech = ct;
  }
  return next;
}

// Re-palette every JIZURA plan into authentic Mincho editorial styles (`specimen`, `newsprint`, `mono`).
function buildV47Plans(existingPlans = {}) {
  const darkSpec = {
    style: 'specimen',
    schemes: [0],
    colors: {
      enabled: true,
      bg: '#0C0E14',
      fg: '#F0ECE4',
      sub: '#A4AAB6',
      accentOn: true,
      accent: '#DF3A1E',
      ghostA: '#DF3A1E',
      ghostB: '#9AB5AF',
    },
    fx: {
      motion: 0.48,
      glitch: 0.16,
      chroma: 0.18,
      decor: 0.28,
      density: 0.40,
      texture: 0.25,
      flash: false,
      koma: 12,
      hud: 'off',
    },
  };

  const feverSpec = {
    style: 'specimen',
    schemes: [0],
    colors: {
      enabled: true,
      bg: '#16090A',
      fg: '#F5EFE6',
      sub: '#D4A89A',
      accentOn: true,
      accent: '#E84324',
      ghostA: '#E84324',
      ghostB: '#F2A365',
    },
    fx: {
      motion: 0.56,
      glitch: 0.22,
      chroma: 0.24,
      decor: 0.30,
      density: 0.44,
      texture: 0.25,
      flash: false,
      koma: 12,
      hud: 'off',
    },
  };

  const paperSpec = {
    style: 'newsprint',
    schemes: [0],
    colors: {
      enabled: true,
      bg: '#E8E3DA',
      fg: '#1A1818',
      sub: '#57524C',
      accentOn: true,
      accent: '#C93622',
      ghostA: '#C93622',
      ghostB: '#4A4540',
    },
    fx: {
      motion: 0.46,
      glitch: 0.16,
      chroma: 0.16,
      decor: 0.26,
      density: 0.38,
      texture: 0.20,
      flash: false,
      koma: 12,
      hud: 'off',
    },
  };

  const monoSpec = {
    style: 'mono',
    schemes: [1],
    colors: {
      enabled: true,
      bg: '#0E1016',
      fg: '#F0ECE4',
      sub: '#9DA3AE',
      accentOn: true,
      accent: '#DF3A1E',
      ghostA: '#DF3A1E',
      ghostB: '#C4CAD4',
    },
    fx: {
      motion: 0.54,
      glitch: 0.24,
      chroma: 0.24,
      decor: 0.28,
      density: 0.42,
      texture: 0.22,
      flash: false,
      koma: 12,
      hud: 'off',
    },
  };

  const seaSpec = {
    style: 'specimen',
    schemes: [0],
    colors: {
      enabled: true,
      bg: '#0E121A',
      fg: '#E6EAEF',
      sub: '#96A0B0',
      accentOn: true,
      accent: '#98B4AE',
      ghostA: '#98B4AE',
      ghostB: '#DF3A1E',
    },
    fx: {
      motion: 0.46,
      glitch: 0.14,
      chroma: 0.16,
      decor: 0.26,
      density: 0.38,
      texture: 0.22,
      flash: false,
      koma: 12,
      hud: 'off',
    },
  };

  const out = {};
  for (const name of Object.keys(existingPlans)) {
    // ONLY `light` is dark-ink-on-bleached-paper; `*Alt` plans render over DARK scenes and must stay bone-white!
    if (name === 'light') out[name] = structuredClone(paperSpec);
    else if (name === 'red' || name === 'redAlt') out[name] = structuredClone(feverSpec);
    else if (name === 'mono' || name === 'monoAlt') out[name] = structuredClone(monoSpec);
    else if (name === 'sea' || name === 'seaAlt') out[name] = structuredClone(seaSpec);
    else out[name] = structuredClone(darkSpec);
  }
  out.light ??= structuredClone(paperSpec);
  out.dark ??= structuredClone(darkSpec);
  out.data ??= structuredClone(darkSpec);
  out.red ??= structuredClone(feverSpec);
  out.mono ??= structuredClone(monoSpec);
  out.sea ??= structuredClone(seaSpec);
  return out;
}

export function applyV47JizuraDirection(direction) {
  if (!direction?.lines) return direction;
  return {
    ...direction,
    plans: buildV47Plans(direction.plans),
    lines: direction.lines.map(sanitizeLine),
    interludes: (direction.interludes || []).map((gap) => ({
      ...gap,
      decor: cleanDecor(gap.decor),
    })),
  };
}

// Reusable scratch canvas for tinted Mincho echo (deterministic, zero leaks)
let tintBuf = null;
function drawTintedCopy(c, src, W, H, color, dx, dy, scale, alpha, op = 'screen') {
  if (alpha <= 0.004) return;
  if (!tintBuf) {
    tintBuf = document.createElement('canvas');
    tintBuf.width = W;
    tintBuf.height = H;
  }
  const tctx = tintBuf.getContext('2d');
  tctx.setTransform(1, 0, 0, 1, 0, 0);
  tctx.globalCompositeOperation = 'source-over';
  tctx.globalAlpha = 1;
  tctx.clearRect(0, 0, W, H);
  tctx.drawImage(src, 0, 0, W, H);
  tctx.globalCompositeOperation = 'source-in';
  tctx.fillStyle = color;
  tctx.fillRect(0, 0, W, H);

  c.save();
  c.globalCompositeOperation = op;
  c.globalAlpha *= clamp(alpha, 0, 1);
  c.translate(W * 0.5 + dx, H * 0.5 + dy);
  c.scale(scale, scale);
  c.drawImage(tintBuf, -W * 0.5, -H * 0.5, W, H);
  c.restore();
}

// Iconic V47 Thermal Anomaly Centerpiece for L106 & L107 (その中枢には / 熱異常が):
// Stark iyowa Black-Sun eclipse silhouette + vermilion thermal corona + razor-clean Mincho typography.
export function drawV47HeatCenterpiece(c, lyricCanvas, t, state, cut, W, H) {
  const isL107 = state.line?.id === 'L107';
  const start = cut?.start ?? state.line?.time ?? t;
  const end = cut?.end ?? state.line?.end ?? (start + 0.5);
  const age = Math.max(0, t - start);
  const dur = Math.max(0.12, end - start);
  const p = clamp(age / dur);
  const impact = Math.exp(-age * 11);
  const isTitleCut = isL107 && cut?.text?.includes('熱異常');

  if (!isL107) {
    // L106 setup: restrained dark vignette + thin vermilion vertical focus hairline
    c.save();
    const veil = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, 760);
    veil.addColorStop(0, 'rgba(10, 6, 8, 0.56)');
    veil.addColorStop(1, 'rgba(10, 6, 8, 0)');
    c.fillStyle = veil;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(223, 58, 30, 0.45)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(W * 0.5, 110); c.lineTo(W * 0.5, H - 150);
    c.stroke();
    c.restore();

    drawTintedCopy(c, lyricCanvas, W, H, '#DF3A1E', -10 * impact, 0, 1 + 0.04 * impact, 0.42 * impact, 'screen');
    c.save();
    c.shadowColor = 'rgba(8, 4, 6, 0.92)';
    c.shadowBlur = 16;
    c.drawImage(lyricCanvas, 0, 0, W, H);
    c.restore();
    return;
  }

  if (isTitleCut) {
    const easeOut = 1 - (1 - p) ** 3;
    c.save();
    // 1. Deep charred backdrop veil so the Black Sun & bone-white Mincho title command the frame
    const core = c.createRadialGradient(W * 0.5, H * 0.48, 30, W * 0.5, H * 0.48, 920);
    core.addColorStop(0, 'rgba(12, 6, 6, 0.78)');
    core.addColorStop(0.58, 'rgba(16, 6, 6, 0.46)');
    core.addColorStop(1, 'rgba(12, 6, 6, 0)');
    c.fillStyle = core;
    c.fillRect(0, 0, W, H);

    // 2. Iconic iyowa Black-Sun eclipse disc + incandescent vermilion corona ring behind "熱異常が"
    const r = 195 + easeOut * 28;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const corona = c.createRadialGradient(W * 0.5, H * 0.48, r * 0.88, W * 0.5, H * 0.48, r * 2.15);
    corona.addColorStop(0, `rgba(255, 228, 196, ${0.42 + 0.25 * impact})`);
    corona.addColorStop(0.22, `rgba(232, 68, 32, ${0.36 + 0.22 * impact})`);
    corona.addColorStop(0.60, 'rgba(176, 26, 20, 0.14)');
    corona.addColorStop(1, 'rgba(176, 26, 20, 0)');
    c.fillStyle = corona;
    c.beginPath(); c.arc(W * 0.5, H * 0.48, r * 2.15, 0, Math.PI * 2); c.fill();
    c.restore();

    // Pitch-black sun interior & hair-fine incandescent rim
    c.fillStyle = '#090607';
    c.beginPath(); c.arc(W * 0.5, H * 0.48, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#F5DFC4';
    c.lineWidth = 2.2;
    c.globalAlpha = 0.86;
    c.beginPath(); c.arc(W * 0.5, H * 0.48, r + 1.5, 0, Math.PI * 2); c.stroke();

    // Expanding hairline eclipse shock ring
    const rr = r + easeOut * 340;
    c.strokeStyle = '#DF3A1E';
    c.lineWidth = 1.4;
    c.globalAlpha = (1 - p) * 0.65;
    c.beginPath(); c.arc(W * 0.5, H * 0.48, rr, 0, Math.PI * 2); c.stroke();

    // Minimal 1px editorial axis hairlines & quiet clinical caption
    c.globalAlpha = 0.45;
    c.strokeStyle = '#EFECE4';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(140, H * 0.48); c.lineTo(W * 0.5 - r - 28, H * 0.48);
    c.moveTo(W * 0.5 + r + 28, H * 0.48); c.lineTo(W - 140, H * 0.48);
    c.stroke();

    c.globalAlpha = 0.78;
    c.font = '500 13px Consolas, monospace';
    c.fillStyle = '#E8D8C8';
    c.textAlign = 'center';
    c.fillText('THERMAL ANOMALY  //  CORE OVERFLOW  //  ERR °C', W * 0.5, H * 0.48 - r - 24);
    c.restore();

    // 3. Restrained vermilion-amber thermal separation (zero neon cyan!)
    const fit = 0.72 + 0.04 * easeOut;
    const shift = 11 * impact + 2.5 * Math.sin(age * 46);
    drawTintedCopy(c, lyricCanvas, W, H, '#E84324', -shift, 0, fit * (1 + 0.03 * impact), 0.56 * (0.30 + 0.70 * impact), 'screen');
    drawTintedCopy(c, lyricCanvas, W, H, '#F4C696', shift * 0.6, 0, fit * (1 + 0.06 * easeOut), (1 - p) * 0.32, 'lighter');

    // 4. Razor-sharp primary Mincho typography cleanly framed inside the 16:9 viewport across the Black Sun
    c.save();
    c.translate(W * 0.5, H * 0.48);
    c.scale(fit, fit);
    c.shadowColor = 'rgba(8, 3, 4, 0.94)';
    c.shadowBlur = 22;
    c.drawImage(lyricCanvas, -W * 0.5, -H * 0.5, W, H);
    c.restore();
    return;
  }

  // L107 lead-in & aftermath cuts
  c.save();
  const veil = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, 780);
  veil.addColorStop(0, 'rgba(12, 5, 6, 0.50)');
  veil.addColorStop(1, 'rgba(12, 5, 6, 0)');
  c.fillStyle = veil;
  c.fillRect(0, 0, W, H);
  c.restore();

  drawTintedCopy(c, lyricCanvas, W, H, '#DF3A1E', -12 * impact, 0, 1 + 0.05 * impact, 0.48 * (0.25 + 0.75 * impact), 'screen');
  c.save();
  c.shadowColor = 'rgba(8, 4, 6, 0.92)';
  c.shadowBlur = 16;
  c.drawImage(lyricCanvas, 0, 0, W, H);
  c.restore();
}

// Restrained V47 finale lyric finishing (clean readability shadow + subtle vermilion entry breath)
export function drawV47FinaleLyricFX(c, lyricCanvas, t, state, cut, x, y, W, H) {
  const age = Math.max(0, t - (cut?.start ?? state.line?.time ?? t));
  const paper = state.plan === 'light';

  if (age < 0.20 && !paper) {
    const k = Math.exp(-age * 15);
    drawTintedCopy(c, lyricCanvas, W, H, '#DF3A1E', x - 9 * k, y, 1 + 0.03 * k, 0.34 * k, 'screen');
  }

  c.save();
  c.shadowColor = paper ? 'rgba(236, 231, 222, 0.85)' : 'rgba(8, 6, 10, 0.90)';
  c.shadowBlur = (paper ? 6 : 14) * Math.hypot(c.getTransform().a, c.getTransform().b);
  c.drawImage(lyricCanvas, x, y, W, H);
  c.restore();
}
