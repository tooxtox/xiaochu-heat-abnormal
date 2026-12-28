// V49 • 波間. The grid follows the lens, the water stays in world space.
// All colour values below are linear. The room owns the print and display passes.
import * as THREE from 'three';

// Spend the subdivisions close to the waterline. Smaller ripples are filtered
// out as the grid opens towards the horizon, before they can alias on the mesh.
function fan(wide) {
  const cols = 160, rows = 144, stride = cols+1;
  const xyz = new Float32Array(stride*(rows+1)*3);
  const indices = new Uint16Array(cols*rows*6);
  let i=0, j=0;
  for(let r=0; r<=rows; ++r) {
    const d = 4.5*Math.expm1(r/rows*Math.log1p(664/4.5)) - 1.4;
    const half = (wide?6.5:4.5) + Math.max(d,0)*(wide?2.75:1.83);
    for(let c=0; c<=cols; ++c) {
      const x = 2*c/cols-1;
      xyz[i++] = x*(.75+.25*x*x)*half;
      xyz[i++] = 0;
      xyz[i++] = -d;
      if(r<rows && c<cols) {
        const p=r*stride+c;
        indices[j++]=p; indices[j++]=p+1; indices[j++]=p+stride;
        indices[j++]=p+stride; indices[j++]=p+1; indices[j++]=p+stride+1;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(xyz,3));
  geometry.setIndex(new THREE.BufferAttribute(indices,1));
  return geometry;
}

// Filtered two-channel random field for broken pen strokes. Seeded once so a
// render that starts halfway through the shot gets the same water as a scrub.
function stipple() {
  let seed=49315;
  const bytes=new Uint8Array(128*128*2);
  for(let i=0;i<bytes.length;++i) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    bytes[i]=seed>>>24;
  }
  const map = new THREE.DataTexture(bytes,128,128,THREE.RGFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

const swell = /* glsl */ `
  uniform float seconds, storm;
  varying vec3 sea;
  varying vec2 slope;
  varying float pressure;

  void wave(vec2 dir, float k, float amplitude, float speed, float phase,
            vec2 origin, inout vec3 p) {
    float angle = k*dot(dir,origin)-speed*seconds+phase;
    float rise = amplitude*sin(angle);
    float run = amplitude*cos(angle);
    p.y += rise;
    p.xz += .77*dir*run;
    slope += dir*(run*k);
    pressure += rise*k;
  }
  void main() {
    float d = -position.z;
    vec2 origin = position.xz + cameraPosition.xz;
    vec3 p = vec3(origin.x,0.,origin.y);
    float amp = .34 + .66*storm;
    slope=vec2(0.);
    pressure=0.;
    wave(vec2( .214,.977), .382, .68*amp, 1.944, .2, origin,p);
    wave(vec2(-.408,.913), .614, .36*amp, 2.453, 2.9, origin,p);
    wave(vec2(-.126,.992),1.112, .15*amp*(1.-smoothstep(38.,96.,d)),3.31,1., origin,p);
    wave(vec2( .672,.741),1.635, .096*amp*(1.-smoothstep(20.,45.,d)),4.00,5., origin,p);
    wave(vec2(-.283,.959),3.104, .047*amp*(1.-smoothstep(10.,23.,d)),5.52,4., origin,p);
    slope /= max(.36,1.-.75*pressure);
    pressure /= amp;
    sea=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;

const woodcut = /* glsl */ `
  uniform float seconds, storm;
  uniform vec3 star;
  uniform sampler2D grain;
  varying vec3 sea;
  varying vec2 slope;
  varying float pressure;

  const vec3 ink=vec3(.006,.013,.038);
  const vec3 navy=vec3(.018,.044,.108);
  const vec3 cobalt=vec3(.058,.135,.242);
  const vec3 pale=vec3(.184,.336,.449);
  const vec3 shell=vec3(.63,.777,.777);
  const vec3 amber=vec3(1.13,.834,.529);

  void main() {
    vec2 delta=sea.xz-cameraPosition.xz;
    float d=length(delta);
    vec2 ray=delta/max(.001,d);
    vec2 sun=normalize(star.xz-cameraPosition.xz);
    // Elongated strokes advect with the waves. A second scale breaks up the
    // contour at the top of each roller without a screen-space noise overlay.
    vec2 drift=sea.xz-vec2(.37,1.12)*seconds;
    drift.y+=.23*sea.y;
    vec2 broad=texture2D(grain,drift*vec2(.69,4.9)/128.).rg-.5;
    vec2 fine=texture2D(grain,(drift+vec2(.66*seconds,.27*seconds)+broad*.09)*vec2(3.4,19.)/128.).rg-.5;
    float chop=.64*broad.x+.35*fine.x;
    float ridge=pressure+.32*chop;
    vec2 face=slope+vec2(.15*broad.y,.38*chop)*(.7+.4*storm);
    float light=dot(face,vec2(-.45,-.88))+.21*ridge;
    float aa=clamp(.55*fwidth(light),.013,.13);
    vec3 print=mix(ink,navy,smoothstep(-.148-aa,-.148+aa,light));
    print=mix(print,cobalt,smoothstep(.022-aa,.022+aa,light));
    print=mix(print,pale,smoothstep(.204-aa,.204+aa,light));
    float edge=clamp(.58*fwidth(ridge),.009,.139);
    float crest=.49-.16*storm;
    // Parallel foam lines surround the ink shadow of a crest.
    float curl=1.-smoothstep(.012,.025+edge,abs(ridge-crest+.089));
    float wake=smoothstep(crest-edge,crest+edge,ridge+.127*fine.y);
    print=mix(print,shell,max(curl*smoothstep(-.03,.31,broad.y)*.88,wake*.82));
    print=mix(print,vec3(.18,.34,.445),smoothstep(42.,230.,d)*.82);
    // The projected axis of the star stays locked in perspective as the
    // camera races forward. The half vector selects individual shining facets.
    float axis=ray.x*sun.y-ray.y*sun.x;
    float nearView=1.-smoothstep(5.,142.,d);
    float sigma=.041+(.068+.036*storm)*nearView;
    float bend=.24*face.x+.035*broad.y;
    float deviation=abs(axis+bend)/sigma;
    float stripe=1.-smoothstep(.09,1.44,deviation);
    float halfSlope=.5*(max(0.,star.y)/max(length(star.xz-cameraPosition.xz),1.)
                       - (cameraPosition.y-sea.y)/max(1.,d));
    float facet=abs(dot(face,sun)-halfSlope);
    float broken=.19+.32*stripe-.61*facet+.73*broad.y+.4*fine.y;
    float sparkle=smoothstep(.29,.38,broken)*smoothstep(.09,.37,stripe);
    print=mix(print,amber,stripe*.24+sparkle*.76);
    gl_FragColor=vec4(print,1.);
  }
`;

export function createTide(scene,wide=false) {
  const uniforms={
    seconds:{value:0}, storm:{value:0}, star:{value:new THREE.Vector3(0,0,-155)},
    grain:{value:stipple()},
  };
  const material = new THREE.ShaderMaterial({uniforms,vertexShader:swell,fragmentShader:woodcut});
  material.addEventListener('dispose',()=>uniforms.grain.value.dispose());
  const mesh=new THREE.Mesh(fan(wide),material);
  mesh.name='v49 • tide';
  mesh.frustumCulled=false;
  scene.add(mesh);
  return function update(camera,t,star,storm) {
    uniforms.seconds.value=t;
    uniforms.star.value.copy(star);
    uniforms.storm.value=THREE.MathUtils.clamp(storm,0,1);
  };
}
