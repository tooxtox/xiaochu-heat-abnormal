import * as T from 'three';
import { accretions, passage, scorch } from './v45_damage.mjs';

// All moving elements use the song clock. Four seconds to pass four bays.
export function corridorPhase(t, cue) {
  const cycles = (t - (cue?.start ?? 2.75)) / 4;
  return cycles - Math.floor(cycles);
}

const noise = `
float hash21(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
            mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);
}
float fBm(vec2 p){
 mat2 rot=mat2(1.65,1.27,-1.27,1.65);
 float a=.54*noise2(p);p=rot*p+3.6;
 a+=.26*noise2(p);p=rot*p+1.;
 a+=.14*noise2(p);p=rot*p+7.;
 return a+.06*noise2(p);
}
`;

function cloudBank(scene, { top, haze, hot, from }) {
  const sky = new T.Mesh(
    new T.SphereGeometry(230, 36, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new T.Color(top) },
        veil: { value: new T.Color(haze) },
        time: { value: 0 },
        sunX: { value: Math.sign(from[0]) * 0.34 },
      },
      vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `${noise}
   varying vec3 ray;uniform vec3 topColor,veil;uniform float time,sunX;
   void main(){
    vec3 d=normalize(ray);
    float h=max(.0,d.y);
    vec2 p=d.xz/(h+.14)*1.1+vec2(.049*time,12.);
    float n=fBm(p+fBm(p*1.8+vec2(.009*time,0.))*1.52);
    float clouds=smoothstep(.24,.72,n);
    float sun=exp(-length((d.xy-vec2(sunX,.075))*vec2(2.4,4.6)));
    vec3 c=mix(veil,topColor,smoothstep(-.06,.64,h+.32*(n-.47)));
    ${
      hot
        ? `
    c+=vec3(2.7,.61,.081)*(.29+sun)*exp(-h*6.8)*(.46+.84*n);
    c=mix(c,topColor*(.55+n),smoothstep(.28,.67,n+h*.38)*smoothstep(.0,.13,h));
    c+=vec3(.65,.074,.008)*sun*(1.-clouds);
    `
        : `
    c+=vec3(.57,.7,.81)*sun*(1.-clouds)*.78;
    c*=1.+(.41-clouds)*smoothstep(.015,.13,h)*.57;
    `
    }
    gl_FragColor=vec4(mix(veil,c,smoothstep(-.06,.045,d.y)),1.);
   }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
  return (t, camera) => {
    sky.position.copy(camera.position);
    sky.material.uniforms.time.value = t;
  };
}

// X, base height, Z, flame height in metres. Fires sit on wrecks, breaches or decks.
const ignition = {
  3: [
    [-5.2, 0.1, -10, 2.8],
    [6, 0.2, -20, 5],
    [-1, 0, -18, 1.7],
  ],
  4: [
    [6, 0, -11, 4],
    [-5, 0, -16, 2.5],
  ],
  5: [
    [7, 0, -9, 2.6],
    [-8, 0, -19, 4.8],
    [1, -4, -46, 13],
  ],
  6: [
    [2, 0.4, -32, 5],
    [-4.9, 0, -16, 3],
    [5.5, 0, -23, 4.8],
    [-4, 0, -51, 8],
    [6.2, 6, -35, 4.2],
  ],
  7: [
    [1, 0.4, -16, 4.4],
    [-5.7, 0, -8, 2.5],
    [5.3, 0, -29, 6],
    [-12, -7, -42, 15],
    [12, -5, -33, 9],
  ],
  9: [
    [6, 2, -21, 6],
    [-4, 0, -12, 2.6],
    [0, 0, -32, 7],
  ],
  12: [
    [-4, 0.4, -12, 4.5],
    [4, 0.5, -18, 3],
    [12, 0, -24, 8],
    [-10, 0, -32, 7],
  ],
  15: [
    [-10, 0, -21, 4],
    [7, 0, -24, 5],
    [16, 0, -10, 5],
  ],
  17: [
    [-7, 0, -12, 4],
    [4.4, 0, -18, 3.6],
  ],
  18: [
    [3.1, 0, -7.4, 2.6],
    [-3.1, 0, -12, 3.1],
  ],
  24: [
    [5.3, 5, -17, 4.8],
    [-1.2, 5, -41, 4.5],
    [-18, -8, -26, 17],
    [17, -7, -41, 19],
  ],
  25: [
    [-7, 0, -10, 5.4],
    [8, 0, -18, 4.5],
    [1, 0, -30, 9],
  ],
  27: [
    [-7, 2, -14, 4.7],
    [7.2, 2, -20, 6.1],
    [7, 2, -43, 5],
    [-18, -6, -29, 20],
    [19, -6, -38, 14],
  ],
  28: [
    [-5.6, 0, -7, 4.8],
    [6.3, 0, -10, 3.8],
    [-9, 0, -15, 7],
  ],
  29: [
    [-2, 0.2, -11, 4],
    [5, 0.2, -23, 7],
    [-8, 0.2, -35, 9],
    [10, 0, -45, 12],
  ],
  30: [
    [-7, 0, -9, 4.5],
    [7, 0, -10, 3.5],
    [1, 0, -23, 7.8],
    [-17, 0, -32, 13],
  ],
  31: [
    [3.2, 0, -15, 4],
    [-3.4, 0, -35, 6],
    [17, -8, -51, 21],
    [-16, -8, -53, 16],
  ],
  32: [
    [-4, 0.4, -26, 4.8],
    [4, 0.2, -43, 7.8],
    [12, 0, -26, 11],
    [-10, 0, -45, 14],
    [0, 0, -54, 18],
  ],
};

// Thin windblown ice fog passes in front of feet and behind the near consoles.
function drift(scene, style) {
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { time: clock, veil: { value: new T.Color(style.haze) } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `varying vec3 p;
      void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `${noise}
      varying vec3 p;
      uniform vec3 veil;uniform float time;
      void main(){
        vec2 q=vec2(p.x*.23-time*.32,p.y*1.62+p.z*1.7);
        float n=fBm(q+.44*fBm(q*2.+time*.05));
        float a=smoothstep(.35,.76,n)*.24*(1.-smoothstep(.04,1.55,p.y))*smoothstep(-.1,.28,p.y);
        a*=smoothstep(1.,9.,length(cameraPosition-p))*(1.-smoothstep(18.,28.,abs(p.x)));
        gl_FragColor=vec4(veil*1.12+vec3(.085,.105,.13),a);
      }`,
  });
  const geometry = new T.PlaneGeometry(58, 2);
  for (const z of [-3, -12, -21, -33]) {
    const sheet = new T.Mesh(geometry, material);
    sheet.position.set(0, 0.91, z);
    sheet.layers.set(1);
    scene.add(sheet);
  }
  return (t) => {
    clock.value = t;
  };
}

