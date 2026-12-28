import * as T from 'three';
import {createPyro} from './v61_pyro.mjs';
import {createCity} from './v49_city.mjs';
import {createTide} from './v49_tide.mjs';
import {sat,smooth,frac,rnd,tau} from './v48_print.mjs';

const V=T.Vector3, mix=T.MathUtils.lerp;
// Angular sky gradients in world space. The uneven strata stay level when
// the camera banks. The unobscured orb is a depth-writing sphere.
const skyFrag=`
 varying vec3 ray;
 uniform float heat, golden, clock;
 float hash(vec2 v){
  vec3 p=fract(v.xyx*vec3(.1031,.11369,.13787));
  p+=dot(p,p.yzx+19.19);
  return fract((p.x+p.y)*p.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
  vec3 r=normalize(ray);
  vec2 st=r.xy/(.4+abs(r.z));
  vec2 p=st*vec2(4.,49.)+vec2(.135*clock,0.);
  float a=.56*noise(p)+.28*noise(2.29*p)+.16*noise(p*6.);
  float u=clamp(r.y*1.7+.045*a,0.,1.);
  vec3 zen=mix(vec3(.013,.026,.14),vec3(.027,.004,.019),heat);
  vec3 mid=mix(vec3(.155,.34,.72),vec3(.83,.035,.022),heat);
  vec3 low=mix(vec3(.86,.72,.65),vec3(1.13,.232,.044),heat);
  zen=mix(zen,vec3(.13,.135,.27),golden);
  mid=mix(mid,vec3(1.,.69,.4),golden);
  low=mix(low,vec3(.92,.094,.026),golden);
  vec3 rgb=mix(low,mid,smoothstep(0.,.39,u));
  rgb=mix(rgb,zen,smoothstep(.22,.99,u));
  rgb=mix(rgb,vec3(1.,.83,.58),.17*smoothstep(.62,.81,a));
  rgb=mix(rgb,vec3(.03,.007,.022),.92*(1.-smoothstep(-.29,.03,r.y)));
  gl_FragColor=vec4(rgb,1.);
 }`;
const haloFrag=`
 varying vec2 q;
 uniform float clock, strength, white;
 float band(float d,float center,float w){return 1.-smoothstep(w,w+fwidth(d),abs(d-center));}
 void main(){
  float d=length(q), angle=atan(q.y,q.x);
  float v=fract(angle/6.283185+.5+.009*clock);
  float l=fract(sin(floor(v*640.))*815.31);
  float k=.44*exp(-abs(d-1.)*8.);
  k+=.66*band(d,1.008,.002)+.44*band(d,1.028,.0008);
  k+=.35*band(d,1.104,.0015)*step(.22,fract(v*5.-clock*.05));
  k+=.3*band(d,1.17,.0007);
  k+=.54*band(d,1.067,.004)*step(.52,fract(v*154.));
  float tail=.08+l*l*(.36+strength*1.72);
  k+=(.19+strength*.57)*smoothstep(.7,.96,l)*step(.65,fract(v*640.))*(1.-smoothstep(1.,1.+tail,d));
  k*=smoothstep(.96,1.,d);
  vec3 col=mix(vec3(1.,.47,.16),vec3(1.,.86,.62),white);
  gl_FragColor=vec4(col,min(1.,k));
 }`;

function celestial(scene){
 const u={heat:{value:0},golden:{value:0},clock:{value:0},strength:{value:0},white:{value:0}};
 const sky=new T.Mesh(new T.SphereGeometry(560,36,24),new T.ShaderMaterial({
  uniforms:u,side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:skyFrag
 }));
 sky.renderOrder=-10;
 const root=new T.Group();
 const body=new T.Mesh(new T.SphereGeometry(1,100,64),new T.MeshBasicMaterial({color:'#0b0c1b',fog:false}));
 const halo=new T.Mesh(new T.PlaneGeometry(6,6),new T.ShaderMaterial({
  uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:haloFrag
 }));
 // Keep physical depth on the photosphere but compress its far side so that
 // the lens can cross the centre during the final plunge.
 body.scale.z=.145;
 root.add(halo,body);scene.add(root,sky);
 scene.userData.star=root.position;scene.userData.blackStar={};
 const moons=[];
 for(let i=0;i<9;i++){
  const orbit=new T.Group(),node=new T.Mesh(new T.SphereGeometry(.008+(i%4)*.003,12,8),new T.MeshBasicMaterial({fog:false,color:i%2?'#fff2cc':'#160c22'}));
  orbit.rotation.set(.19+.11*i,-.37+.08*i,i*.61);
  orbit.add(node);root.add(orbit);moons.push(node);
 }
 return (camera,t,heat,golden,white,burst,x,y,r,sea)=>{
  sky.position.copy(camera.position);
  const distance=sea?155:203;
  const s=distance*2*Math.tan(camera.fov*Math.PI/360)/camera.zoom/1080;
  root.position.set((x-960)*s,(540-y)*s,-distance).applyMatrix4(camera.matrixWorld);
  root.scale.setScalar(s*r);
  root.quaternion.copy(camera.quaternion);
  scene.userData.blackStar.radius=s*r;
  body.material.color.set(white?'#fff4d9':'#0a0c19');
  u.clock.value=t;u.heat.value=heat;u.golden.value=golden;u.white.value=+white;u.strength.value=burst;
  moons.forEach((m,i)=>{
   const a=t*(.31+.042*i)+i*2.4+burst*.2;
   m.position.set(1.19*Math.cos(a),1.18*Math.sin(a),0);
  });
 };
}

