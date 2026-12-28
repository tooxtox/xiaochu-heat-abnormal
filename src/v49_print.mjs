// The city, sea and original observatory share one exposure and ink pass.
// Render into linear light, then mix the pigments in display space.
import * as T from 'three';
import {glitchToggle} from './glitch.mjs';
import {cityInkFilaments} from './v35_city_ink_wrap.mjs';
import {air61,updateWeather,weatherUniforms} from './v61_weather.mjs';

const fragment=v61=>`
 ${v61?air61:""}
 uniform sampler2D plate,z;
 uniform vec2 pixel;
 uniform float heat,tick,kick,damage,exterior,enabled,pale;
 uniform vec4 inkField;
 uniform vec3 inkOrigin;
 uniform vec3 eyePoint;
 uniform mat4 inkUnproject;
 uniform float redInk, markCore, void59, void60;
 varying vec2 pos;
 float hash(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
 }
 vec3 print(vec3 linear){
  vec3 c=sqrt(max(vec3(.0),linear));
  float y=dot(c,vec3(.26,.63,.11));
  float red=smoothstep(.08,.42,c.r-c.g);
  float tone=mix(smoothstep(.032,.59,y),clamp(y,0.,1.),.56);
  vec3 shadow=mix(vec3(.033,.052,.127),vec3(.066,.036,.086),heat);
  vec3 slate=mix(vec3(.19,.34,.57),vec3(.52,.115,.146),heat);
  vec3 copper=mix(vec3(.61,.755,.88),vec3(1.,.49,.264),heat);
  vec3 ivory=vec3(1.,.959,.853);
  vec3 dye=mix(shadow,slate,smoothstep(.0,.42,tone));
  dye=mix(dye,copper,smoothstep(.42,.73,tone));
  dye=mix(dye,ivory,smoothstep(.73,1.,tone));
  vec3 sig=mix(vec3(.66,.048,.093),vec3(1.,.39,.135),smoothstep(.17,1.,c.r));
  dye=mix(dye,sig,red*.59);
  c=mix(c,dye,mix(.7,.27,exterior)-.24*pale);
  return mix(c,c*.92+vec3(.018,.024,.05),.64);
 }
 float gap(float d,vec2 p){
  return abs(d-texture2D(z,p).x)/max(.00004,1.-d);
 }
 ${cityInkFilaments}
 // V59's line on opaque architecture is a directional sheet of displaced space.
 // Angular lanes are sampled from the true black-star world origin, with
 // interruptions and surface-oriented fine splits instead of the old grid.
 float voidSurface(vec3 world,vec3 n,vec3 source,float sweep,float progress,float secs){
  vec3 p=world-source;float r=length(p.xz),a=atan(p.z,p.x),h=p.y;
  float warp=.11*sin(r*.09+h*.14)+.05*fold(r*.062,91.);
  float lane=(a+warp)*17.;float branch=filament(lane,.025,913.);
  float fine=filament((a+warp*.82)*44.+.11*sin(r*.24-h*.5),.018,37.);
  float breaks=smoothstep(-.46,.12,fold(r*.11+lane*.26+h*.04,82.));
  float weave=mix(.54,.90,abs(n.y));
  float across=filament(r*.12+h*.091+fold(a*9.2,14.)*.33-secs*.49,.023,131.);
  float reach=1.-smoothstep(sweep-10.,sweep+8.,r+abs(h)*.21+fold(a*9.,49.)*4.);
  return max(branch*weave,max(fine*.74*breaks,across*.45*breaks))*reach*(.80+.20*progress);
 }
 vec3 v45Plate(vec2 uv){
  vec3 rgb=max(texture2D(plate,uv).rgb,vec3(0.));
  float d=texture2D(z,uv).r;
  vec4 wp=inkUnproject*vec4(uv*2.-1.,d*2.-1.,1.);
  vec3 world=wp.xyz/wp.w;
  if(markCore>.5&&d<.999994&&distance(world,inkOrigin)<inkField.w*1.018) return vec3(0.,0.,1.);
  vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
  // The original V45 green marker identifies ground and wall filaments
  // for the white / red ink conversion. Opaque depth keeps the signal
  // off the sky and its real 3D branches behind foreground objects.
  if(d<.999994&&distance(world,eyePoint)<110.&&distance(world,inkOrigin)>inkField.w+1.){
   float signal=void59>.5?voidSurface(world,normal,inkOrigin,inkField.x,inkField.y,inkField.z):cityInkMask(world,normal,inkOrigin.xz,inkField.x,inkField.y,inkField.z,0.,0.);
   if(void60>.5){
    vec3 p=world-inkOrigin;float travel=length(p.xz)+abs(p.y)*.21;float angular=atan(p.z,p.x);
    float d=fract(travel*.087-inkField.z*4.6+.14*sin(angular*7.));float packet=smoothstep(.04,.27,d)*(1.-smoothstep(.70,.98,d));
    float d2=fract(travel*.151-inkField.z*7.4+.19*sin(angular*11.));
    signal*=.26+.74*max(packet,.67*smoothstep(.07,.19,d2)*(1.-smoothstep(.51,.91,d2)));
   }
   if(signal>.13)rgb=mix(rgb,vec3(.01,1.12,.014),signal*.44);
  }
  if(redInk>.5&&d<.99998){
   // Keep the red plate readable on V51's darker roofs. Mark their visible
   // depth discontinuities with the same ink channel as the V45 filaments.
   vec2 sampleOffset=1.52*pixel;
   float seam=max(gap(d,uv+vec2(sampleOffset.x,0.)),gap(d,uv-vec2(sampleOffset.x,0.)));
   seam=max(seam,max(gap(d,uv+vec2(0.,sampleOffset.y)),gap(d,uv-vec2(0.,sampleOffset.y))));
   rgb=mix(rgb,vec3(.011,.94,.02),.72*smoothstep(.084,.62,seam));
  }
  return sqrt(rgb);
 }
 void main(){
  vec2 uv=pos,v=uv-.5;
  if(inkField.x>0.){
   gl_FragColor=vec4(v45Plate(uv),1.);
   return;
  }
  ${v61?'uv=mirage61(uv);':''}
  float R=length(v*vec2(1.28,1.));
  float rnd=hash(vec2(floor(uv.y*85.),tick));
  float hit=enabled*(kick*.52+damage*.44);
  float cut=step(.902,rnd)*pow(abs(rnd-.95)*20.,1.7);
  uv.x+=hit*cut*(rnd-.95)*.88;
  vec2 offset=v*hit*smoothstep(.24,.82,R)*.042;
  vec3 base=texture2D(plate,uv).rgb;
  vec3 smear=texture2D(plate,uv-offset).rgb+texture2D(plate,uv-offset*.52).rgb;
  vec3 raw=mix(base,smear*.5,.29);
  ${v61?'raw=trail62(plate,uv,raw);':''}
  float d=texture2D(z,uv).r;
  float edge=gap(d,uv+vec2(pixel.x,0.))+gap(d,uv-vec2(pixel.x,0.))
            +gap(d,uv+vec2(0.,pixel.y))+gap(d,uv-vec2(0.,pixel.y));
  float contour=smoothstep(.083,.63,edge)*step(d,.99997);
  vec3 c=print(raw);
  c=mix(c,vec3(.041,.025,.085),contour*.38);
  ${v61?`
  float temp=energy61.x;
  float warm=smoothstep(.08,.58,c.r-c.b);
  c=mix(c,c*vec3(1.07,.99,.82)+vec3(.01,.004,0.),warm*temp);
  c=irradiate61(c,uv)+flare61(plate,uv)*.68;
  c=mix(c,1.-.16*exp(-max(c-.84,vec3(0.))*6.25),step(.84,c));
  `:''}
  vec3 fringe=print(texture2D(plate,uv+pixel*vec2(5.6*hit+1.2*cut,0.)).rgb);
  c.r=mix(c.r,fringe.r,.41*hit);
  float grain=hash(gl_FragCoord.xy+tick*7.);
  float ink=sin(dot(gl_FragCoord.xy,vec2(1.84,1.1)))*.008;
  c*=1.-.29*smoothstep(.35,.84,R);
  c+=(grain-.5)*.051+ink+.02*kick;
  gl_FragColor=vec4(mix(sqrt(max(raw,vec3(0.))),c,enabled),1.);
 }`;

