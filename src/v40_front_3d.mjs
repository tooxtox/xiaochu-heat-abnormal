import * as THREE from '../node_modules/three/build/three.module.js';
import { skyDome, createBlackStar } from './v18_city_3d.mjs';

const TAU = Math.PI * 2;
const BOX = new THREE.BoxGeometry();
const BOLT = new THREE.CylinderGeometry(1, 1, 1, 8);
const pose = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);
const frac = n => n - Math.floor(n);
const noise = n => frac(Math.sin(n * 43.73 + 5.97) * 37728.5);
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const smooth = n => THREE.MathUtils.smoothstep(n, 0, 1);
const vector = a => new THREE.Vector3(...a);

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}
function metal(color, roughness = .76) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: .29 });
}
function glow(color) { return new THREE.MeshBasicMaterial({ color }); }
function box(parent, x, y, z, w, h, d, material) {
  const object = mesh(parent, BOX, material, x, y, z);
  object.scale.set(w, h, d);
  return object;
}
function batch(parent, rows, { lit = false, geometry = BOX } = {}) {
  if (!rows.length) return;
  const material = lit ? glow('#ffffff') : metal('#ffffff');
  const instances = new THREE.InstancedMesh(geometry, material, rows.length);
  rows.forEach(([x,y,z,w,h,d,color,rx=0,ry=0,rz=0], i) => {
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.rotation.set(rx,ry,rz);
    pose.updateMatrix();
    instances.setMatrixAt(i,pose.matrix);
    instances.setColorAt(i,new THREE.Color(color));
  });
  parent.add(instances);
  return instances;
}
function beam(parent, a, b, width, material) {
  const A = vector(a), B = vector(b);
  const length = A.distanceTo(B);
  const joint = mesh(parent, BOLT, material);
  joint.position.copy(A).lerp(B, .5);
  joint.scale.set(width, length, width);
  joint.quaternion.setFromUnitVectors(UP, B.sub(A).normalize());
  return joint;
}
function loop(parent,x,y,z,r,width,material) {
  return mesh(parent,new THREE.TorusGeometry(r,width,8,64),material,x,y,z);
}
function lighting(scene, sky, shadow, accent) {
  scene.add(new THREE.HemisphereLight(sky, shadow, 2.18));
  const main = new THREE.DirectionalLight('#fff4df', 2.35);
  main.position.set(-15, 30, 19);
  scene.add(main);
  const rim = new THREE.DirectionalLight(accent, 1.4);
  rim.position.set(11, 7, -12);
  scene.add(rim);
}
function room({ fog, key, shadow, accent, range = 77, sky = null, foot = null }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(fog);
  scene.fog = new THREE.Fog(fog, range * .36, range);
  lighting(scene, key, shadow, accent);
  const dome = sky ? skyDome() : null;
  if (dome) {
    dome.material.uniforms.horizon.value.set(sky[0]);
    dome.material.uniforms.zenith.value.set(sky[1]);
    scene.add(dome);
  }
  if (foot) scene.userData.subject = { position: vector(foot), height: 1.92 };
  scene.userData.characterLight = { key, bounce: accent, shadow, sourceX: 1150 };
  return { scene, dome };
}
function establish(space,start,end,view,action=()=>{}) {
  return ({t,shot,music,camera,sceneCue}) => {
    const a = sceneCue?.start ?? start, b = sceneCue?.end ?? end;
    const p = clamp((t-a)/(b-a),0,1);
    const ease = smooth(p), beat = clamp(music.onset ?? 0,0,1);
    const step = clamp((t - shot.start) / Math.max(shot.end-shot.start,.02),0,1);
    const q = {t,p,ease,beat,step,shot,camera};
    const {position,target,fov=43,roll=0} = view(q);
    camera.fov=fov;
    camera.updateProjectionMatrix();
    camera.position.set(...position);
    camera.lookAt(...target);
    if(roll)camera.rotateZ(roll);
    if (space.dome) {
      space.dome.position.copy(camera.position);
      space.dome.material.uniforms.time.value = t;
    }
    action(q);
    return space.scene;
  };
}

function flyingDust(parent,color,count,spread) {
  const start = Float32Array.from({length: count * 3},(_,i)=>noise(i+13.7));
  const geometry = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(new Float32Array(start.length),3);
  geometry.setAttribute('position',attr);
  const material = new THREE.PointsMaterial({color,size:.10,opacity:.62,transparent:true,depthWrite:false});
  const points = new THREE.Points(geometry,material);
  points.frustumCulled = false;
  parent.add(points);
  return (t,beat,density=1) => {
    for(let i=0;i<count;i++) {
      const x=start[i*3],y=start[i*3+1],z=start[i*3+2];
      attr.setXYZ(i,(x-.5)*spread[0]+Math.sin(t*.88+i)*.78,
        frac(y+t*(.045+z*.04))*spread[1]+spread[3],
        spread[4]-frac(z+t*.017)*spread[2]);
    }
    attr.needsUpdate = true;
    material.size = .045 + .075*beat;
    material.opacity = (.38+.42*beat)*density;
  };
}
function girders(parent,zSpan,width,color,warning) {
  const rows=[],marks=[];
  for(let i=0;i<zSpan/2;i++){
    const z=7-i*2;
    rows.push([0,-.28,z,width,.40,1.98,color]);
    for(const side of [-1,1]){
      rows.push([side*width*.53,.46,z,.09,.99,.11,color]);
      rows.push([side*width*.53,.97,z,.09,.075,2,warning]);
      marks.push([side*width*.465,-.076,z+.26,.045,.021,.85,warning]);
      rows.push([side*width*.49,-.62,z-.2,.24,.36,.9,color]);
      if(i%4===0) rows.push([side*width*.49,-3.7,z,.67,6.1,.89,color]);
    }
  }
  batch(parent, rows);
  batch(parent, marks,{lit:true});
}
function ledges(parent,color,width,length,depth) {
  const seams=[];
  for(let i=0;i<depth;i++){
    const z=6-i*length;
    seams.push([0,-.22,z,width,.42,length-.035,color]);
    seams.push([0,.002,z-length*.5,width,.012,.026,'#6b6064']);
  }
  batch(parent,seams);
}

