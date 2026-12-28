import {expose} from './v62_rim.mjs';

// Artwork is in 1920 x 1080 composition space. All marks are seeded in subject
// coordinates, so an arbitrary seek doesn't change the print or the skyline.
export const ink='#161822', ivory='#fff5e1', red='#f0442a', tau=2*Math.PI;
export const sat=x=>Math.min(1,Math.max(0,x)), smooth=x=>sat(x)**2*(3-2*sat(x));
export const frac=x=>x-Math.floor(x), rnd=x=>frac(Math.sin(x*127.1+31.76)*43758.5453);
export function stroke(c,color,w=1){ c.strokeStyle=color;c.lineWidth=w;c.stroke(); }
export function line(c,x,y,u,v,color,w=1){
 c.beginPath(); c.moveTo(x,y); c.lineTo(u,v); stroke(c,color,w);
}
export function dot(c,x,y,r,color){
 c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
export function grad(c,y,h,colors){
 const g=c.createLinearGradient(0,y,0,y+h);
 colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));
 c.fillStyle=g;c.fillRect(0,y,1920,h);
}
export function paper(c,r,t){
 // Sparse, tinted paper fibres plus a finer rotating ink grain, in the same
 // logical space at all output sizes. No framebuffer readback.
 if(!r.paper48){
  const tile=r.makeCanvas(384,384),g=tile.getContext('2d'),im=g.createImageData(384,384);
  let s=117;
  const n=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<im.data.length;i+=4){
   const light=n()>.52;
   im.data[i]=light?255:25; im.data[i+1]=light?245:18; im.data[i+2]=light?222:31;
   im.data[i+3]=(n()*n()*43)|0;
  }
  g.putImageData(im,0,0);
  for(let j=0;j<560;j++){
   const x=n()*384,y=n()*384;
   line(g,x,y,x+2+n()*6,y+n()*4-2,j%3?'#170c211e':'#fff8eb36',n()+.3);
  }
  r.paper48=c.createPattern(tile,'repeat');
 }
 const f=Math.floor(t*10+1e-6)%5;
 c.save(); c.translate(-f*59,-f*31); c.globalAlpha*=.68; c.fillStyle=r.paper48; c.fillRect(0,0,2180,1220); c.restore();
}

// The mint dye and pink eyes retain a trace of the original colour. Cache the
// three-colour separations per pose, never the transformed/composited frame.
function separation(r,key,cold){
 const plates=r.plates48??=new Map(), id=key+(cold?'B':'R');
 if(plates.has(id))return plates.get(id);
 const im=r[key],w=im.width,h=im.height,canvas=r.makeCanvas(w,h),g=canvas.getContext('2d',{willReadFrequently:true});
 g.drawImage(im,0,0);
 const f=g.getImageData(0,0,w,h),p=f.data;
 const ramps=cold?[[9,18,44],[42,72,127],[119,164,199],[252,249,228]]:[[18,17,29],[62,48,63],[180,146,128],[255,247,223]];
 for(let i=0;i<p.length;i+=4){
  if(!p[i+3])continue;
  const v=(p[i]*.27+p[i+1]*.64+p[i+2]*.09)/255;
  const tint=sat((p[i]-p[i+1]-23)/90);
  const u=Math.min(2.999,v*3.05),k=u|0,rem=u-k;
  for(let j=0;j<3;j++){
   const tone=ramps[k][j]*(1-rem)+ramps[k+1][j]*rem;
   const base=p[i+j]*(cold?.10:.22)+tone*(cold?.90:.78);
   p[i+j]=base*(1-tint*.82)+[253,55,37][j]*tint*.82;
  }
 }
 g.putImageData(f,0,0);
 if(plates.size>=7)plates.delete(plates.keys().next().value);
 plates.set(id,canvas); return canvas;
}
export function actor(c,r,key,x,bottom,h,cold=false){
 const im=separation(r,key,cold),w=h*im.width/im.height;
 c.drawImage(im,x-w/2,bottom-h,w,h);
 if(r.light62)expose(c,r,key,im,x,bottom,w,h,cold);
}

// An etched, off-centre photosphere. The little breaks around the rim run
// independently of the disc, with a single moving point at the rim's speed.
export function eclipse(c,x,y,r,t,energy=0,light=false){
 c.save();c.translate(x,y);
 const outer=light?ivory:ink;
 const glow=c.createRadialGradient(0,0,r*.92,0,0,r*1.38);
 glow.addColorStop(0,light?'#fdf2ccbd':'#ff361fb0');glow.addColorStop(.29,'#fa422e52');glow.addColorStop(1,'#ee401500');
 dot(c,0,0,r*1.39,glow);
 dot(c,0,0,r+3,light?'#ec6740':ivory);
 dot(c,0,0,r,outer);
 for(let i=0;i<24;i++){
  const a=rnd(i+72)*tau+t*(i%2?.065:-.09),rr=r*(1.01+rnd(i+81)*.15);
  c.beginPath();c.arc(0,0,rr,a,a+.26+rnd(8*i)*2.6);
  stroke(c,i%3===0?'#fff1cdbc':i%4===0?'#e4321faf':'#260e245e',i%7===1?2:.9);
 }
 c.beginPath();
 for(let i=0;i<390;i++){
  const a=tau*(i/390+t*.003),v=rnd(i*4+47),d=r+5+v*11;
  const length=(2+v**7*37)*(1+energy*.6);
  c.moveTo(Math.cos(a)*d,Math.sin(a)*d);
  c.lineTo(Math.cos(a+.003)*(d+length),Math.sin(a+.003)*(d+length));
 }
 stroke(c,'#ffe4c785',1.08);
 for(let i=0;i<3;i++){
  const a=t*(i%2?.26:-.19)+i*1.93,R=r*(1.15+i*.043);
  c.beginPath();c.arc(0,0,R,a,a+2.2);
  stroke(c,i===0?red:'#fff4e269',1.3);
  dot(c,Math.cos(a)*R,Math.sin(a)*R,i===0?6:3,i===0?red:ivory);
 }
 c.restore();
}

