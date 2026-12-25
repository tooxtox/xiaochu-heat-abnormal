import * as T from 'three';
import { DIVE_START, DIVE_END, IMPACT_BEAT } from './v25_impact.mjs';

const smooth = T.MathUtils.smoothstep;
// Preserve all six cuts. Follow the advancing rupture with progressively lower lenses.
const angles = [
  [7, 8.4, 17],
  [-6, 6.3, 15],
  [3, 4.5, 12],
  [-4.8, 4.9, 11],
  [2.7, 3.7, 10],
  [0.35, 3.1, 9],
];
export function horizonTrack({ camera, shot, t }) {
  const [x, y, z] = angles[T.MathUtils.clamp(shot.id - 4114, 0, 5)];
  const elapsed = t - DIVE_START;
  const p = smooth(t, DIVE_START, DIVE_END);
  const recoil = Math.max(0, t - IMPACT_BEAT);
  const kick = Math.sin(recoil * 35) * Math.exp(-recoil * 9);
  camera.position.set(x * 0.86, y + 0.28 * kick, z + 6.2 - 2.05 * elapsed);
  camera.lookAt(-x * 0.24, 8.3 + 1.2 * p, -47);
  camera.fov = 53 + 7 * p;
  camera.updateProjectionMatrix();
  return { userData: {} };
}

// Clip each cell by perpendicular bisectors. The same edges meet exactly until the
// fracture reaches them, after which the exposed basalt walls rotate with their own plate.
function cut(poly, [x, z], [u, v]) {
  const side = ([a, b]) => (a - (x + u) * 0.5) * (u - x) + (b - (z + v) * 0.5) * (v - z);
  const next = [];
  for (let j = 0; j < poly.length; j++) {
    const a = poly[j],
      b = poly[(j + 1) % poly.length],
      da = side(a),
      db = side(b);
    if (da <= 0) next.push(a);
    if (da > 0 !== db > 0) {
      const s = da / (da - db);
      next.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]);
    }
  }
  return next;
}

