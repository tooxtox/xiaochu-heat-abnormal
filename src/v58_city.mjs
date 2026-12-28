// All dimensions are in metres. The cable ends are transformed with their
// insulators, so the slack takes up as the adjacent roofs break apart.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {rnd, smooth} from './v48_print.mjs';

const pose=new T.Object3D(), temp=new T.Matrix4(), aux=new T.Matrix4();
const inks=['#111529','#31364b','#4b5269','#ff653b','#ffdab1'];
const material=(color,basic=false)=>basic?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color});
function instances(root,geo,mat,count){
 const batch=new T.InstancedMesh(geo,mat,count);
 batch.frustumCulled=false; root.add(batch);
 return batch;
}
function model(root,scene,count){
 const batches=[];
 scene.updateMatrixWorld(true);
 scene.traverse(node=>{
  if(!node.isMesh)return;
  const tone=node.material.name.split('.')[0].toLowerCase();
  const basic=tone==='signal';
  const mat=material(basic?'#fc4c2a':node.material.color,basic);
  batches.push([instances(root,node.geometry,mat,count),node.matrixWorld.clone()]);
 });
 return (id,matrix)=>{
  for(const [batch,m] of batches){
   batch.setMatrixAt(id,temp.multiplyMatrices(matrix,m));
   if(id===count-1)batch.instanceMatrix.needsUpdate=true;
  }
 };
}

function district(root){
 const blocks=[],glints=[];
 function block(x,y,z,w,h,d,k=1){
  pose.rotation.set(0,0,0);pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.updateMatrix();
  (k>=3?glints:blocks).push([pose.matrix.clone(),new T.Color(inks[k])]);
 }
 for(let i=0;i<465;i++){
  const dir=i%2===0?-1:1,x=dir*(21+112*rnd(i+11)),z=14-405*rnd(i+57);
  const w=4+9*rnd(i+118),d=5+7*rnd(i+86),top=(rnd(i+20)**2*33-10)*Math.min(1,Math.abs(x)/38);
  const tint=i%3;
  block(x,top-29,z,w,58,d,tint);
  if(i%3===0){
   block(x-w*.22,top+.8,z,w*.37,1.6,d*.5,tint);
   block(x-w*.22,top+3,z,.14,5,.14,0);
   block(x-w*.22,top+5.65,z,.23,.24,.23,3);
  }
  const near=Math.abs(x)<68;
  const rows=near?11:Math.floor(1+rnd(i+5)*5);
  for(let k=0;k<rows;k++){
   const y=top-1.4-k*2.5;
   block(x,y,z+d*.5,w*.89,.83,.08,0);
   if((i+k)%3)block(x+(.27-.52*rnd(i*5+k))*w,y,z+d*.5+.07,w*.36*rnd(i*21+k+9),.41,.07,3+(i+k)%2);
   if(near){
    block(x-dir*w*.5,y,z,.06,.82,d*.83,0);
    if((i+2*k)%4===1)block(x-dir*(w*.5+.04),y,z-.15*d,.09,.43,d*.33,3);
   }
  }
  if(near){
   block(x,top+.1,z,w+.34,.24,d+.22,2);
   block(x-w*.19,top-14,z+d*.5+.13,.25,28,.18,1);
   block(x+w*.19,top-14,z+d*.5+.13,.25,28,.18,1);
  }
 }
 for(const list of [blocks,glints]){
  const batch=instances(root,new T.BoxGeometry(),material(0xffffff,list===glints),list.length);
  list.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)});
 }
}

const joints=[[-1.2,10],[0,10],[1.2,10],[-.88,8.6],[.88,8.6]];
const vertical=new T.Vector3(0,1,0),vec=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
function span(batch,i,start,end,drop,wind){
 a.copy(start);
 for(let j=1;j<=13;j++){
  const p=j/13,bow=4*p*(1-p);
  b.lerpVectors(start,end,p);
  b.y-=drop*bow;
  b.x+=wind*bow;
  vec.subVectors(b,a);const length=vec.length();
  pose.position.lerpVectors(a,b,.5);
  pose.quaternion.setFromUnitVectors(vertical,vec.normalize());
  pose.scale.set(.023,length+.015,.023);
  pose.updateMatrix();batch.setMatrixAt(i++,pose.matrix);
  a.copy(b);
 }
 return i;
}

export async function createCity(scene,v62=false){
 const root=new T.Group(),loader=new GLTFLoader();
 const [roofs,poles,tanks]=await Promise.all(['roof','pole','beacon'].map(async key=>
   (await loader.loadAsync('./assets/v49/'+key+'.glb')).scene));
 scene.add(root);
 district(root);
 const rows=18;
 const roof=model(root,roofs,rows*2),pole=model(root,poles,rows*2),tank=model(root,tanks,rows);
 const cables=instances(root,new T.CylinderGeometry(1,1,1,4,1,true),material('#080616',true),(rows-1)*2*13*joints.length);
 const tips=Array.from({length:rows*2},()=>joints.map(()=>new T.Vector3()));
 const road=new T.Mesh(new T.BoxGeometry(42,5,371),material('#222334'));
 road.position.set(0,-15,-154);root.add(road);
 const base=new T.Matrix4();
 return function street(t,visible,damage,hit=-1){
  root.visible=visible;if(!visible)return;
  let cableIndex=0;
  for(let i=0;i<rows*2;i++){
   const row=i>>1,dir=i%2?1:-1;
   const phase=t*.83+i*2.59,z=10-row*16;
   const local=Math.max(.1,(z+66)/77*.32)+.07*rnd(i+91);const torn=damage*smooth((hit-local)/.58)*smooth((damage-.27*rnd(i+71))/.59);
   const tilt=torn*(.33+rnd(i+187)*1.38);
   pose.rotation.set(.26*torn*Math.sin(phase),-dir*.25*torn,dir*tilt*Math.cos(phase*.43));
   const setback=v62?10*smooth((-z-21)/35):0;
   pose.position.set(dir*(9.12+setback+torn*(1+3*rnd(i))),1.3*rnd(i+13)-1.6+torn*(9*rnd(80+i)-4),z);
   pose.scale.set(1,1,2.12);
   // V57 uses the original large roofs as a recessed second architectural layer.
   // Keep the pole anchors at their prior position so the cable silhouette is preserved.
   pose.position.x+=dir*3.7;pose.updateMatrix();roof(i,pose.matrix);
   pose.position.x-=dir*3.7;pose.scale.set(1,1,1);pose.updateMatrix();base.copy(pose.matrix);
   if((i%2)===(row%2)){
    aux.makeTranslation(-dir*1.73,0,-2.6);
    tank(row,aux.premultiply(base));
   }
   aux.makeTranslation(-dir*4.37,0,4.65).premultiply(base);
   aux.multiply(temp.makeRotationZ(dir*(.065*Math.sin(i*23)+tilt*1.40)));
   pole(i,aux);
   joints.forEach(([x,y],j)=>{
    const tip=tips[i][j].set(x,y,0).applyMatrix4(aux);
    if(row)cableIndex=span(cables,cableIndex,tip,tips[i-2][j],.84+.38*Math.cos(j*8)+torn, (.08+torn*1.6)*Math.sin(phase+j*.17));
   });
  }
  cables.instanceMatrix.needsUpdate=true;
 };
}
