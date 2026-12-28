// Selective lyric direction for the V62 camera. Text always comes from the
// current lyric file. Coordinates are composed in the 1920 by 1080 print area.
import {smooth,sat,rnd,line as rule} from './v48_print.mjs';
import {glitchToggle} from './glitch.mjs';

const ivory='#fff0d2',ash='#dae5ee',carbon='#170e17',ember='#ff5d25',red='#902312';
const font=(size,bold=800)=>bold+' '+size+'px Mincho48, "Noto Serif JP", serif';
const accent=x=>x===red||x===carbon;
const mix=(x,y,u)=>x+(y-x)*u;
const port=t=>(t>=55.75&&t<61.35)||(t>=128.6&&t<134.35)||(t>=189.2&&t<193.55);
const set=new Set([1,2,3,4,5,6,7,8,11,17,18,19,22,24,26,28,29,31,33,34,35,36,37,38,
 39,40,41,42,44,45,46,47,48,49,51,54,55,56,57,58,59,60,61,62,63,64,65,66,
 67,68,69,70,71,72,73,74,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,
 96,97,98,99,100,101,102,104,105,106,107,108,109,110,111,112,113,114,115,120,121,122,123,124,126]);
export const directed62=lyric=>!!lyric&&set.has(Number(lyric.id.slice(1)));
const colorOf=(state,t)=>state.inkTone==='paper'||port(t)||(!state.inkTone&&state.plan==='light')?carbon:ivory;

function glyph(c,g,x,y,size,color,lift=0,bold=800){
 const dark=accent(color),dye=dark?'#fff1d4':'#1b070f';
 c.font=font(size,bold);c.textBaseline='middle';c.textAlign='center';
 c.lineJoin='round';c.lineWidth=Math.max(2.4,size*.048);
 c.strokeStyle=dark?'#fff0d6ba':'#180913de';
 c.shadowBlur=6;c.shadowColor=dye;
 c.strokeText(g,x,y);
 c.shadowBlur=0;
 if(lift){
  c.fillStyle=dark?'#d64c28':ember;
  c.fillText(g,x+lift,y+size*.022);
 }
 c.fillStyle=color;c.fillText(g,x,y);
}

// Alternate precise locked type with one-way tracking. Entry is staggered
// over a small fraction of the line, never requiring a per-character LRC.
function run(c,str,x,y,size,ink,age,options={}){
 const {vertical=false,tracking=.09,dir=1,snap=1,bold=800,accentAt=-1,tilt=0}=options;
 const gs=Array.from(str),step=size*(1+tracking);
 if(!gs.length)return;
 c.save();c.translate(x,y);c.rotate(tilt);
 for(let k=0;k<gs.length;k++){
  const progress=smooth((age-k*.013*snap)/(.13*snap+.002));
  const engage=1-progress;
  const off=(k-(gs.length-1)*.5)*step;
  const dx=vertical?0:off,dy=vertical?off:0;
  const face=k===accentAt?(accent(ink)?red:'#ffbd61'):ink;
  c.save();c.translate(dx+size*.32*engage*dir,dy-size*.09*engage);
  c.globalAlpha*=.23+.77*progress;
  glyph(c,gs[k],0,0,size,face,Math.max(1.6,size*(.024+.082*engage))*dir,bold);
  c.restore();
 }
 c.restore();
}

// A pair of discrete columns. Keep the street's vanishing point open.
function column(c,str,x,top,sz,ink,age,opts={}){
 const n=Array.from(str).length;
 if(!n)return;
 const h=Math.min(sz,(933-top)/((1.07*n)+.12));
 run(c,str,x,top+h*(.54+.535*(n-1)),h,ink,age,{vertical:true,tracking:.07,...opts});
}
function couple(c,text,at,x,y,h,ink,age,delta=94){
 const gs=Array.from(text);
 column(c,gs.slice(0,at).join(''),x,y,h,ink,age);
 column(c,gs.slice(at).join(''),x-h*1.24,y+delta,h*.85,ink,age-.034,{dir:-1});
}
function chord(c,str,x,y,maxW,h,ink,age,opts={}){
 const chars=Array.from(str);
 const size=Math.min(h,maxW/(Math.max(1,chars.length)*(1+(opts.tracking??.09))));
 run(c,str,x,y,size,ink,age,opts);
}

