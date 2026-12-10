import * as THREE from '../node_modules/three/build/three.module.js';
import { dressV41Scene } from './v41_dressing_3d.mjs';

const palettes = {
  mint:['#29434c','#516e73','#97b9ac','#aadfc4'],
  rust:['#47343f','#835c55','#bc977c','#ffb869'],
  navy:['#29394f','#4d6578','#809bab','#98d9f0'],
  sand:['#63534e','#a49177','#ceb999','#efcb9b'],
  salt:['#43495f','#74748d','#a2a5b6','#d5b5e5'],
  rose:['#493446','#895962','#bd8f8c','#ffb19b'],
  coast:['#283f4a','#566f73','#88a8a1','#b7d6b9'],
};

// Draw the principal groups at surveyed V40 deck levels. Each room has a separate
// arrangement of support structures, furniture and working equipment.
const plans = {
 'rebuild-1':['mint','interior',[
  ['operator',-3.1,0,2.1,1.4,.3],['racks',8.9,0,-3,1.3,-.7],['harness',-3.5,0,-5,1.2],['landing',.6,0,-7.4,1.3,-.3]]],
 corridor:['mint','interior',[
  ['racks',-5.6,0,-7,1,.5],['harness',5.4,0,-13,1.18],['operator',-5,0,-20,1.14,.36],['racks',5.5,0,-28,.95,-.7],['landing',-5.6,0,-39,1.12,.1]]],
 'relay-gallery':['mint','interior',[
  ['patch',-6.2,0,-10,1.22,.42],['harness',4.4,0,-9,1.2,.19],['operator',7.6,0,-3,1.05,-.47],['landing',-10,0,-3.7,1.1,.33]]],
 'rebuild-3':['rust','plant',[
  ['pump',-4.6,0,-5,1.16,.3],['pump',4.4,0,-8,1.32,-.61],['harness',-6,0,-12,1.45,.15],['catwalk',-8.6,1.2,-15,1.1,Math.PI/2],['racks',7.8,0,-16,1.3,-.41]]],
 'rebuild-4':['rust','plant',[
  ['operator',-5.7,0,-8,1.43,.47],['patch',4.8,0,-9,1.2,-.51],['harness',4.2,0,-13,1.34],['landing',-5.2,0,-15,1.07],['pump',-5.6,0,-19,1.15,.16]]],
 'rebuild-5':['salt','interior',[
  ['seating',-3.7,0,-5.5,1.29,.31],['seating',4.1,0,-11,1.14,-.56],['acoustic',-5.7,0,-13,1.32,.63],['acoustic',5.65,0,-17,1.33,-.5],['operator',-3.7,0,-18,1.1]]],
 'rebuild-6':['rose','ruin',[
  ['salvage',-1.16,-.077,-6,1.15,.3],['truss',0,-.077,-12,1.14],['truss',0,-.077,-27,1.27],['derelict',6.1,-4,-12,1.53,-.24],['derelict',-7,-4.4,-24,1.65,.51]]],
 'rebuild-7':['rust','facade',[
  ['freight',-4.3,0,-5,1.4,.31],['freight',4.6,0,-11,1.58,-.21],['landing',-6,0,-14,1.22,Math.PI/2],['truss',-.1,0,-23,1.9],['salvage',-2.4,0,-2.3,1.61,-.57]]],
 'rebuild-8':['mint','plant',[
  ['patch',-4.7,-.041,-8,1.57,.33],['operator',3.9,-.041,-12,1.34,-.28],['acoustic',-7.4,-.041,-15.2,1.4,.61],['harness',5.3,-.041,-14,1.34,-.23],['landing',-4.9,-.041,-18.5,1.13]]],
 'rebuild-9':['coast','facade',[
  ['mooring',-3.4,.33,-6,1.21],['workfloat',3.4,-1.14,-9,1.59,-.13],['workfloat',-6.4,-1.14,-15,1.54,.38],['derrick',-5.6,-1.13,-20,1.37,.31],['freight',-3.7,.33,-17,1.08,.03]]],
 star:['rose','ruin',[
  ['derelict',-6,-3.21,-11,1.82,.23],['salvage',5,-3.21,-4,1.97,-.14],['truss',1,-3.21,-22,1.9,-.17],['derelict',6,-3.21,-30,2.1,-.42],['landing',-7,-3.21,-32,1.26]]],
 'rebuild-11':['salt','ruin',[
  ['salvage',-3.7,-.042,-4,1.62,.24],['acoustic',4.8,-.043,-8,1.33,-.49],['truss',0,-.043,-16,1.48,.02],['salvage',4.8,-.043,-20,1.63,-.4],['landing',-5,-.043,-23,1.33,.36]]],
 'rebuild-12':['sand','ruin',[
  ['survey',-4.8,.15,-5.2,1.45,.27],['archive',5,.07,-10,1.21,-.48],['derelict',-6.9,.03,-15,1.68,.22],['survey',5.8,.11,-19,1.32,-.45],['salvage',-3,.05,-2,1.25,.31]]],
 'rebuild-13':['mint','interior',[
  ['racks',5.7,-.065,-9,1.34,-.65],['catwalk',-5,2.035,-13,1.58,Math.PI/2],['patch',-4.5,4.06,-8.4,1.22,.22],['landing',4.6,6.14,-17,1.5,Math.PI/2],['harness',-3.6,-.065,-8,1.25]]],
 'rebuild-14':['navy','plant',[
  ['survey',-3.1,.016,-6.1,1.06,.28],['harness',-1,.016,-11,1.1,.16],['truss',.62,.016,-17,1.28],['optics',4.5,1.6,-22,1.68,-.26],['survey',-1,.016,-23,1.03,-.2]]],
 'rebuild-15':['sand','interior',[
  ['archive',-6.1,-.018,-3.6,1.4,.33],['archive',7.25,-.018,-8,1.54,-.57],['seating',-4,-.018,-8.35,1.27,.4],['operator',5.75,-.018,-16,1.28,-.45],['archive',-4.75,-.018,-18,1.48,.37]]],
 'rebuild-16':['salt','ruin',[
  ['crystal',5.1,-.38,-6,1.78,.44],['crystal',-5.3,-.38,-3,1.36,.3],['crystal',8.6,-.38,-18,2.67],['crystal',-13,-.38,-13,2.74,.27],['survey',2.8,-.003,-6,1.23,-.39],['survey',-3.3,-.003,-12,1.2,.41]]],
 'rebuild-17':['sand','interior',[
  ['scale',-2.7,-.005,-3.2,1.05,.28],['scale',2.7,-.005,-8,1.24,-.35],['archive',-3,-.005,-13,1.10],['seating',3,-.005,-18,1.21,-.49]]],
 'rebuild-18':['rose','plant',[
  ['acoustic',-4.3,-.009,-2,1.55,.37],['harness',3.2,-.009,-4.7,1.26,.17],['patch',4.4,-.009,-8,1.31,-.5],['acoustic',-4.3,-.009,-12,1.41,.45],['pump',4,-.009,-17,1.2,-.51]]],
 'rebuild-19':['coast','facade',[
  ['mooring',-9.8,.025,4.7,1.33],['pump',-9.7,.025,-5,1.44,.46],['workfloat',-3.8,-1.73,-4.5,1.36,.43],['derrick',-9.6,.022,-13,1.43,.32],['workfloat',2.6,-1.73,-14,1.67,-.22]]],
 'rebuild-20':['salt','ruin',[
  ['workfloat',-5,-.63,-3.5,1.52,.22],['workfloat',2.9,-.63,-12,1.67,-.35],['pump',-7,-.61,-13,1.44,.48],['catwalk',-6,.4,-19,1.27,.01],['derrick',7.6,-.61,-23,1.32,-.45]]],
 'rebuild-21':['navy','interior',[
  ['operator',-3.5,-.01,3.1,1.19,.28],['racks',4.9,-.01,-6.4,1.46,-.41],['patch',-4.7,-.01,-12.6,1.3,.39],['harness',2.25,-.01,-19,1.65],['racks',-7.9,-3.48,-27,1.48,.42],['catwalk',6,-3.48,-33,1.35,Math.PI/2],['harness',-1.8,-.009,-38,1.36],['operator',-1.9,-1.87,-51,1.2,.47],['patch',2.14,5.8,-55,1.24,-.44]]],
 'rebuild-22':['rust','plant',[
  ['patch',-5.4,-.01,-2.1,1.53,.44],['harness',4.1,-.01,-2.9,1.42,.07],['operator',4.9,-.01,-9.4,1.37,-.44],['freight',-5.6,-.01,-11.3,1.47,.22],['truss',0,-.01,-17.8,1.81]]],
 'rebuild-23':['coast','facade',[
  ['workfloat',10,-1.18,.1,2.08,.28],['workfloat',-1,-1.18,-5,1.79,-.29],['mooring',4,-.18,-3.3,1.08,.22],['derrick',-5,-.2,-4.7,1.12,-.47],['salvage',6.7,-.22,-4.4,1.34,.14]]],
 'rebuild-24':['rose','facade',[
  ['truss',5.7,5.05,2,1.83],['freight',3.25,5.05,-4,1.31,.17],['patch',8.2,5.05,-10,1.34,-.24],['truss',5.7,5.05,-18,1.85],['catwalk',9,.024,-16,1.41,Math.PI/2]]],
 'rebuild-25':['rust','facade',[
  ['archive',-4.8,.009,-5,1.47,.41],['seating',5.6,.01,-7,1.49,-.55],['scale',-3.7,.01,-10,1.45,.34],['operator',4.7,.01,-14,1.28,-.48],['salvage',-5.6,.02,-19,1.53,-.18]]],
 'rebuild-26':['navy','facade',[
  ['optics',-4.1,0,-6,1.4,.54],['operator',4.8,0,-8,1.37,-.52],['survey',-5.2,0,-12,1.5,.17],['racks',4.9,0,-15,1.38,-.7],['truss',.35,0,-18,1.69]]],
 'rebuild-27':['rose','facade',[
  ['workfloat',0,-18.98,-11,2.3,.38],['workfloat',14,-18.98,-20,2.33,-.41],['derrick',-20,-18.98,-19,2.13,.32]]],
 'rebuild-28':['rose','plant',[
  ['pump',-8.9,-.085,2.8,1.67,.35],['harness',-8.5,-.084,-1,1.75],['operator',-8.7,-.085,-4.9,1.42,.51],['catwalk',-1,-9.09,-17,2.26,.31],['pump',5.7,-9.09,-8,2.04,-.24],['patch',-4.9,-9.09,-12,2.15,.31]]],
 'rebuild-29':['rose','ruin',[
  ['derelict',-6,-.008,-7,1.63,.37],['derelict',6.2,-.008,-10.3,1.51,-.37],['salvage',-2,-.008,-4,1.43,.4],['truss',1.4,-.008,-17,1.83,-.22],['salvage',4.4,-.008,-19,1.58,-.25]]],
 'rebuild-30':['salt','ruin',[
  ['seating',-4.1,.004,-6.25,1.61,.42],['acoustic',4.5,.009,-8.23,1.63,-.35],['derelict',-5.5,.009,-14,1.42,.25],['survey',3.7,.009,-15,1.52,-.42],['salvage',-3.3,.009,-12,1.39,.43]]],
 'rebuild-31':['rose','facade',[
  ['mooring',4.04,.009,2.1,1.43],['pump',-4.4,.009,-4.1,1.3,.51],['truss',0,.009,-10,1.73],['patch',4.1,.009,-13,1.43,-.43],['workfloat',9.1,-3.39,-7.1,2.3,-.35]]],
 impact:['rose','ruin',[
  ['salvage',-7.7,.02,-21,2.2,.29],['derelict',8.1,.02,-27,2.29,-.4],['derelict',-10.5,.02,-30,2.5,.31],['truss',2.4,.016,-32,2.9],['salvage',12,.02,-43,2.4,-.48]]],
 'rebuild-33':['coast','facade',[
  ['mooring',-2.94,.282,3,1.08],['mooring',2.94,.282,-4.5,1.08],['workfloat',-6,-1.37,-7.1,1.74,.37],['derrick',-8,.42,-28,1.58,.1],['freight',-6,.42,-34,1.64,.3],['patch',2.8,.282,-17.2,1.2,-.52]]],
 'rebuild-34':['mint','interior',[
  ['racks',-5.45,.006,-5.6,1.22,.31],['operator',4.8,.006,-6.35,1.33,-.48],['catwalk',-8,.006,-12,1.3,Math.PI/2],['harness',4.8,.006,-15.6,1.23],['patch',-5.7,.006,-17,1.3,.44]]],
};

