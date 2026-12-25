// V44 JIZURA Kinetic Typography Choreography & Finale Climax Centerpiece.
//
// Upgrades every repeated lyric passage, verse, and the entire final section (L096-L126),
// with a dedicated thermal-overload centerpiece around L106-L107.
// Purely keyed by line ID (L001-L126) and pure song time t (100% deterministic, zero lyrics).

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// Full-canvas geometric / kinetic layouts that read best centered without heavy
// lateral anchor shifts in the finale.
const FULL_FRAME_LAYOUTS = new Set([
  'huge', 'perspective', 'tunnel', 'zoomRepeat', 'crossBands', 'sliceStack',
  'glitchGrid', 'splitScreen', 'splitHalves', 'edgeFrame', 'circleWords', 'ring',
  'circle', 'spiral', 'swissGrid', 'gridCells', 'frameBox', 'contour', 'wave',
  'knQuarterTurn', 'knCollide', 'knReflow', 'knZoomDive', 'knPathRide', 'knGearWords',
  'knFlowSnap', 'knTypeSlam', 'knRhythmCuts', 'knSwapCenter', 'knSeesaw',
  'tyKeySplit', 'tyCropGiant', 'tyCross', 'tySplitType', 'tyErode', 'tyScaleSteps',
  'tyLineFocus', 'tyFullTrack', 'tyVRuler', 'tyBaseline', 'kanjiFocus',
]);

export function isV44CenteredLayout(layout) {
  return FULL_FRAME_LAYOUTS.has(layout);
}

// Compact helper: [layout, enter, hold, exit, treat, cam, decor, cutTech?, fx?]
const spec = (layout, enter, hold, exit, treat, cam, decor, cutTech = null, fx = null) => ({
  layout, enter, hold, exit, treat, cam, decor,
  ...(cutTech ? { cutTech } : {}),
  ...(fx ? { fx } : {}),
});

