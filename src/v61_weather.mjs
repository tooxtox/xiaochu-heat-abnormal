// The same depth pass is used in the tracking shots and the V47 sets. Only
// opaque surfaces receive heat. The glow of the visible plate is sampled last.
import * as T from 'three';

export function weatherUniforms(){
 return {
   dolly62:{value:new T.Vector4()},
   energy61:{value:new T.Vector4()}, world61:{value:new T.Matrix4()},
   sun61:{value:new T.Vector4()}, eye61:{value:new T.Vector3()},
   wind61:{value:new T.Vector4()}, depth61:{value:null}, step61:{value:new T.Vector2()}
 };
}

const screen = new T.Vector3();
export function updateWeather(u, camera, depth, w,h, e,center,radius,place=-1){
 const {heat,pulse,ash,fault,seed,shock}=e.thermal;
 u.energy61.value.set(heat,pulse,ash,fault);
 u.depth61.value=depth;
 u.eye61.value.copy(camera.position);
 const velocity=u.dolly62.value;
 velocity.set(.5,.5,0,0);
 if(e.speed>0){
  if(e.travel)screen.fromArray(e.travel);else screen.set(0,0,-1);
  screen.transformDirection(camera.matrixWorldInverse);
  if(screen.z<-.25){
   const lens=camera.projectionMatrix.elements;
   const gain=place===1?.74:place===2?.99:place===0?1.24:.94;
   velocity.set(.5-.5*lens[0]*screen.x/screen.z,.5-.5*lens[5]*screen.y/screen.z,e.speed*gain/97,Math.min(1,e.speed/7.2));
  }
 }
 u.world61.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
 u.step61.value.set(1/w,1/h);
 u.wind61.value.set(e.t,seed,place,shock);
 const out=u.sun61.value;
 out.set(.5,.5,0,0);
 if(center&&radius>.01){
   const distance=-screen.copy(center).applyMatrix4(camera.matrixWorldInverse).z;
   if(distance>camera.near){
     screen.copy(center).project(camera);
     out.set(screen.x*.5+.5,screen.y*.5+.5,camera.projectionMatrix.elements[5]*radius*.5/distance,distance);
   }
 }
}

