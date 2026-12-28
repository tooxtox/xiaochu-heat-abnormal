// V57: authored small-scale building components. Batches share one material per
// surface family, retaining color per instance and avoiding thousands of draw calls.
import * as T from 'three';
const TAU=2*Math.PI;
const rnd=n=>{const t=Math.sin(n*217.781+5.12)*43758.5453;return t-Math.floor(t)};
const clamp=T.MathUtils.clamp;
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const v3=(x,y,z)=>new T.Vector3(x,y,z);
const up=v3(0,1,0);
function surface(metal,rough=0.85,emissive=false){
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:rough,metalness:metal,emissive:emissive?'#355b60':'#000000',emissiveIntensity:emissive?.65:0});
 // Small, coherent scratches and shaded concrete speckle follow the real geometry in world space.
 m.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 mvWorld;').replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
  vec4 mvLocal=vec4(transformed,1.);
  #ifdef USE_INSTANCING
   mvLocal=instanceMatrix*mvLocal;
  #endif
  mvWorld=(modelMatrix*mvLocal).xyz;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 mvWorld;
   float grainMV(vec3 p){return fract(sin(dot(floor(p*37.),vec3(18.41,47.62,91.33)))*43758.5453);}
  `).replace('#include <color_fragment>',`#include <color_fragment>
   vec3 p=mvWorld;float fleck=grainMV(p);
   float scuff=sin(p.x*14.2+sin(p.z*9.1))*sin(p.y*29.2+p.z*3.1);
   diffuseColor.rgb*=.92+.13*fleck+.044*scuff;
  `);
 };
 m.customProgramCacheKey=()=> 'v57-material-world-grain';
 return m;
}
class Detail{
 constructor(root){
  this.root=root;this.os={};this.d=new T.Object3D();this.tally=0;this.scope=null;this.groups=new Map();this.batches=[];
  this.mats=[surface(.04,.97),surface(.62,.42),surface(.30,.32),surface(.08,.64,true)];
  this.geo=[new T.BoxGeometry(),new T.CylinderGeometry(1,1,1,10,1,true),new T.SphereGeometry(1,8,5)];
 }
 put(shape,mat,x,y,z,w,h,d,col,quat){
  const key=shape+':'+mat;let list=this.os[key];if(!list)list=this.os[key]=[];
  if(this.scope?.offset&&Math.abs(x)>4.05)x+=this.scope.offset;
  const o=this.d;o.position.set(x,y,z);o.scale.set(w,h,d);o.quaternion.identity();if(quat)o.quaternion.copy(quat);o.updateMatrix();
  let tag=null;
  if(this.scope&&y>.72&&Math.abs(x)>4.1){
   const q=this.scope,bay=Math.max(0,Math.min(2,Math.floor((z-q.z+3.15)/2.1))),floor=Math.max(0,Math.floor((y-.34)/2.74)),id=q.j+':'+q.s+':'+bay+':'+floor;
   tag=this.groups.get(id);
   if(!tag){
    const index=(q.j+7)*149+bay*29+floor*19+(q.s===1?11:71);
    tag={id,x:q.s*5.10+(q.offset||0),y:1.61+floor*2.74,z:q.z+(bay-1)*1.78,s:q.s,index,parts:0,
       // Sections of intact architecture are grouped by real structural bay and storey.
       eligible:q.z<12&&q.z>-63&&(floor===0?rnd(index)>.31:rnd(index)>.29),
       threshold:.32+.24*rnd(index+2),phase:rnd(index+6),floor,bay,transform:new T.Matrix4()};
    this.groups.set(id,tag);
   }
   tag.parts++;
  }
  list.push([o.matrix.clone(),new T.Color(col),tag]);this.tally++;
 }
 b(x,y,z,w,h,d,col,mat=0){this.put(0,mat,x,y,z,w,h,d,col);}
 ball(x,y,z,r,col,mat=1,sy=1){this.put(2,mat,x,y,z,r,r*sy,r,col);}
 line(a,b,r,col,mat=1){const A=v3(...a),B=v3(...b),dir=B.clone().sub(A),len=dir.length();if(len<.0001)return;
  A.lerp(B,.5);const q=new T.Quaternion().setFromUnitVectors(up,dir.normalize());this.put(1,mat,A.x,A.y,A.z,r,len,r,col,q);
 }
 batch(){for(const [key,list] of Object.entries(this.os)){
   const [shape,mat]=key.split(':').map(Number),o=new T.InstancedMesh(this.geo[shape],this.mats[mat],list.length);
   list.forEach(([M,C],i)=>{o.setMatrixAt(i,M);o.setColorAt(i,C)});
   o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;o.computeBoundingSphere();if(this.groups.size)o.frustumCulled=false;this.root.add(o);this.batches.push([o,list]);
  }return this.tally;
 }
 fracture(){
  const groups=Array.from(this.groups.values()),D=new T.Object3D(),m=new T.Matrix4(),pre=new T.Matrix4(),post=new T.Matrix4();
  let last='',detached=0,sections=0;
  const cracksGeo=new T.BufferGeometry(),crackArray=new Float32Array(groups.length*8*6);cracksGeo.setAttribute('position',new T.BufferAttribute(crackArray,3));cracksGeo.setDrawRange(0,0);
  const fissures=new T.LineSegments(cracksGeo,new T.LineBasicMaterial({color:'#f1b6e5',transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}));fissures.frustumCulled=false;this.root.add(fissures);
  const cloudSeeds=groups.filter(g=>g.eligible&&g.bay===1&&g.floor<3&&g.phase>.25);
  const dust=cloudSeeds.map((g,i)=>{
   const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{a:{value:0},seed:{value:i*.81}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float a,seed;
    void main(){vec2 p=(v-.5)*2.;float r=length(p),t=atan(p.y,p.x);
     float edge=r+.105*sin(t*7.+seed)+.062*sin(t*13.-seed);
     float ink=1.-smoothstep(.44,.99,edge);float grain=fract(sin(dot(floor(p*43.),vec2(27.13,56.71))+seed)*12341.5);
     vec3 tone=mix(vec3(.16,.047,.055),vec3(.51,.29,.28),smoothstep(.15,.86,r));gl_FragColor=vec4(tone,a*ink*(.74+.26*grain));}`});
   const o=new T.Mesh(new T.PlaneGeometry(1,1),mat);this.root.add(o);return o;
  });
  // A substantial break in the facade changes silhouette and leaves actual empty spaces.
  return (e,camera,active)=>{
   if(!active)return {sections:0,detached:0};
   const time=e.lens==='after'?Math.max(2,e.hit+2.8):e.hit,strength=e.lens==='after'?.94:e.strength;
   const key=time+':'+strength;
   function start(g){return Math.max(.10,(g.z+66)/78*.33)+.115*g.phase+g.floor*.025}
   function elapsed(g){return g.eligible&&strength>g.threshold?Math.max(0,time-start(g)):0}
   if(key!==last){
    last=key;detached=0;sections=0;
    for(const g of groups){
     const dt=elapsed(g);
     if(dt<=0){g.transform.identity();continue;}
     detached+=g.parts;sections++;
     const shove=smooth(dt/.22),drop=smooth((dt-.17)/1.10),heavy=g.floor>0?1:.63;
     // Panels recoil away from the pressure front before failed roof ledges pitch
     // toward the street. Their own rigid windows and trim fall with the concrete.
     const near=smooth((g.z+12)/25),wave=(.65+1.10*g.phase)*shove,slide=drop*(1.1+2.55*g.phase)*heavy*(1-.49*near);
     const dx=g.s*(wave-slide),dz=Math.min(dt,2.1)*(1.0+2.3*g.phase)*strength*(1-.57*near);
     const rise=(.75+1.8*g.phase)*dt;
     const dy=Math.max(-g.y+.25, rise-4.9*dt*dt*heavy);
     const angle=(.16+g.phase*.82)*shove;
     D.position.set(g.x+dx,g.y+dy,g.z+dz);D.rotation.set((g.phase-.5)*angle*1.2, g.s*(g.phase-.52)*angle, g.s*(angle*.40+drop*(.48+g.phase*.81)*(1-.34*near)));
     D.scale.set(1,1,1);D.updateMatrix();pre.makeTranslation(-g.x,-g.y,-g.z);g.transform.copy(D.matrix).multiply(pre);
    }
    for(const [o,list] of this.batches){
     list.forEach(([M,C,g],i)=>{if(g)m.multiplyMatrices(g.transform,M);else m.copy(M);o.setMatrixAt(i,m);});
     o.instanceMatrix.needsUpdate=true;
    }
   }
   let ptr=0;for(const g of groups){
    const gate=elapsed(g);if(!g.eligible||strength<=g.threshold||time<start(g)-.08||gate>.42)continue;
    let a=v3(g.x-g.s*.46,g.y+.92,g.z-.79);for(let j=0;j<6;j++){const b=v3(g.x-g.s*.48,g.y+.92-(j+1)*.29,g.z-.79+(j+1)*.24+(rnd(g.index+j*29)-.5)*.36);const A=a.clone().applyMatrix4(g.transform),B=b.clone().applyMatrix4(g.transform);for(const p of [A,B]){crackArray[ptr++]=p.x;crackArray[ptr++]=p.y;crackArray[ptr++]=p.z;}a=b;}
   }
   cracksGeo.setDrawRange(0,ptr/3);cracksGeo.attributes.position.needsUpdate=true;
   dust.forEach((q,i)=>{const g=cloudSeeds[i],dt=elapsed(g)-.08;q.visible=dt>0&&dt<2.85;if(!q.visible)return;
    q.position.set(g.x-g.s*(.30+dt*.80),Math.max(.5,g.y+dt*.56),g.z+dt*2.4);q.quaternion.copy(camera.quaternion);q.scale.setScalar(2+dt*3.0);
    q.material.uniforms.a.value=.39*strength*smooth(dt/.17)*(1-smooth((dt-.44)/2.4));
   });
   return {sections,detached};
  };
 }
}
function drain(d,x,z,sign,skin,metal){
 d.b(x,.039,z,.53,.045,1.05,skin,0);
 for(let j=0;j<10;j++)d.b(x,.068,z-.45+j*.10,.47,.018,.026,metal,1);
 d.b(x-sign*.26,.067,z,.039,.022,1.05,metal,1);d.b(x+sign*.26,.067,z,.039,.022,1.05,metal,1);
 d.ball(x,.079,z+.43,.036,metal,1,.24);
}
function crack(d,x,z,i,col='#5b424f'){
 let a=[x,.014,z];for(let j=0;j<4;j++){let b=[a[0]+(.2-rnd(i*17+j)*.48),.014,a[2]-.22-rnd(i+j*6)*.27];d.line(a,b,.012+j*.001,col,0);if(j===1)d.line(a,[a[0]+.65,.014,a[2]-.24],.008,col,0);a=b;}
}
export function cityDetails(root,v62=false){
 const d=new Detail(root);
 // Stagger height, roofline, glazing and doors. Everything is real geometry.
 for(let j=0;j<15;j++)for(const s of [-1,1]){
  const z=20-j*6.5+(s>0?1.7:0),bay=5.65,style=(j*3+(s>0?1:4))%5;
  const n=2+(j%3),upper=4.08+n*2.74,face=s*5.04;d.scope={j,s,z,offset:v62?s*8.6*smooth((-z-25)/35):0};
  const wall=['#a68073','#6f6673','#897d80','#795e67','#855d60'][style],trim=['#b59c8f','#b0a5b3','#c2bac1','#9a8792','#9e7781'][style];
  const dark='#292537',glass1='#3f566e',glass2='#747d83',iron='#4f4c56';
  // Ground floor: recessed glazing split into three real bays, stone border, sill and awning.
  for(let k=0;k<3;k++)d.b(s*5.15,1.52,z+(k-1)*1.86,.27,2.89,1.85,wall);
  d.b(s*4.98,.25,z,.14,.28,bay,trim);
  for(let k=0;k<3;k++)d.b(s*4.90,2.98,z+(k-1)*1.86,.38,.22,1.85,trim);
  for(let k=0;k<3;k++){
   const zz=z+(k-1)*1.75,isDoor=k===1&&j%2===0;
   d.b(s*4.96,1.55,zz,.10,2.22,1.54,dark);
   d.b(s*4.87,isDoor?1.38:1.69,zz,.07,isDoor?2.23:1.77,1.35,isDoor?glass2:glass1,2);
   for(const u of [-.68,.68])d.b(s*4.81,1.55,zz+u,.12,2.34,.075,trim,1);
   d.b(s*4.79,2.61,zz,.16,.10,1.48,iron,1);d.b(s*4.79,.37,zz,.18,.12,1.50,trim,1);
   d.b(s*4.81,1.47,zz,.11,.078,1.27,iron,1);
   if(isDoor){d.line([s*4.72,1.07,zz+.30],[s*4.72,1.52,zz+.30],.027,'#cebcaa');d.b(s*4.73,.16,zz,.27,.12,1.58,'#a39b99');}
   else {d.b(s*4.80,1.8,zz,.06,1.65,.042,iron,1);for(let q=0;q<3;q++)d.b(s*4.76,1.92-q*.31,zz,.035,.018,1.13,'#bdc6be',1);}
  }
  // Walls above eye level. Each reveals layered window returns and relief concrete.
  // Concrete behind the veneer is split into load-bearing wall panels, not a permanent intact box.
  for(let row=0;row<n;row++)for(let k=0;k<3;k++)d.b(s*5.69,4.82+row*2.74,z+(k-1)*1.87,1.25,2.74,1.86,wall);
  for(let f=0;f<n;f++){
   const y=4.70+f*2.74;
   for(let k=0;k<3;k++)d.b(s*5.02,y-1.12,z+(k-1)*1.87,.41,.22,1.86,trim);
   for(let k=0;k<3;k++){
    const zz=z+(k-1)*1.76;
    d.b(s*5.02,y,zz,.14,1.85,1.44,'#292636');
    d.b(s*4.932,y,zz,.065,1.60,1.23,(j+f+k)%4?glass1:'#968a86',2);
    for(const q of [-.65,.65])d.b(s*4.87,y,zz+q,.18,1.90,.080,trim);
    d.b(s*4.84,y+.91,zz,.18,.094,1.47,trim);
    d.b(s*4.80,y-.94,zz,.34,.13,1.58,trim);
    d.b(s*4.84,y,zz,.12,1.58,.041,iron,1);
    if((f+k+j)%3===0){
     d.b(s*4.75,y-.58,zz+.43,.44,.51,.59,'#8f8790');
     d.b(s*4.48,y-.56,zz+.43,.045,.40,.52,'#4e4c54');
     for(let q=0;q<6;q++)d.b(s*4.45,y-.72+q*.065,zz+.43,.026,.026,.45,'#99949c',1);
     d.line([s*4.68,y-.7,zz+.77],[s*4.68,y-.95,zz+.77],.034,iron);
    }
   }
   for(const q of [-2.8,2.8])d.b(s*4.97,y,z+q,.25,2.74,.16,trim);
  }
  for(let k=0;k<3;k++)d.b(s*5.10,upper,z+(k-1)*1.91,.61,.34,1.91,trim);
  if(style===1||style===3){
   d.b(s*4.62,3.19,z,.82,.14,3.70,trim,1);
   for(const zz of [-1.6,1.6])d.line([s*4.33,3.12,z+zz],[s*4.86,2.80,z+zz],.035,iron);
   d.b(s*4.52,3.42,z,.33,.37,2.67,dark);
   for(let k=0;k<6;k++)d.b(s*4.31,3.44,z-1.16+k*.43,.04,.13,.21,(k+j)%2?'#e4b087':'#b5ccc9',3);
  }
  const zz=z+2.68;d.line([s*4.77,.32,zz],[s*4.77,upper-.12,zz],.065,iron);
  for(let k=1;k<6;k++)d.b(s*4.77,k*1.61,zz,.21,.045,.18,'#b9a6a5',1);
  // Building services: breaker box, cable trays, balcony rails, canopy hoops.
  d.b(s*4.68,1.08,zz-.35,.41,.94,.49,'#6e6879',1);
  d.b(s*4.43,1.08,zz-.35,.05,.77,.39,iron);
  for(let k=0;k<3;k++)d.b(s*4.39,1.25-k*.18,zz-.35,.034,.07,.26,'#bca79d',1);
  d.line([s*4.82,3.04,z-2.87],[s*4.82,3.04,z+2.87],.035,'#3e3447');
  // Paver slabs, interrupted curb, recessed drainage and street joints.
  d.scope=null;for(let k=0;k<6;k++){
   const pz=z-2.65+k*.92;
   d.b(s*4.75,.021,pz,.70,.045,.87,(k+j)%3?'#8d7f86':'#7c6975');
   d.b(s*4.20,.073,pz,.25,.18,.90,trim);
  }
  drain(d,s*3.24,z+.55,s,'#66525f','#ad999e');if(j%3===0)crack(d,s*.74,z,j+17);
 }
 // Crossing road overhead cables are lowered at several distinct heights.
 for(let j=0;j<8;j++){const z=6-12*j;
  for(let k=0;k<3;k++){let prev=[-4.90,6.3+k*.24,z+k*.25];for(let n=1;n<=13;n++){const t=n/13,q=[-4.9+9.8*t,6.3+k*.24-1.15*Math.sin(Math.PI*t),z+k*.25+.14*Math.sin(t*TAU)];d.line(prev,q,.023,'#372f3f');prev=q;}}
 }
 for(let y=0;y<8;y++){const z=19-y*9;
  d.b(-1.75,.006,z,2.55,.012,.036,'#635163');d.b(1.75,.006,z,2.55,.012,.036,'#635163');
 }
 const count=d.batch();return {count,fracture:d.fracture()};
}
export function portDetails(root){
 const d=new Detail(root),steel='#7d6970',light='#d2bfae',dark='#4c4046',wood='#aa9484',water='#a4a0a5';
 // Deck is assembled from beveled joints, bolts, grating and two rail systems.
 for(let j=0;j<32;j++){
  const z=28-j*4.6;
  for(const s of [-1,1]){
   d.b(s*3.80,.024,z,.65,.045,4.47,wood);d.b(s*4.26,.055,z,.20,.11,4.49,steel,1);
   for(let k=0;k<5;k++){d.b(s*3.80,.055,z+2.14-k*.93,.62,.015,.036,dark);d.ball(s*4.26,.124,z+2.14-k*.93,.047,dark,1,.33);}
   drain(d,s*3.18,z,s,'#b2a39d','#695862');crack(d,s*(1.45+.4*rnd(j)),z,j*7,'#857078');
   // Metal bollards with mounting flanges and stacked compression joints.
   if(j%3===0){const x=s*4.46;
    d.b(x,.09,z,.49,.12,.49,steel,1);
    d.line([x,.12,z],[x,.53,z],.15,dark,1);d.ball(x,.58,z,.22,steel,1,.3);
    for(let k=0;k<4;k++)d.ball(x+.18*Math.cos(k*TAU/4),.18,z+.18*Math.sin(k*TAU/4),.043,dark,1,.32);
   }
   // Under the rail: small ribs, anchor pads and visible screw collars.
   d.b(s*4.31,.11,z,.34,.105,.34,dark);d.b(s*4.35,.83,z,.25,.12,.23,light,1);
   d.line([s*4.28,.07,z-.43],[s*4.28,.75,z],.028,steel);
  }
 }
 // Harbor industrial warehouse and ships with physical cargo-height variation.
 for(let j=0;j<5;j++){
  const z=8-j*28,sign=j%2?1:-1,x=sign*14;
  for(let level=0;level<2+j%2;level++){
   const y=.45+level*2.62;
   d.b(x,y+1.20,z,4.15,2.39,7.8,['#8e7c80','#c2a995','#8c9299'][(j+level)%3]);
   d.b(x-sign*2.10,y+1.2,z,.14,2.10,7.55,'#ac9895',1);
   for(let i=0;i<15;i++)d.b(x-sign*2.21,y+1.2,z-3.6+i*.51,.095,2.1,.083,steel,1);
   for(const yy of [y+.12,y+2.3])d.b(x-sign*2.2,yy,z,.20,.14,7.80,dark,1);
  }
  const cx=-sign*18,cz=z-8;
  d.b(cx,.22,cz,5.4,2.0,16.0,'#83727c');d.b(cx,1.28,cz,5.7,.28,16.3,dark);
  d.b(cx,2.2,cz+3.5,3.55,1.7,5.3,light);
  for(let k=0;k<4;k++)d.b(cx-sign*1.79,2.5,cz+1.6+k*1.13,.08,.62,.77,'#554c58',2);
  d.line([cx,3.0,cz-4],[cx,8.1,cz-4],.13,steel);d.line([cx,7.1,cz-4],[cx,4.6,cz+4],.035,dark);
 }
 // The foreground shelter is visibly assembled: pane frame with mullions, braced canopy,
 // bench planks, ceiling panel joints and cable channel.
 for(const z of [14,18]){
  for(const x of [-3.48,-6.26]){d.b(x,.11,z,.36,.18,.36,dark,1);for(let k=0;k<4;k++)d.ball(x+.115*Math.cos(k*TAU/4),.21,z+.115*Math.sin(k*TAU/4),.031,steel,1,.3);d.b(x,2.95,z,.26,.25,.26,steel,1);}
  d.line([-3.60,2.86,z],[-4.12,3.16,z],.035,dark);d.line([-6.26,2.86,z],[-5.70,3.16,z],.035,dark);
 }
 for(let k=0;k<7;k++){let z=14.12+k*.61;d.b(-4.9,3.15,z,3.08,.062,.095,steel,1);d.b(-5.85,.58,z,.67,.046,.50,light);}
 d.b(-6.01,1.55,16,.11,2.0,3.70,steel);for(let k=0;k<3;k++)d.b(-5.92,1.65,14.84+k*1.12,.065,1.48,.98,'#a6a8b0',2);
 for(let z=25;z>-90;z-=3.7){const x=(rnd(z*17)-.5)*43;d.line([x,-1.54,z],[x+1+rnd(z)*3,-1.54,z+.21],.023,water,1);}
 return d.batch();
}
export function hallDetails(root){
 const d=new Detail(root),frame='#606d81',dark='#29374a',panel='#46586b',lit='#99d5df',grate='#273846';
 for(let j=0;j<18;j++)for(const s of [-1,1]){
  const z=29-j*6.8,face=s*5.08;
  for(let bay=0;bay<3;bay++){
   const zz=z-4.56+bay*1.69;
   d.b(face,1.99,zz,.29,3.61,1.54,dark);
   d.b(s*4.91,1.97,zz,.11,3.42,1.39,panel,1);
   for(const k of [-.70,.70])d.b(s*4.83,1.97,zz+k,.13,3.54,.07,frame,1);
   for(let k=0;k<8;k++){
    const y=.52+k*.39;d.b(s*4.78,y,zz,.12,.34,1.24,dark,1);
    d.b(s*4.70,y+.12,zz,.07,.025,1.20,frame,1);
    for(let v=0;v<7;v++)d.b(s*4.71,y,zz-.48+v*.14,.06,.09,.075,'#718999',1);
    for(let v=0;v<3;v++)d.ball(s*4.65,y+.095,zz-.45+v*.13,.033,(j+k+v)%5?'#98d6ca':'#e8ac77',3,.76);
    d.b(s*4.66,y-.06,zz+.49,.05,.15,.025,'#9eafb4',1);
   }
   d.b(s*4.75,2.98,zz,.19,.11,.31,frame,1);d.b(s*4.80,3.75,zz,.17,.14,1.50,frame);
   d.b(s*4.76,3.96,zz,.17,.31,1.50,panel);
   d.b(s*4.65,3.96,zz,.05,.16,1.25,lit,3);
  }
  // Cooling trunks and pipes; support brackets give overhead parallax depth.
  for(let k=0;k<3;k++){let y=4.73+k*.35,x=s*(4.45-k*.23);d.line([x,y,z],[x,y,z-6.8],.095+k*.027,k===2?'#9ac0cd':frame,1);d.b(x,y,z-.25,.39,.19,.21,panel,1);}
  d.b(s*4.5,6.3,z-3.38,1.66,1.04,6.37,panel,1);d.b(s*3.65,6.3,z-3.38,.09,.80,5.9,dark);
  for(let k=0;k<9;k++)d.b(s*3.55,6.3,z-.60-k*.68,.16,.72,.085,frame,1);
  // Raised industrial floor mats with gasket seams, tread slots and joint bolts.
  for(let k=0;k<4;k++){let zz=z-.85-k*1.66;d.b(s*2.88,.032,zz,1.42,.064,1.60,grate,1);for(let n=0;n<10;n++)d.b(s*2.88,.071,zz-.68+n*.15,1.28,.019,.027,frame,1);}
  d.b(s*2.11,.076,z-3.4,.055,.042,6.7,lit,3);
  if(j%3===1){const zz=z-3.6;d.b(s*3.7,3.61,zz,.98,.60,1.17,frame);d.b(s*3.15,3.64,zz,.1,.42,.93,dark);for(let k=0;k<8;k++)d.b(s*3.06,3.47+k*.052,zz,.07,.022,.79,lit,1);}
 }
 return d.batch();
}
// World lights follow the pulse along its path. They illuminate the actual
// materials/normals and preserve occlusion; no full-screen purple tint.
export function beamLights(scene,origin,endpoint,v61=false){
 const mag=new T.PointLight('#b06bff',0,95,1.6),teal=new T.PointLight('#33fee1',0,75,1.7);
 const warm=new T.PointLight('#eaa8ff',0,46,1.30);scene.add(mag,teal,warm);
 if(v61){mag.color.set('#ff440b');teal.color.set('#ffbf42');warm.color.set('#ff5510')}
 const axis=endpoint.clone().sub(origin),n=axis.clone().normalize();
 return (e)=>{
  const h=e.hit,charge=e.build*(h<0?1:Math.exp(-Math.max(0,h)*1.85)),on=h>=0?1-smooth((h-.62)/1.34):0;
  const q=smooth(h/.29),q2=smooth((h-.055)/.35);
  mag.position.copy(origin).addScaledVector(axis,q);mag.position.x-=1.4;
  teal.position.copy(origin).addScaledVector(axis,q2);teal.position.x+=2.1;
  warm.position.copy(origin).addScaledVector(axis,Math.max(0,q-.18));warm.position.y-=.65;
  mag.intensity=e.strength*(charge*85+on*535);
  teal.intensity=e.strength*(charge*61+on*435);
  warm.intensity=e.strength*on*295;
  if(v61){
   mag.intensity*=.45;teal.intensity*=.31;warm.intensity*=.38;
  }
 };
}
