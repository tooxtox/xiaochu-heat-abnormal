// Camera distance, not the song or its lyric clock. The tracked beat family
// (~181.8 BPM) is distinct from a verified downbeat; use actual transient
// strength for the accent and an occasional *derived* half-beat for the run.
const tau=2*Math.PI,sat=x=>Math.max(0,Math.min(1,x)),ease=x=>(x=sat(x),x*x*(3-2*x));
const envelope=(t,a,b,edge)=>ease((t-a)/edge)*ease((b-t)/edge);
const gates=[
 [24.26,45.70,.54], [46.64,68.15,.73], [68.96,90.20,.91],
 [112.91,134.24,.76], [145.70,166.62,.49],
 [188.98,207,.83], [207,231.60,1]
];
function pressure(t){
 let p=0;
 for(const [a,b,w] of gates)p=Math.max(p,w*envelope(t,a,b,.58));
 // Leave the thermal title and final loss readable; gather for the breach.
 if(t>213.6&&t<215.4)p*=1-.75*envelope(t,213.6,215.4,.47);
 return p;
}
function last(rows,t){
 let l=0,r=rows.length;while(l<r){const m=(l+r)>>>1;if(rows[m].time<=t)l=m+1;else r=m}return l-1;
}
export function strideAt(data,t){
 const rhythm=data.rhythm61,bs=rhythm.beats,i=last(bs,t),b=bs[i],next=bs[i+1];
 if(!b||!next||next.time-b.time>.6)return null;
 const w=pressure(b.time),strength=pressure(t);
 if(!w&&!strength)return null;
 const dt=next.time-b.time,u=sat((t-b.time)/dt),a=tau*u;
 // Integrated forward-only travel. At each tracked beat the original rail
 // coordinate is attained exactly. Velocity remains positive throughout.
 const split=w>.8&&b.strength>.72&&(i%4===2||i%4===3);
 const amp=w*(.62+.22*b.strength);
 const first=amp*(split?.35:1),second=split?amp*.65:0;
 const delta=dt*(first*Math.sin(a)/tau+second*Math.sin(2*a)/(2*tau));
 const rate=1+first*Math.cos(a)+second*Math.cos(2*a);
 const hit=rhythm.hits[last(rhythm.hits,t)];
 const thump=hit?Math.exp(-Math.pow((t-hit.time)/.083,2))*(.34+.66*hit.low)*hit.strength:0;
 // Bar/phrase breath: held wide shots alternate with quick inserts drawn
 // from the same camera, leaving all V62 story cuts in place.
 const phrase=(i>>1)%4,accent=.60+.40*b.strength;
 const punch=Math.exp(-9*u)*accent,sub=split&&u>=.5?.64*Math.exp(-15*(u-.5)):0;
 const impact=strength*(.44*punch+.26*sub+.45*thump);
 const crop=strength*(phrase===1?.058:phrase===3?.032:0)*ease(u/.09+.01);
 return {i,u,dt,delta,rate,strength,impact,crop,flow:i+u+delta/dt,split,phrase};
}
export function lens63(cam,s){
 if(!s||!s.strength)return;
 // A wider field as the camera launches; lateral accents lean in opposite
 // directions over pairs of beats, not random frame-to-frame shake.
 cam.fov+=s.impact*5.9;
 cam.zoom=(cam.zoom||1)*(1+s.crop);
 const side=s.phrase%2?1:-1;
 cam.rotateZ(side*(s.crop*.145+s.impact*.010));
 cam.rotateY(side*s.crop*.19);
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
}
const frac=x=>x-Math.floor(x),hash=i=>frac(Math.sin(i*27.119+3.13)*43758.5453);
// Vanishing-point hatch, printed into the scenic plate before any type.
// Each stream follows its own lane; across a wrap it is offscreen/invisible.
export function slipstream(c,s,seed,light){
 if(!s||s.strength<.3)return;
 const p=s.strength,thrust=s.impact,dx=933+45*Math.sin(seed*.69),dy=482+30*Math.cos(seed);
 c.save();c.lineCap='butt';
 for(let j=0;j<31;j++){
  const k=j+seed*47,a=tau*hash(k+80),flow=frac(hash(k+20)+s.flow*(.22+.21*hash(k+60)));
  const rx=Math.cos(a)*1170,ry=Math.sin(a)*670;
  const near=.46+1.28*flow*flow,tail=near-(.031+.117*thrust+.049*p)*(.42+.90*flow);
  const x=dx+rx*near,y=dy+ry*near,fade=ease(flow/.17)*ease((1-flow)/.18);
  if(x < -160||x>2080||y < -120||y>1200)continue;
  c.globalAlpha=fade*p*(.15+.42*thrust)*(.38+.62*hash(k+23));
  c.strokeStyle=light?(j%6===0?'#923529':'#384246'):(j%6===0?'#ef6844':'#ccdedc');
  c.lineWidth=.8+2.8*flow*flow+(j%6===0?1:0);
  c.beginPath();c.moveTo(dx+rx*tail,dy+ry*tail);c.lineTo(x,y);c.stroke();
 }
 c.restore();
}
export function lyricData45(input){
 // Mask every later edition switch, including the independent V61 L007,
 // V62 typography director and V54 finale palette. Keep all original
 // pre-V46 shot edits, bundled fonts, source words and JIZURA timing.
 const d={...input,v54Palette:false};
 for(const k of Object.keys(d))if(/^v\d+$/.test(k)&&Number(k.slice(1))>45)d[k]=false;
 return d;
}
