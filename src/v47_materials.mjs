// V47 Painterly Architectural Film-Anime Material System.
// Art direction: いよわ《熱異常》官方曲绘 (bleached bone-paper, charcoal ink, solar vermilion)
// fused with 25時、ナイトコードで。2DMV (hollow nocturnal slate, delicate silver light, smoldering ember).
// Preserves subtle PBR micro-texture while replacing both muddy grime (V45) and candy pop-cel (V46).
import * as T from 'three';

const BLEACHED_IDS = new Set([15, 16, 19, 23]);

export function v47MoodFor(id, hot, palette) {
  if (id === 34) return 'epilogue';
  if (BLEACHED_IDS.has(id)) return 'bleached';
  if (hot) return 'fever';
  if (palette === 'night') return 'eclipse';
  return 'nocturne';
}

// Mood-calibrated linear RGB tonal anchors (strictly zero neon cyan / hot pink / candy cobalt).
function moodPalette(mood) {
  if (mood === 'bleached') {
    // Iyowa official artbook bleached paper & dry sumi-charcoal shadows under arid white heat
    return {
      shadow: [0.042, 0.038, 0.036],
      mid: [0.33, 0.31, 0.28],
      hi: [0.78, 0.75, 0.70],
      rim: [0.95, 0.91, 0.84],
      ink: [0.032, 0.028, 0.026],
      desat: 0.78,
      rimStrength: 0.16,
      emissiveMain: '#d44224',
      emissiveSub: '#b89674',
      fogAltDark: 0.14,
    };
  }
  if (mood === 'fever') {
    // Scorched charcoal-umber architecture bathed in searing solar-vermilion heat (zero magenta!)
    return {
      shadow: [0.015, 0.008, 0.008],
      mid: [0.22, 0.095, 0.072],
      hi: [0.84, 0.34, 0.16],
      rim: [0.98, 0.42, 0.18],
      ink: [0.012, 0.006, 0.006],
      desat: 0.68,
      rimStrength: 0.24,
      emissiveMain: '#e8411e',
      emissiveSub: '#f08a3c',
      fogAltDark: 0.62,
    };
  }
  if (mood === 'eclipse') {
    // Deep nocturnal abyssal slate-charcoal framing the Black Star solar corona
    return {
      shadow: [0.008, 0.010, 0.016],
      mid: [0.062, 0.072, 0.098],
      hi: [0.34, 0.37, 0.44],
      rim: [0.76, 0.80, 0.88],
      ink: [0.005, 0.006, 0.010],
      desat: 0.82,
      rimStrength: 0.20,
      emissiveMain: '#e24626',
      emissiveSub: '#9fb4b0',
      fogAltDark: 0.52,
    };
  }
  // 'nocturne' & 'epilogue': 25-ji hollow midnight slate, cool overcast ash, restrained celadon-silver glint
  return {
    shadow: [0.011, 0.013, 0.020],
    mid: [0.095, 0.110, 0.138],
    hi: [0.46, 0.49, 0.55],
    rim: [0.72, 0.78, 0.82],
    ink: [0.007, 0.009, 0.014],
    desat: 0.84,
    rimStrength: 0.17,
    emissiveMain: '#98bab2',
    emissiveSub: '#d95736',
    fogAltDark: 0.44,
  };
}

