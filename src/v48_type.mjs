import {ink,ivory,red,grad,line,dot,smooth,sat} from './v48_print.mjs';

// Glyph positions are derived from the measured line interval. The per-letter
// offsets are visual phrasing only, never used as word alignment.
export function run(c,text,x,y,size,color,weight=500,track=.04,vertical=false){
 const chars=Array.from(text);
 c.save(); c.font=weight+' '+size+'px Mincho48,"Noto Serif JP",serif';
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
 const pitch=size*(1+track),offset=(chars.length-1)*.5;
 chars.forEach((ch,i)=>{
  const a=(i-offset)*pitch;
  c.fillText(ch,x+(vertical?0:a),y+(vertical?a:0)-size*.045);
 });
 c.restore();
}

function shadow(c,pale,scale=1){
 const k=Math.hypot(c.getTransform().a,c.getTransform().b);
 c.shadowColor=pale?'#fff4dbf2':'#080515ed';
 c.shadowBlur=scale*11*k;c.shadowOffsetY=scale*2*k;
}

function veil(c,x,y,r,pale=false){
 const g=c.createRadialGradient(x,y,r*.05,x,y,r);
 g.addColorStop(0,pale?'#fff7e6c4':'#090912a8');
 g.addColorStop(.55,pale?'#fff6e27c':'#0e071873');
 g.addColorStop(1,pale?'#fff1df00':'#15112100');
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}

function divided(c,text,at,x,y,s,age,pale=false,vertical=false){
 const a=text.slice(0,at),b=text.slice(at);
 const size=Math.min(s,(vertical?738:708)/(Math.max(a.length,b.length)*1.12));
 const gap=size*.71,d=Math.exp(-age*11);
 c.save();c.translate(x,y);
 const color=pale?ink:ivory;
 shadow(c,pale);
 if(vertical){
  run(c,a,b?gap:0,-42-21*d,size,color,500,.105,true);
  if(b)run(c,b,-gap,62+28*d,size,color,500,.105,true);
 }else{
  run(c,a,b?-48-27*d:0,b?-gap:0,size,color,600,.079);
  if(b)run(c,b,50+31*d,gap,size,color,500,.079);
 }
 c.shadowColor='transparent';
 if(b){
  if(vertical)line(c,0,-235,0,235-280*d,red,2);
  else line(c,-236,0,236-301*d,0,red,2);
  dot(c,vertical?0:236-301*d,vertical?235-280*d:0,5,red);
 }
 c.restore();
}

function subtitles(c,l,prev,age){
 let s=l.translation;
 if(!s)return;
 if(s==='已经')s='已经近在咫尺';
 const held=prev&&(prev.translation===s||prev.translation==='已经'&&s==='近在咫尺');
 c.save();
 c.globalAlpha=held?1:.74+.26*smooth(age/.088);
 grad(c,935,145,['#07081900','#09081680','#06081aa8']);
 const size=Math.min(36,1470/(s.length*1.105));
 c.font='400 '+size+'px "Noto Sans SC",sans-serif';
 c.fillStyle='#fff9e9';c.textAlign='center'; c.textBaseline='middle';
 c.shadowBlur=5;c.shadowColor='#0a0812';c.shadowOffsetY=2;
 const chars=[...s];
 chars.forEach((ch,i)=>c.fillText(ch,960+size*1.104*(i-(chars.length-1)*.5),1002));
 c.restore();
}