export function unmoor(scene) {
  let seed = 31337;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const centres = [];
  for (let row = 0; row < 29; row++)
    for (let j = 0; j < 14; j++) {
      centres.push([-20 + ((j + 0.06 + rand() * 0.88) * 40) / 14, 7 - (row + 0.06 + rand() * 0.88) * 2.75]);
    }
  const positions = [],
    batch = [],
    shades = [];
  for (const centre of centres) {
    const [x, z] = centre;
    let polygon = [
      [-20, -73],
      [20, -73],
      [20, 7],
      [-20, 7],
    ];
    for (const b of centres)
      if (b !== centre && Math.abs(x - b[0]) < 10 && Math.abs(z - b[1]) < 10)
        polygon = cut(polygon, centre, b);
    const variation = rand(),
      depth = 0.5 + rand() * 1.55;
    const time = 0.05 + Math.max(0, z + 51) * 0.019 + 0.003 * Math.abs(x) + rand() * 0.15;
    const at = ([a, b], height, scale = 1) => [(a - x) * scale, height, (b - z) * scale];
    function face(a, b, c, light) {
      for (const point of [a, b, c]) {
        positions.push(...point);
        batch.push(x, z, time, variation);
        shades.push(light);
      }
    }
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i],
        b = polygon[(i + 1) % polygon.length];
      const a1 = at(a, 0, 0.97),
        b1 = at(b, 0, 0.97),
        a2 = at(a, -0.08),
        b2 = at(b, -0.08);
      const a3 = at(a, -depth, 0.84),
        b3 = at(b, -depth, 0.84);
      face([0, 0, 0], b1, a1, 1);
      face(a1, b1, a2, 2);
      face(a2, b1, b2, 2);
      const side = 0.15 + rand() * 0.43;
      face(a2, b2, a3, side);
      face(a3, b2, b3, side);
      face(a3, b3, [0, -depth, 0], 0.07);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('plate', new T.Float32BufferAttribute(batch, 4));
  geo.setAttribute('faceLight', new T.Float32BufferAttribute(shades, 1));
  const clock = { value: 0 };
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { clock },
      side: T.DoubleSide,
      vertexShader: `attribute vec4 plate;attribute float faceLight;
      uniform float clock;varying vec2 road;varying vec4 shade;
      mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
      void main(){
        float t=clock-plate.z,s=plate.w;
        road=position.xz+plate.xy;
        float age=max(0.,t),p=smoothstep(.0,.71+s*.48,age);
        float lift=pow(p,1.65);
        vec3 v=position;
        v.xz*=1.-.068*smoothstep(-.14,.15,t);
        v.yz=rot(p*(2.1+4.*s))*v.yz;
        v.xy=rot(p*(s-.44)*10.)*v.xy;
        vec3 cell=vec3(plate.x,.06,plate.y);
        cell.y+=p*(1.+s*4.)+sin(p*3.14)*s*5.;
        cell.x+=sin(p*3.14)*(s-.5)*11.;
        cell=mix(cell,vec3(0.,23.,-87.),lift);
        shade=vec4(faceLight,s,exp(-abs(t+.022)*8.),p);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v+cell,1.);
      }`,
      fragmentShader: `varying vec2 road; varying vec4 shade;
      void main(){
        float x=abs(road.x),y=road.y;
        float hash=fract(sin(dot(floor(road*22.),vec2(17.345,81.37)))*1074.2);
        float marking=(1.-smoothstep(.052,.086,abs(x-3.84)))+
          (1.-smoothstep(.082,.125,x))*step(.43,fract(y*.19));
        float brass=step(4.,x)*step(.963,fract(y/6.));
        vec3 asphalt=mix(vec3(.044,.025,.037),vec3(.082,.049,.051),step(4.,x));
        vec3 light=asphalt*(.62+.51*hash+.35*shade.y)+vec3(.44,.23,.083)*(marking+brass);
        float edge=step(1.5,shade.x);
        vec3 face=mix(light*shade.x,vec3(.08,.03,.019),edge);
        face+=vec3(1.,.174,.027)*((3.6*shade.z+1.29*shade.w)*edge+shade.z*.13+shade.w*.095*shade.y);
        gl_FragColor=vec4(face,1.);
      }`,
    }),
  );
  mesh.layers.set(1);
  mesh.frustumCulled = false;
  mesh.name = 'Fracture front • Voronoi asphalt';
  scene.add(mesh);
  // Shale torn off the plate edges updrafts into a narrowing spiral. Keep these
  // bright flecks legible against the black core until the last frame of the shot.
  const splinters = [],
    flights = [];
  for (let i = 0; i < 980; i++) {
    const a = rand() * 6.283,
      length = 0.035 + rand() ** 3 * 0.63;
    const start = rand() * 1.36;
    const attr = [a, start, rand(), rand()];
    for (const [dx, dy] of [
      [-0.4, -1],
      [0.36, -0.42],
      [0.12, 1],
    ]) {
      splinters.push(dx * length, dy * length, 0);
      flights.push(...attr);
    }
  }
  const dust = new T.BufferGeometry();
  dust.setAttribute('position', new T.Float32BufferAttribute(splinters, 3));
  dust.setAttribute('flight', new T.Float32BufferAttribute(flights, 4));
  const stream = new T.Mesh(
    dust,
    new T.ShaderMaterial({
      uniforms: { clock },
      side: T.DoubleSide,
      vertexShader: `uniform float clock;attribute vec4 flight;varying float tint;
    void main(){
      float p=clamp((clock-flight.y)/(.8+.75*flight.w),0.,1.);
      float a=flight.x+2.8*p*p;
      float r=(4.+19.*flight.z)*(1.-.77*p*p);
      float z=-53.+flight.y*39.;
      vec3 centre=vec3(cos(a)*r,2.+(1.+sin(a))*r*.72,mix(z,-73.,p*p));
      centre.y=mix(.0,centre.y,smoothstep(0.,.48,p))+9.*p;
      float turn=a+5.*p;
      vec3 v=position*(1.-smoothstep(.78,1.,p))*smoothstep(0.,.16,p);
      v.xy=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*v.xy;
      tint=fract(flight.w*17.)*(1.25-.45*p);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(centre+v,1.);
    }`,
      fragmentShader: `varying float tint;
      void main(){gl_FragColor=vec4(mix(vec3(.055,.009,.012),vec3(2.2,.39,.043),tint*tint*tint),1.);}`,
    }),
  );
  stream.layers.set(1);
  stream.frustumCulled = false;
  scene.add(stream);
  // Pull the buildings along the same advancing front.
  const drift = [],
    centre = new T.Vector3(0, 23, -87);
  for (const o of scene.children) {
    if (o.isLOD) {
      const base = o.position.clone();
      drift.push((t) => {
        const p = smooth(t, 0.28 + 0.012 * (base.z + 64), 1.95 + 0.012 * (base.z + 64));
        o.position.copy(base).lerp(centre, p * p);
        o.rotation.z = Math.sign(base.x) * p * 0.92;
      });
    }
  }
  return (t) => {
    clock.value = t - DIVE_START;
    for (const move of drift) move(clock.value);
  };
}