function heatExchange() {
  const space=room({fog:'#403547',key:'#b8d7ff',shadow:'#241927',accent:'#f27542',range:58,foot:[-2.6,.02,-4]});
  const {scene}=space;
  const machinery=new THREE.Group();
  scene.add(machinery);
  const dark=metal('#352d39'),belts=metal('#736270'),hot=glow('#ff9a4d');
  const floor=[],leds=[];
  ledges(scene,'#4f4553',28,4,18);
  for(let i=0;i<7;i++){
    const z=-2.7-i*5.7, side=i%2?-1:1, x=side*(5.7+i*.13);
    const drum=mesh(scene,new THREE.CylinderGeometry(2.5,2.5,6.55,32),dark,x,3.8,z);
    drum.rotation.z=Math.PI/2;
    const ribs=[];
    for(let n=0;n<11;n++){
      const hoop=loop(scene,x+(n-5)*.53,3.8,z,2.51,.084,n%5?belts:hot);
      hoop.rotation.y=Math.PI/2;
      ribs.push(hoop);
    }
    floor.push([x,1.08,z,5.30,2.37,3.0,'#604655']);
    for(let n=0;n<12;n++){
      const a=n*TAU/12;
      leds.push([x+side*3.28,3.8+Math.cos(a)*1.8,z+Math.sin(a)*1.8,.13,.16,.18,n%3===0?'#ffe3b5':'#cf734e']);
    }
    beam(scene,[x,6.29,z],[x,10.7,z+1.8],.35,belts);
    beam(scene,[x,10.7,z+1.8],[-x*.55,10.85,z+4.4],.34,dark);
  }
  for(let i=0;i<28;i++){
    const z=9-i*2.3;
    floor.push([0,11.5-i*.02,z,24,.20,.19,'#383447']);
    floor.push([-11,3.6,z,.38,7.2,.42,'#544d61'],[11,3.6,z,.38,7.2,.42,'#544d61']);
    leds.push([0,10.89,z,.8,.032,.056,'#b3c9ff']);
  }
  batch(scene,floor);
  batch(scene,leds,{lit:true});
  const chains=[];
  for(let j=0;j<16;j++) {
    const a=loop(machinery,0,0,0,.39,.072,metal('#1b1422',.44));
    a.scale.y=1.55;chains.push(a);
  }
  const coil=mesh(scene,new THREE.CylinderGeometry(.025,.042,13,7),glow('#d6e9ff'),0,6,-13.7);
  const flare = new THREE.PointLight('#ffbc76',24,25);
  flare.position.set(2,4,-8);scene.add(flare);
  const dust=flyingDust(scene,'#ff9d77',112,[29,8,55,.45,9]);
  return establish(space,24.383,29.633,({ease,step})=>({
    position:[mix(-6.6,1.45,ease),mix(3.95,2.7,step),9-ease*10.4],
    target:[1.3,4.1,-15-ease*6],fov:49,roll:mix(-.07,.025,ease)
  }),({t,beat})=>{
    const strike=Math.exp(-Math.max(0,t-24.383)*4.8);
    coil.scale.x=coil.scale.z=.14+strike*2+beat*.8;
    flare.intensity=11+47*beat+90*strike;
    const phase=smooth((t-28.045875)/.48);
    chains.forEach((link,i)=>{
      link.visible=phase>.001;
      link.position.set(-8+i*1.05,8.45-phase*(4.7-Math.abs(i-7.5)*.28),-8+Math.sin(i*.2)*.64);
      link.rotation.set(Math.PI*.51*(i%2),Math.PI*.52,-.78+Math.abs(i-7.5)*.035);
    });
    dust(t,beat,.27+.61*smooth((t-26.7)/.5));
  });
}

function deletionArray() {
  const space=room({fog:'#42333b',key:'#f8cfac',shadow:'#251823',accent:'#be5948',range:60,foot:[-3.4,.1,-8]});
  const {scene}=space;
  const support=metal('#41353e'),face=metal('#a67b68',.58),blade=metal('#6f545a',.50);
  const iris=new THREE.Group();
  iris.position.set(1.5,4.5,-15);
  scene.add(iris);
  const track=[], meters=[],drum=new THREE.Group(); iris.add(drum);
  const rings=[];
  for(let n=0;n<8;n++){
    const part=new THREE.Group(), radius=1.22+n*.422;
    const rind=loop(part,0,0,-n*.29,radius,.092,n%2?blade:face);
    const seam=loop(part,0,0,-n*.29+.12,radius-.12,.028,glow(n%2?'#a04b38':'#fed1a8'));
    for(let i=0;i<9;i++){
      const a=i*TAU/9+n*.74;
      const latch=box(part,Math.cos(a)*radius,Math.sin(a)*radius,-n*.29,.43,.76,.38,support);
      latch.rotation.z=a-.30;
    }
    rings.push({part,rind,seam});
    drum.add(part);
  }
  ledges(scene,'#59464c',48,4.1,12);
  track.push([1.5,.14,-15.8,14.7,.58,10.5,'#74605a']);
  track.push([1.5,.5,-18.2,9.22,.47,3.0,'#8d6a5b']);
  track.push([2.2,4.66,-26,29.6,9.29,.6,'#4c3c48']);
  for(let i=0;i<9;i++){
    const x=-10+i*2.7,z=-8.75-1.9*noise(i);
    track.push([x,-.1,z,.79,.19,1.35,'#936354',0,-.22]);
    track.push([x,4.3,-25.53,2.50,8.28,.16,'#64505a']);
    track.push([x,4.47,-25.40,2.15,2.82,.13,'#3c3442']);
    meters.push([x,5.75,-25.29,1.72,.041,.059,'#b39682']);
    for(let j=0;j<6;j++){
      const y=3.56+j*.32;
      track.push([x,y,-25.26,1.56,.07,.077,'#887166']);
      meters.push([x+.15+noise(i*31+j)*.58,y+.02,-25.20,.16,.038,.028,noise(i*23+j)>.65?'#f6af73':'#754452']);
    }
  }
  batch(scene,track);
  batch(scene,meters,{lit:true});
  mesh(scene,new THREE.CylinderGeometry(5.76,5.76,1.8,12,1,true),new THREE.MeshStandardMaterial({color:'#816162',side:THREE.DoubleSide,roughness:.72}),1.5,4.65,-18.6).rotation.x=Math.PI/2;
  const record=loop(scene,1.5,4.65,-20.2,2.41,.12,glow('#fbd295'));
  const cues=[29.727875,30.238875,30.748875,31.290875,31.759875,32.299875,32.806875,33.285875];
  return establish(space,29.633,34.883,({ease,beat})=>({
    position:[mix(-11.9,-3.85,ease),mix(8.3,3.1,ease),6.8-ease*11.1],
    target:[1.2,3.88,-15.6],fov:51,roll:-.075+beat*.018,
  }),({t,beat})=>{
    const count=cues.filter(at=>at<=t).length;
    rings.forEach(({part,seam},i)=>{
      const erase=smooth((t-cues[i])/.20);
      part.rotation.z=t*(i%2?.50:-.35)+erase*.66;
      part.position.z=-erase*1.9;
      seam.visible=i>=count;
    });
    record.scale.setScalar(.91+count*.018+beat*.019);
  });
}

