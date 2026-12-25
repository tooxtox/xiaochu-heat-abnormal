// V46 Avant-Garde Vocaloid Pop-Anime Cel & Halftone Material System.
// Strips away gritty Western PBR bump/soot/desaturation and transforms all 35 3D venues
// into crisp 3-band flat cel-shaded graphic color blocks with angled manga screentone dots,
// bold deep-indigo/crimson shadow tints, and sticker-like hard Fresnel ink contours.
import * as T from 'three';

export const texturePaths = ['concrete/stone'];

export function v46Finish(m, tiles) {
  const key = m.name;
  if (m.emissiveIntensity && m.emissive.getHex() !== 0) {
    m.emissiveIntensity *= key === 'lcd' ? 1.55 : 0.72;
    return;
  }
  // Remove realistic micro-bump & specular shine so geometry reads as clean 2D anime planes
  m.map = null;
  m.roughnessMap = null;
  m.bumpMap = null;
  m.bumpScale = 0;
  m.roughness = key === 'glass' ? 0.18 : 0.94;
  m.metalness = key === 'glass' ? 0.08 : 0.04;
  m.depositMap = tiles.get('concrete/stone');
  if (key === 'glass') {
    m.depthWrite = false;
    m.envMapIntensity = 1.1;
  }
  if (m.aoMap) m.aoMapIntensity = 0.42;
}

// Per-venue graphic 4-color avant-garde Vocaloid pop-anime palettes (calibrated in linear RGB!).
function popPaletteFor(id, hot, palette) {
  if (id === 15) {
    // Memory sunlit atrium: warm Japanese paper cream, peach-rose cel shadow, mint foliage
    return {
      mode: 'memory',
      shadow: [0.46, 0.22, 0.25],
      mid: [0.95, 0.72, 0.56],
      hi: [1.0, 0.96, 0.88],
      ink: [0.09, 0.11, 0.22],
      dot: [0.36, 0.16, 0.22],
      rim: [1.0, 0.92, 0.72],
      tMid: [0.052, 0.088],
      tHi: [0.245, 0.295],
      midMix: 0.52,
      hiMix: 0.34,
      midGain: 1.18,
      hiGain: 1.38,
      hiAdd: 0.08,
    };
  }
  if (hot) {
    // Thermal anomaly / burning city / reactor / collapse: deep plum-indigo shadows,
    // bold vermilion-crimson mids, warm paper-peach highlights!
    return {
      mode: 'hot',
      shadow: [0.085, 0.032, 0.105],
      mid: [0.78, 0.145, 0.235],
      hi: [1.0, 0.87, 0.72],
      ink: [0.065, 0.022, 0.075],
      dot: [0.045, 0.015, 0.065],
      rim: [1.0, 0.28, 0.36],
      tMid: [0.052, 0.088],
      tHi: [0.245, 0.295],
      midMix: 0.52,
      hiMix: 0.34,
      midGain: 1.18,
      hiGain: 1.38,
      hiAdd: 0.08,
    };
  }
  if (palette === 'night') {
    // Deep graphic anime midnight (Black Star observatory, pier, eclipse skyline):
    // rich midnight indigo shadows, ultramarine mids, crisp moonlit cyan rim highlights!
    return {
      mode: 'night',
      shadow: [0.014, 0.022, 0.068],
      mid: [0.058, 0.118, 0.265],
      hi: [0.20, 0.34, 0.54],
      ink: [0.010, 0.014, 0.040],
      dot: [0.008, 0.012, 0.035],
      rim: [0.36, 0.92, 0.78],
      tMid: [0.085, 0.135],
      tHi: [0.36, 0.45],
      midMix: 0.35,
      hiMix: 0.26,
      midGain: 0.88,
      hiGain: 0.95,
      hiAdd: 0.02,
    };
  }
  if (palette === 'server') {
    // Cyber-anime layered server vault: deep navy-indigo shadows, vibrant teal-cobalt mids,
    // luminous mint-cyan panel highlights so white Xiaochu & HUD pop crisply!
    return {
      mode: 'server',
      shadow: [0.012, 0.026, 0.064],
      mid: [0.048, 0.145, 0.245],
      hi: [0.16, 0.38, 0.48],
      ink: [0.008, 0.016, 0.040],
      dot: [0.006, 0.014, 0.036],
      rim: [0.36, 0.96, 0.78],
      tMid: [0.09, 0.14],
      tHi: [0.38, 0.48],
      midMix: 0.34,
      hiMix: 0.24,
      midGain: 0.85,
      hiGain: 0.92,
      hiAdd: 0.02,
    };
  }
  // Cold observatory / corridor / salt dam: rich cobalt-indigo shadows,
  // crisp anime cerulean mids, controlled ice-cyan highlights (never clipping to pure white!)
  return {
    mode: 'cold',
    shadow: [0.026, 0.048, 0.125],
    mid: [0.095, 0.21, 0.40],
    hi: [0.32, 0.52, 0.68],
    ink: [0.018, 0.028, 0.072],
    dot: [0.014, 0.024, 0.065],
    rim: [0.42, 0.94, 0.78],
    tMid: [0.095, 0.15],
    tHi: [0.40, 0.50],
    midMix: 0.38,
    hiMix: 0.26,
    midGain: 0.92,
    hiGain: 0.98,
    hiAdd: 0.02,
  };
}

