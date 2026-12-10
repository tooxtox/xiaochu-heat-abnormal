import * as THREE from '../node_modules/three/build/three.module.js';

const TAU = Math.PI * 2;
const box = new THREE.BoxGeometry(1, 1, 1);
const v = (x,y,z) => new THREE.Vector3(x,y,z);
const mat = (color, emissive = '#000000', emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({color, emissive, emissiveIntensity, roughness:.71, metalness:.22});

function block(scene, material, x,y,z, w,h,d) {
  const piece = new THREE.Mesh(box, material);
  piece.position.set(x,y,z);
  piece.scale.set(w,h,d);
  scene.add(piece);
  return piece;
}

function stations(scene, material, rows) {
  const mesh = new THREE.InstancedMesh(box, material, rows.length);
  const transform = new THREE.Object3D();
  rows.forEach(([x,y,z,w,h,d, angle=0],i)=>{
    transform.position.set(x,y,z);
    transform.rotation.set(0,angle,0);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    mesh.setMatrixAt(i,transform.matrix);
  });
  scene.add(mesh);
}

function floorGrid(scene, color, radius, step) {
  const coords=[];
  for(let i=-radius;i<=radius;i+=step){
    coords.push(-radius,.025,i,radius,.025,i,i,.025,-radius,i,.025,radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
  scene.add(new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color,transparent:true,opacity:.26})));
}

function lighting(scene, ambient, sky, ground, key, x,y,z) {
  scene.background = new THREE.Color(ambient);
  scene.fog = new THREE.FogExp2(ambient,.026);
  scene.add(new THREE.HemisphereLight(sky,ground,2.1));
  const lamp=new THREE.DirectionalLight(key,2.25);
  lamp.position.set(x,y,z);
  scene.add(lamp);
}

function hoop(scene, material, radius, tube, x,y,z, rx=0) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius,tube,8,80),material);
  mesh.position.set(x,y,z);
  mesh.rotation.x=rx;
  scene.add(mesh);
  return mesh;
}

export function createControlRotunda() {
  const scene = new THREE.Scene();
  lighting(scene,'#14282d','#d2ffe5','#27223b','#a7f5d0',-5,11,3);
  const steel=mat('#33535b'), edge=mat('#667f80'), glass=mat('#162f39','#205255',.6);
  const mint=mat('#b3e7c9','#8acdb9',1.25), shade=mat('#233139');
  block(scene,shade,0,-.45,-9,48,.9,60);
  floorGrid(scene,'#75b7a5',24,1.5);
  const radius=7.75, cx=3.9, cz=-5;
  hoop(scene,edge,radius,.21,cx,.25,cz,Math.PI/2);
  hoop(scene,steel,radius,.27,cx,5.55,cz,Math.PI/2);
  hoop(scene,mint,radius-.18,.063,cx,5.36,cz,Math.PI/2);
  hoop(scene,steel,3.12,.44,cx,6.15,cz,Math.PI/2);
  const struts=[], windows=[], strips=[];
  for(let p=0;p<16;p++){
    const a=p*TAU/16;
    const x=cx+radius*Math.cos(a), z=cz+radius*Math.sin(a);
    struts.push([x,2.9,z,.23,5.7,.37,-a],[x,1.04,z,.41,.95,.51,-a]);
    const b=a+TAU/32;
    if(Math.sin(b)<.58) {
      windows.push([cx+(radius+.06)*Math.cos(b),2.75,cz+(radius+.06)*Math.sin(b),.14,3.18,2.9,-b]);
    }
    strips.push([x,4.32,z,.27,.07,.57,-a]);
    const raf=block(scene,edge,cx+5.3*Math.cos(a),5.91,cz+5.3*Math.sin(a),5.45,.18,.19);
    raf.rotation.y=-a;
  }
  stations(scene,steel,struts);stations(scene,glass,windows);stations(scene,mint,strips);
  const console=new THREE.Group();scene.add(console);
  block(console,shade,5.37,.57,-.63,3.55,1.14,1.4);
  const visor=block(console,edge,5.37,1.28,-.66,3.7,.21,1.55);
  visor.rotation.x=-.19;
  for(let i=0;i<12;i++)block(console,mint,4.16+i*.21,1.43,-.27,.126,.028,.2);
  const telescope=new THREE.Group();
  telescope.position.set(5.1,2.21,-5.58);
  telescope.rotation.y=-.39;
  const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.74,.88,3.8,28),edge);
  barrel.rotation.x=Math.PI/2;
  telescope.add(barrel);
  hoop(telescope,mint,.68,.08,0,0,-1.92);
  hoop(telescope,steel,.88,.092,0,0,1.21);
  block(telescope,steel,0,-1.02,0,.95,2.02,.97);
  scene.add(telescope);
  return ({t,camera})=>{
    const p = Math.min(1,t/2.75);
    camera.position.set(-5.2+p*1.2,3.34-p*.22,9.1-p*1.25);
    camera.lookAt(1.8,2.35,-3.5);
    telescope.rotation.y=-.55+p*.22;
    return scene;
  };
}

