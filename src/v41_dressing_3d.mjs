import * as THREE from '../node_modules/three/build/three.module.js';

// Surface detail is evaluated in world units so large instanced slabs and small parts
// retain the same scale of wear. Transparent surfaces and bespoke skies/water stay intact.
const preparedMaterials = new WeakSet();
function finishMaterial(material) {
  if (preparedMaterials.has(material) || material.transparent ||
      !(material.isMeshLambertMaterial || material.isMeshStandardMaterial || material.isMeshPhongMaterial)) return;
  preparedMaterials.add(material);
  const compile = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => cacheKey + '/v41-surface';
  material.onBeforeCompile = (shader,renderer) => {
    compile.call(material,shader,renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying vec3 vSetPosition;')
      .replace('#include <project_vertex>',`
        vec4 setPosition=vec4(transformed,1.0);
        #ifdef USE_INSTANCING
          setPosition=instanceMatrix*setPosition;
        #endif
        vSetPosition=(modelMatrix*setPosition).xyz;
        #include <project_vertex>`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',`
      #include <common>
      varying vec3 vSetPosition;
      float setHash(vec3 p) {
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float setNoise(vec3 p) {
        vec3 i=floor(p), u=fract(p);
        u=u*u*(3.0-2.0*u);
        return mix(mix(mix(setHash(i),setHash(i+vec3(1,0,0)),u.x),
                       mix(setHash(i+vec3(0,1,0)),setHash(i+vec3(1,1,0)),u.x),u.y),
                   mix(mix(setHash(i+vec3(0,0,1)),setHash(i+vec3(1,0,1)),u.x),
                       mix(setHash(i+vec3(0,1,1)),setHash(i+vec3(1,1,1)),u.x),u.y),u.z);
      }
    `).replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=vSetPosition;
      vec3 face=abs(normalize(cross(dFdx(p),dFdy(p))));
      float wear=setNoise(p*.46);
      float pits=setNoise(p*7.2);
      vec3 joints=abs(fract((p+vec3(.14,.02,.31))/vec3(2.8,1.35,3.7)-.5)-.5);
      vec3 seam=1.0-smoothstep(vec3(.002),vec3(.017)+fwidth(joints)*.65,joints);
      float joint=max(max(seam.x*(1.0-face.x),seam.y*(1.0-face.y)),seam.z*(1.0-face.z));
      float fine=setHash(floor(p*34.0))-.5;
      float resolved=1.0-smoothstep(.019,.065,length(fwidth(p)));
      float stains=smoothstep(.52,.86,setNoise(vec3(p.x*2.1,p.y*.36,p.z*2.1)+9.));
      float contrast=.85+.29*wear+.15*pits+fine*.12*resolved-.18*stains;
      diffuseColor.rgb*=max(.45,contrast-joint*.26*(.42+wear*.58));
    `);
  };
  material.needsUpdate = true;
}

const unitBox = new THREE.BoxGeometry(1,1,1);
const barrel = new THREE.CylinderGeometry(.5,.5,1,14);
const bolt = new THREE.CylinderGeometry(.5,.5,1,6);
const stone = new THREE.IcosahedronGeometry(.5,0);
const shadowDisk = new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const torus = new THREE.TorusGeometry(.42,.083,6,24);
const Z = new THREE.Vector3(0,1,0);
const fixture = new THREE.Object3D();
const angle = new THREE.Euler();
const profiles = {
 control:['#30525b','#668489','#16252d','#a0e6cb'],
 warm:['#554252','#9e7472','#302535','#f4aa66'],
 cold:['#3c536a','#7d9aaf','#213044','#9ad8ec'],
 copper:['#5b4148','#9d7162','#3b2a37','#ef934d'],
 mineral:['#5e6072','#a9aaba','#343c55','#c7b5eb'],
 daylight:['#72635b','#aa9984','#544744','#ffe1a0'],
 coast:['#445e68','#758b88','#29404b','#a9dbc7'],
 red:['#5b3a50','#946673','#372236','#ffad85'],
};

function draft() {
  return { shell:[], edge:[], dark:[], lamp:[], pipes:[], bolts:[], rock:[], loops:[], shadows:[], signs:[] };
}

function part(rows,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
  rows.push([x,y,z,w,h,d,rx,ry,rz]);
}

function boltPlate(d,x,y,z,w) {
  for(const dx of [-.42,.42]) for(const dy of [-.18,.18]) {
    part(d.bolts,x+dx*w,y+dy,z,w*.069,.045,w*.069,Math.PI/2);
  }
}

function pipe(d,a,b,r) {
  const delta=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  const length=delta.length();
  angle.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Z,delta.normalize()));
  part(d.pipes,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r*2,length,r*2,angle.x,angle.y,angle.z);
}

