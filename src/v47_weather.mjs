// V47 Atmospheric Skies, Drifting Ash/Ember Particles & Smoldering Heat Plumes.
// Replaces V46's cartoon poster skies, zenith halftones, 4-point comic sparkles & cel flames
// with haunting 25-ji nocturnal overcast skies, iyowa bleached solar skies, and volcanic ash.
import * as T from 'three';
import { accretions, passage, scorch } from './v45_damage.mjs';
import { corridorPhase } from './v45_weather.mjs';
import { v47MoodFor } from './v47_materials.mjs';

export { corridorPhase };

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

// Smooth painterly anime-film sky dome calibrated to Niigo nocturnal slate / iyowa bleached bone / fever vermilion.
function v47Sky(scene, { id, hot, palette, from }) {
  const mood = v47MoodFor(id, hot, palette);
  const spec = {
    bleached: {
      top: '#bab3a7',
      mid: '#ded9ce',
      hor: '#f3efe6',
      cloudHi: '#faf7f0',
      cloudSh: '#a59e93',
      sunCol: '#fff8ec',
      sunGlow: 0.72,
    },
    fever: {
      top: '#120809',
      mid: '#641e16',
      hor: '#de622c',
      cloudHi: '#f09458',
      cloudSh: '#280d0c',
      sunCol: '#ffd8a8',
      sunGlow: 0.85,
    },
    eclipse: {
      top: '#06070c',
      mid: '#151924',
      hor: '#343b4a',
      cloudHi: '#6c7588',
      cloudSh: '#0d1018',
      sunCol: '#c6cddb',
      sunGlow: 0.24,
    },
    nocturne: {
      top: '#0a0d14',
      mid: '#1f2533',
      hor: '#4c5566',
      cloudHi: '#9ea8b8',
      cloudSh: '#1a202c',
      sunCol: '#dce2ec',
      sunGlow: 0.36,
    },
    epilogue: {
      top: '#07090f',
      mid: '#171c28',
      hor: '#38404f',
      cloudHi: '#7e8899',
      cloudSh: '#10141e',
      sunCol: '#c9d2df',
      sunGlow: 0.22,
    },
  }[mood];

  const sky = new T.Mesh(
    new T.SphereGeometry(230, 36, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        cTop: { value: new T.Color(spec.top) },
        cMid: { value: new T.Color(spec.mid) },
        cHor: { value: new T.Color(spec.hor) },
        cCloudHi: { value: new T.Color(spec.cloudHi) },
        cCloudSh: { value: new T.Color(spec.cloudSh) },
        cSun: { value: new T.Color(spec.sunCol) },
        time: { value: 0 },
        sunX: { value: Math.sign(from[0]) * 0.34 },
        sunGlow: { value: spec.sunGlow },
      },
      vertexShader: `varying vec3 ray;
        void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `${noise}
       varying vec3 ray;
       uniform vec3 cTop,cMid,cHor,cCloudHi,cCloudSh,cSun;
       uniform float time,sunX,sunGlow;
       void main(){
        vec3 d=normalize(ray);
        float h=max(0.,d.y);

        // Smooth atmospheric gradient (zero halftone dots, zero comic quantization)
        vec3 col=mix(cHor,cMid,smoothstep(0.0,0.34,h));
        col=mix(col,cTop,smoothstep(0.28,0.82,h));

        // Layered painterly cirrus / ash cloud wisps
        vec2 p=d.xz/(h+.16)*1.08+vec2(.036*time,11.4);
        float n=fBm(p+fBm(p*1.75+vec2(.007*time,0.))*1.35);
        float nLit=fBm(p+vec2(.09,-.14)+fBm(p*1.75)*1.35);
        float cloudMask=smoothstep(.30,.72,n)*smoothstep(.01,.16,h)*(1.-smoothstep(.64,.92,h));
        vec3 cloudCol=mix(cCloudSh,cCloudHi,smoothstep(.28,.76,nLit));
        col=mix(col,cloudCol,cloudMask*.72);

        // Soft diffused solar / overcast horizon glow
        float sun=exp(-length((d.xy-vec2(sunX,.08))*vec2(2.3,4.8)));
        col+=cSun*sun*sunGlow*(0.42+0.58*(1.-cloudMask*.65));

        gl_FragColor=vec4(mix(cHor,col,smoothstep(-.05,.045,d.y)),1.);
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

const ignition = {
  3: [[-5.2, 0.1, -10, 2.8], [6, 0.2, -20, 5], [-1, 0, -18, 1.7]],
  4: [[6, 0, -11, 4], [-5, 0, -16, 2.5]],
  5: [[7, 0, -9, 2.6], [-8, 0, -19, 4.8], [1, -4, -46, 13]],
  6: [[2, 0.4, -32, 5], [-4.9, 0, -16, 3], [5.5, 0, -23, 4.8], [-4, 0, -51, 8], [6.2, 6, -35, 4.2]],
  7: [[1, 0.4, -16, 4.4], [-5.7, 0, -8, 2.5], [5.3, 0, -29, 6], [-12, -7, -42, 15], [12, -5, -33, 9]],
  9: [[6, 2, -21, 6], [-4, 0, -12, 2.6], [0, 0, -32, 7]],
  12: [[-4, 0.4, -12, 4.5], [4, 0.5, -18, 3], [12, 0, -24, 8], [-10, 0, -32, 7]],
  15: [[-10, 0, -21, 4], [7, 0, -24, 5], [16, 0, -10, 5]],
  17: [[-7, 0, -12, 4], [4.4, 0, -18, 3.6]],
  18: [[3.1, 0, -7.4, 2.6], [-3.1, 0, -12, 3.1]],
  24: [[5.3, 5, -17, 4.8], [-1.2, 5, -41, 4.5], [-18, -8, -26, 17], [17, -7, -41, 19]],
  25: [[-7, 0, -10, 5.4], [8, 0, -18, 4.5], [1, 0, -30, 9]],
  27: [[-7, 2, -14, 4.7], [7.2, 2, -20, 6.1], [7, 2, -43, 5], [-18, -6, -29, 20], [19, -6, -38, 14]],
  28: [[-5.6, 0, -7, 4.8], [6.3, 0, -10, 3.8], [-9, 0, -15, 7]],
  29: [[-2, 0.2, -11, 4], [5, 0.2, -23, 7], [-8, 0.2, -35, 9], [10, 0, -45, 12]],
  30: [[-7, 0, -9, 4.5], [7, 0, -10, 3.5], [1, 0, -23, 7.8], [-17, 0, -32, 13]],
  31: [[3.2, 0, -15, 4], [-3.4, 0, -35, 6], [17, -8, -51, 21], [-16, -8, -53, 16]],
  32: [[-4, 0.4, -26, 4.8], [4, 0.2, -43, 7.8], [12, 0, -26, 11], [-10, 0, -45, 14], [0, 0, -54, 18]],
};

// Delicate drifting thermal embers (organic elongated specks, NOT cartoon stars)
function emberSparks(scene, sources, clock) {
  const particles = [];
  for (const [x, y, z, h] of sources) for (let i = 0; i < 85; i++) particles.push(x, y, z, h);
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
      out float light,kind;
      void main(){
        float j=float(gl_VertexID);
        vec3 seed=fract(vec3(j*.754877,j*.5698403,j*.325391));
        float h=position.w;
        float a=fract(time*(.20+seed.y*.22)+seed.x);
        vec3 p=position.xyz+h*vec3((seed.z-.5)*1.3+a*a*.48+.08*sin(9.*a+j),.12+a*2.0,seed.y-.27);
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((18.+seed.y*52.)*sqrt(h*.26)/max(1.,-mv.z),1.5,8.5);
        light=smoothstep(.04,.22,a)*(1.-smoothstep(.58,1.,a));
        kind=seed.x;
      }`,
    fragmentShader: `precision highp float;
      in float light,kind;
      out vec4 frag;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=length(q*vec2(1.4,0.85));
        float mask=exp(-r*r*11.0);
        if(mask<.04) discard;
        vec3 col=mix(vec3(1.55,.28,.11),vec3(2.1,1.15,.52),step(.62,kind));
        frag=vec4(col,mask*light*0.85);
      }`,
  });
  const sparks = new T.Points(geo, mat);
  sparks.frustumCulled = false;
  sparks.renderOrder = 3;
  scene.add(sparks);
}

// Painterly smoldering vermilion-smoke plumes (organic heat haze, zero black-outlined comic flames)
function smolderingPlumes(scene, style) {
  const jets = [];
  const sources = ignition[style.id] || [];
  if (!sources.length) return () => {};
  const clock = { value: 0 };
  emberSparks(scene, sources, clock);
  const geometry = new T.PlaneGeometry(1, 1);
  const fragmentShader = `${noise}
  varying vec2 st;uniform float time,seed,attenuation;
  varying float dist;
  void main(){
   float y=st.y*3.1;
   float x=(st.x-.5)*2.5;
   float lift=time*1.55+seed;
   vec2 q=vec2(x+seed,y-lift*.82);
   float warp=fBm(q*vec2(3.6,2.0));
   float tongue=fBm(q*vec2(6.5,2.5)+warp*1.3);
   float flank=abs(x-.12*y+.38*(warp-.5));
   float field=(.62-y*.54-flank*.98)+.95*(tongue-.46)+.42*(warp-.5);

   float smoke=smoothstep(-.18,.22,field);
   float ember=smoothstep(.04,.34,field);
   float core=smoothstep(.26,.54,field);

   vec3 col=vec3(.08,.04,.04);
   col=mix(col, vec3(1.12,.22,.09), ember);
   col=mix(col, vec3(1.85,.92,.44), core);

   float fade=(1.-smoothstep(.88,1.25,abs(x)))*(1.-smoothstep(1.55,2.45,y));
   float alpha=smoke*fade*exp(-pow(dist*attenuation*.62,2.))*0.78;
   if(alpha<.02) discard;
   gl_FragColor=vec4(col,clamp(alpha,0.,1.));
  }`;
  sources.forEach(([x, y, z, h], i) => {
    for (let j = 0; j < 3; j++) {
      const size = h * [0.82, 0.44, 0.28][j];
      const offset = h * [0, -0.34, 0.29][j];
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
      jet.scale.set(size * 2.1, size * 3.0, 1);
      jet.position.set(x + offset, y + size * 1.44, z + size * 0.21 * j);
      jet.layers.set(1);
      jet.renderOrder = 1;
      scene.add(jet);
      jets.push(jet);
    }
    if (i < 2) {
      const glow = new T.PointLight(0xe84c22, 1, Math.min(24, h * 3.6), 2);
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
        jet.intensity = jet.distance ** 2 * (0.28 + 0.05 * Math.sin(t * 12 + jet.position.z));
      else
        jet.rotation.y = Math.atan2(camera.position.x - jet.position.x, camera.position.z - jet.position.z);
    }
  };
}

// Delicate drifting ash flakes, faint dust motes & occasional thermal cinders (zero cartoon stars)
function ashFallout(scene, { hot, id, palette }) {
  const mood = v47MoodFor(id, hot, palette);
  const indoor = [1, 2, 'relay', 13, 17, 18, 21, 22, 34].includes(id);
  const count = indoor ? 900 : mood === 'fever' ? 2600 : 2200;
  const geo = new T.BufferGeometry();
  let state = 13247;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  geo.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: count * 3 }, rand), 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, strength: { value: indoor ? 0.52 : 0.85 } },
    vertexShader: `
   uniform float time,strength;
   varying float intensity,seed;
   void main(){
     seed=position.x;
     float a=position.y+time*${id === 2 ? '.22' : mood === 'fever' ? '.095*(.65+seed)' : '.042*(.55+seed)'};
     float u=fract(a);
     float wind=${id === 2 ? 'sin(time*1.5707963+seed*47.)*.35' : 'time*.46+sin(a*6.28+seed*18.)*.55'};
     vec3 p=vec3(mod(seed*52.+wind-cameraPosition.x,52.)-26.,
       (u-.5)*${mood === 'fever' ? '22.' : '-23.'},
       mod(position.z*46.-cameraPosition.z${id === 2 ? '+time*11.5' : ''},46.)-23.);
     float r=length(p);
     intensity=strength*smoothstep(.7,3.2,r)*(1.-smoothstep(13.,22.,r))*smoothstep(0.,.14,u)*(1.-smoothstep(.86,1.,u));
     vec4 mv=viewMatrix*vec4(cameraPosition+p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp((24.+pow(position.z,5.)*58.)/max(1.,-mv.z),1.5,9.5);
   }`,
    fragmentShader: `
   varying float intensity,seed;
   void main(){
    // Soft irregular ash flake / airborne dust speck
    vec2 q=gl_PointCoord-.5;
    float ang=seed*6.2831;
    mat2 rot=mat2(cos(ang),-sin(ang),sin(ang),cos(ang));
    vec2 rq=rot*q;
    float r=length(rq*vec2(1.35,0.85));
    float a=smoothstep(.46,.12,r);
    if(a<.04) discard;
    vec3 c=${
      mood === 'bleached'
        ? 'mix(vec3(.18,.16,.15),vec3(.78,.24,.13),step(.86,fract(seed*173.)))'
        : mood === 'fever'
          ? 'mix(vec3(.07,.05,.05),mix(vec3(1.55,.32,.14),vec3(1.0,.86,.68),step(.72,fract(seed*315.))),step(.44,fract(seed*173.)))'
          : 'mix(vec3(.78,.82,.88),vec3(.92,.94,.96),step(.45,fract(seed*149.)))'
    };
    gl_FragColor=vec4(c,a*intensity*.72);
   }`,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);
  return (t) => { mat.uniforms.time.value = t; };
}

export function v47Weather(scene, shell, style) {
  const loop = style.id === 2;
  const mood = v47MoodFor(style.id, style.hot, style.palette);
  const sky = loop ? null : v47Sky(scene, style);
  const debris = ashFallout(scene, style);
  const air = mood === 'fever' ? smolderingPlumes(scene, style) : null;
  if (loop) passage(shell, scene);
  else if (mood === 'fever') {
    if (style.id !== 32 && ignition[style.id]) scorch(scene, style.id, ignition[style.id]);
  } else if (mood !== 'bleached') accretions(scene, style.id);
  return (t, camera, cue) => {
    const local = loop ? corridorPhase(t, cue) * 4 : t;
    sky?.(t, camera);
    debris(local);
    air?.(t, camera);
  };
}
