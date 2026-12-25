import {ink,ivory,red,tau,frac,sat,smooth,rnd,grad,actor,grid,sea,dot,line,stroke,eclipse,paper,dust} from './v48_print.mjs';
import {drawInterlude,drawSwallow} from './v48_interlude.mjs';
import {run,lyrics48} from './v48_type.mjs';
import {montageAt,isPaperMontage} from './v30_montage.mjs';
import {glitchToggle} from './glitch.mjs';

const dawn=['#9293b0','#e1c4af','#f1b55f','#e25132','#661932'];
const dusk=['#242948','#586b99','#acaeb7','#fac393','#d15545'];
const tide=['#122964','#437abe','#94b6db','#f9ccbc'];
const flare=['#280e21','#9c1e2b','#f74426','#fa7e39','#501625'];
const pigment=['#34263a','#5c3143','#bf4335','#ea6940','#682441'];
function sky(c,colors){grad(c,0,1080,colors);}

function fly(c,t,x,y,width,angle,color){
 drawSwallow(c,x,y,width,angle,frac(t*4.3),color);
}

function title(c,t,r,m,end){
 const age=end?t-238:t, x=600+12*age;
 sky(c,end?dusk:dawn);
 if(end){
  c.fillStyle='#0a152e6e'; c.fillRect(0,0,1920,1080);
  eclipse(c,x,384,Math.max(12,292-160*smooth(age/3.8)),t,0,true);
 }else eclipse(c,x,445,366+age*9,t,m.onset*.65);
 grid(c,age,980,1.1,ink,true);
 if(!end)actor(c,r,'v17Profile',463+age*8,1185,1133+age*12);
 // Three offset matrices are reunited in the reactor.
 const a=end?smooth(age/.7):.87+.13*smooth(age*3);
 c.save();c.globalAlpha=a;
 const cx=1375, y=474;
 if(end){
  run(c,'最後の信号',cx,y,66,ivory,500,.29);
  run(c,'小初',cx,y+102,30,ivory,500,.31);
 }else{
  for(let i=0;i<3;i++){
   const d=Math.exp(-Math.max(0,t-.05*i)*8),xx=cx+(i-1)*(237+16*d),
   yy=y+([0,63,16][i]-42)*d;
   run(c,'熱異常'[i],xx+3+d*7,yy+2,219,'#f64428',700);
   run(c,'熱異常'[i],xx,yy,219,ink,700);
  }
  line(c,1035,639,1715,639,'#1e1425ae',1.6);
  run(c,'詞・曲　いよわ',1195,695,36,ink,600,.11);
  run(c,'小初',1662,695,36,ink,600,.24);
 }
 c.restore();
 const q=end?age/3.7:age/2.8;
 if(q<=1)fly(c,t,1030+1040*q,176-60*Math.sin(q*4.7),64+50*q,-.18*Math.cos(q*5),end?ivory:ink);
 dust(c,t,end,62);
}

// An unbroken horizontal strip across both irises. Each erasure destroys a
// separate slice of the print while the original pupil stays visible.
function eye(c,t,r,n,age,m){
 const erase=n>=9&&n<=17,cold=n===65||n===102||!erase&&t<112.724;
 const index=erase?Math.min(n-9,7):0;
 const q=erase?sat((t-29.727875)/5.238):sat(age/2.7);
 sky(c,cold?tide:pigment);
 const top=erase?161-index*4:112,H=erase?614+index*6:739;
 const w=(erase?2070:1940)+q*154+m.onset*6, xx=960+Math.sin(q*5)*28;
 c.save();c.beginPath();c.rect(0,top,1920,H);c.clip();
 actor(c,r,'eyes',xx,490+w*.267,w*941/1672,cold);
 if(erase){
  for(let i=0;i<=index;i++){
   const y=top+H*[.11,.8,.17,.96,.31,.74,.03,.88][i];
   const k=smooth(age*9),x=(i%2?1250:0)+(i===index?630*(1-k):0);
   c.fillStyle=i===index?red:ink;
   c.fillRect(x,y,550+rnd(i)*500,4+13*rnd(i+8));
   line(c,x,y-9,x+685,y-9,ivory,1.8);
  }
 }
 c.restore();
 line(c,0,top,1920,top,ivory,1.4);
 line(c,0,top+H,1920,top+H,ivory,1.4);
 if(!erase)dust(c,t,true,29);
 return {layout:'eye',y:erase?873:914};
}

