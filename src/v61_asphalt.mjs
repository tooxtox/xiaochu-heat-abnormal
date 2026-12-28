// V61 • The street splits along one persistent fault. The road paint belongs
// to each plate, the liquid subgrade is exposed only through actual gaps.
// Coordinates match dress(street) and the stone curbs in v58_detail.
import * as T from 'three';

const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => (n = clamp(n), n * n * (3 - 2 * n));
const rand = i => {
  const n = Math.sin(i * 127.19 + 14.734) * 43758.5453;
  return n - Math.floor(n);
};
const centerline = z => .16 - 1.18 * Math.cos(.42 * (z - 4.1)) + .22 * Math.sin(z * 1.63);
const halfWidth = 4.08, far = -62, near = 26;

// A Voronoi cell is the intersection of the half planes facing its seed.
// Joining neighbouring cells on opposite sides of the stress line gives a
// continuous jagged path that does not jump when the lens or the wave moves.
function plateCells() {
  const cells = [], edges = new Map();
  const corner = (x, z) => [Math.round(x * 1e4) / 1e4, Math.round(z * 1e4) / 1e4];
  for (let j = 0; j < 56; ++j) {
    for (let i = 0; i < 7; ++i) {
      const seed = 7 * j + i, x = ((i + .08 + .84 * rand(seed)) / 7 * 2 - 1) * halfWidth;
      const z = far + (near - far) * (j + .07 + .86 * rand(seed + 1000)) / 56;
      cells.push({ x, z, seed, sign: x < centerline(z) ? -1 : 1, edges: [] });
    }
  }
  for (const cell of cells) {
    const { x, z } = cell;
    let p = [[-halfWidth, far], [halfWidth, far], [halfWidth, near], [-halfWidth, near]];
    for (const c of cells) {
      if (c === cell || Math.abs(c.z - z) > 6) continue;
      const dx = c.x - x, dz = c.z - z, limit = .5 * (dx * (x + c.x) + dz * (z + c.z));
      const clipped = [];
      for (let i = 0; i < p.length; ++i) {
        const a = p[i], b = p[(i + 1) % p.length];
        const u = dx * a[0] + dz * a[1] - limit, v = dx * b[0] + dz * b[1] - limit;
        if (u <= 0) clipped.push(a);
        if ((u > 0) !== (v > 0)) {
          const t = u / (u - v);
          clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      }
      p = clipped;
    }
    for (let j = 0; j < p.length; ++j) {
      const a = corner(...p[j]), b = corner(...p[(j + 1) % p.length]);
      const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (!length) continue;
      const key = [String(a), String(b)].sort().join('/');
      if (!edges.has(key)) edges.set(key, { a, b, length, id: edges.size, cells: [] });
      const edge = edges.get(key);
      edge.cells.push(cell);
      cell.edges.push(edge);
    }
  }

  const ends = new Map(), vents = [];
  for (const edge of edges.values()) {
    const { a, b, cells: [p, q], id } = edge;
    edge.heat = !q ? 0 : p.sign !== q.sign ? 1 : .18 * rand(id) ** 2;
    for (const v of [a, b]) {
      const k = String(v);
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push(edge);
    }
  }
  // Fork only at shared junctions. Broken and intact material occupies the
  // same coordinates up to the moment the pressure front reaches each bay.
  for (const joint of ends.values()) {
    if (!joint.some(e => e.heat === 1)) continue;
    let edge = joint.find(e => e.heat < .20 && e.cells.length === 2);
    if (!edge || rand(edge.id + 123) < .44) continue;
    let v = joint === ends.get(String(edge.a)) ? edge.b : edge.a;
    let power = .52 + .31 * rand(edge.id + 22);
    for (let step = 0; step < 5 && edge; ++step) {
      edge.heat = power;
      const candidates = ends.get(String(v)).filter(e => e.heat < .20 && e.cells.length === 2);
      edge = candidates[Math.floor(rand(edge.id + 9) * candidates.length)];
      if (edge) v = String(v) === String(edge.a) ? edge.b : edge.a;
      power *= .74;
    }
  }
  for (const e of edges.values()) {
    const { a, b, length, id, heat } = e;
    const nx = (a[1] - b[1]) / length, nz = (b[0] - a[0]) / length;
    const count = Math.max(1, Math.ceil(length / (heat > .2 ? .16 : .36)));
    const scale = e.cells.length > 1 ? Math.min(.085, length * .12) : 0;
    e.path = [];
    for (let j = 0; j <= count; ++j) {
      const t = j / count, k = id * 37 + j, offset = (rand(k) - .5) * 2 * scale * Math.sin(Math.PI * t);
      const point = [a[0] + t * (b[0] - a[0]) + nx * offset, a[1] + t * (b[1] - a[1]) + nz * offset];
      e.path.push(point);
      if (j && heat > .35 && point[1] > -31) vents.push([...point, heat]);
    }
  }
  return { cells, vents };
}

function roadGeometry(cells) {
  const pos = [], frame = [], hinge = [], seam = [];
  const vertex = (p, y, d, strength, face) => {
    pos.push(p[0], y, p[1]);
    seam.push(d, strength, face);
  };
  for (const c of cells) {
    const { x, z, seed, sign, edges } = c;
    const strength = Math.max(...edges.map(e => e.heat));
    // Rotate each slab around a supporting edge. The main fracture lifts
    // inward, away from its seated outer rim. No cumulative physics state.
    const angle = (sign > 0 ? Math.PI : 0) + (rand(seed + 72) - .5) * 2.62;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    let min = 0, max = 0;
    for (const e of edges) for (const [a, b] of e.path) {
      const d = (a - x) * dx + (b - z) * dz;
      min = Math.min(min, d);
      max = Math.max(max, d);
    }
    const tip = (.17 + .42 * rand(seed + 793)) * (.38 + .62 * strength) / Math.max(.87, max - min);
    const centre = [x, z];
    for (const e of edges) {
      const { heat, path } = e;
      for (let j = 1; j < path.length; ++j) {
        const a = path[j - 1], b = path[j];
        vertex(centre, 0, .57, heat, 0);
        vertex(a, 0, 0, heat, 0);
        vertex(b, 0, 0, heat, 0);
        vertex(a, 0, 0, heat, 1);
        vertex(b, 0, 0, heat, 1);
        vertex(b, -.42, 0, heat, 1);
        vertex(b, -.42, 0, heat, 1);
        vertex(a, -.42, 0, heat, 1);
        vertex(a, 0, 0, heat, 1);
      }
    }
    while (frame.length / 4 < pos.length / 3) {
      frame.push(x, z, rand(seed + 101), sign * strength);
      hinge.push(dx, dz, min, tip);
    }
  }
  for (const k of [0, 1, 2, 1, 2, 3]) {
    const p = [k % 2 ? halfWidth : -halfWidth, k < 2 ? near : far];
    vertex(p, 0, 0, 1, 2);
    frame.push(0, 0, 0, 0);
    hinge.push(0, 0, 0, 0);
  }
  const geo = new T.BufferGeometry();
  for (const [name, attr, size] of [['position', pos, 3], ['frame', frame, 4], ['hinge', hinge, 4], ['seam', seam, 3]]) {
    geo.setAttribute(name, new T.Float32BufferAttribute(attr, size));
  }
  return geo;
}

const clocks = `
  uniform vec4 timing; // seconds, elapsed from release, transient, structural exposure
  uniform vec4 levels; // initial damage, new damage, residual heat, front heat
  float arrival(float z) { return max(.06, (z + 65.) * .0046); }
  float energy(float z) {
    float age = timing.y - arrival(z);
    float front = smoothstep(-.082,.052,age);
    return levels.z + front * levels.w * (.41 + .70 * exp(-max(0.,age)*1.42));
  }
`;

const roadVert = `
  ${clocks}
  attribute vec4 frame, hinge;
  attribute vec3 seam;
  varying vec3 surface, rest, meta;
  varying vec2 state;
  void main() {
    vec3 p = position;
    float age = timing.y - arrival(frame.y) - .074 * frame.z;
    float rise = smoothstep(0.,.17,age);
    float settle = smoothstep(.16,.67,age);
    float fracture = levels.x + levels.y*rise;
    float rebound = max(0.,sin(max(0.,age-.53)*15.)) * exp(-max(0.,age-.53)*10.) * .12;
    float shove = rise * (1. - settle + rebound) * levels.w;
    float theta = hinge.w * (fracture * .55 + shove);
    float cs = cos(theta), sn = sin(theta);
    vec2 local = position.xz - frame.xy;
    float lever = dot(local,hinge.xy) - hinge.z;
    p.y = lever*sn + position.y*cs + .042;
    p.xz += hinge.xy * ((cs-1.)*lever - position.y*sn);
    p.x += frame.w * abs(frame.w) * (fracture*.116 + shove*.061) * (.59 + .79*frame.z);
    p.xz -= local * (.012 + .046 * abs(frame.w)) * fracture;
    if (seam.z > 1.5) p.y = .028;
    surface = p;
    rest = position;
    meta = seam;
    state = vec2(fracture,frame.z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }
`;

const roadFrag = `
  ${clocks}
  varying vec3 surface, rest, meta;
  varying vec2 state;
  float hash(vec2 p) {
    vec3 h = fract(p.xyx*vec3(.1031,.11369,.13787));
    h += dot(h,h.yzx+19.19);
    return fract((h.x+h.y)*h.z);
  }
  float noise(vec2 p) {
    vec2 a = floor(p), b = fract(p); b = b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),
               mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
  }
  float strip(float d,float halfW) {
    float aa = max(.0001,.55*fwidth(d));
    return 1. - smoothstep(halfW-aa,halfW+aa,abs(d));
  }
  // Linear emission in the same render target as the city and the beam.
  vec3 fire(float e) {
    vec3 red = vec3(1.,.042,.002)*smoothstep(.04,.52,e);
    vec3 gold = mix(red,vec3(1.,.53,.043),smoothstep(.48,1.,e));
    return mix(gold,vec3(1.,.96,.61),smoothstep(.86,1.21,e));
  }
  void main() {
    vec2 p = rest.xz;
    float t = timing.x, age = timing.y - arrival(p.y);
    float distanceZ = abs(cameraPosition.z - surface.z);
    // Cool patches drift down the molten channel. The aggregate and the
    // painted markings use the undeformed material coordinates throughout.
    float current = noise(vec2(.74*p.x,1.36*p.y-.86*t));
    float glow = energy(p.y) * (.76 + .29*current + .10*timing.z);
    float grain = mix(hash(floor(p*133.)),.5,smoothstep(2.,13.,distanceZ));
    float marbling = noise(p*2.72+vec2(0.,-.39*t)) * .54 +
                      noise(p*8.71+vec2(t*.29,-t*.74)) * .31 + .15*grain;
    float soot = noise(p*vec2(3.1,2.2))*.49 + .31*noise(p*17.1) + .20*grain;
    float pulse = clamp(1.-abs(age-.12)*2.1,0.,1.) * levels.w;
    float decay = 1.-smoothstep(13.,53.,distanceZ);
    float f = state.x;
    float middle = strip(p.x,.064)*strip(mod(p.y+4.5,5.)-2.5,1.);
    float white = max(strip(abs(p.x)-3.60,.04)*strip(mod(p.y-29.+3.35,6.7)-3.35,1.75),
                      strip(p.y+8.,1.8)*strip(mod(p.x+3.54,.58)-.29,.145)*strip(p.x+.06,3.34));
    float edge = meta.y;
    float jag = .007 + .046*soot;
    // MSAA can shade a narrow triangle just beyond its centre sample. Never
    // feed an extrapolated negative edge distance into the emission falloff.
    float d = max(0.,meta.x);
    vec3 color;
    if (meta.z > 1.5) {
      color = fire(glow*(.66+1.03*marbling)+.12*pulse);
    } else if (meta.z > .5) {
      // Coarse chip face with incandescent interiors and a black glassy skin.
      vec2 slope = p + rest.y*vec2(.84,1.63);
      float stone = noise(slope*24.33)*.54 + noise(slope*7.2)*.46;
      float layer = smoothstep(.004,.195,-rest.y+.12*(stone-.5));
      float bands = .5+.5*sin(rest.y*58.+marbling*6.+stone*4.);
      float hot = edge*(.33+.33*marbling+.28*layer) + .21*bands + .13*pulse + .16*stone;
      float slag = smoothstep(.52,.78,stone)*(.86-.47*layer);
      color = vec3(.012,.006,.009) + fire(glow*hot)*(.26+.74*edge)*(1.-slag);
    } else {
      vec3 base = vec3(.018,.017,.031)*(soot*.59+.65);
      float peel = smoothstep(.035,.30,soot-f*.29);
      base = mix(base,vec3(.31,.28,.30),white*peel);
      base = mix(base,vec3(.66,.37,.115),middle*peel);
      base *= 1.-f*(.53-.29*state.y);
      float lift = smoothstep(.04,.28,surface.y);
      base += vec3(.066,.024,.006)*glow*lift*(.34+.66*soot);
      float trapped = max(0.,edge-.095)*smoothstep(.04,.28,glow);
      // The thin skin carbonises before the seam actually opens.
      float gap = (jag + .06*f*edge) * trapped;
      float rim = 1.-smoothstep(gap*.12,gap+.002,d);
      float fringe = exp(-d*(9. + 7.*soot))*trapped;
      float branch = abs(noise(p*3.91 + .23*noise(p*17.))-.47);
      float fil = (1.-smoothstep(.005,.041,branch))*smoothstep(.43,.74,soot);
      float hot = rim*(.49+.49*marbling+.27*pulse+.17*soot)*trapped + .41*fil*f;
      vec3 light = vec3(.73,.034,.002)*glow*glow*(fringe*.84+.047*soot);
      light += vec3(.087,.012,.002)*pulse*(.24+.93*soot);
      color = base + light + fire(hot*glow);
    }
    gl_FragColor = vec4(mix(vec3(.048,.036,.053),color,decay),1.);
  }
`;


// Every emitter lies on an actual shared edge. Cinders are advected upward,
// hot droplets and chips get one ballistic arc when the local plate opens.
// Projecting the velocity at the lens preserves perspective on the streaks.
const sparkVert = `
  ${clocks}
  attribute vec4 vent, motion;
  varying vec2 st;
  varying vec3 tint;
  varying float alpha, jet;
  void main() {
    st = position.xy*2.;
    float t = timing.x, age = timing.y-arrival(vent.y)-.11*motion.x;
    float power = energy(vent.y)*vent.z;
    float shake = levels.w*smoothstep(0.,.07,age)*(1.-smoothstep(.11,.87,age));
    float angle = motion.z*6.2831853;
    vec3 p = vec3(vent.x,.072,vent.y);
    float w, h;
    vec3 speed;
    jet = 0.;
    if (motion.w < .046) {
      // Incandescent gas issues between the plates. Its foot is a fixed
      // point on the fissure, its silhouette leans with the rising air.
      jet = 1.;
      float phase = 6.2831853*vent.w+t*(5.4+3.7*motion.z);
      float glow = smoothstep(.38,.93,power);
      float height = (.21+.96*motion.y)*(.38+.46*glow+1.27*shake);
      st.y = .5+.5*st.y;
      p.y = .03+st.y*height*(.91+.13*sin(phase));
      p.x += .31*height*st.y*st.y;
      vec4 view = viewMatrix*vec4(p,1.);
      view.x += st.x*(.19+.43*motion.x);
      alpha = (.16+.49*glow+.35*shake)*smoothstep(.22,.69,power);
      alpha *= smoothstep(1.,2.6,-view.z)*(1.-smoothstep(13.,32.,-view.z));
      tint = vec3(phase,angle,motion.y);
      gl_Position = projectionMatrix*view;
      return;
    } else if (motion.w < .56) {
      float life = fract(vent.w+t*(.47+.61*motion.y));
      float sway = angle+t*4.+life*3.;
      float curve = .22+.49*motion.x;
      p.y += life*(.64+2.4*motion.y)*(.74+motion.z*.41);
      p.xz += vec2(.62*life + curve*sin(sway)*life, .45*life*cos(sway*1.3));
      speed = vec3(.27+curve*cos(sway),.78+motion.y,.13);
      alpha = smoothstep(.06,.28,life)*(1.-smoothstep(.44,.96,life));
      alpha *= smoothstep(.11+.56*motion.x,.53+.38*motion.x,power+.19*shake);
      w = .004+.012*motion.z*motion.z;
      h = w*(1.1+2.1*motion.y);
      tint = vec3(1.,.09+.47*(1.-life),.009+.066*(1.-life));
    } else {
      float vy = 1.7 + 5.7*motion.y;
      float dt = clamp(age,0.,vy/4.90);
      speed = vec3(3.6*cos(angle),vy-9.80*dt,1.15+2.5*sin(angle));
      p += dt*(speed+vec3(0.,4.9*dt,0.));
      alpha = smoothstep(.23,.6,levels.w)*smoothstep(0.,.04,age);
      alpha *= 1.-smoothstep(vy*.12,vy/4.9,age);
      w = .005+.015*vent.w;
      h = w+length(speed)*(.007+.012*motion.x);
      tint = vec3(1.,.50+.39*vent.w,.056+.32*vent.w);
    }
    vec4 view = viewMatrix*vec4(p,1.);
    float depth = -view.z;
    vec2 axis = normalize((mat3(viewMatrix)*speed).xy + vec2(.0001));
    vec2 crossAxis = vec2(axis.y,-axis.x);
    float size = clamp(w,.0013*max(depth,0.),.012*max(depth,0.));
    alpha *= smoothstep(.82,2.12,depth)*(1.-smoothstep(13.,34.,depth));
    view.xy += crossAxis*st.x*(3.6*size) + axis*st.y*(2.0*h);
    gl_Position = projectionMatrix*view;
  }
`;
const sparkFrag = `
  varying vec2 st;
  varying vec3 tint;
  varying float alpha, jet;
  void main() {
    if (jet > .5) {
      float y = st.y;
      float p = tint.x-y*9.+st.x*2.;
      float curl = .15*sin(p)+.068*sin(2.6*p+tint.y);
      float r = abs(st.x+curl*y*1.52);
      float core = 1.-smoothstep(.02,.42,r+.42*y-.076*cos(2.1*p));
      float gas = 1.-smoothstep(.02,.92,length(st*vec2(.88,1.08)));
      float skin = .32+.43*sin(p+st.x*7.)+.22*sin(st.x*19.-p*2.);
      float tongue = .55*core + .67*gas*max(0.,skin);
      float fade = 1.-smoothstep(.51,1.,y);
      gl_FragColor = vec4(mix(vec3(1.,.041,.002),vec3(1.,.58,.083),core),
                          alpha*(tongue+.23*gas)*fade);
      return;
    }
    float r = length(st);
    float core = 1.-smoothstep(.05,.43,length(st*vec2(1.74,.70)));
    float haze = .31*(1.-smoothstep(.0,.8,r));
    gl_FragColor = vec4(mix(vec3(1.,.077,.006),tint,core),alpha*(haze+core));
  }
`;

const spallVert = `
  ${clocks}
  attribute vec4 vent, motion;
  varying vec3 tint;
  mat2 turn(float a) {
    float s=sin(a), c=cos(a);
    return mat2(c,s,-s,c);
  }
  void main() {
    // Larger fragments hold the illustrated exposure of the falling walls.
    float hit = mix(timing.y,timing.w,.43*motion.w);
    float age = hit-arrival(vent.y)-.16*motion.x;
    float vy = 1.9+4.1*motion.y;
    float dt = clamp(age,0.,vy/4.90);
    float spin = dt*(6.+13.*motion.w);
    float angle = 6.2831853*motion.z;
    float r = (.019+.13*pow(vent.w,3.))*smoothstep(.15,.52,levels.w);
    r *= smoothstep(0.,.09,age)*(1.-smoothstep(vy*.16,vy/4.9,age));
    vec3 p = vec3(vent.x,.072,vent.y)+dt*vec3(2.2*cos(angle),vy-4.9*dt,.82+1.6*sin(angle));
    r *= smoothstep(1.1,2.7,cameraPosition.z-p.z);
    vec3 q = position*vec3(r,r*.39,r*1.27);
    q *= .73+.48*fract(dot(position,vec3(.39,.81,.22))+motion.x);
    vec3 n = normal;
    mat2 a = turn(angle+spin), b = turn(spin*.61+angle);
    q.xy = a*q.xy; q.yz = b*q.yz;
    n.xy = a*n.xy; n.yz = b*n.yz;
    float lit = max(0.,dot(n,vec3(-.25,-.89,-.38)));
    float shell = smoothstep(.74,.92,motion.z);
    tint = vec3(.013,.009,.017) + vec3(.78,.095,.005)*lit*lit*energy(vent.y);
    tint += vec3(.78,.34,.018)*shell*lit;
    gl_Position = projectionMatrix*viewMatrix*vec4(q+p,1.);
  }
`;
function scatter(root, vents, uniforms) {
  function batch(source, count, vert, frag, additive) {
    const geo = new T.InstancedBufferGeometry();
    geo.index = source.index;
    geo.setAttribute('position',source.getAttribute('position'));
    geo.setAttribute('normal',source.getAttribute('normal'));
    const seeds = [], values = [];
    for (let j=0; j<count; ++j) {
      seeds.push(...vents[Math.floor(rand(j+93)*vents.length)],rand(j+614));
      values.push(rand(j+112),rand(j+913),rand(j+461),rand(j+331));
    }
    geo.setAttribute('vent',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
    geo.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array(values),4));
    geo.instanceCount = count;
    const material = new T.ShaderMaterial({
      uniforms,vertexShader:vert,fragmentShader:frag,
      transparent:additive,depthWrite:!additive,depthTest:true,
      blending:additive?T.AdditiveBlending:T.NormalBlending
    });
    const mesh = new T.Mesh(geo,material);
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  }
  const sparks = batch(new T.PlaneGeometry(),1880,sparkVert,sparkFrag,true);
  const chips = batch(new T.OctahedronGeometry(),330,spallVert,
    'varying vec3 tint;void main(){gl_FragColor=vec4(tint,1.);}',false);
  return e => {
    sparks.visible = e.i >= 3;
    chips.visible = e.i >= 3 && e.i < 10 && e.hit > 0 && e.hit < 1.97;
  };
}