const box = new THREE.BoxGeometry(1,1,1);
const tube = new THREE.CylinderGeometry(.5,.5,1,12);
const capped = new THREE.SphereGeometry(.5,14,8);
const mineral = new THREE.CylinderGeometry(.05,.50,1,5,1);
const shadowPlane = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const range = value => value - Math.floor(value);
const noise = n => range(Math.sin(n * 432.15 + 12.71) * 3172.234);
const up = new THREE.Vector3(0,1,0);
const local = new THREE.Object3D();
const transform = new THREE.Object3D();
let shadows;

function makeKit() {
  const items=[];
  return {
    items,
    box:(shade,x,y,z,w,h,d,yaw=0,zRoll=0)=>items.push([shade,box,[x,y,z],[w,h,d],[0,yaw,zRoll]]),
    shape:(shape,shade,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>items.push([shade,shape,[x,y,z],[w,h,d],[rx,ry,rz]]),
    beam(shade,start,end,width,geometry=box) {
      const a=new THREE.Vector3(...start), b=new THREE.Vector3(...end);
      const delta=b.clone().sub(a), length=delta.length();
      const rotation=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()));
      items.push([shade,geometry,a.lerp(b,.5).toArray(),[width,length,width],rotation.toArray().slice(0,3)]);
    },
  };
}