function blackStar(c,t,r,m,n,age){
 const blue=n>=83,step=Math.min(8,n-(blue?83:50)),p=(step+sat(age*2))/9;
 const x=blue?580:1326, y=blue?441:478;
 sky(c,blue?tide:flare);
 const rad=262+137*p+smooth(age/.38)*5;
 eclipse(c,x,y,rad,t,m.onset);
 if(blue)sea(c,t,773,x);else grid(c,t-62.45,1020,1.12);
 // Phases accumulate instead of moving the reading position at every repeat.
 for(let i=0;i<=step;i++){
  const a=(i-4)*.228-1.58+t*.019-(blue?2.45:1.2);
  const X=x+(rad+82)*Math.cos(a),Y=y+(rad+82)*Math.sin(a);
  dot(c,X,Y,10,ivory);
  if(i!==step)dot(c,X+(4-i)*2.6,Y,9.5,ink);
  else dot(c,X,Y,6,red);
 }
 const close=step===8;
 const pose=blue?(close?'fear':'v16Look'):(close?'v17Brace':'v17Profile');
 const actorX=blue?1457:close?332:448;
 actor(c,r,pose,actorX+(blue?-1:1)*p*32,close?1248:1150,(close?blue?1390:1240:1096)+85*p+m.onset*5,blue);
 dust(c,t,blue);
 return {layout:'star',x,y,step};
}

function wing(c,t,r,m,n,age){
 const start=n===98?194.266875:91, q=sat((t-start)/2.55);
 const path=p=>[-130+p*2260,581-378*Math.sin(p*2.93)+65*Math.sin(p*7.5)];
 const head=path(q);
 c.beginPath();
 for(let i=0;i<=104;i++){
  const [x,y]=path(q*i/104);c.lineTo(x,y);
 }
 stroke(c,'#f0402bcd',2.7);
 for(let i=0;i<50;i++){
  const p=q-i*.007;
  if(p<0)break;
  let [x,y]=path(p);dot(c,x,y+Math.sin(31*i)*i*.51,1.9+i*.019,ivory);
 }
 fly(c,t,...head,110+Math.sin(q*Math.PI)*132,Math.atan2(head[1]-path(q-.01)[1],22.6));
}

function coast(c,t,r,m,n,age){
 const last=n>=96,cool=n!==99,dx=last? t-188.994:t-123.355;
 const x=last?1360:558,y=423+10*dx;
 sky(c,cool?tide:dusk);
 eclipse(c,x,y,207+40*Math.sin(dx*.5),t,m.onset,true);
 sea(c,t,661,x);
 if(n===98||n===99){
  if(n===98)wing(c,t,r,m,n,age);
  else{
   grid(c,age,957,1.32);
   for(let i=0;i<9;i++)fly(c,t+i,110+240*i+230*age,204+182*rnd(i)+Math.sin(t*2+i)*12,47+rnd(i)*83,-.15,ink);
  }
 }else{
  const wide=n===96||n===81;
  const pose=wide?'full':n===79?'v16Look':n===80?'peace':last?'sad':'v16Reach';
  const sx=last? n===97?340:439 : n===82?1560:1450;
  if(wide){
   c.save();c.translate(0,1752);c.scale(1,-1);c.globalAlpha=.33;
   actor(c,r,pose,sx,876,682+dx*6,true);c.restore();
   for(let i=0;i<6;i++){
    c.beginPath();c.ellipse(sx,877,93+frac(t*.42+i/6)*376,13+frac(t*.42+i/6)*26,0,0,tau);
    stroke(c,'#f5edde63',1.4);
   }
  }
  actor(c,r,pose,sx,wide?882:1170,wide?682+dx*6:1180+22*age,true);
 }
 dust(c,t,true,50);
 return {layout:n===98||n===99?'flight':'coast',x:n===97?986:last?858:927};
}

