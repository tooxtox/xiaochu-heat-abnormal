// Uneven triangular panes meet on the original drawing, then separate in
// depth. Both the intact face and the late fragments use the same UVs.
import * as T from 'three';
import {actor,rnd,smooth} from './v48_print.mjs';

export function createBreakaway(){
 const group=new T.Group(),panes=[];
 const image=document.createElement('canvas');image.width=1320;image.height=1320;
 const c=image.getContext('2d'),texture=new T.CanvasTexture(image);
 texture.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({map:texture,alphaTest:.47,side:T.DoubleSide,fog:false});
 let lastPose;
 const rows=8,cols=5;
 function point(i,j){
  const k=j*(cols+1)+i;
  return new T.Vector3((i+(i===0||i===cols?0:.73*(rnd(k)-.5)))/cols-.5,
   (j+(j===0||j===rows?0:.88*(rnd(107+k)-.5)))/rows-.5,0);
 }
 function pane(tri){
  const origin=new T.Vector3();
  tri.forEach(v=>origin.addScaledVector(v,1/3));
  const shape=new T.BufferGeometry();
  shape.setAttribute('uv',new T.Float32BufferAttribute(tri.flatMap(v=>[v.x+.5,v.y+.5]),2));
  shape.setFromPoints(tri.map(v=>v.clone().sub(origin)));
  const solid=new T.Mesh(shape,material);
  group.add(solid);panes.push({origin,solid});
 }
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const a=point(i,j),b=point(i+1,j),d=point(i,j+1),e=point(i+1,j+1);
  if((i+j)%2){pane([a,b,d]);pane([b,e,d])}
  else {pane([a,b,e]);pane([a,e,d])}
 }
 return (scene,camera,e,enabled)=>{
  group.visible=e.stage.segment===29&&e.fracture!==false;
  if(!group.visible)return;
  if(group.parent!==scene)scene.add(group);
  const {p,kick,n,phase,t}=e;
  const pose=n===112?'v16Shield':n===111?'v17Brace':'fear';
  if(lastPose!==pose){
   c.clearRect(0,0,1320,1320);
   actor(c,e.resources,pose,660,1320,1320);
   texture.needsUpdate=true;lastPose=pose;
  }
  const unit=2.95*2*Math.tan(camera.fov*Math.PI/360)/1080;
  group.quaternion.copy(camera.quaternion);
  group.position.set((401-86*p)*unit,-53*unit,-2.95).applyMatrix4(camera.matrixWorld);
  group.scale.setScalar(unit*(1330+93*phase+47*kick));
  const step=(n-108)*.11;
  panes.forEach(({origin,solid},i)=>{
   const edge=Math.min(1,origin.distanceTo(new T.Vector3(-.03,.19,0))*2.7);
   const fall=enabled?(step+.18*p+.12*kick)*smooth(edge-.48*rnd(i)+.22*p):0;
   const direction=i*2.39996+t*.41;
   solid.position.copy(origin);
   solid.position.x+=fall*(.49*Math.sin(direction)*rnd(17+i)+.095);
   solid.position.y+=fall*(.31*Math.cos(direction)+.14*p);
   solid.position.z+=fall*(rnd(3+i)-.39)*1.18;
   solid.rotation.set(fall*Math.sin(i+t)*2.15,fall*Math.cos(i+2*t)*1.9,fall*(rnd(i)-.5)*1.61);
  });
 };
}
