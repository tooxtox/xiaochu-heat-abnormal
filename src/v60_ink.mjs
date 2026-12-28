// V59 replaces only the airborne and surface black-star line-art pass.
// Existing V45/V54 montage windows and ink/blue-core markers stay intact.
import * as T from 'three';
import {createDepthField} from './v60_depthfield.mjs';
import {inkPhase} from './v45_radiation.mjs';
const cache=new WeakMap(),projected=new T.Vector3();
function createState(scene){
 const core=new T.Mesh(new T.SphereGeometry(1,32,20),new T.MeshBasicMaterial({color:0x0000ff,toneMapped:false}));
 const field=createDepthField(scene,{marker:true}),optic=createDepthField(scene,{marker:true,optical:true});scene.add(core);core.visible=false;
 return {core,field,optic,origin:new T.Vector3()};
}
export function discharge60(scene,camera,edit,wrap){
 let state=cache.get(scene);if(!state){state=createState(scene);cache.set(scene,state);}
 const {core,field,optic,origin}=state,star=scene.userData.star,r=scene.userData.blackStar?.radius??0;
 if(star&&r>0)projected.copy(star).project(camera);
 const framed=star&&r>0&&Math.abs(projected.z)<1&&Math.abs(projected.x)<.94&&Math.abs(projected.y)<.88;
 const radius=framed?r:2.05;
 if(framed)origin.copy(star);
 else origin.set(.16,.33,.44).unproject(camera).sub(camera.position).normalize().multiplyScalar(19).add(camera.position);
 core.position.copy(origin);core.visible=!framed;core.scale.setScalar(radius);
 const phase=inkPhase(wrap);
 const opts={origin,radius,legacyProgress:phase.progress,legacyAge:phase.seconds,strength:1,time:edit.t};const count=field.update(camera,opts)+optic.update(camera,opts);
 if(typeof window!=='undefined'){window.V59_INK_SEGMENTS=count;window.V59_INK_KIND='legacy';window.V60_FLOW={world:field.motionStats(),optic:optic.motionStats()};}
 return {position:origin,radius,...phase,sweep:12+150*phase.progress,markCore:true,void59:true,void60:true,finish(){field.hide();optic.hide();core.visible=false;}};
}
