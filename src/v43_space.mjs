// V43 空间工厂：在 V17 的时间求值基础上换成 PBR 渲染——阴影、环境反射、
// GTAO 环境遮蔽、Bloom、色调映射，并按成片分辨率原生渲染（不再放大）。
// 画面只由歌曲时间决定：同一时刻重复渲染得到同一张图。
import * as THREE from '../node_modules/three/build/three.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { corridor, starExit } from './v17_space.mjs';
import { upgradeScene } from './v43_upgrade_3d.mjs';
import { createDofPass, updateDofPass } from './v44_dof.mjs';
import { lightingFor, releaseShadows } from './v46_lighting.mjs';
import { createInkPass } from './v45_ink.mjs';
import { previewVersion } from './edition.mjs';

const TAU = Math.PI * 2;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const noise = i => (Math.sin(i * 91.713 + 7.51) * 18189.67) % 1 * .5 + .5;

const MUSIC_VARIANTS = [
  { onset: 0, energy: 0, beat: 0, kick: 0, low: 0 },
  { onset: 1, energy: 1, beat: 1, kick: 1, low: 1 },
];

function instanceChecksum(mesh) {
  const array = mesh.instanceMatrix.array;
  let sum = 0;
  for (let i = 0; i < array.length; i += 7) sum += array[i] * (1 + (i % 13));
  return sum;
}

