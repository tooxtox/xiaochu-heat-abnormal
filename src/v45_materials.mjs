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
  m.roughnessMap = texture;
  if (key === 'enamel') m.roughness = 0.69;
  m.bumpMap = texture;
  m.bumpScale = ['concrete', 'road', 'stone'].includes(key) ? 0.045 : 0.009;
  if (key === 'glass') {
    m.depthWrite = false;
    m.envMapIntensity = 1.75;
  }
  if (m.aoMap) m.aoMapIntensity = 0.64;
  const ink = key === 'glass' ? 0 : key === 'ink' || key === 'steel' ? 0.19 : 0.08;
  m.customProgramCacheKey = () => String(ink);
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <bumpmap_pars_fragment>',
        T.ShaderChunk.bumpmap_pars_fragment.replaceAll(').x', ').a'),
      )
      .replace(
        '#include <map_fragment>',
        `
     vec4 paint=texture2D(map,vMapUv);
     diffuseColor.rgb*=vec3(paint.r,(paint.r+paint.b)*.5,paint.b)*1.16;
   `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
     float lum=dot(outgoingLight,vec3(.2126,.7152,.0722));
     float band=.81+.14*smoothstep(.04,.09,lum)+.13*smoothstep(.25,.38,lum);
     outgoingLight*=mix(vec3(.73,.85,1.09),vec3(1.06,1.,.94),smoothstep(.025,.28,lum))*band;
     float edge=1.-smoothstep(.08,.36,abs(dot(normal,normalize(vViewPosition))));
     outgoingLight=mix(outgoingLight,vec3(.017,.028,.061),edge*${ink.toFixed(2)});
     #include <opaque_fragment>
   `,
      );
  };
}
