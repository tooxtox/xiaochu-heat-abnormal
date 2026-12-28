// V55 / WITNESS: every cut is seekable; arrows and blast travel in world space.
// Windows are a separate picture edit; no new lyric events or audio clock.
import * as T from 'three';
import {createCity} from './v58_city.mjs';
import {actor} from './v48_print.mjs';
import {harbor62} from './v62_harbor.mjs';
import {escapeLens} from './v62_motion.mjs';
import {drawCinders} from './v62_cast.mjs';
import {comicClock,makeBreakables} from './v58_combat.mjs';
import {createDepthField} from './v60_depthfield.mjs';
import {createCorona} from './v61_corona.mjs';
import {createPyro} from './v61_pyro.mjs';
import {createAsphalt} from './v61_asphalt.mjs';
import {witnessLens61,heatedRibbons} from './v61_optics.mjs';
import {weatherUniforms,updateWeather} from './v61_weather.mjs';
import {cityDetails,portDetails,hallDetails,beamLights} from './v58_detail.mjs';

const clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>(x=clamp(x),x*x*(3-2*x));
const mix=T.MathUtils.lerp, TAU=Math.PI*2;
const rand=i=>{const q=Math.sin(i*127.1+17.3)*43758.5453;return q-Math.floor(q)};
export const witnessCuts=[
 // start, end, lens, event peak (seconds from cut), strength, starting Z
 [6.55,10.25,'listen',2.60,.18,23], [24.90,28.55,'rail',2.65,.32,18],
 [55.75,61.35,'shelter',2.72,.70,22], [64.80,68.55,'run',1.74,.46,19],
 [92.25,96.05,'listen',2.68,.25,9], [128.60,134.35,'rail',3.22,.83,16],
 [152.80,159.45,'run',3.60,.86,22], [189.20,193.55,'shelter',2.48,.78,14],
 [212.72,216.23,'listen',2.18,.98,11], [216.23,222.08,'breach',2.60,1,16],
 [232.20,236.85,'after',1.55,.16,8],
];
export function witnessAt(t){
 const i=witnessCuts.findIndex(c=>t>=c[0]&&t<c[1]); if(i<0)return null;
 const [start,end,lens,peak,strength,z]=witnessCuts[i];
 const age=t-start, hit=age-peak;
 return {i,t,age,lens,hit,strength,z,p:age/(end-start),build:smooth((age-.16)/Math.max(.3,peak-.28)),
  recoil:hit<0?0:Math.exp(-hit*5)*Math.sin(hit*14)*strength};
}
const corePos=new T.Vector3(3.5,18,-63);
const boltEnd=new T.Vector3(-2.95,.85,22);