// Ember columns share the source and height of each flame, and rise at different speeds.
function cinders(scene, sources, clock) {
  const particles = [];
  for (const [x, y, z, h] of sources) for (let i = 0; i < 160; i++) particles.push(x, y, z, h);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(particles, 4));
  const mat = new T.RawShaderMaterial({
    glslVersion: T.GLSL3,
    uniforms: { time: clock },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `precision highp float;
      in vec4 position;
      uniform mat4 projectionMatrix,viewMatrix;
      uniform float time;
      out float light;
      void main(){
        float j=float(gl_VertexID);
        vec3 seed=fract(vec3(j*.754877,j*.5698403,j*.325391));
        float h=position.w;
        float a=fract(time*(.21+seed.y*.23)+seed.x);
        vec3 p=position.xyz+h*vec3((seed.z-.5)*1.18+a*a*.57+.081*sin(12.*a+j),.13+a*1.8,seed.y-.27);
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((22.+seed.y*67.)*sqrt(h*.28)/max(1.,-mv.z),1.,10.);
        light=smoothstep(.03,.28,a)*(1.-smoothstep(.48,1.,a))*(.69+.31*sin(23.*time+j));
      }`,
    fragmentShader: `precision highp float;
      in float light;
      out vec4 frag;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float spark=1.-smoothstep(.11,.47,length(vec2((q.x+.42*q.y)*2.26,q.y)));
        frag=vec4(3.4,.65,.028,spark*light);
      }`,
  });
  const sparks = new T.Points(geo, mat);
  sparks.frustumCulled = false;
  sparks.renderOrder = 3;
  scene.add(sparks);
}