function cabinet(d,scale) {
  part(d.shell,0,.8,0,1.31,1.6,.83);
  part(d.dark,0,.86,.427,1.16,1.27,.062);
  part(d.edge,0,1.49,0,1.39,.13,.88);
  part(d.edge,0,.85,.48,.86,.64,.058);
  part(d.dark,0,.85,.514,.74,.53,.02);
  for(let i=0;i<6;i++)part(d.edge,0,.63+i*.085,.54,.68,.021,.052);
  boltPlate(d,0,1.36,.491,1.32);
  part(d.lamp,.37,1.29,.503,.062,.055,.026);
  d.signs.push([-.19,1.27,.505,.61,.185]);
  part(d.shadows,0,.008,0,2.34*scale,1,1.72*scale);
}

const kits = {
 console(d,s) {
  cabinet(d,s);
  part(d.shell,0,1.64,0,1.68,.14,1.15,-.16);
  part(d.dark,0,1.74,-.14,1.49,.068,.52,-.27);
  part(d.lamp,0,1.80,-.19,1.12,.016,.24,-.27);
  for(let i=0;i<9;i++)part(d.edge,(i-4)*.145,1.746,.19,.101,.032,.075);
 },
 cabinet,
 vent(d,s) {
  part(d.shell,0,.53,0,1.65,1.06,1.22);
  part(d.dark,0,.57,.624,1.44,.72,.036);
  part(d.loops,0,.57,.66,.81,.81,.81);
  for(let i=0;i<7;i++) {
    const a=i*Math.PI*2/7;
    part(d.edge,Math.sin(a)*.154,.57+Math.cos(a)*.154,.681,.11,.31,.031,0,0,-a+.31);
  }
  part(d.bolts,0,.57,.71,.13,.054,.13,Math.PI/2);
  part(d.shadows,0,.008,0,2.33*s,1,1.95*s);
 },
 crate(d,s) {
  part(d.shell,0,.35,0,1.42,.7,1.17);
  for(const x of [-.52,.52]) {
    part(d.edge,x,.35,.606,.081,.71,.055);
    part(d.edge,x,.718,0,.092,.044,1.18);
  }
  for(const y of [.105,.61])part(d.edge,0,y,.611,1.41,.057,.054);
  d.signs.push([0,.41,.59,.54,.18]);
  part(d.shadows,0,.008,0,2.28*s,1,1.94*s);
 },
 gate(d,s) {
  for(const x of [-.87,.87]) {
    part(d.shell,x,1.31,0,.24,2.62,.24);
    part(d.edge,x,.075,0,.49,.15,.49);
    part(d.lamp,x,1.86,.144,.055,.45,.034);
  }
  part(d.edge,0,2.54,0,1.84,.18,.34);
  d.signs.push([0,2.53,.179,1.03,.24]);
  part(d.shadows,0,.008,0,2.8*s,1,1.63*s);
 },
 junction(d,s) {
  part(d.edge,0,.055,0,1.85,.11,.72);
  part(d.dark,0,.119,0,1.65,.023,.60);
  for(let i=0;i<12;i++) part(d.edge,(i-5.5)*.13,.137,0,.043,.027,.59);
  for(const x of [-.91,.91])part(d.lamp,x,.13,0,.047,.025,.56);
 },
 duct(d,s) {
  for(let i=0;i<3;i++){
    const x=(i-1)*.31;
    pipe(d,[x,.31,1.1],[x,.31,-.68],.086);
    pipe(d,[x,.31,-.68],[x,.89,-1.04],.086);
    part(d.bolts,x,.31,.855,.245,.13,.245,Math.PI/2);
    part(d.bolts,x,.31,-.37,.245,.13,.245,Math.PI/2);
  }
  for(const z of [.55,-.4]){
    part(d.shell,0,.115,z,1.07,.23,.22);
    part(d.edge,0,.29,z,.94,.056,.113);
  }
 },
 bollard(d,s) {
  part(d.edge,0,.073,0,.62,.15,.62);
  part(d.pipes,0,.40,0,.30,.70,.3);
  part(d.bolts,0,.77,0,.43,.13,.43);
  part(d.lamp,0,.64,0,.31,.075,.31);
  part(d.shadows,0,.008,0,1.26*s,1,1.2*s);
 },
 rubble(d,s) {
  for(let i=0;i<10;i++){
    const a=i*2.39996, r=.15+i*.096;
    const size=.18+.38*Math.sin(i+1)**2;
    part(d.rock,Math.cos(a)*r,size*.22,Math.sin(a)*r,size,size*.71,size*1.46,a,a*.51,i*.37);
  }
  part(d.shadows,0,.008,0,2.07*s,1,2.07*s);
 },
 buoy(d,s) {
  part(d.pipes,0,.02,0,.77,.17,.77);
  part(d.pipes,0,.25,0,.115,.42,.115);
  part(d.rock,0,.49,0,.25,.29,.25);
  part(d.lamp,0,.64,0,.071,.115,.071);
 },
 beacon(d,s) {
  part(d.shell,0,.13,0,.49,.26,.51);
  part(d.pipes,0,.85,0,.078,1.42,.078);
  part(d.edge,0,1.59,0,.44,.25,.38);
  part(d.lamp,0,1.60,.198,.30,.115,.026);
  part(d.dark,0,1.74,0,.52,.061,.44);
  d.signs.push([0,1.29,.102,.38,.22]);
 },
 bench(d,s) {
  for(const x of [-.66,.66])part(d.shell,x,.29,0,.13,.57,.50);
  for(let i=0;i<5;i++){
    part(d.edge,0,.58,(i-2)*.128,1.73,.062,.102);
    part(d.edge,0,.78+i*.124,-.31,1.73,.091,.059);
  }
  for(const x of [-.66,.66])part(d.shell,x,.80,-.34,.10,.64,.078);
  part(d.shadows,0,.008,0,2.38*s,1,1.43*s);
 },
};