// Thin interrupted strokes along the baseline share the copper and soot
// colours of the live frame. They grow in the direction of travel.
function filament(c,x,y,width,age,ink,seed){
 const k=smooth(age/.18),n=seed*19;
 rule(c,x,y,x+width*k,y,ink,1.2);
 for(let j=0;j<15;j++){
  const p=rnd(n+j),a=x+width*p,d=width*(.003+.17*rnd(342+n+j)**3);
  if(p<k)rule(c,a,y+3*(j%3-1),a+Math.sign(d)*Math.min(Math.abs(d),Math.abs(width)*(k-p)),y+3*(j%3-1),j%4?ink:ember,1+3*rnd(n+5*j));
 }
}

function newLayer(w,h){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 return canvas;
}
function burnPlate(str){
 const out=newLayer(1600,580),p=out.getContext('2d');
 const gs=Array.from(str);
 const gradient=p.createLinearGradient(0,99,0,472);
 for(const [v,color] of [[0,'#ffce7a'],[.18,'#fff6d5'],[.62,'#ffedb9'],[.84,'#ffb348'],[1,'#ff5122']])gradient.addColorStop(v,color);
 p.textAlign='center';p.textBaseline='middle';
 p.font=font(368);p.lineJoin='round';
 for(let j=0;j<gs.length;j++){
  const x=800+(j-(gs.length-1)/2)*429,y=297+[-14,7,0][j];
  p.lineWidth=15;p.strokeStyle='#1c0710';p.strokeText(gs[j],x,y);
  p.lineWidth=8;p.strokeStyle='#b72b0c';p.strokeText(gs[j],x-1,y+3);
  p.lineWidth=2;p.strokeStyle='#ff9627';p.strokeText(gs[j],x,y);
  p.fillStyle=gradient;p.fillText(gs[j],x,y);
 }
 // Speckle and small horizontal fissures are fixed to the metal, so there
 // is no random sparkling while the reader is on the title.
 p.globalCompositeOperation='source-atop';
 for(let j=0;j<3850;j++){
  p.fillStyle=j%5===0?'#fff9db9d':'#79201353';
  const w=.55+18*rnd(j+48)**8;
  p.fillRect(145+1310*rnd(j+30),82+403*rnd(j+9000),w,.54+rnd(j)*1.4);
 }
 p.globalCompositeOperation='destination-out';
 for(let k=0;k<72;k++){
  const x=187+1182*rnd(k*57),y=112+344*rnd(k*31);
  p.fillRect(x,y,16+72*rnd(k+271),.75+1.7*rnd(k+312));
 }
 return out;
}