function silhouette(c,t,r,m,n,age){
 const hush=n<=45,st=hush?37:71, step=n-st,center=hush?574:1355,sign=hush?1:-1;
 const profile=hush?'v17Profile':'v17Dial',p=step+sat(age*2);
 sky(c,hush?dusk:pigment);
 eclipse(c,center+sign*80,430,287+13*p,t,m.onset,true);
 for(let i=Math.min(4,step);i>0;i--){
  c.save(); c.globalAlpha=.11+.048*(4-i);
  actor(c,r,profile,center-sign*(i*116+46),1151,1160-i*15,hush); c.restore();
 }
 actor(c,r,step>=7?(hush?'peace':'v16Shield'):profile,center+sign*(12*p-72),1170,1183+p*9,hush);
 c.save();
 // Crossing cables occlude the shoulder, never the face.
 for(let i=0;i<4;i++){
  c.beginPath();c.moveTo(-10,765+i*39);c.quadraticCurveTo(620,964+i*27,1930,670+i*89);
  stroke(c,i===0?red:ink,i===3?6:2);
 }
 c.restore();
 dust(c,t,hush);
 return {layout:'silhouette',x:hush?1432:489,step};
}

function core(c,t,r,m,n,age){
 const y=504;
 sky(c,flare);
 const p=smooth((t-212.57)/1.5),q=smooth((t-214.52)/.7);
 const rad=270+p*139+q*692+m.onset*6;
 eclipse(c,960,y,rad,t,m.onset);
 const burst=smooth((t-213.815)/.28);
 for(let i=0;i<200;i++){
  const a=i*2.4+Math.sin(t*.34)*.11,length=1600*rnd(i+47)**2;
  let start=rad+6+rnd(i*4)*50,stop=start+length*(.15+burst);
  line(c,960+Math.cos(a)*start,y+Math.sin(a)*start,960+Math.cos(a)*stop,y+Math.sin(a)*stop,i%5?'#feeace66':'#180f2599',i%4===0?2.4:1.05);
 }
 for(let j=0;j<14;j++){
  const a=j*2.42+.25*t,R=rad+58+235*rnd(j),X=960+R*Math.cos(a),Y=y+R*Math.sin(a);
  fly(c,t+j,X,Y,62+rnd(j+4)*117,a+1.57,ink);
 }
 dust(c,t,false,120);
 return {layout:'core'};
}

// Each phrase separates another long triangular sliver from the portrait.
function fracture(c,t,r,m,n,age){
 const step=n-108,p=sat((t-215.236)/5.353),x=1360-49*p;
 sky(c,pigment);
 eclipse(c,x,415,387,t,m.onset);
 const sprite=r.shard48??=r.makeCanvas(1500,1080),ctx=sprite.getContext('2d');
 ctx.clearRect(0,0,1500,1080);
 actor(ctx,r,step===4?'v16Shield':step===3?'v17Brace':'fear',797,1290,1437+47*p);
 for(let i=0;i<=10;i++){
  const y=i*151-200,skew=128*(rnd(i*4)-.5);
  const d=glitchToggle.enabled?(rnd(i*3)-.5)*(6+step*20+Math.exp(-age*9)*96):0;
  c.save();c.translate(x-750+d,0);
  c.beginPath();c.moveTo(0,y);c.lineTo(1500,y-260+skew);
  c.lineTo(1500,y-109+128*(rnd((i+1)*4)-.5));c.lineTo(0,y+151.5);c.closePath();c.clip();
  c.drawImage(sprite,0,0);
  if(glitchToggle.enabled)line(c,0,y,1500,y-260+skew,i%2?red:ink,3+step);
  c.restore();
 }
 dust(c,t,false,102);
 return {layout:'fracture',step};
}

function artwork(c,t,r,m,n,age){
 if(t<2.795875||t>=238){title(c,t,r,m,t>=238);return {layout:'title'};}
 if(n===2||n===59||n===115||n===116||n===95){
  const warm=n===59||n>114, p=sat(age/(warm?2.74:5.35));
  sky(c,warm?flare:n===2?dawn:dusk);
  const x=n>114?486:1350;
  eclipse(c,x,445,318+p*66,t,m.onset,n===95||n===116);
  grid(c,age,1055,.71);
  const pose=n===2?'v17Dial':n===59?'v16Shield':n===95?'peace':n===115?'v16Look':'v17Profile';
  actor(c,r,pose,x,1160,1116+p*67+m.onset*5,n===95);
  dust(c,t,!warm);
  return {layout:'verse',x:x>960?475:1440,light:n===2};
 }
 if(n>=9&&n<=17||n===65||n===102)return eye(c,t,r,n,age,m);
 if(n>=37&&n<=45||n>=71&&n<=78)return silhouette(c,t,r,m,n,age);
 if(n>=50&&n<=58||n>=83&&n<=91)return blackStar(c,t,r,m,n,age);
 if(n>=79&&n<=82||n>=96&&n<=99)return coast(c,t,r,m,n,age);
 if(n===106||n===107)return core(c,t,r,m,n,age);
 if(n>=108&&n<=112)return fracture(c,t,r,m,n,age);
 return null;
}