export function v46PopMaterials(root, { hot, id, palette }) {
  const pal = popPaletteFor(id, hot, palette);
  const darkCold = pal.mode === 'night' || pal.mode === 'server';
  const cache = new Map();
  const vec = (arr) => `vec3(${arr[0].toFixed(3)},${arr[1].toFixed(3)},${arr[2].toFixed(3)})`;

  root.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const src = o.material;
    if (cache.has(src)) {
      o.material = cache.get(src);
      return;
    }
    const m = src.clone();
    cache.set(src, m);
    o.material = m;
    const key = m.name || '';

    // Graphic glowing emissives (terminals, beacons, warning lights)
    if (m.emissive && m.emissive.getHex()) {
      const screen = key === 'lcd';
      const hue =
        id === 15
          ? '#ffcf76'
          : hot
            ? key === 'mint'
              ? '#ffaa44'
              : '#ff2b4c'
            : key === 'amber'
              ? '#ff4564'
              : screen
                ? '#7cf7cc'
                : '#72ecc4';
      m.emissive.set(hue);
      m.emissiveIntensity = screen ? 0.72 : hot ? 1.35 : id === 2 ? 0.58 : darkCold ? 0.85 : 0.82;
      m.color.set(hue).multiplyScalar(0.32);
      return;
    }
    if (!m.isMeshStandardMaterial) return;

    // Stylize albedo by material class for clear 2D anime color separation without highlight clipping
    if (key === 'glass') {
      m.color.set(id === 15 ? '#fff3d6' : hot ? '#ff7c76' : darkCold ? '#487aa8' : '#7ec2e0');
      m.opacity = id === 15 ? 0.24 : hot ? 0.26 : darkCold ? 0.28 : 0.30;
      m.envMapIntensity = darkCold ? 0.55 : 0.75;
    } else if (key === 'leaf' || key === 'lime') {
      m.color.set(id === 15 ? '#66dca8' : '#4ab890');
    } else if (key === 'wood') {
      m.color.set(id === 15 ? '#e6a374' : hot ? '#a8474c' : darkCold ? '#2d456b' : '#4a648a');
    } else if (key === 'road' || key === 'concrete' || key === 'stone') {
      m.color.set(id === 15 ? '#f5ead8' : hot ? '#b8505a' : darkCold ? '#426088' : '#6588b0');
    } else if (key === 'steel' || key === 'bronze') {
      m.color.set(id === 15 ? '#e8d4bc' : hot ? '#d4585c' : darkCold ? '#4b6e98' : '#7096be');
    } else if (key === 'ink' || key === 'rubber') {
      m.color.set(hot ? '#3c1e34' : darkCold ? '#142038' : '#1f3254');
    } else {
      m.color.set(id === 15 ? '#f8f0e2' : hot ? '#e6726a' : darkCold ? '#567ca8' : '#8cb2d4');
    }

    m.roughness = key === 'glass' ? 0.22 : 0.95;
    m.metalness = 0.02;
    const inkEdge = key === 'glass' ? 0.15 : 0.68;

    m.customProgramCacheKey = () => ['v46pop', pal.mode, id === 2 ? 'loop' : 'std', inkEdge].join('/');
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 v46WorldPos;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
        v46WorldPos = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        #include <project_vertex>`,
        );
      s.fragmentShader =
        'varying vec3 v46WorldPos;\n' +
        s.fragmentShader
          .replace(
            '#include <fog_fragment>',
            `
        #ifdef USE_FOG
          // Crisp graphic atmospheric flat-band fog (much cleaner than muddy 3D smog)
          float f = 1.0 - exp(-pow(fogDensity * 0.72 * max(vFogDepth, 0.0), 1.75));
          f = clamp(f, 0.0, 0.86);
          float alt = smoothstep(0.0, 26.0, v46WorldPos.y);
          vec3 mist = mix(fogColor * ${darkCold ? '0.96' : '1.04'}, fogColor * ${hot ? '0.68' : darkCold ? '0.72' : '0.80'}, alt);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mist, f);
        #endif`,
          )
          .replace(
            '#include <opaque_fragment>',
            `
        // ── V46 Avant-Garde Vocaloid Pop-Anime 3-Step Cel + Halftone Shading ──
        float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
        vec3 baseTint = diffuseColor.rgb;
        // 3 sharp cel bands (hard anime shadow terminator!)
        float bandMid = smoothstep(${pal.tMid[0].toFixed(3)}, ${pal.tMid[1].toFixed(3)}, lum);
        float bandHi  = smoothstep(${pal.tHi[0].toFixed(3)}, ${pal.tHi[1].toFixed(3)}, lum);
        vec3 shCol  = ${vec(pal.shadow)} * (0.65 + 0.55 * baseTint);
        vec3 midCol = mix(${vec(pal.mid)}, baseTint * ${pal.midGain.toFixed(2)}, ${pal.midMix.toFixed(2)});
        vec3 hiCol  = mix(${vec(pal.hi)}, baseTint * ${pal.hiGain.toFixed(2)} + vec3(${pal.hiAdd.toFixed(3)}), ${pal.hiMix.toFixed(2)});

        vec3 cel = mix(shCol, midCol, bandMid);
        cel = mix(cel, hiCol, bandHi);

        // Screen-space 45-degree comic halftone dots in shadow & midtone border!
        vec2 sc = gl_FragCoord.xy;
        vec2 rot = vec2(sc.x * 0.7071 + sc.y * 0.7071, -sc.x * 0.7071 + sc.y * 0.7071) / 6.2;
        vec2 cell = fract(rot) - 0.5;
        float dotDist = length(cell) * 1.4142;
        float shadowAmt = 1.0 - smoothstep(0.02, ${(pal.tHi[0] * 0.92).toFixed(3)}, lum);
        float dotMask = step(dotDist, shadowAmt * 0.62) * (1.0 - bandHi) * 0.42;
        cel = mix(cel, ${vec(pal.dot)}, dotMask);

        // Corridor 02 graphic repeating light stripes
        ${
          id === 2
            ? `
          float up = max(0.0, inverseTransformDirection(normalize(vNormal), viewMatrix).y);
          float strip = step(0.42, 0.5 + 0.5 * cos((v46WorldPos.z + 2.4) * 0.523598776));
          cel = mix(cel * 0.70, cel * 1.08 + vec3(0.02, 0.08, 0.11) * up, strip);
        `
            : ''
        }

        // Bold crisp Fresnel ink rim + subtle pop highlight rim
        float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
        float outline = 1.0 - smoothstep(0.14, 0.26, ndv);
        float popRim = (1.0 - smoothstep(0.16, 0.34, ndv)) * bandHi;
        cel = mix(cel, ${vec(pal.rim)} * ${darkCold ? '0.88' : '1.02'}, popRim * 0.34);
        cel = mix(cel, ${vec(pal.ink)}, outline * ${inkEdge.toFixed(2)});

        outgoingLight = cel;
        #include <opaque_fragment>`,
          );
    };
  });
}