function title(c,state,plates){
 const {line,t}=state,txt=line.text,idx=txt.indexOf('熱異常');
 if(idx<0)return false;
 const left=txt.slice(0,idx),core=txt.slice(idx,idx+3),right=txt.slice(idx+3);
 const age=t-line.time,start=12844/60,until=t-start;
 const rupture=smooth((t-214.729)/.194),reveal=smooth(until/.082);
 const error=glitchToggle.enabled?1:0;
 if(until<-.074){
  const breathe=smooth(age/.64);
  chord(c,left,960,742-breathe*27,1180,119,ivory,age,{tracking:.21});
  filament(c,490,813,940,age,'#ff944b',107);
  return true;
 }
 if(!plates.has(core))plates.set(core,burnPlate(core));
 const layer=plates.get(core),s=.90+.10*reveal+.036*sat(until/.81);
 c.save();
 c.translate(960,602-29*reveal);
 const ink=c.createRadialGradient(0,0,38,0,0,811);
 ink.addColorStop(0,'#13010b94');ink.addColorStop(.66,'#26020a68');ink.addColorStop(1,'#24000600');
 c.fillStyle=ink;c.fillRect(-960,-737,1920,1320);
 c.scale(s,s);
 const flare=.87-.31*Math.sin(Math.PI*reveal);
 const fragment=error*(1-reveal+rupture);
 const alpha=(.35+.65*reveal)*(1-.95*rupture);
 if(alpha>.085){
  // Droplets stretch only luminous vertical sections of the three glyphs.
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=.39*alpha;
  for(let j=0;j<104;j++){
   const x=186+rnd(j*37)*1228,sy=228+rnd(37+j)*192;
   const w=1+rnd(j)*4,h=22+100*rnd(j+778);
   c.drawImage(layer,x,sy,w,h,x-800,sy-290,w,h*(1.35+1.38*reveal));
  }
  c.restore();
  if(fragment<.04){
   c.save();c.shadowBlur=22*flare;c.shadowColor='#ff3708';c.globalAlpha=alpha;
   c.drawImage(layer,-800,-290);c.restore();
  }else{
   const stride=10;
   c.save();c.globalAlpha=alpha;
   for(let j=0;j<580;j+=stride){
    const shift=(rnd(j+13)*2-1)*fragment*(31+356*rnd(j+7)**2);
    c.drawImage(layer,0,j,1600,stride,-800+shift,j-290,1600,stride);
   }
   c.restore();
  }
  c.save();c.globalAlpha=alpha*.59*error;
  for(let j=0;j<12;j++){
   const y=154+Math.floor(257*rnd(j+Math.floor(t*9)*37)),shift=9+72*rnd(j+76)**2;
   c.drawImage(layer,0,y,1600,2,-800+(j%2?shift:-shift),y-290,1600,2);
  }
  c.restore();
 }
 c.restore();
 if(t<214.813){
  c.save();c.globalAlpha=.97-.83*rupture;
  chord(c,left,584,274,713,52,ivory,age,{tracking:.31,bold:600});
  filament(c,259,323,665,age,'#ffb56b',2);
  c.restore();
 }
 if(t>214.526){
  const out=smooth((t-214.72)/.207);
  chord(c,right,mix(1386,960,out),mix(856,750,out),mix(786,1345,out),mix(71,138,out),ivory,t-214.526,{tracking:.12,dir:-1});
 }
 return true;
}

