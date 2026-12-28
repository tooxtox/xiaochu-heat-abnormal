// V62. A single released bloom returns, scorched, in the laboratory.
// A single unbroken release uses the absolute score time, also on a seek.
import {actor,rnd,smooth,tau} from './v48_print.mjs';
import {drawV47Flower} from './v47_planar.mjs';

export const offering=t=>t>=99.86&&t<102.12;


function petals(c,t,burnt){
 const start=burnt?175.28:100.63;
 const age=t-start;
 if(age<0)return;
 const count=burnt?36:22;
 for(let i=0;i<count;i++){
  const p=(age-rnd(i)*.71)/(1.24+1.17*rnd(i+44));
  if(p<=0||p>=1)continue;
  const a=tau*rnd(i+47),turn=tau*(rnd(i+5)+p*(.45+.72*rnd(i)));
  const depth=.34+1.73*rnd(i+92);
  const k=depth*(burnt?7:9)*(1+.52*p);
  const x=(burnt?877:1010)+Math.cos(a)*46+depth*p*(Math.cos(a)*292+(burnt?176:-291));
  const y=(burnt?636:432)+Math.sin(a)*42-(357+depth*222)*p+Math.sin(2.4*turn)*23;
  c.save();
  c.globalAlpha*=smooth(p*10)*smooth((1-p)*4);
  c.translate(x,y);c.rotate(turn+.4*Math.sin(a+p*6));
  c.scale(k*(.13+.87*Math.abs(Math.sin(2*turn))),k);
  c.fillStyle=burnt?['#fc9940','#d54420','#ffc576','#161222'][i%4]:['#db553f','#8b191a','#fde6d3','#b22d2c'][i%4];
  if(burnt&&i%4!==3){c.shadowBlur=k*.9;c.shadowColor='#ff391a'}
  c.beginPath();c.moveTo(0,1.5);
  c.bezierCurveTo(-1.11,.14,-.82,-1.46,0,-.95);
  c.bezierCurveTo(.9,-1.37,1.22,.04,0,1.5);c.fill();
  c.restore();
 }
}

function garden(c,r,t){
 // Match the red centre in the establish, on the palm and above the empty bench.
 const rise=smooth((t-100.58)/1.62);
 const sink=smooth((t-100.83)/1.29);
 if(t<99.86){
  const push=smooth((t-97.51)/2.35);
  actor(c,r,'v17Profile',426+106*push,1218,1100+112*push,true);
  return;
 }
 if(offering(t)){
  actor(c,r,'hand',1420+339*sink,1215+695*sink,966,false);
 }
 if(t>=102.69){
  const p=smooth((t-102.69)/2.71);
  actor(c,r,'sad',1354-279*p,1289+386*p,1290+740*p,true);
 }
 const alpha=1-smooth((t-102.01)/.68);
 if(alpha>0){
  drawV47Flower(c,1017-419*rise,422-305*rise,100+35*rise,t+4*rise,true,alpha,true);
 }
 petals(c,t,false);
}

function laboratory(c,r,e){
 const {t}=e;
 if(t<178.49){
  const rise=smooth((t-175.24)/1.34);
  const fall=1-smooth((t-175.75)/.73);
  if(fall>0)drawV47Flower(c,885+rise*32,648-67*rise,67-28*rise,t+rise*14,false,fall,true);
  petals(c,t,true);
 }else{
  const p=smooth((t-178.49)/4.61);
  actor(c,r,'v16Look',1474-103*p,1256,1068+196*p,true);
 }
}

export function replaceGesture(c,r,e){
 const {t,phase,stage}=e;
 switch(stage.segment){
 case 2:
  actor(c,r,'v17Dial',1452+70*phase,1213,1090+96*phase,true);
  break;
 case 4:
  actor(c,r,'v16Look',1550-138*phase,1282,1262+114*phase);
  break;
 case 13:
  actor(c,r,'fear',476+68*phase,1221,1337+118*phase);
  break;
 case 15: garden(c,r,t);break;
 case 22: laboratory(c,r,e);break;
 // Other former inserts stay on the moving road, the bridge and the collapse.
 }
}

// The last petals char at the limb of the sun. Incoming flecks accelerate
// radially, then travel outwards with the pressure wave. Use the projected
// limb from this very frame so they follow the lean of the street camera.
export function drawCinders(c,e,sun){
 if(e.i!==9||e.hit< -1.72||e.hit>1.15||sun.z<=0)return;
 const outward=e.hit>=0,t=e.hit,x=sun.x*1920,y=(1-sun.y)*1080,R=sun.z*1080;
 c.save();c.translate(x,y);
 for(let i=0;i<67;i++){
  const delay=rnd(i+699)*.37,span=.56+.82*rnd(i+18);
  const q=outward?(t-delay*.46)/(span*.73):1+(t+delay)/span;
  if(q<=0||q>=1)continue;
  const k=outward?q*(1.87-.87*q):1-q*q;
  const m=(outward?-1:1)*(i%2?1:-1);
  const angle=tau*rnd(i+106)+m*(1-k)*(.28+rnd(i)*.6);
  const radius=R+(510+869*rnd(i+66))*k;
  const size=(3.8+17*rnd(i+47)**3)*(.35+.83*k);
  const len=size*(outward?6.6-4*q:1.7+q*4.16);
  c.save();
  c.rotate(angle);c.translate(radius,0);
  c.globalAlpha=.92*smooth(q*8)*smooth(6*(1-q));
  c.rotate(-.27*m+.12*Math.sin(i+q*10));if(outward)c.rotate(Math.PI);
  const spin=Math.sin(5*q+i*16);
  c.fillStyle=i%3?'#351018':'#fa6b25';c.strokeStyle='#ffb353';
  c.lineWidth=Math.max(.92,size*.11);
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(size,-size*spin,len,0);
  c.quadraticCurveTo(size,size*(.92+.47*spin),0,0);c.fill();c.stroke();
  c.fillStyle='#ffe3a0';c.fillRect(-.06*size,0,size*.64,1.35);
  c.restore();
 }
 c.restore();
}