// Fly through the same debris field on each pass. The hull plates and
// fracture lines tumble freely in the foreground, below the lettering.
function fragments(scene){
 const root=new T.Group();scene.add(root);
 const geo=new T.ConeGeometry(1,2,3);
 geo.rotateZ(1.1);
 const shards=new T.InstancedMesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide}),310);
 shards.frustumCulled=false;root.add(shards);
 const rail=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({transparent:true,opacity:.64,fog:false}),105);
 rail.frustumCulled=false;root.add(rail);
 const pose=new T.Object3D();
 for(let i=0;i<310;i++){
  shards.setColorAt(i,new T.Color(['#0d0b16','#39263d','#d5311e','#f5ab5a','#201c31','#fff7bc'][i%6]));
  if(i<105)rail.setColorAt(i,new T.Color(i%3?'#ffebce':'#130818'));
 }
 const hoops=[];
 for(let i=0;i<18;i++){
  const rim=new T.Mesh(new T.TorusGeometry(12+i%3,.03+.08*(i%4),5,96,1.05+2.83*rnd(i*4)),new T.MeshBasicMaterial({color:i%3===1?'#ffddb2':'#210d20',fog:false}));
  root.add(rim);hoops.push(rim);
 }
 return (cam,t,force,breakup,core)=>{
  root.visible=force>.005;
  if(!root.visible)return;
  root.position.copy(cam.position);root.quaternion.copy(cam.quaternion);
  shards.count=Math.min(310,Math.floor(32*force+280*breakup));
  for(let i=0;i<shards.count;i++){
   const p=frac(t*(.154+.21*rnd(12+i))+rnd(i)),z=3+63*(1-p),r=3+rnd(57+i)*25;
   const angle=i*2.39996+t*(.15+(.23+breakup*.34)*rnd(i+69));
   const size=.045+rnd(i+46)**4*(.14+1.25*breakup);
   pose.position.set(Math.cos(angle)*r*1.58,Math.sin(angle)*r,-z);
   pose.rotation.set(i+2.1*t,angle+.53*t,i*4.45+t*1.71);
   pose.scale.set(size*1.37,size*.48,size*.084);
   pose.updateMatrix();shards.setMatrixAt(i,pose.matrix);
  }
  shards.instanceMatrix.needsUpdate=true;
  rail.count=Math.floor(105*sat(force));rail.material.opacity=.27+.24*breakup;
  for(let i=0;i<rail.count;i++){
   const z=3+32*frac(rnd(i)-t*.947),a=i*2.4,r=6+12*rnd(i+48);
   pose.position.set(r*Math.cos(a)*1.7,r*Math.sin(a),-z);
   pose.rotation.set(0,0,a);
   pose.scale.set(.011,.01,1.9+6.5*rnd(i+82)*force);pose.updateMatrix();
   rail.setMatrixAt(i,pose.matrix);
  }
  rail.instanceMatrix.needsUpdate=true;
  hoops.forEach((rim,i)=>{
   rim.visible=core;
   if(core){
    const p=frac(.51*(t-212.57)+i/18);
    rim.position.set(0,0,-6-(1-p)*32);
    rim.rotation.set(.64*Math.cos(i*53),.4*Math.sin(i*13),i*5+(i%2?1:-1)*t*1.84);
   }
  });
 };
}

