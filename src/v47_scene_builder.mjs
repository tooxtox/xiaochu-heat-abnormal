// V47 Architectural Film Lighting & Scene Builder.
// Reuses V45's 35 modeled venues, camera choreography, Voronoi tide, and Black Star trajectories
// while re-lighting every venue in the 熱異常公式曲绘 × 25時夜色 visual system.
import * as T from 'three';
import { batch } from './v45_asset_loader.mjs';
import { environmentFor } from './v43_kit_3d.mjs';
import { v47Materials, v47MoodFor } from './v47_materials.mjs';
import { v47Weather, corridorPhase } from './v47_weather.mjs';
import { layout, design, roomId } from './v45_sets.mjs';
import { blackStar, bindDamage } from './v45_blackstar.mjs';
import { extendSets } from './v62_sets.mjs';
import { createStation } from './v62_station.mjs';
import { unmoor } from './v45_tide.mjs';

const waters = new Set([9, 16, 19, 20, 23, 27, 31, 33]);

// Reflective dark-ink / silver-mirror / scorched-ember water (zero cartoon blue stripes)
function v47Water(scene, style, id, v62) {
  const mood = v47MoodFor(id, style.hot, style.palette);
  const cfg = {
    bleached: { color: '#cfc9be', deep: '#46413d', sun: '#faf6ee' },
    fever: { color: '#78281c', deep: '#140909', sun: '#f5b07c' },
    eclipse: { color: '#222836', deep: '#07080d', sun: '#d4dae6' },
    nocturne: { color: '#333b4a', deep: '#0c0f16', sun: '#d6dde8' },
    epilogue: { color: '#242b38', deep: '#080a10', sun: '#c2ccd8' },
  }[mood];

  const material = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      color: { value: new T.Color(cfg.color) },
      deep: { value: new T.Color(cfg.deep) },
      sun: { value: new T.Color(cfg.sun) },
    },
    vertexShader: `varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `varying vec3 wp;uniform float time;uniform vec3 color,deep,sun;
   void main(){
    vec3 v=normalize(cameraPosition-wp);
    vec2 p=wp.xz;
    float r1=sin(p.y*2.8+time*.95+sin(p.x*1.3))*.5+sin(p.y*9.5+sin(p.x*3.4+.65*time)+time*.4)*.28;
    float fres=pow(clamp(1.-abs(v.y),0.,1.),1.8);
    float glint=smoothstep(.46,.76,r1)*pow(max(0.,1.-abs(v.x-.12)),3.5);
    vec3 c=mix(deep,color,fres*.72+smoothstep(-.2,.55,r1)*.18);
    c=mix(c,sun,glint*.55);
    gl_FragColor=vec4(mix(c,color*.86,smoothstep(42.,126.,distance(cameraPosition,wp))),1.);
   }`,
  });
  const surface = new T.Mesh(new T.PlaneGeometry(v62 ? 660 : 220, v62 ? 640 : 200), material);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, id === 27 ? -6 : -0.48, -38);
  scene.add(surface);
  return (t) => (material.uniforms.time.value = t);
}

// Disciplined atmospheric 3-point architectural lighting matching Niigo 2DMV & iyowa artbook palettes
function v47Light(scene, renderer, style) {
  const { id, hot, palette, from, focus } = style;
  const mood = v47MoodFor(id, hot, palette);
  const cfg = {
    bleached: {
      fog: '#dad4c8',
      top: '#bdb6a9',
      key: '#f5efe2',
      accent: '#d94826',
      envInt: 0.42,
      sunInt: 2.15,
      rimInt: 0.62,
      hemiInt: 0.96,
      fogScale: 0.46,
      charLight: { key: '#FAF3E6', bounce: '#CFC6B8', shadow: '#453F3A' },
    },
    fever: {
      fog: '#521e17',
      top: '#16090a',
      key: '#f5b07a',
      accent: '#e03c1e',
      envInt: 0.34,
      sunInt: 3.1,
      rimInt: 1.35,
      hemiInt: 0.72,
      fogScale: 0.86,
      charLight: { key: '#F5B58A', bounce: '#D64224', shadow: '#241111' },
    },
    eclipse: {
      fog: '#191d27',
      top: '#07080d',
      key: '#cdd5e4',
      accent: '#d64527',
      envInt: 0.24,
      sunInt: 2.0,
      rimInt: 0.78,
      hemiInt: 0.50,
      fogScale: 0.92,
      charLight: { key: '#D2DAE6', bounce: '#8A3B34', shadow: '#12151E' },
    },
    nocturne: {
      fog: id === 2 ? '#232834' : palette === 'server' ? '#171f27' : '#2a303c',
      top: '#0a0c13',
      key: '#d8dfe9',
      accent: '#98bab2',
      envInt: 0.28,
      sunInt: id === 2 ? 2.1 : 2.35,
      rimInt: 0.68,
      hemiInt: 0.60,
      fogScale: 0.90,
      charLight: { key: '#DCE4EC', bounce: '#7A9696', shadow: '#161A24' },
    },
    epilogue: {
      fog: '#1c212c',
      top: '#07090e',
      key: '#c6cfd9',
      accent: '#96b4ae',
      envInt: 0.24,
      sunInt: 1.9,
      rimInt: 0.58,
      hemiInt: 0.48,
      fogScale: 0.92,
      charLight: { key: '#CBD4DE', bounce: '#78928E', shadow: '#11151E' },
    },
  }[mood];

  scene.fog = new T.FogExp2(cfg.fog, style.density * cfg.fogScale);
  scene.background = new T.Color(cfg.fog);
  scene.environment = environmentFor(renderer, {
    sky: cfg.top,
    horizon: cfg.fog,
    key: cfg.key,
    rim: cfg.accent,
    rimStrength: mood === 'fever' ? 0.95 : 0.65,
  });
  scene.environmentIntensity = cfg.envInt;

  const sun = new T.DirectionalLight(cfg.key, cfg.sunInt);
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
  sun.shadow.radius = 2.0;

  const rim = new T.DirectionalLight(cfg.accent, cfg.rimInt);
  rim.position.set(-from[0], 5, 17);
  const pulse = new T.PointLight(cfg.accent, 36, 18, 2);
  pulse.position.fromArray(focus);
  pulse.position.z += 3;

  scene.add(sun, sun.target, rim, pulse, new T.HemisphereLight(cfg.key, cfg.top, cfg.hemiInt));

  scene.userData.v47Mood = mood;
  scene.userData.characterLight = {
    ...cfg.charLight,
    sourceX: from[0] > 0 ? 1450 : 465,
  };
  return pulse;
}

export function buildV47(which, renderer, library, v62 = false) {
  const id = roomId(which);
  const scene = new T.Scene();
  const placements = new Map();
  const updates = [];
  const style = design(id);
  const mood = v47MoodFor(id, style.hot, style.palette);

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
    v62,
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

  v47Materials(scene, style);
  if (v62) extendSets(scene, id);
  if (v62 && ['relay',13,21,22].includes(id)) updates.push(createStation(scene,library,id));
  scene.userData.hot = mood === 'fever';
  const pulse = v47Light(scene, renderer, style);
  const ambient = scene.environmentIntensity;
  updates.push(v47Weather(scene, shell, style));
  if (waters.has(id)) updates.push(v47Water(scene, style, id, v62));
  const star = blackStar(scene, style, v62);

  const d = style.distance;
  scene.userData.shaft = {
    color: mood === 'bleached' ? '#f7f1e4' : mood === 'fever' ? '#e85828' : '#c2ccd8',
    dir: style.from[0] > 0 ? 1 : -1,
    strength: mood === 'bleached' ? 0.18 : [1, 3, 11, 17, 21, 28].includes(id) ? 0.095 : 0.04,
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
      pulse.intensity = (id === 28 ? 64 : id === 2 ? 0 : mood === 'fever' ? 12 : 5) * (1 + hit * 0.45);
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