// The second observation is a scorched negative. The letters move around
// the pressure front on the pier, keeping a clear passage along its axis.
function orbit(c,txt,n,p,age,ink){
 const second=n>=83,b=second?n-83:n-54;
 const theta=second?[-.11,.29,.71,.94,1.11,1.37,1.62,1.86][b]:[.33,.68,1.24,1.78][b];
 const a=theta*Math.PI+(p-.5)*.22,chars=Array.from(txt);
 // Choose a reading axis at the cut, not separately on either side of the
 // meridian. Side columns read down, both limbs read left to right.
 const vertical=Math.abs(Math.cos(theta*Math.PI))>.73;
 const rx=524+5*b+34*p,ry=260+15*p;
 const cx=953+rx*Math.cos(a),cy=vertical?
    Math.max(394,Math.min(609,500+ry*Math.sin(a))):502+ry*Math.sin(a);
 c.save();c.translate(953,502);
 const sweep=Math.max(.12,1.28*smooth(age/.18));
 for(let k=0;k<3;k++){
  c.strokeStyle=k===1?(second?red:ember):ink;c.lineWidth=k===1?2.9:1.4;
  c.globalAlpha=.5-.118*k;
  const start=a-.82+k*.18;
  c.beginPath();c.ellipse(0,0,rx+138+11*k,ry+99+7*k,0,start,start+sweep);c.stroke();
 }
 c.restore();
 for(let j=0;j<chars.length;j++){
  const index=j-(chars.length-1)*.5;
  const offset=index*(144+4*p);
  const curl=(index*index-1.1)*(vertical?18:15);
  const x=vertical?cx-curl*Math.sign(Math.cos(a)):cx+offset;
  const y=vertical?cy+offset:cy-curl*Math.sign(Math.sin(a))-.135*offset*Math.cos(a)*Math.sign(Math.sin(a));
  c.save();c.translate(x,y);
  c.rotate(vertical?.055*index*Math.sign(Math.cos(a)):-.093*index*Math.sign(Math.sin(a)));
  glyph(c,chars[j],0,0,j===0?149+9*p:108+8*p,j===2?(second?red:'#ffbd61'):ink,j%2?2:-3);
  c.restore();
 }
}
function titleEcho(c,state,n,p,age,ink){
 const str=state.line.text;
 const pos=n-108;
 const spin=(pos%2?-1:1);
 const tension=smooth(age/.094);
 const inset=pos===0?'':str.slice(0,4),txt=str.slice(inset.length);
 const cx=pos===0?959:pos===1?1205:pos===2?728:963;
 const cy=[752,687,685,735][pos];
 const size=139+pos*8,skew=spin*(.055-.032*p);
 if(inset)run(c,inset,cx-303*spin,cy-164,81,ink,age,{tilt:skew,dir:spin});
 c.save();
 c.translate(cx,cy);c.rotate(skew);
 if(glitchToggle.enabled){
  for(let j=0;j<3;j++){
   c.save();
   c.beginPath();c.rect(-880,(-63+49*j),1760,13+j*5);c.clip();
   c.globalAlpha=(.9-.57*tension)*(.84-.21*j);
   chord(c,txt,spin*(83+185*(1-tension))*(j%2?1:-1),-8,1190,size,ember,age+.4);
   c.restore();
  }
 }
 chord(c,txt,0,0,1190,size,ink,age,{snap:.44,dir:-spin});
 filament(c,-545,104,1090,age,ember,n);
 c.restore();
}

// First and last approach. The final pass is drawn across the receding
// planes of the road. Successive strips converge towards the black disc.
function approach(c,state,n,p,age,ink){
 const late=n>110,wide=late?1427:1263;
 const start=1-smooth(age/.18),y=late?761:728;
 const scale=1-start*.28;
 const line=state.line.text;
 c.save();c.translate(960,y-86*start);c.scale(scale,scale);
 const m=late?smooth((state.t-231.08)/.35):smooth((state.t-45.22)/.5);
 c.globalAlpha*=1-m*(late?1:.54);
 if(glitchToggle.enabled){
  c.save();
  for(let i=1;i<4;i++){
   const v=i/4+m*.61;
   c.save();c.globalAlpha*=(1-v*.67)*.26;c.translate(0,-v*233);c.scale(1-v*.55,1-v*.7);
   chord(c,line,0,0,wide,154,ember,age+.21);c.restore();
  }
  c.restore();
 }
 chord(c,line,0,0,wide,149+12*p,ink,age,{tracking:.108+.08*p,snap:.64});
 filament(c,-wide*.48,113,wide*.96,age,ember,n);
 c.restore();
}