function feet(k,w,d){
  for(const x of [-w,w]) for(const z of [-d,d]){
    k.box(0,x,.076,z,.20,.152,.20);
    k.box(2,x,.019,z,.255,.036,.255);
  }
}
function screws(k,x,y,z,w,h){
  for(const side of [-1,1])for(const level of [-1,1]){
    k.shape(tube,2,x+side*w,y+level*h,z,.068,.05,.068,Math.PI/2);
  }
}
function screen(k,x,y,z,w,h) {
  k.box(0,x,y,z,w,h,.085);
  k.box(2,x,y,z+.057,w*.8,h*.72,.022);
  for(let i=0;i<7;i++){
    const ww=w*(.06+noise(i+11)*.41);
    k.box(3,x-w*.31+ww*.5,y+h*(.21-i*.067),z+.074,ww,.018,.015);
  }
  screws(k,x,y,z+.061,w*.45,h*.42);
}
function shelf(k,x,z,w=2.4){
  for(const side of [-1,1])for(const front of [-1,1]) {
    k.box(1,x+side*w*.46,1.25,z+front*.46,.085,2.49,.085);
    k.box(2,x+side*w*.46,.05,z+front*.46,.26,.1,.26);
  }
  for(let i=0;i<5;i++)k.box(i%2?2:1,x,.25+i*.49,z,w,.092,1.02);
  k.beam(2,[x-w*.44,.29,z-.45],[x+w*.44,2.19,z-.45],.06);
  k.beam(2,[x+w*.44,.29,z-.45],[x-w*.44,2.19,z-.45],.06);
}
function load(k,x,y,z,w,h,d){
  k.box(1,x,y+h*.5,z,w,h,d);
  for(const side of [-1,1]){
    k.box(2,x+side*w*.31,y+h*.5,z,w*.065,h+.043,d+.048);
    k.box(0,x,y+h*.5,z+side*(d*.5+.029),w*.73,h*.45,.04);
    k.box(3,x+w*.22,y+h*.71,z+side*(d*.5+.053),w*.13,.029,.016);
  }
}
function piping(k,x,z,length){
  for(let j=0;j<5;j++){
    const sx=x+(j-2)*.19, y=.26+j*.04;
    const points=[[sx,y,z-length*.45],[sx,y,z+length*.43],[sx,y+.26,z+length*.56],[sx,y+1.33,z+length*.56]];
    for(let i=1;i<points.length;i++)k.beam(j%2?1:2,points[i-1],points[i],.091,tube);
    for(const p of points.slice(1))k.shape(capped,2,...p,.13,.13,.13);
    for(const offset of [-.22,0,.28])k.shape(tube,2,sx,y,z+offset*length,.14,.095,.14,Math.PI/2);
  }
}
function railing(k,cx,y,az,length,width){
  for(const side of [-1,1]){
    const x=cx+side*width*.5;
    for(let i=0;i<=6;i++){
      const z=az+(i/6-.5)*length;
      k.box(1,x,y+.43,z,.061,.86,.061);
      k.box(2,x,y+.019,z,.18,.038,.19);
    }
    k.box(2,x,y+.86,az,.061,.057,length);
    k.box(1,x,y+.43,az,.049,.039,length);
  }
}

