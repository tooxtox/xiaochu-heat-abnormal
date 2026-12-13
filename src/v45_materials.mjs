import * as T from 'three';
const surfaces = {
  steel: 'metal/brushed',
  bronze: 'metal/brushed',
  glass: 'glass/smear',
  rubber: 'plastic/grip',
  plastic: 'plastic/grip',
  road: 'concrete/stone',
  stone: 'concrete/stone',
  concrete: 'concrete/stone',
  wood: 'wood/grain',
  leaf: 'wood/veins',
  lime: 'wood/veins',
  fabric: 'fabric/twill',
};
export const texturePaths = [...new Set([...Object.values(surfaces), 'metal/coat'])];
export function finish(m, tiles) {
  const key = m.name;
  if (m.emissiveIntensity && m.emissive.getHex() !== 0) {
    m.emissiveIntensity *= key === 'lcd' ? 1.2 : 0.37;
    return;
  }
  const texture = tiles.get(surfaces[key] || 'metal/coat');
  m.map = texture;
  m.depositMap = tiles.get('concrete/stone');
  m.roughnessMap = texture;
  if (key === 'enamel') m.roughness = 0.69;
  m.bumpMap = texture;
  m.bumpScale = ['concrete', 'road', 'stone'].includes(key) ? 0.045 : 0.009;
  if (key === 'glass') {
    m.depthWrite = false;
    m.envMapIntensity = 1.75;
  }
  if (m.aoMap) m.aoMapIntensity = 0.64;
}

// Instance batches share GLB inputs. Keep each venue's weathering on private copies.
export function weatherMaterials(root, { hot, id }) {
  const cache = new Map();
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
    const key = m.name;
    if (m.emissive.getHex()) {
      const screen = key === 'lcd';
      const hue = hot
        ? key === 'mint'
          ? '#ff9934'
          : '#ff4c13'
        : key === 'amber' && id === 1
          ? '#ff985a'
          : screen
            ? '#6ba8cb'
            : '#a2d9fd';
      m.emissive.set(hue);
      m.emissiveIntensity = screen ? 0.17 : hot ? 0.89 : id === 2 ? 0.19 : key === 'amber' ? 0.095 : 0.38;
      m.color.set(hue).multiplyScalar(0.21);
      return;
    }
    if (!src.depositMap) return;
    const luma = m.color.r * 0.25 + m.color.g * 0.62 + m.color.b * 0.13;
    m.color.lerp(new T.Color().setScalar(luma), hot ? 0.43 : 0.85);
    if (key === 'glass') {
      m.envMapIntensity = 0.72;
      m.opacity = hot ? 0.17 : 0.32;
    }
    m.roughness = Math.max(m.roughness, hot ? 0.57 : 0.44);
    const ink = key === 'glass' ? 0 : key === 'ink' || key === 'steel' ? 0.19 : 0.08;
    m.customProgramCacheKey = () => [ink, hot, id === 15, id === 2].join('/');
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 surfacePos;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
        surfacePos=(instanceMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>`,
        );
      s.uniforms.depositMap = { value: src.depositMap };
      s.fragmentShader =
        'uniform sampler2D depositMap; varying vec3 surfacePos;\n' +
        s.fragmentShader
          .replace(
            '#include <bumpmap_pars_fragment>',
            T.ShaderChunk.bumpmap_pars_fragment.replaceAll(').x', ').a'),
          )
          .replace(
            '#include <map_fragment>',
            `
     vec4 paint=texture2D(map,vMapUv);
     diffuseColor.rgb*=vec3(paint.r,(paint.r+paint.b)*.5,paint.b)*1.11;
     vec3 wp=surfacePos;
     vec2 coords=wp.xz+wp.y*vec2(.13,.41);
     // 24 m in Z is exactly four repeats, so stains travel across the loop with the panels.
     vec4 stain=texture2D(depositMap,coords/12.);
     vec4 grain=texture2D(depositMap,coords*.5);
     float patina=.5+.57*(stain.r-.81)+.33*(grain.r-.81)+.095*(paint.a-.5);
     ${
       hot
         ? `
       float soot=smoothstep(.405,.65,patina+.07*sin(wp.x*1.8+wp.y*.4+stain.r*7.));
       diffuseColor.rgb*=mix(vec3(.94,.86,.8),vec3(.18,.16,.17),soot*${id === 15 ? '.22' : '1.'});
       diffuseColor.rgb+=vec3(.09,.027,.012)*soot*(1.-soot)*3.;
     `
         : `
       float up=max(0.,inverseTransformDirection(normalize(vNormal),viewMatrix).y);
       float frost=smoothstep(.485,.61,patina+.014*up+.034*sin(wp.x*2.+stain.r*9.));
       diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.69,.87,1.),vec3(.62,.79,.91),frost*(.083+.44*up));
     `
     }
   `,
          )
          .replace(
            '#include <fog_fragment>',
            `
        #ifdef USE_FOG
          float f=1.-exp(-pow(fogDensity*max(vFogDepth,0.),2.));
          float altitude=smoothstep(1.,24.,wp.y);
          vec3 mist=fogColor*(1.-altitude*${hot ? '.79' : '.49'});
          gl_FragColor.rgb=mix(gl_FragColor.rgb,mist,f);
        #endif`,
          )
          .replace(
            '#include <opaque_fragment>',
            `
     float lum=dot(outgoingLight,vec3(.2126,.7152,.0722));
     float band=.81+.14*smoothstep(.04,.09,lum)+.13*smoothstep(.25,.38,lum);
     outgoingLight*=mix(vec3(.70,.84,1.16),vec3(1.),smoothstep(.015,.18,lum))*band;
     float edge=1.-smoothstep(.08,.36,abs(dot(normal,normalize(vViewPosition))));
     outgoingLight=mix(outgoingLight,vec3(.017,.028,.061),edge*${ink.toFixed(2)});
     ${
       id === 2
         ? `
       float strip=pow(.5+.5*cos((wp.z+2.4)*.523598776),3.);
       outgoingLight*=.23+.93*strip;
       outgoingLight+=vec3(.013,.029,.045)*strip*up;
     `
         : ''
     }
     #include <opaque_fragment>
   `,
          );
    };
  });
}
