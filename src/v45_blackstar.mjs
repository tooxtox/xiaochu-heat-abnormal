import * as T from 'three';
import { strikes, onset } from './v45_release.mjs';
export { strikes } from './v45_release.mjs';
import { createDischarge } from './v45_radiation.mjs';
import { skies, streamers } from './v45_orbits.mjs';
import { DIVE_START, IMPACT_BEAT } from './v25_impact.mjs';

const smooth = T.MathUtils.smoothstep;
const V = T.Vector3;
const tau = 2 * Math.PI;
function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// A true opaque photosphere cuts off the far half of the luminous orbit.
// All translucent surfaces respect the scene depth without writing false silhouettes into GTAO.
const vertex = `varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const field = `
 varying vec2 coord;
 uniform float clock,force;
 uniform vec3 ember,white;
 float h(float p){return fract(sin(mod(p,631.)*47.9)*1275.32);}
 float n(float x){float a=floor(x);return mix(h(a),h(a+1.),smoothstep(0.,1.,fract(x)));}
`;
function luminous(geo, uniforms, fragment) {
  const m = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: field + fragment,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
    }),
  );
  m.layers.set(1);
  return m;
}

function eclipse(scene, uniforms) {
  const root = new T.Group();
  const core = new T.Mesh(
    new T.SphereGeometry(1, 128, 80),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 norm,eye;void main(){
 vec4 m=modelViewMatrix*vec4(position,1.);norm=normalMatrix*normal;eye=-m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 norm,eye;uniform vec3 ember;uniform float force,clock;
 void main(){float facing=max(0.,dot(normalize(norm),normalize(eye)));
 float rim=exp(-facing*9.);
 vec3 unit=normalize(norm);
 float a=atan(unit.y,unit.x)+clock*.143;
 float roll=sin(11.*a+19.*facing+1.5*sin(a*6.+clock*.36));
 float dusk=pow(1.-facing,1.8)*(.64+.36*roll);
 float seam=exp(-abs(facing-.39-.034*sin(a*3.+clock*.14)-.02*roll)*145.);
 gl_FragColor=vec4(vec3(.001,.00036,.0023)+ember*(rim*(.36+force*.14)+.018*dusk+.008*seam),1.);}`,
    }),
  );
  const corona = luminous(
    new T.PlaneGeometry(6, 6),
    uniforms,
    `
 void main(){
   vec2 p=(coord-.5)*6.;
   float r=length(p);
   if(r<.98||r>2.98)discard;
   float a=atan(p.y,p.x);
   float s=(a/6.2831853+.5);
   float d=max(0.,r-1.);
   float plume=n(s*83.+clock*.92+sin(a*9.-clock)*1.4);
   float fb=.50*plume+.30*n(s*186.+d*4.-clock*1.3)+.2*n(s*462.+clock*2.);
   float pulse=.67+.33*cos(a*2.7+clock*.6);
   float fall=exp(-d*(3.6+8.*(1.-fb)));
   float cusp=exp(-abs(d-.023-.026*fb)*96.);
   float filament=pow(fb,3.)*5.5*exp(-d*3.7);
   vec3 col=ember*(fall*(.55+filament+force*.66)+.12*exp(-d*2.5))+
       white*(cusp*(.65+fb*1.1)+exp(-d*38.)*.52);
   gl_FragColor=vec4(col*(.56+.32*pulse),1.);
 }`,
  );
  const disk = luminous(
    new T.PlaneGeometry(4.8, 4.8),
    uniforms,
    `
 void main(){
   vec2 p=(coord-.5)*4.8;
   float r=length(p);if(r<1.045||r>2.3)discard;
   float a=atan(p.y,p.x)-clock*(.2+.52/(r*r));
   float arc=sin(5.*a+21.*r)*.3+.7;
   float d=r-1.08-.026*sin(a*3.);
   float grain=n(d*64.+.76*cos(a*6.));
   float ring=exp(-abs(d-.11)*46.)+.38*exp(-abs(d-.39)*139.);
   float dust=pow(grain,4.)*exp(-d*3.)*(.62+.38*sin(a*15.+11.*d));
   vec3 light=ember*(dust*1.63+.14*exp(-d*4.))+white*ring*(.53+.3*force);
   gl_FragColor=vec4(light*arc*(1.-smoothstep(.77,1.13,d)),1.);
 }`,
  );
  root.add(core, corona, disk);
  streamers(root, uniforms);
  scene.add(root);
  return { root, corona, disk };
}