function place(rows,name,x,y,z,s,heading=0) {
  const prop=draft(), sine=Math.sin(heading), cosine=Math.cos(heading);
  kits[name](prop,1);
  for(const key of Object.keys(prop)){
    for(const [px,py,pz,w,h,l,rx=0,ry=0,rz=0] of prop[key]){
      const pos=[x+(px*cosine+pz*sine)*s,y+py*s,z+(pz*cosine-px*sine)*s];
      if(key==='signs')rows[key].push([...pos,w*s,h*s,heading]);
      else part(rows[key],...pos,w*s,h*s,l*s,rx,ry+heading,rz);
    }
  }
}

// Ground and deck heights are authored to the existing V40 paths. Each location has
// its own equipment placement, set function, and practical-light color.
const layout = {
 'rebuild-1':['control','OPTICS',[
  ['console',-2,0,2,.95,.37],['vent',7,0,1,.8,-.3],['cabinet',-3,0,-4,1.1,.25],['junction',2,0,1.7,1.1],['crate',7.7,0,-3,.66]]],
 corridor:['control','SERVICE',[
  ['junction',0,0,1,.9],['junction',0,0,-7,.9],['junction',0,0,-16,.9],['cabinet',-4.7,0,-3,.87,.55],['duct',4.8,0,-9,1.13],['vent',-5.3,0,-14,1,-.42]]],
 'relay-gallery':['control','PATCH BAY',[
  ['console',-4,0,-5,1.16,.34],['duct',-5,0,-1,1.15],['crate',3.3,0,-6,1.39,-.52],['cabinet',-6,0,-10,1.22,.42],['junction',1,0,-5,1.4,.4]]],
 'rebuild-3':['warm','EXCHANGER',[
  ['vent',-4,0,-2,1.15,.34],['duct',3.2,0,0,1.4,-.3],['cabinet',-6.3,0,-7,1.36,.57],['duct',-3.9,0,-9,1.3],['bollard',2.8,0,-4,1.04]]],
 'rebuild-4':['copper','RESET',[
  ['console',-3.5,0,-4,1.24,.30],['gate',-4.9,0,-11,1.28,.23],['junction',-.4,0,-7,1.5],['duct',4,0,-10,1.08],['crate',4.4,0,-6,.78,-.34]]],
 'rebuild-5':['mineral','RESONANCE',[
  ['bench',-4.7,0,-4,1.22,.6],['vent',4.3,0,-4.7,1.26,-.3],['console',-3.5,0,-9.6,1.05,.6],['junction',2.4,0,-11,1.14],['bollard',4.6,0,-15,1.02]]],
 'rebuild-6':['red','SPAN',[
  ['bollard',-2.1,0,-2.1,.85],['beacon',2.12,0,-5,1.13],['rubble',-1.44,.035,-8.1,1.24],['rubble',1.69,.035,-14,1.09],['junction',-.1,0,-13,1.25],['gate',.3,0,-24,1.42]]],
 'rebuild-7':['copper','FREIGHT',[
  ['crate',-4,0,-3,1.45,.23],['crate',-4,1.015,-3,1.45,-.09],['rubble',4.7,.014,-2,1.53],['duct',4.5,0,-7.2,1.48],['cabinet',-5.4,0,-9,1.38,.51],['beacon',2.9,0,-13,1.18]]],
 'rebuild-8':['control','ARRAY',[
  ['duct',3,-.036,-5,1.18,.32],['console',-3.8,-.037,-5.5,1.15,.46],['vent',2.3,-.044,-10,1.11,-.51],['cabinet',-4.5,-.04,-14,1,.58],['junction',.2,-.042,-6,1.2]]],
 'rebuild-9':['coast','DRY DOCK',[
  ['buoy',3.8,-1.15,-3,1.42],['buoy',9,-1.15,-8.6,2],['buoy',-5,-1.15,-13,1.30],['bollard',-3.25,.34,-4.5,.91],['crate',-2.9,.34,-8.7,.97,.1],['beacon',-3.18,.34,-13.8,.92]]],
 star:['red','EXPOSURE',[
  ['rubble',4,-3.21,-5,2.3],['rubble',-4,-3.21,-9,2.16],['rubble',1,-3.21,-24,3],['beacon',-4,-3.21,-17,1.95],['gate',6,-3.21,-34,1.8,-.44],['vent',-7,-3.21,-11,1.42,.37]]],
 'rebuild-11':['mineral','BELL WINCH',[
  ['rubble',-3.2,-.039,-3.1,2.16],['rubble',3.8,-.039,-7,1.79],['crate',4.5,-.039,-6,1.26,.29],['duct',-4.2,-.04,-11,1.06,.16],['cabinet',-4.4,-.04,-14,1.15,.5]]],
 'rebuild-12':['daylight','EXCAVATION',[
  ['rubble',-4,-.06,-4,1.9],['rubble',5,-.08,-8,2.6],['rubble',-7,-.02,-15,3.5],['crate',-3.4,.12,-8,.84,.3],['beacon',5.9,.04,-11,1.3],['gate',-6,.06,-20,1.19]]],
 'rebuild-13':['control','VERTICAL LINK',[
  ['cabinet',-3.4,-.07,-6.5,1.16,.4],['gate',1.3,-.075,-21,1.28],['duct',4.1,-.07,-9,1.18,-.24],['beacon',1.9,1.99,-6.7,.98],['vent',-1.2,4,-7.2,1.4,.3],['junction',0,-.07,-6,.96]]],
 'rebuild-14':['cold','OPTICAL RAIL',[
  ['beacon',-3.57,.023,1.4,1.16],['junction',-1.35,.018,-.2,1.1],['console',.56,.018,-5.8,.87,-.57],['vent',-2.99,.018,-9,.86,.32],['gate',-.23,.018,-17,1.12,.01]]],
 'rebuild-15':['daylight','PRINT ARCHIVE',[
  ['bench',-6.1,-.018,3,1.38,.32],['bench',7.1,-.018,-5.1,1.37,-.62],['crate',-4.5,-.018,-6.7,1,.11],['crate',-5.75,-.018,-5.2,.8,.4],['cabinet',7.4,-.018,-12,1.13,-.46],['bench',-4.4,-.018,-18,1.49]]],
 'rebuild-16':['mineral','SALINITY',[
  ['rubble',3.2,-.004,4,2.39],['rubble',-2.7,-.004,-1,1.61],['rubble',-6,-.29,-7,3.52],['rubble',9,-.32,-10,2.77],['beacon',2.9,-.005,-9,1.04],['cabinet',-3.4,-.005,-14,1.14,.44]]],
 'rebuild-17':['daylight','COUNTERWEIGHT',[
  ['crate',3.25,-.005,1.1,1.12,.2],['crate',-2.85,-.005,-5,1.01,-.19],['cabinet',3.04,-.005,-7,1.24,-.27],['console',-3,-.005,-12,1,.33],['junction',0,-.006,-7.5,1.2]]],
 'rebuild-18':['red','ACOUSTIC LOCK',[
  ['vent',-4.8,-.009,3.8,1.68,.41],['duct',4.65,-.009,1.9,1.9,.06],['junction',-1.8,-.009,0,1.2],['cabinet',-4.95,-.009,-6,1.07,.36],['beacon',4.4,-.009,-10,1.27]]],
 'rebuild-19':['coast','TIDE LEVEL',[
  ['bollard',-8.18,.024,7,1.08],['bollard',-8.18,.024,1,1.06],['vent',-10.3,.015,-6,1.17,.65],['buoy',-4.38,-1.72,-3,1.85],['buoy',1.9,-1.72,-8.9,1.09],['duct',-9.5,2.919,-10.2,1.17,Math.PI/2]]],
 'rebuild-20':['mineral','WATERLINE',[
  ['buoy',-6.9,-.62,1.8,1.72],['buoy',-3.5,-.62,-7,1.34],['buoy',2.1,-.62,-11,1.21],['buoy',12,-.62,-19,1.53],['beacon',-11.6,-.61,-12,1.65],['rubble',10,-.58,-24,1.96]]],
 'rebuild-21':['cold','SIGNAL VAULT',[
  ['console',3.1,-.006,2,1.06,-.4],['cabinet',-4.7,-.007,-5.6,1.17,.31],['vent',4,-.006,-10,1.1,-.5],['junction',0,-.004,-14,1.45],['duct',2.3,-.003,-24,1.06],['duct',-8,-3.46,-32,1.67],['gate',-.1,-.001,-29,1.16],['beacon',2.2,-.005,-39,.93],['cabinet',1.9,-1.85,-51,1.05,.1],['vent',1.9,5.8,-55,.9,.27]]],
 'rebuild-22':['copper','RELAY RETURN',[
  ['duct',-5.2,-.005,1,1.32,-.3],['gate',2.9,-.005,-2,1.22,-.32],['cabinet',-4,-.004,-8,1.39,.3],['console',3.8,-.004,-11,1.11,-.60],['junction',2.42,-.007,-5.1,1.32,-.26],['crate',-5,-.005,-18,1.5,.61]]],
 'rebuild-23':['coast','BREAKWATER',[
  ['buoy',10,-1.17,1.3,2.27],['buoy',5,-1.17,-2,1.89],['buoy',-.8,-1.17,-6,1.79],['buoy',-8,-1.17,-12,2.14],['rubble',4,-.62,-3.7,2.63],['beacon',10.9,-.02,-2,.98],['bollard',7.1,-.10,-1.2,1.52]]],
 'rebuild-24':['red','FREIGHT RAIL',[
  ['junction',5.6,5.049,2,1.5],['cabinet',2,5.049,-3,1.48,.41],['vent',9.15,5.05,-6,1.45,-.49],['beacon',3,5.05,-9,1.48],['crate',7.9,.003,-16,1.8,.06],['duct',2,5.054,-18,1.59]]],
 'rebuild-25':['copper','EXCHANGE',[
  ['bench',-4.4,.012,-3,1.19,.46],['crate',5,.012,-4,1.25,-.32],['gate',-4,.012,-12,1.43,.16],['console',3,.012,-14,1.54,-.21],['rubble',-7,.024,-17,2.1],['bench',3.4,.012,-20,1.33,-.2]]],
 'rebuild-26':['cold','PRIMARY LENS',[
  ['console',-3.2,0,-4,1.38,.41],['vent',4.8,0,-4,1.32,-.4],['junction',1,0,-8,1.4],['cabinet',-4.7,0,-12,1.45,.4],['beacon',3.6,0,-15,1.28],['gate',-.4,0,-19,1.44]]],
 'rebuild-27':['red','BRIDGE LIFT',[
  ['buoy',-5,-18.97,-14,2.6],['buoy',6,-18.97,-17,2.7],['buoy',-22,-18.97,-21,3.5],['buoy',20,-18.97,-20,3.2],['beacon',16,-1.3,-6,1.18],['beacon',-16,-1.3,-6,1.24]]],
 'rebuild-28':['warm','COOLANT',[
  ['duct',-5,-9.09,-6,2.16],['cabinet',6,-9.09,-8,1.56,-.37],['vent',-7,-9.09,-11,2.64,.55],['gate',-.4,-9.09,-21,2.18],['junction',3,-9.09,-15,2.28],['duct',4,-9.09,-13,1.76,-.45]]],
 'rebuild-29':['red','FAULT LINE',[
  ['rubble',-4,-.009,-2.7,2.84],['rubble',3.3,-.009,-5,2.43],['rubble',8,-.009,-13,3.3],['rubble',-8,-.009,-16,3.2],['vent',-3,-.009,-12,.94,.9],['beacon',4.1,-.009,-18,1.26],['crate',-2.65,-.009,-20,1.54,-.25]]],
 'rebuild-30':['mineral','ECHO CHAMBER',[
  ['bench',-4.5,.006,-3.7,1.54,.36],['bench',4.2,.006,-8.7,1.4,-.46],['rubble',-4.2,.007,-12,1.49],['beacon',4,.009,-13,1.24],['crate',-2.7,.01,-17,1.5,.16],['gate',1.7,.008,-24,1.28]]],
 'rebuild-31':['red','SEA WALL',[
  ['duct',4.3,.005,-1,1.51],['vent',-4.55,.005,-5,1.38,.45],['beacon',4.92,.005,-7,1.54],['junction',.48,.005,-11,1.91],['cabinet',-4.55,.005,-14.1,1.45,.44],['rubble',3.6,.005,-19,2.3]]],
 impact:['red','IMPACT ZONE',[
  ['rubble',-8,.017,-24,3.1],['rubble',-5,.017,-32,2.69],['rubble',8,.017,-30,3.2],['rubble',13,.017,-45,3.94],['crate',-12,.017,-31,1.56],['beacon',-13,.02,-24,1.35],['junction',4,.015,-26,1.65]]],
 'rebuild-33':['coast','TRANSMITTER',[
  ['bollard',-3.04,.282,1,1.32],['bollard',3.04,.282,-4,1.24],['cabinet',-2.72,.282,-8,1.13,.65],['console',2.7,.282,-12.2,1.12,-.52],['buoy',-5.5,-1.37,-5,1.65],['buoy',6,-1.37,-15,2.26],['duct',-2.9,.283,-20,1.13]]],
 'rebuild-34':['control','STANDBY',[
  ['cabinet',-4.6,.006,-2.3,1.01,.62],['console',4.7,.006,-5.5,1.09,-.48],['vent',-5.44,.006,-7.5,1.2,.62],['duct',4.8,.006,-9,1.19,.14],['junction',0,.006,-2,1.2],['crate',-4.6,.006,-13.6,1.19,.37]]],
};