// Per-line V44 JIZURA choreography table (keyed strictly by line ID).
// Zero repeated layouts across consecutive lines in any repeated section or the finale.
export const V44_DIRECTION = {
  // ── Intro (L001-L004): break the L001/L002 twin and sharpen telemetry typography ──
  L001: spec('vcols', 'type', 'still', 'cut', 'none', 'push', ['brackets', 'barcode'], {
    1: { layout: 'tyBaseline', enter: 'tyLineWipe', hold: 'breathe', exit: 'backspace', treat: 'tyHeadRules', cam: 'dollyIn', decor: 'timecodeBar' },
  }),
  L002: spec('headlineDeck', 'cursorSweep', 'typeRattle', 'tyStrike', 'inline', 'focusIn', ['dimension', 'dataColumns']),
  L003: spec('tyVRuler', 'interlace', 'scanBand', 'slideOutL', 'tyIndexSup', 'panL', ['rulerEdge', 'indexNum']),
  L004: spec('dropCap', 'strokeDraw', 'still', 'cut', 'outline', 'push', ['scribbleUnder', 'barcode'], {
    1: { layout: 'tyMargin', enter: 'brushReveal', hold: 'breathe', exit: 'dissolve', treat: 'outline', cam: 'pullOut', decor: 'guides' },
  }),

  // ── Verse 1 Lead (L005-L008) ──
  L005: spec('diag', 'vSlice', 'glitchtick', 'slashOut', 'neonOutline', 'beatPunch', ['waveLine', 'slash']),
  L006: spec('zigzag', 'slideR', 'jitter', 'cut', 'outlineOffset', 'handheld', ['waveform', 'waveLine'], {
    1: { layout: 'knFlowSnap', enter: 'whip', hold: 'knBeatLean', exit: 'dissolve', treat: 'doubleOutline', cam: 'snapPan' },
  }),
  L007: spec('curtain', 'blur', 'float', 'hazeOut', 'fadeChars', 'floatNoise', ['smoke', 'risingParticles']),
  L008: spec('halfVertical', 'shutter', 'sway', 'zipOut', 'tyHeadRules', 'dollyIn', ['speedCorner', 'brackets']),

  // ── Repeated Section 1: erase-1..8 (L009-L016) + persist (L017) ──
  // 8 distinct escalating layouts + crisp fast enters (0.43-0.54s lines).
  L009: spec('center', 'stamp', 'still', 'cut', 'none', 'push', ['brackets']),
  L010: spec('splitHalves', 'splitJoin', 'jitter', 'cut', 'underline', 'snapPan', ['indexNum', 'cropMarks']),
  L011: spec('corners', 'slideL', 'scanBand', 'cut', 'outline', 'dollyIn', ['grid', 'brackets']),
  L012: spec('diag', 'diagWipe', 'glitchtick', 'cut', 'strike', 'knTiltKick', ['slash', 'dimension']),
  L013: spec('tySplitType', 'vSlice', 'glitchtick', 'cut', 'doubleOutline', 'stepZoom', ['crosshair', 'glitchRects']),
  L014: spec('depthStack', 'glitchIn', 'glitchJump', 'cut', 'outlineOffset', 'knShearKick', ['crosshair', 'speedCorner']),
  L015: spec('glitchGrid', 'interlace', 'flashBox', 'cut', 'glitchSplit', 'crashZoom', ['glitchRects', 'reticle']),
  L016: spec('tyCropGiant', 'zoomOut', 'glitchJump', 'cut', 'echoOutline', 'shakeHard', ['lineBurst', 'crosshair']),
  L017: spec('knCollide', 'shutter', 'glitchJump', 'shatterLite', 'doubleOutline', 'earthquake', ['speedCorner', 'crosshair', 'sparks']),

  // ── Pre-Near I (L018-L022) ──
  L018: spec('knRhythmCuts', 'vSlice', 'jitter', 'scanOut', 'glitchSplit', 'handheld', ['waveform', 'spectrumRing']),
  L019: spec('scatter', 'glitchIn', 'glitchtick', 'cut', 'cutShift', 'earthquake', ['glitchRects', 'slash'], {
    1: { layout: 'crossBands', enter: 'slice', hold: 'glitchJump', exit: 'scatter', treat: 'glitchSplit', cam: 'shakeHard' },
  }),
  L020: spec('lowerThird', 'riseMask', 'dangle', 'cut', 'tyHeadRules', 'pendulumSway', ['ruledLines', 'cropMarks']),
  L021: spec('arcTop', 'iris', 'rotateSlow', 'cut', 'outline', 'orbitDrift', ['orbitDots'], {
    1: { layout: 'ring', enter: 'zoom', hold: 'orbitSmall', exit: 'dissolve', treat: 'gradientSweep', cam: 'roll' },
  }),
  L022: spec('kanjiFocus', 'cut', 'still', 'cut', 'fauxBold', 'crashZoom', ['bracketsJP', 'speedCorner']),

  // ── Repeated Section 2: near-1..8 I (L023-L030) + arrival I (L031) ──
  // Replaces 8x identical perspective with 8 distinct approaching spatial layouts.
  L023: spec('edgeFrame', 'shutter', 'still', 'cut', 'none', 'push', ['brackets', 'cropMarks']),
  L024: spec('staircase', 'slideR', 'jitter', 'cut', 'outline', 'dollyIn', ['indexNum', 'guides']),
  L025: spec('perspective', 'zoomOut', 'jitter', 'cut', 'doubleOutline', 'stepZoom', ['grid', 'reticle']),
  L026: spec('zigzag', 'vSlice', 'scanBand', 'cut', 'inline', 'knTiltKick', ['crosshair', 'dimension']),
  L027: spec('zoomRepeat', 'slice', 'glitchtick', 'cut', 'outlineOffset', 'whipIn', ['radar', 'crosshair']),
  L028: spec('crossBands', 'diagWipe', 'glitchJump', 'cut', 'cutShift', 'knShearKick', ['slash', 'glitchRects']),
  L029: spec('tunnel', 'crtOn', 'echoTrail', 'cut', 'glitchSplit', 'crashZoom', ['speedCorner', 'reticle']),
  L030: spec('stack', 'glitchIn', 'glitchJump', 'cut', 'shadowStack', 'shakeHard', ['lineBurst', 'brackets']),
  L031: spec('tyKeySplit', 'assemble', 'glitchJump', 'cut', 'doubleOutline', 'dollyIn', ['radar', 'speedCorner'], {
    1: { layout: 'perspective', enter: 'zoomOut', hold: 'echoTrail', exit: 'shatterLite', treat: 'neonOutline', cam: 'crashZoom' },
  }),

  // ── Verse 2 Lead (L032-L036) ──
  L032: spec('curtain', 'dropMask', 'breathe', 'dissolve', 'fadeChars', 'push', ['rainStreaks']),
  L033: spec('wave', 'whip', 'windGust', 'cut', 'gradientV', 'tiltUp', ['sparks', 'risingParticles'], {
    1: { layout: 'diag', enter: 'skewIn', hold: 'knBeatLean', exit: 'burn', treat: 'gradientSweep', cam: 'knTiltKick' },
  }),
  L034: spec('ring', 'iris', 'pulse', 'dissolve', 'doubleOutline', 'focusIn', ['rings', 'lightLeak']),
  L035: spec('staircase', 'riseMask', 'drift', 'cut', 'tyHeadRules', 'tiltDown', ['ruledLines', 'risingParticles'], {
    1: { layout: 'tyBaseline', enter: 'dropMask', hold: 'shadowSway', exit: 'sinkMask', treat: 'outline', cam: 'pullOut' },
  }),
  L036: spec('huge', 'stamp', 'still', 'cut', 'fauxBold', 'beatPunch', ['brackets', 'speedCorner']),

  // ── Repeated Section 3: whisper-1..8 (L037-L044) + whisper-last (L045) ──
  // Replaces 8x identical vcols with 8 distinct hushed-to-fractured layouts.
  L037: spec('vcols', 'blur', 'jitter', 'cut', 'fadeChars', 'handheld', ['brackets']),
  L038: spec('tyFullTrack', 'trackIn', 'scanBand', 'cut', 'kerningWide', 'floatNoise', ['guides']),
  L039: spec('halfVertical', 'vSlice', 'typeRattle', 'cut', 'dotted', 'panL', ['dimension', 'brackets']),
  L040: spec('splitScreen', 'splitJoin', 'glitchtick', 'cut', 'outline', 'knTiltKick', ['crosshair', 'waveform']),
  L041: spec('tyErode', 'flicker', 'glitchJump', 'cut', 'stencilGap', 'handheld', ['glitchRects']),
  L042: spec('rain', 'dropMask', 'echoTrail', 'cut', 'outlineOffset', 'tiltDown', ['rainStreaks', 'crosshair']),
  L043: spec('crossBands', 'glitchIn', 'flashBox', 'cut', 'glitchSplit', 'knShearKick', ['slash', 'reticle']),
  L044: spec('knSwapCenter', 'zoomAlt', 'glitchJump', 'cut', 'echoOutline', 'shakeHard', ['speedCorner', 'glitchRects']),
  L045: spec('tyLineFocus', 'tyBracketOpen', 'glitchtick', 'hazeOut', 'tyHollowKey', 'focusIn', ['bracketsJP', 'crosshair']),

  // ── Pre-Star I (L046-L049) ──
  L046: spec('dropCap', 'riseMask', 'float', 'dissolve', 'gradientV', 'pullOut', ['sunRays']),
  L047: spec('wave', 'assemble', 'float', 'cut', 'gradientSweep', 'floatNoise', ['lightLeak'], {
    1: { layout: 'arcTop', enter: 'trackOut', hold: 'sway', exit: 'dissolve', treat: 'inline', cam: 'orbitDrift' },
  }),
  L048: spec('swissGrid', 'tyLineWipe', 'beatHop', 'dissolve', 'tyHeadRules', 'push', ['ruledLines', 'cropMarks']),
  L049: spec('splitHalves', 'tornJoin', 'glitchtick', 'cut', 'cutShift', 'earthquake', ['smoke', 'glitchRects'], {
    1: { layout: 'condensed', enter: 'glitchIn', hold: 'glitchJump', exit: 'shatterLite', treat: 'glitchSplit', cam: 'shakeHard' },
  }),

  // ── Repeated Section 4: star-1..8 I (L050-L057) + gaze-them (L058) ──
  // Replaces 8x identical orbit with 8 distinct celestial/orbital/radial layouts.
  L050: spec('orbit', 'iris', 'orbitSmall', 'cut', 'outline', 'orbitDrift', ['orbitDots']),
  L051: spec('ring', 'zoomOut', 'rotateSlow', 'cut', 'doubleOutline', 'roll', ['rings', 'constellation']),
  L052: spec('arcTop', 'shutter', 'pulse', 'cut', 'inline', 'focusIn', ['atomOrbit', 'orbitDots']),
  L053: spec('circleWords', 'clockWipe', 'rotateSlow', 'cut', 'neonOutline', 'spiralIn', ['constellation', 'sonarArcs']),
  L054: spec('spiral', 'zoom', 'orbitSmall', 'cut', 'echoOutline', 'barrelRoll', ['spiralLine', 'starField']),
  L055: spec('contour', 'interlace', 'glitchJump', 'cut', 'glitchSplit', 'spiralIn', ['rings', 'reticle']),
  L056: spec('fisheye', 'zoomOut', 'echoTrail', 'cut', 'shadowStack', 'crashZoom', ['lineBurst', 'constellation']),
  L057: spec('tyCross', 'quarters', 'glitchJump', 'cut', 'gradientSweep', 'shakeHard', ['crosshair', 'speedCorner', 'sparks']),
  L058: spec('kanjiFocus', 'tyKeyFirst', 'focusRack', 'dissolve', 'emphasisDots', 'focusIn', ['reticle', 'orbitDots']),

  // ── First Chorus (L059-L066) ──
  L059: spec('diag', 'overexpose', 'flashBox', 'cut', 'glow', 'beatPunch', ['lightLeak', 'lineBurst'], {
    1: { layout: 'crossBands', enter: 'zoomOut', hold: 'echoTrail', exit: 'overexposeOut', treat: 'neonOutline', cam: 'whipIn' },
  }),
  L060: spec('ring', 'shutter', 'still', 'clockOut', 'doubleOutline', 'pullOut', ['rings', 'sonarArcs']),
  L061: spec('columnsBig', 'brushReveal', 'drift', 'cut', 'tyHeadBig', 'pullOut', ['watermarkKanji', 'ruledLines'], {
    1: { layout: 'tyKeySplit', enter: 'riseMask', hold: 'breathe', exit: 'dissolve', treat: 'outline', cam: 'dollyIn' },
  }),
  L062: spec('hanging', 'brushReveal', 'drift', 'cut', 'fadeChars', 'tiltUp', ['risingParticles'], {
    1: { layout: 'vcols', enter: 'windBlown', hold: 'sway', exit: 'sandOut', treat: 'outlineOffset', cam: 'floatNoise' },
  }),
  // Break duplicate L063/L064 pair:
  L063: spec('swissGrid', 'tyLineWipe', 'breathe', 'scanOut', 'tyHeadRules', 'pullOut', ['dataColumns', 'watermarkKanji', 'grid']),
  L064: spec('knReflow', 'assemble', 'tyReadCursor', 'vSliceDrop', 'outlineOffset', 'knReadPan', ['hexGrid', 'timecodeBar', 'dataColumns']),
  L065: spec('contour', 'iris', 'focusRack', 'cut', 'outline', 'focusIn', ['reticle', 'rings'], {
    1: { layout: 'tyLineFocus', enter: 'tyBracketOpen', hold: 'tyKeyPulse', exit: 'dissolve', treat: 'doubleOutline', cam: 'dollyIn' },
  }),
  L066: spec('arcTop', 'resolve', 'orbitSmall', 'cut', 'gradientSweep', 'orbitDrift', ['constellation'], {
    1: { layout: 'circleWords', enter: 'spiralIn', hold: 'rotateSlow', exit: 'dissolve', treat: 'emphasisDots', cam: 'focusIn' },
  }),

  // ── Second Verse (L067-L070) ──
  L067: spec('tyMargin', 'type', 'breathe', 'cut', 'fadeChars', 'pullOut', ['rainRipples'], {
    1: { layout: 'curtain', enter: 'dropMask', hold: 'float', exit: 'dissolve', treat: 'waterline', cam: 'tiltDown' },
  }),
  L068: spec('gridCells', 'assemble', 'glintSweep', 'cut', 'inline', 'focusIn', ['cropMarks', 'dimension'], {
    1: { layout: 'tyScaleSteps', enter: 'vSlice', hold: 'trackBreathe', exit: 'sandOut', treat: 'hatch', cam: 'dollyIn' },
  }),
  L069: spec('tyKeySplit', 'riseMask', 'breathe', 'dissolve', 'tyHeadBig', 'push', ['seal', 'ruledLines']),
  L070: spec('headlineDeck', 'stamp', 'still', 'cut', 'tyHeadRules', 'push', ['indexNum', 'timecodeBar'], {
    1: { layout: 'ruler', enter: 'cursorSweep', hold: 'typeRattle', exit: 'tearOut', treat: 'tyIndexSup', cam: 'snapPan' },
  }),

  // ── Repeated Section 5: turn-1..7 (L071-L077) + scream (L078) ──
  // Replaces 7x identical mirror with 7 distinct turning/flipping/splitting layouts.
  L071: spec('mirror', 'flipX', 'still', 'cut', 'outline', 'push', ['brackets']),
  L072: spec('splitScreen', 'flipY', 'jitter', 'cut', 'splitColor', 'snapPan', ['cropMarks', 'slash']),
  L073: spec('staircase', 'skewIn', 'sway', 'cut', 'italic', 'dutch', ['rulerEdge', 'dimension']),
  L074: spec('corners', 'vSlice', 'scanBand', 'cut', 'outlineOffset', 'knTiltKick', ['crosshair', 'brackets']),
  L075: spec('splitHalves', 'splitJoin', 'glitchtick', 'cut', 'cutShift', 'whipIn', ['slash', 'glitchRects']),
  L076: spec('knSeesaw', 'flipX', 'glitchJump', 'cut', 'glitchSplit', 'knShearKick', ['reticle', 'speedCorner']),
  L077: spec('tySplitType', 'glitchIn', 'glitchJump', 'cut', 'echoOutline', 'shakeHard', ['lineBurst', 'crosshair']),
  L078: spec('knCollide', 'tornJoin', 'glitchJump', 'explode', 'doubleOutline', 'earthquake', ['lineBurst', 'speedCorner', 'sparks']),

  // ── Sea Section (L079-L082) ──
  L079: spec('wave', 'riseMask', 'float', 'cut', 'reflection', 'pullOut', ['waveLine'], {
    1: { layout: 'curtain', enter: 'liquidFill', hold: 'hWave', exit: 'dissolve', treat: 'waterline', cam: 'floatNoise' },
  }),
  L080: spec('depthStack', 'assemble', 'float', 'dissolve', 'echoOutline', 'floatNoise', ['risingParticles', 'waveLine']),
  L081: spec('spiral', 'resolve', 'orbitSmall', 'cut', 'gradientSweep', 'spiralIn', ['waveLine', 'seigaiha'], {
    1: { layout: 'circleWords', enter: 'ripple', hold: 'rotateSlow', exit: 'dissolve', treat: 'inline', cam: 'orbitDrift' },
  }),
  L082: spec('contour', 'inkBleed', 'jitter', 'sandOut', 'glitchSplit', 'handheld', ['scribbleUnder', 'smoke']),

  // ── Repeated Section 6: star-1..8 II (L083-L090) + gaze-self (L091) ──
  // Completely different palette of 8 layouts from star I!
  L083: spec('arcTop', 'iris', 'orbitSmall', 'cut', 'neonOutline', 'orbitDrift', ['constellation', 'orbitDots']),
  L084: spec('knPathRide', 'zoom', 'rotateSlow', 'cut', 'outline', 'roll', ['atomOrbit', 'rings']),
  L085: spec('ring', 'shutter', 'pulse', 'cut', 'doubleOutline', 'spiralIn', ['radar', 'orbitDots']),
  L086: spec('depthStack', 'echoIn', 'echoTrail', 'cut', 'echoOutline', 'dollyIn', ['concentricSquares', 'reticle']),
  L087: spec('wave', 'diagWipe', 'glitchtick', 'cut', 'outlineOffset', 'vertigo', ['sonarArcs', 'starField']),
  L088: spec('zoomRepeat', 'zoomOut', 'glitchJump', 'cut', 'glitchSplit', 'barrelRoll', ['lineBurst', 'crosshair']),
  L089: spec('glitchGrid', 'interlace', 'flashBox', 'cut', 'cutShift', 'crashZoom', ['glitchRects', 'speedCorner']),
  L090: spec('stack', 'stamp', 'glitchJump', 'cut', 'shadowStack', 'earthquake', ['lineBurst', 'sparks', 'reticle']),
  L091: spec('tyKeySplit', 'resolve', 'glitchJump', 'dissolve', 'emphasisDots', 'focusIn', ['reticle', 'orbitDots', 'crosshair']),

  // ── Repeated Section 7: recursion (L092-L095, 21s!) ──
  // 4 distinct compact/centered layouts that fit cleanly in leftLyrics placement (zero left-edge clipping!).
  L092: spec('spiral', 'type', 'rotateSlow', 'dissolve', 'outline', 'push', ['ruledLines', 'dataColumns']),
  L093: spec('columnsBig', 'resolve', 'scanBand', 'scanOut', 'tyIndexSup', 'focusIn', ['hexGrid', 'timecodeBar', 'guides']),
  L094: spec('circleWords', 'tyKeyFirst', 'tyReadCursor', 'vSliceDrop', 'inline', 'dollyIn', ['circuit', 'dimension', 'indexNum']),
  L095: spec('tyCross', 'crtOn', 'glitchtick', 'matrixOut', 'neonOutline', 'driftDiag', ['radar', 'headingTape', 'glyphLock']),

  // ============================================================================
  // ENTIRE FINAL SECTION (L096-L126, 188.99s-231.69s)
  // Every single line & sub-cut has distinct, escalating kinetic typography!
  // ============================================================================
  L096: spec('depthStack', 'riseMask', 'float', 'cut', 'waterline', 'floatNoise', ['risingParticles', 'waveLine'], {
    1: { layout: 'wave', enter: 'liquidFill', hold: 'hWave', exit: 'floodOut', treat: 'reflection', cam: 'dollyIn' },
  }, { motion: 0.72, decor: 0.56 }),

  L097: spec('contour', 'inkBleed', 'jitter', 'melt', 'glitchSplit', 'handheld', ['smoke', 'scribbleUnder', 'glitchRects'], null,
    { motion: 0.74, glitch: 0.52, chroma: 0.52, decor: 0.56 }),

  L098: spec('arcTop', 'strokeDraw', 'orbitSmall', 'cut', 'gradientSweep', 'orbitDrift', ['sunRays', 'orbitDots'], {
    1: { layout: 'knPathRide', enter: 'whip', hold: 'knWordRide', exit: 'flutterOut', treat: 'outlineFill', cam: 'panR', decor: 'lightLeak' },
  }, { motion: 0.74, decor: 0.56 }),

  L099: spec('tyKeySplit', 'brushReveal', 'drift', 'cut', 'echoOutline', 'floatNoise', ['smoke', 'lightLeak'], {
    1: { layout: 'staircase', enter: 'slideL', hold: 'sway', exit: 'hazeOut', treat: 'gradientV', cam: 'driftDiag', decor: 'risingParticles' },
  }, { motion: 0.74, decor: 0.58 }),

  L100: spec('swissGrid', 'knTypeToSlam', 'tyTrackStep', 'cut', 'tyHeadRules', 'dollyIn', ['ruledLines', 'cropMarks', 'dimension'], {
    1: { layout: 'knReflow', enter: 'knPushIn', hold: 'knWordPulse', exit: 'tyFoldVert', treat: 'doubleOutline', cam: 'knTiltKick', decor: 'grid' },
  }, { motion: 0.78, chroma: 0.48, decor: 0.60 }),

  L101: spec('tyErode', 'inkDrop', 'glowFlicker', 'scorchOut', 'extrude', 'focusIn', ['scribbleCircle', 'brushStroke', 'sparks'], null,
    { motion: 0.78, glitch: 0.50, chroma: 0.52, decor: 0.60 }),

  // L102: Fix slow fadeStagger (which showed only 1 blurry char) -> crisp immediate reveal!
  L102: spec('ring', 'iris', 'focusRack', 'cut', 'neonOutline', 'focusIn', ['reticle', 'rings'], {
    1: { layout: 'kanjiFocus', enter: 'tyKeyFirst', hold: 'tyKeyPulse', exit: 'irisClose', treat: 'doubleOutline', cam: 'dollyIn', decor: 'crosshair' },
  }, { motion: 0.80, chroma: 0.56, decor: 0.62 }),

  L103: spec('circleWords', 'spiralIn', 'rotateSlow', 'zoomThrough', 'gradientSweep', 'spiralIn', ['constellation', 'starField', 'orbitDots'], null,
    { motion: 0.82, chroma: 0.58, decor: 0.64 }),

  L104: spec('knFlowSnap', 'splitJoin', 'knBeatLean', 'cut', 'outlineOffset', 'whipIn', ['bracketsJP', 'speedCorner'], {
    1: { layout: 'splitHalves', enter: 'vSlice', hold: 'jitter', exit: 'splitApart', treat: 'splitColor', cam: 'knShearKick', decor: 'slash' },
  }, { motion: 0.86, glitch: 0.62, chroma: 0.66, decor: 0.66 }),

  L105: spec('tySplitType', 'glitchIn', 'glitchtick', 'cut', 'doubleOutline', 'knTiltKick', ['slash', 'glitchRects'], {
    1: { layout: 'crossBands', enter: 'shutter', hold: 'glitchJump', exit: 'glassBreak', treat: 'glitchSplit', cam: 'earthquake', decor: 'lineBurst' },
  }, { motion: 0.88, glitch: 0.74, chroma: 0.76, decor: 0.68 }),

  // ── CLIMAX CORE: L106 (Pre-drop lock-on) & L107 (Signature Title Drop) ──
  L106: spec('tyKeySplit', 'zoomOut', 'tyKeyPulse', 'slashOut', 'doubleOutline', 'crashZoom', ['reticle', 'crosshair', 'lineBurst'], null,
    { motion: 0.92, glitch: 0.68, chroma: 0.78, decor: 0.75 }),

  L107: spec('stack', 'zoomOut', 'glitchJump', 'explode', 'doubleOutline', 'crashZoom', ['lineBurst', 'speedCorner', 'sparks', 'risingParticles'], {
    0: { layout: 'diag', enter: 'vSlice', hold: 'knBeatLean', exit: 'cut', treat: 'outlineOffset', cam: 'whipIn' },
    1: { layout: 'stack', enter: 'zoomOut', hold: 'glitchJump', exit: 'shockOut', treat: 'neonOutline', cam: 'crashZoom' },
    2: { layout: 'zoomRepeat', enter: 'glitchIn', hold: 'echoTrail', exit: 'explode', treat: 'glitchSplit', cam: 'earthquake' },
  }, { motion: 1.0, glitch: 0.92, chroma: 0.96, decor: 0.85 }),

  // ── Repeated Section 8: refuse-1..4 + endure (L108-L112) ──
  // Replaces 5x identical condensed/glitchSplit with 9 distinct high-impact kinetic cuts!
  L108: spec('knCollide', 'slice', 'glitchJump', 'shockOut', 'echoOutline', 'knShearKick', ['crosshair', 'speedCorner'], null,
    { motion: 0.92, glitch: 0.76, chroma: 0.78, decor: 0.70 }),

  L109: spec('splitHalves', 'vSlice', 'jitter', 'cut', 'splitColor', 'beatPunch', ['crosshair', 'slash'], {
    1: { layout: 'tyCropGiant', enter: 'zoomOut', hold: 'glitchJump', exit: 'slashOut', treat: 'glitchSplit', cam: 'shakeHard', decor: 'glitchRects' },
  }, { motion: 0.94, glitch: 0.82, chroma: 0.84, decor: 0.72 }),

  L110: spec('crossBands', 'diagWipe', 'scanBand', 'cut', 'neonOutline', 'knTiltKick', ['lineBurst', 'reticle'], {
    1: { layout: 'depthStack', enter: 'glitchIn', hold: 'knBeatLean', exit: 'shatterLite', treat: 'extrude', cam: 'earthquake', decor: 'speedCorner' },
  }, { motion: 0.96, glitch: 0.88, chroma: 0.88, decor: 0.74 }),

  L111: spec('glitchGrid', 'interlace', 'glitchtick', 'cut', 'cutShift', 'knJumpCut', ['speedCorner', 'crosshair', 'sparks'], {
    1: { layout: 'zoomRepeat', enter: 'zoomOut', hold: 'echoTrail', exit: 'rgbSplitOut', treat: 'shadowStack', cam: 'crashZoom', decor: 'lineBurst' },
  }, { motion: 0.98, glitch: 0.94, chroma: 0.94, decor: 0.76 }),

  L112: spec('tyCross', 'splitJoin', 'tyOutlineBlink', 'cut', 'tyHollowKey', 'barrelRoll', ['lineBurst', 'glitchRects', 'brackets'], {
    1: { layout: 'stack', enter: 'stamp', hold: 'glitchJump', exit: 'explode', treat: 'doubleOutline', cam: 'earthquake', decor: 'sparks' },
  }, { motion: 1.0, glitch: 0.98, chroma: 1.0, decor: 0.78 }),

  // ── Finale Reprise (L113-L117): distinct from Verse 1 (L018-L022) ──
  L113: spec('knRhythmCuts', 'vSlice', 'jitter', 'scanOut', 'outlineOffset', 'knReadPan', ['waveform', 'spectrumRing'], null,
    { motion: 0.88, glitch: 0.74, chroma: 0.76, decor: 0.68 }),
  L114: spec('knReflow', 'glitchIn', 'glitchtick', 'glassBreak', 'glitchSplit', 'vertigo', ['glitchRects', 'slash', 'crosshair'], null,
    { motion: 0.92, glitch: 0.84, chroma: 0.84, decor: 0.70 }),
  L115: spec('edgeFrame', 'shutter', 'dangle', 'vSliceDrop', 'tyHeadRules', 'pendulumSway', ['cropMarks', 'dimension'], null,
    { motion: 0.84, glitch: 0.56, chroma: 0.62, decor: 0.64 }),
  L116: spec('circleWords', 'iris', 'rotateSlow', 'collapse', 'gradientSweep', 'spiralIn', ['orbitDots', 'constellation', 'rings'], null,
    { motion: 0.88, glitch: 0.60, chroma: 0.68, decor: 0.68 }),
  L117: spec('kanjiFocus', 'cut', 'still', 'cut', 'fauxBold', 'crashZoom', ['speedCorner', 'bracketsJP'], null,
    { motion: 0.95, glitch: 0.75, chroma: 0.82, decor: 0.72 }),

  // ── Repeated Section 9: near II (L118-L125) + Grand Finale arrival (L126) ──
  // Replaces 8x identical perspective with 8 escalating approaching/kinetic layouts,
  // saving the signature perspective dive strictly for L126!
  L118: spec('tunnel', 'zoomOut', 'jitter', 'cut', 'outline', 'dollyIn', ['reticle', 'grid'], null,
    { motion: 0.90, glitch: 0.68, chroma: 0.74, decor: 0.68 }),
  L119: spec('zoomRepeat', 'slice', 'scanBand', 'cut', 'doubleOutline', 'stepZoom', ['speedCorner', 'crosshair'], null,
    { motion: 0.92, glitch: 0.74, chroma: 0.78, decor: 0.70 }),
  L120: spec('crossBands', 'vSlice', 'glitchtick', 'cut', 'outlineOffset', 'knShearKick', ['slash', 'glitchRects'], null,
    { motion: 0.94, glitch: 0.80, chroma: 0.84, decor: 0.72 }),
  L121: spec('splitHalves', 'glitchIn', 'glitchJump', 'cut', 'cutShift', 'knTiltKick', ['lineBurst', 'crosshair'], null,
    { motion: 0.96, glitch: 0.84, chroma: 0.88, decor: 0.74 }),
  L122: spec('tySplitType', 'splitJoin', 'echoTrail', 'cut', 'echoOutline', 'whipIn', ['speedCorner', 'brackets'], null,
    { motion: 0.96, glitch: 0.88, chroma: 0.90, decor: 0.76 }),
  L123: spec('knCollide', 'shutter', 'glitchJump', 'cut', 'glitchSplit', 'crashZoom', ['reticle', 'lineBurst'], null,
    { motion: 0.98, glitch: 0.92, chroma: 0.94, decor: 0.78 }),
  L124: spec('depthStack', 'crtOn', 'flashBox', 'cut', 'shadowStack', 'shakeHard', ['glitchRects', 'sparks'], null,
    { motion: 0.98, glitch: 0.95, chroma: 0.96, decor: 0.80 }),
  L125: spec('tyCropGiant', 'zoomOut', 'glitchJump', 'cut', 'neonOutline', 'earthquake', ['lineBurst', 'speedCorner', 'radar'], null,
    { motion: 1.0, glitch: 0.98, chroma: 1.0, decor: 0.82 }),

  // Grand Finale Arrival (L126): signature perspective dive into the Black Star
  L126: spec('perspective', 'zoomOut', 'echoTrail', 'explode', 'neonOutline', 'crashZoom', ['radar', 'speedCorner', 'lineBurst', 'sparks'], null,
    { motion: 1.0, glitch: 0.92, chroma: 1.0, decor: 0.88 }),
};