function print(c,state,plates){
 const {line,t}=state,txt=line.text,n=Number(line.id.slice(1)),age=t-line.time;
 const p=sat(age/(line.end-line.time)),q=smooth(p),ink=colorOf(state,t),dim=accent(ink);
 const split=(k,x,y,h,shade=ink,step=79)=>couple(c,txt,k,x,y,h,shade,age,step);
 const bar=(x,y,w,h,shade=ink,opts={})=>chord(c,txt,x,y,w,h,shade,age,opts);
 const strip=(x,y,w,shade=ember)=>filament(c,x,y,w,age,shade,n);
 if(n===107)return title(c,state,plates);
 if(n>=108&&n<=111){titleEcho(c,state,n,p,age,ivory);return true}
 if(n===31||n===126){approach(c,state,n,p,age,ink);return true}
 if(n>=54&&n<=57||n>=83&&n<=90){orbit(c,txt,n,p,age,port(t)?carbon:ivory);return true}
 switch(n){
 case 1:
  split(5,613-66*q,144+36*q,121,ash,126);break;
 case 2:{
  const h=115+14*q;
  chord(c,txt.slice(0,4),482-38*q,505,808,h,ash,age,{tracking:.23});
  chord(c,txt.slice(4),634-38*q,710,888,h+20,ivory,age-.066,{tracking:.22,accentAt:3});
  strip(128,609,743,'#f69965');break;
 }
 case 3: split(5,551-78*q,167,109,ash,113);break;
 case 4:{
  // Only the final column and the oscilloscope stay lit on the first rest.
  const a=smooth((t-21.35)/1.15),b=smooth((t-22.77)/.67);
  c.save();c.globalAlpha*=1-.74*b;
  column(c,txt.slice(0,4),683-142*q,152,105,ash,age);
  column(c,txt.slice(4,8),547-142*q,219,110,ivory,age-.08);
  c.restore();
  c.save();c.globalAlpha*=.67+.33*a;
  column(c,txt.slice(8),402-142*q,292,101,a<.53?ash:ivory,age-.18,{accentAt:0});
  strip(335-142*q,256,135);c.restore();
  break;
 }
 case 5: bar(964,772,1410,102,ivory,{tilt:-.058});break;
 case 6:
  column(c,txt.slice(0,3),1572,175,150,ivory,age);
  column(c,txt.slice(3),1390,231,78,ivory,age-.096);
  strip(1306,160,368);break;
 case 7:
  // Glowing name of the smoke over the empty road, clear of first contact.
  column(c,txt.slice(0,6),1652,148+52*q,100,ivory,age);
  column(c,txt.slice(6),279,202+21*q,99,ivory,age-.032,{dir:-1});break;
 case 8: split(6,455,126,102,ivory);break;
 case 11: case 17: bar(563,631-121*p,916,157,ivory,{tilt:-.055,tracking:.03,snap:.38});strip(114,728-121*p,877);break;
 case 18: bar(898,683,1388,133,ivory,{tracking:.17,tilt:.042});break;
 case 19:
  if(t<36.51)split(7,410,132,91,ink);
  else if(t<36.87)split(7,410,132,91,ivory);
  else bar(941,774,1550,101,ivory);
  break;
 case 22: bar(956,634,710,223,ivory,{snap:.28,tracking:.44});break;
 case 24:case 26:{
  // Converging street signs on the two shoulders of the road.
  const right=n===24;
  const shift=(right?1:-1)*(-122+184*q);
  bar((right?1271:646)+shift,697-105*p,943,127+27*q,ivory,{tilt:right?-.139:.139,dir:right?1:-1,snap:.28});
  break;
 }
 case 28: case 29: case 120: case 121: case 122: case 124:{
  const left=[28,121,122,124].includes(n);
  const size=102+23*q,x=left?514:1347;
  bar(x,731-67*q,847,size,ink,{tracking:.14,dir:left?1:-1,tilt:left?-.047:.047,snap:.43});
  strip(x-400,833-67*q,800,dim?red:ember);break;
 }
 case 33: split(5,1574-76*q,135,97,ivory,145);break;
 case 34:
  bar(960,696,1329,123,ivory,{tilt:-.054});
  strip(258,818,1326);break;
 case 35:
  column(c,txt.slice(0,4),1514,143,131,ivory,age);
  column(c,txt.slice(4),1348,219,87,ivory,age-.068,{accentAt:0,dir:-1});break;
 case 36: bar(960,541,880,269,ivory,{snap:.41,tracking:.48});break;
 case 37:case 38:{
  const x=n===37?1290:687;
  bar(x,658+86*p,992,141+24*q,ivory,{tilt:(n===37?-1:1)*.061,tracking:.08,snap:.36});
  strip(x-425,775+86*p,863);break;
 }
 case 41:
  bar(1127,612,1292,166,ivory,{tilt:-.079,snap:.38,tracking:.21});
  strip(501,767,1167);break;
 case 39:case 40:case 42:case 44:
  bar(947+18*q,708,1320,122+18*p,port(t)?carbon:ink,{tracking:.24,snap:.45});
  strip(354,811,1205);break;
 case 45:case 46:case 47:case 48:{
  const right=n%2===1;
  const sx=right?1621:363;
  const tone=port(t)?carbon:ivory;
  if(n<47)column(c,txt,sx,144,112,tone,age);
  else split(n===47?6:5,sx,126,97,tone,121);
  strip(sx-62,102,167,red);break;
 }
 case 49: bar(956,749,1509,116,port(t)?carbon:ivory,{tracking:.13});break;
 case 51: bar(665,610,962,174,ink,{tilt:-.073,snap:.52});break;
 case 58:case 91:{
  const x=n===91?354:1532,shade=port(t)?carbon:ivory;
  column(c,txt,x,154,108,shade,age,{accentAt:n===91?2:3});
  strip(x-74,132,154,n===91?red:ember);break;
 }
 case 59:
  split(5,556-107*q,143,114,ivory,148);break;
 case 60:{
  const shade=state.inkTone==='paper'?carbon:ivory;
  bar(959,740,1484,139,shade,{tracking:.20,accentAt:5});
  for(let i=0;i<3;i++){
   const k=sat((age-i*.13)/2.1);
   if(k<=0||k>=1)continue;
   c.save();c.globalAlpha=.5*Math.sin(k*Math.PI);
   c.beginPath();c.ellipse(960,406,372+498*k,253+145*k,0,.19,Math.PI-.19);
   c.strokeStyle=i===1?ember:shade;c.lineWidth=3.4-2.22*k;c.stroke();c.restore();
  }
  break;
 }
 case 61:{
  const word=txt.slice(0,1);
  chord(c,word,1525,300+47*q,393,274,dim?red:'#ffbf72',age,{tilt:-.06});
  column(c,txt.slice(1,5),1514,459+42*q,92,ink,age-.053);
  column(c,txt.slice(5),1318,361,133,ink,age-.093);
  break;
 }
 case 62:
  bar(960,738-q*24,1553,111,ink,{tracking:.08});
  strip(191,831,1504);break;
 case 63:
  split(5,1573,146,110,state.inkTone==='paper'?carbon:ivory,108);break;
 case 64:
  split(4,535,145,131,ivory,128);break;
 case 65:
  bar(909,733-q*42,1376,123,ivory,{tracking:.29});break;
 case 66:{
  const shade=ink;
  const x=age<2.01?973:812;
  chord(c,txt.slice(0,6),x-323,632,828,117,shade,age,{accentAt:4});
  chord(c,txt.slice(6),x+267,799,1003,116,shade,age-.079,{dir:-1});
  strip(x-90,708,816,dim?red:ember);break;
 }
 case 67:case 68:
  split(6,1601-64*q,168,106,t<115.54?carbon:ivory,110);break;
 case 69:{
  const words=txt.trim().split(/\s+/);
  for(const [j,word] of words.entries()){
   const x=401+j*552,y=447+j*130;
   chord(c,word,x,y,510,j===1?152:166,ivory,age-.076*j,{snap:.54,accentAt:0});
   strip(x-177,y+111,358);
  }
  break;
 }
 case 70:split(7,434,151,88,ivory,129);break;
 case 71:case 72:case 73:case 74:
  bar(n===74?593:962,756,1064,106+n%3*12,n===74?ivory:carbon,{snap:.44,dir:n%2?1:-1});break;
 case 78:
  bar(968,767,1563,132,ivory,{tilt:-.07});
  strip(255,904,1377);break;
 case 79: case 80:
  split(5,1590-69*q,141,111,ash,136);break;
 case 81:{
  const gs=Array.from(txt);
  for(const [j,g] of gs.entries()){
   const x=657+147*j,y=562+52*Math.sin(j*.67-2.4*p);
   glyph(c,g,x,y,105+j*3,ivory,3);
   c.save();c.globalAlpha=.26;
   c.translate(x,1414-y);c.scale(1,-.61);glyph(c,g,0,0,110,ash,-2);c.restore();
  }
  break;
 }
 case 82:
  chord(c,txt.slice(0,7),708,421,1143,142,carbon,age,{dir:-1,accentAt:5});
  chord(c,txt.slice(7),1136,680,1318,133,carbon,age-.081,{accentAt:0});
  strip(373,546,1175,red);break;
 case 92:{
  const x=1569-136*q;
  column(c,txt.slice(0,5),x,149,119,ash,age,{dir:-1});
  column(c,txt.slice(5),x-152,278,108,ivory,age-.098);
  strip(x-217,234,125,'#97d1e2');break;
 }
 case 93:case 94:
  split(4,n===93?1548:494,173,109,ash,144);break;
 case 95:
  column(c,txt.slice(0,4),654-128*q,171,131,ivory,age);
  column(c,txt.slice(4,8),493-128*q,274,101,ash,age-.08);
  column(c,txt.slice(8),353-128*q,382,94,ivory,age-.16);
  break;
 case 96:
  split(4,1572-74*q,155,116,port(t)?carbon:ivory,172);break;
 case 97:
  split(4,465+82*q,165,117,port(t)?carbon:ivory,146);break;
 case 98:
  bar(934,753-21*q,1390,133,ink,{tracking:.22,tilt:-.057});
  strip(361,867,1154);break;
 case 99:
  split(7,489-68*q,134,92,ivory,113);break;
 case 100:{
  const first=txt.slice(0,6),second=txt.slice(6);
  chord(c,first,562,368-35*q,932,161,ink,age,{accentAt:0,tilt:-.03});
  chord(c,second,1286,727+18*q,1038,145,ink,age-.079,{dir:-1,accentAt:0});
  strip(122,483-35*q,853,dim?red:ember);break;
 }
 case 101:
  split(3,1543,149,132,ink,151);break;
 case 102:
  bar(960,708,1412,123,ink,{tracking:.22,accentAt:5});
  strip(307,825,1323,dim?red:ember);break;
 case 104:case 105:
  bar(968,757-32*q,1594,122,ink,{tilt:n===104?-.045:.041,tracking:.10});break;
 case 106:
  bar(960,752-87*q,1451,142,ivory,{tracking:.24});strip(309,855-87*q,1298);break;
 case 112:
  column(c,txt.slice(0,4),1609,151,127,ivory,age);
  column(c,txt.slice(4),272,209,99,ivory,age-.043,{dir:-1});break;
 case 113:split(4,1580,149,117,ivory,176);break;
 case 114:split(7,463,122,93,t>=221.47&&t<222.08?ivory:ink,107);break;
 case 115:bar(590,704,1002,124,ink,{tilt:-.065});strip(163,823,778);break;
 case 123:{
  const d=(1-smooth(age/.089))*128;
  const k=895+303*q;
  if(glitchToggle.enabled){
   c.save();c.globalAlpha*=.44;
   c.beginPath();c.rect(115,675,1690,59);c.clip();
   bar(960+91+d,702,1329,167,ember,{tracking:.28,snap:.38});c.restore();
  }
  bar(960-d,702,1329,167,ivory,{tracking:.28,snap:.38});strip(960-k/2,829,k);break;
 }
 default:return false;
 }
 return true;
}

export function createType62(){
 const plates=new Map();
 return (c,state)=>{
  if(!directed62(state.line))return false;
  c.save();
  try{
   c.setTransform(c.canvas.width/1920,0,0,c.canvas.height/1080,0,0);
   c.globalCompositeOperation='source-over';c.globalAlpha=1;
   return print(c,state,plates);
  }finally{c.restore()}
 };
}