function acousticGallery() {
  const space=room({fog:'#57465e',key:'#d7c1ec',shadow:'#251d36',accent:'#946aa6',range:58,foot:[-3.9,.015,-11.6]});
  const {scene}=space;
  const tiers=[],lights=[];
  const wood=metal('#695263'),velvet=metal('#725268');
  ledges(scene,'#493b51',45,5,13);
  for(let i=0;i<15;i++){
    const z=-2.3-i*2.5, a=i*.24;
    for(const side of [-1,1]){
      const x=side*(6.6+Math.sin(a)*.9);
      tiers.push([x,4.3+Math.cos(a)*1.5,z,1.13,9.8,.29,'#51445c',0,side*a*.23,side*.22]);
      tiers.push([x+side*.29,4.1+Math.cos(a)*1.5,z,1.06,8,.046,'#837088',0,side*a*.23,side*.22]);
      lights.push([x+side*.3,.045,z,.52,.018,.12,'#c4a9db']);
    }
  }
  batch(scene,tiers);
  batch(scene,lights,{lit:true});
  const horn=new THREE.Group(); scene.add(horn);
  horn.position.set(2.4,4.9,-14.0); horn.rotation.set(.02,.21,.10);
  const trumpet=new THREE.LatheGeometry(Array.from({length:14},(_,i)=>{const p=i/13;return new THREE.Vector2(.28+3.35*p**2.7,-2.45+p*4.9);}),48);
  const trumpetMaterial=new THREE.MeshStandardMaterial({color:'#a57c82',metalness:.52,roughness:.45,side:THREE.DoubleSide});
  mesh(horn,trumpet,trumpetMaterial).rotation.x=Math.PI/2;
  loop(horn,0,0,2.45,3.58,.11,metal('#b8959d'));
  const wave = loop(horn,0,0,2.6,3.35,.023,new THREE.MeshBasicMaterial({color:'#f5c3bd',transparent:true,opacity:.15}));
  const chair=new THREE.Group(); scene.add(chair);
  chair.position.set(-3.7,0,-11.2);chair.rotation.y=.31;
  box(chair,0,.44,0,1.68,.55,1.55,velvet);
  box(chair,0,1.2,-.69,1.59,1.69,.43,velvet).rotation.x=-.15;
  for(const side of [-1,1]) {
    box(chair,side*.89,.69,0,.21,.69,1.49,wood);
    for(const z of [-.63,.66]) box(chair,side*.68,.13,z,.15,.32,.14,wood);
  }
  const moonShape=new THREE.Shape();
  moonShape.absarc(0,0,1.48,1.006,5.277,false);
  moonShape.quadraticCurveTo(-1.33,-.41,.79,1.245);
  const moon=mesh(scene,new THREE.ExtrudeGeometry(moonShape,{depth:.13,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:2,curveSegments:40}),glow('#efbcaa'),-2.6,5.42,-12.85);
  return establish(space,34.883,40.317,({ease})=>({
    position:[mix(6.3,-2.3,ease),2.62+ease*1.2,6.8-ease*5.0],target:[-.65,2.75,-12.4],fov:49,roll:mix(.07,-.04,ease)
  }),({t,beat})=>{
    const silent=smooth((t-35.08)/.27);
    wave.scale.setScalar(.93+.11*beat);wave.material.opacity=.18+.55*beat*silent;
    moon.rotation.set(0,Math.sin(t*.58)*.17,-.26+Math.sin(t*.65)*.17);
    moon.visible=t>=37.4;
  });
}

