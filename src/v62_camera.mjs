import {smooth,sat} from './v48_print.mjs';
import {drive} from './v50_motion.mjs';

const mix=(a,b,p)=>a+(b-a)*p;
const at=(t,a,b)=>sat((t-a)/(b-a));
const strip=(q,a=.32)=>q*(1-a+a*q);

// Entrance, exit and targets for a dolly with a clear run between the GLBs.
// Each path lives for the entire location, including any cutaway on top of it.
// x0, y0, z0, x1, y1, z1, aim x/y/z, vertical fov, bank, lane arc
const runs={
 3:[-3.9,2.8,11,.65,3.7,-7,1,4.26,-17,54,-.037,1.1],
 4:[-8,6.8,10,2.2,2.55,-7.3,1,4.55,-16,53,-.065,-1.3],
 5:[5.81,2.24,11,-2.48,3.58,-4.85,-1,4.3,-13,52,.051,-.44],
 6:[-2.67,3.71,12,1.51,1.22,-25.4,.12,3.37,-49,64,-.061,.97],
 7:[3.66,1.69,12,-2.78,2.12,-12,-1.35,3.11,-26,59,.073,.46],
 9:[-7.4,1.8,13,-5.64,2.65,-8,-2.7,3.46,-21,54,.05,.52],
 11:[-5,4.2,9,1.3,5.11,-6,.34,5.12,-16,48,-.058,-1.4],
 12:[-4.8,5.89,11,2.57,1.63,-9.3,1.45,2.72,-22,57,-.064,1.1],
 13:[-4.75,10.84,2.3,1.05,2.11,-1.41,0,3.25,-14.5,54,.061,-1.55],
 14:[2.63,1.51,13,.88,3.86,-11.95,1.2,5.12,-32,55,-.067,1.3],
 17:[-3.5,1.64,13,1.5,2.49,-4.2,.23,4.69,-17,55,-.031,-.23],
 25:[3.11,2.36,21,-1.1,1.35,-14.1,0,4.04,-29,59,.076,.31],
 26:[6.39,2.52,14,.39,4.3,-13.5,1,6.82,-30,56,-.082,-1.48],
 27:[7.29,5.9,18.6,5.03,4.53,-12.3,4.13,4.35,-38,63,.079,.5],
 30:[-3.34,4.63,14,1.6,2.58,-8.35,0,4.87,-18,57,-.064,-.53],
 31:[-1.79,2.62,21,1.02,1.24,-38,.28,3.34,-61,64,.085,-1.04],
};
function aim(camera,x,y,z,tx,ty,tz,fov,roll=0){
 camera.up.set(0,1,0);camera.position.set(x,y,z);
 camera.lookAt(tx,ty,tz);camera.rotateZ(roll);
 camera.fov=fov;camera.zoom=1;camera.near=.085;
}

function machine(camera,e){
 const {t,shot}=e;
 // Stay inside the centre aisle on the descending crane, avoiding the
 // columns that carry the second row of cabinets at head height.
 if(shot.id===2004){
  const u=strip(e.phase,.22);
  aim(camera,4.26-2.96*u,2.17+.93*u,2.95-11.37*u,-.42,1.67,-26,54,-.044*Math.sin(Math.PI*u));
  e.speed=4.35;
 }else if(shot.id===2006){
  const u=strip(e.phase,.19);
  aim(camera,1.45-1.79*u,3.16-1.02*u,-8.4-9.4*u,-.23,2.51,-37,59,.03*Math.sin(Math.PI*u));
  e.speed=4.1;
 }else if(shot.id===2007||shot.id===2009){
  const u=at(t,148,152.8);
  const turn=Math.sin(u*Math.PI);
  aim(camera,-2.21+4.13*u,8.21+1.08*turn-6.21*u*u*u,-14.1-14.7*strip(u,.37),
    .63*turn,.83+2.78*u*u,-22.4-16.5*u,56+3*u,-.112*turn);
  e.speed=3.2+6.9*u*u;
 }else if(shot.id===2015){
  const u=smooth(at(t,164.06,168.02));
  aim(camera,2.62-2.01*u,7.32-.93*u,-50.42+4.27*u,.01,3.21,-36.03,49-4*u,.023*(1-u));
  e.speed=1.3;
 }else if(shot.id===2012){
  // The platform rises through -2.91..5.82, so always look slightly down at it.
  const u=smooth(at(t,160.13,164.07));
  aim(camera,2.86+Math.sin(u*3.14)*.32,-1.25+8.73*u,-46.34-.96*u,
    -.42,-1.94+8.73*u,-52.47,56,-.029*Math.sin(u*3.14));
  e.speed=2.47;
 }else if(shot.id===2000){
  const q=e.phase;
  aim(camera,-1.73+2.45*q,3.41-.93*q,16-6.28*q,-.84,2.12,-20,49-.8*q,.012);
  e.speed=2.4;
 }else if(shot.id===2011){
  aim(camera,1.53-1.67*e.phase,3.01-.45*e.phase,-26.19-5.72*e.phase,0,3.16,-42,54,.041*(1-e.phase));
  e.speed=8.42;
 }
}

