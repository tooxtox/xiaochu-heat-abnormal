import * as T from 'three';
import { DIVE_START, IMPACT_BEAT } from './v25_impact.mjs';

const smooth = T.MathUtils.smoothstep;
const V = T.Vector3;
const tau = 2 * Math.PI;
const radii = { 10: 9.2, 14: 7.3, 20: 6.4, 24: 13, 25: 10, 26: 8, 27: 11, 29: 13.7, 31: 17, 32: 12 };

// Travel starts before contact. All structural animation and lighting use the same contact times.
// Seconds on the song clock, world contact point, affected structure, radius of the damage.
export const strikes = {
  10: [
    [63.462875, -20, 10, -33, 'tower', 9],
    [64.597875, 20, 7, -23, 'tower', 8],
    [65.564875, 3.87, 1, -18, 'rail', 4],
    [66.470875, -3.87, 1, -12, 'rail', 4],
  ],
  14: [
    [86.34, -3.87, 1, -24, 'rail', 4],
    [87.302875, 3.87, 1, -18, 'rail', 5],
    [88.94, -3.87, 1, -12, 'rail', 4],
  ],
  20: [
    [129.16, -3.13, 1, -27, 'rail', 4],
    [130.144875, -10.87, 1, -21, 'rail', 5],
    [131.243875, -3.13, 1, -15, 'rail', 5],
    [132.31, -10.87, 1, -9, 'rail', 4],
  ],
  24: [
    [195.1, 18, 9, -27, 'tower', 10],
    [196.36, -18, 10, -37, 'tower', 10],
    [197.64, 6, 6, -18, 'truss', 6],
    [198.53, -2, 6, -6, 'truss', 5],
  ],
  25: [
    [200.25, 13, 4, -22, 'window', 6],
    [201.43, -13, 5, -18, 'window', 6],
    [202.65, 13, 4, -10, 'window', 7],
    [203.7, -13, 5, -6, 'window', 6],
  ],
  26: [
    [205.61, -19, 7, -20, 'tower', 10],
    [206.69, 19, 6, -36, 'tower', 10],
    [207.31, 7.87, 1, -16, 'rail', 4],
    [208.77, -7.87, 1, -10, 'rail', 5],
  ],
  27: [
    [210.43, -6, 2, -19, 'deck', 7],
    [211.06, 6, 2, -25, 'deck', 7],
    [211.77, 19, 6, -29, 'tower', 11],
  ],
  29: [
    [215.84, 11, 13, -15, 'tower', 9],
    [216.68, -2, 10, -33, 'tower', 11],
    [217.89, -11, 9, -12, 'tower', 9],
    [219.28, 4.5, 5, -19, 'catenary', 6],
  ],
  31: [
    [226.12, -7, 4, -17, 'vent', 6],
    [226.76, 7, 5, -24, 'vent', 7],
    [227.42, -7, 5, -31, 'vent', 7],
    [228.12, 7, 5, -38, 'vent', 8],
    [228.87, -7, 5, -59, 'vent', 7],
  ],
  32: [
    [230.14, -16, 12, -50, 'tower', 11],
    [230.63, 16, 12, -50, 'tower', 11],
    [IMPACT_BEAT, 0, 0.14, -38, 'ground', 27],
  ],
};
const onset = {
  10: [62.452875, 62.955875, 63.462875, 64.058875, 64.597875, 65.080875, 65.564875, 66.083875],
  20: [128.580875, 129.158875, 129.656875, 130.144875, 130.724875, 131.243875, 131.707875, 132.308875],
};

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
    new T.SphereGeometry(1, 80, 48),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 norm,eye;void main(){
 vec4 m=modelViewMatrix*vec4(position,1.);norm=normalMatrix*normal;eye=-m.xyz;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec3 norm,eye;uniform vec3 ember;uniform float force;
 void main(){float facing=max(0.,dot(normalize(norm),normalize(eye)));
 float rim=exp(-facing*9.);
 gl_FragColor=vec4(vec3(.0007,.00022,.0017)+ember*rim*(.37+force*.2),1.);}`,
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
   gl_FragColor=vec4(col*(.75+.55*pulse),1.);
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
  scene.add(root);
  return { root, corona, disk };
}

// A single batch of unequal tapered rays in the plane normal to the line of sight.
function needles(parent, uniforms, id) {
  const coords = [],
    params = [],
    random01 = random(45000 + id);
  for (let i = 0; i < 128; i++) {
    const a = (tau * (i + random01() * 0.92)) / 128;
    const length = 0.19 + random01() ** 2 * 2.86 + (i % 11 === 0 ? 2.2 : 0);
    const width = 0.003 + random01() ** 3 * 0.017;
    const seed = random01();
    for (const [u, v] of [
      [0, -1],
      [0, 1],
      [1, 1],
      [1, 1],
      [1, -1],
      [0, -1],
    ]) {
      coords.push(u, v, 0);
      params.push(a, length, width, seed);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute('ray', new T.Float32BufferAttribute(params, 4));
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 ray;uniform float clock,force;varying vec3 streak;
   void main(){
    float a=ray.x+.025*sin(clock*.83+ray.w*26.);
    vec2 d=vec2(cos(a),sin(a));
    float s=fract(clock*(.35+ray.w*.4)+ray.w*43.);
    float gate=sin(3.14159*s);
    float r=1.02+.37*s*s+position.x*ray.y*(.48+.78*force)*(.62+.54*s);
    vec2 p=d*r+vec2(-d.y,d.x)*position.y*mix(ray.z*(1.+force),.00085,position.x);
    streak=vec3(position.x,position.y,gate*(.25+.75*ray.w));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.);
   }`,
      fragmentShader: `varying vec3 streak;uniform vec3 white,ember;uniform float force;
   void main(){
     float edge=1.-abs(streak.y);
     gl_FragColor=vec4((ember*.83+white*pow(edge,4.)*.54)*(.53+force)*streak.z*(1.-streak.x),1.);
   }`,
    }),
  );
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  parent.add(mesh);
}

