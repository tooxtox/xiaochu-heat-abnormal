// V59: original axial spatial ink. Anisotropic projected strands travel through real scene
// depth (not evenly spaced spokes in a 2D image). Deterministic on animation exposure.
import * as T from 'three';
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const rnd=x=>{const q=Math.sin(x*97.573+18.47)*43758.5453;return q-Math.floor(q)};
const mix=T.MathUtils.lerp;
const scratchA=new T.Vector3(),scratchB=new T.Vector3(),scratchN=new T.Vector3();
const colors={
 dark:['#e1d9e7','#b8b4cd','#9c76dc','#4cdbc9','#f7efff'],
 paper:['#37303f','#564653','#77577f','#547876','#1d2634'],
 marker:['#11ff1c','#08cd18','#0c9d13','#26e827','#12ff15'],
};
function streams(n=132,optical=false){
 return Array.from({length:n},(_,i)=>{
  const seed=37+49*i+(optical?24371:0),kind=i<n*.43?0:i<n*.84?1:2;
  // Uneven densities: narrow braids split, overlap and open into quiet sectors.
  const cluster=(Math.floor(rnd(seed+1)*11)+.5)/11*TAU;
  const angle=cluster+(rnd(seed+3)-.5)*(.16+rnd(seed+8)*.45)+rnd(seed+4)*.035;
  return {seed,kind,angle,twist:(rnd(seed+10)-.5)*(optical?.36:.55),
   bias:(rnd(seed+6)-.5)*.12,z0:optical?rnd(seed+9)*.35:kind===0?-.57+rnd(seed+9)*.47:kind===1?-.12+rnd(seed+9)*.36:.08+rnd(seed+9)*.37,
   len:optical?.45+.52*rnd(seed+5):kind===0?.44+.50*rnd(seed+5):kind===1?.62+.30*rnd(seed+5):.30+.54*rnd(seed+5),
   radius:(optical?1.13:1.27)+(optical?1.18:kind===0?1.68:kind===1?1.10:1.45)*rnd(seed+7),flare:(optical?.15:.27)+rnd(seed+11)*(optical?.46:1.06),
   fade:.44+.52*rnd(seed+13),thick:optical?(kind===2?.007+.006*rnd(seed+2):.0035+.0035*rnd(seed+2)):kind===2?(.006+.014*rnd(seed+2)**2):kind===1?.004+.006*rnd(seed+2):.0026,
   color:kind===0?1:i%9===0?3:i%7===0?2:i%13===0?4:0,steps:kind===2?18:24,
   rhythm:rnd(seed+14),direction:rnd(seed+16)>.5?1:-1};
 });
}
export function createDepthField(scene,{marker=false,optical=false}={}){
 const root=new T.Group();root.name='V59 axial depth ink';scene.add(root);
 const list=streams(optical?79:132,optical),linePos=new Float32Array(115200),lineColor=new Float32Array(linePos.length);
 const stripPos=new Float32Array(115200),stripColor=new Float32Array(stripPos.length);
 function geometry(a,b){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.BufferAttribute(b,3).setUsage(T.DynamicDrawUsage));g.setDrawRange(0,0);return g;}
 const lg=geometry(linePos,lineColor),sg=geometry(stripPos,stripColor);
 const line=new T.LineSegments(lg,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.80,fog:false,depthWrite:false,depthTest:!optical,toneMapped:false}));
 const strip=new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.88,fog:false,depthWrite:false,depthTest:!optical,toneMapped:false}));
 line.frustumCulled=strip.frustumCulled=false;line.renderOrder=optical?4:1;strip.renderOrder=optical?4:1;root.add(line,strip);
 let l=0,s=0;
 const axis=new T.Vector3(),right=new T.Vector3(),vertical=new T.Vector3(),center=new T.Vector3(),tmp=new T.Vector3();
 const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3();
 const color=new T.Color(),shade=new T.Color();let palette=null;
 function push(arr,cl,offset,p,col){arr[offset]=p.x;arr[offset+1]=p.y;arr[offset+2]=p.z;cl[offset]=col.r;cl[offset+1]=col.g;cl[offset+2]=col.b;return offset+3;}
 function segment(a,b,c1,c2,width,eye){
  if(l+6>linePos.length)return;
  l=push(linePos,lineColor,l,a,c1);l=push(linePos,lineColor,l,b,c2);
  if(width<.018||s+18>stripPos.length)return;
  scratchA.copy(b).sub(a);scratchB.copy(eye).sub(a);scratchN.crossVectors(scratchA,scratchB).normalize().multiplyScalar(width);
  A.copy(a).add(scratchN);B.copy(a).sub(scratchN);C.copy(b).add(scratchN);D.copy(b).sub(scratchN);
  for(const [p,col] of [[A,c1],[B,c1],[C,c2],[C,c2],[B,c1],[D,c2]])s=push(stripPos,stripColor,s,p,col);
 }
 function update(camera,options={}){
  const {origin,radius,hit=-1,charge=0,strength=1,place=0,direction,legacyProgress,legacyAge=0}=options;
  const legacy=legacyProgress!=null,age=legacy?legacyAge:hit;
  const held=Math.floor(age*12+1e-6)/12;
  const release=legacy?1:hit>=0?1-smooth((hit-.32)/1.54):0;
  const buildup=legacy?0:hit<0?smooth((charge-.10)/.88):0;
  const power=(legacy?.89:Math.max(buildup*.72,release))*strength;
  root.visible=!!origin&&power>.035;if(!root.visible)return 0;
  line.material.opacity=marker?1:optical?Math.min(.82,.19+power*.67):Math.min(.90,.25+power*.76);strip.material.opacity=marker?1:optical?Math.min(.80,.18+power*.62):Math.min(.94,.32+power*.70);
  palette=marker?colors.marker:place===1?colors.paper:colors.dark;
  // The source is a genuine point in 3D. The ray field follows the firing axis
  // toward the observer, slight directional offset reveals parallax between planes.
  axis.copy(optical?camera.position.clone().sub(origin):(direction??camera.position.clone().sub(origin))).normalize();
  center.copy(camera.position).sub(origin);
  const dist=Math.max(radius*3.8,center.dot(axis));
  if(center.dot(axis)<dist*.45)axis.copy(center).normalize();
  right.crossVectors(axis,new T.Vector3(0,1,0)).normalize(); if(right.lengthSq()<.01)right.set(1,0,0);
  vertical.crossVectors(right,axis).normalize();
  const front=legacy?.52+.48*smooth(legacyProgress+.35):hit>=0?.42+.58*smooth(hit/.37):.50+.37*buildup;
  const tick=legacy?held*1.8:held,clock=legacy?held*3.8:held;
  l=0;s=0;
  const point=new T.Vector3(),prev=new T.Vector3();
  for(const strand of list){
   const {seed,kind,steps}=strand;
   if((kind===2||kind===1)&&rnd(seed+22)>Math.min(1,power+.19))continue;
   let start=strand.z0,end=Math.min(.96,strand.z0+strand.len);
   if(kind>0){const drift=legacy?.09*legacyProgress:hit<0?(1-buildup)*.065:Math.min(hit,1.4)*.11*strand.direction;start+=drift;end+=drift;}
   end=Math.min(.94,end,front+.045*rnd(seed+18));if(end-start<.04)continue;
   const baseAngle=strand.angle+strand.bias*Math.sin(tick*.78+seed),rad=strand.radius;
   color.set(palette[strand.color]);
   // Along one strand the angle bends and radius flutes, rather than all
   // straight radial spokes converging to the same exact pixel.
   function sample(q,out){
    const z=mix(start,end,q),travel=Math.max(0,z);
    const angle=baseAngle+strand.twist*(q*.24+q*q*.49)+
      Math.sin(q*6.+seed*.21+clock*1.6)*(.006+kind*.004)+
      Math.sin(q*15.+seed)*.004;
    const pinch=1-.15*Math.exp(-Math.abs(z)*16);
    const r=radius*(rad+strand.flare*(travel*.68+travel*travel*.55))*pinch*(1+.083*Math.sin(q*TAU+seed*.11));
    out.copy(origin).addScaledVector(axis,z*dist).addScaledVector(right,Math.cos(angle)*r)
      .addScaledVector(vertical,Math.sin(angle)*r*(.76+.15*strand.rhythm));
    // Fault discontinuity at a longitudinal band, not a full-screen wobble.
    const seam=!optical&&Math.sin(q*7.+seed)>.97?.035*radius:0;
    out.addScaledVector(right,seam*Math.sin(seed+clock));
    return out;
   }
   sample(0,prev);
   for(let j=1;j<=steps;j++){
    const q=j/steps;sample(q,point);
    // Broken ink passages with irregular starts and caps, not regular dotted rays.
    const hole=rnd(seed+7*Math.floor(j/3))<(optical?.045:.075)&&q>.24&&q<.84;
    if(!hole){
     const taper=Math.sin(Math.PI*q)**.52;
     const crest=.79+.21*Math.sin((q+(kind===0?.17:.08)*clock)*7.+seed*.19)**2;
     const gain=Math.min(1,strand.fade*(.45+.55*taper)*crest*(legacy?1.33:.64+power*.36));
     shade.copy(color).multiplyScalar(marker?Math.max(.49,gain):gain);
     const w=radius*strand.thick*(.34+.66*taper)*(kind===2?.88+.12*Math.sin(q*18+seed):1);
     segment(prev,point,shade,shade,w,camera.position);
    }
    prev.copy(point);
   }
  }
  // Open, interrupted cross-sectional cuts: each slice lies at a different
  // actual distance, occludes against objects and accelerates in perspective.
  const arcCount=optical?3:legacy?7:release>0?6:4;
  for(let k=0;k<arcCount;k++){
   const s0=12+k*119,depth=legacy?-.15+k*.098:(hit<0?-.12+k*.102:Math.min(.91,-.078+k*.083+hit*.30));
   if(depth>front||depth>.91)continue;
   const radiusHere=radius*(1.43+.82*rnd(s0)+1.7*Math.max(0,depth));
   const arcStart=rnd(s0+1)*TAU,span=.47+rnd(s0+2)*2.0,steps=32;
   color.set(palette[k%4===1?3:k%3===0?2:0]);shade.copy(color).multiplyScalar(marker?.79:.35+power*.40);
   for(let j=0;j<steps;j++){
    const u=j/steps;if(rnd(s0+Math.floor(j/4)*7)<.23)continue;
    function arc(q,out){
     const a=arcStart+span*q+.12*Math.sin(depth*10+clock*.6),r=radiusHere*(1+.036*Math.sin(a*9+seedOf(k)));
     return out.copy(origin).addScaledVector(axis,depth*dist+Math.sin(a*5+k)*radius*.14)
      .addScaledVector(right,Math.cos(a)*r).addScaledVector(vertical,Math.sin(a)*r*.84);
    }
    arc(u,prev);arc((j+1)/steps,point);segment(prev,point,shade,shade,radius*.008,camera.position);
   }
  }
  lg.setDrawRange(0,l/3);sg.setDrawRange(0,s/3);for(const g of [lg,sg]){g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;}
  return l/6;
 }
 function seedOf(k){return k*1.83+6.7;}
 function hide(){root.visible=false;}
 root.visible=false;
 return {update,hide,root};
}