function approachChasm() {
  const space=room({fog:'#793b4f',key:'#ffad9d',shadow:'#2c2133',accent:'#d64a4b',range:131,sky:['#a15258','#292239'],foot:[-1.55,0,-10]});
  const {scene}=space;
  girders(scene,126,5.10,'#634a58','#db8b75');
  const terrain=[],lamps=[];
  for(let side of [-1,1]){
    for(let i=0;i<93;i++){
      const r=noise(i*42+side),z=10-i*1.77,x=side*(6.45+(i%9)*2.55+r*1.21),height=1.3+noise(i*33+side)*20;
      terrain.push([x,-height*.47-2.0,z,2.0+2.6*r,height,2.6+r*3.5,i%7?'#684b5d':'#523f55',.04*r,.29*r,side*(r-.5)*.53]);
      if(i%8===0) lamps.push([x,-.23+height*.036,z+.31,.75,.032,.38,'#f39981']);
    }
  }
  batch(scene,terrain);
  batch(scene,lamps,{lit:true});
  const gates=[];
  for(let i=0;i<8;i++){
    const gate=new THREE.Group(), z=-14-i*7.25;
    gate.position.z=z;
    const bars=[],sealed=[];
    for(const side of [-1,1]) {
      bars.push([side*3.25,2.62,0,1.12,6.0,.8,'#483243',0,0,side*-.16]);
      bars.push([side*1.98,5.34,0,1.55,.35,.53,'#815861',0,0,side*.46]);
      sealed.push([side*3.02,2.80,.429,.06,4.9,.022,'#d57667',0,0,side*-.16]);
    }
    batch(gate,bars);batch(gate,sealed,{lit:true});
    gates.push(gate);scene.add(gate);
  }
  const fog=flyingDust(scene,'#cc818d',112,[68,11,125,-5,11]);
  const cues=[40.296875,40.700875,41.167875,41.734875,42.277875,42.764875,43.300875,43.849875];
  return establish(space,40.317,46.683,({ease,beat})=>({
    position:[mix(-3.6,.43,ease),mix(5.9,2.42,ease),9.1-ease*26],target:[0,3.0,-42-ease*14],
    fov:mix(48,37,ease)+beat*1.6,roll:mix(-.095,.039,ease),
  }),({t,beat})=>{
    gates.forEach((gate,i)=>{
      const descent=smooth((t-cues[i])/.46);
      gate.position.y=-descent*(4.6+i*.14);
      gate.rotation.z=descent*(i%2?.22:-.22);
    });
    fog(t,beat);
  });
}

function flagTerrace() {
  const space=room({fog:'#866267',key:'#ffd1aa',shadow:'#422f3e',accent:'#ff804d',sky:['#a86255','#423345'],range:128,foot:[-3.4,.02,-10]});
  const {scene}=space;
  ledges(scene,'#634a4b',20,4.3,8);
  const debris=[],windows=[];
  for(let i=0;i<105;i++){
    const x=(noise(i+111)-.5)*153,z=-26-noise(i+156)*107,h=(5+noise(i+347)*27),w=2.6+noise(i+237)*5;
    if(Math.abs(x)<11&&z>-43)continue;
    debris.push([x,h*.5-10,z,w,h,5.2,'#684851',0,.1*noise(i)]);
    debris.push([x,h-9.77,z,w*.84,.43,5.03,'#8d605e']);
    for(let k=0;k<5;k++)if(i%2===0)
      windows.push([x-w*.22,k*1.04+h*.38-10,z+2.62,w*.21,.14,.05,k%3?'#aa6a59':'#e2aa7f']);
  }
  for (let i=0;i<8;i++){
    const x=i%2?4.5:-5.1, z=-7.1-i*2.55;
    debris.push([x,.63,z,2.8,.68,1.72,'#562f39',0,Math.cos(i)*.38]);
    debris.push([x,.998,z,2.74,.13,1.56,'#91604f',0,Math.cos(i)*.38]);
    debris.push([x,1.082,z,2.38,.037,1.41,'#7f554c',0,Math.cos(i)*.38]);
  }
  batch(scene,debris);batch(scene,windows,{lit:true});
  beam(scene,[3.5,0,-12.4],[3.5,9.3,-12.4],.126,metal('#40313b'));
  const flagGeometry=new THREE.PlaneGeometry(5.8,2.95,32,12);
  const flag=mesh(scene,flagGeometry,new THREE.MeshStandardMaterial({
    color:'#99434c',side:THREE.DoubleSide,emissive:'#b02a1c',emissiveIntensity:.3,roughness:.92,
  }),6.4,7.7,-12.4);
  const stripe=Array.from({length:26},(_,i)=>[i,.75+noise(i+81)*.33]);
  const sparks=flyingDust(scene,'#ffaf67',170,[17,9,22,2,-5.6]);
  const lamp = new THREE.PointLight('#ff8c3d',32,19);lamp.position.set(6.6,6.4,-10.7);scene.add(lamp);
  return establish(space,46.683,52.267,({ease,step})=>({
    position:[mix(-8.0,3.2,ease),3.6+step*.9,8.0-ease*5.7],target:[.9,3.58,-14.8],fov:49,roll:mix(-.11,.045,ease)
  }),({t,beat})=>{
    const burn=smooth((t-47.515875)/.93),attr=flagGeometry.attributes.position;
    for(let row=0;row<13;row++)for(let col=0;col<33;col++){
      const i=row*33+col, x=col/32,y=row/12;
      const char=col>=24 ? (x-.75)*burn*stripe[col%26][1] : 0;
      attr.setXYZ(i,(x-.5)*5.8,(.5-y)*2.95+Math.sin(t*3.1-x*7.0)*x*.31+char*3.0,
        Math.sin(t*3.4-x*8-y*.73)*x*(1.16+beat*.31));
    }
    attr.needsUpdate=true;
    flagGeometry.computeVertexNormals();
    flag.material.emissiveIntensity=.13+burn*.44+beat*.55;
    lamp.intensity=25+burn*35+beat*47;
    sparks(t,beat,burn);
  });
}