function blaze(scene, style) {
  const jets = [];
  const sources = ignition[style.id];
  const clock = { value: 0 };
  cinders(scene, sources, clock);
  const geometry = new T.PlaneGeometry(1, 1);
  const fragmentShader = `${noise}
  varying vec2 st;uniform float time,seed,attenuation;
  varying float dist;
  void main(){
   float y=st.y*3.75;
   float x=(st.x-.5)*2.85;
   float lift=time*1.58+seed;
   vec2 puff=vec2(x*2.15-y*.54+seed,y*1.4-lift*.62);
   float curl=fBm(puff);
   float billow=fBm(puff+2.*curl);
   float rim=abs(x-.14*y+.49*(curl-.5));
   float smoke=smoothstep(.2,.64,billow+.21-.61*rim/(.57+.51*y));
   smoke*=smoothstep(.14,.74,y)*(1.-smoothstep(1.52,3.65,y))*.97;
   vec3 soot=mix(vec3(.009,.008,.015),vec3(.072,.032,.026),billow)+vec3(.58,.065,.004)*exp(-y*2.4);
   float fade=1.-smoothstep(1.02,1.4,abs(x));
   float heat=0.;
   vec3 hue=vec3(0.);
   if(y<1.74){
    vec2 q=vec2(x+seed,y-lift*.81);
    float warp=fBm(q*vec2(5.,2.6));
    float fuel=fBm(q*vec2(9.,3.1)+warp*1.48);
    float flank=abs(x-.17*y+.38*(warp-.5));
    float a=(.60-y*.58-flank*.86)+1.11*(fuel-.47)+.53*(warp-.5);
    heat=smoothstep(-.09,.055,a)*(.85+.15*fuel);
    hue=mix(vec3(.99,.045,.001),vec3(1.54,.30,.002),smoothstep(.0,.19,a));
    hue=mix(hue,vec3(2.22,1.17,.093),smoothstep(.23,.51,a));
    float aura=exp(-3.*length(vec2(x,y*.91)));
    soot+=vec3(1.18,.17,.008)*aura;
    smoke=max(smoke,aura*.94);
   }
   float alpha=mix(smoke,1.,heat)*fade*exp(-pow(dist*attenuation*.73,2.));
   if(alpha<.002) discard;
   gl_FragColor=vec4(mix(soot,hue,heat),alpha);
  }`;
  sources.forEach(([x, y, z, h], i) => {
    // Split large fires into several independently advected tongues at different depths.
    for (let j = 0; j < 3; j++) {
      const size = h * [0.87, 0.46, 0.31][j];
      const offset = h * [0, -0.36, 0.31][j];
      const jet = new T.Mesh(
        geometry,
        new T.ShaderMaterial({
          uniforms: {
            time: clock,
            seed: { value: 1.23 + i * 9.4 + j * 3.7 },
            attenuation: { value: style.density },
          },
          vertexShader: `varying vec2 st; varying float dist;
       void main(){st=uv;vec4 mv=modelViewMatrix*vec4(position,1.);dist=length(mv.xyz);gl_Position=projectionMatrix*mv;}`,
          fragmentShader,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          forceSinglePass: true,
        }),
      );
      jet.scale.set(size * 2.36, size * 3.75, 1);
      jet.position.set(x + offset, y + size * 1.84, z + size * 0.21 * j);
      jet.layers.set(1);
      jet.renderOrder = 1;
      scene.add(jet);
      jets.push(jet);
    }
    if (i < 2) {
      const glow = new T.PointLight(0xff550c, 1, Math.min(24, h * 3.7), 2);
      glow.position.set(x, y + h * 0.38, z + 0.55);
      scene.add(glow);
      jets.push(glow);
    }
  });
  return (t, camera) => {
    clock.value = t;
    for (const jet of jets) {
      if (style.id === 32) {
        const base = (jet.userData.base ??= jet.position.clone());
        const u = T.MathUtils.smoothstep(t, 229.95 + 0.012 * (base.z + 52), 231.68);
        jet.position.copy(base).lerp(new T.Vector3(0, 23, -87), u * u);
      }
      if (jet.isLight)
        jet.intensity =
          jet.distance ** 2 * (0.39 + 0.071 * Math.sin(t * 14 + jet.position.z) + 0.065 * Math.sin(t * 23));
      else
        jet.rotation.y = Math.atan2(camera.position.x - jet.position.x, camera.position.z - jet.position.z);
    }
  };
}