function architecturalDetails(rows,room) {
  if(room==='rebuild-3') {
    // Flanged end caps, gauge collars, and overhead return pipes follow each drum.
    for(let i=0;i<7;i++){
      const side=i%2?-1:1, x=side*(5.7+i*.13), z=-2.7-i*5.7;
      const cap=x+side*3.27;
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8, y=3.8+Math.cos(a)*2.21;
        part(rows.bolts,cap+side*.085,y,z+Math.sin(a)*2.21,.20,.20,.20,0,0,Math.PI/2);
      }
      part(rows.pipes,cap+side*.135,3.8,z,1.65,.29,1.65,0,0,Math.PI/2);
      part(rows.bolts,cap+side*.32,3.8,z,.72,.28,.72,0,0,Math.PI/2);
      for(const bias of [-.26,.26]){
        pipe(rows,[x+bias,6.32,z],[x+bias,8.9,z-.65],.133);
        pipe(rows,[x+bias,8.9,z-.65],[side*9.8,8.9,z-1.22],.133);
      }
    }
  } else if(room==='rebuild-15'){
    // The lightwell is a print archive. Break up its blank glazing and add drying racks.
    for(const side of [-1,1]){
      for(let i=0;i<8;i++){
        const z=4.5-i*4.5;
        for(const y of [2.18,4.22,6.25])part(rows.edge,side*11.32,y,z,.10,.061,4.11);
        part(rows.edge,side*11.32,4.0,z,.10,6.04,.086);
      }
    }
    for(const [x,z] of [[-5.6,-11.3],[5.4,-14.3],[-4,-22]]){
      for(const side of [-1,1])part(rows.shell,x+side*1.1,1.07,z,.095,2.14,.41);
      for(let i=0;i<6;i++){
        const y=.4+i*.31;
        part(rows.edge,x,y,z,2.18,.039,.68);
        for(let j=0;j<3;j++)part(rows.dark,x+(j-1)*.65,y+.045,z+.018,.49,.04,.48);
      }
    }
  } else if(room==='rebuild-28'){
    // Exposed coolant loops and service braces read against the reactor's lit core.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6, dx=Math.cos(a), dz=Math.sin(a);
      for(const y of [-4.8,1.15,7.08,10.1]){
        const r=7.9+(y+7)/6.3;
        const at=[1+dx*r,y+1,-15+dz*r];
        part(rows.shell,...at,1.28,.57,.33,0,-a+Math.PI/2);
        for(let k=0;k<3;k++)part(rows.edge,at[0]-dz*(k-1)*.36,at[1],at[2]+dx*(k-1)*.36,.15,.81,.48,0,-a+Math.PI/2);
        part(rows.lamp,at[0]+dx*.28,at[1]+.32,at[2]+dz*.28,.21,.09,.2);
        if(i%2===0 && y<8)pipe(rows,at,[1+dx*(r+1.07),at[1]+2.36,-15+dz*(r+1.07)],.19);
      }
      const next=a+Math.PI/6;
      for(const [r,y] of [[8.7,.95],[9.6,6.9],[10.4,10.5]]){
        pipe(rows,[1+dx*r,y,-15+dz*r],[1+Math.cos(next)*r,y,-15+Math.sin(next)*r],.091);
      }
    }
  } else if(room==='rebuild-33'){
    // Ladders and junction hardware connect the pier deck to the antenna kiosk.
    for(let i=0;i<9;i++){
      const z=13-i*5.1;
      for(const side of [-1,1]){
        part(rows.edge,side*3.95,.38,z,.31,.17,.37);
        part(rows.pipes,side*3.93,.74,z,.06,.76,.06);
        part(rows.dark,side*3.88,-.92,z,.35,1.62,.53);
      }
    }
    for(const x of [-2.42,1.35]){
      for(let i=0;i<6;i++)part(rows.edge,x,1.17+i*.27,-35.07,.43,.079,.041);
      part(rows.dark,x,1.88,-35.09,.53,1.72,.032);
    }
    for(const dx of [-1,1]){
      pipe(rows,[-1,11.4,-37],[-1+dx*2.09,3,-36.0],.035);
      pipe(rows,[-1,12,-37],[-1+dx*3.31,.49,-43.9],.033);
    }
  }
}