export const air61 = /* glsl */ `
 uniform vec4 energy61, wind61, sun61, dolly62;
 uniform vec3 eye61;
 uniform mat4 world61;
 uniform vec2 step61;
 uniform sampler2D depth61;
 const vec2 aspect61=vec2(1.77777778,1.);
 float random61(vec2 p){
  vec3 f=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  f+=dot(f,f.yxz+33.33);
  return fract((f.x+f.y)*f.z);
 }
 float n61(vec2 p){
  vec2 cell=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 e=vec2(0.,1.);
  return mix(mix(random61(cell),random61(cell+e.yx),f.x),
             mix(random61(cell+e),random61(cell+e.yy),f.x),f.y);
 }
 vec3 space61(vec2 uv){
  vec4 s=world61*vec4(uv*2.-1.,texture2D(depth61,uv).x*2.-1.,1.);
  return s.xyz/s.w;
 }
 // Distance travelled over the exposure, projected along a surface's viewing
 // ray. Nearby guardrails streak, but the eclipse and far skyline stay sharp.
 vec3 trail62(sampler2D img, vec2 uv, vec3 original){
  if(dolly62.z<.001)return original;
  float d=distance(space61(uv),eye61);
  vec2 ray=uv-dolly62.xy;
  float edge=smoothstep(.16,.76,length(ray*aspect61));
  float reach=min(.112,dolly62.z/max(.51,d));
  float w=dolly62.w*edge*smoothstep(.001,.026,reach);
  if(w<.001)return original;
  vec2 v=ray*reach*(.66+.34*edge);
  vec3 row=original;
  for(int i=1;i<7;i++){
   float f=float(i)/6.;
   row+=texture2D(img,clamp(uv-v*f,.001,.999)).rgb;
  }
  return mix(original,row/7.,w*.81);
 }
 float ring61(vec2 p) { return abs(length((p-sun61.xy)*aspect61)-sun61.z); }
 // Uneven vertical convection cells, moving fast near the fire. Keep the
 // closest silhouettes steady. The signal fault is independent of air density.
 vec2 mirage61(vec2 p){
  float heat=energy61.x,t=wind61.x;
  float ds=length(eye61-space61(p));
  float pool=1.-smoothstep(.12,.77,p.y);
  float rim=step(.01,sun61.z)*exp(-ring61(p)*9.);
  float source=(.28+.62*pool+.40*rim+.24*energy61.y)*smoothstep(1.7,18.,ds);
  float w=n61(p*vec2(17.,7.)-vec2(.34,t*.88));
  vec2 v=p*vec2(78.,25.)-vec2(w*3.+.32*t,t*4.2);
  float w1=n61(v);
  float w2=n61(v*vec2(2.17,1.61)+vec2(w1*1.2,-t*2.5));
  float haze=heat*heat*source;
  vec2 flow=vec2((w-.5)*.94+(w1-.5)*.64+(w2-.5)*.27,
                 (w1-.5)*.36+(w2-.5)*.62);
  vec2 u=p+flow*vec2(.0058,.0076)*haze;
  if(energy61.w>.12){
   float scan=floor((p.y-.024*t)*51.);
   float code=random61(vec2(scan,wind61.y));
   float bit=random61(vec2(floor(1020.*p.y),wind61.y));
   float tear=smoothstep(.85,.995,code)*(.57+.43*bit);
   u.x+=sign(fract(code*71.)-.5)*.073*tear*energy61.w;
   u.y=mix(u.y,floor(u.y*162.)/162.,tear);
  }
  return clamp(u,.0001,.9999);
 }

 // Emission spills onto the facades in the path of the pressure wave. The
 // shallow seams use world coordinates so they move with the tracking camera.
 vec3 irradiate61(vec3 color, vec2 uv){
  float heat=energy61.x,ash=energy61.z,t=wind61.x,place=wind61.z;
  vec3 world=space61(uv);
  vec3 eyeRay=world-eye61;
  float dist=length(eyeRay);
  vec3 normal=cross(dFdx(world),dFdy(world));
  normal/=max(.0000001,length(normal));
  vec2 fromSun=(uv-sun61.xy)*aspect61;
  float r=length(fromSun);
  float limb=step(.001,sun61.z)*exp(-abs(r-sun61.z)*7.);
  float geometry=1.-smoothstep(65.,122.,dist);
  if(sun61.w>.01)geometry*=1.-smoothstep(sun61.w*.74,sun61.w*.962,dist);
  vec3 rgb=color;
  if(heat>.045 && geometry>.001){
   float edges=pow(1.-clamp(abs(dot(normal,eyeRay)/dist),0.,1.),2.);
   vec2 st=vec2(world.z+.42*world.x,world.y);
   float level=n61(st*.27+vec2(.05*t,-.37*t));
   float lick=n61(st*vec2(1.3,.52)-vec2(.36*t,1.43*t)+level*1.5);
   float fire=max(0.,level+.45*lick-.47);
   float bottom=1.-smoothstep(0.,7.,abs(world.y));
   float lamp=smoothstep(.27,.75,fire);
   float wave=energy61.y*.2+wind61.w*.23;
   float falloff=smoothstep(.6,5.,dist)*geometry;
   float spill=heat*falloff*((.045+.07*edges)*limb+ash*(.10+wave)*fire);
   // Side light from just above the curb. Dark gaps remain dark.
   float floorMask=place>-.5?1.-smoothstep(.08,.8,abs(world.y)):0.;
   float blaze=bottom*lamp*ash*ash*falloff*(1.-floorMask);
   float gain=(.52+wave)*blaze*(.32+.68*abs(normal.x));
   if(place==1.)gain*=.50;
   rgb+=vec3(1.,.21,.031)*(spill+gain);
   // Hairline heat checking in the refractory material, anti-aliased by distance.
   if(place!=1.&&heat>.45){
    float y=world.y+.43*world.x;
    vec2 q=vec2(world.z,y)*vec2(.4,.6);
    float line=sin(q.x*3.7+q.y*1.6+7.*n61(q)+2.7*n61(q*3.7));
    float gate=smoothstep(.53,.84,n61(q*.67+2.4))*smoothstep(.48,.81,heat);
    float w=max(.026,fwidth(line));
    float cinder=1.-smoothstep(.0,w*1.33,abs(line));
    float seam=cinder*gate*min(1.,.061/w)*falloff*(1.-floorMask)*(.39+.61*lick);
    rgb+=vec3(1.3,.33,.026)*seam*(.56+ash);
   }
  }
  return rgb;
 }

 // Anamorphic spill is derived solely from visible high-intensity pixels.
 // Thresholding before combining stops light bleeding through opaque rooftops.
 vec3 flare61(sampler2D image, vec2 uv){
   vec2 p=vec2(.00155,.00275);
   vec3 glow=vec3(0.);
   for(int i=0;i<4;i++){
    vec2 d=p;
    glow+=max(vec3(0.),texture2D(image,uv+d).rgb-vec3(.45,.34,.25));
    glow+=max(vec3(0.),texture2D(image,uv-d).rgb-vec3(.45,.34,.25));
    p=mat2(1.47,1.92,-.61,1.47)*p;
   }
   return min(vec3(.86),glow*.125)*vec3(.82,.45,.14)*energy61.x*.65;
 }
`;