// Hold the architecture for two display frames. Light, dust, swallows and the
// lettering keep their own 60 Hz clock. The cache is a single exposure, and
// never a previous-frame blend. A direct seek draws exactly the same exposure.
function negative(c,t,r,data,w,h,shot,render){
 const frame=Math.floor(t*30+1e-6),at=frame/30;
 let plate=r.negative48;
 if(!plate||plate.image.width!==w||plate.image.height!==h)
  plate=r.negative48={image:r.makeCanvas(w,h)};
 if(plate.frame!==frame||plate.fx!==data.cues.characterFx||plate.lyrics!==data.lyrics||plate.enabled!==glitchToggle.enabled){
  const g=plate.image.getContext('2d');
  g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
  g.clearRect(0,0,w,h);
  render(g,at);
  plate.face=r.protect?.find(f=>f.h>h*.096);
  plate.frame=frame;plate.fx=data.cues.characterFx;plate.lyrics=data.lyrics;
  plate.enabled=glitchToggle.enabled;
 }
 c.drawImage(plate.image,0,0,1920,1080);
 const style=montageAt(data,shot,at);
 const room=data.v40Stages.find(stage=>t>=stage.start&&t<stage.end)?.room;
 const pale=isPaperMontage(style)||(!style&&['rebuild-15','rebuild-16','rebuild-19','rebuild-23'].includes(room));
 const calm=t<24.253||t>=134.593&&t<188.994||t>=231.69;
 if(!data.v38GradeOff){
  // Retain cold shadows in the rooms and give the light a little colour.
  const glaze=c.createLinearGradient(0,0,260,1080);
  glaze.addColorStop(0,pale?'#737abe29':calm?'#35699740':'#330f2936');
  glaze.addColorStop(.58,pale?'#f3d2980f':calm?'#19328812':'#8520300d');
  glaze.addColorStop(1,pale?'#cb734333':calm?'#0b102956':'#14092461');
  c.fillStyle=glaze;c.fillRect(0,0,1920,1080);
 }
 if(t>=134.593&&t<167.983)drawInterlude(c,t,data,r);
 if(t>=90.215&&t<97.517){
  const p=(t-90.215)/7.302;
  fly(c,t,2180-2350*p,337-145*Math.sin(p*4),111+45*Math.sin(p*Math.PI),3.18,ink);
 }
 if(t>=231.69&&t<238){
  const p=sat((t-231.69)/6.31);
  const y=740-602*p+78*Math.sin(p*6);
  c.save();c.globalAlpha=smooth(p*9)*smooth((1-p)*9);
  fly(c,t,1220-1170*p,y,50+170*p,Math.PI+.41);c.restore();
 }
 dust(c,t,calm,calm?31:58);
 const face=plate.face;
 return {layout:'room',pale,style,mode:shot.mode,face:face?(face.x+face.w*.5)/w:null};
}

export function drawV48(c,t,r,data,w,h,shot,m,render){
 const lines=data.lyrics.lines,idx=lines.findIndex(l=>t>=l.time&&t<l.end);
 const l=lines[idx],n=idx+1,age=l?t-l.time:0;
 c.save(); c.setTransform(w/1920,0,0,h/1080,0,0);
 const composition=artwork(c,t,r,m,n,age)||negative(c,t,r,data,w,h,shot,render);
 paper(c,r,t);
 if(l)lyrics48(c,l,n,lines,age,composition,m);
 if(t>241.12){
  c.globalAlpha=smooth((t-241.12)/1.25);c.fillStyle='#0b0e1c';c.fillRect(0,0,1920,1080);
 }
 c.restore();
}
