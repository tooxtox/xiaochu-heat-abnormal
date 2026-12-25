// V46 Graphic Pop-Anime Sky Dome, Hard-Cut Cel Flames, and 4-Point Star Particles.
// Replaces V45's smoky realistic clouds and fire plumes with bold flat 4-color poster skies,
// hard-stepped anime clouds, zenith halftone gradients, and crisp 3-step cel flames.
import * as T from 'three';
import { accretions, passage } from './v45_damage.mjs';
import { corridorPhase } from './v45_weather.mjs';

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

// Graphic avant-garde Vocaloid PV sky dome with hard-stepped cel clouds & halftone zenith!
function popSky(scene, { id, hot, palette, from }) {
  const memory = id === 15;
  const night = !hot && palette === 'night';
  const server = !hot && palette === 'server';
  const zenith = memory
    ? '#ffad70'
    : hot
      ? '#180920'
      : night
        ? '#080e24'
        : server
          ? '#071426'
          : '#162858';
  const midSky = memory
    ? '#ffd6a3'
    : hot
      ? '#e62d47'
      : night
        ? '#183062'
        : server
          ? '#163c5e'
          : '#3463a6';
  const horizon = memory
    ? '#fff7e6'
    : hot
      ? '#ffb86c'
      : night
        ? '#355c92'
        : server
          ? '#2a6282'
          : '#7cb5d6';
  const cloudHi = memory
    ? '#fffdf5'
    : hot
      ? '#ffe6cf'
      : night
        ? '#6ea4d2'
        : server
          ? '#6cc8cc'
          : '#d2ebf6';
  const cloudSh = memory
    ? '#e39682'
    : hot
      ? '#7a1732'
      : night
        ? '#122048'
        : server
          ? '#102846'
          : '#2b4d8a';
  const sunGlow = memory || hot ? 1.0 : night ? 0.25 : 0.48;

  const sky = new T.Mesh(
    new T.SphereGeometry(230, 36, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        cTop: { value: new T.Color(zenith) },
        cMid: { value: new T.Color(midSky) },
        cHor: { value: new T.Color(horizon) },
        cCloudHi: { value: new T.Color(cloudHi) },
        cCloudSh: { value: new T.Color(cloudSh) },
        time: { value: 0 },
        sunX: { value: Math.sign(from[0]) * 0.34 },
        sunGlow: { value: sunGlow },
      },
      vertexShader: `varying vec3 ray;
        void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `${noise}
       varying vec3 ray;
       uniform vec3 cTop,cMid,cHor,cCloudHi,cCloudSh;
       uniform float time,sunX,sunGlow;
       void main(){
        vec3 d=normalize(ray);
        float h=max(0.,d.y);

        // Bold graphic 3-stop anime poster gradient (quantized slightly for flat pop look)
        float g1=smoothstep(.02,.32,h);
        float g2=smoothstep(.26,.72,h);
        vec3 col=mix(cHor,cMid,g1);
        col=mix(col,cTop,g2);

        // Graphic zenith manga halftone dots!
        vec2 sc=gl_FragCoord.xy;
        vec2 rot=vec2(sc.x*.7071+sc.y*.7071,-sc.x*.7071+sc.y*.7071)/8.5;
        float dotDist=length(fract(rot)-.5)*1.4142;
        float zenithDots=step(dotDist,smoothstep(.22,.78,h)*.52)*.26;
        col=mix(col,cTop*.45,zenithDots);

        // Hard-stepped 2-tone cel anime clouds with crisp rim & flat shadow belly
        vec2 p=d.xz/(h+.16)*1.05+vec2(.042*time,9.2);
        float n=fBm(p+fBm(p*1.65+vec2(.008*time,0.))*1.15);
        float nShift=fBm(p+vec2(.12,-.18)+fBm(p*1.65)*1.15);
        float cloudMask=smoothstep(.47,.51,n)*smoothstep(.02,.14,h)*(1.-smoothstep(.65,.88,h));
        float cloudLit=smoothstep(.46,.52,nShift);
        vec3 cloudCol=mix(cCloudSh,cCloudHi,cloudLit);
        col=mix(col,cloudCol,cloudMask*.88);

        // Graphic horizon sun-glow band
        float sun=exp(-length((d.xy-vec2(sunX,.09))*vec2(2.6,5.2)));
        col+=(cCloudHi*step(.35,sun)*.20+cHor*sun*.22)*sunGlow;

        gl_FragColor=vec4(mix(cHor,col,smoothstep(-.05,.04,d.y)),1.);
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

// Same fire placement coordinates as V45 so composition matches every camera cut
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

// Crisp anime 4-point diamond/star sparks rising from cel fires
function popCinders(scene, sources, clock) {
  const particles = [];
  for (const [x, y, z, h] of sources) for (let i = 0; i < 110; i++) particles.push(x, y, z, h);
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
        float a=fract(time*(.24+seed.y*.26)+seed.x);
        vec3 p=position.xyz+h*vec3((seed.z-.5)*1.24+a*a*.52+.09*sin(11.*a+j),.14+a*1.9,seed.y-.27);
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((26.+seed.y*76.)*sqrt(h*.28)/max(1.,-mv.z),2.,13.);
        light=smoothstep(.03,.2,a)*(1.-smoothstep(.55,1.,a));
        kind=seed.x;
      }`,
    fragmentShader: `precision highp float;
      in float light,kind;
      out vec4 frag;
      void main(){
        vec2 q=abs(gl_PointCoord-.5)*2.;
        // Sharp 4-point anime star / diamond shape!
        float diamond=q.x+q.y;
        float star=min(diamond, (q.x*.35+q.y)*(q.y*.35+q.x)*4.8);
        float mask=1.-smoothstep(.58,.78,star);
        if(mask<.05) discard;
        vec3 col=mix(vec3(1.8,.22,.34),vec3(2.4,1.95,.75),step(.5,kind));
        frag=vec4(col,mask*light);
      }`,
  });
  const sparks = new T.Points(geo, mat);
  sparks.frustumCulled = false;
  sparks.renderOrder = 3;
  scene.add(sparks);
}

// Hard-cut 3-step cel-shaded anime flames (paper-white core -> gold-orange -> vermilion -> dark ink rim!)
function popBlaze(scene, style) {
  const jets = [];
  const sources = ignition[style.id] || [];
  if (!sources.length) return () => {};
  const clock = { value: 0 };
  popCinders(scene, sources, clock);
  const geometry = new T.PlaneGeometry(1, 1);
  const fragmentShader = `${noise}
  varying vec2 st;uniform float time,seed,attenuation;
  varying float dist;
  void main(){
   float y=st.y*3.2;
   float x=(st.x-.5)*2.6;
   float lift=time*1.85+seed;
   vec2 q=vec2(x+seed,y-lift*.92);
   float warp=fBm(q*vec2(4.2,2.2));
   float tongue=fBm(q*vec2(7.5,2.8)+warp*1.25);
   float flank=abs(x-.14*y+.36*(warp-.5));
   float field=(.66-y*.56-flank*.95)+1.02*(tongue-.46)+.44*(warp-.5);

   // Hard-stepped graphic anime cel flame bands + crisp dark-plum comic outline!
   float outlineMask=smoothstep(-.05,-.01,field);
   float outerBand=smoothstep(.015,.045,field);
   float midBand=smoothstep(.16,.20,field);
   float coreBand=smoothstep(.34,.39,field);

   vec3 col=vec3(.11,.03,.12);                     // bold anime ink contour edge
   col=mix(col, vec3(1.25,.16,.28), outerBand);    // vivid Vocaloid vermilion
   col=mix(col, vec3(1.65,.62,.18), midBand);      // bright anime tangerine
   col=mix(col, vec3(2.15,1.88,1.25), coreBand);   // luminous paper-white core

   float fade=(1.-smoothstep(.95,1.25,abs(x)))*(1.-smoothstep(1.65,2.4,y));
   float alpha=outlineMask*fade*exp(-pow(dist*attenuation*.58,2.));
   if(alpha<.08) discard;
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
      jet.scale.set(size * 2.15, size * 3.1, 1);
      jet.position.set(x + offset, y + size * 1.48, z + size * 0.21 * j);
      jet.layers.set(1);
      jet.renderOrder = 1;
      scene.add(jet);
      jets.push(jet);
    }
    if (i < 2) {
      const glow = new T.PointLight(0xff4258, 1, Math.min(24, h * 3.7), 2);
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
          jet.distance ** 2 * (0.34 + 0.06 * Math.sin(t * 14 + jet.position.z));
      else
        jet.rotation.y = Math.atan2(camera.position.x - jet.position.x, camera.position.z - jet.position.z);
    }
  };
}

// Graphic 4-point star / diamond anime snow, mint sparkles, and crimson embers
function popFallout(scene, { hot, id }) {
  const indoor = [1, 2, 'relay', 13, 17, 18, 21, 22, 34].includes(id);
  const memory = id === 15;
  const count = indoor ? 1200 : hot ? 3400 : 4200;
  const geo = new T.BufferGeometry();
  let state = 13247;
  const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  geo.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: count * 3 }, rand), 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, strength: { value: indoor ? 0.65 : 1 } },
    vertexShader: `
   uniform float time,strength;
   varying float intensity,seed;
   void main(){
     seed=position.x;
     float a=position.y+time*${id === 2 ? '.25' : hot ? '.11*(.65+seed)' : '.052*(.58+seed)'};
     float u=fract(a);
     float wind=${id === 2 ? 'sin(time*1.5707963+seed*47.)*.4' : 'time*.62+sin(a*6.28+seed*18.)*.64'};
     vec3 p=vec3(mod(seed*52.+wind-cameraPosition.x,52.)-26.,
       (u-.5)*${hot ? '22.' : '-23.'},
       mod(position.z*46.-cameraPosition.z${id === 2 ? '+time*11.5' : ''},46.)-23.);
     float r=length(p);
     intensity=strength*smoothstep(.6,3.,r)*(1.-smoothstep(13.,22.,r))*smoothstep(0.,.12,u)*(1.-smoothstep(.87,1.,u));
     vec4 mv=viewMatrix*vec4(cameraPosition+p,1.);
     gl_Position=projectionMatrix*mv;
     gl_PointSize=clamp((38.+pow(position.z,5.)*82.)/max(1.,-mv.z),2.,15.);
   }`,
    fragmentShader: `
   varying float intensity,seed;
   void main(){
    vec2 q=abs(gl_PointCoord-.5)*2.;
    float shape=min(q.x+q.y, (q.x*.32+q.y)*(q.y*.32+q.x)*5.2);
    float a=1.-smoothstep(.56,.76,shape);
    if(a<.05) discard;
    vec3 c=${
      memory
        ? 'mix(vec3(.56,.96,.78),vec3(1.,.96,.82),step(.45,fract(seed*97.)))'
        : hot
          ? 'mix(vec3(.07,.03,.10),mix(vec3(1.8,.22,.34),vec3(1.,.94,.82),step(.72,fract(seed*315.))),step(.28,fract(seed*173.)))'
          : 'mix(vec3(.54,.96,.79),vec3(.96,.98,1.),step(.38,fract(seed*149.)))'
    };
    gl_FragColor=vec4(c,a*intensity*.95);
   }`,
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);
  return (t) => { mat.uniforms.time.value = t; };
}

export function v46Weather(scene, shell, style) {
  const loop = style.id === 2;
  const sky = loop ? null : popSky(scene, style);
  const debris = popFallout(scene, style);
  const air = style.hot && style.id !== 15 ? popBlaze(scene, style) : null;
  if (loop) passage(shell, scene);
  else if (!style.hot) accretions(scene, style.id);
  return (t, camera, cue) => {
    const local = loop ? corridorPhase(t, cue) * 4 : t;
    sky?.(t, camera);
    debris(local);
    air?.(t, camera);
  };
}
