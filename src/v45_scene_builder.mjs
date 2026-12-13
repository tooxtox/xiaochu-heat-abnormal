import * as T from 'three';
import { batch } from './v45_asset_loader.mjs';
import { light } from './v45_lighting.mjs';
import { weatherMaterials } from './v45_materials.mjs';
import { weather, corridorPhase } from './v45_weather.mjs';
import { layout, design, roomId } from './v45_sets.mjs';
import { createBlackStar } from './v18_city_3d.mjs';
import { DIVE_START, IMPACT_BEAT } from './v25_impact.mjs';

const radii = { 10: 10, 14: 6.8, 20: 6.4, 24: 13, 25: 10, 26: 8, 27: 11, 29: 13.7, 31: 17, 32: 12 };
const waters = new Set([9, 16, 19, 20, 23, 27, 31, 33]);
function water(scene, style, id) {
  const material = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      color: { value: new T.Color(style.haze) },
      deep: { value: new T.Color(style.top) },
      sun: { value: new T.Color(style.key) },
    },
    vertexShader: `varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `varying vec3 wp;uniform float time;uniform vec3 color,deep,sun;
   void main(){
    vec3 v=normalize(cameraPosition-wp);
    vec2 p=wp.xz;
    float ripple=sin(p.y*3.+time+sin(p.x*1.5))*.46+sin(p.y*9.+sin(p.x*3.4+.8*time)+time*.42)*.26+sin(p.y*18.+sin(p.x*6.)*2.)*.23;
    float k=smoothstep(.55,.78,ripple)*pow(max(0.,1.-abs(v.x-.14)),4.);
    vec3 c=mix(deep*.66,color*.85,pow(1.-abs(v.y),3.)+.091*ripple)+sun*.91*k;
    gl_FragColor=vec4(mix(c,color,smoothstep(38.,116.,distance(cameraPosition,wp))),1.);
   }`,
  });
  const surface = new T.Mesh(new T.PlaneGeometry(220, 200), material);
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(0, id === 27 ? -6 : -0.48, -38);
  scene.add(surface);
  return (t) => (material.uniforms.time.value = t);
}

export function build(which, renderer, library) {
  const id = roomId(which);
  const scene = new T.Scene(),
    placements = new Map(),
    updates = [];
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
  // Near buildings keep open storeys. Switch whole distant blocks to proxy geometry.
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
  const shell = id === 2 ? new T.Group() : scene;
  batch(shell, library, placements);
  if (id === 2) scene.add(shell);
  weatherMaterials(scene, style);
  scene.userData.hot = style.hot;
  const pulse = light(scene, renderer, style);
  const ambient = scene.environmentIntensity;
  updates.push(weather(scene, shell, style));
  if (waters.has(id)) updates.push(water(scene, style, id));
  const star = radii[id] ? createBlackStar(scene) : null;
  if (star) {
    star.corona.material.uniforms.tint.value.set(style.accent);
    star.tint.forEach((m, i) => m.color.set(i % 3 ? style.accent : style.key));
  }
  const d = style.distance;
  scene.userData.shaft = {
    color: style.key,
    dir: style.from[0] > 0 ? 1 : -1,
    strength: id === 15 ? 0.23 : [1, 3, 11, 17, 21, 28].includes(id) ? 0.092 : 0.035,
  };
  const studies = {
    near: [0.17 * d, 0.12 * d, d],
    medium: [-0.38 * d, 0.25 * d, 1.84 * d],
    far: [0.55 * d, 0.68 * d, 3.2 * d],
  };
  // Auxiliary study cameras keep clear of roofs, railings and staged foreground pieces.
  const views = {
    2: { far: [1.1, 1.6, 29] },
    relay: { far: [-6, 2.8, 14] },
    6: { near: [-3, 1.2, 5.6], far: [-2, 4, 25] },
    7: { near: [-3, 1.65, 5] },
    9: { near: [-5, 4.8, 12] },
    10: { near: [4, 2.1, 8] },
    12: { far: [-6, 6, 24] },
    14: { near: [-4, 2.3, 8] },
    17: { near: [-6, 3.5, 9] },
    19: { near: [-2, 2, 9] },
    22: { near: [3.5, 1.5, 6] },
    23: { near: [-4, 3.35, 10] },
    24: { far: [-6, 1.5, 38] },
    25: { near: [-6, 4, 10], medium: [0, 3.75, 19] },
    27: { near: [-4, 3, 8] },
    31: { near: [7, 2, 7], medium: [7, 6, 17], far: [6, 4, 42] },
    34: { near: [1, 7, 3], medium: [4, 7, 8], far: [0, 6.4, 16] },
  };
  Object.assign(studies, views[id]);
  if (id === 21) studies.far = [4, 4, 13];
  return {
    scene,
    focus: style.focus,
    studies,
    update({ t, music, camera, sceneCue }, metadata) {
      const hit = music.onset || 0;
      pulse.intensity = (id === 28 ? 83 : id === 2 ? 0 : style.hot ? 11 : 3) * (1 + hit * 0.47);
      if (id === 2) shell.position.z = corridorPhase(t, sceneCue) * 24;
      for (const fn of updates) fn(t, camera, sceneCue);
      if (id === 34) {
        const fade = 1 - 0.94 * T.MathUtils.smoothstep(t, 240.94, 241.56);
        scene.environmentIntensity = ambient * fade;
        scene.children.forEach((o) => {
          if (o.isLight && o !== pulse) {
            o.userData.base ??= o.intensity;
            o.intensity = o.userData.base * fade;
          }
        });
        pulse.intensity *= fade;
      }
      if (star) {
        let r = radii[id];
        star.object.visible = true;
        if (id === 32) {
          const u = T.MathUtils.clamp((t - DIVE_START) / (IMPACT_BEAT - DIVE_START), 0, 1) ** 1.7;
          r = 11.8 - 4.7 * u;
          star.object.position.set(-23 * (1 - u), r + 29 * (1 - u), -38 - 48 * (1 - u));
          r *= Math.max(0.12, 1 - Math.max(0, t - IMPACT_BEAT) * 8);
          star.object.visible = t < IMPACT_BEAT + 0.14;
          pulse.intensity = t < IMPACT_BEAT ? 55 * u ** 4 : 9800 * Math.exp(-(t - IMPACT_BEAT) * 8);
        } else if (id === 10) star.object.position.set(-4, 7, -47);
        else star.object.position.copy(metadata.star);
        if (id === 31)
          r = 16.4 + (3.88 * (t - sceneCue.start)) / (sceneCue.end - sceneCue.start) + hit * 0.46;
        star.object.scale.setScalar(r);
        star.disc.rotation.set(1.22 + Math.sin(t * 0.34) * 0.085, -0.17, -0.26 + 0.08 * hit);
        star.corona.quaternion.copy(camera.quaternion);
        star.corona.material.uniforms.heat.value = hit;
        scene.userData.star = star.object.visible ? star.object.position : null;
      }
    },
  };
}