const kits = {
 operator(k) {
  feet(k,1,.42);
  k.box(0,0,.72,0,2.23,1.45,1.1);
  k.box(2,0,1.48,0,2.5,.15,1.23);
  for(const side of [-1,1]){
    k.box(1,side*.83,.69,.565,.48,1.12,.055);
    for(let i=0;i<5;i++)k.box(0,side*.83,.31+i*.16,.606,.37,.045,.03);
  }
  for(let i=0;i<3;i++){
    const x=(i-1)*.72;
    k.box(1,x,1.68,-.26,.13,.38,.18);
    screen(k,x,1.98,-.25,.64,.46);
  }
  for(let i=0;i<12;i++)k.box(i%5?1:3,(i-5.5)*.146,1.575,.30,.068,.025,.13);
  k.box(1,0,.47,1.05,.65,.10,.62);
  for(const x of [-.24,.24])for(const z of [.8,1.30])k.box(0,x,.23,z,.071,.46,.071);
 },
 racks(k) {
  shelf(k,0,0,2.51);
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
    const x=(i-1)*.76,y=.30+j*.49;
    k.box(j%3?0:2,x,y+.177,0,.64,.354,.77);
    k.box(1,x,y+.22,.409,.52,.07,.028);
    k.box(j===1?3:2,x+.17,y+.122,.409,.16,.052,.027);
    for(let n=0;n<5;n++)k.box(2,x-.18+n*.05,y+.266,.419,.016,.055,.012);
  }
  piping(k,-1.4,-.12,2.1);
 },
 patch(k) {
  feet(k,1.15,.36);
  k.box(0,0,1.32,0,2.6,2.64,.84);
  for(let i=0;i<5;i++){
    const x=(i-2)*.47;
    k.box(2,x,1.43,.432,.40,1.65,.049);
    for(let j=0;j<7;j++){
      const y=.78+j*.23;
      k.shape(tube,1,x,y,.479,.151,.06,.151,Math.PI/2);
      if((i+j)%3)k.shape(tube,3,x,y,.520,.054,.026,.054,Math.PI/2);
    }
    const p=[[x,1.04+i*.16,.54],[x,1.04+i*.16,.74],[x+.16,.51,.92],[x-.37,.33,.72]];
    for(let j=1;j<p.length;j++)k.beam(i%2?1:3,p[j-1],p[j],.026,tube);
  }
  screen(k,0,2.39,.45,.98,.19);
 },
 harness(k) {
  piping(k,-.37,0,3.8);
  for(const z of [-1.27,-.3,.54,1.46]){
    k.box(2,-.37,.111,z,1.21,.22,.15);
    for(const x of [-.89,.13])k.box(1,x,.087,z,.19,.18,.24);
  }
  k.box(0,-.37,1.19,2.12,1.4,1.06,.45);
  screen(k,-.37,1.41,2.36,.95,.48);
 },
 pump(k) {
  feet(k,.82,.61);
  k.box(0,0,.22,0,2.4,.24,1.7);
  k.shape(tube,1,-.56,.86,0,.98,1.5,.98,0,0,Math.PI/2);
  for(let i=0;i<9;i++)k.shape(tube,i%3?2:1,-1.24+i*.16,.86,0,1.062,.042,1.062,0,0,Math.PI/2);
  k.shape(capped,0,.47,.86,0,1.02,1.28,1.28);
  const points=[[.57,.94,0],[1.18,.94,0],[1.18,1.98,0],[1.18,1.98,-.9]];
  for(let i=1;i<points.length;i++)k.beam(1,points[i-1],points[i],.29,tube);
  for(const p of points.slice(1,-1))k.shape(capped,1,...p,.30,.30,.30);
  k.shape(tube,3,1.18,1.41,0,.45,.12,.45);
  screen(k,-.55,1.45,.34,.53,.34);
 },
 catwalk(k){
  const z=-.1;
  k.box(0,0,1.0,z,2.04,.24,4.1);
  railing(k,0,1.12,z,4.1,1.94);
  for(let i=0;i<16;i++)k.box(2,0,1.127,z+(i-7.5)*.25,1.83,.026,.048);
  for(const x of [-.86,.86])for(const zz of [-1.8,1.7]){
    k.box(1,x,.43,zz,.15,.86,.17);
    k.beam(2,[x,.20,zz],[x,1.01,zz*.52],.08);
  }
  for(let i=0;i<5;i++)k.box(i%2?1:2,0,.15+i*.205,3.09-i*.22,1.65,.12,.28);
 },
 landing(k){
  k.box(0,0,.19,0,2.33,.38,2.37);
  k.box(2,0,.374,0,2.19,.07,2.30);
  for(let i=0;i<9;i++)k.box(1,0,.42,(i-4)*.243,2.04,.033,.09);
  railing(k,0,.44,0,2.36,2.21);
  screen(k,-.86,1.05,.88,.40,.24);
 },
 archive(k){
  shelf(k,-1.25,0,2.35);
  shelf(k,1.25,0,2.35);
  for(let j=0;j<4;j++)for(let i=0;i<10;i++){
    const x=(i-4.5)*.45,y=.34+j*.49;
    if(noise(j*14+i)<.23)continue;
    load(k,x,y,0,.35,.118+noise(i+j*20)*.17,.65);
    k.box(2,x,y+.27,.355,.28,.025,.026);
  }
 },
 seating(k){
  for(let i=0;i<3;i++){
    const x=(i-1)*1.03;
    k.box(1,x,.52,0,.82,.095,.80);
    k.box(2,x,.61,0,.75,.13,.72);
    k.box(1,x,.98,-.355,.80,.58,.105);
    k.box(0,x,.99,-.30,.73,.49,.078);
    for(const s of [-1,1])for(const z of [-.28,.29]){
      k.box(0,x+s*.33,.25,z,.085,.50,.086);
    }
    for(const s of [-1,1])k.box(2,x+s*.43,.78,.03,.073,.069,.73);
  }
  k.box(0,2,.30,.18,.63,.59,.59);
  k.box(1,2,.61,.18,.75,.092,.73);
 },
 acoustic(k){
  k.box(0,0,.49,0,2.47,.98,.83);
  for(const x of [-.78,0,.78]){
    k.box(1,x,1.16,0,.26,.51,.25);
    k.shape(tube,2,x,1.62,.1,.64,.78,.64,Math.PI*.32);
    k.shape(tube,1,x,1.77,.36,.73,.14,.73,Math.PI*.32);
    k.shape(tube,0,x,1.84,.43,.51,.05,.51,Math.PI*.32);
    for(let j=0;j<5;j++)k.box(2,x,1.57+j*.053,.49+j*.027,.42,.022,.029);
  }
  for(let i=0;i<9;i++)k.box(i%4?2:3,(i-4)*.156,.78,.445,.095,.054,.03);
 },
 truss(k){
  const width=3.4;
  for(const x of [-width*.5,width*.5]){
    k.box(0,x,1.56,0,.31,3.15,.41);
    k.box(1,x,.15,0,.82,.30,.77);
    k.box(2,x,2.64,.228,.24,.45,.067);
    k.box(3,x,2.73,.272,.144,.12,.024);
    for(const d of [-1,1])k.beam(2,[x,.33,d*.72],[x,1.5,0],.12);
  }
  k.box(1,0,3.05,0,width+.36,.24,.62);
  for(let i=0;i<7;i++){
    const x=(i-3)*.46;
    k.beam(0,[x-.2,3.05,.29],[x+.22,3.5,.29],.10);
  }
  screen(k,0,3.03,.34,1.63,.23);
 },
 salvage(k){
  for(let i=0;i<15;i++){
    const x=(noise(i)-.5)*3.4,z=(noise(i+33)-.45)*2.7;
    const size=.09+noise(i+76)*.49;
    k.shape(mineral,i%3,x,size*.23,z,size,size*.55,size*1.4,1.10,noise(i+19)*6,.21);
  }
  for(const i of [0,1,2,3])k.box(i%2?2:0,i*.39-.81,.17+noise(i+3)*.16,i*.18-.36,.51,.13,1.91,i*.59,.20+i*.045);
  load(k,-.37,.05,-.1,.79,.51,.58);
 },
 derelict(k){
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.48,h=.82+noise(i+18)*2.15;
    const yaw=.11*noise(i), z=-.07+noise(i+4)*.24;
    k.box(i%2?0:1,x,h*.5,z,.42,h,.48,yaw,(noise(i+80)-.5)*.29);
    for(let j=0;j<2;j++)k.beam(2,[x+j*.10-.08,h-.26,z],[x+j*.15-.08,h+.42+j*.16,z+.03],.041,tube);
  }
  k.box(2,0,.06,0,3.05,.13,.98);
  kits.salvage(k);
 },
 freight(k){
  k.box(0,0,.14,0,2.98,.28,1.7);
  for(const x of [-1.24,0,1.24])k.box(2,x,.065,0,.15,.13,1.84);
  for(let n=0;n<4;n++){
    const x=n%2 ? .62 : -.62,z=n<2?-.41:.41;
    load(k,x,.275,z,1.13,.58,.74);
    if(n!==2)load(k,x,.855,z,1.05,.52,.72);
  }
  k.box(1,0,1.45,0,.09,.08,1.56);
  k.box(3,0,.31,.876,.43,.049,.02);
 },
 survey(k){
  k.box(0,0,.14,0,1.02,.28,.82);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    k.beam(1,[Math.cos(a)*.64,.03,Math.sin(a)*.64],[0,1.51,0],.09,tube);
  }
  k.shape(tube,2,0,1.49,0,.39,.12,.39);
  k.box(1,0,1.68,0,.57,.33,.38);
  k.shape(tube,2,0,1.7,.283,.24,.29,.24,Math.PI/2);
  k.shape(tube,3,0,1.7,.447,.166,.037,.166,Math.PI/2);
  screen(k,-.41,.45,.52,.42,.30);
  piping(k,.56,-.18,1.3);
 },
 optics(k){
  kits.survey(k);
  for(const x of [-.67,.67]){
    k.box(0,x,1.72,0,.17,.56,.24);
    k.shape(tube,1,x,2.05,.05,.47,.56,.47,Math.PI/2);
    k.shape(tube,3,x,2.05,.341,.31,.04,.31,Math.PI/2);
    screws(k,x,2.02,.327,.18,.17);
  }
  k.box(2,0,1.92,-.14,1.61,.14,.17);
 },
 scale(k){
  k.box(2,0,.11,0,2.01,.22,.90);
  k.box(1,0,.89,0,.21,1.43,.22);
  k.box(1,0,1.62,0,2.02,.095,.13);
  for(const s of [-1,1]){
    const x=s*.81;
    for(const dx of [-.23,.23])k.beam(2,[x,1.6,0],[x+dx,.96,.08],.028,tube);
    k.shape(tube,1,x,.93,.06,.57,.065,.57);
    for(let n=0;n<3;n++)k.shape(tube,0,x+n*.12-.12,.99+n*.03,.09,.133,.18+n*.07,.133);
  }
  screen(k,0,.34,.479,.59,.21);
 },
 crystal(k){
  for(let i=0;i<21;i++){
    const x=(noise(i+64)-.5)*3.2,z=(noise(i+26)-.5)*3.0;
    const h=.2+noise(i+20)**2*1.85;
    k.shape(mineral,i%4<2?2:1,x,h*.34,z,.17+h*.18,h,.20+h*.2,.20+noise(i+2)*.84,noise(i)*6.1,-.27+noise(i+7)*.57);
    if(i%4===0)k.shape(mineral,3,x+.054,h*.60,z+.064,.034,h*.23,.037,.19,1.7,-.3);
  }
 },
 mooring(k){
  k.box(1,0,.073,0,1.83,.14,.57);
  for(const x of [-.65,.65]){
    k.shape(tube,2,x,.34,0,.27,.55,.27);
    k.shape(tube,1,x,.63,0,.40,.11,.37);
    k.shape(tube,0,x,.49,0,.30,.085,.30);
  }
  k.beam(2,[-.6,.42,.14],[.58,.47,-.18],.045,tube);
  k.beam(1,[.58,.47,-.18],[1.51,.10,-.71],.045,tube);
  for(const x of [-.86,.86])k.box(3,x,.179,.05,.13,.052,.17);
 },
 workfloat(k){
  k.box(0,0,.07,0,3.9,.30,1.9);
  k.box(1,0,.238,0,3.78,.15,1.8);
  for(let i=0;i<9;i++)k.box(2,0,.318,(i-4)*.194,3.58,.019,.026);
  for(const x of [-1.4,0,1.4])for(const z of [-.99,.99]){
    k.shape(tube,2,x,.08,z,.52,.225,.52,Math.PI/2);
    k.shape(tube,1,x,.12,z,.22,.247,.22,Math.PI/2);
    k.box(3,x,.35,z*.87,.12,.057,.11);
  }
  for(const x of [-1.14,.84])load(k,x,.31,-.37,.94,.53,.83);
  k.box(2,1.3,.78,.59,.20,.93,.20);
  k.box(3,1.3,1.24,.59,.25,.18,.24);
 },
 derrick(k){
  const pivot=[.05,2.92,0];
  k.box(2,0,.22,0,1.78,.44,1.58);
  for(const z of [-.39,.39]){
    k.beam(1,[-.47,.42,z],pivot,.15);
    k.beam(1,[.55,.42,z],pivot,.16);
  }
  k.beam(2,pivot,[2.75,2.27,0],.17);
  k.beam(1,[0,1.96,0],[2.75,2.27,0],.092);
  for(let n=0;n<6;n++){
    const x=n*.44;
    k.beam(1,[x,2.92-x*.24,0],[x+.35,1.96+(x+.35)*.12,0],.04);
  }
  k.beam(2,[2.75,2.27,0],[2.75,.78,0],.029,tube);
  k.shape(tube,3,2.75,.81,0,.27,.23,.27);
  screen(k,.24,.78,.81,.59,.29);
 },
};

