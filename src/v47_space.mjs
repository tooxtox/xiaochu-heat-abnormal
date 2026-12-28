// V47 熱異常 (Official Artwork × 25-ji Nightcord de. 2DMV) 3D Space Renderer.
// Keeps V45's camera tracks, subject anchors, and deterministic render pipeline while rendering
// painterly architectural film spaces with hair-fine pen edges, depth-gated heat shimmer, and soft 35mm DOF.
import { trackRun } from './v45_edit.mjs';
import * as THREE from '../node_modules/three/build/three.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadLibrary } from './v45_asset_loader.mjs';
import { corridorPhase } from './v47_weather.mjs';
import { design, roomId } from './v45_sets.mjs';
import { buildV47 } from './v47_scene_builder.mjs';
import { v47MoodFor } from './v47_materials.mjs';
import { horizonLens } from './v45_blackstar.mjs';
import { horizonTrack } from './v45_tide.mjs';
import { v47InkPass } from './v47_npr.mjs';
import { createDofPass, updateDofPass } from './v44_dof.mjs';

const clamp = THREE.MathUtils.clamp;
const smoothProgress = (t, cue) => THREE.MathUtils.smoothstep(t, cue.start, cue.end);

export async function drawV47SpaceFactory(rooms, v49 = false, v55 = false, v56 = false, v57 = false, v58 = false, v59 = false, v60 = false, v61 = false, v62 = false) {
  const params = new URLSearchParams(location.search);
  const debug = { dof: params.get('dof') !== '0', post: params.get('post') !== '0' };
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: false, antialias: false });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const library = await loadLibrary(renderer);
  const device = gl.getExtension('WEBGL_debug_renderer_info');
  window.v45GPU = device && gl.getParameter(device.UNMASKED_RENDERER_WEBGL);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.12, 260);
  const depthCamera = camera.clone();
  camera.layers.enable(1);

  let ink = null, lens = null;
  let composer = null, renderPass = null, gtao = null, dofPass = null, bloom = null;
  let composerWidth = 0, composerHeight = 0;

  function ensureComposer(width, height) {
    if (composer && composerWidth === width && composerHeight === height) return;
    if (composer) {
      for (const pass of composer.passes) pass.dispose?.();
      composer.dispose();
    }
    const target = new THREE.WebGLRenderTarget(width, height, { samples: 4, type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, target);
    renderPass = new RenderPass(new THREE.Scene(), camera);
    composer.addPass(renderPass);

    gtao = new GTAOPass(new THREE.Scene(), depthCamera, width, height);
    const rotations = gtao.pdNoiseTexture.image.data;
    let seed = 4725;
    for (let i = 0; i < rotations.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      rotations[i] = seed >>> 24;
    }
    gtao.pdNoiseTexture.needsUpdate = true;
    gtao.updateGtaoMaterial({
      radius: 0.78,
      distanceExponent: 1.5,
      thickness: 1.3,
      scale: 0.94,
      samples: 12,
      distanceFallOff: 1,
      screenSpaceRadius: false,
    });
    gtao.updatePdMaterial({
      lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1.5, rings: 2, samples: 12,
    });
    gtao.blendIntensity = 0.72;
    composer.addPass(gtao);

    if (params.get('ink') !== '0') composer.addPass((ink = v47InkPass(gtao, width, height)));
    if (debug.dof) {
      dofPass = createDofPass(gtao.depthTexture, width, height);
      composer.addPass(dofPass);
    } else {
      dofPass = null;
    }
    bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.16, 0.52, 0.86);
    composer.addPass(bloom);
    const output = new OutputPass();
    lens = horizonLens(output, gtao.depthTexture);
    composer.addPass(output);
    composer.setSize(width, height);
    if (dofPass) dofPass.uniforms.resolution.value.set(width, height);
    composerWidth = width;
    composerHeight = height;
  }

  function cameraTrack(which) {
    if (which === 'impact') return horizonTrack;
    if (which !== 'corridor' && rooms[which]) return rooms[which]();
    return ({ t, camera, sceneCue }) => {
      if (which === 'corridor') {
        const a = corridorPhase(t, sceneCue) * Math.PI * 2;
        camera.position.set(0.46 * Math.sin(a), 1.68 + 0.058 * Math.sin(2 * a), 9);
        camera.lookAt(-0.22 * Math.sin(a), 2.54, -45);
        camera.fov = 56;
        camera.updateProjectionMatrix();
      } else if (which === 'star') {
        const sweep = 0.57 * Math.sin((t - sceneCue.start) * 0.89 - 0.62);
        camera.position.set(
          5.3 + sweep * 7 + Math.sin(t * 0.31) * 2,
          2.2 + sweep * 2.5,
          12 - 7 * smoothProgress(t, sceneCue),
        );
        camera.lookAt(-2.3 + sweep * 3, 3, -41);
      } else throw Error(which);
      return { userData: {} };
    };
  }

  const cache = new Map();
  function prepare(which) {
    let entry = cache.get(which);
    if (!entry) {
      entry = { ...buildV47(which, renderer, library, v62), track: cameraTrack(which) };
      cache.set(which, entry);
      if (cache.size > 3) {
        const [id, old] = cache.entries().next().value;
        old.scene.traverse((o) => {
          o.shadow?.dispose();
          if (o.isInstancedMesh) {
            o.dispose();
            o.geometry.dispose();
            o.material.aoMap?.dispose();
            o.material.dispose();
          } else if (o.isMesh || o.isPoints || o.isLine) {
            if (o.userData.ownMap) o.material.map.dispose();
            o.geometry.dispose();
            o.material.dispose();
          }
        });
        cache.delete(id);
      }
    }
    return entry;
  }

  if (v49) {
    const {createV49} = await import('./v49_film.mjs');
    return createV49(renderer, camera, prepare, v55, v56, v57, v58, v59, v60, v61, v62);
  }

  function draw(c, which, t, shot, music, sceneCue = null, cityInk = null) {
    draw.subject = draw.star = draw.characterLight = draw.limb = null;
    const entry = prepare(which);
    camera.up.set(0, 1, 0);
    if (camera.fov !== 45) {
      camera.fov = 45;
      camera.updateProjectionMatrix();
    }
    const scale = Math.hypot(c.getTransform().a, c.getTransform().b);
    const height = clamp(Math.round(1080 * scale), 270, 1080);
    const width = Math.round((height * 16) / 9);
    if (canvas.width !== width || canvas.height !== height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const context = { t, shot, music, camera, sceneCue, cityInk, study: draw.study };
    const metadata = entry.track(context).userData;
    if (!draw.study) trackRun(camera, roomId(which), t, sceneCue);
    const scene = entry.scene;
    scene.userData.subject = metadata.subject;

    if (draw.study) {
      const target = new THREE.Vector3(...entry.focus);
      camera.position.copy(target).add(new THREE.Vector3(...draw.study));
      camera.lookAt(target);
      camera.fov = 45;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    entry.update(context, metadata);

    if (debug.post) {
      ensureComposer(width, height);
      if (ink) {
        const { color, dir, strength } = scene.userData.shaft;
        ink.uniforms.beam.value.set(color).multiplyScalar(strength);
        ink.uniforms.direction.value = dir;
        ink.updateField(scene, camera, t);
      }
      const mood = scene.userData.v47Mood;
      bloom.strength = scene.userData.blackStar
        ? 0.16 + 0.04 * scene.userData.blackStar.drive
        : mood === 'bleached'
          ? 0.22
          : mood === 'fever'
            ? 0.19
            : 0.13;
      renderPass.scene = scene;
      gtao.scene = scene;
      depthCamera.copy(camera, false);
      depthCamera.layers.set(0);
      const lensShot = which === 'corridor' ? { mode: 'world' } : shot;
      if (dofPass)
        updateDofPass(dofPass, { which, scene, camera, shot: lensShot, cityInk, enabled: debug.dof });
      // Refined 35mm anime-film shallow focus so portraits float naturally over architectural depth
      if (dofPass?.enabled) dofPass.uniforms.maxBlur.value *= shot?.mode === 'portrait' ? 0.56 : 0.34;
      lens(scene, camera);
      composer.render();
    } else {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }

    draw.info = {
      position: camera.position.toArray(),
      target: entry.focus,
      anchor: metadata.subject?.position.toArray(),
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
    };
    draw.characterLight = scene.userData.characterLight;
    if (scene.userData.star) {
      const star = scene.userData.star.clone().project(camera);
      const distance = -scene.userData.star.clone().applyMatrix4(camera.matrixWorldInverse).z;
      const radius = (540 * camera.projectionMatrix.elements[5] * scene.userData.blackStar.radius) / distance;
      draw.limb = [(1 + star.x) * 960, (1 - star.y) * 540, radius];
      draw.info.limb = draw.limb;
      if (Math.abs(star.x) <= 1 && Math.abs(star.y) <= 1 && Math.abs(star.z) <= 1) {
        draw.star = [(1 + star.x) * 960, (1 - star.y) * 540];
      }
    }
    const actor = scene.userData.subject;
    if (actor?.position && Number.isFinite(actor.height)) {
      const foot = actor.position.clone().project(camera);
      const head = actor.position
        .clone()
        .add(new THREE.Vector3(0, actor.height, 0))
        .project(camera);
      draw.subject = {
        x: (1 + foot.x) * 960,
        y: (1 - foot.y) * 540,
        height: (head.y - foot.y) * 540,
        depth: foot.z,
      };
    }
    c.drawImage(canvas, 0, 0, 1920, 1080);
    return true;
  }

  draw.prepare = prepare;
  draw.gradeFor = (which) => {
    const id = roomId(which);
    const d = design(id);
    const mood = v47MoodFor(id, d.hot, d.palette);
    return `v47-${mood}`;
  };
  return draw;
}