/**
 * Return a new direction table enriched with V44's expanded JIZURA choreography.
 * Never mutates the original direction object (keeps V38/V43 backward compatibility).
 */
export function applyV44JizuraDirection(direction) {
  if (!direction?.lines?.length) return direction;
  return {
    ...direction,
    lines: direction.lines.map(d => {
      const ov = V44_DIRECTION[d.id];
      if (!ov) return d;
      const next = {
        ...d,
        layout: ov.layout,
        enter: ov.enter,
        hold: ov.hold,
        exit: ov.exit,
        treat: ov.treat,
        cam: ov.cam,
        decor: ov.decor ? [...ov.decor] : d.decor,
        // Replace old cutTech cleanly when we redefine layout/multi-cut choreography
        cutTech: ov.cutTech ? JSON.parse(JSON.stringify(ov.cutTech)) : {},
      };
      if (ov.fx) next.fx = { ...(d.fx || {}), ...ov.fx };
      return next;
    }),
  };
}

// Offscreen tint buffer cache for deterministic chromatic kinetic lyric echoes
const echoBuffers = new WeakMap();
function getEchoBuffer(ctx, W, H) {
  let buf = echoBuffers.get(ctx);
  if (buf && buf.W === W && buf.H === H) return buf;
  const c1 = document.createElement('canvas');
  c1.width = W; c1.height = H;
  buf = { W, H, canvas: c1, ctx: c1.getContext('2d') };
  echoBuffers.set(ctx, buf);
  return buf;
}

