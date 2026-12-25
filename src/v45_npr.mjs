import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { cityInkFilaments } from './v35_city_ink_wrap.mjs';
import { Vector2, Color, Matrix4, Vector3, Vector4 } from 'three';
export function inkPass(gtao, w, h) {
  const pass = new ShaderPass({
    uniforms: {
      field: { value: new Vector4() },
      unproject: { value: new Matrix4() },
      epicentre: { value: new Vector3() },
      beam: { value: new Color() },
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
   uniform vec2 px;uniform vec3 beam;uniform float direction;
   uniform mat4 unproject;
   uniform vec4 field;
   uniform vec3 epicentre;
   ${cityInkFilaments}
   float depth(vec2 p){return .12/(1.-texture2D(dep,p).r*.99953846);}
   void main(){
    vec3 rgb=texture2D(tDiffuse,uv0).rgb;
    float d=depth(uv0);
    vec3 n=texture2D(norm,uv0).rgb;
    float edge=0.;
    for(int i=0;i<4;i++){
     vec2 p=uv0+px*vec2(i==0?-1.:i==1?1.:0.,i==2?-1.:i==3?1.:0.);
     edge=max(edge,max(smoothstep(.025,.19,(depth(p)-d)/d),smoothstep(.25,.61,length(n-texture2D(norm,p).rgb))*.61));
    }
    edge*=(1.-smoothstep(14.,62.,d))*(1.-smoothstep(.65,1.8,max(max(rgb.r,rgb.g),rgb.b)));
    // Integrate light through oblique slits up to the first surface.
    vec2 ray=(uv0-.5)*vec2(1.45,.82);
    float light=0.;
    float reach=min(30.,d);
    for(int i=0;i<12;i++){
      float z=reach*(float(i)+.5)/12.;
      vec2 p=ray*z;
      float x=p.x-direction*(.5*p.y+.14*z);
      float slit=abs(fract(x*.107+.23)-.5);
      light+=exp(-z*.065)*(1.-smoothstep(.025,.145,slit))*smoothstep(-4.,2.,p.y);
    }
    if(field.x>0. && d<110.){
     vec4 wp=unproject*vec4(uv0*2.-1.,texture2D(dep,uv0).r*2.-1.,1.);
     vec3 world=wp.xyz/wp.w;
     vec3 face=normalize(cross(dFdx(world),dFdy(world)));
     float signal=cityInkMask(world,face,epicentre.xz,field.x,field.y,field.z,0.,0.);
     if(signal>.13&&distance(world,epicentre)>field.w+1.)rgb=mix(rgb,vec3(.01,1.12,.014),signal*.44);
    }
    gl_FragColor=vec4(mix(rgb,vec3(.008,.013,.03),.38*edge)+beam*light*reach/180.,1.);
   }`,
  });
  pass.uniforms.norm.value = gtao.normalTexture;
  pass.uniforms.dep.value = gtao.depthTexture;
  pass.updateField = (scene, camera) => {
    const u = pass.uniforms;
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
