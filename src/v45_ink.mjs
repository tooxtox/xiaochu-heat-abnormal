import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Reuse GTAO depth. A second difference cancels the gradient on a receding
// floor. Ink only the nearer side of silhouettes, before DOF and bloom.
export function createInkPass(depth, camera) {
  const pass = new ShaderPass({
    name: 'V45Contour',
    uniforms: {
      tDiffuse: { value: null }, tDepth: { value: null },
      uNear: { value: camera.near }, uFar: { value: camera.far },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D tDiffuse, tDepth;
      uniform float uNear, uFar;
      varying vec2 vUv;
      void main() {
        vec4 base = texture2D(tDiffuse, vUv);
        vec2 px = 1.0 / vec2(textureSize(tDepth, 0));
        float d = texture2D(tDepth, vUv).r;
        float invZ = (1.0 - d) + uNear / (uFar - uNear);
        vec2 curvature = vec2(
          texture2D(tDepth, vUv + vec2(px.x,0.0)).r + texture2D(tDepth, vUv - vec2(px.x,0.0)).r,
          texture2D(tDepth, vUv + vec2(0.0,px.y)).r + texture2D(tDepth, vUv - vec2(0.0,px.y)).r
        ) - 2.0 * d;
        float contour = smoothstep(0.018, 0.15, max(curvature.x, curvature.y) / invZ);
        float distanceFade = 1.0 - smoothstep(14.0, 54.0, uNear / invZ);
        float lightFade = 1.0 - smoothstep(0.46, 1.35, max(max(base.r,base.g),base.b));
        base.rgb *= 1.0 - vec3(0.56,0.51,0.43) * contour * distanceFade * lightFade;
        gl_FragColor = base;
      }`,
  });
  pass.uniforms.tDepth.value = depth;
  return pass;
}