export function onSet(camera,id,e){
 const {t,path:p,rate,phase}=e;
 e.speed=0;
 const run=runs[id];
 if(run){
  const [x0,y0,z0,x1,y1,z1,ax,ay,az,fov,bank,arc]=run;
  const q=strip(p,id===31?.48:.32);
  const turn=Math.sin(Math.PI*q);
  const height=[6,7,25,27,31].includes(id)?-.41*turn:.21*turn;
  aim(camera,mix(x0,x1,q)+arc*turn,mix(y0,y1,smooth(q))+height,mix(z0,z1,q),ax,ay,az,
   fov-4.6*turn+1.6*q,bank*Math.sin(Math.PI*1.61*q));
  e.travel=[x1-x0+Math.PI*arc*Math.cos(q*Math.PI),6*(y1-y0)*q*(1-q),z1-z0];
  e.speed=Math.hypot(x0-x1,y0-y1,z0-z1)*rate*(id===31?.52+.96*p:.68+.64*p);
 }else if(id===2){
  const u=at(t,2.75,6.55);
  // The shell is already moving at 6 m/s, so the additional push is small.
  aim(camera,.32-.96*u,1.6-.36*u,9-6.5*u,0,2.45,-42,57+3.71*u,-.022*Math.sin(Math.PI*u));
  e.speed=7.71;
 }else if(id==='relay'){
  if(t<16.51){
   aim(camera,3.27+1.51*phase,2.39+.21*phase,4.33-3.6*phase,6.52,1.97,-7.5,45-3*phase);
  }else{
   const q=strip(at(t,16.51,24.38),.52);
   aim(camera,-2.2+5.92*q,4.07-1.47*q,7.1-6.83*q,5.92,2.3,-7.8,47-6*q,.017*Math.sin(Math.PI*q));
  }
 }else if(id===21)machine(camera,e);
 else if(id===22){
  const u=smooth(at(t,168,175.24)),v=at(t,175.24,178.49),w=smooth(at(t,178.49,183.64));
  if(t<175.24)aim(camera,9.2-7.4*u,3.1+1.44*u,-4+6.7*u,-1,2.4,-10,46-4*u,.013*(1-u));
  else if(t<178.49)aim(camera,3.1-2.05*v,2.11-.38*v,-2.4-1.88*v,-1.15,1.62,-10,46-5.2*v,-.024);
  else aim(camera,4.9-4.94*w,2.94+.22*w,.67+.58*w,-1.8,2,-10,48-6.82*w);
 }else if(id===32){
  // Last six original shots retain their lateral cuts. Never look below the
  // front edge of the tessellated road when the final plates are airborne.
  const p2=strip(p,.57),x=camera.position.x*(1-.66*p2);
  const z=20.4-20.1*p2,y=7.27-4.26*p2;
  aim(camera,x,y,z,-.19*x,8.34+9.33*smooth((p-.44)/.54),-65,53.4+8*p,.064*Math.sin(3.14*p));
  e.speed=20.1*rate*(.43+1.14*p);
 }
}

// Preserve the music-locked lean and focal change from the old camera rig.
// Translation along the venue is now fully integrated by the path above.
export function drive62(camera,e,exterior){
 const z=camera.position.z;
 drive(camera,e,exterior);
 camera.position.z=z;
 camera.fov=Math.max(34,Math.min(77,camera.fov));
 if(!exterior)return;
 const {stage,path:p,rate}=e;
 const id=stage.segment;
 if([1,2,22,28,34].includes(id))return;
 const sea=[19,20,23,24].includes(id);
 const metres=sea?223:id===30?201:218;
 camera.position.z=10-metres*strip(p,.22);
 camera.position.x=Math.max(-2.34,Math.min(2.34,camera.position.x));
 camera.position.y=Math.max(sea?1.89:3.2,camera.position.y-(sea?.47:1.12));
 e.speed=metres*rate*(.78+.44*p);
 if(sea)camera.fov=Math.min(camera.fov,66);
}