// The second low-angle street shot inherits the first strike. The return to
// the street sees the same settled geometry with only pockets of residual fire.
const staging = {
  0: [0, 0, .00, .07],
  1: [0, .015, .03, .17],
  3: [.015, .19, .12, .41],
  8: [.205, .49, .40, .66],
  9: [.695, .305, .63, .59],
  10: [1, 0, .28, 0]
};

export function createAsphalt(scene) {
  const root = new T.Group();
  scene.add(root);
  const { cells, vents } = plateCells();
  const timing = new T.Vector4(), levels = new T.Vector4();
  const uniforms = { timing:{value:timing}, levels:{value:levels} };
  const road = new T.Mesh(roadGeometry(cells), new T.ShaderMaterial({
    uniforms, side:T.DoubleSide, vertexShader:roadVert, fragmentShader:roadFrag
  }));
  root.add(road);
  const scatterAt = scatter(root,vents,uniforms);
  const lights = [new T.PointLight('#ff5515',0,15,1.6),new T.PointLight('#ff350d',0,18,1.6)];
  root.add(...lights);
  return function update(camera, e, fx, place, thermal) {
    root.visible = place === 0;
    if (!root.visible) return;
    const phase = staging[e.i], heat = thermal?.heat ?? e.strength;
    levels.fromArray(phase);
    levels.z *= e.i === 10 ? 1 - .57 * smooth(e.p) : .88 + .12 * heat + .26 * fx.build;
    timing.set(e.t, e.hit, thermal?.pulse ?? 0, fx.hit);
    scatterAt(e);
    for (let i=0; i<lights.length; ++i) {
      const light=lights[i];
      const z = 3.5 - i*9.9;
      light.position.set(centerline(z), .37, z);
      const dt = e.hit - Math.max(.06, (z+65)*.0046);
      const power = levels.z + smooth((dt+.08)/.15)*levels.w*(.38+Math.exp(-Math.max(0,dt)*1.7));
      light.intensity = (i ? 36 : 24) * power * power * (.94 + .06*Math.sin(e.t*17.+i));
    }
  };
}