// An impacted mesh has its own pivot. The same time query works when scrubbing backwards.
export function bindDamage(id, placements, scene, batchOne, updates, v62 = false) {
  const pending = [];
  for (const [time, x, y, z, kind] of strikes[id] || []) {
    if (kind === 'ground') continue;
    let best = Infinity,
      chosen;
    for (const key of kind === 'tower' ? ['tenement', 'shear'] : [kind]) {
      const list = placements.get(key);
      if (!list) continue;
      for (const m of list) {
        const e = m.elements,
          dist = Math.hypot(x - e[12], z - e[14]);
        if (dist < best) {
          chosen = { key, m, list };
          best = dist;
        }
      }
    }
    if (!chosen || best > 10) throw Error('Missing target ' + id + ' ' + kind + ' ' + time);
    const { key, m, list } = chosen;
    list.splice(list.indexOf(m), 1);
    if (!list.length) placements.delete(key);
    const pivot = new T.Group();
    const base = new V().setFromMatrixPosition(m);
    const side = Math.sign(base.x) || 1;
    const tower = kind === 'tower',
      bridge = kind === 'deck';
    const mount = m.clone().setPosition(0, 0, 0);
    batchOne(pivot, key, mount);
    scene.add(pivot);
    pending.push((t) => {
      const age = Math.max(0, t - time);
      const u = smooth(age, 0, tower ? 1.15 : 0.75);
      const collapse = tower ? Math.pow(u, 1.42) : u;
      pivot.position.copy(base);
      pivot.rotation.set(0.0, 0.0, 0.0);
      pivot.rotation.z = side * (tower ? 0.51 : bridge ? -0.46 : 1.22) * collapse;
      pivot.rotation.x = (tower ? 0.18 : bridge ? -0.62 : 0.25) * collapse;
      pivot.position.x += side * (tower ? 1.4 : bridge ? 0.39 : 1.8) * u;
      pivot.position.y +=
        Math.sin(u * Math.PI) * (bridge ? 0.24 : 0.46) - (tower ? 7.6 : bridge ? 9 : 1.48) * collapse;
      pivot.position.z += (tower ? 1.86 : 1.32) * u;
      if (v62 && id === 31 && kind === 'vent') {
        // Yield outwards at the mounting foot. The caps shear towards the
        // running lane, leaving the central two metres clear for the camera.
        pivot.rotation.z = side * .55 * collapse;
        pivot.position.x += side * .78 * collapse;
        pivot.position.y -= 2.47 * collapse;
      }
      if (id === 32) {
        const swallowed = smooth(t, time + 0.09, IMPACT_BEAT + 0.27);
        pivot.position.lerp(new V(0, 23, -87), swallowed * swallowed);
        pivot.rotation.z -= side * swallowed;
      }
    });
  }
  if (pending.length)
    updates.push((t) => {
      for (const f of pending) f(t);
    });
}