// The structure already has a stable world-space transform. Augment selected blank
// faces with fitted inset panels, lintels, conduits and roof service access.
function facadeKit(scene,kind) {
  const kit=makeKit();
  const matrix=new THREE.Matrix4(), instance=new THREE.Matrix4();
  const center=new THREE.Vector3(), scale=new THREE.Vector3(), q=new THREE.Quaternion();
  const candidates=[];
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    const g=mesh.geometry;
    if(!mesh.isMesh||g?.type!=='BoxGeometry'||mesh.material.transparent||
        !(mesh.material.isMeshStandardMaterial||mesh.material.isMeshLambertMaterial))return;
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(i,instance);
        matrix.multiplyMatrices(mesh.matrixWorld,instance);
      } else matrix.copy(mesh.matrixWorld);
      matrix.decompose(center,q,scale);
      const w=scale.x*g.parameters.width, h=scale.y*g.parameters.height, d=scale.z*g.parameters.depth;
      if(w<2.05||h<3.3||d<1.12||w>41||h>60||center.z<-88||center.z>9||Math.abs(center.x)>40||center.y<-.95)continue;
      if(Math.abs(q.x)>.06||Math.abs(q.z)>.06||Math.abs(q.y)>.17)continue;
      const rank=w*h/(1+Math.abs(center.z+6)*.026+Math.abs(center.x)*.041);
      candidates.push({x:center.x,y:center.y,z:center.z,w,h,d,rank});
    }
  });
  // Sparse wall faces have no box mass, so keep the local architectural dressing
  // authored in the plan rather than attaching elements to a distant invisible shell.
  for(const [i,{x,y,z,w,h,d}] of candidates.sort((a,b)=>b.rank-a.rank).slice(0,kind==='facade'?26:16).entries()){
    if(kind==='interior' && w>11) continue;
    const front=z+d/2+.026, base=y-h/2;
    const stories=Math.min(kind==='facade'?10:6,Math.max(2,Math.floor(h/(kind==='facade'?1.27:1.14))));
    const bays=Math.min(8,Math.max(2,Math.floor(w/.90)));
    const pitch=w/bays, rise=h/stories;
    for(let j=0;j<stories;j++){
      const yy=base+(j+.49)*rise;
      const accent=kind==='facade'&&j%4===0;
      kit.box(j%3?1:2,x,yy-rise*.36,front,w*.965,.062,.091);
      for(let b=0;b<bays;b++){
        if(kind==='ruin'&&noise(i*59+b*17+j*79)<.33)continue;
        const xx=x+(b-(bays-1)*.5)*pitch;
        const panelW=pitch*(kind==='plant'?.65:.67), panelH=rise*.53;
        kit.box(1,xx,yy,front,panelW+.09,panelH+.07,.076);
        kit.box(0,xx,yy,front+.046,panelW,panelH,.029);
        if(kind==='plant'){
          for(let v=0;v<4;v++)kit.box(2,xx,yy+(.18-v*.12)*panelH,front+.069,panelW*.82,.032,.049);
        } else {
          kit.box(2,xx,yy+panelH*.365,front+.067,panelW*.92,.04,.041);
          kit.box(1,xx,yy,front+.068,.038,panelH,.043);
          if(accent&&noise(i*35+b*9+j*117)>.64)kit.box(3,xx,yy+.038,front+.073,panelW*.79,.061,.018);
        }
      }
    }
    if(kind==='facade'||kind==='ruin'){
      const top=y+h*.5;
      kit.box(1,x,top+.112,z,w*.96,.22,d*.94);
      const pos=x+(noise(i+3)-.5)*w*.47;
      kit.box(0,pos,top+.41,z,w*.29,.57,d*.37);
      kit.box(2,pos,top+.74,z,w*.33,.13,d*.40);
      for(const dx of [-.26,.26])kit.shape(tube,1,pos+dx,top+1.02,z,.13,.50,.13);
      if(i%4===0)kit.beam(2,[pos,top+.75,z],[pos+.04,top+2.68,z],.064,tube);
    }
  }
  return kit.items;
}

