// V46 Pop-Anime Lighting & Scene Builder.
// Reuses V45's 35 modeled venues, camera paths, damage choreography, Voronoi tide, and Black Star trajectories
// while replacing the rendering style with crisp avant-garde Vocaloid pop-anime cel shading & bold ink outlines.
import * as T from 'three';
import { batch } from './v45_asset_loader.mjs';
import { environmentFor } from './v43_kit_3d.mjs';
import { v46PopMaterials } from './v46_materials.mjs';
import { v46Weather, corridorPhase } from './v46_weather.mjs';
import { layout, design, roomId } from './v45_sets.mjs';
import { blackStar, bindDamage } from './v45_blackstar.mjs';
import { unmoor } from './v45_tide.mjs';

const waters = new Set([9, 16, 19, 20, 23, 27, 31, 33]);

// Crisp cel-stepped graphic anime water with paper-white graphic wave bands
function popWater(scene, style, id) {
  const hot = style.hot;
  const night = style.palette === 'night';
  const material = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      color: { value: new T.Color(hot ? '#e6334d' : night ? '#264d84' : '#4078b4') },
      deep: { value: new T.Color(hot ? '#1d0b22' : night ? '#0a122a' : '#111c3a') },
      sun: { value: new T.Color(hot ? '#fff0d4' : night ? '#7cefd0' : '#96f6d4') },
    },
    vertexShader: `varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `varying vec3 wp;uniform float time;uniform vec3 color,deep,sun;
   void main(){
    vec3 v=normalize(cameraPosition-wp);
    vec2 p=wp.xz;
    float ripple=sin(p.y*2.6+time*1.1+sin(p.x*1.4))*.5+sin(p.y*8.+sin(p.x*3.2+.8*time)+time*.45)*.32;
    float band=smoothstep(.15,.22,ripple);
    float glint=step(.58,ripple)*pow(max(0.,1.-abs(v.x-.12)),3.);
    vec3 c=mix(deep,color,smoothstep(.25,.65,1.-abs(v.y))*.65+band*.35);
    c=mix(c,sun,glint*.82);
    gl_FragColor=vec4(mix(c,color*.82,smoothstep(44.,126.,distance(cameraPosition,wp))),1.);
   }`,
  });
  const surface = new T.Mesh(new T.PlaneGeometry(220, 200), material);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, id === 27 ? -6 : -0.48, -38);
  scene.add(surface);
  return (t) => (material.uniforms.time.value = t);
}

// High-contrast clean anime directional + rim lighting (respects night/server/cold/hot moods!)
function v46Light(scene, renderer, style) {
  const { id, hot, palette, from, focus } = style;
  const memory = id === 15;
  const night = !hot && palette === 'night';
  const server = !hot && palette === 'server';
  const fogHex = memory
    ? '#ffe2b8'
    : hot
      ? '#a8223a'
      : night
        ? '#1b2f58'
        : server
          ? '#16304c'
          : id === 2
            ? '#2a4d7c'
            : '#375c8e';
  const topHex = memory ? '#ffe6c0' : hot ? '#2c1030' : night ? '#0a122a' : server ? '#081529' : '#15254d';
  const keyHex = memory ? '#fff7e2' : hot ? '#ffbe8a' : night ? '#a8d6ff' : server ? '#98ecdf' : '#d2eeff';
  const accentHex = memory ? '#88f0c8' : hot ? '#ff3350' : '#6cf5c8';

  scene.fog = new T.FogExp2(fogHex, style.density * (memory ? 0.62 : 0.76));
  scene.background = new T.Color(fogHex);
  scene.environment = environmentFor(renderer, {
    sky: topHex,
    horizon: fogHex,
    key: keyHex,
    rim: accentHex,
    rimStrength: night || server ? 0.85 : 1.05,
  });
  scene.environmentIntensity = memory ? 0.68 : hot ? 0.42 : night || server ? 0.24 : 0.30;

  const sun = new T.DirectionalLight(
    keyHex,
    memory ? 4.2 : hot ? 3.5 : night ? 2.1 : server ? 2.0 : id === 2 ? 2.2 : 2.5,
  );
  sun.position.fromArray(from).add(new T.Vector3(...focus));
  sun.target.position.fromArray(focus);
  sun.castShadow = id !== 2;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 23, bottom: -23, near: 0.2, far: 110 });
  if ([1, 'relay', 3, 4, 5, 8, 9, 11, 13, 15, 16, 17, 18, 19, 22, 23, 28, 30, 33].includes(id)) {
    sun.shadow.autoUpdate = false;
    sun.shadow.needsUpdate = true;
  }
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.037;
  sun.shadow.bias = -0.00016;
  sun.shadow.radius = 1.6;

  const rim = new T.DirectionalLight(accentHex, hot ? 1.55 : night || server ? 0.88 : 0.95);
  rim.position.set(-from[0], 5, 17);
  const pulse = new T.PointLight(accentHex, 48, 18, 2);
  pulse.position.fromArray(focus);
  pulse.position.z += 3;

  scene.add(
    sun,
    sun.target,
    rim,
    pulse,
    new T.HemisphereLight(
      keyHex,
      topHex,
      memory ? 1.85 : hot ? 0.92 : night ? 0.56 : server ? 0.54 : id === 2 ? 0.68 : 0.78,
    ),
  );

  // Clean pop-anime character lighting table shared with relight.mjs
  scene.userData.characterLight = {
    key: memory ? '#FFF4D4' : hot ? '#FF9A7A' : '#A6F4D8',
    bounce: memory ? '#88E8C4' : hot ? '#FF3856' : '#58A8E8',
    shadow: memory ? '#8C4E5A' : hot ? '#260C2A' : '#152042',
    sourceX: from[0] > 0 ? 1450 : 465,
  };
  return pulse;
}

export function buildV46(which, renderer, library) {
  const id = roomId(which);
  const scene = new T.Scene();
  const placements = new Map();
  const updates = [];
  const style = design(id);

  function put(name, x, y, z, scale = 1, yaw = 0, pitch = 0, roll = 0) {
    if (!placements.has(name)) placements.set(name, []);
    const s = Array.isArray(scale) ? new T.Vector3(...scale) : new T.Vector3(scale, scale, scale);
    placements
      .get(name)
      .push(
        new T.Matrix4().compose(
          new T.Vector3(x, y, z),
          new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ')),
          s,
        ),
      );
  }
  function mobile(name, pos, size, fn) {
    const group = new T.Group();
    group.position.fromArray(pos);
    if (Array.isArray(size)) group.scale.fromArray(size);
    else group.scale.setScalar(size);
    batch(group, library, new Map([[name, [new T.Matrix4()]]]));
    scene.add(group);
    updates.push((t) => fn(group, t));
  }

  layout(id, put, mobile);
  bindDamage(
    id,
    placements,
    scene,
    (group, key, matrix) => batch(group, library, new Map([[key, [matrix]]])),
    updates,
  );

  for (const name of ['shear', 'tenement']) {
    const matrices = placements.get(name);
    if (!matrices) continue;
    for (const m of matrices) {
      const lod = new T.LOD();
      lod.position.setFromMatrixPosition(m);
      const local = m.clone().setPosition(0, 0, 0);
      for (const [model, threshold, sy] of [
        [name, 0, 1],
        ['skyline', 69, name === 'shear' ? 8 / 9 : 6 / 9],
      ]) {
        const group = new T.Group();
        batch(group, library, new Map([[model, [local.clone().scale(new T.Vector3(1, sy, 1))]]]));
        lod.addLevel(group, threshold, 0);
      }
      scene.add(lod);
    }
    placements.delete(name);
  }

  if (id === 32) {
    for (const key of ['plaza', 'slab', 'wreck', 'rupture']) {
      const list = placements.get(key);
      if (!list) continue;
      const group = new T.Group();
      batch(group, library, new Map([[key, list]]));
      scene.add(group);
      placements.delete(key);
      updates.push((t) => {
        const p = T.MathUtils.smoothstep(t, 230.1, 231.46);
        group.scale.setScalar(1 - 0.99 * p * p);
        group.position.set(0, 22 * p * p, -87 * p * p);
        group.rotation.z = 0.46 * p;
      });
    }
  }

  const shell = id === 2 ? new T.Group() : scene;
  batch(shell, library, placements);
  if (id === 2) scene.add(shell);
  if (id === 32) updates.push(unmoor(scene));

  v46PopMaterials(scene, style);
  scene.userData.hot = style.hot && id !== 15;
  const pulse = v46Light(scene, renderer, style);
  const ambient = scene.environmentIntensity;
  updates.push(v46Weather(scene, shell, style));
  if (waters.has(id)) updates.push(popWater(scene, style, id));
  const star = blackStar(scene, style);

  const d = style.distance;
  scene.userData.shaft = {
    color: id === 15 ? '#fff1cc' : style.hot ? '#ff5568' : '#8ef0d0',
    dir: style.from[0] > 0 ? 1 : -1,
    strength: id === 15 ? 0.24 : [1, 3, 11, 17, 21, 28].includes(id) ? 0.11 : 0.045,
  };
  const studies = {
    near: [0.17 * d, 0.12 * d, d],
    medium: [-0.38 * d, 0.25 * d, 1.84 * d],
    far: [0.55 * d, 0.68 * d, 3.2 * d],
  };

  return {
    scene,
    focus: style.focus,
    studies,
    update({ t, music, camera, sceneCue, study, cityInk }, metadata) {
      const hit = music.onset || 0;
      pulse.intensity = (id === 28 ? 80 : id === 2 ? 0 : style.hot ? 14 : 6) * (1 + hit * 0.5);
      if (id === 2) shell.position.z = corridorPhase(t, sceneCue) * 24;
      for (const fn of updates) fn(t, camera, sceneCue);
      if (id === 34) {
        const fade = 1 - 0.92 * T.MathUtils.smoothstep(t, 240.94, 241.56);
        scene.environmentIntensity = ambient * fade;
        scene.children.forEach((o) => {
          if (o.isLight && o !== pulse) {
            o.userData.base ??= o.intensity;
            o.intensity = o.userData.base * fade;
          }
        });
        pulse.intensity *= fade;
      }
      if (star) star(t, camera, metadata, hit, sceneCue, study, cityInk);
    },
  };
}