export function drawV43SpaceFactory(rooms = {}, { dressScene = null, shots = [], detail = true, dof = false } = {}) {
  const params = new URLSearchParams(location.search);
  const debug = {
    post: params.get('post') !== '0',
    lighting: previewVersion(params) === '46' && params.get('lighting') !== '0',
    ink: Number(previewVersion(params)) >= 45 && params.get('ink') !== '0',
    upgrade: params.get('upgrade') !== '0',
    bevel: params.get('bevel') !== '0',
    env: params.get('env') !== '0',
    shadows: params.get('shadows') !== '0',
    dof: dof && params.get('dof') !== '0',
  };
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: false, antialias: false });
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, .12, 260);

  let inkPass = null, composer = null, renderPass = null, gtao = null, dofPass = null, bloom = null, composerWidth = 0, composerHeight = 0;

  function ensureComposer(width, height) {
    if (composer && composerWidth === width && composerHeight === height) return;
    if (composer) {
      composer.renderTarget1.dispose();
      composer.renderTarget2.dispose();
      gtao?.dispose?.();
      inkPass?.dispose();
      dofPass?.dispose?.();
    }
    const target = new THREE.WebGLRenderTarget(width, height, { samples: 4, type: THREE.HalfFloatType });
    composer = new EffectComposer(renderer, target);
    renderPass = new RenderPass(new THREE.Scene(), camera);
    composer.addPass(renderPass);
    gtao = new GTAOPass(new THREE.Scene(), camera, width, height);
    gtao.updateGtaoMaterial({ radius: 0.85, distanceExponent: 1.4, thickness: 1.4, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1.5, rings: 2, samples: 12 });
    gtao.blendIntensity = 1;
    composer.addPass(gtao);
    if (debug.ink) {
      inkPass = createInkPass(gtao.depthTexture, camera);
      composer.addPass(inkPass);
    }
    if (debug.dof) {
      dofPass = createDofPass(gtao.depthTexture, width, height);
      composer.addPass(dofPass);
    } else {
      dofPass = null;
    }
    bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.42, 0.6, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.setSize(width, height);
    if (dofPass) dofPass.uniforms.resolution.value.set(width, height);
    composerWidth = width;
    composerHeight = height;
  }

  function buildRoom(which) {
    if (rooms[which]) return rooms[which]();
    if (which === 'corridor') {
      const room = corridor(detail);
      return ({ t, shot, music, camera }) => {
        const progress = clamp((t - shot.start) / (shot.end - shot.start), 0, 1);
        const direction = shot.id % 2 ? 1 : -1;
        room.focal.rotation.z = t * .10;
        const close = shot.mode === 'portrait';
        const x = direction * (close ? 2.66 : 1.55) + Math.sin(t * .62) * .28;
        camera.position.set(x, 1.96 + Math.sin(t * .49) * .24, (close ? 4 : 11) - progress * (close ? 3.1 : 8.7));
        camera.lookAt(-x * .35, 2.12 + (music.onset || 0) * .06, -34);
        return room.scene;
      };
    }
    if (which === 'star') {
      const room = starExit();
      return ({ t, shot, music, camera }) => {
        const progress = clamp((t - shot.start) / (shot.end - shot.start), 0, 1);
        const direction = shot.id % 2 ? 1 : -1;
        const sweep = (progress - .5) * direction;
        camera.position.set(5.3 + sweep * 7 + Math.sin(t * .31) * 2, 2.2 + sweep * 2.5, 12 - progress * 7);
        camera.lookAt(-2.3 + sweep * 3, 3, -41);
        room.disc.rotation.set(1.22 + Math.sin(t * .34) * .10, 0, -.22 + Math.sin(t * .56) * .16);
        room.halo.material.uniforms.charge.value = music.onset || 0;
        room.rubble.children.forEach((piece, i) => {
          const phase = (t * (.035 + i * .002) + noise(i * 13.1)) % 1;
          const a = noise(i * 3.1) * TAU + t * (i % 2 ? -.09 : .14);
          const radius = 4.4 + noise(i * 7.4) * 18;
          piece.position.set(2 + Math.cos(a) * radius, 3.8 + Math.sin(a) * radius * .51, -38 + phase * 41);
          piece.rotation.set(a, t * .2 + i, a * .7);
        });
        return room.scene;
      };
    }
    return null;
  }

  // 在多个时间、多种音乐强度和同场地的不同镜头下各求值一次，
  // 找出真正会动的对象；只有静止对象才会被合并烘焙。
  function sampleDynamic(update, base, cue) {
    const dynamic = new Set();
    const seen = new Map();
    const objects = new Map();
    const start = cue ? cue.start : base.t - 4, end = cue ? cue.end : base.t + 4;
    const times = [0, .2, .4, .6, .8, 1].map(p => start + (end - start) * p);
    const shotList = [base.shot];
    if (cue && shots.length) {
      for (const shot of shots) {
        if (shotList.length >= 3) break;
        if ((shot.end ?? Infinity) > cue.start && shot.start < cue.end && !shotList.includes(shot)) shotList.push(shot);
      }
    }
    for (const shot of shotList) {
      for (const variant of MUSIC_VARIANTS) {
        for (const time of times) {
          let scene;
          try {
            scene = update({ t: time, shot, music: { ...base.music, ...variant }, camera, sceneCue: cue, cityInk: base.cityInk });
          } catch { continue; }
          if (!scene) continue;
          scene.updateMatrixWorld(true);
          scene.traverse(object => {
            const signature = [
              object.position.x, object.position.y, object.position.z,
              object.quaternion.x, object.quaternion.y, object.quaternion.z, object.quaternion.w,
              object.scale.x, object.scale.y, object.scale.z, object.visible ? 1 : 0,
              object.isInstancedMesh ? instanceChecksum(object) : 0,
            ].join(',');
            const previous = seen.get(object.uuid);
            if (previous !== undefined && previous !== signature) dynamic.add(object.uuid);
            seen.set(object.uuid, signature);
            objects.set(object.uuid, object);
          });
        }
      }
    }
    for (const uuid of [...dynamic]) {
      const object = objects.get(uuid);
      object?.traverse(child => dynamic.add(child.uuid));
    }
    return dynamic;
  }

  const cache = new Map();
  let lastLitScene = null;

  function draw(c, which, t, shot, music, sceneCue = null, cityInk = null) {
    draw.subject = null;
    draw.star = null;
    draw.characterLight = null;
    let entry = cache.get(which);
    if (!entry) {
      const update = buildRoom(which);
      if (!update) return false;
      entry = { update, upgraded: false };
      cache.set(which, entry);
    }
    camera.up.set(0, 1, 0);
    if (camera.fov !== 45) { camera.fov = 45; camera.updateProjectionMatrix(); }
    const scale = Math.hypot(c.getTransform().a, c.getTransform().b);
    const height = clamp(Math.round(1080 * scale), 270, 1080);
    const width = Math.round(height * 16 / 9);
    if (canvas.width !== width || canvas.height !== height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const context = { t, shot, music, camera, sceneCue, cityInk };
    let scene = entry.update(context);
    if (!scene) return false;
    if (debug.lighting && scene !== lastLitScene) {
      if (lastLitScene) releaseShadows(lastLitScene);
      lastLitScene = scene;
    }
    dressScene?.(scene, { which, t, sceneCue, music });
    if (!entry.upgraded) {
      entry.upgraded = true;
      const dynamic = sampleDynamic(entry.update, context, sceneCue);
      scene = entry.update(context) ?? scene;
      dressScene?.(scene, { which, t, sceneCue, music });
      if (debug.upgrade) upgradeScene(scene, { renderer, dynamic, look: debug.lighting ? lightingFor(which) : null, bevel: debug.bevel, env: debug.env, shadows: debug.shadows });
    }
    if (debug.post) {
      ensureComposer(width, height);
      renderPass.scene = scene;
      gtao.scene = scene;
      if (dofPass) updateDofPass(dofPass, { which, scene, camera, shot, cityInk, plazaFocus: debug.lighting && which === 'impact', enabled: debug.dof });
      composer.render();
    } else {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }

    draw.characterLight = scene.userData.characterLight;
    if (scene.userData.star) {
      const star = scene.userData.star.clone().project(camera);
      if (Math.abs(star.x) <= 1 && Math.abs(star.y) <= 1 && Math.abs(star.z) <= 1) {
        draw.star = [(1 + star.x) * 960, (1 - star.y) * 540];
      }
    }
    const actor = scene.userData.subject;
    if (actor?.position && Number.isFinite(actor.height)) {
      const foot = actor.position.clone().project(camera);
      const head = actor.position.clone().add(new THREE.Vector3(0, actor.height, 0)).project(camera);
      draw.subject = { x: (1 + foot.x) * 960, y: (1 - foot.y) * 540, height: (head.y - foot.y) * 540, depth: foot.z };
    }
    c.drawImage(canvas, 0, 0, 1920, 1080);
    return true;
  }
  return draw;
}
