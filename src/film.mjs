// Pure, seekable Canvas 2D film. All scene motion is evaluated from song time.
import {architecture,ruinedWorld,spaceBody,eyeInsert,handInsert,citySky,citySkyline} from './cinema.mjs';
import {drawCharacter} from './character.mjs';
import {palette as P,configurePalette,resolveInk} from './palette.mjs';
import {drawCharacterFx,characterFxAt} from './character_fx.mjs';
import {renderMotionFrame,cameraAt,editorialShotAt} from './transitions.mjs';
import {activeLyricCues,drawLyricArt} from './lyric_art.mjs';
import {applyGlitch,glitchAt,glitchToggle} from './glitch.mjs';
import {finishFrame} from './grade.mjs';
import {showsCharacter} from './v44_character.mjs';
import {finishApocalypse} from './v44_grade.mjs';
import {v44RushAt,isRushPaper,drawV44MicroInsert,drawV44Rush,RIGHT_FACING_POSES} from './v44_rush.mjs';
import {applySketchFrame,applySketchOverlay} from './v44_sketch.mjs';
import {relight,scratchCanvas} from './relight.mjs';
import {STAGE_LIGHT} from './stage_light.mjs';
import {eyeInsertV38,handInsertV38} from './v38_inserts.mjs';
import {drawLyricMotifs} from './lyric_motifs.mjs';
import {drawColdInterlude} from './v16_cold_interlude.mjs';
import {finaleVisual} from './v20_edit.mjs';
import {glitchPulseAt} from './v22_rhythm.mjs';
import {v24GlitchAt} from './v24_finale.mjs';
import {DIVE_START,DIVE_END,IMPACT_BEAT,drawImpactExposure} from './v25_impact.mjs';
import {drawFinaleMontage,drawLineArtFlash,isPaperMontage,lineArtEntry,lineArtFlashAge,montageAt} from './v30_montage.mjs';
import {
  composeLayers,composeForeground,musicState,contactShadow,castShadow,reactorDeck,nearBarrier,mixHex,
} from './scene_layers.mjs';
import {
  climaxCgAt,drawV46ClimaxCG,drawV46Chair,drawV46SeatedTerminal,drawV46Flower,drawV46OpeningCard,drawV46PopFrame,
} from './v46_pop_overlay.mjs';
import {
  drawV47Chair,drawV47SeatedTerminal,drawV47Flower,drawV47OpeningTitle,drawV47EditorialFrame,drawV47BeatAccent,
} from './v47_planar.mjs';
export const W = 1920, H = 1080;
const TAU = Math.PI * 2;
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const fract=x=>x-Math.floor(x);
const hash=n=>fract(Math.sin(n*127.1+311.7)*43758.5453);
const mono='Consolas, monospace', serif='"Noto Serif JP", "Yu Mincho", serif';
// 把 #RRGGBB 变成带透明度的 rgba()，用于天空、辉光与轮廓光。
function alpha(hex,a){const h=String(hex).replace('#','');const n=h.length===3?h.split('').map(x=>x+x).join(''):h;const r=parseInt(n.slice(0,2),16),g=parseInt(n.slice(2,4),16),b=parseInt(n.slice(4,6),16);return `rgba(${r},${g},${b},${a})`}
const stages=new WeakMap();
function line(c,x,y,X,Y,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function circle(c,x,y,r,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(x,y,Math.max(.01,r),0,TAU);c.stroke()}
function kineticLine(c,s,x,y,size,color,font,heavy=false){
 const state=stages.get(c),age=state?.age??9,chars=[...s],delay=Math.min(.28,chars.length*.032);
 c.save();c.translate(x,y);c.font=`${heavy?'700 ':''}${size}px ${font}`;c.fillStyle=color;
 if(age>.64+delay||!state){c.fillText(s,0,0);c.restore();return}
 const width=c.measureText(s).width;c.beginPath();c.rect(-24,-size*1.3,width+48,size*1.56);c.clip();let xx=0;
 chars.forEach((ch,i)=>{const q=clamp((age-i*delay/Math.max(1,chars.length-1))/.64),spring=1-Math.exp(-7*q)*Math.cos(9*q);c.save();c.globalAlpha*=ease(q/.35);c.translate(xx,(1-spring)*size*.92);c.rotate((1-q)*-.1);c.fillText(ch,0,0);c.restore();xx+=c.measureText(ch).width});c.restore();
}
function text(c,s,x,y,size=20,color=P.mint,font=mono){if(size>=34&&stages.get(c)?.hasLyrics)return;if(font===mono&&/[^\x00-\x7F]/.test(s))font=serif;if(size>=54&&stages.get(c)?.s.id<11){kineticLine(c,s,x,y,size,color,font);return}c.font=`${size}px ${font}`;c.fillStyle=color;c.fillText(s,x,y)}
function spaced(c,s,x,y,size,gap,color){c.font=`${size}px ${mono}`;c.fillStyle=color;for(const ch of s){c.fillText(ch,x,y);x+=c.measureText(ch).width+gap}}
function path(c,pts,color,width=1,fill=false){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(fill)c.closePath();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=width;fill?c.fill():c.stroke()}
function feature(data,key,t){const f=data.features||{},a=f[key]||f.features?.[key];if(!a?.length)return 0;const i=clamp(Math.floor(t*(f.featureRate||20)),0,a.length-1);return +a[i]||0}
function pulse(data,t){const on=feature(data,'onsets',t);return clamp(on*1.7)}
// 找到最后一个 <= t 的事件下标：场景的磨损、裂痕与灯的熄灭都由它累积。
function lastEventIndex(events,t){let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>>1;if(events[m]<=t)lo=m+1;else hi=m}return lo}
function particles(c,t,color,count=80,strength=1){c.save();c.fillStyle=color;for(let i=0;i<count;i++){const z=fract(hash(i*7.13)+t*(.018+strength*.019)),depth=.13+z*z*1.48,dx=(hash(i*3.71)-.5)*W,dy=(hash(i*5.19)-.5)*H,x=960+dx*depth,y=510+dy*depth,size=.6+z*z*z*(strength>1?5:2);c.globalAlpha=Math.sin(z*Math.PI)*(.12+hash(i+20)*.45);if(strength>1&&z>.55)line(c,x,y,x-dx*.012*strength*z,y-dy*.012*strength*z,color,Math.min(2,size));c.fillRect(x,y,size,size)}c.restore()}
// 黑星：红与黑。核心是纯粹的吸积黑洞，外缘是有厚度的吸积盘，
// 周围的星点被引力拉成放射线——它必须吞掉空间，而不是贴一张黑圆片。
function blackStar(c,x,y,r,t,rim,energy=0,core=P.black,halo=rim){
 c.save();
 // 引力透镜：靠近黑星的星点沿径向被拉长
 c.save();
 for(let i=0;i<110;i++){
  const a=hash(i*7.7)*TAU+t*.016,d=r*1.15+hash(i*11.3)*r*2.6;
  const px=x+Math.cos(a)*d,py=y+Math.sin(a)*d*.84;
  const stretch=1+7*Math.max(0,1-(d-r*1.05)/(r*1.6));
  c.globalAlpha=.12+hash(i*3.3)*.42;c.fillStyle=halo;
  c.fillRect(px,py,1.3*stretch,1.3);
 }
 c.restore();
 // 吸积盘：倾斜的椭圆盘，内外缘都淡出，切向粒子流沿盘面旋转
 c.save();c.translate(x,y);c.rotate(-.34+Math.sin(t*.031)*.05);
 c.beginPath();c.ellipse(0,0,r*1.55,r*.27,0,0,TAU);c.clip();
 const disk=c.createRadialGradient(0,0,r*.9,0,0,r*1.6);
 disk.addColorStop(0,alpha('#FFD2A0',.46));disk.addColorStop(.42,alpha(rim,.26));disk.addColorStop(1,alpha(rim,0));
 c.fillStyle=disk;c.fillRect(-r*1.7,-r*.5,r*3.4,r);
 c.restore();
 for(let i=0;i<84;i++){const q=fract(hash(i*3.1)+t*.11);const a=q*TAU*1.5+t*.42;const rr=r*(1.02+q*.85);
  const px=x+Math.cos(a)*rr*1.5,py=y+Math.sin(a)*rr*.27-Math.sin(a)*rr*.05;
  c.globalAlpha=Math.sin(q*Math.PI)*.42;c.fillStyle=i%5?rim:halo;c.fillRect(px,py,2+q*3.4,1.6);}
 c.restore();
 // 灼热光晕：用 lighter 叠在天空与城市之上
 const glow=c.createRadialGradient(x,y,r*.78,x,y,r*2.9);
 glow.addColorStop(0,alpha(halo,.5));glow.addColorStop(.42,alpha(halo,.14));glow.addColorStop(1,alpha(halo,0));
 c.globalCompositeOperation='lighter';c.fillStyle=glow;c.beginPath();c.arc(x,y,r*2.9,0,TAU);c.fill();
 c.globalCompositeOperation='source-over';
 // 碎片拖尾：先画黑芯再叠红边，形成红黑双色的硬边
 for(let i=0;i<54;i++){const q=fract(hash(i+17)+t*.14),rr=r+18+(1-q)**2*760,a=hash(i+61)*TAU+t*.13+q*q*2.1,xx=x+Math.cos(a)*rr,yy=y+Math.sin(a)*rr*.73,len=7+q*19,ex=xx+Math.cos(a+.65)*len,ey=yy+Math.sin(a+.65)*len;
  c.globalAlpha=Math.sin(q*Math.PI)*.64;line(c,xx,yy,ex,ey,core,2.8+hash(i)*2.4);line(c,xx,yy,ex,ey,rim,1+hash(i)*1.3)}
 const state=stages.get(c),events=state?.data.shots?.loopOnsets||[],last=events[lastEventIndex(events,t)-1],dt=t-last;if(dt>=0&&dt<.6){c.globalAlpha=(1-dt/.6)*.3;circle(c,x,y,r+45+dt*390,rim,2.4)}
 c.globalAlpha=1;
 // 纯黑内核，内缘烧出一圈红
 const inner=c.createRadialGradient(x,y,r*.18,x,y,r);
 inner.addColorStop(0,'#000000');inner.addColorStop(.70,'#040207');inner.addColorStop(.92,alpha(rim,.30));inner.addColorStop(1,alpha(rim,.9));
 c.fillStyle=inner;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
 // 内核裂纹
 c.save();c.beginPath();c.arc(x,y,r,0,TAU);c.clip();c.globalAlpha=.5;
 for(let j=0;j<19;j++){const yy=y-r+j*r/9;line(c,x-r,yy,x+r,yy+18*Math.sin(j+t*.9),alpha(rim,.5),1.1)}
 c.restore();
 // 外缘：粗黑圈 + 细红环
 c.globalAlpha=1;c.strokeStyle=core;c.lineWidth=7;c.beginPath();c.arc(x,y,r+3,0,TAU);c.stroke();
 c.strokeStyle=rim;c.lineWidth=2.6;c.beginPath();c.arc(x,y,r+1,0,TAU);c.stroke();
 c.globalAlpha=.42;c.strokeStyle=rim;c.lineWidth=1;c.beginPath();c.arc(x,y,r*1.34,0,TAU);c.stroke();
 c.restore();
}
// 熔毁的核心：不规则熔融轮廓、内部裂纹、温度梯度，以及向内塌陷的结构环。
function coreStructure(c,t,opts={},ctx={}){
 const x=opts.x??960,y=opts.y??520,r=opts.r??340,color=opts.color??P.red;
 const energy=ctx.energy??0,progress=ctx.progress??0;
 c.save();
 // 向内塌陷的结构环：每一圈都更靠近核心，节奏随音乐能量加快。
 for(let i=0;i<7;i++){
  const q=fract(i/7+t*(.035+energy*.05));
  const rr=r*(2.35-q*1.18);
  c.globalAlpha=.07+q*.20;c.strokeStyle=color;c.lineWidth=1.6+q*4.5;
  c.beginPath();
  for(let a=0;a<=72;a++){
   const ang=a/72*TAU;
   const wob=1+Math.sin(ang*5+t*.55+i)*.055+Math.sin(ang*9-t*.4+i)*.03;
   const px=x+Math.cos(ang)*rr*wob,py=y+Math.sin(ang)*rr*.6*wob;
   a?c.lineTo(px,py):c.moveTo(px,py);
  }
  c.closePath();c.stroke();
 }
 c.globalAlpha=1;
 // 熔融外壳：不规则的轮廓，而不是一个正圆。
 const shell=c.createRadialGradient(x,y,r*.12,x,y,r*1.05);
 shell.addColorStop(0,alpha('#FFD2A0',.92));shell.addColorStop(.30,alpha('#FF7A4A',.86));
 shell.addColorStop(.62,alpha(color,.88));shell.addColorStop(.88,alpha('#4A0E18',.92));shell.addColorStop(1,alpha('#2A0509',.96));
 c.fillStyle=shell;c.beginPath();
 for(let a=0;a<=120;a++){const ang=a/120*TAU;
  const wob=1+Math.sin(ang*7+t*.9)*.022+Math.sin(ang*13-t*.5)*.014+Math.sin(ang*3+t*.25)*.016;
  const px=x+Math.cos(ang)*r*wob,py=y+Math.sin(ang)*r*.86*wob;
  a?c.lineTo(px,py):c.moveTo(px,py);}
 c.closePath();c.fill();
 // 熔融边缘：外圈一条炽热的亮线，核心因此有体积而不是一块色斑。
 c.save();c.globalCompositeOperation='lighter';c.strokeStyle=alpha('#FFB27A',.5);c.lineWidth=3;
 c.beginPath();
 for(let a=0;a<=120;a++){const ang=a/120*TAU;
  const wob=1+Math.sin(ang*7+t*.9)*.022+Math.sin(ang*13-t*.5)*.014+Math.sin(ang*3+t*.25)*.016;
  const px=x+Math.cos(ang)*r*wob,py=y+Math.sin(ang)*r*.86*wob;
  a?c.lineTo(px,py):c.moveTo(px,py);}
 c.closePath();c.stroke();c.restore();
 // 内部裂纹：热浪把核心撕开。
 c.save();c.beginPath();c.ellipse(x,y,r*.98,r*.84,0,0,TAU);c.clip();
 c.strokeStyle=alpha('#FFE6C0',.34);c.lineWidth=1.6;
 for(let i=0;i<22;i++){
  const a=hash(i*3.7)*TAU,len=r*(.3+hash(i*5.1)*.6);
  c.beginPath();c.moveTo(x+Math.cos(a)*r*.1,y+Math.sin(a)*r*.1);
  c.lineTo(x+Math.cos(a+.1)*len,y+Math.sin(a+.1)*len*.86);c.stroke();
 }
 // 冷却的壳：暗色板块之间露出炽热的裂缝。
 for(let i=0;i<13;i++){
  const a0=hash(i*7.3)*TAU,a1=a0+(.28+hash(i*11.1)*.42);
  const r0=r*(.12+hash(i*9.7)*.26),r1=r*(.55+hash(i*13.3)*.42);
  c.globalAlpha=.40+hash(i*17.9)*.24;
  c.fillStyle='#2A0E18';
  c.beginPath();
  c.moveTo(x+Math.cos(a0)*r0,y+Math.sin(a0)*r0*.86);
  c.lineTo(x+Math.cos(a0)*r1,y+Math.sin(a0)*r1*.86);
  for(let s2=1;s2<=6;s2++){const aa=a0+(a1-a0)*s2/6,rr=r1*(1-.05*Math.sin(s2));c.lineTo(x+Math.cos(aa)*rr,y+Math.sin(aa)*rr*.86);}
  c.lineTo(x+Math.cos(a1)*r0,y+Math.sin(a1)*r0*.86);
  c.closePath();c.fill();
 }
 c.restore();
 // 外缘的蒸汽与碎屑
 c.globalAlpha=.5;
 for(let i=0;i<40;i++){const q=fract(hash(i*13.1)+t*.09);const a=hash(i*17.3)*TAU+q*1.4;
  const d=r*(1+q*.45);c.fillStyle=alpha(i%3?'#FF7A4A':'#FFD2A0',(1-q)*.5);
  c.fillRect(x+Math.cos(a)*d,y+Math.sin(a)*d*.86,2+q*4,2+q*3);}
 c.restore();
}
// 记忆的房间：一扇过曝的窗、百叶投下的斜影、斜切进来的桌面与桌上的物件。
// 明度层次：过曝的窗光 → 暖白墙面 → 中灰地面 → 深色桌沿，避免整幅画面一片白。
function memoryRoom(c,t,opts={}){
 c.save();
 const g=c.createLinearGradient(0,0,1920,1080);
 g.addColorStop(0,'#F6F4EA');g.addColorStop(.46,'#EDEEE4');g.addColorStop(.74,'#D9DACE');g.addColorStop(1,'#BFC2B4');
 c.fillStyle=g;c.fillRect(0,0,1920,1080);
 // 墙裙与地板：把房间分成上下两个明度区。
 c.fillStyle='#C9C6B8';c.fillRect(0,742,1920,26);
 c.fillStyle='#AFAD9E';c.fillRect(0,768,1920,312);
 c.save();c.globalAlpha=.22;c.strokeStyle='#8E8B7C';c.lineWidth=1.2;
 for(let i=0;i<9;i++){const y=782+Math.pow(i/9,1.6)*298;c.beginPath();c.moveTo(0,y);c.lineTo(1920,y);c.stroke();}
 c.restore();
 // 窗：过曝的白，配窗框与中挺。窗在右上角，压在人物后面形成轮廓光。
 c.fillStyle='#FFFFFF';c.fillRect(1180,54,740,606);
 c.save();c.strokeStyle='#B0AB9C';c.lineWidth=11;c.strokeRect(1180,54,740,606);
 c.lineWidth=7;c.beginPath();c.moveTo(1550,54);c.lineTo(1550,660);c.moveTo(1180,360);c.lineTo(1920,360);c.stroke();
 c.globalAlpha=.13;c.strokeStyle='#8E9382';c.lineWidth=6;
 for(let i=0;i<5;i++){const x=1230+i*160;c.beginPath();c.moveTo(x,660);c.bezierCurveTo(x+20,480,x-26,380,x+12,250);c.stroke();}
 c.restore();
 // 百叶窗影：只落在上半墙，强度随高度衰减，避免整幅画布满条纹。
 c.save();
 for(let i=0;i<11;i++){
  const y=-190+i*70;
  c.globalAlpha=.085-i*.006;
  c.fillStyle='#8E8877';
  c.beginPath();c.moveTo(-120,y);c.lineTo(1180,y-430);c.lineTo(1180,y-392);c.lineTo(-120,y+38);c.closePath();c.fill();
 }
 c.restore();
 // 窗光在墙脚与地面上的落点：房间因此有方向。
 c.save();
 const wash=c.createLinearGradient(1430,135,250,1060);
 wash.addColorStop(0,alpha('#FFF3DC',.35));wash.addColorStop(.65,alpha('#FFF3DC',.16));wash.addColorStop(1,alpha('#FFF3DC',0));
 c.fillStyle=wash;c.beginPath();c.moveTo(1180,60);c.lineTo(1920,60);c.lineTo(430,1080);c.lineTo(-120,1080);c.closePath();c.fill();
 c.restore();
 // 桌面：从左下角斜切进来，占住画面下缘，作为前景层。
 c.save();
 c.fillStyle='#B4A88F';c.beginPath();c.moveTo(-40,1080);c.lineTo(880,806);c.lineTo(1180,860);c.lineTo(760,1080);c.closePath();c.fill();
 c.fillStyle='#C8BCA2';c.beginPath();c.moveTo(-40,1080);c.lineTo(880,806);c.lineTo(900,826);c.lineTo(-20,1080);c.closePath();c.fill();
 c.save();c.globalAlpha=.16;c.fillStyle='#FFF6E0';
 c.beginPath();c.moveTo(120,1080);c.lineTo(880,830);c.lineTo(960,858);c.lineTo(260,1080);c.closePath();c.fill();
 c.restore();
 // 相框：斜靠在桌上，里面是一张很小的风景照。
 c.save();c.translate(300,988);c.rotate(-.16);c.fillStyle='#8A8271';c.fillRect(-92,-62,184,124);
 c.fillStyle='#F4F1E7';c.fillRect(-82,-52,164,104);
 c.save();c.beginPath();c.rect(-82,-52,164,104);c.clip();
 c.fillStyle='#C9D2C4';c.fillRect(-82,-52,164,104);
 c.fillStyle='#A9B79E';c.fillRect(-82,6,164,46);
 c.fillStyle='#E6E2D2';c.beginPath();c.arc(34,-24,15,0,TAU);c.fill();
 c.strokeStyle='#8E9C86';c.lineWidth=2;c.beginPath();c.moveTo(-82,18);c.lineTo(-20,-16);c.lineTo(24,18);c.stroke();
 c.restore();c.restore();
 // 杯子与一叠纸
 c.save();c.translate(640,962);c.fillStyle='#F4F1E8';c.beginPath();c.moveTo(-32,-30);c.lineTo(32,-30);c.lineTo(24,34);c.lineTo(-24,34);c.closePath();c.fill();
 c.strokeStyle='#C4BFB0';c.lineWidth=4;c.beginPath();c.arc(34,-6,14,-1.2,1.2);c.stroke();
 c.fillStyle='#8E9583';c.beginPath();c.ellipse(0,-30,32,9,0,0,TAU);c.fill();c.restore();
 c.save();c.translate(820,900);c.rotate(.05);
 for(let i=0;i<5;i++){c.fillStyle=i%2?'#EDEAE0':'#DFDBCF';c.fillRect(i*3,-i*4,150,84);}
 c.globalAlpha=.45;c.strokeStyle='#8E8A7A';c.lineWidth=1.2;
 for(let i=0;i<5;i++){c.beginPath();c.moveTo(16,-52+i*15);c.lineTo(128,-52+i*15);c.stroke();}
 c.restore();
 c.restore();
 c.restore();
}
function waveform(c,data,t,x,y,width,height,color){const f=data.features||{},arr=f.envelope||[];c.strokeStyle=color;c.lineWidth=1.4;c.beginPath();for(let i=0;i<180;i++){const tt=t-4+i/180*8,j=Math.floor(tt*(f.featureRate||20)),v=arr[j]||0;const xx=x+i/179*width,yy=y-v*height*(i%2?1:-1);i?c.lineTo(xx,yy):c.moveTo(xx,yy)}c.stroke();line(c,x+width/2,y-height,x+width/2,y+height,color,.8)}
function terminal(c,t,data,x,y,w,h,color,mode='OBSERVE'){
 const age=stages.get(c)?.age??9,build=ease((age-(x%120)*.0015)/.48);c.save();if(stages.get(c)?.hasLyrics)c.globalAlpha*=.22;c.beginPath();c.rect(x,y,w,h*build);c.clip();c.fillStyle='#0C171C';c.fillRect(x,y,w,h);c.strokeStyle=color;c.lineWidth=1;c.strokeRect(x,y,w,h);line(c,x,y+38,x+w,y+38,color);text(c,`XIAOCHU / ${mode}`,x+18,y+25,15,color);
 const logs=mode==='RETRY'?['DELETE MEMORY INDEX','RECONSTRUCTING…','CHECKSUM MISMATCH','RETRY / NO RESPONSE']:['OBSERVATORY / LAST NODE','CHANNEL: DEEP SPACE','PACKET / MEMORY.ARCHIVE','AWAITING RESPONSE_'];
 for(let i=0;i<logs.length;i++){const typed=logs[i].slice(0,Math.max(0,Math.floor((age-.14-i*.09)*64)));text(c,typed,x+20,y+76+i*33,Math.min(17,w/22),i===logs.length-1?P.white:color)}
 c.save();c.globalAlpha=.12;c.fillStyle=color;c.fillRect(x+1,y+fract(t*.35+x*.001)*h,w-2,3);c.restore();waveform(c,data,t,x+20,y+h-40,w-40,24,color);
 for(let i=0;i<3;i++){const d=fract(t*.24+i/3)*(2*w+2*h);let xx=x,yy=y;if(d<w)xx+=d;else if(d<w+h){xx+=w;yy+=d-w}else if(d<2*w+h){xx+=2*w+h-d;yy+=h}else yy+=2*w+2*h-d;c.fillStyle=color;c.fillRect(xx-3,yy-2,6,4)}c.restore();
}
function observatory(c,t,data,color){architecture(c,t,color);terminal(c,t,data,95,640,370,230,color);terminal(c,t,data,1475,580,340,210,color)}
// Stable shoe landmarks measured from the existing transparent originals (near shoe last).
const FOOTPRINT={full:{w:1024,h:1536,shoes:[[454,1498,43],[555,1527,46]]},seated:{w:1536,h:1024,shoes:[[329,977,54],[521,1013,58]]}};
// 面部在角色美术坐标里的矩形 [x, y, w, h]，用来让故障块避开人脸（src/protect.mjs）。
// full / calm / fear / sad 直接由 rig 的 blink.eyes 推出（眼睛位置是美术标注过的）；
// peace 是同一组半身像但闭眼、没有标注，借 calm 的；
// seated 与 v16 / v17 的六张姿态图没有 rig，按立绘逐张实测。
const FACE_ART={
 full:[445,250,185,175],calm:[315,255,340,295],fear:[315,255,340,295],sad:[315,255,340,295],peace:[315,255,340,295],
 seated:[596,118,204,194],
 v16Look:[365,145,185,195],v16Reach:[220,160,205,175],v16Shield:[365,145,185,195],
 v17Profile:[405,170,165,155],v17Dial:[205,220,115,150],v17Brace:[195,250,175,165],
},FACE_SIBLING={peace:'calm'};
function faceArtRect(resources,pose){
 const rigs=resources.rigData,eyes=rigs?.[pose]?.blink?.eyes||rigs?.[FACE_SIBLING[pose]]?.blink?.eyes;
 if(eyes?.length){
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(const eye of eyes)for(const [x,y] of eye.cover){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
  const span=x1-x0,pad=span*.32;
  return [(x0+x1)/2-span*.72,y0-pad,span*1.44,(y1-y0)+pad+span*.58];
 }
 return FACE_ART[pose]||null;
}
// 记录人物面部在设备像素里的矩形。故障层在所有内容之后绘制，所以这里只写不读。
function noteFace(c,resources,pose,x,y,h){
 // v16Look / v17Profile 这类只是取景修饰词，实际用的还是 full 立绘；
 // 按真正取到的那张图来算，否则会拿到错误的美术坐标。
 const key=resources[pose]?pose:'full',art=faceArtRect(resources,key),im=resources[key];
 if(!art||!im)return;
 const rig=resources.rigData?.[key],sourceH=rig?.height||im.height,sourceW=rig?.width||im.width,scale=h/sourceH;
 const m=c.getTransform(),ax=x+(art[0]-sourceW/2)*scale,ay=y+(art[1]-sourceH)*scale;
 const x0=m.a*ax+m.c*ay+m.e,y0=m.b*ax+m.d*ay+m.f;
 const x1=m.a*(ax+art[2]*scale)+m.c*(ay+art[3]*scale)+m.e,y1=m.b*(ax+art[2]*scale)+m.d*(ay+art[3]*scale)+m.f;
 (resources.protect??=[]).push({x:Math.min(x0,x1),y:Math.min(y0,y1),w:Math.abs(x1-x0),h:Math.abs(y1-y0)});
}
const FLOOR_TRAVEL={1:.04,2:.55,3:.04,4:.6,5:.4,6:.05,7:.04,8:.10,9:.42,10:.18};
// 场景主光表在 src/stage_light.mjs：人物与插镜（v38_inserts.mjs）共用。
function floorX(c,x){const s=stages.get(c);return s?x-(s.t-s.s.start)*(THEME_TRAVEL[s.s.id]??12)*(FLOOR_TRAVEL[s.s.id]??0):x}
const drawPlanted=(...args)=>drawCharacter(...args,true);
// The lyric back plane is a reading layer, not part of the scene drawing, so it must not
// inherit the alpha or the transform of whatever call site happened to trigger it. The
// trigger is the first character() call of the frame, and scene 2 draws three ghost
// copies at 4.5% opacity — without this reset the whole line inherited that 4.5% and
// became invisible.
function paintLyricBack(c,resources){
  const st=stages.get(c);
  if(!st||st.lyricBackDrawn)return;
  st.lyricBackDrawn=true;
  if(st.data.v48)return;
  drawFrontPlane(c,resources,st,'back');
  if(!resources.jizuraDraw){drawLyricMotifs(c,st.t,resources,st.data,'back');drawLyricArt(c,st.t,resources,st.data,'back');return;}
  c.save();
  c.setTransform(1,0,0,1,0,0);
  c.scale(st.scaleX,st.scaleY);
  c.globalAlpha=1;
  c.globalCompositeOperation='source-over';
  resources.jizuraDraw(c,st.t,st.data,'back');
  c.restore();
}
function drawFrontPlane(c,resources,stage,plane){
 if(!stage?.frontShot||!resources.frontEffects||stage.data.v48)return;
 c.save();
 c.setTransform(stage.scaleX,0,0,stage.scaleY,0,0);
 c.globalAlpha=1;
 c.globalCompositeOperation='source-over';
 resources.frontEffects(c,{t:stage.t,scene:stage.s,shot:stage.frontShot,data:stage.data,music:stage.music,plane});
 c.restore();
}
function stageShadows(c,x,y,h,pose,light,daylight){
 const d=FOOTPRINT[pose],q=h/d.h;
 const shoes=d.shoes.map(([sx,sy,rx])=>[x+(sx-d.w/2)*q,y+(sy-d.shoes[1][1])*q,rx*q]);
 const center=(shoes[0][0]+shoes[1][0])*.5,depth=(shoes[0][1]+shoes[1][1])*.5;
 const dx=clamp((center-light.sourceX)*(daylight?.38:.24),-222,202),dy=daylight?67:72;
 const color=daylight?'#59554A':'#05080F';
 if(!daylight)contactShadow(c,{x:center,y:depth+10,rx:h*.20,ry:h*.052,color:light.bounce,strength:.23});
 castShadow(c,{x:center,y:depth,dx,dy,width:h*(pose==='seated'?.11:.103),color,strength:daylight?.39:.58});
 contactShadow(c,{x:center,y:depth+6,rx:h*.175,ry:h*.037,color,strength:daylight?.31:.54});
 for(const [sx,sy,rx] of shoes){
  contactShadow(c,{x:sx,y:sy-1,rx:rx*1.38,ry:Math.max(9,h*.021),color,strength:daylight?.76:.98});
 }
 return y+(d.h-d.shoes[1][1])*q;
}
function litCharacter(c,resources,t,x,y,h,pose,wind,opacity,light,planted){
 const draw=planted?drawPlanted:drawCharacter,im=resources[pose]||resources.full;
 if(!light||!im||!resources.makeCanvas||opacity<.9||c.globalAlpha<.8){drawCharacterFx(c,resources,t,x,y,h,pose,wind,opacity,draw);return}
 // Only the character's compact RGBA bounds are relit; no second full-frame filter or readback.
 const artWidth=h*im.width/im.height,pad=42,m=c.getTransform(),raster=clamp(Math.hypot(m.a,m.b),.25,1);
 const w=Math.ceil((artWidth+2*pad)*raster),hh=Math.ceil((h+2*pad)*raster),key=`${w}x${hh}`;
 resources.stageCharacterCanvases??=new Map();
 let cache=resources.stageCharacterCanvases.get(key);
 if(!cache){cache=resources.makeCanvas(w,hh);resources.stageCharacterCanvases.set(key,cache);if(resources.stageCharacterCanvases.size>8)resources.stageCharacterCanvases.delete(resources.stageCharacterCanvases.keys().next().value)}
 const local=cache.getContext('2d');if(local.reset)local.reset();else{local.setTransform(1,0,0,1,0,0);local.globalAlpha=1;local.globalCompositeOperation='source-over'}
 local.clearRect(0,0,w,hh);local.scale(raster,raster);
 const anchor=artWidth/2+pad,base=h+pad;
 drawCharacterFx(local,resources,t,anchor,base,h,pose,wind,1,draw);
 const tone=resources.fxOverride?.style||resources.fx?.mode,mono=['mono','ink','print','fade'].includes(tone);
 const left=x>light.sourceX;
 if(resources.v38){
  // V38：主光渐变之外再加轮廓光、环境光包裹与落地压暗（src/relight.mjs）。
  const m2=c.getTransform(),dx=x-anchor,dy=y-base,dw=w/raster,dh=hh/raster,scale=Math.hypot(m2.a,m2.b);
  relight(local,cache,{width:w,height:hh,raster,artWidth,pad:pad*raster,light,left,mono,pop:Boolean(resources.v46),film25:Boolean(resources.v47),resources,
   rim:mono?.2:resources.v46?.58:resources.v47?.42:.5,wrap:mono?.08:resources.v46?.12:resources.v47?.24:.22,ground:planted?.3:0,
   wrapSource:{canvas:c.canvas,sx:m2.a*dx+m2.c*dy+m2.e,sy:m2.b*dx+m2.d*dy+m2.f,sw:scale*dw,sh:scale*dh}});
 }else{
  const keyColor=mono?'#D1D1D1':light.key,bounce=mono?'#5B5B5B':light.bounce,shadow=mono?'#171717':light.shadow;
  const g=local.createLinearGradient(left?pad:artWidth+pad,pad,left?artWidth+pad:pad,base);
  g.addColorStop(0,alpha(keyColor,.30));g.addColorStop(.39,alpha(keyColor,.025));g.addColorStop(.67,alpha(bounce,.145));g.addColorStop(1,alpha(shadow,.34));
  local.globalCompositeOperation='source-atop';local.fillStyle=g;local.fillRect(0,0,w/raster,hh/raster);
 }
 c.save();c.globalAlpha*=opacity;
 // V46 deterministic avant-garde pop-sticker offset ink shadow behind close-up portraits
 if(resources.v46&&!planted&&h>=850&&opacity>.95){
  const sh=scratchCanvas(resources,'v46popsh',w,hh),sctx=sh.getContext('2d');
  if(sctx.reset)sctx.reset();else sctx.setTransform(1,0,0,1,0,0);
  sctx.clearRect(0,0,w,hh);sctx.drawImage(cache,0,0);
  sctx.globalCompositeOperation='source-in';sctx.fillStyle=mono?'#EF334D':'#12182C';sctx.fillRect(0,0,w,hh);
  sctx.globalCompositeOperation='source-over';
  c.save();c.globalAlpha*=mono?.45:.42;c.drawImage(sh,x-anchor+(left?12:-12),y-base+9,w/raster,hh/raster);c.restore();
 }
 c.drawImage(cache,x-anchor,y-base,w/raster,hh/raster);c.restore();
}
function character(c,resources,t,x,y,h,expression='full',wind=.3,opacity=1,{placed=false,lighting=null}={}){
 const st=stages.get(c);
 if(st&&!showsCharacter(st.data,st.t))return;
 const rush=st?.rush;
 const primary=opacity>=.9&&c.globalAlpha>=.8;
 // BPM pose/expression 差分 on portrait shots while keeping full-body standing/seated figures grounded.
 if(rush?.pose&&primary&&expression!=='seated'&&h>=850&&resources[rush.pose]){
  expression=rush.pose;
  const facesRight=RIGHT_FACING_POSES.has(expression);
  if(facesRight&&x>960){x=655;placed=true;}
  else if(!facesRight&&x<850){x=1315;placed=true;}
  h=clamp(h,980,1135);
  y=Math.max(y,1125);
 }
 const light=lighting??STAGE_LIGHT[st?.s.id],planted=Boolean(FOOTPRINT[expression]);
 if(!placed)x=floorX(c,x);
 if(light&&planted&&primary)y=stageShadows(c,x,y,h,expression,light,st.s.id===7);
 paintLyricBack(c,resources);
 // Crisp beat-attack echo silhouette behind Xiaochu on high-energy rush cuts.
 if(rush?.fx?.echo&&primary&&rush.age<.16){
  const k=Math.exp(-rush.age*14);
  const dir=rush.seed%2?1:-1;
  const prevOverride=resources.fxOverride;
  resources.fxOverride={style:rush.charStyle==='ink'?'ink':'mono',mix:1};
  c.save();c.globalAlpha*=.34*k;
  drawCharacterFx(c,resources,t,x+dir*(22+42*k),y-6*k,h,expression,wind,1,planted?drawPlanted:drawCharacter);
  c.restore();
  resources.fxOverride=prevOverride;
 }
 litCharacter(c,resources,t,x,y,h,expression,wind,opacity,light,planted);
 // 只保护主角色：场景 2 的三层 4.5% 幽灵副本不算主体。
 if(resources.v38&&primary)noteFace(c,resources,expression,x,y,h);
}
function chair(c,x,y,h,daylight=false){
 const st=stages.get(c);
 if(st?.resources?.v47&&drawV47Chair(c,x,y,h,daylight))return;
 if(st?.resources?.v46&&drawV46Chair(c,st.resources,x,y,h,daylight))return;
 const q=h/1024,px=v=>x+(v-768)*q,py=v=>y+(v-1013)*q;
 const body=daylight?'#756B58':'#17262D',top=daylight?'#A7997B':'#324550',rim=daylight?'#D8C6A7':'#7BAFAE';
 // Backrest and seat pad align to the pelvis in the seated art, not to the PNG center.
 path(c,[[px(1020),py(806)],[px(1058),py(505)],[px(1250),py(541)],[px(1170),py(867)]],body,1,true);
 path(c,[[px(1045),py(519)],[px(1250),py(541)],[px(1230),py(558)],[px(1042),py(539)]],top,1,true);
 for(const [sx,ex] of [[760,718],[1118,1144]]){
  path(c,[[px(sx-20),py(824)],[px(sx+18),py(824)],[px(ex+17),y],[px(ex-19),y]],body,1,true);
  contactShadow(c,{x:px(ex),y:y+1,rx:35*q,ry:10*q,strength:daylight?.60:.84});
 }
 line(c,px(749),py(925),px(1128),py(925),body,9*q);
 path(c,[[px(711),py(821)],[px(1090),py(797)],[px(1194),py(826)],[px(805),py(854)]],top,1,true);
 path(c,[[px(805),py(854)],[px(1194),py(826)],[px(1194),py(858)],[px(805),py(880)]],body,1,true);
 line(c,px(808),py(853),px(1184),py(826),rim,Math.max(1,2*q));
}
function seatedTerminal(c,resources,t,data,x=1320,y=978,h=740){
 x=floorX(c,x);
 if(resources.v47&&drawV47SeatedTerminal(c,resources,t,data,x,y,h,()=>character(c,resources,t,x,y,h,'seated',.16,1,{placed:true}),waveform))return;
 if(resources.v46&&drawV46SeatedTerminal(c,resources,t,data,x,y,h,()=>character(c,resources,t,x,y,h,'seated',.16,1,{placed:true}),waveform))return;
 const q=h/1024,px=v=>x+(v-768)*q,py=v=>y+(v-1013)*q;
 chair(c,x,y,h);
 // Desk supports meet the same floor as the chair; the keyboard lines up with her wrists.
 for(const [sx,ex] of [[178,119],[483,520]]){
  path(c,[[px(sx-22),py(505)],[px(sx+20),py(505)],[px(ex+19),y],[px(ex-22),y]],'#101D27',1,true);
  contactShadow(c,{x:px(ex),y:y+3,rx:43*q,ry:12*q,strength:.84});
 }
 character(c,resources,t,x,y,h,'seated',.16,1,{placed:true});
 const desktop=[[px(-150),py(452)],[px(477),py(453)],[px(547),py(526)],[px(-90),py(526)]];
 path(c,desktop,'#263C46',1,true);
 path(c,[[px(-90),py(526)],[px(547),py(526)],[px(547),py(563)],[px(-90),py(560)]],'#111F28',1,true);
 line(c,px(-90),py(526),px(547),py(526),alpha(P.mint,.45),1.5);
 path(c,[[px(295),py(460)],[px(495),py(460)],[px(518),py(508)],[px(324),py(508)]],'#0D1921',1,true);
 for(let i=0;i<10;i++)line(c,px(314+i*18),py(473),px(325+i*18),py(493),alpha(P.mint,.36),1.2);
 terminal(c,t,data,px(-120),py(156),310*q,248*q,P.mint);
}
function flower(c,x,y,r,t,color,alpha=1){
 const st=stages.get(c);
 if(st?.resources?.v47&&drawV47Flower(c,x,y,r,t,st.s?.id===7,alpha))return;
 if(st?.resources?.v46&&drawV46Flower(c,st.resources,x,y,r,t,color,alpha))return;
 const age=st?.age??9;c.save();c.translate(x,y);c.rotate(t*.055);c.globalAlpha=alpha;r*=.8+.2*ease(age/1.25);
 for(let layer=0;layer<3;layer++){const pts=[],grow=ease((age-layer*.14)/1.2);for(let j=0;j<=Math.floor(300*grow);j++){const a=j/300*TAU,rr=r*(.47+.5*Math.cos(a*5+layer*.23))*(1+Math.sin(t*.9+a*2)*.025);pts.push([Math.cos(a)*rr,Math.sin(a)*rr])}if(pts.length>1)path(c,pts,color,layer?1:2);c.rotate(.17)}
 for(let i=0;i<20;i++){const a=i/20*TAU,grow=ease((age-.35-i*.015)/.7);line(c,Math.cos(a)*r*.22,Math.sin(a)*r*.22,Math.cos(a)*r*(.22+.68*grow),Math.sin(a)*r*(.22+.68*grow),color,.6)}circle(c,0,0,r*.13,color);
 for(let i=0;i<7;i++){const q=clamp((age-2.1-i*.12)/2.5);if(q<=0||q>=1)continue;const a=i/7*TAU;c.save();c.globalAlpha*=Math.sin(q*Math.PI)*.7;c.translate(Math.cos(a)*(r*.8+q*135),Math.sin(a)*r*.8-q*125);c.rotate(a+q*2);c.beginPath();c.ellipse(0,0,5,17,0,0,TAU);c.strokeStyle=color;c.lineWidth=1;c.stroke();c.restore()}c.restore();
}
function hud(c,t,data,scene,color){c.save();c.globalAlpha=.8;spaced(c,'LAST SIGNAL',64,54,14,4,color);text(c,`${String(scene.id).padStart(2,'0')} / ${scene.label}`,64,81,13,P.white);c.textAlign='right';text(c,`OBSERVER  XIAOCHU    /    ${scene.state}`,1856,54,13,color);text(c,`${Math.floor(t/60).toString().padStart(2,'0')}:${(t%60).toFixed(3).padStart(6,'0')}`,1856,81,13,P.white);c.textAlign='left';for(const [x,y,sx,sy] of [[44,108,1,1],[1876,108,-1,1],[44,1000,1,-1],[1876,1000,-1,-1]]){line(c,x,y,x+sx*24,y,color);line(c,x,y,x,y+sy*24,color)}line(c,64,1021,1856,1021,color,.6);c.fillStyle=color;c.fillRect(64,1019,1792*clamp(t/(data.config?.duration||242.538333)),3);text(c,'LAST OBSERVATORY / FICTIONAL TELEMETRY',64,1051,11,P.white);c.textAlign='right';text(c,'熱異常  /  ARCHIVE 0001',1856,1051,13,color);c.restore()}
function largeWords(c,word,x,y,size,color,angle=0){if(stages.get(c)?.hasLyrics)return;c.save();c.translate(x,y);c.rotate(angle);const st=stages.get(c);if(st?.s.id===4&&st.age>1)c.transform(1,0,st.energy*.025,1,st.energy*7,0);kineticLine(c,word,0,0,size,color,/[^\x00-\x7F]/.test(word)?serif:mono,true);c.restore()}
export function sceneAt(t,data){const scenes=data.cues?.scenes||[],time=data.frameLockedEdit?t+1e-8:t;return scenes.find((s,i)=>time>=s.start&&time<(scenes[i+1]?.start??data.config.duration+.01))||scenes[0]||{id:1,start:0,label:'INIT',state:'NORMAL',color:P.mint}}
function sceneEnd(scene,data){const index=data.cues.scenes.indexOf(scene);return data.cues.scenes[index+1]?.start??data.config.duration}
export function shotAt(t,data){return editorialShotAt(data,t)||{id:1,start:sceneAt(t,data).start,end:data.config.duration,mode:'wide',variant:0,expression:'calm'}}

// ── 场景环境堆栈 ────────────────────────────────────────────────────────────
// 层表在 data/scene_layers.json：每个主题的背景层、前景层、视差速度与配色都在那里。
// 视差来自场景自身的推进速度，因此前景快、远景慢，纵深来自速度差而不是素材量。
const THEME_TRAVEL={1:9,2:24,3:11,4:32,5:15,6:20,7:5,8:26,9:18,10:13,11:3};
function themeTable(data){return data.sceneLayers?.themes||{}}
const LAYER_DISPATCH_EXTRA={
 observatory:(c,t,o,ctx)=>architecture(c,t,o.color??ctx.color??P.mint,o.dim||0),
 ruins:(c,t,o,ctx)=>ruinedWorld(c,t,o.color??ctx.color??P.orange,o.collapse??0,ctx.local??0,o),
 blackstar:(c,t,o,ctx)=>blackStar(c,o.x,o.y,o.r,t,o.color??ctx.color??P.red,ctx.energy??0,o.core,o.halo),
 memoryroom:(c,t,o)=>memoryRoom(c,t,o),
 corestructure:(c,t,o,ctx)=>coreStructure(c,t,o,ctx),
};
function sceneContext(data,scene,color,extra={}){
 const local=extra.local??0;
 return {
  travel:local*(THEME_TRAVEL[scene.id]??12),
  local,color,energy:extra.energy??0,progress:extra.progress??0,
  dispatch:LAYER_DISPATCH_EXTRA,
  overrides:extra.overrides||{},
 };
}
function environment(c,t,data,scene,color,extra={}){
 const stage=stages.get(c);
 if(stage?.space?.(c,'environment',t,stage.editShot,stage.music,scene))return;
 composeLayers(c,t,themeTable(data),scene.id,sceneContext(data,scene,color,extra));
}
function foregroundLayer(c,t,data,scene,color,extra={}){
 if(data.v40)return; // The rebuilt locations already include modeled foreground geometry.
 if(scene.id===5||scene.id===6||scene.id===9){
  const side=stages.get(c)?.shot.mode==='world'?-1:1;
  nearBarrier(c,t,{side,y:974,reach:scene.id===6?475:510,rim:scene.id===5?'#C67459':color,travel:(extra.local??0)*7});
 }
 composeForeground(c,t,themeTable(data),scene.id,sceneContext(data,scene,color,extra));
}

function worldShot(c,t,resources,data,scene,shot,color,progress){
 const music=musicState(data,t);
 if(scene.id===1||scene.id===3){
  environment(c,t,data,scene,color,{local:t-scene.start,energy:music.energy,progress,
   overrides:{skyline:{ruin:scene.id===3?music.onset*.8:0}}});
  seatedTerminal(c,resources,t,data,1450,949,610);
  if(scene.id===1){largeWords(c,'LAST SIGNAL',100,330,98,P.paper);text(c,'世界最後の観測所',107,390,29,P.mint,serif);text(c,'OBSERVER / XIAOCHU',109,443,15,P.mint)}
  else{line(c,890,180,1170,385,P.orange,3);text(c,'警報  /  温度上昇',115,295,54,P.paper,serif);text(c,'SENSOR 07 / THRESHOLD EXCEEDED',120,352,18,P.orange)}
 }
 else if(scene.id===2){
  environment(c,t,data,scene,color,{local:t-scene.start,energy:music.energy,progress,
   overrides:{corridor:{speed:.085+music.energy*.06}}});
  terminal(c,t,data,115,245,610,275,color,'RETRY');
  text(c,'同じ答えが、また戻る。',120,600,36,P.paper,serif);
 }
 else if(scene.id===5||scene.id===6||scene.id===9){
  const accent=scene.id===6?color:P.red,en=music.onset;
  if(scene.id===5){
   environment(c,t,data,scene,accent,{local:t-scene.start,energy:music.energy,progress,
    overrides:{sky:{skyMid:mixHex('#7A1920','#D8402E',music.energy),glowX:1080},skyline:{ruin:music.onset*.7+progress*.25},blackstar:{r:268+progress*40+music.energy*36}}});
  }else if(scene.id===6){
   environment(c,t,data,scene,accent,{local:t-scene.start,energy:music.energy,progress,
    overrides:{ruins:{collapse:progress*.9}}});
   blackStar(c,1310,300,205,t,P.orange);
  }else{
   environment(c,t,data,scene,accent,{local:t-scene.start,energy:music.energy,progress,
    overrides:{sky:{skyMid:mixHex('#6B151C','#C0303A',music.energy)},skyline:{ruin:music.onset*.6+progress*.3},blackstar:{r:310+music.energy*30}}});
  }
  character(c,resources,t,scene.id===9?1410:scene.id===6?1408:1480,scene.id===6?925:938,scene.id===9?710:685,'full',scene.id===5?.6:1.8);
  if(scene.id===5)text(c,'観測不能',110,290,67,P.paper,serif);
  if(scene.id===6)text(c,'ここには、誰もいない。',110,270,42,P.paper,serif);
  if(scene.id===9){circle(c,440,410,10,P.mint,2);line(c,1350,560,440,410,P.mint,.8)}
 }else return false;
 foregroundLayer(c,t,data,scene,color,{local:t-scene.start,energy:music.energy,progress});
 return true;
}
function transmission(c,t,data,color){
 const age=t-(sceneAt(t,data).start+1.2),send=ease(age/5.2),origin=[340,830],target=[1450,300];
 function point(p,lane){const a=1-p,cy=lane===0?260:lane===1?980:540;return [a*a*a*origin[0]+3*a*a*p*760+3*a*p*p*1040+p*p*p*target[0],a*a*a*origin[1]+3*a*a*p*cy+3*a*p*p*(cy-120)+p*p*p*target[1]]}
 c.save();
 for(let i=0;i<36;i++){const q=ease(age/1.5),a=hash(i)*TAU,r=(1-q)*(200+hash(i+11)*380),xx=origin[0]+Math.cos(a)*r,yy=origin[1]+Math.sin(a)*r*.5;c.globalAlpha=(1-q)*.7;c.fillStyle=color;c.fillRect(xx,yy,3,3)}
 for(let lane=0;lane<3;lane++){c.globalAlpha=.2;const pts=[];for(let j=0;j<=48;j++)pts.push(point(j/48*send,lane));path(c,pts,color,1);for(let i=0;i<11;i++){const p=fract(Math.max(0,age)*.23+i/11+lane*.17)*send,[xx,yy]=point(p,lane),[tx,ty]=point(Math.max(0,p-.032),lane);c.globalAlpha=ease(age/.6)*(.25+.65*p);line(c,tx,ty,xx,yy,color,1.4+p*2);c.fillStyle=P.paper;c.fillRect(xx-1,yy-1,3+p*3,3+p*3)}}
 c.globalAlpha=1;circle(c,origin[0],origin[1],10+Math.sin(t*2)*3,color,2);flower(c,target[0],target[1],80+send*230,t,color,ease(age/1.5)*(1-ease((age-7.5)/2)));text(c,'TRANSMISSION',112,300,60,P.paper);text(c,'TO: UNKNOWN',116,350,19,color);text(c,'すべての記憶を、光に。',116,810,32,P.white,serif);c.restore();
}
function climaxPortrait(c,t,resources,data,scene,shot,context){
 const memory=scene.id===7;
 const accent=memory?'#607F75':scene.id===8?'#EA8A56':'#E55560';
 const charge=Math.exp(-Math.max(0,t-shot.start)*12);
 const look=shot.pose==='v16Look',shield=shot.pose==='v16Shield';
 const subjectX=look?650:shield?1370:1280;
 const lightX=look?1370:470;
 environment(c,t,data,scene,memory?P.teal:P.red,context);
 if(!memory){
  const glow=c.createRadialGradient(lightX,350,24,lightX,350,730);
  glow.addColorStop(0,alpha(accent,.19+charge*.25));
  glow.addColorStop(1,alpha(accent,0));
  c.fillStyle=glow;c.fillRect(0,0,W,H);
  // A flare follows the source in perspective and dies off after the accent.
  for(let i=0;i<7;i++){
   const y=140+i*122+Math.sin(i*4.1)*65;
   line(c,lightX,365,look?1940:-30,y,alpha(accent,charge*(i%2?.14:.36)),i%3?1:3);
  }
 }
 const height=shield?1060:look?980:1020;
 character(c,resources,t,subjectX,1145,height,shot.pose,1.4,1,{placed:true,
  lighting:data.v40?resources.frontSpace?.characterLight:undefined});
 if(memory){
  // The sash gives the close-up a physical edge and carries the window color into the foreground.
  path(c,[[1040,1080],[1280,1000],[1940,976],[1940,1080]],'#ACA291',1,true);
  line(c,1225,1008,1940,978,'#F1DFB5',5);
 }else{
  nearBarrier(c,t,{side:look?-1:1,y:1059,reach:535,rim:accent,travel:context.local*5});
  for(let i=0;i<4;i++){
   const x=(look?-120:1530)+i*190,y=960+Math.sin(i*2.3)*86;
   line(c,x,y,x+(look?1:-1)*(136+charge*135),y-76,alpha(accent,.13+charge*.27),2);
  }
 }
 foregroundLayer(c,t,data,scene,accent,context);
}
function frontPortrait(c,t,resources,data,scene,shot,color,context,music){
 const dial=shot.frontLook==='console',brace=shot.frontLook==='recoil';
 const turnsRight=shot.frontLook==='turn'&&shot.pose!=='v16Look';
 const x=turnsRight?683:dial?1330:brace?1345:1225;
 const y=dial?1120:brace?1152:1130;
 const h=dial?926:brace?1040:1000;
 const close3d=scene.id===2&&(dial||shot.pose==='v17Profile');
 const drawn=close3d&&resources.frontSpace?.(c,'corridor',t,shot,music);
 if(!drawn)environment(c,t,data,scene,color,context);

 const aim=turnsRight?1330:520;
 const warm=scene.id!==2;
 const glow=c.createRadialGradient(aim,570,58,aim,570,650);
 glow.addColorStop(0,alpha(warm?'#E27455':'#82DABD',.17+music.onset*.14));
 glow.addColorStop(1,alpha(color,0));
 c.fillStyle=glow;c.fillRect(0,0,W,H);
 character(c,resources,t,x,y,h,shot.pose,brace?1.3:.35,1,{placed:true,
  lighting:data.v40?resources.frontSpace?.characterLight:undefined});

 if(dial){
  // Lens-side console edge crosses the waist; the hand reaches toward its illuminated keys.
  path(c,[[518,1080],[683,960],[1690,1002],[1930,1080]],'#121E27',1,true);
  path(c,[[522,1080],[677,960],[1710,1003],[1900,1080],[1730,1080],[695,1004]],'#2A5155',1,true);
  line(c,677,960,1710,1003,alpha(color,.65),2);
  for(let i=0;i<13;i++){
   const px=705+i*43,py=985+i*2.0;
   line(c,px,py,px+24,py+1,alpha(color,.24+(i%3)*.11),3);
  }
 }else{
  nearBarrier(c,t,{side:turnsRight?-1:1,y:1077,reach:brace?435:373,rim:color,travel:context.local*6});
 }
 foregroundLayer(c,t,data,scene,color,context);
}

function frontExterior(c,t,resources,data,scene,shot,color,context,music){
 const orbit=scene.id===5&&(shot.mode==='world'||shot.frontLook==='prism');
 const hall=scene.id===2&&(shot.frontLook==='prism'||shot.mode==='world');
 if(!orbit&&!hall)return false;
 if(!resources.frontSpace?.(c,orbit?'star':'corridor',t,shot,music))return false;
 if(shot.mode==='world'){
  const x=orbit?470:1430;
  character(c,resources,t,x,956,orbit?613:635,'full',.65);
 }
 nearBarrier(c,t,{side:orbit?1:-1,y:973,reach:orbit?460:345,rim:color,travel:context.local*5});
 if(orbit)text(c,'BLACK STAR  /  OCCULTATION',112,921,18,P.paper);
 return true;
}

function depthArchive(c,t,resources,shot,music){
 if(!['dive','racks','lift'].includes(shot.coldScene))return false;
 if(!resources.frontSpace?.(c,'archive',t,shot,music))return false;
 paintLyricBack(c,resources);
 const pitch=shot.coldScene==='racks'?'SUBMERGED INDEX':shot.coldScene==='lift'?'ASCENT / RETURN':'DESCENT / ARCHIVE WELL';
 text(c,pitch,128,930,20,'#a1d5d8');
 line(c,126,952,428,952,alpha('#a1d5d8',.45),1);
 return true;
}

function projectedCharacter(c,t,resources,expression,wind){
 const actor=resources.frontSpace?.subject;
 if(!actor||!Number.isFinite(actor.height)||actor.depth>1||actor.depth< -1)return;
 const {x,y,height}=actor;
 // Fade only at the edge of the moving lens; never substitute another screen position.
 const visible=ease((height-42)/65)*ease((1330-height)/250)*
  ease((x+230)/145)*ease((W+230-x)/145)*ease((H+155-y)/90);
 if(visible>.01)character(c,resources,t,x,y,height,expression,wind,visible,{placed:true,lighting:resources.frontSpace.characterLight});
}

function depthServer(c,t,resources,data,scene,shot,music){
 if(!data.v19||!resources.frontSpace?.(c,'server',t,shot,music,scene))return false;
 paintLyricBack(c,resources);
 if(data.v29){
  if(data.v40)projectedCharacter(c,t,resources,'full',.22);
  return true;
 }
 const mode=shot.coldScene;
 if(mode==='archive'){
  projectedCharacter(c,t,resources,'full',.32);
 }else if(mode==='console'||mode==='return'||mode==='window'||mode==='reach'){
  const reaching=mode==='reach',atWindow=mode==='window';
  const pose=reaching?'v16Reach':atWindow?'v16Look':'v17Dial';
  const art=resources[pose]?pose:'calm';
  c.save();
  if(!reaching){
   // The visible lower edge belongs to the rendered bench, not the sprite.
   c.beginPath();c.moveTo(0,0);c.lineTo(W,0);c.lineTo(W,atWindow?964:946);
   c.lineTo(1060,atWindow?985:975);c.lineTo(0,H);c.closePath();c.clip();
  }
  character(c,resources,t,atWindow?1480:1410,reaching?1125:1065,reaching?916:790,art,.24,1,{placed:true});
  c.restore();
 }
 return true;
}

function depthReactor(c,t,resources,data,scene,shot,context,music){
 if(scene.id!==8||!['portrait','abstract','world'].includes(shot.mode))return false;
 if(!resources.frontSpace?.(c,'reactor',t,shot,music))return false;
 if(shot.mode==='portrait'&&shot.pose&&resources[shot.pose]){
  character(c,resources,t,1375,1150,1030,shot.pose,1.55,1,{placed:true});
  nearBarrier(c,t,{side:1,y:1059,reach:470,rim:'#e98d62',travel:context.local*6});
 }else if(shot.mode==='world'){
  character(c,resources,t,486,951,578,'full',1.6,1,{placed:true});
 }
 foregroundLayer(c,t,data,scene,P.red,context);
 return true;
}

function drawCityStage(c,t,resources,data,s,shot,narrativeShot,color,context,music){
 if(!data.v18||(![5,6,9].includes(s.id)&&s.segment!==33))return false;
 if(!resources.frontSpace?.(c,'city',t,shot,music,s))return false;
 const mode=shot.mode;
 if(mode==='eye'){
  if(showsCharacter(data,t))(data.v38?eyeInsertV38:eyeInsert)(c,t,resources,s,narrativeShot,color,true);
 }else if(mode==='hand'){
  if(showsCharacter(data,t))(data.v38?handInsertV38:handInsert)(c,t,resources,s,narrativeShot,color,flower,true);
 }else if(s.segment===33){
  if(mode==='portrait'){
   character(c,resources,t,1395,1115,1105,'peace',.15,1,{placed:true});
   nearBarrier(c,t,{side:1,y:1010,reach:429,rim:'#8ac6bd',travel:context.local*4});
  }
  if(!data.v48)transmission(c,t,data,P.mint);
 }else if(mode==='portrait'){
  const pose=shot.pose&&resources[shot.pose]?shot.pose:'fear';
  const looksRight=pose==='v17Profile';
  const x=looksRight||s.id===5?595:1370;
  character(c,resources,t,x,1144,pose==='fear'?1165:1050,pose,1,1,{placed:true,lighting:resources.frontSpace.characterLight});
  nearBarrier(c,t,{side:x<960?-1:1,y:1047,reach:410,rim:color,travel:context.local*6});
 }else if((mode==='world'||mode==='wide')&&!shot.starFocus){
  if(data.v19){
   projectedCharacter(c,t,resources,'full',s.id===9?1.65:.65);
  }else{
   const projected=resources.frontSpace.subject;
   const rooted=projected&&[projected.x,projected.y,projected.height].every(Number.isFinite);
   // Keep the same ground anchor as the dolly moves; screen bounds must never switch it to another lane.
   const x=rooted?clamp(projected.x,140,1780):s.id===5?460:1380;
   const y=rooted?clamp(projected.y,650,1120):954;
   const h=rooted?clamp(projected.height,195,810):645;
   character(c,resources,t,x,y,h,'full',s.id===9?1.65:.65,1,{placed:true});
  }
 }
 if(s.id===9&&mode==='abstract'){
  // Tiny displaced survey marks give the reality-cut its visual beat over the same physical city.
  const p=Math.exp(-Math.max(0,t-shot.start)*11);
  for(let i=0;i<4;i++){
   const x=280+i*440,y=325+230*hash(shot.id+i);
   line(c,x-34*p,y,x+66*p,y-9,alpha('#E29177',.25+p*.38),1.2);
  }
 }
 return true;
}

function renderBaseFrame(c,t,resources,data,width=W,height=H){
 configurePalette(data.config.palette);
 resources.fx=characterFxAt(data,t);
 resources.v38=!!data.v38;
 resources.v46=!!data.v46;
 resources.v47=!!data.v47;
 const cue=sceneAt(t,data),shot=shotAt(t,data);
 const visual=finaleVisual(data,t,shot);
 const s=visual!==null&&visual!==cue.id?{...cue,id:visual,color:visual===5?'#D93B4A':cue.color}:cue;
 // 崩坏后期只求值一次：人物降级与 HUD 计量条共用同一份结果。
 let glitch=glitchAt(data,t);
 if(glitch&&shot.rhythm?.beatLocked&&(s.id===8||s.id===9||visual!==null)){
  // The beat cuts already supply the large impulses. Break up texture and shape within the shot.
  glitch={...glitch,pixelate:0,split:glitch.split*.32,outline:glitch.outline*.45,echo:glitch.echo*.52};
 }
 const rush=data.v44?v44RushAt(data,t):null;
 resources.glitch=glitch;
 resources.fxOverride=glitch?.character||(rush?.charStyle?{style:rush.charStyle,mix:1}:null);
 c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle=P.black;c.fillRect(0,0,width,height);c.scale(width/W,height/H);
 const local=t-cue.start,end=sceneEnd(cue,data),progress=clamp(local/(end-cue.start)),e=pulse(data,t),color=resolveInk(s.color)||P.mint;
 const music=musicState(data,t);
 const baseShot=shot.baseShot||shot,mode=shot.mode,variant=mode==='portrait'?1:mode==='wide'?0:shot.variant,shotProgress=clamp((t-baseShot.start)/(baseShot.end-baseShot.start));
 const frontShot=data.frontEdit&&t>=data.frontEdit.start&&t<data.frontEdit.end?shot:null;
 // 快切只换取景；人物到场、终端与意象沿原镜头时间继续，避免反复重启动画。
 const narrativeShot=shot.baseShot?{...shot,start:baseShot.start,end:baseShot.end}:shot;
 const hasLyrics=resources.jizuraDraw||data.v48?(data.lyrics?.lines||[]).some(line=>t>=line.time&&t<line.end):activeLyricCues(data,t).length>0;
 stages.set(c,{t,data,resources,s,frontShot,rush,shot:shot.baseShot?{...narrativeShot,id:baseShot.id}:shot,
  editShot:shot,space:data.v40?resources.frontSpace:null,age:t-baseShot.start,progress:shotProgress,
  energy:e,hasLyrics,lyricBackDrawn:false,music,scaleX:width/W,scaleY:height/H});
 resources.lyricActive=hasLyrics;resources.drawLyricBack=context=>paintLyricBack(context,resources);
 const ctxExtra={local,energy:music.energy,progress};
 const montage=montageAt(data,shot,t);
 const v46Cg=data.v46&&!montage?climaxCgAt(t):null;
 c.save();
 resources.lineFlashStar=null;
 if(v46Cg&&drawV46ClimaxCG(c,t,resources,music,v46Cg)){
  paintLyricBack(c,resources);
 }
 else if(data.v25&&t+1e-8>=DIVE_START&&t+1e-8<DIVE_END&&resources.frontSpace?.(c,'impact',t,shot,music,s)){
  paintLyricBack(c,resources);
 }
 else if(montage&&drawFinaleMontage(c,t,resources,s,shot,music,montage,data.v33?lineArtEntry(shot,data)??shot.start:shot.start,data.v35,data.v36,data.v37)){
  if(data.v37&&montage.endsWith('-city')) resources.lineFlashStar=resources.frontSpace.star;
  paintLyricBack(c,resources);
 }
 else if(!data.v48&&rush?.insert&&drawV44MicroInsert(c,t,resources,data,s,shot,music,rush)){
  paintLyricBack(c,resources);
 }
 else if(drawCityStage(c,t,resources,data,s,shot,narrativeShot,color,ctxExtra,music)){}
 else if(mode==='cold'&&depthServer(c,t,resources,data,s,shot,music)){}
 else if(mode==='cold'&&depthArchive(c,t,resources,shot,music)){}
 else if(mode==='cold'){
  drawColdInterlude(c,{t,shot,data,resources,music,
   drawCharacter:data.v29?undefined:(x,y,h,pose,wind,opacity,placement)=>character(c,resources,t,x,y,h,pose,wind,opacity,placement),
   drawLyricBack:()=>paintLyricBack(c,resources),
  });
 }
 else if(frontShot&&mode==='portrait'&&shot.pose&&resources[shot.pose]){frontPortrait(c,t,resources,data,s,shot,color,ctxExtra,music)}
 else if(depthReactor(c,t,resources,data,s,shot,ctxExtra,music)){}
 else if(mode==='portrait'&&shot.pose&&resources[shot.pose]){climaxPortrait(c,t,resources,data,s,shot,ctxExtra)}
 else if(frontShot&&frontExterior(c,t,resources,data,s,shot,color,ctxExtra,music)){}
 else if(mode==='eye'&&s.id<10){
  const backdrop=data.v40&&resources.frontSpace(c,'insert',t,shot,music,s);
  if(showsCharacter(data,t))(data.v38?eyeInsertV38:eyeInsert)(c,t,resources,s,narrativeShot,color,backdrop);
  // Keep the reactor close-up in the same exposure range as the adjacent half-beat cuts.
  if(visual===8&&s.segment===28){c.fillStyle='#26152083';c.fillRect(0,0,W,H)}
 }
 else if(mode==='hand'&&s.id<11){
  const backdrop=data.v40&&resources.frontSpace(c,'insert',t,shot,music,s);
  if(showsCharacter(data,t))(data.v38?handInsertV38:handInsert)(c,t,resources,s,narrativeShot,color,flower,backdrop);
 }
 else if(mode==='world'&&worldShot(c,t,resources,data,s,shot,color,progress)){}
 else if(s.id===1){
  environment(c,t,data,s,color,ctxExtra);
  if(data.v47){
   // V47: quiet 25-ji nocturnal studio desk + refined Japanese editorial Mincho opening title
   seatedTerminal(c,resources,t,data,1360,971,760);
   if(!data.v48)drawV47OpeningTitle(c,t,hasLyrics);
  }else if(data.v46){
   // V46: clean non-overlapping Vocaloid pop title card + hand-drawn CRT observatory desk!
   seatedTerminal(c,resources,t,data,1360,971,760);
   drawV46OpeningCard(c,t,data,color,hasLyrics);
  }else{
   // 仍在运行的终端：房间里"有人值守"的证据。
   terminal(c,t,data,95,640,370,230,color);terminal(c,t,data,1475,580,340,210,color);
   seatedTerminal(c,resources,t,data,1360,971,760);
   largeWords(c,'LAST',100,370,164,P.paper);largeWords(c,'SIGNAL',92,520,164,color);
   spaced(c,'SYSTEM TEMPERATURE : NOMINAL',103,578,16,2,color);
   text(c,'世界の終わりを、記録する。',107,631,28,P.white,serif);
   const logs=['INITIALIZING…','OBSERVER: XIAOCHU','STATUS: ONLINE'];logs.forEach((l,i)=>{if(t>i*.9+.2)text(c,l.slice(0,Math.floor((t-i*.9-.2)*25)),107,737+i*33,18,color)});
  }
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===2){
  // 无限数据空间：走廊有明确的透视与纵深，窗口挂在空间里而不是铺在画面上。
  environment(c,t,data,s,color,{...ctxExtra,overrides:{corridor:{speed:.085+music.energy*.07}}});
  const close=variant===1;
  // 复制、重叠、错位的小初残影：同一个答案在数据空间里不断返回。
  for(let i=3;i>=1;i--){
   const d=i*1.35;
   c.save();c.globalAlpha=.15-i*.035;
   character(c,resources,t-d*.11,(close?1405:1190)-i*52+i*11,(close?1130:941)-i*7,(close?1160:765)*(1-i*.012),'calm',.35);
   c.restore();
  }
  character(c,resources,t,close?1405:1190,close?1130:941,close?1160:765,close?'calm':'full',.35);
  text(c,'01 / DEAD VARIABLES',115,205,18,color);largeWords(c,'RETURN',98,340,116,P.paper);largeWords(c,'NULL',98,466,116,color);
  for(let i=0;i<3;i++){terminal(c,t+i*.1,data,120+i*38,540+i*78,540,230,color,i===2?'RETRY':'OBSERVE')}
  for(let i=0;i<9;i++){const yy=180+i*77;const x=1745+Math.sin(t*.4+i)*18;text(c,`[${i.toString(16).padStart(2,'0')}]`,x,yy,15,color)}
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===3){
  // 温度真的升起来：机柜过热、屏幕报警、曲线失控、空气开始扰动。
  environment(c,t,data,s,P.teal,{...ctxExtra,overrides:{racks:{color:'#ED8B50'},monitors:{color:'#ED8B50'},trace:{volatility:1.4+music.energy*1.8}}});
  character(c,resources,t,variant===1?1350:1230,variant===1?1110:941,variant===1?1130:776,variant===1?'fear':'full',.45);
  c.save();c.globalAlpha=.6;const pts=[];for(let i=0;i<160;i++){const x=90+i*9,yy=800-Math.pow(i/160,2)*(380+e*30)+Math.sin(i*.12+t*1.8)*12;pts.push([x,yy])}path(c,pts,P.orange,3);c.restore();
  largeWords(c,'異常検知',110,330,98,P.paper);text(c,'TEMPERATURE RISING',119,390,25,P.orange);text(c,`${(31+progress*18).toFixed(2)} °C`,110,530,90,P.orange);line(c,107,570,680,570,P.orange,2);text(c,'THRESHOLD / 42.00',112,603,17,P.orange);
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===4){
  // 循环要磨损：每一轮循环多一道裂痕、一块污渍、一盏灭掉的灯。
  const onsetEvents=data.shots?.loopOnsets||data.features.onsetTimes||[];
  const beat=lastEventIndex(onsetEvents,t)-lastEventIndex(onsetEvents,s.start),word=beat%2?'RETRY':'DELETE';
  const wear=clamp(beat/14);
  environment(c,t,data,s,color,{...ctxExtra,overrides:{corridor:{speed:.16+music.energy*.08},panels:{count:5+Math.floor(wear*4)}}});
  for(let j=0;j<5;j++){const z=fract(j/5+local*.12),sz=1+z*.35;c.save();c.translate(960,540);c.rotate((j-2)*.035*Math.sin(local*.5));c.globalAlpha=.12+z*.13;c.strokeStyle=P.orange;c.lineWidth=1;c.strokeRect(-680*sz,-310*sz,1360*sz,620*sz);c.restore()}
  // 循环磨损：裂纹与熄灭的灯随次数累积。
  c.save();c.globalAlpha=.5+wear*.4;c.strokeStyle=P.orange;c.lineWidth=1.4;
  for(let i=0;i<Math.floor(wear*7);i++){const x=hash(i*3.7)*1920,y=hash(i*5.1)*1080;c.beginPath();c.moveTo(x,y);c.lineTo(x+(hash(i*7.3)-.5)*260,y+(hash(i*9.1)-.5)*220);c.stroke()}
  c.restore();
  largeWords(c,word,-30+Math.sin(local*1.7)*20,385,225,P.paper);largeWords(c,word,950,890,185,P.orange,Math.PI);
  character(c,resources,t,mode==='portrait'?1340:970,mode==='portrait'?1155:929,mode==='portrait'?1235:750,mode==='portrait'?'fear':'full',.8);text(c,`LOOP ${String(beat).padStart(4,'0')}  /  CHECKSUM MISMATCH`,130,925,19,P.orange);
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===5){
  // 黑星：它在天际线之后升起，城市因此有了前后关系。
  environment(c,t,data,s,P.red,{...ctxExtra,overrides:{
   sky:{skyMid:mixHex('#7A1920','#D8402E',music.energy),glowX:1080},
   skyline:{ruin:music.onset*.7+progress*.25},
   blackstar:{r:268+progress*40+music.energy*36},
  }});
  if(variant===1){character(c,resources,t,570,1158,1320,'fear',.1);c.fillStyle='#090C1320';c.fillRect(0,0,W,H);circle(c,582,380,160,P.orange,1)}
  else character(c,resources,t,460,939,759,'full',.5);
  text(c,'BLACK STAR',1140,878,36,P.white);text(c,'ABSORPTION / NO EMISSION',1140,915,15,P.white);text(c,'観測不能',98,253,65,P.paper,serif);
  line(c,1050,150,1660,150,P.white);text(c,`α ${((t*.018)%1).toFixed(4)}    δ −04.0021`,1320,130,15,P.white);
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===6){
  environment(c,t,data,s,color,{...ctxExtra,overrides:{ruins:{collapse:progress*.9}}});
  if(mode==='portrait'){character(c,resources,t,1390,1145,1200,'fear',.55);text(c,'落下',100,410,150,P.paper,serif)}
  else{character(c,resources,t,1160,931,758,'full',1.4);['世','界','崩','壊'].forEach((ch,j)=>text(c,ch,160,225+j*155,130,P.paper,serif))}
  particles(c,t,P.orange,140,2);text(c,'ALL CHANNELS LOST / CITY SECTOR 07',112,922,18,P.orange);
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===7){
  // 最安静的一段：一间有阳光的窗边房间。
  environment(c,t,data,s,P.teal,ctxExtra);
  // 桌上的小花：玻璃杯里的花，有影子、有窗光落在桌面。
  const fx=520,fy=868;
  c.save();
  c.globalAlpha=.30;c.fillStyle='#7E8474';
  c.beginPath();c.ellipse(fx+26,fy+96,74,15,0,0,TAU);c.fill();
  c.globalAlpha=.9;c.fillStyle='rgba(214,222,206,.55)';
  c.beginPath();c.moveTo(fx-34,fy+96);c.lineTo(fx+34,fy+96);c.lineTo(fx+26,fy+150);c.lineTo(fx-26,fy+150);c.closePath();c.fill();
  c.strokeStyle='rgba(236,242,226,.8)';c.lineWidth=2;c.stroke();
  c.strokeStyle=P.teal;c.lineWidth=3;
  c.beginPath();c.moveTo(fx,fy+100);c.quadraticCurveTo(fx+6,fy+40,fx-2,fy-10);c.stroke();
  c.restore();
  const glow=c.createRadialGradient(fx,fy-14,10,fx,fy-14,230);glow.addColorStop(0,alpha(P.teal,.26));glow.addColorStop(1,alpha(P.teal,0));
  c.save();c.globalCompositeOperation='lighter';c.fillStyle=glow;c.fillRect(fx-240,fy-250,480,480);c.restore();
  flower(c,fx,fy-24,84,t,P.teal,.85);
  if(mode==='portrait'){
   character(c,resources,t,1360,1095,1140,shot.expression==='peace'?'peace':'sad',.15);
   // A nearby sill runs in front of the cropped body, with warmer light on its top edge.
   path(c,[[1040,1080],[1200,943],[1940,948],[1940,1080]],'#A89C84',1,true);
   path(c,[[1115,1057],[1200,943],[1940,948],[1940,973],[1230,968],[1155,1064]],'#D7C8AA',1,true);
   line(c,1200,943,1935,949,'#EEE0C1',2.4);
  }else if(showsCharacter(data,t)){
   const x=floorX(c,1390),y=959,h=710;
   chair(c,x,y,h,true);character(c,resources,t,x,y,h,'seated',.15,1,{placed:true});
  }
  if(!data.v48){
  text(c,'MEMORY / 0001',122,207,18,P.teal);largeWords(c,'STILL',112,396,111,P.teal);largeWords(c,'HERE.',112,515,111,P.teal);text(c,'消せない記録。',123,680,39,P.teal,serif);if(!hasLyrics)text(c,'ARCHIVE / SUNLIGHT / WIND / A SMALL FLOWER',124,742,14,P.teal);
  c.save();c.globalAlpha=.35;line(c,930,140,930,900,P.teal);text(c,'PLAYBACK',124,895,15,P.teal);c.restore();
  }
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===8){
  // 核心在熔毁：结构向内塌陷，地面开裂，空气扭曲。
  environment(c,t,data,s,P.red,{...ctxExtra,overrides:{corestructure:{r:520+progress*30+music.energy*30}}});
  for(let i=0;i<5;i++){c.save();c.translate(960,520);c.rotate(t*.04+i*.61);c.globalAlpha=.25;line(c,-1300,0,1300,0,P.paper,1);c.restore()}
  reactorDeck(c,t,{vanishX:floorX(c,1020),energy:music.energy});
  character(c,resources,t,mode==='portrait'?1350:980,mode==='portrait'?1142:916,mode==='portrait'?1230:748,mode==='portrait'?'fear':'full',1.8);
  text(c,'THERMAL',90,335,98,P.paper);text(c,'RUNAWAY',88,435,98,P.paper);c.save();c.globalAlpha=.68;text(c,'CORE STATUS: CRITICAL',mode==='portrait'?110:1510,863,17,P.paper);text(c,'RECOVERY FAILED',mode==='portrait'?110:1510,890,17,P.paper);c.restore();text(c,'臨界',mode==='portrait'?105:1555,mode==='portrait'?620:325,105,P.paper,serif);
  for(let i=0;i<11;i++){const x=(mode==='portrait'?110:1510)+i*24;c.fillStyle=i<8?'#A85F4A':'#521C2D';c.fillRect(x,909,18,3)}
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===9){
  // 世界失效要留下证据：翻转的城市剖面、网格化的地面、仍在下落的碎片。
  environment(c,t,data,s,P.red,{...ctxExtra,overrides:{
   sky:{skyMid:mixHex('#6B151C','#C0303A',music.energy)},
   skyline:{ruin:music.onset*.6+progress*.3},
  }});
  c.save();c.translate(960,540);c.rotate(Math.sin(local*.15)*.08);for(let j=0;j<8;j++){const x=(hash(j)*2200-1100+local*42)%2200;c.globalAlpha=.35;line(c,x,-800,x+200,800,P.red,j%3?1:5)}c.restore();
  character(c,resources,t,mode==='portrait'?1360:980,mode==='portrait'?1138:925,mode==='portrait'?1196:766,mode==='portrait'?'fear':'full',2);
  if(mode!=='portrait'&&variant===1){c.save();c.globalAlpha=.09;character(c,resources,t-.06,1015,929,766,'full',2);c.restore()}
  const targetX=1420,targetY=410;circle(c,targetX,targetY,11+Math.sin(t*2)*2,P.mint,2);line(c,1120,570,targetX,targetY,P.mint,.6);text(c,'ONE SIGNAL REMAINS',1160,655,25,P.mint);largeWords(c,'REALITY',70,300,110,P.paper);largeWords(c,'ERROR',70,419,110,P.red);
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else if(s.id===10){
  // 信号要有出处，也要有去处：从观测站出发，穿过城市上空，指向星空。
  environment(c,t,data,s,P.mint,ctxExtra);
  if(mode==='portrait'){character(c,resources,t,1270,1118,1175,'peace',.1);nearBarrier(c,t,{side:1,y:966,reach:820,rim:P.mint});text(c,'THE LAST MESSAGE',105,290,62,P.paper);terminal(c,t,data,108,420,640,270,P.mint);text(c,'SEND / MEMORY.ARCHIVE',130,743,24,P.mint)}
  else transmission(c,t,data,P.mint);
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }else{
  // 结尾：她不在了，但系统还在。灯由远及近逐盏熄灭，只剩一点薄荷绿。
  environment(c,t,data,s,P.teal,{...ctxExtra,overrides:{racks:{color:'#C8CCD1'},monitors:{color:'#C8CCD1'}}});
  const lamps=8;
  for(let i=0;i<lamps;i++){
   const off=clamp((progress-.1)*lamps-i*.5,0,1);
   if(off>=1)continue;
   const lx=200+i*224,ly=128;
   // 吊灯的灯罩与吊线
   c.save();c.globalAlpha=(1-off)*.9;
   c.strokeStyle=alpha(P.paper,.35);c.lineWidth=1.4;c.beginPath();c.moveTo(lx,0);c.lineTo(lx,ly-10);c.stroke();
   c.fillStyle=alpha('#0A1218',.9);c.beginPath();c.moveTo(lx-26,ly+6);c.lineTo(lx+26,ly+6);c.lineTo(lx+14,ly-10);c.lineTo(lx-14,ly-10);c.closePath();c.fill();
   c.strokeStyle=alpha(P.paper,.5);c.lineWidth=1.4;c.stroke();
   c.fillStyle=alpha(P.paper,.85);c.beginPath();c.ellipse(lx,ly+7,22,5,0,0,TAU);c.fill();
   // 灯下的光锥
   c.globalCompositeOperation='lighter';
   const cone=c.createLinearGradient(lx,ly, lx,ly+520);
   cone.addColorStop(0,alpha(P.paper,.16));cone.addColorStop(1,alpha(P.paper,0));
   c.fillStyle=cone;
   c.beginPath();c.moveTo(lx-22,ly+7);c.lineTo(lx+22,ly+7);c.lineTo(lx+150,ly+520);c.lineTo(lx-150,ly+520);c.closePath();c.fill();
   const g=c.createRadialGradient(lx,ly+7,2,lx,ly+7,150);g.addColorStop(0,alpha(P.paper,.30));g.addColorStop(1,alpha(P.paper,0));
   c.fillStyle=g;c.fillRect(lx-160,ly-140,320,320);
   c.restore();
  }
  // 她站过的地方留下的东西：椅子与掉在地上的发带。
  c.save();c.fillStyle='#0C171D';c.fillRect(1290,880,170,26);c.fillRect(1300,906,14,120);c.fillRect(1436,906,14,120);
  c.strokeStyle='#7A5C86';c.lineWidth=5;c.beginPath();c.moveTo(1370,860);c.bezierCurveTo(1400,930,1330,960,1380,1010);c.stroke();c.restore();
  // 唯一剩下的薄荷绿光点
  c.save();c.globalCompositeOperation='lighter';const g=c.createRadialGradient(1348,930,2,1348,930,220);
  g.addColorStop(0,alpha(P.mint,.30));g.addColorStop(1,alpha(P.mint,0));c.fillStyle=g;c.fillRect(1128,710,440,440);c.restore();
  circle(c,1348,930,5,P.mint,1.4);
  c.fillStyle=P.black;c.globalAlpha=.28+progress*.36;c.fillRect(0,0,W,H);c.globalAlpha=1;
  const ls=['OBSERVER: XIAOCHU','LAST SIGNAL: SENT','RESPONSE: UNKNOWN'];ls.forEach((l,i)=>{if(local>i*.9)text(c,l,610,480+i*45,27,i===1?P.mint:P.white)});if(progress<.78)text(c,'_',610,645,30,P.mint);
  foregroundLayer(c,t,data,s,color,ctxExtra);
 }
 c.restore();
 if(s.id!==7&&mode!=='eye')particles(c,t,color,55,.2);
 // Deliberate tears are confined to a thin band and never invert the whole frame.
 const tearEvents=data.cues.events?.filter(e=>e.type==='tear')||[];for(const ev of tearEvents){const dt=t-ev.time;if(dt>=0&&dt<.14){const yy=220+hash(ev.time)*570;c.fillStyle='#090C1370';c.fillRect(60,yy,1800,16);line(c,60,yy,1860,yy,color,1)}}
 paintLyricBack(c,resources);
 drawFrontPlane(c,resources,stages.get(c),'front');
 if(!data.v48&&!resources.jizuraDraw)drawLyricMotifs(c,t,resources,data,'front');
 c.restore();
}
function renderOverlay(c,t,resources,data,width,height){
 const s=sceneAt(t,data),shot=shotAt(t,data),mode=shot.mode,color=resolveInk(s.color)||P.mint;
 c.save();c.setTransform(1,0,0,1,0,0);c.scale(width/W,height/H);
 if(mode==='abstract'||s.id===2||s.id===3)hud(c,t,data,s,s.id===7?P.teal:color);
 else if(mode!=='eye'&&s.id!==11){spaced(c,'LAST SIGNAL',70,61,12,4,s.id===7?P.teal:color);text(c,`REC ${String(shot.id).padStart(3,'0')}`,1700,61,13,s.id===7?P.teal:color)}
 // 崩坏计量条：重复段与高潮段显示信号损坏程度。
 const g=resources.glitch??glitchAt(data,t);
 if(g){const seg=10,sw=14,gap=3,right=1700,lit=g.intensity*seg;
  for(let i=0;i<seg;i++){const on=lit>i;c.fillStyle=on?(i>6?P.red:i>3?P.orange:color):'#9DE4C21F';c.fillRect(right-(seg-i)*(sw+gap)+gap,80,sw,4)}
  text(c,'DECONSTRUCT',right,73,10,g.intensity>.45?P.red:P.white);}
 // Restrained texture; no random source, flicker, full-screen bloom, or history buffers.
 c.save();c.globalAlpha=.045;c.fillStyle=s.id===7?P.teal:P.white;for(let i=0;i<64;i++)c.fillRect(0,i*17,W,.6);c.restore();
 if(t<2.73){c.fillStyle=P.black;c.globalAlpha=1-ease((t-1.9)/.8);c.fillRect(0,0,W,H);c.globalAlpha=1;if(t<2.2)text(c,'_',137,580,48,P.mint)}
 if(t>data.config.duration-1.25){c.fillStyle=P.black;c.globalAlpha=ease((t-(data.config.duration-1.25))/1.2);c.fillRect(0,0,W,H);c.globalAlpha=1}
 c.restore();
}
export function renderFrame(c,t,resources,data,width=W,height=H){
 // 面部保护矩形每帧重置一次：转场会画两帧（当前 + 出场），两帧的人物都要保护，
 // 所以不能在 renderBaseFrame 里清（那会把当前帧的矩形抹掉）。
 resources.protect=null;
 if(data.v49)return resources.drawV49(c,t,resources,data,width,height,shotAt(t,data),musicState(data,t));
 if(data.v48){
  const shot=shotAt(t,data);
  return resources.drawV48(c,t,resources,data,width,height,shot,musicState(data,t),
   (ctx,at)=>renderMotionFrame(ctx,at,resources,data,width,height,renderBaseFrame));
 }
 renderMotionFrame(c,t,resources,data,width,height,renderBaseFrame);
 const shot=shotAt(t,data);resources.lyricContrast=showsCharacter(data,t)&&!!shot.rhythm&&(shot.mode==='eye'||shot.mode==='hand');
 const followsFinale=resources.finaleReadingAt?.(t);
 const montage=montageAt(data,shot,t);
 const paper=isPaperMontage(montage);
 const lineFlash=lineArtFlashAge(data,shot,t);
 const pulse=resources.beatGlitch&&glitchToggle.enabled
  ? glitchPulseAt(data,t,finaleVisual(data,t,shot)??sceneAt(t,data).id)
  : null;
 const beatGlitch=pulse&&v24GlitchAt(data,t,pulse);
 function damagePicture(){
  if(data.v47&&(shot.mode==='eye'||shot.mode==='hand'))return;
  if(!paper&&!(data.v45&&(montage||isRushPaper(data,t)||t>=DIVE_START))){
   applyGlitch(c,t,data,resources,width,height);
   if(beatGlitch)resources.beatGlitch(c,t,resources,width,height,beatGlitch);
  }
 }
 function impactExposure(){
  if(!data.v45&&data.v25&&t+1e-8>=IMPACT_BEAT&&t+1e-8<DIVE_END){
   c.save();c.setTransform(width/W,0,0,height/H,0,0);
   drawImpactExposure(c,t);
   c.restore();
  }
 }
 if(followsFinale&&!data.v37){
  renderOverlay(c,t,resources,data,width,height);
  damagePicture();
  impactExposure();
 }
 function flashLineArt(){
  if(lineFlash===null)return;
  let star=resources.lineFlashStar;
  const camera=cameraAt(data,t);
  if(star&&camera.enabled){
   const ax=W*camera.anchorX,ay=H*camera.anchorY;
   const dx=(star[0]-ax)*camera.zoom,dy=(star[1]-ay)*camera.zoom;
   const sin=Math.sin(camera.roll),cos=Math.cos(camera.roll);
   star=[ax+camera.panX+cos*dx-sin*dy,ay+camera.panY+sin*dx+cos*dy];
  }
  drawLineArtFlash(c,shot,lineFlash,montage,width,height,star,data.v44?.36:1);
 }
 if(data.v44){
  const rush=v44RushAt(data,t);
  const rushPaper=isRushPaper(data,t);
  const sketchActive=Boolean(rush?.sketch&&!montage);
  damagePicture();
  if(!paper&&!rushPaper&&!(data.v47&&(shot.mode==='eye'||shot.mode==='hand')))resources.firstImpact?.(c,t,resources,data,width,height);
  if(followsFinale)impactExposure();
  if(sketchActive)applySketchFrame(c,resources,width,height,rush.sketch,rush.age,rush.level);
  flashLineArt();
  finishApocalypse(c,t,data,resources,width,height,{
   paper:paper||rushPaper,
   sketch:sketchActive,
   charInk:rush?.charStyle==='ink',
   flash:lineFlash!==null,
   filterLook:rush?.filter||null,
  });
  // Simultaneous glowing 白描 contour overlay on top of filtered scene in ultra-fast BPM bars!
  if(rush?.sketchOverlay&&!sketchActive&&!montage&&!paper&&!rushPaper){
   if(!data.v47 || rush.sketchOverlay.tone==='crimson'){
    applySketchOverlay(c,resources,width,height,data.v47?'crimson':rush.sketchOverlay.tone,rush.sketchOverlay.strength*(data.v47?.45:1));
   }
  }
  if(data.v47){
   const curStage=data.v40Stages?.find(st=>t+1e-8>=st.start&&t+1e-8<st.end);
   const v47Bleached=Boolean(curStage&&['rebuild-15','rebuild-16','rebuild-19','rebuild-23'].includes(curStage.room));
   const curScene=sceneAt(t,data);
   const v47Hot=[3,4,5,6,8,9].includes(curScene.id)&&!v47Bleached;
   if(rush&&!montage)drawV47BeatAccent(c,t,rush,width,height,{paper:paper||rushPaper,bleached:v47Bleached,hot:v47Hot});
  }else if(!data.v45||!montage)drawV44Rush(c,t,data,width,height,resources);
  if(data.v46){
   const curScene=sceneAt(t,data);
   drawV46PopFrame(c,t,data,resources,width,height,{
    paper:paper||rushPaper,
    flash:lineFlash!==null,
    hot:[3,4,5,6,8,9].includes(curScene.id),
   });
  }
 }
 if(!data.v37)flashLineArt();
 // The current reading layer follows the incoming camera, but remains intact during
 // image wipes. Background keyword echoes still receive true scene occlusion.
 const camera=followsFinale?null:cameraAt(data,t,true);c.save();c.setTransform(1,0,0,1,0,0);
 if(camera?.enabled){const ax=width*camera.anchorX,ay=height*camera.anchorY;c.translate(ax+camera.panX*width/W,ay+camera.panY*height/H);c.rotate(camera.roll);c.scale(camera.zoom,camera.zoom);c.translate(-ax,-ay)}
 c.scale(width/W,height/H);if(resources.jizuraDraw)resources.jizuraDraw(c,t,data,'front');else drawLyricArt(c,t,resources,data,'front');c.restore();
 if(data.v47){
  const curStage=data.v40Stages?.find(st=>t+1e-8>=st.start&&t+1e-8<st.end);
  const v47Bleached=Boolean(curStage&&['rebuild-15','rebuild-16','rebuild-19','rebuild-23'].includes(curStage.room));
  const curScene=sceneAt(t,data);
  const v47Hot=[3,4,5,6,8,9].includes(curScene.id)&&!v47Bleached;
  const letterbox=shot.mode==='eye'||shot.mode==='hand'||curScene.id===7||curScene.id===10||curScene.id===11;
  drawV47EditorialFrame(c,t,data,resources,width,height,{
   paper:paper||isRushPaper(data,t),
   bleached:v47Bleached,
   flash:lineFlash!==null,
   hot:v47Hot,
   letterbox,
   sceneLabel:curStage?.title||null,
  });
 }else if(data.v44||!followsFinale||data.v37){
  renderOverlay(c,t,resources,data,width,height);
  if(!data.v44)damagePicture();
 }
 if(data.v37&&!data.v44){
  if(followsFinale)impactExposure();
  flashLineArt();
 }
 if(!data.v44&&!paper)resources.firstImpact?.(c,t,resources,data,width,height);
 // 中文译文固定在屏幕空间，并且画在故障之后：阅读层不被故障块切碎，
 // 也不会被歌词镜头推到底部 HUD 上（src/jizura_layer.mjs 的 subtitle）。
 resources.jizuraSubtitle?.(c,t,data,width,height);
 // V38 收尾层：影调、柔光、暗角与颗粒在所有内容层之后统一执行。
 if(data.v38&&!data.v44)finishFrame(c,t,data,resources,width,height,{paper,flash:lineFlash!==null});
}