export function v47Materials(root, { hot, id, palette }) {
  const mood = v47MoodFor(id, hot, palette);
  const pal = moodPalette(mood);
  const bleached = mood === 'bleached';
  const fever = mood === 'fever';
  const cache = new Map();
  const vec = (a) => `vec3(${a[0].toFixed(4)},${a[1].toFixed(4)},${a[2].toFixed(4)})`;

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

    // Restrained clinical/thermal emissives (never glowing neon strips)
    if (m.emissive && m.emissive.getHex()) {
      const screen = key === 'lcd';
      const hue = fever
        ? key === 'mint'
          ? pal.emissiveSub
          : pal.emissiveMain
        : bleached
          ? key === 'amber'
            ? pal.emissiveMain
            : pal.emissiveSub
          : key === 'amber'
            ? pal.emissiveSub
            : pal.emissiveMain;
      m.emissive.set(hue);
      m.emissiveIntensity = screen ? 0.34 : fever ? 0.95 : bleached ? 0.42 : id === 2 ? 0.24 : 0.40;
      m.color.set(hue).multiplyScalar(0.24);
      return;
    }
    if (!m.isMeshStandardMaterial) return;

    // Desaturate base albedo into architectural ash/stone/slate so 3D sets support Xiaochu & Mincho type
    const luma = m.color.r * 0.25 + m.color.g * 0.62 + m.color.b * 0.13;
    m.color.lerp(new T.Color().setScalar(bleached ? Math.min(0.92, luma * 0.55 + 0.44) : luma), pal.desat);

    if (key === 'glass') {
      m.color.set(bleached ? '#efeae0' : fever ? '#c97862' : '#7b8798');
      m.opacity = bleached ? 0.22 : fever ? 0.20 : 0.26;
      m.envMapIntensity = 0.72;
      m.roughness = 0.20;
    } else if (key === 'leaf' || key === 'lime') {
      m.color.set(bleached ? '#7a8a7e' : '#4a5c56');
      m.roughness = 0.82;
    } else if (key === 'wood') {
      m.color.set(bleached ? '#a89a88' : fever ? '#5c3c34' : '#3a404c');
      m.roughness = 0.78;
    } else if (key === 'ink' || key === 'rubber') {
      m.color.set(bleached ? '#36322f' : fever ? '#211514' : '#181c26');
      m.roughness = 0.72;
    } else {
      // Architectural concrete, steel, road, stone: refined matte-gouache finish
      if (bleached) m.color.multiply(new T.Color('#f2ece2'));
      else if (fever) m.color.multiply(new T.Color('#b88d82'));
      else m.color.multiply(new T.Color('#8e99aa'));
      m.roughness = Math.max(m.roughness, 0.68);
      m.metalness = Math.min(m.metalness, 0.18);
    }

    // Soften micro-bump so architectural faces read like painted anime backgrounds rather than gritty noise
    if (m.bumpMap) m.bumpScale = Math.min(m.bumpScale || 0.01, 0.012);
    if (m.aoMap) m.aoMapIntensity = bleached ? 0.48 : 0.62;

    const rimAmt = key === 'glass' ? 0.06 : pal.rimStrength;
    m.customProgramCacheKey = () => ['v47film', mood, id === 2 ? 'loop' : 'std', key === 'glass' ? 'g' : 's'].join('/');
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 v47WorldPos;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
        v47WorldPos = (instanceMatrix * vec4(transformed, 1.0)).xyz;
        #include <project_vertex>`,
        );
      if (src.depositMap) s.uniforms.v47Deposit = { value: src.depositMap };
      s.fragmentShader =
        `${src.depositMap ? 'uniform sampler2D v47Deposit;\n' : ''}varying vec3 v47WorldPos;\n` +
        s.fragmentShader
          .replace(
            '#include <bumpmap_pars_fragment>',
            T.ShaderChunk.bumpmap_pars_fragment.replaceAll(').x', ').a'),
          )
          .replace(
            '#include <map_fragment>',
            `
        #ifdef USE_MAP
          vec4 paint = texture2D(map, vMapUv);
          float pg = dot(paint.rgb, vec3(0.3, 0.55, 0.15));
          diffuseColor.rgb *= mix(0.84, 1.12, pg);
        #endif
        ${
          src.depositMap
            ? `
          vec2 wuv = v47WorldPos.xz + v47WorldPos.y * vec2(0.14, 0.36);
          float stain = texture2D(v47Deposit, wuv / 14.0).r;
          float fine = texture2D(v47Deposit, wuv * 0.42).r;
          float wash = (stain - 0.78) * 0.42 + (fine - 0.78) * 0.22;
          ${
            fever
              ? `
            float scorch = smoothstep(-0.08, 0.24, wash + 0.06 * sin(v47WorldPos.x * 1.4 + stain * 6.0));
            diffuseColor.rgb *= mix(vec3(1.02, 0.92, 0.86), vec3(0.32, 0.24, 0.23), scorch * 0.72);
            diffuseColor.rgb += vec3(0.085, 0.022, 0.008) * scorch * (1.0 - scorch) * 2.4;
          `
              : bleached
                ? `
            // Subtle dry ink/paper wash variation like hand-painted iyowa architectural backgrounds
            float dry = smoothstep(-0.12, 0.22, wash);
            diffuseColor.rgb *= mix(vec3(1.03, 1.01, 0.98), vec3(0.76, 0.73, 0.70), dry * 0.42);
          `
                : `
            float mistStain = smoothstep(-0.10, 0.20, wash);
            diffuseColor.rgb *= mix(vec3(0.92, 0.95, 1.0), vec3(0.72, 0.76, 0.84), mistStain * 0.46);
          `
          }
        `
            : ''
        }
      `,
          )
          .replace(
            '#include <fog_fragment>',
            `
        #ifdef USE_FOG
          float f = 1.0 - exp(-pow(fogDensity * max(vFogDepth, 0.0), 1.85));
          f = clamp(f, 0.0, 0.92);
          float alt = smoothstep(0.5, 25.0, v47WorldPos.y);
          vec3 mist = fogColor * (1.0 - alt * ${pal.fogAltDark.toFixed(2)});
          gl_FragColor.rgb = mix(gl_FragColor.rgb, mist, f);
        #endif`,
          )
          .replace(
            '#include <opaque_fragment>',
            `
        // ── V47 Painterly Architectural Film-Anime Shading (No Harsh Comic Cel / Zero Halftones) ──
        float lum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
        vec3 baseTint = diffuseColor.rgb;
        // Soft gouache-like tonal compression: smooth S-curved light steps instead of cartoon slabs
        float tMid = smoothstep(${bleached ? '0.06' : '0.035'}, ${bleached ? '0.28' : '0.19'}, lum);
        float tHi  = smoothstep(${bleached ? '0.32' : '0.22'}, ${bleached ? '0.68' : '0.52'}, lum);
        vec3 shCol  = mix(${vec(pal.shadow)}, outgoingLight * 0.75 + ${vec(pal.shadow)} * 0.45, 0.48);
        vec3 midCol = mix(outgoingLight * ${bleached ? '1.08' : fever ? '1.04' : '1.02'}, ${vec(pal.mid)} * (0.55 + 0.72 * baseTint), ${bleached ? '0.46' : fever ? '0.36' : '0.34'});
        vec3 hiCol  = mix(outgoingLight * ${bleached ? '1.14' : '1.08'}, ${vec(pal.hi)} * (0.65 + 0.50 * baseTint), ${bleached ? '0.42' : fever ? '0.34' : '0.24'});

        vec3 painted = mix(shCol, midCol, tMid);
        painted = mix(painted, hiCol, tHi);

        // Restrained grazing Fresnel rim for crisp architectural separation against misty depths
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 3.0);
        painted += ${vec(pal.rim)} * fresnel * ${rimAmt.toFixed(3)} * smoothstep(0.02, 0.26, lum + 0.08);

        // Corridor 02: quiet melancholic bay rhythm (soft silver light pools, no cyan pop bars)
        ${
          id === 2
            ? `
          float up = max(0.0, inverseTransformDirection(normalize(vNormal), viewMatrix).y);
          float bay = pow(0.5 + 0.5 * cos((v47WorldPos.z + 2.4) * 0.523598776), 2.4);
          painted *= 0.42 + 0.72 * bay;
          painted += vec3(0.026, 0.032, 0.042) * bay * up;
        `
            : ''
        }

        outgoingLight = painted;
        #include <opaque_fragment>
      `,
          );
    };
  });
}
