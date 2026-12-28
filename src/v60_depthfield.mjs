// V60: ink packets actually travel along pre-authored 3-D trajectories.
// No per-frame random reseeding, and no need for camera motion to see flow.
import * as T from 'three';
const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const rnd=x=>{const q=Math.sin(x*97.573+18.47)*43758.5453;return q-Math.floor(q)};
const fract=x=>x-Math.floor(x),mix=T.MathUtils.lerp;
const colors={
 ember:['#ffecb1','#eb9566','#ff501e','#b7e3ed','#fffde7'],
 dark:['#e5d9fd','#bcb7d5','#b18aff','#67f0db','#fdf5ff'],
 paper:['#30313f','#564653','#75578a','#467d79','#202938'],
 marker:['#11ff1c','#08d918','#0cbd13','#26ff27','#12ff15'],
};
const scratchA=new T.Vector3(),scratchB=new T.Vector3(),scratchN=new T.Vector3();
function tracks(n,optical){
 return Array.from({length:n},(_,i)=>{
  const seed=307+47*i+(optical?25319:0),kind=i<n*.38?0:i<n*.79?1:2;
  const cluster=(Math.floor(rnd(seed+1)*13)+.5)/13*TAU,angle=cluster+(rnd(seed+3)-.5)*(.12+.50*rnd(seed+9));
  return {seed,kind,angle,twist:(rnd(seed+10)-.5)*.75,bias:(rnd(seed+6)-.5)*.14,
   phase:rnd(seed+17),speed:.78+2.25*rnd(seed+18)**1.3,
   radius:(optical?1.10:1.21)+(optical?1.25:1.65)*rnd(seed+7),
   flare:.08+(optical?.52:1.08)*rnd(seed+11),
   length:.10+.38*rnd(seed+5)**.82,width:(kind===2?.005+.013*rnd(seed+2)**1.7:.0027+.006*rnd(seed+2)),
   fade:.50+.50*rnd(seed+13),color:i%9===0?3:i%7===0?2:i%13===0?4:kind===0?1:0,
   reverse:kind===0&&rnd(seed+16)>.44,steps:kind===2?13:20,
   zMin:optical?.006:kind===0?-.59:kind===1?-.14:.14,
   zMax:kind===0&&!optical?.56:.955,
  };
 });
}
export function createDepthField(scene,{marker=false,optical=false}={}){
 const root=new T.Group();root.name='V60 moving ink packet flow';scene.add(root);
 const list=tracks(optical?95:152,optical),linePos=new Float32Array(138240),lineColor=new Float32Array(linePos.length);
 const stripPos=new Float32Array(138240),stripColor=new Float32Array(stripPos.length);
 function geometry(a,b){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.BufferAttribute(b,3).setUsage(T.DynamicDrawUsage));g.setDrawRange(0,0);return g;}
 const lg=geometry(linePos,lineColor),sg=geometry(stripPos,stripColor);
 const line=new T.LineSegments(lg,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.80,fog:false,depthWrite:false,depthTest:!optical,toneMapped:false}));
 const strip=new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.88,fog:false,depthWrite:false,depthTest:!optical,toneMapped:false}));
 line.frustumCulled=strip.frustumCulled=false;line.renderOrder=strip.renderOrder=optical?4:1;root.add(line,strip);
 let l=0,s=0;const axis=new T.Vector3(),right=new T.Vector3(),vertical=new T.Vector3(),center=new T.Vector3();
 const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3();
 const color=new T.Color(),shadeA=new T.Color(),shadeB=new T.Color();let stats={packets:0,segments:0,heads:[]};
 function push(arr,cl,offset,p,col){arr[offset]=p.x;arr[offset+1]=p.y;arr[offset+2]=p.z;cl[offset]=col.r;cl[offset+1]=col.g;cl[offset+2]=col.b;return offset+3;}
 function segment(a,b,c1,c2,width,eye){
  if(l+6>linePos.length)return;
  l=push(linePos,lineColor,l,a,c1);l=push(linePos,lineColor,l,b,c2);
  if(width<.014||s+18>stripPos.length)return;
  scratchA.copy(b).sub(a);scratchB.copy(eye).sub(a);scratchN.crossVectors(scratchA,scratchB).normalize().multiplyScalar(width);
  A.copy(a).add(scratchN);B.copy(a).sub(scratchN);C.copy(b).add(scratchN);D.copy(b).sub(scratchN);
  for(const [p,col] of [[A,c1],[B,c1],[C,c2],[C,c2],[B,c1],[D,c2]])s=push(stripPos,stripColor,s,p,col);
 }
 function update(camera,options={}){
  const {origin,radius,hit=-1,charge=0,strength=1,place=0,direction,legacyProgress,legacyAge=0,time=0}=options;
  const legacy=legacyProgress!=null,age=legacy?legacyAge:hit;
  const release=legacy?1:hit>=0?1-smooth((hit-.40)/1.47):0,buildup=legacy?0:hit<0?smooth((charge-.06)/.89):0;
  const power=(legacy?.96:Math.max(buildup*.78,release))*strength;
  stats={packets:0,segments:0,heads:[]};root.visible=!!origin&&power>.028;if(!root.visible)return 0;
  const palette=marker?colors.marker:place===1?colors.paper:options.thermal?colors.ember:colors.dark;
  line.material.opacity=marker?1:Math.min(.93,(optical?.28:.23)+power*.72);strip.material.opacity=marker?1:Math.min(.94,.29+power*.70);
  axis.copy(optical?camera.position.clone().sub(origin):(direction??camera.position.clone().sub(origin))).normalize();
  center.copy(camera.position).sub(origin);
  const dist=Math.max(radius*3.8,center.dot(axis));
  if(center.dot(axis)<dist*.45)axis.copy(center).normalize();
  right.crossVectors(axis,new T.Vector3(0,1,0)).normalize();if(right.lengthSq()<.01)right.set(1,0,0);
  vertical.crossVectors(right,axis).normalize();
  // Both use a continuous clock. Legacy uses the actual montage age,
  // which is deliberately not the previous V59's stepped pose variable.
  const collapse=legacy?0:hit<0?buildup:0;
  const expand=legacy?smooth(legacyProgress+.20):hit>=0?smooth(hit/.32):0;
  const front=legacy?.80+.16*expand:hit>=0?.48+.48*expand:.95;
  const absolute=Number.isFinite(time)?time:0;
  l=0;s=0;
  const point=new T.Vector3(),prev=new T.Vector3();
  for(let index=0;index<list.length;index++){
   const strand=list[index],{seed,kind,steps}=strand;
   // Do not flicker lines on/off by re-randomizing. Every lane owns immutable
   // seeds, speed, length, phase, and curve; only packet head/tail travels.
   const dir=(legacy?(strand.reverse&&kind===0?-1:1):hit<0?-1:strand.reverse&&kind===0?-1:1);
   const speed=strand.speed*(legacy?1.80:hit<0?.72+.58*collapse:1.16+.39*expand);
   const localClock=legacy?age:hit;
   const rangeStart=strand.zMin,rangeEnd=Math.min(strand.zMax,front),maxRange=strand.zMax-strand.zMin;
   // The wrap interval includes empty space for the tail to leave before
   // the same packet loops in from the remote end. There is no visible teleport.
   const period=maxRange+.48;
   const packetCount=kind===0?2:kind===2?2:3;
   for(let k=0;k<packetCount;k++){
    const phase=fract(strand.phase+k/packetCount+.013*absolute)*period;
    const flow=localClock*speed*dir+phase;
    const locus=rangeStart-.22+fract(flow/period)*period;
    const length=strand.length*(legacy?.60+.47*expand:hit<0?.77-.28*collapse:.47+1.02*expand*(.66+.34*release))*(1+.11*Math.sin(localClock*6.1+seed*.023+k*1.9));
    // Both neighboring repeats are clipped against the depth range. A head
    // can pass out of view while its trailing end is still physically visible.
    for(const offset of [-period,0,period]){
     const head=locus+offset,tail=head-dir*length;
     const a=Math.max(rangeStart,Math.min(head,tail)),b=Math.min(rangeEnd,Math.max(head,tail));if(b-a<.012)continue;
     stats.packets++;
     if(index<12&&k===0&&offset===0)stats.heads.push({id:index,head,tail,a,b});
     const baseAngle=strand.angle+strand.bias*Math.sin(absolute*.19+seed*.12);
     color.set(palette[strand.color]);
     const angularRate=strand.twist*(dir>0?1:-1);
     // A spatial point for a world-depth z, independent of the current packet.
     // Near ends sweep faster in perspective; trajectories do not teleport on reflow.
     function sample(z,out){
      const travel=Math.max(0,z),phaseZ=(z+.55)/1.52;
      const angle=baseAngle+angularRate*(phaseZ*.25+phaseZ*phaseZ*.44)+.018*Math.sin(z*9+seed*.23+absolute*.63)+.005*Math.sin(z*17+seed);
      const compression=1-.22*collapse*Math.exp(-Math.abs(z)*3.5);
      const bulge=1-.09*Math.exp(-Math.abs(z)*18);
      const r=radius*(strand.radius+strand.flare*(travel*.63+travel*travel*.62))*compression*bulge*(1+.038*Math.sin(z*12+seed*.11));
      out.copy(origin).addScaledVector(axis,z*dist).addScaledVector(right,Math.cos(angle)*r)
       .addScaledVector(vertical,Math.sin(angle)*r*(.77+.14*rnd(seed+14)));
      return out;
     }
     function colorAt(z,col){
      const q=clamp((z-tail)/(head-tail||1)),tip=smooth(q/.26)*(1-.32*smooth((q-.91)/.09));
      const gain=strand.fade*(.19+.81*tip)*(legacy?.91:.45+.55*power);
      col.copy(color).multiplyScalar(marker?Math.max(.27,gain*1.18):gain);
     }
     const n=Math.max(2,Math.ceil(steps*(b-a)/Math.max(.16,length)));
     sample(a,prev);colorAt(a,shadeA);
     for(let j=1;j<=n;j++){
      const z=mix(a,b,j/n),q=clamp((z-tail)/(head-tail||1));sample(z,point);colorAt(z,shadeB);
      const width=radius*strand.width*(.32+.68*smooth(q/.35))*(kind===2?1.15:1);
      segment(prev,point,shadeA,shadeB,width,camera.position);prev.copy(point);shadeA.copy(shadeB);
     }
    }
   }
  }
  // Broken cross-section waves are swept along depth independently. Their
  // angular profile is fixed, so motion is expansion and passage, not a flicker.
  const sliceCount=optical?5:9;
  for(let k=0;k<sliceCount;k++){
   const seed=315+k*137,period=1.36,dir=collapse>0?-1:1;
   const rate=(.59+rnd(seed+7)*1.13)*(legacy?1.40:1),phase=fract(k/sliceCount+localAge(age)*rate*dir);
   const depth=-.28+period*phase;
   if(depth>front||depth>.925||(optical&&depth<0))continue;
   const radiusHere=radius*(1.32+.52*rnd(seed)+1.02*Math.max(0,depth));
   // Fade out just before leaving the visible tunnel and fade in from its far end.
   const env=smooth(phase/.10)*(1-smooth((phase-.84)/.16));
   const arcStart=rnd(seed+1)*TAU+.10*Math.sin(absolute*.46+k),span=.43+rnd(seed+2)*1.72,n=28;
   color.set(palette[k%4===1?3:k%3===0?2:0]);shadeA.copy(color).multiplyScalar(marker?.48+.46*env:.20+.49*power*env);
   function arc(q,out){
    const a=arcStart+span*q,r=radiusHere*(1+.026*Math.sin(a*9+k));
    return out.copy(origin).addScaledVector(axis,depth*dist+Math.sin(a*3+k)*radius*.095).addScaledVector(right,Math.cos(a)*r).addScaledVector(vertical,Math.sin(a)*r*.83);
   }
   for(let j=0;j<n;j++){if(rnd(seed+Math.floor(j/5)*7)<.16)continue;arc(j/n,prev);arc((j+1)/n,point);segment(prev,point,shadeA,shadeA,radius*.0055,camera.position);}
  }
  lg.setDrawRange(0,l/3);sg.setDrawRange(0,s/3);for(const g of [lg,sg]){g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;}
  stats.segments=l/6;return stats.segments;
 }
 function localAge(age){return Number.isFinite(age)?age:0;}
 function hide(){root.visible=false;stats={packets:0,segments:0,heads:[]};}
 function motionStats(){return stats;}
 root.visible=false;return {update,hide,root,motionStats};
}