function landmarkDetails(room) {
  const k=makeKit();
  if(room==='corridor'){
    for(let i=0;i<12;i++){
      const z=2.5-i*4.55;
      for(const side of [-1,1]){
        for(let n=0;n<4;n++){
          const x=side*(3.91+n*.17);
          k.beam(n%2?1:2,[x,5.05,z+2.27],[x,5.05,z-2.28],.065,tube);
        }
        k.box(2,side*4.19,5.08,z,.90,.14,.19);
        k.box(1,side*4.18,5.36,z,.112,.56,.14);
        k.box(0,side*5.9,2.26,z,.46,.96,.59);
        k.box(3,side*5.65,2.53,z-.04,.04,.05,.22);
      }
    }
  } else if(room==='rebuild-17'){
    for(let i=0;i<7;i++){
      const z=-2.4-i*4.4;
      for(const x of [-3.75,3.75]){
        k.box(1,x,.42,z,.88,.83,1.29);
        k.box(2,x,.86,z,1.01,.10,1.41);
        for(let j=0;j<5;j++)k.box(2,x,.25+j*.10,z+.66,.60,.027,.08);
        k.beam(2,[x,.91,z+.11],[x,4.12,z-.41],.052,tube);
        k.shape(tube,1,x,3.24,z-.24,.46,1.29,.46);
        k.shape(tube,2,x,3.92,z-.33,.53,.17,.53);
        k.shape(tube,1,x,2.52,z-.13,.65,.22,.65);
        k.box(3,x,.69,z+.67,.29,.041,.035);
      }
    }
  } else if(room==='rebuild-19'){
    for(let i=0;i<8;i+=2){
      const z=11-i*5.3;
      for(const side of [-1,1]){
        const x=side*6.40;
        k.beam(2,[x,-.96,z-.57],[x+side*2.76,2.48,z-.57],.21);
        k.beam(1,[x,-.96,z+.57],[x+side*2.76,2.48,z+.57],.21);
        for(const yy of [-.53,.55,1.63]){
          k.box(2,x,yy,z,1.02,.147,1.47);
          k.box(1,x,yy+.088,z+.63,.61,.08,.20);
        }
      }
      for(let j=0;j<=18;j++){
        const x=-11+j*1.12;
        k.box(2,x,3.39,z-.57,.074,.49,.068);
        k.box(1,x,3.63,z-.57,1.16,.064,.072);
      }
    }
  } else if(room==='rebuild-29'){
    for(let i=0;i<12;i++){
      const x=(i%2?1:-1)*(1.85+noise(i+90)*4),z=-3-i*2.18;
      const az=.12+(noise(i+5)-.5)*.57;
      k.box(2,x,.09,z,2.87,.15,1.87,az,(noise(i+7)-.5)*.26);
      for(let j=0;j<5;j++){
        const dx=(j-2)*.22;
        k.beam(1,[x+dx,.11,z+.20],[x+dx+.30,.76+noise(j+i*5)*.77,z+.64],.037,tube);
      }
    }
  }
  return k.items;
}