// One draw per active blast. Each tetrahedral splinter rotates about its own centre and follows
// a gravity arc. The leading front overtakes the slower, heavier fragments.
function rupture(scene, event, uniforms, id, v62) {
  const [time, x, y, z, kind, size] = event;
  const rand = random(Math.round(time * 1000));
  const vertices = [],
    flight = [],
    spin = [],
    tints = [];
  const count = 154;
  for (let j = 0; j < count; j++) {
    const a = tau * rand(),
      speed = (0.42 + 0.82 * rand()) * size * 1.32;
    const vel = [
      Math.cos(a) * speed,
      (rand() * 0.94 + 0.29) * size * 1.46,
      Math.sin(a) * speed + size * 0.23,
    ];
    const delay = rand() * 0.095;
    const l = size * (0.014 + 0.107 * rand() ** 3),
      w = l * (0.12 + rand() * 0.45);
    const tri = [
      [0.15 * l, l * 0.61, 0],
      [-w, -l * 0.33, w * 0.33],
      [w, -l * 0.48, 0],
      [0, -l * 0.16, -w],
    ];
    const phase = rand() * tau,
      omega = (rand() - 0.5) * 22;
    const light = rand();
    for (const [f, face] of [
      [0.9, [0, 1, 2]],
      [0.48, [0, 2, 3]],
      [0.23, [0, 3, 1]],
      [0.72, [1, 3, 2]],
    ]) {
      for (const k of face) {
        vertices.push(...tri[k]);
        flight.push(...vel, delay);
        spin.push(phase, omega);
        tints.push(f, light);
      }
    }
  }
  const geo = new T.BufferGeometry();
  for (const [key, data, n] of [
    ['position', vertices, 3],
    ['flight', flight, 4],
    ['spin', spin, 2],
    ['tint', tints, 2],
  ]) {
    geo.setAttribute(key, new T.Float32BufferAttribute(data, n));
  }
  const u = {
    ...uniforms,
    age: { value: 0 },
    scale: { value: size },
    floorY: { value: (id === 27 ? -6 : id === 20 ? -0.45 : 0) - y },
  };
  const chips = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: u,
      side: T.DoubleSide,
      vertexShader: `attribute vec4 flight;attribute vec2 spin,tint;
    uniform float age,floorY;varying vec2 color;
    mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
    void main(){
     float t=max(age-flight.w,0.);
     vec3 p=position*smoothstep(0.,.045,t)*(1.-smoothstep(1.,1.72,t));
     float a=spin.x+spin.y*t;
     p.xy=rot(a)*p.xy;p.xz=rot(a*.7)*p.xz;
     vec3 d=t*flight.xyz;d.y-=11.4*t*t;
     d.y=max(floorY,d.y);
     ${v62?'p*=smoothstep(.76,2.15,length((modelViewMatrix*vec4(d,1.)).xyz));':''}
     color=tint;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p+d,1.);
    }`,
      fragmentShader: `uniform vec3 white,ember;uniform float age;varying vec2 color;
   void main(){
     vec3 c=mix(vec3(.014,.01,.022),vec3(.14,.082,.058),color.x);
     c+=color.x*mix(ember,white,step(.93,color.y))*(step(.67,color.y)*2.+.13)*exp(-age*2.);
     gl_FragColor=vec4(c,1.);
   }`,
    }),
  );
  chips.position.set(x, y, z);
  chips.frustumCulled = false;
  chips.layers.set(1);
  scene.add(chips);
  const front = luminous(
    new T.PlaneGeometry(2, 2),
    u,
    `
 uniform float age;
 void main(){
   vec2 p=coord*2.-1.;float a=atan(p.y,p.x),d=length(p);
   float grain=n(a*13.+age*2.)*.55+.45*n(a*51.);
   float rim=abs(d-.79-.09*grain);
   float ring=exp(-rim*99.)+.14*exp(-rim*17.);
   float fan=pow(grain,7.)*(1.-smoothstep(.27,.91,d));
   float heat=exp(-d*4.3-age*5.);
   vec3 col=white*(ring*.74+heat*1.2)+ember*(fan*2.+heat*1.8+.46*ring);
   gl_FragColor=vec4(col*exp(-age*5.2),1.);
 }`,
  );
  front.position.set(x, y, z);
  front.renderOrder = 5;
  scene.add(front);
  // A second, horizontal pressure front propagates through the pavement/water.
  const cracks = luminous(
    new T.PlaneGeometry(size * 3.8, size * 3.8),
    u,
    `
 uniform float age;
 void main(){
   vec2 p=coord*2.-1.;float a=atan(p.y,p.x),r=length(p);
   float t=min(1.,age*1.95);
   if(r>t)discard;
   float a1=(a+3.142)*3.1831+.16*n(r*36.+floor(a*3.));
   float cut=abs(fract(a1)-.5)*r;
   float brush=smoothstep(.13,.85,n(floor(a1)*2.1+1.));
   float line=1.-smoothstep(.0008,.006,cut);
   float shock=exp(-abs(r-t+.029)*100.)*(1.-smoothstep(.67,.98,t));
   vec3 hot=mix(white,ember,smoothstep(.0,.32,age));
   gl_FragColor=vec4(hot*(line*brush*(1.-smoothstep(.26,1.,r))*1.82+shock)*exp(-age*.61),1.);
 }`,
  );
  cracks.position.set(x, id === 20 ? -0.425 : id === 24 ? 5.07 : id === 27 ? 2.04 : 0.143, z);
  cracks.rotation.x = -Math.PI / 2;
  scene.add(cracks);
  return (t, camera) => {
    const age = t - time;
    u.age.value = Math.max(0, age);
    chips.visible = age >= 0 && age < 1.85;
    front.visible = age >= 0 && age < 0.58;
    // Never project a detached floor mark across the water or a falling span.
    cracks.visible =
      (kind === 'rail' || kind === 'truss' || kind === 'deck') &&
      age >= 0 &&
      age < (kind === 'deck' ? 0.19 : 3.5);
    if (!front.visible) return;
    front.scale.setScalar(size * (0.08 + Math.pow(age, 0.72) * 2.33));
    front.quaternion.copy(camera.quaternion);
  };
}