function whisperArray() {
  const space=room({fog:'#35424e',key:'#a4d0c4',shadow:'#1e252e',accent:'#e3b381',range:59,foot:[-2.75,.05,-11.75]});
  const {scene}=space;
  const platform=[],frame=[],lights=[];
  for(let i=0;i<21;i++){
    const z=10-i*2.4;
    platform.push([0,-.19,z,56,.29,2.335,'#46575e']);
    const angle=(i-10)*.101;
    const x=13.2*Math.sin(angle),wallZ=-29+9.5*(1-Math.cos(angle));
    frame.push([x,3.8,wallZ,1.63,7.55,.42,i%4?'#43565e':'#526467',.07,angle,0]);
    frame.push([x,1.70,wallZ+.28,1.35,2.14,.16,'#354858',.07,angle,0]);
    lights.push([x,.54,wallZ+.481,.91,.032,.055,'#98b6a6']);
  }
  batch(scene,platform);batch(scene,frame);batch(scene,lights,{lit:true});
  const dishShape = new THREE.LatheGeometry(Array.from({length:13},(_,i)=>{
    const p=i/12;return new THREE.Vector2(.10+p*1.7,-.54+p*p*.75);
  }),40);
  const dishMaterial=new THREE.MeshStandardMaterial({color:'#777774',roughness:.45,metalness:.43,side:THREE.DoubleSide});
  const quartz = glow('#c5d9cb');
  const dishes=[];
  for(let i=0;i<8;i++){
    const x=(i-3.4)*2.48+noise(i)*.34;
    const z=-17.8+Math.cos(i*.71)*5.9;
    const pivot=new THREE.Group();
    pivot.position.set(x,2.9,z);
    const bowl=mesh(pivot,dishShape,dishMaterial);
    loop(pivot,0,.211,0,1.794,.040,metal('#a59e87')).rotation.x=Math.PI/2;
    beam(pivot,[0,-.25,0],[0,1.16,0],.051,metal('#425554'));
    mesh(pivot,new THREE.SphereGeometry(.138,12,8),quartz,0,1.15,0);
    box(scene,x,.91,z,.40,1.82,.46,metal('#536961'));
    pivot.rotation.z=i<4?-.60:.60; bowl.castShadow=false;
    dishes.push(pivot);scene.add(pivot);
  }
  const cue=[52.141875,52.534875,53.060875,53.545875,54.095875,54.648875,55.125875,55.553875];
  const beamGeo=new THREE.CylinderGeometry(.014,.014,1,8);
  const threadMaterial=new THREE.MeshBasicMaterial({color:'#dfbd9e',transparent:true,opacity:.36,depthWrite:false});
  const rays=dishes.map(()=>mesh(scene,beamGeo,threadMaterial));
  const probe=new THREE.Vector3(),endpoint=new THREE.Vector3();
  return establish(space,52.267,57.183,({p,ease})=>({
    position:[mix(6.95,-7.26,ease),mix(7.82,3.87,ease),6.1-ease*8.8],
    target:[Math.sin(p*Math.PI)*.88,2.74,-17-ease*2.3],fov:56,roll:mix(.087,-.085,ease),
  }),({t,beat})=>{
    dishes.forEach((dish,i)=>{
      const misalign=smooth((t-cue[i])/.33);
      dish.rotation.x=.35+Math.sin(t*1.1+i)*.049+misalign*.34;
      dish.rotation.z=(i<4?-1:1)*(.60+misalign*.55);
      dish.updateMatrixWorld();
      probe.set(0,1.15,0).applyMatrix4(dish.matrixWorld);
      endpoint.set(i%2?1.1:-.9,4.13+misalign*3.06,dish.position.z-1.2-misalign*2.7);
      const ray=rays[i];
      ray.position.copy(probe).lerp(endpoint,.5);ray.scale.y=probe.distanceTo(endpoint);
      ray.quaternion.setFromUnitVectors(UP,endpoint.sub(probe).normalize());
    });
    threadMaterial.opacity=.15+beat*.39;
  });
}

