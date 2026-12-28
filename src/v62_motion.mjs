// Integrate camera distance on the existing beat grid. Each pulse adds a
// positive length to the track. It cannot send the camera backwards on decay.
import {strideAt,lens63} from './v63_stride.mjs';
import {smooth,sat} from './v48_print.mjs';
const mix=(a,b,p)=>a+(b-a)*p;
const clocks=new WeakMap();
function clock(data){
 let curves=clocks.get(data);
 if(curves)return curves;
 const events=data.v22Rhythm.pulses.filter(k=>k.kind==='beat'||k.tier===3);
 const sum=new Float64Array(events.length+1);
 for(let i=0;i<events.length;i++){
  const k=events[i];
  sum[i+1]=sum[i]+(.057+.066*k.strength)*(k.tier>=3?1.46:k.tier===2?1:.68);
 }
 curves=t=>{
  let a=0,b=events.length;
  while(a<b){const i=(a+b)>>>1;if(events[i].time<t-.134)a=i+1;else b=i}
  let metres=t+sum[a],speed=1;
  while(a<events.length&&events[a].time<t+.072){
   const f=sat((t-events[a].time+.072)/.206),delta=sum[a+1]-sum[a];
   metres+=delta*smooth(f);speed+=6*f*(1-f)*delta/.206;a++;
  }
  return [metres,speed];
 };
 clocks.set(data,curves);
 return curves;
}

export function paced(data,t,start,end){
 const measure=clock(data),[p,speed]=measure(t),z=measure(start)[0];
 const k=1/Math.max(.0001,measure(end)[0]-z);
 return [sat((p-z)*k),speed*k];
}

// z at the first and last frame, entry and exit lanes, lens and acceleration.
// The left shelter posts sit at x=-3.5. The narrowest interior aisle is ±3.4.
export const rails=[
 [23,9,-1.88,-.42,58,.15], [24,-11,-2.47,.81,69,.28],
 [24,-12,-2.62,1.08,64,.27], [24,-17,2.20,-.67,72,.20],
 [17,4,1.8,-.87,55,.12], [24,-24,2.38,-.75,68,.32],
 [25,-39,-2.42,.40,73,.24], [24,-21,-2.51,.71,68,.29],
 [25,8,1.42,-.86,57,.25], [8,-30,-.86,.34,70,.42],
 [9,1.9,-.44,.03,50,-.24],
];
export function setTiming(e,pov,data,cuts){
 const {stage,t}=e;
 const stride=data.v63?strideAt(data,t):null;
 e.stride63=stride;
 const tm=(lo,hi)=>stride?Math.max(lo,Math.min(hi,t+stride.delta)):t;
 [e.path,e.rate]=paced(data,tm(stage.start,stage.end),stage.start,stage.end);
 if(stride)e.rate*=stride.rate;
 if(pov){
  const [a,b]=cuts[pov.i];
  [pov.path,pov.rate]=paced(data,tm(a,b),a,b);
  if(stride){pov.stride63=stride;pov.rate*=stride.rate}
 }
}