export function createRelayGallery() {
  const scene = new THREE.Scene();
  lighting(scene,'#17232c','#ccc9f0','#352e30','#f2be88',8,10,4);
  const deck=mat('#334148'), frame=mat('#55616b'), chassis=mat('#273540'), rim=mat('#8499a0');
  const amber=mat('#ffd199','#e79752',1.34), teal=mat('#a3dac9','#52baa7',.79);
  block(scene,deck,0,-.42,-10,38,.84,57);
  floorGrid(scene,'#8faeb0',19,1.5);
  block(scene,frame,0,4.4,-19,28,8.8,.3);
  block(scene,frame,-13,4.4,-11,.4,8.8,38);
  block(scene,chassis,0,.44,-15.3,23,.88,6.2);
  const shelves=[], slots=[], leads=[], keys=[];
  for(let k=0;k<5;k++){
    const y=1.08+k*1.28;
    shelves.push([0,y,-18.67,24,.19,.66]);
    for(let j=0;j<13;j++){
      const x=-10.85+j*1.78;
      slots.push([x,y+.57,-18.49,1.24,.86,.18]);
      leads.push([x,y+.46,-18.32,.91,.043,.14]);
      if((j+k)%3!==0)keys.push([x+.34,y+.72,-18.37,.107,.13,.07]);
    }
  }
  stations(scene,rim,shelves);stations(scene,chassis,slots);stations(scene,teal,leads);stations(scene,amber,keys);
  for(let n=0;n<8;n++){
    const x=-11.5+n*3.25;
    block(scene,frame,x,4.2,-18.27,.19,8.4,.45);
    block(scene,frame,x,8.4,-6.5,.21,.3,23.6);
    block(scene,teal,x,8.18,-6.4,.068,.075,23.5);
  }
  const carriers=[];
  for(let i=0;i<9;i++){
    const x=-9.3+i*2.35, r=.24+(i%3)*.05;
    const path=new THREE.CatmullRomCurve3([
      v(x,4.8,-18.4),v(x*.68,4.65,-14.1),v(x*.58,2.24,-10.4),v(6.2+i*.24,1.23,-5.7),
    ]);
    const tube=new THREE.Mesh(new THREE.TubeGeometry(path,38,r*.23,7,false),i%3?frame:rim);
    scene.add(tube);
    const probe=new THREE.Mesh(new THREE.OctahedronGeometry(.106),i%2?amber:teal);
    scene.add(probe);
    carriers.push({path,probe});
  }
  const bench=block(scene,chassis,7.25,.61,-5.43,5.5,1.22,3.08);
  const worktop=block(scene,rim,7.25,1.28,-5.44,5.7,.17,3.08);
  for(let n=0;n<4;n++){
    block(scene,deck,5.46+n*1.2,1.61,-6.06,.87,.5,.2);
    block(scene,teal,5.46+n*1.2,1.66,-5.93,.63,.21,.03);
  }
  const railRows=[];
  for(const x of [-10.75,11.4]){
    railRows.push([x,1.2,-3.7,.09,.1,13.7]);
    for(let z=-10;z<=3;z+=1.9) railRows.push([x,.6,z,.12,1.2,.12]);
  }
  stations(scene,rim,railRows);
  const subject={position:v(5.35,0,-2.6),height:1.85};
  scene.userData.subject=subject;
  scene.userData.characterLight={key:'#edd1b9',bounce:'#517985',shadow:'#263249',sourceX:790};
  return ({t,shot,music,camera,sceneCue})=>{
    const time=t-sceneCue.start, p=Math.min(1,Math.max(0,time/(sceneCue.end-sceneCue.start)));
    const hand=shot.mode==='hand';
    camera.position.set((hand?4.3:-5.6)+p*4.4,hand?2.33:4.65-p*.86,hand?2.8:7.4-p*3);
    camera.lookAt(hand?7.2:2.5+p*3.1,hand?1.65:3.05,-10+4*p);
    for(let i=0;i<carriers.length;i++){
      const {path,probe}=carriers[i];
      probe.position.copy(path.getPointAt((time*.22+i*.151+10)%1));
      probe.scale.setScalar(1+(music.onset||0)*.6);
    }
    bench.position.y=.61;
    worktop.position.y=1.28;
    return scene;
  };
}