function apparatus(c,text,n,age,layout){
 const {mode,pale,style,face}=layout;
 const eye=mode==='eye'||style?.startsWith('eye');
 const impact=n===126,repeat=n>=23&&n<=30||n>=118&&n<=125;
 const color=pale?ink:ivory;
 if(repeat||impact||n===31){
  const step=impact||n===31?8:n-(n>=118?118:23);
  const size=impact||n===31?105:74+step*7;
  const close=eye||mode==='hand'||mode==='portrait'||face!==null;
  const y=close?802:530;
  c.save();c.translate(960,y);
  const u=sat(age*2),d=Math.exp(-age*14);
  if(close)gradStrip(c,0,0,1270,184,ink);
  else veil(c,0,0,824,pale);
  if(!close&&step<8){
   for(let i=1;i<4;i++){
    c.save(); c.globalAlpha=(1-i*.23)*(.35+d*.12);
    const k=1-i*.17-u*.04;
    run(c,text,0,-(1-k)*462,size*k,color,400,.25); c.restore();
   }
  }
  shadow(c,close?false:pale);
  run(c,text,0,4+9*d,size,close?ivory:color,700,.24);
  c.shadowColor='transparent';
  for(let i=0;i<8&&step<8;i++)dot(c,(i-3.5)*25,size*.74,i===step?5:2.1,i<=step?red:color);
  c.restore();return;
 }
 if(eye||mode==='hand'&&n>5&&n<92){
  const w=Math.min(1664,119+text.length*88),sz=Math.min(77,(w-100)/text.length/1.08);
  c.save();gradStrip(c,960,817,w,sz*1.64,ink);
  run(c,text,960,818,sz,ivory,500,.078);c.restore();return;
 }
 const first=n<=4||n>=92&&n<=95;
 const right=face!==null?face<.5:n===3||n===6||n===18;
 const x=first?(right?1620:338):right?1420:500;
 if(n===69&&text.split('　').length===3){
  veil(c,x,506,580,pale);
  shadow(c,pale);
  text.split('　').forEach((word,i)=>run(c,word,x+(1-i)*144,392+i*102,94,color,500,.12,true));
  return;
 }
 const at=({1:6,3:5,4:8,5:3,6:3,7:6,8:5,18:3,19:5,20:4,21:5,
  32:3,33:5,34:7,35:7,46:4,47:7,48:7,49:5,60:4,61:5,62:5,63:6,64:4,
  66:6,67:8,68:6,69:3,70:7,92:6,93:4,94:5,100:6,101:3,103:6,
  104:6,105:9,113:3,114:5})[n]||Math.ceil(text.length/2);
 if(text.length<4){veil(c,x,520,565,pale);run(c,text,x,520,140,color,600,.22);return;}
 const vertical=first||[5,8,21,34,46,49,61,64,67,69,101,104,114].includes(n);
 const px=vertical&&!first?x<960?314:1605:x;
 veil(c,px,506,first?557:667,pale);
 divided(c,text,at,px,499,first?80:vertical?88:105,age,pale,vertical);
}

function gradStrip(c,x,y,w,h,color){
 c.fillStyle=color+'ef';c.fillRect(x-w/2,y-h/2,w,h);
 c.fillStyle=red; c.fillRect(x-w/2-4,y-h/2,5,h);
}
export function lyrics48(c,l,n,lines,age,frame,music){
 const text=l.text.replace('お別かれ','お別れ').replace('手放なす','手放す');
 const {layout,x,y,step}=frame;
 c.save();
 const d=Math.exp(-age*14);
 switch(layout){
  case 'verse':
   veil(c,x,503,632,frame.light);
   divided(c,text,({2:4,59:6,95:8,115:4,116:5})[n],x,507,102,age,frame.light,n!==59);
   break;
  case 'silhouette':
   veil(c,x,471,557);
   for(let j=0;j<Math.min(6,step);j++){
    c.save();c.globalAlpha=.22-.026*j;
    run(c,text,x+(n<=45?-1:1)*(j+1)*63,444+13*j,74,ivory,400,.13,true);c.restore();
   }
   shadow(c,false);run(c,text,x,492,Math.min(109,804/(text.length*1.1)),ivory,600,.095,true);
   break;
  case 'eye': {
   const size=text.length<6?101:78;
   shadow(c,false);
   run(c,text,960+18*d,y,size,ivory,600,.20);
   if(n<=16){
    c.shadowColor='transparent';const half=size*text.length*.59;
    line(c,960-half,y,960-half+half*2*smooth(age*4),y,red,5);
   }
   break;
  }
  case 'star':
   if(step<8){
    run(c,text,x,y+6,82+step*3.2,ivory,500,.20,true);
    line(c,x+94,y-172,x+94,y+174-90*d,red,2.1);
    dot(c,x+94,y-172+step*49,5.6,red);
   }else{
    run(c,text,x+15,y,72,ivory,500,.12);
    dot(c,x,y+95,7,red);
   }
   break;
  case 'flight':
   shadow(c,false);
   run(c,text,960,769,Math.min(88,1540/text.length/1.2),ivory,500,.18);
   break;
  case 'coast':
   veil(c,x,463,490);
   divided(c,text,({79:6,80:6,81:6,82:7,96:5,97:4})[n],x,492,83,age,false,true);
   break;
  case 'core':
   if(n===107&&text.includes('熱異常')){
    const k=smooth((age-.37)/.28),a=text.split('熱異常');
    const s=111+130*k+music.onset*5;
    run(c,a[0],960,237,49,ivory,400,.18);
    run(c,'熱異常',969+31*(1-k),516,s,red,800,.16);
    run(c,'熱異常',960,513,s,ivory,800,.16);
    run(c,a[1],960,773,48,ivory,400,.18);
   }else run(c,text,960,510,59,ivory,500,.12,true);
   break;
  case 'fracture':
   veil(c,458,503,630);
   if(step>0){
    for(let k=0;k<step;k++){
     c.save();c.globalAlpha=.16/(1+k*.54);
     run(c,text,481,289-75*k,62,ivory,500,.07); c.restore();
    }
   }
   divided(c,text,step===0?2:4,465,539,131,age);
   break;
  default: apparatus(c,text,n,age,frame);
 }
 c.restore();
 subtitles(c,l,lines[n-2],age);
}
