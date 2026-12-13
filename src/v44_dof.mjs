// Deterministic WebGL2 optical depth-of-field pass for V44.
// Reuses GTAOPass's hardware DepthTexture (zero extra scene geometry passes)
// and applies depth-weighted Vogel-disc bokeh before UnrealBloomPass.
import * as THREE from '../node_modules/three/build/three.module.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const _forward = new THREE.Vector3();
const _delta = new THREE.Vector3();

// Per-stage optical profiles: open far-vista stages get prominent distant bokeh
// that separates midground architecture/characters from distant skylines and skies;
// deep corridors/halls get a softer atmospheric depth falloff.
const FAR_VISTA = new Set([
  'rebuild-6', 'rebuild-7', 'rebuild-9', 'star', 'rebuild-12', 'rebuild-14',
  'rebuild-16', 'rebuild-19', 'rebuild-20', 'rebuild-23', 'rebuild-24',
  'rebuild-25', 'rebuild-26', 'rebuild-27', 'rebuild-29', 'rebuild-30',
  'rebuild-31', 'impact', 'rebuild-33',
]);

const CLOSE_ROOM = new Set(['rebuild-1', 'rebuild-34']);

// Stage-specific fallback focus distances (meters) when no subject anchor exists
// or when the camera sweeps a deep architectural vista.
const STAGE_FOCUS = {
  corridor: 14,
  'relay-gallery': 12,
  star: 18,
  impact: 20,
  'rebuild-1': 11,
  'rebuild-15': 13,
  'rebuild-21': 16,
  'rebuild-28': 18,
  'rebuild-34': 12,
};