export function grid(c,t,base=890,speed=1,color=ink,title=false){
 // Power distribution at three depths, with an increasing cable sag.
 c.save();c.fillStyle=color;
 for(let i=0;i<60;i++){
  const x=i*38-130-t*speed*2,y=base-15-rnd(i*13)*95;
  c.globalAlpha=.28+rnd(i*31)*.16;
  c.fillRect(x,y,41+rnd(i+4)*68,base-y+330);
  c.fillRect(x+7,y-8,18,9);
  if(i%3===0)c.fillRect(x+20,y-42,2,42);
 }
 for(let j=0;j<2;j++){
  const stride=j?990:415, slide=t*speed*(j?24:7),off=j?48:141;
  const mast=i=>[i*stride+off-slide,base-(title?(j?86:56):j?545:205)-rnd(i*3+j)*110];
  c.globalAlpha=j?.92:.47;
  for(let i=-1;i<=8;i++){
   const [x,y]=mast(i),[u,v]=mast(i+1),s=j?1:.42;
   if(u<0||x>1930)continue;
   c.save();c.translate(x,y);c.scale(s,s);c.rotate(.032*Math.cos(i));
   c.fillRect(-7,-32,14,1140);
   c.fillRect(-74,0,148,6);c.fillRect(-51,74,102,5);
   c.fillRect(-35,116,30,55);c.fillRect(0,128,31,58);
   for(let k=-1;k<2;k+=2){
    line(c,k*64,3,0,58,color,4);
    for(const a of [25,53,68]){
     c.fillRect(k*a-2,-16,4,17);
     for(let b=0;b<3;b++)c.fillRect(k*a-5,-18+b*4,10,2.6);
    }
   }
   for(let a=12;a<22;a++)c.fillRect(-13,a*27,27,2.5);
   c.restore();
   for(let k=0;k<5;k++){
    const dx=[-68,-25,53,68,33][k]*s,dy=(k===4?70:-16)*s;
    c.beginPath();c.moveTo(x+dx,y+dy);
    c.quadraticCurveTo((x+u)*.5+dx,(y+v)*.5+dy+(105+k*24)*s,u+dx,v+dy);
    stroke(c,color,(j?1.7:1)*(k===4?1.65:1));
   }
  }
 }
 c.restore();
}

export function sea(c,t,horizon,x){
 grad(c,horizon,1080-horizon,['#386e9b','#203f7b','#101d43']);
 const level=1080-horizon;
 for(let j=0;j<4;j++){
  c.beginPath();
  for(let k=0;k<260;k++){
   const i=k+j*265,z=rnd(i*33+12),s=z*z;
   const y=horizon+2+s*level+Math.sin(t*2.2+i)*s*3;
   const a=j===0?x+(rnd(i*51)-.5)*(150+s*560):rnd(i*47)*2110-80;
   const dx=a+Math.sin(t*(1.7+z)+i)*s*24;
   const l=(4+38*rnd(i*38))*(1+s);
   c.moveTo(dx,y); c.lineTo(dx+l*.42,y-1-3*s); c.lineTo(dx+l,y);
  }
  stroke(c,['#fff2ceab','#8cb8d89c','#bdd9f048','#0a1c498f'][j],j===0?2.6:1.4);
 }
 line(c,0,horizon,1920,horizon,'#ffead7b8',2);
}
export function dust(c,t,cold,amount=62){
 c.save();
 for(let i=0;i<amount;i++){
  const d=rnd(i+1)**4,k=frac(rnd(i*3)+t*(.021+.036*d)),
   x=frac(rnd(i+7)-t*(.004+.033*d))*1920+Math.sin(i+t)*16, y=1140-k*1260;
  c.globalAlpha=(.32+d*.66)*Math.sin(k*Math.PI);
  const a=i+Math.sin(t*1.25+i)*1.5,w=(1.8+12*d)*(1+.4*Math.sin(t*3+i));
  const color=i%5?ivory:cold?'#adcaff':red;
  line(c,x,y,x+Math.cos(a)*w,y+Math.sin(a)*w,color,1+d*3);
 }
 c.restore();
}