export function blackStar(scene, style, v62 = false) {
  const { id, hot } = style;
  if (!skies[id]) return null;
  const u = {
    clock: { value: 0 },
    force: { value: 0 },
    white: { value: new T.Color(hot ? '#ffdfab' : '#fff4ef').multiplyScalar(1.67) },
    ember: { value: new T.Color(hot ? '#ff3707' : '#ff1638').multiplyScalar(1.85) },
  };
  const body = eclipse(scene, u);
  const discharge = createDischarge(scene, skies[id][3]);
  const events = strikes[id] ?? [];
  const blasts = events.filter((e) => e[4] !== 'ground').map((e) => rupture(scene, e, u, id, v62));
  if (id === 33) {
    u.ember.value.set('#6d85ad').multiplyScalar(0.46);
    u.white.value.set('#acbfd9').multiplyScalar(0.74);
  }
  const torch = new T.PointLight(0xff5120, 0, 26, 2);
  scene.add(torch);
  const position = body.root.position;
  scene.userData.blackStar = { position };
  return (t, camera, metadata, hit, cue, study, ink) => {
    const [x, y, z, r] = skies[id];
    const tide = smooth(t, DIVE_START, IMPACT_BEAT + 0.32);
    const advance = smooth(t, cue.start, cue.end);
    let radius = r * (1 + 0.07 * advance);
    position.set(x, y, z);
    if (id === 31) radius = r + 4 * advance;
    if (id === 32) radius = r + 20 * tide;
    if (id === 33) position.y += 6 * advance;
    scene.userData.star = position;
    // Follow the lower limb rather than following a projectile. Keep the original
    // camera baseline and shot rhythm, lifting the gaze only where the skyline needs air.
    if (!study && id !== 32) {
      const sight = position.clone().project(camera);
      const limit = id === 33 ? 1.2 : 0.37;
      const excess = Math.max(0, sight.y - limit);
      const tangent = Math.tan((camera.fov * Math.PI) / 360);
      const lift = Math.atan(sight.y * tangent) - Math.atan((sight.y - excess) * tangent);
      camera.rotateX(lift);
      camera.updateMatrixWorld();
    }
    let drive =
      0.14 + 0.28 * hit + (onset[id] || []).reduce((a, b) => a + Math.exp(-Math.abs(t - b) * 14) * 0.51, 0);
    torch.intensity = 0;
    let active = null;
    for (const e of events) {
      const [time, x, y, z, kind, size] = e,
        age = t - time;
      if (age >= -0.37 && age < 0.39) drive += 0.65 * Math.exp(-Math.abs(age + 0.13) * 6);
      if (age >= -0.28 && age < 0.32 && kind !== 'ground') {
        active = e;
      }
      if (age >= -0.075 && age < 0.6) {
        torch.intensity =
          (kind === 'ground' ? 0 : size * size * 3.3) *
          smooth(age, -0.075, 0) *
          Math.exp(-Math.max(0, age) * 5.2);
        torch.position.set(x, y + 0.76, z + 0.47);
      }
    }
    drive = Math.min(1.5, drive + (id === 32 ? tide * 0.64 : 0));
    u.force.value = drive;
    u.clock.value = t;
    if (id !== 32) radius *= 1 + 0.004 * Math.sin(t * 1.08);
    const weather = discharge(ink, camera, position, radius);
    body.root.scale.setScalar(radius);
    body.root.lookAt(camera.position);
    body.disk.rotation.set(1.33 + 0.091 * Math.sin(t * 0.82), -0.15, -0.29 + 0.07 * drive);
    body.corona.rotation.z = 0.054 * t;
    // Perspective enlarges the silhouette of a sphere relative to its equatorial plane.
    // Tangency keeps the corona on the visible edge as the angle subtended by the star grows.
    const angular = radius / Math.max(radius * 1.01, position.distanceTo(camera.position));
    body.corona.scale.setScalar(1 / Math.sqrt(1 - angular * angular));
    body.disk.scale.setScalar(1 + 0.38 * angular * angular);
    for (const fn of blasts) fn(t, camera);
    Object.assign(scene.userData.blackStar, { radius, drive, weather, active: active?.[0] ?? null });
  };
}