function makeRoundedBox() {
  const shape=new THREE.Shape()
    .moveTo(-.48,-.48).lineTo(.48,-.48).lineTo(.48,.48).lineTo(-.48,.48).closePath();
  return new THREE.ExtrudeGeometry(shape,{depth:.96,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:1})
    .translate(0,0,-.48);
}
const roundedBox=makeRoundedBox();
const kitsPrepared=new Map();
function component(name) {
  if(!kitsPrepared.has(name)){
    const k=makeKit();
    kits[name](k);
    kitsPrepared.set(name,k.items);
  }
  return kitsPrepared.get(name);
}

function insert(batches, rows, from, soften=false) {
  for(const [shade,geometry,position,dim,rot] of rows){
    local.position.set(...position);
    local.scale.set(...dim);
    local.rotation.set(...rot);
    local.updateMatrix();
    const primitive=soften&&geometry===box&&Math.min(...dim)>.15?roundedBox:geometry;
    const byShade=batches.get(primitive)??new Map();
    if(!batches.has(primitive))batches.set(primitive,byShade);
    const matrices=byShade.get(shade)??[];
    if(!byShade.has(shade))byShade.set(shade,matrices);
    matrices.push(new THREE.Matrix4().multiplyMatrices(from,local.matrix));
  }
}