const DofShader = {
  name: 'V44DepthOfFieldShader',
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    resolution: { value: new THREE.Vector2(1920, 1080) },
    cameraNear: { value: 0.12 },
    cameraFar: { value: 260.0 },
    focusNearEnd: { value: 1.0 },
    focusNearStart: { value: 4.0 },
    focusFarStart: { value: 18.0 },
    focusFarEnd: { value: 64.0 },
    maxBlur: { value: 0.0085 },
    nearStrength: { value: 0.22 },
    bokehGain: { value: 0.55 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    #include <packing>

    varying vec2 vUv;

    uniform sampler2D tDiffuse;
    uniform highp sampler2D tDepth;
    uniform vec2 resolution;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform float focusNearEnd;
    uniform float focusNearStart;
    uniform float focusFarStart;
    uniform float focusFarEnd;
    uniform float maxBlur;
    uniform float nearStrength;
    uniform float bokehGain;

    float linearDepth(vec2 uv) {
      float d = texture2D(tDepth, uv).x;
      return -perspectiveDepthToViewZ(d, cameraNear, cameraFar);
    }

    float cocAt(float dist) {
      float farCoc = smoothstep(focusFarStart, focusFarEnd, dist);
      float nearCoc = nearStrength * (1.0 - smoothstep(focusNearEnd, focusNearStart, dist));
      return clamp(max(farCoc, nearCoc), 0.0, 1.0);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      float centerDist = linearDepth(vUv);
      float centerCoc = cocAt(centerDist);

      if (centerCoc < 0.012 || maxBlur <= 0.0001) {
        gl_FragColor = base;
        return;
      }

      // Convert normalized blur radius into UV offsets preserving circular bokeh.
      float aspect = resolution.x / max(1.0, resolution.y);
      vec2 radius = vec2(maxBlur / aspect, maxBlur) * centerCoc;

      // 24-tap deterministic golden-angle Vogel spiral: smooth circular bokeh, zero jitter.
      const int SAMPLES = 24;
      const float GOLDEN_ANGLE = 2.39996323;

      vec3 accum = base.rgb;
      float totalWeight = 1.0;

      for (int i = 0; i < SAMPLES; i++) {
        float fi = float(i);
        float r = sqrt((fi + 0.5) / float(SAMPLES));
        float theta = fi * GOLDEN_ANGLE;
        vec2 offset = vec2(cos(theta), sin(theta)) * r * radius;
        vec2 sampleUv = clamp(vUv + offset, vec2(0.001), vec2(0.999));

        float sampleDist = linearDepth(sampleUv);
        float sampleCoc = cocAt(sampleDist);

        // Depth-aware gather weight prevents sharp foreground silhouettes from bleeding
        // dark halos onto blurred distant skylines and skies.
        float depthWeight = (sampleDist >= centerDist - 1.6)
          ? 1.0
          : smoothstep(0.06, 0.48, sampleCoc);

        if (depthWeight <= 0.001) continue;

        vec3 sampleColor = texture2D(tDiffuse, sampleUv).rgb;
        float luma = dot(sampleColor, vec3(0.2126, 0.7152, 0.0722));
        // Photographic bokeh highlight weighting in linear HDR space (before OutputPass).
        float highlightWeight = 1.0 + smoothstep(0.55, 2.2, luma) * bokehGain * centerCoc;
        float w = depthWeight * highlightWeight;

        accum += sampleColor * w;
        totalWeight += w;
      }

      gl_FragColor = vec4(accum / totalWeight, base.a);
    }
  `,
};

export function createDofPass(depthTexture, width, height) {
  const pass = new ShaderPass(DofShader);
  pass.uniforms.tDepth.value = depthTexture;
  pass.uniforms.resolution.value.set(width, height);
  return pass;
}

export function updateDofPass(pass, { which, scene, camera, shot, cityInk, plazaFocus = false, enabled = true }) {
  if (!pass) return;
  if (!enabled || cityInk) {
    pass.enabled = false;
    return;
  }

  camera.updateMatrixWorld();
  camera.getWorldDirection(_forward);

  let subjectDist = null;
  const actor = scene?.userData?.subject;
  if (actor?.position) {
    _delta.copy(actor.position).sub(camera.position);
    const projected = _delta.dot(_forward);
    if (Number.isFinite(projected) && projected > 2.0 && projected < 120.0) {
      subjectDist = projected;
    }
  }

  const isFarVista = FAR_VISTA.has(which);
  const isCloseRoom = CLOSE_ROOM.has(which);
  const mode = shot?.mode;
  const isPortrait = mode === 'portrait' || mode === 'eye' || mode === 'hand';
  const isStarFocus = !!shot?.starFocus;

  // Base focal distance tracks the 3D subject when present, otherwise uses stage framing.
  let focus = subjectDist ?? STAGE_FOCUS[which] ?? (isFarVista ? 17 : 13);
  focus = clamp(focus, 5.5, isFarVista ? 34 : 24);

  let focusNearEnd, focusNearStart, focusFarStart, focusFarEnd, maxBlur, nearStrength, bokehGain;

  if (isPortrait) {
    // 2D character is close to the lens: push 3D environment smoothly out of focus behind her
    // so she integrates with cinematic shallow-DOF foreground/background separation.
    const shallowFocus = clamp(focus * 0.45, 2.5, 9.5);
    focusNearEnd = 0.5;
    focusNearStart = 1.2;
    focusFarStart = shallowFocus;
    focusFarEnd = shallowFocus + (isFarVista ? 26 : 18);
    maxBlur = isFarVista ? 0.0145 : isCloseRoom ? 0.0085 : 0.0115;
    nearStrength = 0.0;
    bokehGain = 0.72;
  } else if (isFarVista) {
    // Wide/world/abstract scene with distant skyline, horizon, or celestial body:
    // keep foreground + character/midground crisp and softly blur the far cityscape & horizon.
    const focalPlane = isStarFocus ? clamp(focus * 1.45, 20, 48) : focus;
    focusNearEnd = Math.max(0.8, focalPlane * 0.18);
    focusNearStart = Math.max(2.2, focalPlane * 0.44);
    focusFarStart = focalPlane + (isStarFocus ? 14 : 6.5);
    focusFarEnd = focusFarStart + (isStarFocus ? 62 : 42);
    maxBlur = isStarFocus ? 0.0072 : 0.0112;
    nearStrength = isStarFocus ? 0.28 : 0.18;
    bokehGain = 0.62;
  } else if (isCloseRoom) {
    // Tight observatory rooms: subtle far-wall separation only.
    focusNearEnd = 0.6;
    focusNearStart = 1.8;
    focusFarStart = focus + 7;
    focusFarEnd = focus + 28;
    maxBlur = 0.0048;
    nearStrength = 0.0;
    bokehGain = 0.35;
  } else {
    // Deep interiors (corridor, memory atrium, layered server hall, reactor shaft):
    // clean midground focus with atmospheric optical softening in the distant depth.
    focusNearEnd = Math.max(0.8, focus * 0.16);
    focusNearStart = Math.max(2.0, focus * 0.40);
    focusFarStart = focus + 7.5;
    focusFarEnd = focus + 34;
    maxBlur = 0.0072;
    nearStrength = 0.14;
    bokehGain = 0.48;
  }

  // The plaza landing pad is 35–55 units from the five impact cameras.
  // Keep the foreground structures legible while softening the distant skyline.
  if (plazaFocus) {
    focusFarStart = 42;
    focusFarEnd = 96;
    maxBlur = 0.0045;
  }

  pass.enabled = true;
  const u = pass.uniforms;
  u.cameraNear.value = camera.near;
  u.cameraFar.value = camera.far;
  u.focusNearEnd.value = focusNearEnd;
  u.focusNearStart.value = focusNearStart;
  u.focusFarStart.value = focusFarStart;
  u.focusFarEnd.value = focusFarEnd;
  u.maxBlur.value = maxBlur;
  u.nearStrength.value = nearStrength;
  u.bokehGain.value = bokehGain;
}