// Fold lensing into the existing output transform, after bloom. Only deflect distant light.
// Buildings and debris nearer than the photosphere remain in front of it.
export function horizonLens(output, depthTexture) {
  const focus = new T.Vector4(),
    pulse = { value: 0 };
  Object.assign(output.uniforms, {
    eclipse: { value: focus },
    lens: pulse,
    starDepth: { value: depthTexture },
  });
  output.material.fragmentShader = output.material.fragmentShader
    .replace(
      'uniform sampler2D tDiffuse;',
      `uniform sampler2D tDiffuse,starDepth;
    uniform vec4 eclipse;
    uniform float lens;`,
    )
    .replace(
      'gl_FragColor = texture2D( tDiffuse, vUv );',
      `
    gl_FragColor = texture2D(tDiffuse,vUv);
    if(eclipse.z>.001){
      vec2 axis=vec2(1.7777778,1.);
      vec2 d=(vUv-eclipse.xy)*axis;
      float r=length(d)/eclipse.z;
      if(r<2.1){
        float z=.12/(1.-texture2D(starDepth,vUv).x*.99953846);
        float pass=smoothstep(eclipse.w*.93,eclipse.w,z);
        float w=smoothstep(1.,1.22,r)*(1.-smoothstep(1.22,2.1,r))*pass;
        if(w>.0001){
          vec2 bend=(d*.062+vec2(d.y,-d.x)*.048)*(1.+.41*lens)*w/axis;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(tDiffuse,vUv-bend).rgb,.79);
          gl_FragColor.r=mix(gl_FragColor.r,texture2D(tDiffuse,vUv-bend*1.15).r,.62*w);
        }
        float hole=(1.-smoothstep(.72,1.01,r))*pass;
        float glow=smoothstep(.22,1.,max(gl_FragColor.r,gl_FragColor.g));
        gl_FragColor.rgb*=1.-.94*hole*(1.-glow);
      }

    }
  `,
    );
  const p = new V();
  return (scene, camera) => {
    const star = scene.userData.blackStar;
    if (!star || !scene.userData.star) {
      focus.z = 0;
      return;
    }
    p.copy(star.position).applyMatrix4(camera.matrixWorldInverse);
    const distance = -p.z;
    p.applyMatrix4(camera.projectionMatrix);
    focus.set(
      p.x * 0.5 + 0.5,
      p.y * 0.5 + 0.5,
      (0.5 * camera.projectionMatrix.elements[5] * star.radius) / distance,
      distance - star.radius,
    );
    pulse.value = star.drive;
  };
}