function makeShadowMaterial() {
  return shadows ??= new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:'varying vec2 coords; void main(){coords=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 coords;void main(){gl_FragColor=vec4(.025,.016,.031,.53*(1.-smoothstep(.18,.50,length(coords))));}',
  });
}

function populate(receiver, placements, materials, extra=[]) {
  const batches=new Map();
  insert(batches,extra,new THREE.Matrix4());
  for(const [type,x,y,z,size,yaw=0] of placements){
    transform.position.set(x,y,z);
    transform.scale.setScalar(size);
    transform.rotation.set(0,yaw,0);
    transform.updateMatrix();
    insert(batches,component(type),transform.matrix,true);
    if(type!=='workfloat'&&type!=='crystal') {
      insert(batches,[[4,shadowPlane,[0,.018,0],[type==='archive'?5.9:3.7,1,3.62],[0,0,0]]],transform.matrix);
    }
  }
  let count=0;
  const set=new THREE.Group();
  set.name='V42 physical set dressing';
  for(const [geometry,byShade] of batches)for(const [shade,rows] of byShade) {
    const mesh=new THREE.InstancedMesh(geometry,materials[shade],rows.length);
    rows.forEach((m,i)=>mesh.setMatrixAt(i,m));
    set.add(mesh);
    count+=rows.length;
  }
  set.userData.parts=count;
  receiver.add(set);
  return count;
}

const bridgeSpan = [
  ['harness',-2.8,.417,.2,1.0,Math.PI/2],
  ['operator',3.5,.417,-1.8,.92,-.28],
  ['landing',6.5,.417,1.6,1.1,.16],
  ['truss',10,.417,0,1.44,Math.PI/2],
];
const completed=new WeakMap();
export function dressV42Scene(scene, context) {
  dressV41Scene(scene,context);
  let room = completed.get(scene);
  if(!room){
    const plan=plans[context.which];
    if(!plan)throw Error(`V42 三维场地缺少布景计划 ${context.which}`);
    const [palette,kind,placements]=plan;
    const materials=palettes[palette].map((color,i)=>new THREE.MeshStandardMaterial({
      color, roughness:[.74,.63,.55,.68][i], metalness:i===2?.46:.19,
      ...(i===3?{emissive:color,emissiveIntensity:.48}:{}),
    }));
    materials.push(makeShadowMaterial());
    const details=[...facadeKit(scene,kind),...landmarkDetails(context.which)];
    const parts=populate(scene,placements,materials,details);
    const bridgeParts=(scene.userData.bridgeWings??[]).reduce((sum,wing,i)=>{
      const sign=i===0?1:-1;
      const localPlacements=bridgeSpan.map(([name,x,y,z,size,yaw])=>[name,sign*x,y,sign*z,size,yaw+(i===0?0:Math.PI)]);
      return sum+populate(wing,localPlacements,materials);
    },0);
    scene.userData.v42Parts=parts+bridgeParts;
    room={lights:materials[3]};
    completed.set(scene,room);
  }
  const fade=context.which==='rebuild-34'
    ? 1-THREE.MathUtils.smoothstep(context.t,context.sceneCue.start+1,context.sceneCue.end)*.93 : 1;
  room.lights.emissiveIntensity=fade*(.44+.27*(context.music.onset||0));
}