function drawTintedLyricCopy(dst, srcCanvas, W, H, color, dx, dy, scale, alpha, op = 'screen') {
  if (alpha < 0.015) return;
  const buf = getEchoBuffer(dst, W, H);
  const bx = buf.ctx;
  bx.setTransform(1, 0, 0, 1, 0, 0);
  bx.globalCompositeOperation = 'copy';
  bx.globalAlpha = 1;
  bx.drawImage(srcCanvas, 0, 0, W, H);
  bx.globalCompositeOperation = 'source-in';
  bx.fillStyle = color;
  bx.fillRect(0, 0, W, H);
  bx.globalCompositeOperation = 'source-over';

  dst.save();
  dst.globalCompositeOperation = op;
  dst.globalAlpha = clamp(alpha, 0, 1);
  dst.translate(W * 0.5 + dx, H * 0.5 + dy);
  dst.scale(scale, scale);
  dst.drawImage(buf.canvas, -W * 0.5, -H * 0.5, W, H);
  dst.restore();
}

/**
 * Bespoke V44 Thermal Overload Centerpiece around L106 (pre-drop lock-on) and
 * L107 (3-cut signature title drop). Pure function of t and current JIZURA cut.
 */
export function drawV44HeatCenterpiece(c, lyricCanvas, t, state, cut, W, H) {
  const line = state.line;
  const id = line?.id;
  const age = Math.max(0, t - (cut?.start ?? line.time));
  const dur = Math.max(0.15, (cut?.end ?? line.end) - (cut?.start ?? line.time));
  const p = clamp(age / dur);
  const impact = Math.exp(-age * 11.5);
  const isTitleCut = id === 'L107' && (
    (cut && cut.start > line.time + 0.12 && cut.end < line.end - 0.12) ||
    (!cut && t >= line.time + 0.65 && t < line.time + 1.24)
  );
  const isL107Start = id === 'L107' && !isTitleCut && t < line.time + 0.65;
  const isL107End = id === 'L107' && !isTitleCut && t >= line.time + 1.24;

  // 1. Pre-drop lock-on charge (L106, 212.57-213.36s)
  if (id === 'L106') {
    const charge = clamp((t - line.time) / Math.max(0.2, line.end - line.time));
    c.save();
    // Subtle dark contrast halo behind typography
    const halo = c.createRadialGradient(W * 0.5, H * 0.48, 40, W * 0.5, H * 0.48, 760);
    halo.addColorStop(0, 'rgba(14, 4, 10, 0.46)');
    halo.addColorStop(1, 'rgba(14, 4, 10, 0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, W, H);

    // Contracting crimson/amber lock-on ring + precision brackets
    c.globalCompositeOperation = 'lighter';
    const r = 470 - 150 * charge;
    c.strokeStyle = 'rgba(255, 118, 76, 0.58)';
    c.lineWidth = 3;
    c.beginPath(); c.arc(W * 0.5, H * 0.48, r, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(235, 58, 78, 0.42)';
    c.lineWidth = 1.6;
    c.setLineDash([18, 12]);
    c.beginPath(); c.arc(W * 0.5, H * 0.48, r * 1.16, charge * 0.9, charge * 0.9 + Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.restore();

    // Kinetic entry echo
    drawTintedLyricCopy(c, lyricCanvas, W, H, '#FF4757', -16 * impact, -3 * impact, 1 + 0.08 * impact, 0.48 * impact);
    drawTintedLyricCopy(c, lyricCanvas, W, H, '#9DE4C2', 14 * impact, 3 * impact, 1 + 0.04 * impact, 0.32 * impact);
    c.save();
    c.shadowColor = 'rgba(10, 2, 8, 0.94)';
    c.shadowBlur = 18;
    c.drawImage(lyricCanvas, 0, 0, W, H);
    c.restore();
    return;
  }

  // 2. THE SIGNATURE TITLE DROP (L107 Cut 1, ~214.05-214.56s)
  if (isTitleCut) {
    const easeOut = 1 - (1 - p) ** 3;
    const pulse = 0.5 + 0.5 * Math.sin(age * 48);

    c.save();
    // 2a. Deep thermal contrast core behind title so glowing strokes read 10:1 over bright reactor
    const core = c.createRadialGradient(W * 0.5, H * 0.49, 40, W * 0.5, H * 0.49, 860);
    core.addColorStop(0, 'rgba(14, 3, 9, 0.68)');
    core.addColorStop(0.55, 'rgba(22, 4, 12, 0.42)');
    core.addColorStop(1, 'rgba(14, 3, 9, 0)');
    c.fillStyle = core;
    c.fillRect(0, 0, W, H);

    // 2b. Molten core backlight bloom (additive)
    c.globalCompositeOperation = 'lighter';
    const bloom = c.createRadialGradient(W * 0.5, H * 0.49, 10, W * 0.5, H * 0.49, 640);
    bloom.addColorStop(0, `rgba(255, 224, 178, ${0.26 + 0.24 * impact})`);
    bloom.addColorStop(0.32, `rgba(255, 96, 56, ${0.22 + 0.20 * impact})`);
    bloom.addColorStop(0.70, `rgba(217, 36, 62, ${0.12 + 0.10 * pulse})`);
    bloom.addColorStop(1, 'rgba(217, 36, 62, 0)');
    c.fillStyle = bloom;
    c.fillRect(0, 0, W, H);

    // 2c. Triple expanding molten shockwave rings
    for (let i = 0; i < 3; i++) {
      const rp = clamp((age * 2.4 - i * 0.14) / 0.85);
      if (rp <= 0 || rp >= 1) continue;
      const re = 1 - (1 - rp) ** 3;
      const rad = 110 + re * (760 + i * 130);
      c.globalAlpha = (1 - rp) * (i === 0 ? 0.82 : 0.52);
      c.strokeStyle = i === 0 ? '#FFE7C2' : i === 1 ? '#FF7847' : '#FF2442';
      c.lineWidth = (i === 0 ? 7 : 3.5) * (1 - rp) + 1.2;
      c.beginPath();
      c.ellipse(W * 0.5, H * 0.49, rad * 1.18, rad * 0.78, 0, 0, Math.PI * 2);
      c.stroke();
    }

    // 2d. High-velocity radial thermal rays around the title
    const rayCount = 28;
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2 + 0.08 * Math.sin(i * 4.3);
      const r0 = 260 + (i % 3) * 55 - 80 * impact;
      const r1 = r0 + 420 + (i % 5) * 90;
      c.globalAlpha = (0.24 + 0.38 * impact) * (i % 2 ? 0.75 : 1);
      c.strokeStyle = i % 4 === 0 ? '#FFF0D8' : i % 3 === 0 ? '#FF8B4A' : '#FF2B4A';
      c.lineWidth = i % 4 === 0 ? 3.2 : 1.5;
      c.beginPath();
      c.moveTo(W * 0.5 + Math.cos(a) * r0 * 1.25, H * 0.49 + Math.sin(a) * r0 * 0.78);
      c.lineTo(W * 0.5 + Math.cos(a) * r1 * 1.25, H * 0.49 + Math.sin(a) * r1 * 0.78);
      c.stroke();
    }

    // 2e. Architectural hazard frame brackets + telemetry header (zero copyrighted text)
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 0.88;
    const fx0 = 132, fx1 = W - 132, fy0 = 152, fy1 = H - 208;
    c.strokeStyle = '#FF7E4F';
    c.lineWidth = 3;
    const bLen = 58;
    for (const [bx, by, sx, sy] of [[fx0, fy0, 1, 1], [fx1, fy0, -1, 1], [fx0, fy1, 1, -1], [fx1, fy1, -1, -1]]) {
      c.beginPath();
      c.moveTo(bx, by + sy * bLen); c.lineTo(bx, by); c.lineTo(bx + sx * bLen, by);
      c.stroke();
    }
    // Thin horizontal laser rules
    c.strokeStyle = 'rgba(255, 224, 184, 0.45)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(fx0 + 76, fy0); c.lineTo(fx1 - 76, fy0);
    c.moveTo(fx0 + 76, fy1); c.lineTo(fx1 - 76, fy1);
    c.stroke();
    // Telemetry callouts
    c.font = '700 16px Consolas, monospace';
    c.fillStyle = '#FFE4C0';
    c.textAlign = 'left';
    c.fillText('CORE 08  //  THERMAL ANOMALY DETECTED', fx0 + 18, fy0 - 14);
    c.textAlign = 'right';
    c.fillStyle = '#FF5B6B';
    c.fillText(`CRITICAL OVERLOAD  +${(380 + easeOut * 619).toFixed(0)} K`, fx1 - 18, fy0 - 14);
    c.restore();

    // 2f. Explosive expanding kinetic scale-echo of the live JIZURA title itself!
    const echoScale = 1 + 0.06 + 0.24 * easeOut;
    drawTintedLyricCopy(c, lyricCanvas, W, H, '#FF8A4C', 0, 0, echoScale, (1 - p) * 0.56, 'lighter');
    // Split red / cyan chromatic ghost blasts on entry & beat vibration
    const splitX = 28 * impact + 8 * Math.sin(age * 62);
    drawTintedLyricCopy(c, lyricCanvas, W, H, '#FF1E42', -splitX, -5 * impact, 1.02 + 0.04 * impact, 0.72 * (0.38 + 0.62 * impact), 'screen');
    drawTintedLyricCopy(c, lyricCanvas, W, H, '#5CEEFF', splitX, 5 * impact, 1.01 + 0.03 * impact, 0.56 * (0.35 + 0.65 * impact), 'screen');

    // 2g. Primary razor-sharp live JIZURA title with deep shadow + warm molten glow
    c.save();
    c.shadowColor = 'rgba(10, 2, 7, 0.96)';
    c.shadowBlur = 24;
    c.drawImage(lyricCanvas, 0, 0, W, H);
    c.restore();
    // Secondary hot core bloom pass on the letters
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.26 + 0.22 * impact;
    c.shadowColor = '#FF6E3A';
    c.shadowBlur = 28;
    c.drawImage(lyricCanvas, 0, 0, W, H);
    c.restore();
    return;
  }

  // 3. L107 Cut 0 (setup) & Cut 2 (explosive aftermath)
  c.save();
  const backdrop = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, 820);
  backdrop.addColorStop(0, isL107End ? 'rgba(18, 4, 10, 0.54)' : 'rgba(14, 4, 10, 0.42)');
  backdrop.addColorStop(1, 'rgba(14, 4, 10, 0)');
  c.fillStyle = backdrop;
  c.fillRect(0, 0, W, H);

  if (isL107Start || isL107End) {
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = isL107End ? 'rgba(255, 72, 92, 0.65)' : 'rgba(255, 160, 96, 0.55)';
    c.lineWidth = 2.5 + 4 * impact;
    c.beginPath();
    c.moveTo(0, isL107Start ? H * 0.78 : H * 0.22);
    c.lineTo(W, isL107Start ? H * 0.22 : H * 0.78);
    c.stroke();
  }
  c.restore();

  const shift = (isL107End ? 24 : 16) * impact + (isL107End ? 5 : 0);
  drawTintedLyricCopy(c, lyricCanvas, W, H, '#FF2A4B', -shift, -3 * impact, 1 + 0.08 * impact, 0.58 * (0.28 + 0.72 * impact), 'screen');
  drawTintedLyricCopy(c, lyricCanvas, W, H, '#76F0FF', shift, 3 * impact, 1 + 0.04 * impact, 0.44 * (0.25 + 0.75 * impact), 'screen');
  if (isL107End) {
    drawTintedLyricCopy(c, lyricCanvas, W, H, '#FF9650', 0, 0, 1 + 0.16 * p, (1 - p) * 0.40, 'lighter');
  }

  c.save();
  c.shadowColor = 'rgba(10, 2, 8, 0.94)';
  c.shadowBlur = 18;
  c.drawImage(lyricCanvas, 0, 0, W, H);
  c.restore();
}

/**
 * Finale kinetic lyric polish (L096-L126 excluding L106-L107 handled above):
 * adds a crisp decaying impact echo + subtle chromatic kick on every lyric cut entry
 * and clean dark contrast halo so intricate JIZURA typography pops over 3D scenes.
 */
export function drawV44FinaleLyricFX(c, lyricCanvas, t, state, cut, x, y, W, H) {
  const age = Math.max(0, t - (cut?.start ?? state.line?.time ?? t));
  const intensity = clamp((t - 188.99) / (225.0 - 188.99), 0.28, 1.0);
  const paper = state.plan === 'light' || state.plan?.endsWith('Alt');

  // Crisp decaying kinetic pop + chromatic edge kick on cut entry
  if (age < 0.24 && !paper) {
    const k = Math.exp(-age * 14) * intensity;
    const grow = 1 + 0.11 * (1 - Math.exp(-age * 16)) * intensity;
    const warm = t >= 207.0;
    const cA = warm ? '#FF3556' : '#FF8652';
    const cB = warm ? '#7DF2FF' : '#9DE4C2';
    drawTintedLyricCopy(c, lyricCanvas, W, H, cA, x - 15 * k, y - 2 * k, grow, 0.42 * k, 'screen');
    drawTintedLyricCopy(c, lyricCanvas, W, H, cB, x + 13 * k, y + 2 * k, 1 + 0.03 * k, 0.30 * k, 'screen');
  }

  c.save();
  c.shadowColor = paper ? 'rgba(240, 236, 226, 0.85)' : 'rgba(10, 4, 12, 0.94)';
  c.shadowBlur = (paper ? 8 : 14) * Math.hypot(c.getTransform().a, c.getTransform().b);
  c.drawImage(lyricCanvas, x, y, W, H);
  c.restore();
}