function fallout(scene, { hot, id }) {
  const indoor = [1, 2, 'relay', 13, 17, 18, 21, 22, 34].includes(id);
  const count = indoor ? 1800 : hot ? 5600 : 7050;
  const geo = new T.BufferGeometry();
  let state = 13247;
  function rand() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: count * 3 }, rand), 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, strength: { value: indoor ? 0.59 : 1 } },
    vertexShader: `
   uniform float time,strength;
   varying float intensity,seed;
   void main(){
     seed=position.x;
     float a=position.y+time*${id === 2 ? '.25' : hot ? '.107*(.63+seed)' : '.046*(.58+seed)'};
     float u=fract(a);
     float wind=${id === 2 ? 'sin(time*1.5707963+seed*47.)*.4' : 'time*.63+sin(a*6.28+seed*18.)*.66'};
     vec3 p=vec3(mod(seed*52.+wind-cameraPosition.x,52.)-26.,
       (u-.5)*${hot ? '22.' : '-23.'},
       mod(position.z*46.-cameraPosition.z${id === 2 ? '+time*11.5' : ''},46.)-23.);
     float r=length(p);
     intensity=strength*smoothstep(.6,3.,r)*(1.-smoothstep(13.,22.,r))*smoothstep(0.,.12,u)*(1.-smoothstep(.87,1.,u));
     vec4 mv=viewMatrix*vec4(cameraPosition+p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp((36.+pow(position.z,6.)*74.)/max(1.,-mv.z),1.,14.);
   }`,
    fragmentShader: `
   varying float intensity,seed;
   void main(){
    vec2 q=gl_PointCoord-.5;
    q.x+=q.y*(.28+.51*seed);
    float a=1.-smoothstep(.16,.48,length(q*vec2(${hot ? '2.1' : '1.27'},1.)));
    vec3 c=${hot ? 'mix(vec3(.025,.014,.021),vec3(4.,.92,.037),step(.32,fract(seed*315.)))' : 'vec3(.74,.9,1.12)'};
    gl_FragColor=vec4(c,a*intensity*.93);
   }`,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);
  return (t) => {
    mat.uniforms.time.value = t;
  };
}

export function weather(scene, shell, style) {
  const loop = style.id === 2;
  const sky = loop ? null : cloudBank(scene, style),
    debris = fallout(scene, style);
  const air = style.hot ? blaze(scene, style) : loop ? null : drift(scene, style);
  if (loop) passage(shell, scene);
  else if (style.hot) {
    if (style.id !== 32) scorch(scene, style.id, ignition[style.id]);
  } else accretions(scene, style.id);
  return (t, camera, cue) => {
    const local = loop ? corridorPhase(t, cue) * 4 : t;
    sky?.(t, camera);
    debris(local);
    air?.(t, camera);
  };
}