export function createPrinter(renderer,v61=false){
 const u={...(v61?weatherUniforms():{}),plate:{value:null},z:{value:null},pixel:{value:new T.Vector2()},
  inkField:{value:new T.Vector4()},inkOrigin:{value:new T.Vector3()},
  eyePoint:{value:new T.Vector3()},inkUnproject:{value:new T.Matrix4()},redInk:{value:0},markCore:{value:0},void59:{value:0},void60:{value:0}};
 for(const k of ['heat','tick','kick','damage','exterior','enabled','pale'])u[k]={value:0};
 const pass=new T.Scene(), ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:u,depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 pos;void main(){pos=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:fragment(v61)
 }));
 pass.add(quad);
 const target=new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,samples:2,depthTexture:new T.DepthTexture(2,2)});
 u.z.value=target.depthTexture;u.plate.value=target.texture;
 return (scene,camera,w,h,edit,data,inkPass)=>{
  if(w!==target.width||h!==target.height){
   renderer.setSize(w,h,false);target.setSize(w,h);
   u.pixel.value.set(.88/w,.88/h);
  }
  if(v61)updateWeather(u,camera,target.depthTexture,w,h,edit,scene.userData.star,scene.userData.blackStar?.radius);
  u.heat.value=edit.heat;u.tick.value=Math.floor(edit.t*15);
  u.kick.value=glitchToggle.enabled?edit.kick:0;
  u.damage.value=glitchToggle.enabled?edit.damage:0;
  u.exterior.value=+edit.outside;u.pale.value=+edit.pale;u.enabled.value=+!data.v38GradeOff;
  u.inkField.value.x=0;u.void59.value=0;u.void60.value=0;
  if(inkPass){
   u.inkField.value.set(inkPass.sweep,inkPass.progress,inkPass.seconds,inkPass.radius);
   u.inkOrigin.value.copy(inkPass.position);
   u.eyePoint.value.copy(camera.position);
   u.inkUnproject.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
   u.redInk.value=+edit.redInk53;
   u.markCore.value=+Boolean(inkPass.markCore);u.void59.value=+Boolean(inkPass.void59);u.void60.value=+Boolean(inkPass.void60);
  }
  renderer.setRenderTarget(target);
  renderer.render(scene,camera);
  renderer.setRenderTarget(null);
  renderer.render(pass,ortho);
  return renderer.domElement;
 };
}