export function escapeLens(cam,e){
 const {t,i,path:q,rate,age,hit,strength:amp,recoil}=e;
 const [start,end,from,to,fov,k]=rails[i];
 const run=i!==0&&i!==4&&i!==8&&i!==10;
 const pier=[2,5,7].includes(i),charge=i===8,breach=i===9,after=i===10;
 const up=smooth((age-.16)/.92),blow=hit<0?0:amp*Math.exp(-hit*4.8);
 const hold=smooth((hit+.73)/.6)-smooth((hit-.09)/.62);
 // Decelerate through the wave. During the breach, carry most of the
 // distance before impact, letting masonry land clear of the central lane.
 let u=q*(1-k+k*q),gain=1-k+2*k*q;
 if(breach||charge){
  const f=charge?.24:.44;
  u=(1-f)*q+f*smooth(q/.61);
  gain=1-f+f*6*sat(q/.61)*(1-sat(q/.61))/.61;
 }
 const mps=(start-end)*rate*gain;
 e.speed=mps;
 const z=mix(start,end,u);
 const cross=smooth(q*(breach?1.61:1.14));
 const bend=Math.sin(Math.PI*q)*Math.sin(q*5.6+i*.77)*(run?.61:.26);
 const still=1-smooth((hit+.26)/.89);
 const drift=(i%2?-1:1)*bend*(breach?still:.97);
 let x=mix(from,to,cross)+drift;
 // Re-centre before any second-storey slabs can reach the point of view.
 if(i===3||breach||charge)x*=1-.85*smooth((hit+.43)/.84);
 let y;
 if(after)y=1.44-.53*q;
 else if(breach)y=1.18-.42*smooth(age/.67)+.93*smooth((age-.72)/1.46)+.30*smooth((hit-.61)/.72);
 else if(charge)y=1.47+.38*up-.34*smooth(q);
 else if(i===6)y=1.55-.72*smooth(age/1.32)+.46*up*up+.58*smooth((age-2.4)/1.5);
 else if(i===5)y=4.83-4.03*smooth((age+.03)/2.22)+.76*smooth((hit+.59)/1.2);
 else if(i===7)y=.77-.16*smooth(age/1.18)+.71*smooth((hit+.62)/.81);
 else if(pier)y=1.42-.55*Math.sin(Math.PI*q)+.45*up+.38*smooth((hit+.55)/.74);
 else if(run)y=.84+.51*up-.29*Math.sin(u*6.28);
 else y=1.54+.13*up;
 const step=age*8.77+u*4.4;
 const stride=run?(1-.72*hold)*(1-.81*(1-still)):.12;
 cam.position.set(x+.034*stride*Math.sin(step),y+.029*stride*Math.sin(step*2)-.19*recoil,z);
 const sight=after?.25:run?.18+.82*up:.54+.46*up;
 const targetX=mix(x+(to-from)*.61,charge?.35:.64,sight);
 const dz=Math.max(7,z+63);
 const targetY=(after?4:i===6?3.26:charge?10.1:breach?8.8:pier?8.2:7.42)+.65*hold;
 const dive=i===5?.13*(1-smooth(age/2.08)):0;
 const tilt=mix(-.047,(targetY-y)/dz,sight)-dive;
 cam.up.set(0,1,0);cam.near=.075;cam.far=475;
 cam.lookAt(mix(x,targetX,18/dz),cam.position.y+18*tilt,z-18);
 // Banking follows a change of lane rather than the eighth-note cut grid.
 const turn=(i===5?.092:i===7?.062:run?.047:.016)*Math.sin(4.83*q+.56*i)*Math.sin(Math.PI*q);
 cam.rotateZ(turn+stride*.012*Math.cos(step)+recoil*.068);
 cam.zoom=1;
 cam.fov=fov+(run?3.2:1.1)*u-(charge?8.6:run?4.2:1.5)*hold+6.83*blow;
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
 if(e.stride63)lens63(cam,e.stride63);
}

// Scaling rotated canvas corners and rotating screen translation into local
// space prevents a subpixel gap on either side, even under simultaneous pan.
export function overscan(c,cam){
 const roll=.52*cam.roll,cs=Math.cos(roll),sn=Math.sin(roll);
 const x=cam.panX*.48,y=cam.panY*.48;
 const needX=Math.abs(cs)+(540*Math.abs(sn)+Math.abs(x*cs+y*sn)+2.4)/960;
 const needY=Math.abs(cs)+(960*Math.abs(sn)+Math.abs(y*cs-x*sn)+2.4)/540;
 const zoom=Math.max(1.012,1+(cam.zoom-1)*.53,needX,needY);
 c.translate(960+x,540+y);c.rotate(roll);c.scale(zoom,zoom);c.translate(-960,-540);
}