function makeBatch(group, rows, geometry, material) {
  if (!rows.length) return;
  const mesh = new THREE.InstancedMesh(geometry, material, rows.length);
  for (const [index,[x,y,z,w,h,d,rx,ry,rz]] of rows.entries()) {
    fixture.position.set(x,y,z);
    fixture.rotation.set(rx,ry,rz);
    fixture.scale.set(w,h,d);
    fixture.updateMatrix();
    mesh.setMatrixAt(index,fixture.matrix);
  }
  group.add(mesh);
}

let shadowMaterial;
function shadows() {
  return shadowMaterial ??= new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:'varying vec2 vCoord; void main(){vCoord=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vCoord; void main(){gl_FragColor=vec4(.015,.011,.023,.39*(1.-smoothstep(.09,.5,length(vCoord))));}',
  });
}

function plateMaterial(label,color) {
  const canvas=document.createElement('canvas');
  canvas.width=384;canvas.height=116;
  const g=canvas.getContext('2d');
  g.fillStyle='#263038'; g.fillRect(0,0,384,116);
  g.strokeStyle=color; g.lineWidth=3; g.strokeRect(6,6,372,104);
  g.fillStyle=color; g.fillRect(18,19,5,58);
  g.font='bold 34px monospace'; g.fillText(label,35,57,326);
  for(let i=0;i<13;i++) g.fillRect(37+i*24,76,i%3?3:10,12);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshLambertMaterial({map,emissive:'#45505a',emissiveIntensity:.09});
}

