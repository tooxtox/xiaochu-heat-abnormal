// V47 Delicate Architectural Pen-Line, Heat-Shimmer Distortion & Atmospheric Shaft Pass.
// Replaces V46's thick cartoon G-pen outlines & comic screentones with fine editorial ink drafting,
// depth-masked thermal air refraction on fever venues, and soft Niigo-style misty light beams.
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { cityInkFilaments } from './v35_city_ink_wrap.mjs';
import { Vector2, Color, Matrix4, Vector3, Vector4 } from 'three';

export function v47InkPass(gtao, w, h) {
  const pass = new ShaderPass({
    uniforms: {
      field: { value: new Vector4() },
      unproject: { value: new Matrix4() },
      epicentre: { value: new Vector3() },
      beam: { value: new Color() },
      inkColor: { value: new Color('#111218') },
      inkStrength: { value: 0.30 },
      heatShimmer: { value: 0 },
      time: { value: 0 },
      direction: { value: 1 },
      tDiffuse: { value: null },
      dep: { value: null },
      norm: { value: null },
      px: { value: new Vector2(1 / w, 1 / h) },
    },
    vertexShader:
      'varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 uv0;
   uniform sampler2D tDiffuse,dep,norm;
   uniform vec2 px;
   uniform vec3 beam,inkColor;
   uniform float direction,inkStrength,heatShimmer,time;
   uniform mat4 unproject;
   uniform vec4 field;
   uniform vec3 epicentre;
   ${cityInkFilaments}
   float depth(vec2 p){return .12/(1.-texture2D(dep,p).r*.99953846);}
   void main(){
    float d0=depth(uv0);
    // Subtle depth-gated vertical heat-haze distortion in fever/thermal rooms (distant boiling air!)
    vec2 sampleUv=uv0;
    if(heatShimmer>0.001){
      float farMask=smoothstep(9.0,32.0,d0);
      float w1=sin(uv0.y*58.0-time*5.4+uv0.x*11.0);
      float w2=cos(uv0.y*96.0-time*8.2-uv0.x*17.0)*0.45;
      vec2 disp=vec2((w1+w2)*0.00145, sin(uv0.x*42.0+time*4.1)*0.00055)*heatShimmer*farMask;
      vec2 cand=clamp(uv0+disp, vec2(0.001), vec2(0.999));
      // Only refract if target sample is also behind foreground so near objects never bleed
      if(depth(cand)>7.5) sampleUv=cand;
    }

    vec3 rgb=texture2D(tDiffuse,sampleUv).rgb;
    float d=depth(sampleUv);
    vec3 n=texture2D(norm,sampleUv).rgb;

    // Hair-fine 4-tap architectural pen linework (delicate Mitsubachi/iyowa ink touch, never blocky comic borders)
    float dEdge=0., nEdge=0.;
    for(int i=0;i<4;i++){
      vec2 dir=vec2(i==0?-1.:i==1?1.:0., i==2?-1.:i==3?1.:0.);
      vec2 p=sampleUv+px*dir*0.92;
      float dp=depth(p);
      dEdge=max(dEdge, smoothstep(.030, .17, (dp-d)/max(d,.15)));
      nEdge=max(nEdge, smoothstep(.28, .66, length(n-texture2D(norm,p).rgb)));
    }
    float distFade=1.-smoothstep(16., 66., d);
    float brightProtect=1.-smoothstep(.88, 1.85, max(max(rgb.r,rgb.g),rgb.b));
    float edge=max(dEdge, nEdge*0.52)*distFade*brightProtect;

    // Soft atmospheric light shafts (gentle diffused beams, no hard pop stripes)
    vec2 ray=(sampleUv-.5)*vec2(1.45,.82);
    float light=0.;
    float reach=min(30.,d);
    for(int i=0;i<10;i++){
      float z=reach*(float(i)+.5)/10.;
      vec2 p=ray*z;
      float x=p.x-direction*(.48*p.y+.14*z);
      float slit=abs(fract(x*.102+.23)-.5);
      light+=exp(-z*.068)*(1.-smoothstep(.02,.18,slit))*smoothstep(-4.,2.2,p.y);
    }

    // Authentic iyowa vermilion-crimson architectural radiation filaments on city line-art beats
    if(field.x>0. && d<110.){
      vec4 wp=unproject*vec4(sampleUv*2.-1.,texture2D(dep,sampleUv).r*2.-1.,1.);
      vec3 world=wp.xyz/wp.w;
      vec3 face=normalize(cross(dFdx(world),dFdy(world)));
      float signal=cityInkMask(world,face,epicentre.xz,field.x,field.y,field.z,0.,0.);
      if(signal>.14 && distance(world,epicentre)>field.w+1.){
        rgb=mix(rgb, vec3(.96, .20, .11), signal*.42);
      }
    }

    vec3 inked=mix(rgb, inkColor, inkStrength*edge);
    gl_FragColor=vec4(inked + beam*light*reach/175., 1.);
   }`,
  });
  pass.uniforms.norm.value = gtao.normalTexture;
  pass.uniforms.dep.value = gtao.depthTexture;
  pass.updateField = (scene, camera, t = 0) => {
    const u = pass.uniforms;
    const mood = scene.userData.v47Mood || 'nocturne';
    u.time.value = t;
    u.heatShimmer.value = mood === 'fever' ? 1.0 : mood === 'bleached' ? 0.35 : 0.0;
    u.inkColor.value.set(mood === 'bleached' ? '#24201e' : mood === 'fever' ? '#140908' : '#0b0d14');
    u.inkStrength.value = mood === 'bleached' ? 0.46 : mood === 'fever' ? 0.28 : 0.26;

    const star = scene.userData.blackStar;
    u.field.value.x = 0;
    if (!star || !scene.userData.star) return;
    const v = star.weather;
    if (!v.ink) return;
    u.field.value.set(40 + 115 * v.progress, v.progress, v.seconds, star.radius);
    u.epicentre.value.copy(star.position);
    u.unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  };
  return pass;
}
