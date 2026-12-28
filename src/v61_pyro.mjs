// V61 · Fires in the city. The distant sources are the actual roof coordinates
// emitted while the model is built. In the street a receiver lights after the
// pressure front passes its Z. The return to the same street is a cooling fire.
import * as T from 'three';
import {rnd,smooth} from './v48_print.mjs';

const billboard=/* glsl */ `
 attribute vec4 origin61;
 attribute vec3 design61;
 uniform vec4 fire61;
 uniform vec4 blast61;
 varying vec2 p;
 varying vec4 params;
 varying float wind;
 void main(){
   float size=origin61.w;
   float seed=design61.x;
   float dt=blast61.x-max(.07,(origin61.z+66.)*.00423)-.05*fract(seed);
   float fire=smoothstep(.0,.32,dt)*blast61.y;
   float base=blast61.z;
   float burn=mix(base,1.,fire);
   float height=size*(.64+.36*burn);
   vec3 pos=origin61.xyz;
   float top=uv.y;
   wind=design61.y;
   vec3 right=normalize(vec3(viewMatrix[0].x,0.,viewMatrix[2].x));
   pos += right*(uv.x-.5)*height*design61.z;
   pos.y += (top-.04)*height;
   pos.x += wind*height*(top*top*.47+.035*sin(seed+1.5*fire61.x+top*2.6)*top);
   vec4 mv=viewMatrix*vec4(pos,1.);
   float depth=-mv.z;
   float farRoof=step(.5,blast61.w);
   float loss=mix(.14,.055,farRoof)*depth;
   float alpha=smoothstep(.6,4.2,depth)*(1.-smoothstep(5.,12.,loss));
   float rise=mix(1.,smoothstep(0.,.36+top*.78,dt),fire);
   params=vec4(seed,alpha*rise,depth,burn);
   p=vec2(uv.x*2.-1.,top);
   gl_Position=projectionMatrix*mv;
 }
`;

const furnace=/* glsl */ `
 varying vec2 p;
 varying vec4 params;
 varying float wind;
 uniform vec4 fire61,blast61;
 float rnd61(vec2 q){
   vec3 s=fract(q.xyx*vec3(.1497,.2183,.1198));
   s+=dot(s,s.yzx+31.137);
   return fract((s.x+s.y)*s.z);
 }
 float n61(vec2 q){
   vec2 i=floor(q),f=fract(q);
   f=f*f*(3.-2.*f);
   vec2 d=vec2(0.,1.);
   return mix(mix(rnd61(i),rnd61(i+d.yx),f.x),mix(rnd61(i+d),rnd61(i+1.),f.x),f.y);
 }
 float fbm61(vec2 p){
   mat2 m=mat2(1.74,-1.29,1.29,1.74);
   float a=n61(p);p=m*p+4.7;
   float b=n61(p);p=m*p+3.1;
   float c=n61(p);p=m*p+8.;
   return .52*a+.263*b+.143*c+.074*n61(p);
 }
 void main(){
   float seed=params.x,burn=params.w,t=fire61.x;
   float amount=params.y*burn;
   if(amount<.004)discard;
   float base=fire61.y;
   float s=1.03+.54*fract(seed);
   float y=p.y;
   vec2 uv=vec2(p.x*1.96+seed,y*7.5-t*s);
   float curl=fbm61(uv+vec2(-wind*t*.38,0.));
   float billow=fbm61(uv*1.84+vec2(curl*1.85,-.48*t));
   float core=abs(p.x+.53*(curl-.5)+.10*sin(7.*y+seed+t));
   float mass=1.72*curl+.77*billow-.58-core*1.18-.76*abs(y-.57);
   float s1=smoothstep(.01,.45,mass);
   float s2=smoothstep(.29,.61,mass);
   float turbulence=fbm61(vec2(p.x*5.4+1.7*curl+seed,13.*y-5.6*t));
   float tail=(.29+.62*turbulence+.31*billow-.94*core-2.46*y)*1.8;
   float tongue=smoothstep(.14,.38,tail);
   float hot=smoothstep(.24,1.01,tail+.16*curl);
   float a=(1.-smoothstep(.77,1.,abs(p.x)))*(1.-smoothstep(.67,1.,y))*smoothstep(.0,.046,y);
   float opacity=max(tongue,s1*.94)*amount*a;
   float rim=clamp(1.-s2,0.,1.)*smoothstep(.08,.41,y)*(.55+.45*curl);
   vec3 soot=mix(vec3(.012,.003,.009),vec3(.072,.031,.034),billow);
   float reflected=exp(-y*6.)*max(.0,1.8*curl-.30)+.21*rim;
   soot+=vec3(.53,.055,.004)*reflected;
   vec3 col=mix(soot,vec3(.89,.046,.003)+vec3(.97,.51,.067)*hot,tongue);
   col+=vec3(1.69,1.1,.32)*hot*hot*hot*fire61.w;
   float cool=1.-smoothstep(.08,.64,base);
   col=mix(col,max(col*.17,soot*.65),cool*.78);
   col=mix(col,vec3(.24,.055,.031),smoothstep(54.,164.,params.z)*.82);
   gl_FragColor=vec4(col,min(.94,opacity));
 }
`;

function batch(scene,sources,u){
 const plane=new T.PlaneGeometry(1,1),geo=new T.InstancedBufferGeometry();
 geo.setIndex(plane.index);
 for(const k of ['position','uv'])geo.setAttribute(k,plane.attributes[k]);
 geo.setAttribute('origin61',new T.InstancedBufferAttribute(new Float32Array(sources.flatMap(s=>s.slice(0,4))),4));
 geo.setAttribute('design61',new T.InstancedBufferAttribute(new Float32Array(sources.flatMap(s=>s.slice(4))),3));
 geo.instanceCount=sources.length;
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:billboard,fragmentShader:furnace,
  transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
 const o=new T.Mesh(geo,mat);
 o.frustumCulled=false;
 o.name='V61 · convection';
 o.renderOrder=.64;
 scene.add(o);
 return o;
}
export function createPyro(scene,roofs=null){
 const far=!!roofs;
 const sources=[];
 if(far){
   for(const [i,[x,y,z,w]] of roofs.entries()){
     if(rnd(i+460)>.51||Math.abs(x)>78||z< -306)continue;
     const k=5+Math.min(7,w)*(1+2.24*rnd(i*133));
     sources.push([x,y-.4,z,k,i*.761,.69+.34*rnd(i+31),.73]);
   }
 }else{
   for(let i=0;i<24;i++){
    const s=i%2===0?1:-1;
    sources.push([s*(3.48+rnd(i)*1.26),.02,10-3.34*i,3.6+rnd(i+201)*7.4,3.71*i,-s*.24,.55]);
   }
 }
 sources.sort((a,b)=>a[2]-b[2]);
 const fire=new T.Vector4(),blast=new T.Vector4();
 const root=batch(scene,sources,{fire61:{value:fire},blast61:{value:blast}});
 root.visible=false;
 return (e,enabled)=>{
   const {heat,ash,pulse}=e.thermal;
   const after=e.lens==='after';
   const active=far?0:after?.47-.24*e.p:e.strength>.30?e.strength:0;
   const base=far?smooth((heat-.24)/.61)*(.46+.48*ash):after?.18:.43*ash;
   const hit=far?-1:after?4+e.age:e.hit;
   root.visible=enabled&&(base>.002||active>.01&&hit>.02);
   fire.set(e.t,heat,ash,.70+.25*pulse);
   blast.set(hit,active,base,+far);
 };
}