export async function createWorld(v62=false){
 const skyline=v62?[]:null;
 const scene=new T.Scene(),sun=celestial(scene),city=await createCity(scene,skyline),fragmentsAt=fragments(scene);
 const pyro=v62?createPyro(scene,skyline):null;
 const tide=new T.Group(),water=createTide(tide,v62);
 scene.fog=new T.FogExp2('#d84a24',.011);
 const key=new T.DirectionalLight('#ffb167',2.5);
 key.position.set(26,31,-40);
 const fill=new T.HemisphereLight('#ffe3bf','#50305c',1.24);
 scene.add(key,fill,tide);
 return function world(cam,edit,ink){
  const {t,stage,shot,n,heat,side,rush,kick,age,p,phase}=edit,id=stage.segment;
  const title=id===1,end=id===34,core=id===28,rupture=id===29;
  const coast=id===19||id===20||id===23||id===24;
  const eclipse=id===10||id===20;
  const quiet=title||end||id===2||id===22;
  const golden=title?1:id===2?.46:0,white=end||id===22||id===23||id===24;
  const damage=rupture?.36+.69*p:id===30?.92:id===10?.62*p:id===18?.53*p:id===8?.35*p:0;
  const ray=rush?.angle;
  const drift=(ray?.panX||0),turn=shot.id%2?1:-1;
  // Travel is integrated across cuts. Only the lens and viewing angle jump.
  // This keeps the direction of travel unambiguous on eighth-note punches.
  const dist=quiet?(title||end?18:54)*p:162*(.56*p+.44*p*p);
  const fov=quiet?49:core?64:shot.mode==='wide'?73:shot.mode==='portrait'?52:63;
  cam.fov=fov-(ray?.scale-1||0)*29-(quiet?2:3)*phase;
  cam.near=.075;cam.far=720;
  const sway=Math.sin(t*1.41);
  const lift=title||end?10.45:quiet?10.3:coast?2.25+3.52*(.5+.5*sway):
   (shot.mode==='wide'?14.8:shot.mode==='world'?4.1:8.5)+1.45*sway-1.82*phase;
  const bank=quiet?.016*sway:core?.17*Math.sin(age*4.2):
   (turn*(coast?.042:.115)+2.35*(ray?.roll||0)+Math.sin(2.6*t)*damage*.28)*(.54+phase*.46);
  cam.position.set((quiet?.47:2.16)*sway+drift*7,lift,10-dist);
  const rise=title||end?.247:quiet?.154:core?.36:coast?.123-.035*phase:
   .077+.087*Math.sin(shot.id*.67)-.047*phase+(eclipse?.07:0);
  cam.lookAt(drift*29+(quiet?0:turn*.92),lift+25*rise,cam.position.z-25);
  cam.rotateZ(bank);edit.drive?.(cam,edit,true);cam.updateProjectionMatrix();cam.updateMatrixWorld();
  let x=side>0?1423:510,y=422,r=292+51*p+kick*5;
  if(title){x=574;y=445;r=369+34*p}
  else if(end){x=582;y=385;r=287-197*smooth(p)}
  else if(core){x=960;y=483;r=265+175*smooth(age/1.38)+705*smooth((age-1.95)/.72)}
  else if(eclipse){x=side>0?562:1347;y=coast?328:368;r=212+146*p+22*phase}
  else if(coast){x=id===24?1430:525;y=345;r=152+82*p}
  else if(rupture){x=1352-240*p;y=417;r=306+228*p}
  else {x+=(quiet?16:57)*Math.sin(1.25*t)+drift*460;y+=42*sway;r*=quiet?1:.85}
  const burst=core?smooth((t-213.72)/.4):damage*.76;
  sun(cam,t,heat,golden,white,burst,x,y,r,coast);
  const color=scene.fog.color;
  color.set('#9baacc').lerp(new T.Color('#f54d27'),heat).lerp(new T.Color('#d57859'),golden);
  scene.fog.density=quiet?.009:.011;
  key.color.set('#c1daff').lerp(new T.Color('#ff9b49'),heat);
  fill.color.set('#d7e7ff').lerp(new T.Color('#ffd2a1'),heat);
  city(t,!coast&&!core,damage);
  pyro?.(edit,!ink&&!coast&&!core&&!white&&!quiet);
  tide.visible=coast;
  if(coast)water(cam,t,scene.userData.star,id===20?.72+.24*p:id===19?.52:id===24?.32:.22);
  fragmentsAt(cam,t,quiet?0:Math.min(.94,core?.65+burst*.3:.21+kick*.27+damage*.45),core?.28:damage,core);
  return scene;
 };
}

