import * as THREE from '../node_modules/three/build/three.module.js';

// Shape the reflected light in linear space, before emission, fog and film grading.
// Soft thresholds follow pixel coverage so moving highlights don't behave like hard steps.
const celLight = `
  {
    const vec3 luma45 = vec3(0.2126, 0.7152, 0.0722);
    float metal45 = smoothstep(0.28, 0.82, metalnessFactor);
    float polish45 = 1.0 - smoothstep(0.34, 0.92, roughnessFactor);
    float light45 = dot(totalDiffuse, luma45) / max(0.018, dot(diffuseColor.rgb, luma45));
    float w45 = clamp(fwidth(light45), 0.035, 0.17);
    float mid45 = smoothstep(0.18-w45, 0.18+w45, light45);
    float sun45 = smoothstep(0.53-w45, 0.53+w45, light45);
    vec3 tint45 = mix(vec3(0.76,0.88,1.07), vec3(1.04,1.01,0.95), mid45);
    float bands45 = 0.115 + 0.225*mid45 + 0.44*sun45;
    float gain45 = clamp(bands45 / max(0.035, light45), 0.64, 1.38);
    totalDiffuse *= mix(vec3(1.0), tint45 * gain45, 0.54 * (1.0-metal45));

    float shine45 = dot(totalSpecular, luma45);
    float sw45 = clamp(fwidth(shine45), 0.013, 0.10);
    float glint45 = smoothstep(0.095-sw45, 0.095+sw45, shine45);
    totalSpecular *= 1.0 + polish45 * (0.55*glint45 - 0.12);
    float edge45 = 1.0 - abs(dot(normal, normalize(vViewPosition)));
    float rim45 = smoothstep(0.46, 0.68, edge45) * (1.0-smoothstep(0.85,1.0,edge45));
    vec3 bounce45 = min(totalDiffuse + totalSpecular, vec3(0.24));
    totalSpecular += bounce45 * vec3(0.38,0.72,0.80) * rim45 * polish45 * (0.4+metal45);
  }
`;

export function celSurface(material) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    const anchor = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
    if (!shader.fragmentShader.includes(anchor)) throw new Error('V45: Three.js lighting chunk changed');
    shader.fragmentShader = shader.fragmentShader.replace(anchor, celLight + anchor);
  };
  material.customProgramCacheKey = () => key + '|v45-cel';
}

// Revolve a machined rim around local Y. Keep the original contact planes and
// outer radius, including on short flanges that already have a ring of bolts.
export function machinedCylinder(r, height, segments) {
  const h = height / 2;
  const lip = Math.min(0.045, r * 0.095, h * 0.32);
  const top = [[r, h-lip], [r-lip, h], [r-2.2*lip, h],
    [r-2.8*lip, h-0.55*lip], [r-3.4*lip, h], [0, h]];
  const profile = [...top.slice().reverse().map(([x,y]) => [x,-y]), ...top];
  const geometry = new THREE.LatheGeometry(profile.map(([x,y]) => new THREE.Vector2(x,y)), segments);
  // Preserve flat cap normals at the inset, independent of the adjacent chamfer.
  const normals = geometry.attributes.normal;
  for (let i = 0; i <= segments; i++) {
    const base = i * profile.length;
    normals.setXYZ(base + 1, 0, -1, 0);
    normals.setXYZ(base + profile.length - 2, 0, 1, 0);
  }
  return geometry;
}