// Physical contact beam. A travelling tip reaches the structure first, then a short afterglow retreats.
function discharge(scene, uniforms) {
  const parts = [],
    index = [];
  for (let j = 0; j < 7; j++) {
    const start = parts.length / 3;
    for (let i = 0; i <= 52; i++) {
      const a = start + i * 2;
      parts.push(i / 52, -1, j, i / 52, 1, j);
      if (i < 52) index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(parts, 3));
  g.setIndex(index);
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    depthWrite: false,
    vertexShader: `uniform vec3 source,dest;uniform float clock,travel,tail,width;varying vec3 val;
   void main(){
    float u=mix(tail,travel,position.x),k=position.z;
    vec3 axis=dest-source;
    vec3 side=normalize(cross(axis,cameraPosition-source));
    float wave=sin(3.141593*u);
    float track=sin(u*14.+k*3.14-clock*11.);
    float w=width*(.58+.92*wave);
    float noise=sin(26.*u+k*45.+clock*6.)*.26+sin(71.*u+k+clock*12.)*.15;
    float delta=wave*(noise*(.28+k*.53)+sin(4.*u+k*2.)*k*.66);
    float spread=(k<.5?1.:.14);
    if(k>2.5){
      float offset=(k==3.||k==4.?1.9:3.4);
      delta=offset*w*wave*(track+noise*.26);
      spread=.115;
      if(k==5.||k==6.){
        delta=sign(k-5.5)*w*wave*(2.32+noise*1.63);
        spread=.08;
      }
    }
    vec3 p=source+u*axis+side*(delta+w*position.y*spread);
    if(k==3.||k==4.)p+=normalize(cross(side,axis))*wave*w*2.*cos(u*14.+k*3.14-clock*11.);
    val=vec3(position.x,position.y,k);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
    fragmentShader: `uniform vec3 ember,white;uniform float amp;varying vec3 val;
   void main(){
     float d=abs(val.y);
     vec3 rgb=mix(ember*1.4,white*2.75,1.-smoothstep(.04,.30,d));
     rgb=mix(rgb,vec3(.012,.001,.009),smoothstep(.47,.71,d));
     if(val.z>2.5)rgb=val.z>4.5?ember*.94:white*1.1;
     gl_FragColor=vec4(rgb,amp*(1.-smoothstep(.66,1.,d))*(val.z==0.?1.:.81));
   }`,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  return mesh;
}

// An impacted mesh has its own pivot. The same time query works when scrubbing backwards.
export function bindDamage(id, placements, scene, batchOne, updates) {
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
    });
  }
  if (pending.length)
    updates.push((t) => {
      for (const f of pending) f(t);
    });
}

// One draw per active blast. Each tetrahedral splinter rotates about its own centre and follows
// a gravity arc. The leading front overtakes the slower, heavier fragments.
function rupture(scene, event, uniforms, id) {
  const [time, x, y, z, kind, size] = event;
  const ground = kind === 'ground',
    rand = random(Math.round(time * 1000));
  const vertices = [],
    flight = [],
    spin = [],
    tints = [];
  const count = ground ? 445 : 154;
  for (let j = 0; j < count; j++) {
    const a = tau * rand(),
      speed = (0.42 + 0.82 * rand()) * size * (ground ? 2.6 : 1.32);
    const vel = [
      Math.cos(a) * speed,
      (rand() * 0.94 + 0.29) * size * (ground ? 2.5 : 1.46),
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
   float t=min(1.,age*${ground ? '3.9' : '1.95'});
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
      (ground || kind === 'rail' || kind === 'truss' || kind === 'deck') &&
      age >= 0 &&
      age < (kind === 'deck' ? 0.19 : 3.5);
    if (!front.visible) return;
    front.scale.setScalar(size * (0.08 + Math.pow(age, 0.72) * 2.33));
    front.quaternion.copy(camera.quaternion);
  };
}

export function blackStar(scene, style) {
  const { id, hot } = style;
  if (!strikes[id]) return null;
  const u = {
    clock: { value: 0 },
    force: { value: 0 },
    white: { value: new T.Color(hot ? '#ffdfab' : '#fff4ef').multiplyScalar(1.67) },
    ember: { value: new T.Color(hot ? '#ff3707' : '#ff1638').multiplyScalar(1.85) },
    source: { value: new V() },
    dest: { value: new V() },
    travel: { value: 0 },
    tail: { value: 0 },
    amp: { value: 0 },
    width: { value: 0 },
  };
  const body = eclipse(scene, u);
  needles(body.root, u, id);
  const beam = discharge(scene, u);
  const aperture = luminous(
    new T.PlaneGeometry(2, 2),
    u,
    `
   uniform float amp;
   void main(){
     vec2 p=coord*2.-1.;float r=length(p),a=atan(p.y,p.x);
     float flare=pow(max(0.,1.-abs(p.y*15.)),4.)*(1.-abs(p.x));
     float arc=exp(-abs(r-.56)*66.)*step(.12,fract(a*1.91-clock*1.15));
     gl_FragColor=vec4((white*(arc+flare*2.)+ember*exp(-3.6*r))*amp,1.);
   }`,
  );
  scene.add(aperture);
  const blasts = strikes[id].map((e) => rupture(scene, e, u, id));
  const torch = new T.PointLight(0xff5120, 0, 26, 2);
  scene.add(torch);
  const axis = new V(),
    towards = new V();
  const position = body.root.position;
  scene.userData.blackStar = { position };
  return (t, camera, metadata, hit, cue, study) => {
    const impact = t - IMPACT_BEAT;
    const dive = smooth(t, DIVE_START, IMPACT_BEAT);
    let radius = radii[id];
    if (id === 10) position.set(1.65, 11.6, -47);
    else if (id === 14) position.set(10, 17, -66);
    else if (id === 32) {
      const f = Math.pow(T.MathUtils.clamp((t - DIVE_START) / (IMPACT_BEAT - DIVE_START), 0, 1), 1.7);
      radius = 12.6 - 5.5 * f;
      position.set(-13 * (1 - f), radius + 25 * (1 - f), -38 - 39 * (1 - f));
      radius *= Math.max(0.012, 1 - Math.max(0, impact) * 7.5);
      // Keep contact and the pressure front in frame on the low, final cut.
      if (!study) camera.lookAt(position.x * 0.66, position.y * 0.71 + 2.6 - 3.4 * dive, position.z);
      camera.updateMatrixWorld();
    } else {
      position.copy(metadata.star);
      if (id === 31) radius = 16.4 + (3.88 * (t - cue.start)) / (cue.end - cue.start) + 0.46 * hit;
      if (id === 20) position.y += 3.2;
      if (id === 24) position.y += 5.5;
      if (id === 25) position.y += 4;
      if (id === 31) position.x += 6;
      if (id === 27) position.y += 3;
      if (id === 29) position.x += 9;
    }
    const visible = id !== 32 || impact < 0.132;
    body.root.visible = visible;
    scene.userData.star = visible ? position : null;
    let drive =
      0.14 + 0.28 * hit + (onset[id] || []).reduce((a, b) => a + Math.exp(-Math.abs(t - b) * 14) * 0.51, 0);
    beam.visible = false;
    torch.intensity = 0;
    let active = null;
    for (const e of strikes[id]) {
      const [time, x, y, z, kind, size] = e,
        age = t - time;
      if (age >= -0.37 && age < 0.39) drive += 0.65 * Math.exp(-Math.abs(age + 0.13) * 6);
      if (age >= -0.28 && age < 0.32 && kind !== 'ground') {
        active = e;
        u.dest.value.set(x, y, z);
        u.travel.value = smooth(age, -0.28, -0.015);
        u.tail.value = smooth(age, 0.105, 0.32);
        u.amp.value = smooth(age, -0.28, -0.16) * (1 - smooth(age, 0.024, 0.31));
        u.width.value = (hot ? 0.52 : 0.37) * (0.52 + 0.7 * u.amp.value);
        beam.visible = true;
      }
      if (age >= -0.075 && age < 0.6) {
        torch.intensity =
          (kind === 'ground' ? 7000 : size * size * 7) *
          smooth(age, -0.075, 0) *
          Math.exp(-Math.max(0, age) * 5.2);
        torch.position.set(x, y + 0.76, z + 0.47);
      }
    }
    drive = Math.min(1.5, drive + (id === 32 ? dive * 0.64 : 0));
    u.force.value = drive;
    u.clock.value = t;
    radius *= 1 - 0.023 * drive;
    body.root.scale.setScalar(radius);
    body.root.lookAt(camera.position);
    body.disk.rotation.set(1.27 + 0.071 * Math.sin(t * 0.82), -0.15, -0.29 + 0.07 * drive);
    aperture.visible = beam.visible;
    if (active) {
      towards.copy(camera.position).sub(position).normalize();
      axis.copy(u.dest.value).sub(position).projectOnPlane(towards).normalize();
      u.source.value.copy(position).addScaledVector(axis, radius * 1.02);
      aperture.position.copy(u.source.value).lerp(u.dest.value, Math.min(0.84, u.travel.value));
      aperture.lookAt(position);
      aperture.scale.setScalar((hot ? 3.8 : 2.74) * (0.36 + 0.67 * u.amp.value));
    }
    for (const fn of blasts) fn(t, camera);
    Object.assign(scene.userData.blackStar, { radius, drive, active: active?.[0] ?? null });
  };
}

// Fold lensing into the existing output transform, after bloom. Only deflect distant light.
// Buildings and debris nearer than the photosphere remain in front of it.
export function horizonLens(output, depthTexture) {
  const focus = new T.Vector4(),
    pulse = new T.Vector2();
  Object.assign(output.uniforms, {
    eclipse: { value: focus },
    lens: { value: pulse },
    starDepth: { value: depthTexture },
  });
  output.material.fragmentShader = output.material.fragmentShader
    .replace(
      'uniform sampler2D tDiffuse;',
      `uniform sampler2D tDiffuse,starDepth;
    uniform vec4 eclipse;
    uniform vec2 lens;`,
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
          vec2 bend=(d*.083+vec2(d.y,-d.x)*.073)*(1.+lens.x)*w/axis;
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
    pulse.set(star.drive, 0);
  };
}