const texturedScenes=new WeakMap();
export function dressV41Scene(scene, {which,t,sceneCue,music}) {
  let detail=texturedScenes.get(scene);
  if(!detail) {
    const spec=layout[which];
    if(!spec) throw Error(`V41 缺少场地细节配置 ${which}`);
    scene.traverse(mesh=>{
      if(!mesh.isMesh) return;
      for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]) finishMaterial(mat);
    });
    const [look,label,props]=spec;
    const [shell,edge,dark,lamp]=profiles[look];
    const material=(color,roughness=.78,metalness=.22)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
    const trim=material(edge,.63), base=material(shell), recess=material(dark), granular=material(edge,.99,.02);
    for(const mat of [trim,base,recess,granular])finishMaterial(mat);
    const emit=new THREE.MeshStandardMaterial({color:lamp,emissive:lamp,emissiveIntensity:.66,roughness:.67});
    const rows=draft();
    for(const placement of props) place(rows,...placement);
    architecturalDetails(rows,which);
    const group=new THREE.Group();
    group.name=`V41 detail / ${which}`;
    makeBatch(group,rows.shell,unitBox,base);
    makeBatch(group,rows.edge,unitBox,trim);
    makeBatch(group,rows.dark,unitBox,recess);
    makeBatch(group,rows.lamp,unitBox,emit);
    makeBatch(group,rows.pipes,barrel,base);
    makeBatch(group,rows.bolts,bolt,trim);
    makeBatch(group,rows.rock,stone,granular);
    makeBatch(group,rows.loops,torus,trim);
    makeBatch(group,rows.shadows,shadowDisk,shadows());
    if(rows.signs.length){
      const material=plateMaterial(label,lamp);
      for(const [x,y,z,w,h,heading] of rows.signs){
        const plate=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
        plate.position.set(x,y,z);plate.rotation.y=heading;group.add(plate);
      }
    }
    scene.add(group);
    detail={emit};
    texturedScenes.set(scene,detail);
  }
  const tail=which==='rebuild-34' ? THREE.MathUtils.smoothstep(t,sceneCue.start+1,sceneCue.end) : 0;
  detail.emit.emissiveIntensity=(.59+.30*(music.onset||0))*(1-tail*.90);
}