function floodedDock() {
  const space=room({fog:'#516378',key:'#bbdbe7',shadow:'#293344',accent:'#b7a694',range:151,sky:['#816e78','#243448'],foot:[-2.45,.37,-8.4]});
  const {scene}=space;
  const surface=new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},shake:{value:0}},
    vertexShader:`varying vec2 ripple;
      void main(){ripple=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 ripple;uniform float clock,shake;
      void main(){
        vec2 q=ripple;
        float amplitude=sin(q.y*3.1+sin(q.x*.8+clock*.6)*.89+clock*1.25);
        float secondary=sin(q.y*7.65+sin(q.x*.43-clock*.73)*2.1-clock*.71);
        float highlight=pow(max(0.,amplitude*.64+secondary*.36),11.);
        float lamp=exp(-abs(q.x-5.8)*.17);
        vec3 deep=vec3(.077,.115,.156),wave=vec3(.26,.37,.40);
        vec3 color=mix(deep,wave,clamp(.22+highlight*(.3+lamp*.45)+shake*.16,0.,1.));
        color+=vec3(.34,.24,.18)*lamp*highlight*.83;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const water=mesh(scene,new THREE.PlaneGeometry(230,230),surface,0,-.45,-55);
  water.rotation.x=-Math.PI/2;
  const piles=[],marks=[];
  for(let i=0;i<18;i++){
    const z=11-i*2.8;
    piles.push([-3.7,.17,z,5.0,.4,2.72,'#514d5a']);
    piles.push([-1.11,-.57,z,.34,1.85,.3,'#675767']);
    piles.push([-6.0,.42,z,.16,.36,2.78,'#675767']);
    if(i%3===0){
      piles.push([-1.37,.66,z,.54,.58,.49,'#795f60']);
      marks.push([-1.37,.963,z,.28,.022,.28,'#e4bb96']);
    }
  }
  for(let i=0;i<83;i++){
    const z=-40-noise(i+41)*105, x=(noise(i+18)-.5)*178,h=2.1+noise(i)*9.1;
    piles.push([x,h*.5-.9,z,4.2,h,4.0,'#5a5569',0,noise(i)*.9]);
    if(i%6===0) marks.push([x,h-.76,z+.87,.32,.22,.06,'#beada2']);
  }
  batch(scene,piles);batch(scene,marks,{lit:true});
  const hull=metal('#433e51',.42),trim=metal('#7d6871',.50),deck=metal('#796d76',.55);
  const vessel=[];
  for(const sign of [-1,1]){
    const section=new THREE.Group();
    const outline=new THREE.Shape();
    outline.moveTo(0,-1.2);
    outline.lineTo(sign*9.1,-1.13);
    outline.quadraticCurveTo(sign*12.0,-.66,sign*(sign===1?13.4:11.5),1.45);
    outline.lineTo(0,1.21);
    outline.closePath();
    const skiff=mesh(section,new THREE.ExtrudeGeometry(outline,{
      depth:3.7,bevelEnabled:true,bevelThickness:.19,bevelSize:.18,bevelSegments:2,steps:1
    }),hull,0,0,-1.9);
    skiff.rotation.y=0;
    box(section,sign*5.14,1.25,-.1,10.03,.30,3.78,trim);
    box(section,sign*4.9,1.93,-.2,7.47,1.30,2.48,deck);
    box(section,sign*3.65,2.81,-.34,4.82,.43,1.94,trim);
    box(section,sign*2.95,3.37,-.27,1.17,.71,1.23,hull);
    const shop=[];
    for(let i=0;i<19;i++){
      const x=sign*(.38+i*.53);
      shop.push([x,1.42,1.91,.46,.147,.063,i%4?'#ccb88c':'#765869']);
      shop.push([x,1.16,1.79,.042,.59,.07,'#8a7480']);
      if(i<13)shop.push([x+sign*.72,2.05,1.07,.177,.16,.013,i%3?'#fed6a4':'#6b5965']);
    }
    batch(section,shop,{lit:true});
    section.position.set(4.5,1.11,-23.5);
    scene.add(section);vessel.push(section);
  }
  const burst=flyingDust(scene,'#ff9e64',120,[21,8,23,.7,-16]);
  return establish(space,57.183,62.433,({ease,step})=>({
    position:[mix(11.2,-7.2,ease),mix(7.85,2.29,ease),10-ease*4.25-step*.6],
    target:[3.9,1.64,-23.4],fov:45,roll:mix(.06,-.077,ease),
  }),({t,beat})=>{
    const rupture=smooth((t-61.019875)/.85);
    surface.uniforms.clock.value=t;
    surface.uniforms.shake.value=beat*.33+rupture*.44;
    vessel.forEach((section,i)=>{
      const sign=i===0?-1:1;
      section.position.set(4.5+sign*rupture*(4.76+i*.9),1.11-rupture*(1.4+i*.8)+Math.sin(t*2.6+i)*.06,-23.5+sign*rupture*1.78);
      section.rotation.set(rupture*sign*.18,rupture*sign*.32,.02*Math.sin(t*1.44)+rupture*sign*.42);
    });
    burst(t,beat,rupture);
  });
}

function bellTower() {
  const space=room({fog:'#353b57',key:'#9ab2eb',shadow:'#1b1c29',accent:'#e4b086',range:79,foot:[-3.6,.06,-11.4]});
  const {scene}=space;
  const base=[],trim=[],lights=[];
  for(let i=0;i<12;i++){
    const z=-2-i*4.1;
    base.push([0,-.3,z,16.0,.51,4.03,'#565467']);
    for(const side of [-1,1]){
      base.push([side*(6.4+i*.08),6.5,z,1.23,13,.61,'#4f4c65']);
      trim.push([side*(6.4+i*.08),9.35,z-.91,1.1,.38,2.05,'#81778d',side*.67,0,side*.41]);
      lights.push([side*5.7,1.34,z,.06,.055,2.99,i%4===0?'#f0bfb3':'#96aad4']);
      lights.push([side*6.19,8.65,z-.28,.58,.31,.032,'#7589ad']);
    }
    trim.push([0,11.8,z,13.0,.34,.65,'#6b627b']);
  }
  batch(scene,base);batch(scene,trim);batch(scene,lights,{lit:true});
  const rafters=metal('#8f8191');
  beam(scene,[-6.9,11.67,-16.4],[6.9,11.67,-16.4],.32,rafters);
  const bell=new THREE.Group();bell.position.set(.99,11.55,-16.4);scene.add(bell);
  const profile=[[.42,-.20],[.49,-.55],[.95,-.83],[1.17,-1.29],[1.26,-2.09],[1.56,-2.84],[2.15,-3.34],[2.31,-3.64],[2.13,-3.70],[1.78,-3.37],[1.25,-2.82],[1.02,-1.84],[.95,-1.17],[.65,-.85],[.34,-.69],[.31,-.36]];
  const bronze=new THREE.MeshStandardMaterial({color:'#b38a72',metalness:.56,roughness:.36,side:THREE.DoubleSide});
  mesh(bell,new THREE.LatheGeometry(profile.map(a=>new THREE.Vector2(...a)),48),bronze,0,-.91,0);
  loop(bell,0,-4.55,0,2.21,.095,metal('#d19b72')).rotation.x=Math.PI/2;
  const clapper = new THREE.Group();clapper.position.y=-2.20;bell.add(clapper);
  beam(clapper,[0,0,0],[0,-3.0,0],.09,metal('#534151'));
  mesh(clapper,new THREE.SphereGeometry(.40,20,11),metal('#624656'),0,-3.01,0);
  const prismMat=new THREE.MeshStandardMaterial({color:'#b5b4d7',emissive:'#777ab3',emissiveIntensity:.2,metalness:.44,roughness:.32,flatShading:true});
  const crystal=new THREE.TetrahedronGeometry(1);
  const fragments=[];
  for(let i=0;i<59;i++){
    const shard=mesh(scene,crystal,prismMat);
    const r=noise(i+18);
    shard.scale.set(.19+r*.9,.078+r*.29,.065+r*.25);
    fragments.push(shard);
  }
  return establish(space,68.967,74.233,({ease})=>({
    position:[mix(6.3,-5.15,ease),mix(2.29,6.62,ease),10.3-ease*7.2],
    target:[.7,5.56,-15.6],fov:46,roll:mix(.14,-.044,ease),
  }),({t,beat})=>{
    const impact=t-71.811875;
    const signal=impact>.0 ? Math.exp(-impact*.57)*Math.sin(impact*8.1) : 0;
    bell.rotation.z=-.009+signal*.27;
    clapper.rotation.z=signal*-.33;
    const flash=Math.exp(-Math.max(0,t-68.95)*2.2);
    prismMat.emissiveIntensity=.09+flash*1.3+beat*.3;
    fragments.forEach((shard,i)=>{
      const a=noise(i)*TAU+t*.09, r=3.25+noise(i+4)*7.8, spread=smooth((t-68.94)/3);
      shard.position.set(Math.cos(a)*r*(.49+spread),6.4+Math.sin(a)*r*.51,(noise(i+11)-.5)*21-9);
      shard.rotation.set(a,t*.37+i,Math.cos(a)*2.4);
    });
  });
}

function sandArchive() {
  const space=room({fog:'#8c7069',key:'#f7d5bc',shadow:'#52414b',accent:'#dca791',sky:['#b28c76','#624b59'],range:150,foot:[-4.5,.10,-11]});
  const {scene}=space;
  const sandHeight=(x,z)=>-.37+Math.sin(x*.091+z*.16)*.31+Math.cos(x*.157-z*.13)*.38;
  const dunes=new THREE.PlaneGeometry(150,161,51,51);
  dunes.rotateX(-Math.PI/2);
  const colors=[],attr=dunes.attributes.position;
  for(let i=0;i<attr.count;i++){
    const x=attr.getX(i),z=attr.getZ(i)-49.0;
    const y=sandHeight(x,z);
    attr.setXYZ(i,x,y,z);
    const tone=new THREE.Color('#a68f7e').lerp(new THREE.Color('#70545c'),clamp((y-.22)*-.82+noise(i*15)*.35,.0,1));
    colors.push(tone.r,tone.g,tone.b);
  }
  dunes.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));dunes.computeVertexNormals();
  mesh(scene,dunes,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));
  const ledges=[],mosaics=[],rock=[];
  for(let i=0;i<35;i++){
    const z=-9-i*2.55,x=(i%2?-1:1)*(8.4+noise(i)*32),h=(noise(i*5)*.75+.25)*10;
    const y=sandHeight(x,z);
    ledges.push([x,y+h*.49,z,1.5+noise(i)*3.1,h,1.50+noise(i+21)*1.75,'#84706c',-.06,i*.36,(noise(i+37)-.5)*.65]);
    for(let j=0;j<7;j++){
      const stain=noise(i*9+j);
      mosaics.push([x+(stain-.5)*2.4,y+h*(.8-.094*j),z+1.02,1.4+stain*1.3,.035,.03,j%3?'#574759':'#a79489',0,0,(noise(i+37)-.5)*.65]);
    }
  }
  for(let i=0;i<118;i++){
    const x=(noise(i+35)-.5)*81,z=-noise(i+76)*91,y=sandHeight(x,z);
    rock.push([x,y,z,.23+noise(i*7)*1.22,.1+noise(i*4)*.67,.23+noise(i*11),i%5?'#8d746c':'#573f51',i*.08,i*.6,i*.11]);
  }
  batch(scene,ledges);batch(scene,mosaics);
  batch(scene,rock,{geometry:new THREE.DodecahedronGeometry(.75,0)});
  const stele=new THREE.Group();scene.add(stele);
  stele.position.set(2.9,2.57,-17.6);stele.rotation.set(-.20,.28,-.17);
  const book=metal('#6c5864'),paper=metal('#c2a48a',.81);
  box(stele,0,0,0,6.75,5.2,.54,book);
  box(stele,0,.14,.29,5.98,4.61,.13,paper);
  const glyphs=[];
  for(let row=0;row<12;row++){
    for(let i=0;i<24;i++)if(noise(row*77+i)>.36)
      glyphs.push([(i-11.5)*.208,(row-5.5)*.273+.12,.357,.13,.025+noise(row*55+i)*.08,.017,'#967170']);
  }
  const inscriptions=batch(stele,glyphs);
  const plinth=box(scene,-4.5,-.019,-11,2.35,.22,3.56,metal('#7f646b'));
  plinth.rotation.y=.18;
  const grains=flyingDust(scene,'#ae8e7d',287,[55,4.2,75,-.12,9]);
  return establish(space,74.233,79.467,({ease})=>({
    position:[mix(-8.55,5.96,ease),mix(6.77,2.57,ease),9.5-ease*7.4],
    target:[3.7,2.4,-18.9],fov:47,roll:mix(-.069,.037,ease),
  }),({t,beat})=>{
    stele.rotation.x=-.20+.10*smooth((t-76.740875)/1.5);
    inscriptions.count=Math.floor(glyphs.length*(1-.81*smooth((t-76.740875)/2.1)));
    grains(t,beat,.44+.51*smooth((t-76.42)/1.55));
  });
}

function stackedTerminal() {
  const space=room({fog:'#334a4e',key:'#b3e1ca',shadow:'#212d3a',accent:'#638b74',range:75,foot:[1.7,.08,-6.7]});
  const {scene}=space;
  const floors=[],nodes=[],braces=[];
  const centerZ=-14.5;
  for(let level=0;level<11;level++){
    const y=level*2.05-4.17;
    for(let i=0;i<23;i++){
      const a=i*TAU/23+level*.14;
      const x=Math.cos(a)*8.53,z=centerZ+Math.sin(a)*8.53;
      const dock=level%3===0;
      floors.push([x,y,z,2.51,.20,dock?2.6:1.5,'#4d6466',0,-a-Math.PI/2]);
      floors.push([x,y+.86,z,.105,1.57,.16,'#65817d',0,-a-Math.PI/2]);
      const innerx=Math.cos(a)*7.21,innerz=centerZ+Math.sin(a)*7.21;
      braces.push([innerx,y+.84,innerz,1.27,1.36,.29,level%3?'#456066':'#5f6d6d',0,-a]);
      nodes.push([innerx+Math.cos(a)*.189,y+1.19,innerz+Math.sin(a)*.189,.64,.13,.022,
        noise(i+level*58)>.86?'#d0b98f':'#89c6a9',0,-a]);
    }
  }
  for(let i=0;i<22;i++){
    const a=i*TAU/22;
    braces.push([Math.cos(a)*10.4,5.5,centerZ+Math.sin(a)*10.4,.34,23.8,.43,'#466164',0,-a]);
  }
  batch(scene,floors);batch(scene,braces);batch(scene,nodes,{lit:true});
  const centerColumn=mesh(scene,new THREE.CylinderGeometry(1.43,1.43,25,27),metal('#314b50'),0,4.92,centerZ);
  centerColumn.position.y=7;
  const haloes=[];
  for(let i=0;i<20;i++){
    const ring=loop(scene,0,i*.59-3,centerZ,1.54,.044,glow(i%4?'#a9c7a9':'#e4ab79'));
    ring.rotation.x=Math.PI/2;haloes.push(ring);
  }
  const train=[];
  for(let i=0;i<12;i++) {
    const object=mesh(scene,new THREE.BoxGeometry(.1,.075,.27),glow(i%4?'#acdcbf':'#e3b68b'));
    train.push(object);
  }
  const foreground=metal('#516766');
  box(scene,1.7,-.10,-6.5,5.8,.31,9.75,foreground);
  for(const x of [-1.15,4.55]){
    beam(scene,[x,.9,-11.2],[x,.9,-1.75],.073,foreground);
    for(let i=0;i<6;i++)beam(scene,[x,.04,-11.2+i*1.9],[x,.93,-11.2+i*1.9],.055,foreground);
  }
  return establish(space,79.467,84.717,({ease,beat})=>({
    position:[mix(-11.3,6.1,ease),mix(11.1,1.8,ease),centerZ+mix(12.7,15.1,ease)],
    target:[0,2.56+1.35*ease,centerZ],fov:55,roll:mix(-.17,.09,ease)+beat*.013
  }),({t,beat})=>{
    const heat=smooth((t-82.229875)/.66);
    haloes.forEach((ring,i)=>{
      ring.visible=i%4!==0 || Math.sin(t*(1.8+heat)+i*.32)>.16;
      ring.scale.setScalar(1+beat*.041);
    });
    train.forEach((object,i)=>{
      const a=t*(.7+heat*.50)+i*.74,y=-4.3+(i+t*.73)%13.7;
      object.position.set(Math.cos(a)*2.0,y,centerZ+Math.sin(a)*2.0);
      object.rotation.y=-a;
    });
  });
}

function starRail() {
  const space=room({fog:'#415879',key:'#b3dfff',shadow:'#1e2b47',accent:'#739dc9',sky:['#7185a5','#293347'],range:165,foot:[-2.58,.07,-7.8]});
  const {scene}=space;
  const masses=[],trim=[];
  for(let i=0;i<21;i++){
    const z=11-i*3.6,x=-2.25+Math.sin(i*.14)*3.36;
    masses.push([x,-.16,z,4.92,.35,3.59,'#4b5368']);
    for(const side of [-1,1]){
      masses.push([x+side*2.47,.61,z,.18,1.22,.19,'#707d91']);
      masses.push([x+side*2.49,1.245,z,.16,.067,3.63,'#7b8c9d']);
      trim.push([x+side*2.24,.028,z,.058,.035,1.52,'#b1c6dc']);
    }
    if(i%3===0){
      masses.push([x,6.12-i*.08,z-1.44,7.69,.19,1.78,'#616e85',-.08,.19,.16]);
      masses.push([x-3.65,2.4-i*.09,z-1.56,.34,7.05,1.35,'#52617c',.16,0,-.27]);
    }
  }
  for(let i=0;i<68;i++){
    const x=(noise(i*31+4)-.5)*139,z=-37-noise(i+17)*104,h=2.3+noise(i*26)*17.9;
    masses.push([x,-6.95+h*.5,z,2.0+noise(i)*5.4,h,4.5,'#536181',0,-.2,0]);
    if(i%3===0)trim.push([x,h-7.24,z+.52,.42,.091,.063,'#c4bfc6']);
  }
  batch(scene,masses);batch(scene,trim,{lit:true});
  const tripod = new THREE.Group(); tripod.position.set(2.4,1.7,-17.6); scene.add(tripod);
  const brass=metal('#718699',.54),optic=new THREE.MeshStandardMaterial({color:'#1f364c',metalness:.71,roughness:.31});
  for(let i=0;i<3;i++){
    const a=i*TAU/3;
    beam(tripod,[Math.cos(a)*2,-1.66,Math.sin(a)*2],[0,.54,0],.065,brass);
  }
  const instrument=new THREE.Group();
  tripod.add(instrument);instrument.position.y=.68;
  const tube=mesh(instrument,new THREE.CylinderGeometry(.52,.41,4.84,22),brass);
  tube.rotation.x=Math.PI/2;
  mesh(instrument,new THREE.CylinderGeometry(.49,.49,.071,26),optic,0,0,2.446).rotation.x=Math.PI/2;
  loop(instrument,0,0,2.49,.45,.044,glow('#bad7df'));
  loop(instrument,0,0,-1.99,.48,.047,optic);
  const worldStar=createBlackStar(scene);
  const {object,disc,corona,tint}=worldStar;
  object.position.set(13.2,19.5,-120.4);
  object.scale.setScalar(6.8);
  scene.userData.star=object.position;
  const beacon = new THREE.PointLight('#96c7fb',17,24);beacon.position.set(2.3,5.5,-13);scene.add(beacon);
  return establish(space,84.717,90.317,({ease})=>({
    position:[mix(5.8,-5.1,ease),mix(2.9,4.76,ease),9.2-ease*9.92],
    target:[mix(3.4,7.2,ease),mix(3.6,7.36,ease),mix(-34,-52,ease)],fov:mix(49,37,ease),roll:mix(.064,-.017,ease),
  }),({t,beat,camera})=>{
    const seek=smooth((t-87.302875)/.46);
    instrument.rotation.set(.11+seek*.14,-.19-seek*.23,0);
    disc.rotation.set(1.17+.09*Math.sin(t*.36),-.15,-.16);
    corona.quaternion.copy(camera.quaternion);
    corona.material.uniforms.tint.value.set('#b1c9f8');
    corona.material.uniforms.heat.value=beat*.6;
    tint.forEach((v,i)=>v.color.set(i%3?'#7589bc':'#bfd4e6'));
    object.scale.setScalar(6.6+seek*.85+beat*.41);
    beacon.intensity=17+seek*18+beat*23;
  });
}

export const frontRooms = {
  3: heatExchange,
  4: deletionArray,
  5: acousticGallery,
  6: approachChasm,
  7: flagTerrace,
  8: whisperArray,
  9: floodedDock,
  11: bellTower,
  12: sandArchive,
  13: stackedTerminal,
  14: starRail,
};