function basic(hex){return new T.MeshLambertMaterial({color:hex,emissive:'#342738',emissiveIntensity:.12})}
function addBoxes(root,defs){
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),basic(0xffffff),defs.length),dummy=new T.Object3D();
 defs.forEach(([x,y,z,w,h,d,col,rz=0],i)=>{dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,0,rz);
  dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(col))});
 root.add(mesh);return mesh;
}
function dress(scene){
 const solids=[],marks=[];const box=(...d)=>solids.push(d),mark=(...d)=>marks.push(d);
 box(0,-.22,-50,11,.38,180,'#292b42');
 for(const s of [-1,1]){
  box(s*5.8,-.085,-50,1.16,.30,180,'#5b5262');
  box(s*5.26,.014,-50,.065,.025,180,'#c0a9ad');
  for(let j=0;j<22;j++){const z=29-j*6.7;
   if(j%3!==1){box(s*4.9,.49,z,.10,.98,.10,'#131a33');mark(s*4.9,.78,z,.115,.14,.115,'#f3a34a');}
   if(j%3===0)box(s*4.9,.68,z-3.35,.065,.07,6.7,'#908792');
   mark(s*3.6,.002,z,.08,.015,3.5,'#9892a5');
  }
 }
 for(let j=0;j<12;j++){mark(-3.25+j*.58,.012,-8,.29,.017,3.6,'#9f98ab');}
 for(let z=-62;z<31;z+=5){mark(0,.008,z,.13,.015,2,'#dcb966');}
 // A repeated shelter gives the camera a local reference. Its poles briefly
 // occlude the star; no camera-space masking or imaginary foreground wipes.
 for(const zz of [17,1,-23]){
  for(const z of [zz,zz-4.0]){box(-3.5,1.59,z,.16,3.18,.17,'#162038');mark(-3.5,1.32,z,.175,.22,.18,'#a5cdd0');
   box(-6.2,1.59,z,.16,3.18,.17,'#23253a');}
  box(-4.9,3.19,zz-2,3.25,.16,4.7,'#333247');mark(-3.32,3.16,zz-2,.10,.075,4.65,'#e9c497');
  box(-5.86,.57,zz-2,.68,.13,3.5,'#6d6272');box(-5.9,1.31,zz-2,.12,1.2,3.5,'#464960');
 }
 // Signal gantries / suspended warning strips.
 for(const zz of [-45,-15]){
  for(const s of [-1,1])box(s*6.4,2.5,zz,.31,5,.33,'#252a40');
  box(0,5.1,zz,13,.22,.25,'#34364b');box(3.1,4.78,zz,2.8,.56,.21,'#151a2d');
  for(let j=0;j<8;j++)mark(1.97+j*.31,4.78,zz+.12,.17,.13,.03,j%3?'#c7ab83':'#e66d68');
 }
 // V58 facades are supplied by the actual detachable detailed structure.
 addBoxes(scene,solids);addBoxes(scene,marks);
}
// Distinct places along the escape route. The harbor opens to the sky;
// the relay hall encloses the observer in glass and machine racks.
function harbor(root){
 const blocks=[],marks=[],b=(...a)=>blocks.push(a),m=(...a)=>marks.push(a);
 b(0,-.3,-42,10,.6,173,'#b3a195');b(0,-.10,-42,9.3,.16,170,'#cfb7a7');
 b(0,-1.6,-42,160,.10,300,'#937c92');
 for(let j=0;j<35;j++){
  const z=27-j*4.6;m(0,.013,z,8.8,.015,.036,'#9b858e');m(4.43,.017,z,.32,.020,2.3,'#6e575d');
  m(-4.43,.017,z,.32,.020,2.3,'#6e575d');
  for(let k=0;k<6;k++)m((rand(j*41+k)-.5)*76,-1.53,z+rand(j*37+k)*4,.9+5.4*rand(j*83+k),.021,.06,'#dec5bb');
  for(const zOff of [-4.35,4.35]){
   b(zOff,1.02,z,.12,2.04,.12,'#524756');
   b(zOff,1.50,z-2.28,.13,.12,4.55,'#554654');
   b(zOff,.48,z-2.28,.10,.08,4.55,'#554654');
  }
 }
 // Boat-booms, gantry cranes and the shelter roof against a luminous horizon.
 for(let j=0;j<5;j++){
  const z=10-29*j,x=j%2===0?17:-19;
  b(x,9,z,1.05,18,1.10,'#80646c');
  b(x*.55,17.8,z,Math.abs(x)*.95,.46,.65,'#594354');
  b(x*.12,15.8,z,.045,4.1,.05,'#514153');
  b(x*.12,13.6,z,.50,.38,.38,'#d39884');
  b(-x*.65,2.40,z-6.0,4.4,4.8,8.3,'#a2878a');
  m(-x*.65,3.7,z-1.78,3.8,.24,.07,'#f1d4af');
 }
 for(const z of [18,14]){
  b(-3.60,1.64,z,.15,3.28,.16,'#5a4755');b(-6.35,1.64,z,.15,3.28,.16,'#5a4755');
 }
 b(-4.91,3.34,16,3.21,.21,4.7,'#655267');b(-4.91,3.21,16,3.05,.05,4.4,'#f5d1ac');
 b(-5.85,.51,16,.70,.13,3.45,'#674c59');
 addBoxes(root,blocks);addBoxes(root,marks);
}
function relay(root,v62){
 if(v62){
  const ribs=[];
  for(const s of [-1,1]){
   ribs.push([s*10,4.85,-42,.58,10.8,161,'#213647']);
   for(let i=0;i<21;i++){
    const z=24-i*6.8;
    ribs.push([s*2.35,8.13,z,.19,.10,5.47,'#a2c9d6']);
    ribs.push([s*3.7,.029,z,.09,.026,5.47,'#668191']);
   }
  }
  ribs.push([0,4.7,-111,20,10,.78,'#121e2b']);
  for(let k=-4;k<=4;k++)ribs.push([k*1.99,4.31,-110.5,.091,7.54,.15,'#acdcdc']);
  addBoxes(root,ribs);
  const gate=new T.Mesh(new T.TorusGeometry(3.8,.18,6,64),new T.MeshBasicMaterial({color:'#f68b52'}));
  gate.position.set(0,4.19,-109);root.add(gate);
 }
 const blocks=[],light=[],b=(...a)=>blocks.push(a),m=(...a)=>light.push(a);
 b(0,-.17,-42,20,.33,160,'#2c5158');b(0,9.7,-42,19,.4,160,'#162f38');
 for(let i=0;i<22;i++){
  const z=29-i*6.8;
  b(0,8.7,z,19,.6,.41,'#182e36');m(0,8.32,z+.12,8,.06,.23,'#a9fff0');
  b(0,.018,z,8,.02,.05,'#719496');
  for(const sign of [-1,1]){
   const x=sign*6.2;b(x,4.35,z,.49,8.7,.45,'#2c525b');
   b(sign*8.25,3.48,z-2.9,4.1,6.96,5.72,'#355058');
   b(sign*5.70,1.79,z-2.9,.85,3.58,5.42,'#203c43');
   for(let k=0;k<6;k++){
    m(sign*5.23,.51+.44*k,z-2.9,.04,.085,4.31,k%2?'#395e65':'#67caaa');
    if((i+k)%3)m(sign*5.20,.53+.44*k,z-1.58,.05,.15,.13,'#f5c17b');
   }
   b(sign*4.7,.52,z,.18,1.04,.19,'#1d3c45');b(sign*4.7,1.0,z-3.37,.12,.09,6.75,'#81b0b0');
   m(sign*4.34,.018,z,.10,.025,6.5,'#87cbc1');
  }
 }
 addBoxes(root,blocks);addBoxes(root,light);
}
const skyVert='varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const skyFrag=`varying vec3 ray;uniform float hit,clk,place;
 float h(vec2 p){return fract(sin(dot(p,vec2(91.13,57.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){vec3 r=normalize(ray);float q=max(0.,r.y);vec3 c=mix(vec3(.52,.33,.43),vec3(.045,.065,.16),smoothstep(0.,.62,q));vec2 uv=r.xz/(.2+q)*vec2(1.,4.);float f=n(uv+vec2(clk*.015,0.))*.69+.31*n(uv*3.);c=mix(c,vec3(.16,.115,.24),smoothstep(.42,.63,f)*.52);if(place>.5&&place<1.5){
 vec3 dawn=mix(vec3(.99,.81,.67),vec3(.52,.45,.69),smoothstep(0.,.69,q));
 c=mix(dawn,vec3(.91,.66,.69),f*.45);c+=vec3(.10,.05,.02)*sin(f*13.);
 }else if(place>=1.5)c=mix(c,vec3(.10,.44,.43),.66);
 c+=vec3(.3,.08,.38)*hit;gl_FragColor=vec4(c,1.);}`;
const vert='varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const haloFrag=`varying vec2 v;uniform float age,charge,blast,strength;
 void main(){vec2 p=(v-.5)*2.;float r=length(p),a=atan(p.y,p.x);float body=.255-.092*charge+.09*blast;
 float brim=abs(r-body);float edge=exp(-brim*135.);float glow=exp(-brim*21.);float turn=a+age*1.7;
 float spiral=abs(sin(2.*turn+16.*r+charge*6.));float fil=(1.-smoothstep(.035,.17,spiral))*exp(-abs(r-body-.11)*7.3);
 float spoke=pow(max(0.,cos(9.*a+sin(a*6.+age)*1.6)),22.)*exp(-r*5.)*blast;
 float op=step(r,body)*.99+edge+.74*glow+.58*fil*charge+spoke*2.;
 float strand=exp(-abs(sin(3.*a+10.*r-age*3.2+2.*sin(5.*r)))*16.)*smoothstep(body,body+.03,r)*(1.-smoothstep(.48,1.,r));
 float filament=exp(-abs(sin(2.*a-9.*r+age*2.))*28.)*exp(-abs(r-.56)*5.);
 op+=charge*(.87*strand+.42*filament);
 vec3 c=mix(vec3(.54,.18,.95),vec3(.07,.81,.85),smoothstep(-.45,.68,sin(a+age*.45)));
 c=mix(c,vec3(.98,.83,1.),edge*.89+blast*.15);
 c=mix(c,vec3(.78,.52,1.),clamp(strand*.5,0.,.55));c=mix(c,vec3(.027,.014,.069),1.-smoothstep(body-.017,body,r));
 gl_FragColor=vec4(c,clamp(op*strength,0.,1.)*(1.-smoothstep(.82,1.,r)));}`;
// Crossed luminous ribbons draw a world-anchored, tapered turbulent pulse.
// Additive UV emission leaves a soft corona and a moving irregular white edge.
const beamFrag=`varying vec2 v;uniform float clock,phase,energy,slice;
 float hash(vec2 n){return fract(sin(dot(n,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 x){vec2 a=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.y);}
 void main(){float y=v.y,z=2.*v.x-1.;float clock2=clock*23.;
 float r=abs(z+.11*sin(y*11.+clock2+slice)+.085*sin(y*32.-clock2));
 float envelope=smoothstep(0.,.045,y)*(1.-smoothstep(.91,1.,y));
 float width=mix(.22,.6,y)*(1.+.12*sin(y*26.-clock*48.));
 float edge=abs(r-width*(.87+.15*noise(vec2(y*36.-clock*19.,slice*11.))));
 float sheath=exp(-pow(r/(width+.03),2.)*2.6);float hair=exp(-edge*72.);
 float envelope2=exp(-abs(r-width*(1.18+.08*sin(y*28.+clock*35.)))*29.);
 float stripe=exp(-abs(r-width*.72+.045*sin(y*27.-clock*64.))*75.);
 float fil=exp(-abs(z+.18*sin(y*24.-clock2*1.3+slice)+.18*sin(y*11.+clock2))*52.);
 float central=exp(-pow(r/(.14+.12*noise(vec2(y*24.,clock*33.))),2.));
 float pulse=.74+.26*sin(y*31.-clock*81.);
 vec3 color=vec3(.35,.10,1.)*sheath+vec3(.94,.38,1.)*hair+vec3(.25,1.,.94)*fil*.92+vec3(1.,.94,.98)*central+vec3(.21,.92,1.)*envelope2*.42+vec3(.75,.46,1.)*stripe*.64;
 float a=(.43*sheath+.92*hair+.85*fil+.91*central+envelope2*.32+stripe*.41)*energy*envelope*pulse;
 gl_FragColor=vec4(color,a*slice); }`;
function effect(scene,v61,corePos,axis,boltLength){
 const root=new T.Group();scene.add(root);
 const u={age:{value:0},charge:{value:0},blast:{value:0},strength:{value:1}};
 const halo=new T.Mesh(new T.PlaneGeometry(71,71),new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:vert,fragmentShader:v61?haloFrag61:haloFrag}));
 halo.position.copy(corePos);halo.renderOrder=3;root.add(halo);
 if(v61)halo.material.uniforms.strength.value=1;
 const head=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({uniforms:{age:{value:0},strength:{value:0}},transparent:true,vertexShader:vert,depthWrite:false,fragmentShader:`varying vec2 v;uniform float age,strength;
 void main(){vec2 p=2.*v-1.;float r=length(p),a=atan(p.y,p.x);float warp=r+.042*sin(a*8.+age*31.)+.035*sin(a*17.-age*19.);float skin=exp(-abs(warp-.36)*38.);float rim=exp(-abs(warp-.52)*32.);float glow=exp(-abs(warp-.41)*7.);
 float flame=exp(-abs(sin(a*7.+r*18.-age*27.))*12.)*exp(-abs(r-.62)*5.);
 vec3 col=mix(vec3(.56,.08,.97),vec3(.12,1.,.99),smoothstep(-.5,.65,sin(a*2.+r*7.+age*19.)));
 col=mix(col,vec3(1.,.91,1.),clamp(skin*.96+rim*.55,0.,1.));float alpha=clamp(skin+rim*.65+glow*.75+flame*.70,0.,1.);
 if(warp<.26){alpha=.97;col=vec3(.028,.017,.075);}gl_FragColor=vec4(col,alpha*strength*(1.-smoothstep(.8,1.,r)));}`}));
 if(v61){
  head.material.fragmentShader=head.material.fragmentShader
    .replace('vec3(.56,.08,.97)','vec3(1.,.16,.03)')
    .replace('vec3(.12,1.,.99)','vec3(1.,.82,.32)');
 }
 head.renderOrder=5;root.add(head);
 const glowMat=(col,op=.9)=>new T.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false,side:T.DoubleSide});
 const rings=Array.from({length:7},(_,i)=>{const o=new T.Mesh(new T.TorusGeometry(1,i===0?.027:.012,6,100),glowMat(v61?['#ffeca4','#ff4522','#f49c41'][i%3]:i%3===0?'#d7c7ff':i%3===1?'#8551e5':'#99dddd'));root.add(o);o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis);return o});
 const ribbons=Array.from({length:6},(_,j)=>{
  const u={clock:{value:0},phase:{value:0},energy:{value:0},slice:{value:j===0?1:.72}};
  const mat=new T.ShaderMaterial({uniforms:u,vertexShader:vert,fragmentShader:v61?heatedRibbons:beamFrag,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const o=new T.Mesh(new T.PlaneGeometry(1,1),mat);root.add(o);return o;
 });
 const side=new T.Vector3(),normal=new T.Vector3(),basis=new T.Matrix4(),toEye=new T.Vector3();
 const flare=new T.PointLight(v61?'#ff733a':'#e3a2ff',0,145,1.4);root.add(flare);flare.position.copy(corePos);
 // A small pool of fragments stores only design seeds; age is calculated from
 // shock arrival at each object's true Z, not from previous rendered frame.
 const chips=new T.InstancedMesh(new T.TetrahedronGeometry(1),basic(0xffffff),105);chips.frustumCulled=false;root.add(chips);
 const chipsSeed=Array.from({length:105},(_,i)=>[(rand(i*13)-.5)*12,rand(870+i)*1.95,24-rand(i*7+1)*78,.025+rand(i+37)**2*.17,rand(i+560)]);
 chipsSeed.forEach((_,i)=>chips.setColorAt(i,new T.Color(['#5c476d','#c6aec9','#5c8394','#e4c5a1'][i%4])));
 const dummy=new T.Object3D();
 return (camera,e)=>{
  const {age,hit,strength}=e;const charge=e.build*(hit<0?1:Math.exp(-hit*3.1));
  const blast=hit<0?0:Math.exp(-hit*1.95)*strength;
  halo.quaternion.copy(camera.quaternion);halo.scale.setScalar(e.lens==='breach'?1.73-.28*charge+.16*blast:e.lens==='listen'&&e.i===8?1.25:1);u.age.value=age;u.charge.value=charge;u.blast.value=blast;u.strength.value=.62+.38*strength;
  rings.forEach((o,i)=>{const d=hit-i*.082,fly=clamp(d/.90),visible=d>=0&&d<2.28&&strength>.3;
   o.visible=visible;if(!visible)return;
   o.position.copy(corePos).addScaledVector(axis,boltLength*fly);
   o.scale.setScalar((1.4+fly*(5.8+i*.63))*(.75+.25*strength));
   o.material.opacity=(1-smooth((d-.65)/1.59))*(i===0?.95:.62)*strength;
  });
  flare.intensity=blast*420+charge*22;
  head.visible=hit>=.04&&hit<.38&&strength>.45;
  if(head.visible){const q=smooth(hit/.32);head.position.copy(corePos).addScaledVector(axis,boltLength*q);head.quaternion.copy(camera.quaternion);head.scale.setScalar((12+5*q)*strength);head.material.uniforms.age.value=hit;head.material.uniforms.strength.value=1-smooth((hit-.24)/.14);}
  ribbons.forEach((o,i)=>{
   o.visible=hit>=0&&hit<1.88&&strength>.30;if(!o.visible)return;
   const len=boltLength*smooth(hit/.26),tail=boltLength*smooth((hit-.81)/1.06);
   toEye.copy(camera.position).sub(corePos);
   side.crossVectors(axis,toEye).normalize().applyAxisAngle(axis,i*Math.PI/6);
   normal.crossVectors(side,axis).normalize();basis.makeBasis(side,axis,normal);o.quaternion.setFromRotationMatrix(basis);
   o.position.copy(corePos).addScaledVector(axis,(len+tail)/2);
   const width=(v61?14.4+i*.74:19.0+i*.87)*strength*(1-smooth((hit-.68)/1.18));
   o.scale.set(width,Math.max(.001,len-tail),1);
   const b=o.material.uniforms;b.clock.value=hit;b.energy.value=(1-smooth((hit-.76)/1.10))*(.8+.2*strength);
  });
  chipsSeed.forEach(([x,y,z,s,j],i)=>{const arrival=(z+54)/79*.58,dt=Math.max(0,hit-arrival),life=Math.max(0,1-dt/1.55);
   const push=dt*strength*(1.7+j*4);
   dummy.position.set(x+Math.sign(x)*push,y+dt*(4.3+j*7)-4.8*dt*dt,z+4*push);
   dummy.rotation.set(j+.8*dt,2*j+dt*6.2,j-dt*3.7);
   const k=hit>arrival&&strength>.3?s*life:0;dummy.scale.set(k*1.65,k*.67,k);dummy.updateMatrix();chips.setMatrixAt(i,dummy.matrix);
  });chips.instanceMatrix.needsUpdate=true;
  return blast;
 };
}
const position=new T.Vector3(),look=new T.Vector3();
function lens(camera,e){
 const {age,p,lens,hit,recoil,z,i}=e;const glide=smooth(p);
 const walk=lens==='run'||lens==='rail',shelter=lens==='shelter',last=lens==='after',breach=lens==='breach';
 const step=age*(walk?8.2:2.2),s=walk?1:0,anticipate=smooth((age-.28)/.86);
 const x=shelter?mix(-5.5,-2.8,smooth(p*1.8)):breach?mix(2.1,-1.35,glide):walk?mix(-3.6,-.85,glide):1.35*(i%2?1:-1);
 const y=last?.88:breach?mix(.68,1.42,smooth(age/1.6)):shelter?mix(1.1,1.66,anticipate):lens==='rail'?1.12:1.64;
 const strike=Math.max(0,recoil),travel=walk?(lens==='run'?16:10):breach?10:shelter?2.1:1.4;
 position.set(x+.038*s*Math.sin(step*.5),y+.027*s*Math.sin(step)-.29*strike,z-travel*glide+recoil*.68);
 const returnLook=last?.5:.99;const lift=(last?.42:anticipate)*returnLook;
 look.set(mix(x+(shelter?-1.8:1.8),corePos.x+(walk?-7:5.5),lift),mix(lens==='rail'?.3:1.62,corePos.y*(walk?.39:.44),lift),mix(position.z-17,corePos.z,lift));
 camera.near=.09;camera.far=475;camera.up.set(0,1,0);camera.position.copy(position);camera.lookAt(look);
 camera.rotateZ((walk?.016*Math.sin(step*.5):0)+(shelter?.022*(1-anticipate):0)+recoil*.058);
 camera.fov=(last?47:walk?67:breach?63:56)+Math.max(0,hit>=0?Math.exp(-hit*5):0)*e.strength*9;
 camera.zoom=1;camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
const lensFrag=`varying vec2 v;uniform sampler2D pic;uniform vec2 center,px;uniform float hit,amp,place,impact;
 void main(){vec2 d=v-center;d.x*=1.7778;float len=length(d);float presence=step(0.,hit)*(1.-smoothstep(.30,1.67,hit))*amp;
 float wave=exp(-pow((len-max(hit,0.)*1.9)*17.,2.))*presence;vec2 u=clamp(v-normalize(d+vec2(.00001))*vec2(.012,.021)*wave,vec2(.001),vec2(.999));
 vec3 c=texture2D(pic,u).rgb;vec2 f=(u-center)*wave*.019;c.r=texture2D(pic,clamp(u+f,vec2(0.),vec2(1.))).r;c.b=texture2D(pic,clamp(u-f,vec2(0.),vec2(1.))).b;
 vec3 nx=texture2D(pic,min(u+vec2(px.x,0.),vec2(1.))).rgb;
 vec3 ny=texture2D(pic,min(u+vec2(0.,px.y),vec2(1.))).rgb;
 float edges=smoothstep(.045,.42,max(length(nx-c),length(ny-c)));
 float edge=clamp(edges*.38,0.,.36);c*=1.-edge;
 c=pow(max(c,vec3(.0001)),vec3(.55));c+=wave*vec3(.15,.045,.18);
 float spill=exp(-len*3.6)*step(0.,hit)*exp(-max(hit,0.)*1.9)*amp;
 c=mix(c,vec3(.75,.51,.92),spill*.45);
 float flash=step(0.,hit)*pow(max(0.,1.-hit/.105),2.)*amp;
 float haloPulse=exp(-pow((len-max(hit,0.)*3.4)*10.,2.))*presence;
 float theta=atan(d.y,d.x);
 float stress=pow(max(0.,sin(theta*31.+sin(theta*11.+hit*19.)*3.+hit*65.)),19.);
 float ring=exp(-pow((len-max(hit-.10,0.)*4.3-.09)*35.,2.))*presence*step(.10,hit);
 c+=vec3(.27,.10,.36)*haloPulse+vec3(.72,.42,.62)*flash+vec3(.69,.47,.92)*ring*.43;
 c+=vec3(.45,.18,.56)*stress*presence*smoothstep(.12,.34,len)*(1.-smoothstep(.21,1.25,hit))*.25;
 float grain=fract(sin(dot(gl_FragCoord.xy+vec2(hit*200.,0.),vec2(12.9898,78.233)))*43758.5453)-.5;
 float lum=dot(c,vec3(.299,.587,.114));
 float accent=smoothstep(.14,.36,max(c.b-c.r,c.b-c.g))*exp(-len*1.55);
 if(place>.5&&place<1.5){
  // Bleached paper ink. Near black foreground outlines frame actual dark Japanese glyphs.
  float paper=smoothstep(.14,.98,lum);
  vec3 ink=mix(vec3(.23,.18,.17),vec3(.91,.87,.79),paper);
  vec3 color=mix(ink,c,clamp(accent*.47+presence*.40*smoothstep(.12,.33,max(c.b-c.r,c.g-c.r)),0.,.78));
  float hatch=(1.-smoothstep(.24,.49,abs(fract((gl_FragCoord.x+gl_FragCoord.y)*.16)-.5)))*(1.-paper)*.045;
  c=color*(1.-edges*.42)-hatch+grain*.05;
 }else if(place>1.5){
  vec3 print=mix(vec3(.032,.045,.084),vec3(.48,.63,.73),smoothstep(.015,.79,lum));
  c=mix(print,c,.27+presence*.27);c+=grain*.06;
 }else{
  // Same oxblood/charcoal ink as the V54 red-black montage; only the black-star skin retains purple/teal.
  vec3 print=mix(vec3(.053,.031,.043),vec3(.81,.42,.32),pow(lum,.88));
  float pick=clamp(max(accent*.96,.19)+smoothstep(.28,.84,lum)*exp(-len*.54)*.88+presence*.19*exp(-len*1.1),0.,1.);
  c=mix(print,c,pick);c+=vec3(.24,.055,.026)*(flash*.70+haloPulse*.92+spill*.65)+grain*.054;
 }
 c+=vec3(.010,.008,.009);
 if(impact>.5){float bw=smoothstep(.17,.39,lum);vec3 paper=mix(vec3(.045,.025,.078),vec3(.98,.94,.90),bw);if(impact>1.5)paper=mix(vec3(.97,.92,.86),vec3(.018,.009,.05),bw);c=mix(paper,vec3(.82,.53,1.),haloPulse*.30);}
 c*=1.-.14*smoothstep(.3,.73,length(v-.5));gl_FragColor=vec4(c,1.);}`;
const haloFrag61=haloFrag
 .replace('vec3(.54,.18,.95)','vec3(.99,.092,.009)')
 .replace('vec3(.07,.81,.85)','vec3(.98,.53,.11)')
 .replace('vec3(.78,.52,1.)','vec3(1.,.73,.21)')
 .replace('vec3(.98,.83,1.)','vec3(1.,.94,.72)')
 .replace('vec3(.027,.014,.069)','vec3(.003,.002,.005)')
 .replace('op*strength','op*min(1.,strength+.28)');
export async function createWitness(renderer,v61=false,v62=false){
 const corePos=new T.Vector3(v62?.36:3.5,18,-63);
 const axis=new T.Vector3().subVectors(boltEnd,corePos),boltLength=axis.length();
 axis.normalize();
 const scene=new T.Scene(),district=new T.Group();district.position.y=12.5;scene.add(district);const city=await createCity(district,v62);
 const street=new T.Group(),dock=new T.Group(),hall=new T.Group();scene.add(street,dock,hall);
 dress(street);harbor(dock);relay(hall,v62);
 const tide=v62?harbor62(dock,addBoxes):null;
 const detail=cityDetails(street,v62),counts=[detail.count,portDetails(dock),hallDetails(hall)];if(typeof window!=='undefined')window.V57_DETAIL_COUNT=counts;
 const illuminate=beamLights(scene,corePos,boltEnd,v61);
 const pyro=v62?createPyro(scene):null;
 const melt=v61?createAsphalt(scene):null,corona=v61?createCorona(scene):null;
 const breakables=[0,1,2].map(i=>makeBreakables(scene,i,v62));
 scene.fog=new T.FogExp2('#504459',.0085);
 scene.add(new T.HemisphereLight('#dcd3ec','#725361',2.05));const key=new T.DirectionalLight('#ffd5bd',2.4);key.position.set(7,20,-11);scene.add(key);const bounce=new T.DirectionalLight('#a7c6d7',1.20);bounce.position.set(-7,7,5);scene.add(bounce);
 const skyU={clk:{value:0},hit:{value:0},place:{value:0}},sky=new T.Mesh(new T.SphereGeometry(330,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:skyU,vertexShader:skyVert,fragmentShader:skyFrag}));sky.renderOrder=-10;scene.add(sky);
 const updateFx=effect(scene,v61,corePos,axis,boltLength),depthField=createDepthField(scene),opticField=createDepthField(scene,{optical:true}),camera=new T.PerspectiveCamera(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const rt=new T.WebGLRenderTarget(2,2,v61?{samples:2,type:T.HalfFloatType,depthTexture:new T.DepthTexture(2,2)}:{samples:2});
 const pass=new T.Scene(),u={...(v61?weatherUniforms():{}),pic:{value:rt.texture},center:{value:new T.Vector2()},px:{value:new T.Vector2()},hit:{value:0},amp:{value:0},place:{value:0},impact:{value:0}};
 pass.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:v61?witnessLens61:lensFrag})));
 const anchor=new T.Vector3();
 return (c,e,r,w,h)=>{
  if(rt.width!==w||rt.height!==h)rt.setSize(w,h);renderer.setSize(w,h,false);camera.aspect=w/h;(v62?escapeLens:lens)(camera,e);
  const place=[2,5,7].includes(e.i)?1:[4,6].includes(e.i)?2:0;
  const fx=comicClock(e);let broken=0;breakables.forEach((update,i)=>{broken+=update(fx,camera,i===place)||0;});
  const structural=detail.fracture(fx,camera,place===0);if(typeof window!=='undefined'){window.V56_DAMAGE_COUNT=broken;window.V58_STRUCTURE=structural;}illuminate(fx);
  city(e.t,place===0,e.hit<.10?0:.94*e.strength*smooth((e.hit-.10)/.95),fx.hit);district.visible=place===0;street.visible=place===0;dock.visible=place===1;hall.visible=place===2;
  scene.fog.color.set(place===1?'#d9ae9f':place===2?'#326b6f':'#504459');
  scene.fog.density=place===1?.011:.0085;
  sky.position.copy(camera.position);skyU.place.value=place;u.place.value=place;
  skyU.clk.value=e.t;skyU.hit.value=updateFx(camera,fx);key.intensity=(place===1?2.9:place===2?2.35:2.65)+skyU.hit.value*3;key.color.set(place===1?'#ffdfbe':place===2?'#91f9e8':'#c7afef');
  anchor.copy(corePos).project(camera);u.center.value.set(.5+.5*anchor.x,.5+.5*anchor.y);u.px.value.set(1/w,1/h);u.hit.value=fx.hit;u.amp.value=e.strength;u.impact.value=e.strength>.60&&e.hit>=0&&e.hit<.050?(e.hit<.023?1:2):0;
  const radius=(e.lens==='breach'?10.6:e.lens==='listen'&&e.i===8?8.0:7.1)*(1-.20*fx.build*(fx.hit<0?1:Math.exp(-Math.max(0,fx.hit)*3.1)));
  if(v61){
   const charge=fx.build*(fx.hit<0?1:Math.exp(-fx.hit*3.1));
   const scale=e.lens==='breach'?1.73-.28*charge+.16*skyU.hit.value:e.i===8?1.25:1;
   const limb=35.5*(.255-.092*charge+.09*skyU.hit.value)*scale;
   const warm=e.thermal.heat;
   bounce.color.set('#a7c6d7');
   pyro?.(e,place===0);
   if(place===1)tide?.(e);
   if(place!==1){
    key.color.lerp(new T.Color('#ffad57'),warm);
    bounce.color.set('#91b3dc').lerp(new T.Color('#ff4e22'),warm*.92);
    scene.fog.color.lerp(new T.Color('#b63619'),warm*.92);
    scene.fog.density=.0085+.004*warm;
   }
   u.hit.value=e.hit;
   melt(camera,e,fx,place,e.thermal);
   corona(camera,corePos,limb,e.t,e.thermal);
   updateWeather(u,camera,rt.depthTexture,w,h,e,corePos,limb,place);
  }
  const opts={origin:corePos,radius,hit:e.hit,charge:e.build,strength:e.strength,place,direction:axis,time:e.t,thermal:e.thermal};
  const lineCount=fx.strength>.30?depthField.update(camera,opts)+opticField.update(camera,opts):(depthField.hide(),opticField.hide(),0);
  if(typeof window!=='undefined'){window.V59_INK_SEGMENTS=lineCount;window.V59_INK_KIND='subjective';window.V60_FLOW={world:depthField.motionStats(),optic:opticField.motionStats()};}
  renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(pass,ortho);
  c.drawImage(renderer.domElement,0,0,1920,1080);
  // Small foreground gesture in the earlier edits. V62 tracks only the hot ash.
  if(v62)drawCinders(c,e,u.sun61.value);
  else if(e.lens==='shelter'||e.lens==='breach'){
   const brace=smooth((e.age-.6)/.75)*(1-smooth((e.hit-.38)/1.13));
   if(brace>.01){c.save();c.translate(1770,1130+(1-brace)*330);c.rotate(-.36+.11*brace+.05*e.recoil);actor(c,r,'hand',0,38,515+80*brace,true);c.restore();}
  }
 };
}

