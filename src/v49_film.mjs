import * as T from 'three';
import {replaceGesture,offering} from './v62_cast.mjs';
import {roomId} from './v45_sets.mjs';
import {trackRun} from './v45_edit.mjs';
import {v44RushAt,isRushPaper,drawV44MicroInsert,drawV44Rush} from './v44_rush.mjs';
import {applySketchFrame,applySketchOverlay} from './v44_sketch.mjs';
import {finishApocalypse} from './v44_grade.mjs';
import {v40StageAt} from './v40_stages.mjs';
import {eyeInsertV38} from './v38_inserts.mjs';
import {drawV47Flower,drawV47BeatAccent,drawV47EditorialFrame} from './v47_planar.mjs';
import {glitchToggle,applyGlitch,glitchAt} from './glitch.mjs';
import {sceneAt} from './film.mjs';
import {finaleVisual} from './v20_edit.mjs';
import {glitchPulseAt} from './v22_rhythm.mjs';
import {v24GlitchAt} from './v24_finale.mjs';
import {DIVE_START} from './v25_impact.mjs';
import {drawFinaleMontage} from './v30_montage.mjs';
import {run} from './v48_type.mjs';
import {ink,ivory,red,rnd,actor,paper,sat,smooth,line} from './v48_print.mjs';
import {updateSwallows} from './v49_swallows.mjs';
import {createWorld} from './v49_world.mjs';
import {createPrinter} from './v49_print.mjs';
import {createBreakaway} from './v49_fracture.mjs';
import {drive} from './v50_motion.mjs';
import {drive62,onSet} from './v62_camera.mjs';
import {panelAt,cutIn,outflow,fault} from './v50_bands.mjs';
import {castAt,drawPanel51,panelStyles} from './v51_edit.mjs';
import {activateInkGeometry,actorCue53,inkCue53} from './v53_ink.mjs';
import {discharge54,montage54} from './v54_edit.mjs';
import {cameraAt} from './transitions.mjs';

const locations=new Set([1,8,10,18,19,20,23,24,28,29,34]);
const hot=new Set([3,4,5,6,7,8,9,10,11,12,13,14,17,25,26,27,28,29,30,31,32]);
const left=new Set([1,7,8,10,12,15,16,21,25,26,27,30,32]);
const worldLine=new Set([2,59,95,115,116]);
const pairs=[['v16Look','v17Profile'],['v17Dial','sad'],['v17Brace','v16Reach'],['v16Shield','fear']];
const px=(x,y,w,h,pale=false,mode='stage')=>({x,y,w,h,pale,mode});

function editorial(t,data,shot,music){
 const stage=v40StageAt(data.v40Stages,t),id=stage.segment;
 const n=data.lyrics.lines.findIndex(l=>l.time<=t&&t<l.end)+1;
 const rush=v44RushAt(data,t);
 const age=t-stage.start,p=sat(age/(stage.end-stage.start));
 const phase=sat((t-shot.start)/Math.max(1/60,shot.end-shot.start));
 const damage=id===29?.47+.53*p:id===31||id===32?.63:id===28?.35:0;
 const attack=rush?Math.exp(-rush.age*14)*(rush.hyper?.86:.56):0;
 const kick=sat(attack+music.onset*.13+damage*.19);
 const outside=locations.has(id)||worldLine.has(n);
 const heat=id===1?.7:id===18?.13:id===20?.05:id===33?.26:hot.has(id)?1:0;
 const side=n===2||n===59||n===95||n===98?1:left.has(id)?-1:1;
 const pale=id===15||id===16||n===2;
 // The camera keeps the source shot duration. Close-ups have a separate
 // treatment so the Japanese line and iris do not fight for the same area.
 // V47 cut rhythm: only the shot list decides where an eye insert lands; no
 // extra insert is forced on a lyric line.
 const original=shot.mode==='eye'&&id!==1&&id!==28&&id!==34
  &&(id!==20||t-shot.start<.39);
 const iris=original;
 return {t,stage,shot,n,age,p,phase,rush,damage,kick,outside,heat,pale,side,iris};
}

function roomScene(camera,prepare,e,music){
 const {stage:sceneCue,t,shot,rush,phase,kick,damage}=e;
 const which=sceneCue.room,entry=prepare(which);
 const ctx={sceneCue,t,camera,shot,music,cityInk:null,study:null};
 const metadata=entry.track(ctx).userData;
 if(e.v62)onSet(camera,roomId(which),e);
 else trackRun(camera,roomId(which),t,sceneCue);
 const scene=entry.scene;
 if(e.v62)scene.userData.thermal62=e.thermal;
 scene.userData.subject=metadata.subject;
 const scale=sceneCue.segment===21?.44:1;
 if(rush){
  camera.rotateZ((rush.angle.roll*1.45+.04*Math.sin(3.9*t)*damage)*scale);
  camera.rotateY(-rush.angle.panX*.73*scale);
  camera.rotateX(rush.angle.panY*.45*scale);
  camera.zoom=1+((rush.angle.scale-1)*.68+.033*kick)*scale;
 }else{
  camera.zoom=1+.041*phase+.007*music.onset;
  camera.rotateZ(.013*Math.sin(t*.64));
 }
 e.drive?.(camera,e,false);
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
 entry.update(ctx,metadata);
 return scene;
}

function masthead(c,t,end){
 const age=end?t-238:t,x=1363,y=458;
 c.save();
 if(end){
  c.globalAlpha=smooth(age/.7);
  c.shadowBlur=16;c.shadowColor='#131631';
  run(c,'最後の信号',x,y,74,ivory,600,.27);
  run(c,'小初',x,y+114,35,ivory,500,.31);
 }else{
  c.shadowBlur=12;c.shadowColor='#fff0cd6e';
  for(let i=0;i<3;i++){
   const spread=Math.exp(-Math.max(0,t-.05*i)*8);
   const a=x+(i-1)*(231+19*spread),b=y+([0,63,16][i]-42)*spread;
   run(c,'熱異常'[i],a+4+11*spread,b+3,213,red,800);
   run(c,'熱異常'[i],a,b,213,ink,800);
  }
  line(c,1029,620,1700,620,ink,2);
  run(c,'詞・曲　いよわ',1173,674,36,ink,600,.09);
  run(c,'小初',1649,674,36,ink,600,.21);
 }
 c.restore();
}

function eye(c,r,e){
 const {shot,t,n,stage}=e,lyric=r.lyricActive;
 r.lyricActive=true;
 const beat=n>=9&&n<=17;
 // V45's original 1672 x 941 crop map, relighting and pupil rings.
 const insert=beat?{...shot,id:n-9,start:e.line.time,end:e.line.end}:shot;
 eyeInsertV38(c,t,r,stage,insert,red);
 r.lyricActive=lyric;
 const tint=c.createLinearGradient(0,610,0,1000);
 tint.addColorStop(0,'#08091800');tint.addColorStop(1,'#080918b5');
 c.fillStyle=tint;c.fillRect(0,610,1920,400);
 return px(960,819,1460,211,false,'eye');
}

// Fold the final V45 eye shot into the horizon. The camera keeps moving
// behind the slit, so the ground is already tearing open when it closes.
function shutter(c,r,e){
 const x=smooth((e.phase-.08)/.92),dy=525-57*x;
 const h=420*(1-x)+1,tilt=59*Math.sin(Math.PI*x);
 const path=new Path2D();
 path.moveTo(0,dy-h+tilt);path.lineTo(1920,dy-h-tilt);
 path.lineTo(1920,dy+h-tilt);path.lineTo(0,dy+h+tilt);path.closePath();
 c.save();c.clip(path);eye(c,r,e);c.restore();
 c.lineWidth=9;c.strokeStyle=ink;c.stroke(path);
 c.lineWidth=2;c.strokeStyle=red;c.stroke(path);
}

function performer(c,r,e,data){
 const {stage,shot,side,t,n,p,phase,kick,heat,rush,age}=e;
 const id=stage.segment,mode=shot.mode;
 const wide=mode==='wide'||mode==='world',chill=heat<.5;
 const fx=glitchToggle.enabled&&data.cues.characterFx?.length;
 let x=960+side*493;
 if(id===34||id===15&&t<97.517)return null;
 if(id===28)return px(960,476,1450,596);
 if(id===1){
  actor(c,r,'v17Profile',466+age*10,1184,1131+age*14);
  return null;
 }
 if(id===21){
  // Let the bird carry the action on the overhead and terminal inserts.
  if(shot.start<137)actor(c,r,'v17Profile',348-111*phase,1250,1047+110*phase,true);
  else if(shot.start>=137&&shot.start<139)actor(c,r,'v17Dial',1564+93*phase,1215,1120+100*phase,true);
  else if(shot.start>=154&&shot.start<156)actor(c,r,'v16Look',292+65*phase,1184,860+117*phase,true);
  else if(shot.start>=164)actor(c,r,'peace',1521+73*phase,1150,1086+57*phase,true);
  return null;
 }
 if(n===98||n===99)return px(960,784,1420,256);
 if(id===29)return px(451,462,788,730);
 let pose=shot.pose||shot.expression||'calm';
 if(id===2)pose=n===2?'v17Profile':n===3?'v16Look':n===4?'v17Dial':'v17Dial';
 else if(id===8)pose=n<41?'v17Profile':n===45?'v16Shield':'v17Brace';
 else if(id===10)pose=n<53?'v17Profile':n<56?'v16Look':'v16Shield';
 else if(id===18)pose=n<74?'v17Dial':n<77?'sad':'peace';
 else if(id===20)pose=n<86?'v16Look':n<89?'sad':'v16Shield';
 else if(id===22)pose=n<94?'v17Profile':n===94?'v16Look':'peace';
 else if(id===23)pose='sad';
 else if(id===33)pose='v16Look';
 else if(n===59)pose='v16Shield';
 else if(n===115||n===116)pose=n===115?'v16Look':'v17Profile';
 else if(rush?.pose&&r[rush.pose])pose=rush.pose;
 else if(mode==='abstract')pose=pairs[id%4][shot.id%2];
 if(mode==='hand'&&id!==8&&id!==18){
  if(e.v62){replaceGesture(c,r,e);return null}
  const a=phase*Math.PI;
  c.save();
  c.translate(1437+Math.cos(a)*61,740);
  c.rotate(-.11+.155*Math.sin(a));
  const height=952+112*phase;
  actor(c,r,'hand',0,height*.5,height,chill);
  if(id===15||id===22||id===27){
   const release=smooth((phase-.24)/.74);
   drawV47Flower(c,-.456*height+133*release,-.365*height-256*release,92-16*release,t+phase*6,id===15,1-release*.34);
  }
  c.restore();
  return px(399,379,702,634,e.pale);
 }
 if(id===33){
  actor(c,r,'v16Look',1538+48*p,1172,1087-145*p,true);
  return null;
 }
 if(wide&&!e.outside&&id!==2){
  if(mode==='wide'||id===32)return px(960,472,1290,709,e.pale);
  actor(c,r,pose,x+side*(1-phase)*55,1187,953+86*phase+12*kick,chill);
  return px(960-side*462,461,855,706,e.pale);
 }
 if(!r[pose])pose='v17Profile';
 const close=mode==='portrait'||mode==='abstract';
 const power=(rush?.angle?.scale||1)-1;
 const z=(close?1210:1090)+power*465+phase*(close?116:65)+kick*18;
 x+=side*(phase-.5)*80+(rush?.angle?.panX||0)*674;
 const bottom=z+(close?-62:22)-kick*16;
 if(fx&&(id===8||id===18||rush?.fx.echo&&kick>.36)){
  c.save();
  for(let i=2;i>0;i--){
   c.globalAlpha=(.26+.14*kick)/i;
   actor(c,r,pose,x+side*i*(59+81*kick),bottom+7*i,z,chill);
  }
  c.restore();
 }
 actor(c,r,pose,x,bottom,z,chill);
 if(id===10||id===20)return px(960-side*426,377,834,569);
 if(id===23)return px(504,397,793,573,true);
 return px(960-side*481,471,826,id===8||id===18?600:734,e.pale);
}

import {slipstream,lens63} from './v63_stride.mjs';
import {setTiming,overscan} from './v62_motion.mjs';
import { createWitness, witnessAt, witnessCuts } from './v55_subjective.mjs';
import { createWitness as createCombatWitness } from './v56_subjective.mjs';
import { createWitness as createDetailWitness } from './v57_subjective.mjs';
import { createWitness as createCollapseWitness } from './v58_subjective.mjs';
import { createWitness as createVoidWitness } from './v59_subjective.mjs';
import { createWitness as createFlowWitness } from './v60_subjective.mjs';
import {discharge60} from './v60_ink.mjs';
import {gate,signal,loss} from './v62_signal.mjs';
import {thermalAt} from './v61_score.mjs';
import {createCorona} from './v61_corona.mjs';
import {iris61} from './v61_iris.mjs';
import {discharge59} from './v59_ink.mjs';
export async function createV49(renderer,camera,prepare,v55=false,v56=false,v57=false,v58=false,v59=false,v60=false,v61=false,v62=false){
 const witness=v60?await createFlowWitness(renderer,v61,v62):v59?await createVoidWitness(renderer):v58?await createCollapseWitness(renderer):v57?await createDetailWitness(renderer):v56?await createCombatWitness(renderer):v55?await createWitness(renderer):null;
 const suns=new WeakMap();
 const print=createPrinter(renderer,v61),world=await createWorld(v62),fracture=createBreakaway();
 const bleachedRooms=new Set(['rebuild-15','rebuild-16','rebuild-19','rebuild-23']);
 const inkEnabled=new URLSearchParams(location.search).get('ink')!=='0';
 // The stage alone: no performer, no type. The picture and the micro inserts share it.
 function stage3d(c,e,music,w,h,data,ink){
  camera.up.set(0,1,0);camera.zoom=1;camera.aspect=w/h;
  camera.near=.12;camera.far=260;camera.fov=45;camera.updateProjectionMatrix();
  const scene=e.outside?world(camera,e,ink):roomScene(camera,prepare,e,music);
  if(data.v63)lens63(camera,e.stride63);
  if(v61 && scene.userData.star){
   let sun=suns.get(scene);
   if(!sun){sun=createCorona(scene);suns.set(scene,sun)}
   const white=e.outside && [22,23,24,34].includes(e.stage.segment);
   sun(camera,ink||white?null:scene.userData.star,scene.userData.blackStar?.radius,e.t,e.thermal);
  }
  fracture(scene,camera,e,glitchToggle.enabled);
  updateSwallows(scene,camera,e.t,music);
  const pass=ink?(data.v60?discharge60(scene,camera,e,ink):data.v59?discharge59(scene,camera,e,ink):data.v54?discharge54(scene,camera,e,ink):activateInkGeometry(scene,camera,e,ink)):null;
  try{c.drawImage(print(scene,camera,w,h,e,data,pass),0,0,1920,1080)}
  finally{pass?.finish()}
  if(data.v63)slipstream(c,e.stride63,e.stage.segment,ink?.tone==='paper'||e.pale);
 }
 // V47's micro inserts ask resources.frontSpace for a city backdrop. In V49 that
 // slot holds the whole film, so hand it the bare stage of the frame being drawn.
 let current=null;
 const backdrop=(c,_room,_time,_shot,_music,_scene,ink)=>{
  if(!current)return false;
  const {e,music,w,h,data}=current;
  if(ink&&data.v53)stage3d(c,e,music,c.canvas.width,c.canvas.height,data,ink);
  else stage3d(c,e,music,w,h,data);
  return true;
 };
 backdrop.depthInk=true;
 const insertResources=new WeakMap();
 const withBackdrop=r=>{
  let proxy=insertResources.get(r);
  if(!proxy){proxy=new Proxy(r,{get:(o,k)=>k==='frontSpace'?backdrop:o[k]});insertResources.set(r,proxy)}
  return proxy;
 };
 // V47's lyric layer keeps 47 lines behind the performer. The reading layer must
 // not inherit the alpha or transform of the call site, so reset before drawing.
 function front45(c,t,r,data,w,h){
  const cam=r.finaleReadingAt?.(t)?null:cameraAt(data,t,true);
  c.save();c.setTransform(w/1920,0,0,h/1080,0,0);
  if(cam?.enabled){const x=1920*cam.anchorX,y=1080*cam.anchorY;
   c.translate(x+cam.panX,y+cam.panY);c.rotate(cam.roll);c.scale(cam.zoom,cam.zoom);c.translate(-x,-y);
  }
  r.jizuraDraw?.(c,t,data,'front');c.restore();
 }
 function lyricBack(c,t,r,data,w,h,inkTone){
  if(!r.jizuraDraw)return;
  c.save();
  c.setTransform(1,0,0,1,0,0);c.scale(w/1920,h/1080);
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  r.jizuraDraw(c,t,data,'back',null,inkTone);
  c.restore();
 }
 return function compose(c,t,r,data,w,h,shot,music){
  const e=editorial(t,data,shot,music),id=e.stage.segment;
  const pov=witness&&data.v55?witnessAt(t):null;
  e.v62=v62;
  if(v62)setTiming(e,pov,data,witnessCuts);
  if(v61){
   e.thermal=thermalAt(t,data.rhythm61,glitchToggle.enabled);
   if(pov)pov.thermal=e.thermal;
   r.iris61=iris61(t,e.thermal);
   if(v62)r.light62={...e.thermal,t};
   window.V61_THERMAL=e.thermal;
  }
  if(pov){
   c.save();c.setTransform(w/1920,0,0,h/1080,0,0);
   try{
    if(data.v58){
     // Re-use the authored V44/V47 beat camera and its actual glitch/sketch/rush scheduling.
     // Apply it only to the scene, never to the readable Japanese/Chinese layer.
     const cam=cameraAt(data,t,false),rush=e.rush,high=pov.hit>=-.06&&pov.hit<1.88;
     c.save();
     if(v62&&cam?.enabled)overscan(c,cam);
     else if(cam?.enabled){
      const roll=cam.roll*.65,zoom=1+Math.max(.027,(cam.zoom-1)*.65),mx=Math.max(0,960*(zoom-1)-540*Math.abs(roll)-2),my=Math.max(0,540*(zoom-1)-960*Math.abs(roll)-2);
      c.translate(960+Math.max(-mx,Math.min(mx,cam.panX*.60)),540+Math.max(-my,Math.min(my,cam.panY*.60)));c.rotate(roll);c.scale(zoom,zoom);c.translate(-960,-540);
     }
     witness(c,pov,r,w,h);
     if(data.v63)slipstream(c,e.stride63,pov.i+21,[2,5,7].includes(pov.i));
     c.restore();
     c.setTransform(w/1920,0,0,h/1080,0,0);
     const cue=sceneAt(t,data),visual=finaleVisual(data,t,shot),paperLook=[2,5,7].includes(pov.i),rushPaper=isRushPaper(data,t);
     e.resources=r;e.line=data.lyrics.lines[e.n-1];
     let g=gate(glitchAt(data,t),e);
     if(g){
      // During the black-star release keep architecture and its light readable; original tears/chroma survive.
      g={...g,pixelate:high?0:g.pixelate,split:g.split*(high?.43:.72),outline:g.outline*.58,echo:g.echo*(high?.35:.58),
       blocks:high?Math.min(2,g.blocks):g.blocks,tear:high?Math.min(2,g.tear):g.tear,mosh:high?Math.min(2,g.mosh):g.mosh,
       rollBand:g.rollBand*(high?.23:.76),fragments:(g.fragments??0)*(high?.25:.70),shutter:(g.shutter??0)*(high?.35:.72),
       zoomEcho:(g.zoomEcho??0)*(high?.36:.72),mono:g.mono*(high?.40:.82),noise:g.noise*(high?.70:1)};
      r.glitch=g;applyGlitch(c,t,data,r,w,h);
     }
     if(glitchToggle.enabled){
      const pulse=r.beatGlitch?glitchPulseAt(data,t,visual??cue.id):null,beat=pulse&&v24GlitchAt(data,t,pulse);
      if(beat&&!paperLook&&!high)r.beatGlitch(c,t,r,w,h,beat);
      if(!paperLook)r.firstImpact?.(c,t,r,data,w,h);
      c.setTransform(w/1920,0,0,h/1080,0,0);
      if(rush){
       if(rush.sketchOverlay)applySketchOverlay(c,r,w,h,rush.sketchOverlay.tone,high?rush.sketchOverlay.strength*.34:rush.sketchOverlay.strength*.62);
       else if(rush.sketch&&rush.age<.055&&!high)applySketchOverlay(c,r,w,h,paperLook?'silver':'crimson',.48);
       if(t>=188.98||rush.hyper)drawV44Rush(c,t,data,w,h,r,{panels:false});
       else if(!rush.sketch&&!rushPaper)drawV47BeatAccent(c,t,rush,w,h,{paper:paperLook,bleached:paperLook,hot:pov.i===9});
      }
      // Legacy fault/outflow textures use the same editorial beat, but do not overwrite lyrics.
      if(!paperLook&&!high&&rush){fault(c,r,e);outflow(c,e);}
     }
     c.setTransform(w/1920,0,0,h/1080,0,0);
    }else witness(c,pov,r,w,h);
    if(v62)signal(c,r,e,[2,5,7].includes(pov.i));
    lyricBack(c,t,r,data,w,h,null);
    if(data.v63)front45(c,t,r,data,w,h);else r.jizuraDraw?.(c,t,data,'front');
    drawV47EditorialFrame(c,t,data,r,w,h,{
     paper:[2,5,7].includes(pov.i),hot:pov.i===9,
     letterbox:false,sceneLabel:e.stage.title||null,
    });
   }finally{c.restore();}
   if(e.n)r.jizuraSubtitle?.(c,t,data,w,h,null);
   return;
  }
  if(data.v50)e.drive=v62?drive62:drive;
  const cast=data.v51?castAt(shot,e.rush):null;
  if(cast){
   e.iris=e.iris&&cast.eye;
   e.fracture=cast.fracture;
  }
  const candidate=data.v50?panelAt(e):null;
  const band=cast&&candidate&&!panelStyles.has(candidate.frame)?null:candidate;
  e.resources=r;e.line=data.lyrics.lines[e.n-1];
  current={e,music,w,h,data};
  // V47 cut rhythm: the BPM rush cuts and their micro inserts drive the picture.
  const rush=e.rush;
  const allowInk=data.v53&&inkEnabled&&glitchToggle.enabled;
  const montage=data.v54&&allowInk?montage54(data,shot,t):null;
  const city54=montage?.style.endsWith('-city')?montage:null;
  const actor54=montage&&!city54?montage:null;
  const showMicro=rush?.insert&&(data.v54?!montage:(!cast||cast.micro));
  const rushPaper=(!cast||!rush?.insert||showMicro)&&isRushPaper(data,t);
  const cue=sceneAt(t,data),visual=finaleVisual(data,t,shot);
  const bleached=bleachedRooms.has(e.stage.room),hot=[3,4,5,6,8,9].includes(cue.id)&&!bleached;
  const close=cast?e.iris||showMicro||cast.portrait&&shot.mode==='hand'&&(!v62||offering(t)):shot.mode==='eye'||shot.mode==='hand';
  const cityInk=!data.v54&&allowInk&&!close&&!cast.portrait&&!cast.fracture&&!band?inkCue53(t):null;
  e.redInk53=(city54??cityInk)?.style==='red-city';
  const actorInk=data.v54?actor54:allowInk&&!showMicro&&!band?actorCue53(t,shot.id):null;
  const stageInkTone=city54||cityInk?.mix>.70?(city54??cityInk).style==='paper-city'?'paper':'red':null;
  const actorInkTone=actorInk?.style.endsWith('-ink')||data.v54&&showMicro&&rush.insert.endsWith('-ink')?'paper':actorInk?'red':null;
  const inkTone=stageInkTone??actorInkTone;
  const legacyAccent=!(cityInk||city54||actorInk);
  const climax54=data.v54&&glitchToggle.enabled&&rush&&t>=11339/60;
  // V47 draws the back plane once per frame, behind the performer. The eye insert
  // gets it after V49's own close-up tint so the line stays readable.
  let backDrawn=false;
  const paintBack=ctx=>{if(backDrawn||band)return;backDrawn=true;lyricBack(ctx,t,r,data,w,h,inkTone)};
  c.save();c.setTransform(w/1920,0,0,h/1080,0,0);
  let safe;
  if(showMicro&&drawV44MicroInsert(c,t,withBackdrop(r),data,e.stage,shot,music,rush)){paintBack(c);safe=null}
  else if(city54){
   drawFinaleMontage(c,t,withBackdrop(r),e.stage,shot,music,city54.style,city54.entry,true,false,true,true);
   paintBack(c);
  }
  else if(cityInk){
   if(cityInk.mix<.999)stage3d(c,e,music,w,h,data);
   c.save();c.globalAlpha=cityInk.mix;
   drawFinaleMontage(c,t,withBackdrop(r),e.stage,{...shot,end:(cityInk.start+cityInk.length)/60},
    music,cityInk.style,cityInk.start/60,true,false,true);
   c.restore();paintBack(c);
  }
  else if(actorInk?.style==='hand-ink'){
   drawV44MicroInsert(c,t,withBackdrop(r),data,e.stage,shot,music,
    {insert:'hand-ink',age:actorInk.age,seed:actorInk.start});
   paintBack(c);
  }
  else if(actorInk&&drawFinaleMontage(c,t,withBackdrop(r),e.stage,shot,music,
   actorInk.style,actorInk.entry??actorInk.start/60)){paintBack(c)}
  else if(data.v50&&id===32&&e.iris&&t>=230.96){
   stage3d(c,e,music,w,h,data);shutter(c,r,e);paintBack(c);
  }
  else if(e.iris){safe=eye(c,r,e);paintBack(c)}
  else{
   stage3d(c,e,music,w,h,data);paintBack(c);
   if(!cast||cast.portrait||id===28||cast.fracture)safe=performer(c,r,e,data);
   else if(e.n===98||e.n===99)safe=px(960,784,1420,256);
  }
  paper(c,r,t);
  if(id===1||id===34)masthead(c,t,id===34);
  // V47 崩坏后期：鼓点切镜已经提供大冲击，镜头内只打碎纹理和形状。
  let glitch=gate(glitchAt(data,t),e);
  if(glitch&&shot.rhythm?.beatLocked&&(cue.id===8||cue.id===9||visual!==null)){
   glitch={...glitch,pixelate:0,split:glitch.split*.32,outline:glitch.outline*.45,echo:glitch.echo*.52};
  }
  r.glitch=glitch;
  if(legacyAccent&&!close&&!rushPaper&&t<DIVE_START){
   const pulse=r.beatGlitch&&glitchToggle.enabled?glitchPulseAt(data,t,visual??cue.id):null;
   const beatGlitch=pulse&&v24GlitchAt(data,t,pulse);
   applyGlitch(c,t,data,r,w,h);
   if(beatGlitch)r.beatGlitch(c,t,r,w,h,beatGlitch);
   c.setTransform(w/1920,0,0,h/1080,0,0);
  }
  if(legacyAccent&&!close&&!rushPaper){
   r.firstImpact?.(c,t,r,data,w,h);
   c.setTransform(w/1920,0,0,h/1080,0,0);
  }
  // V47 节拍瞬态特效层
  if(climax54&&!city54){
   const sketch=legacyAccent&&!showMicro&&rush.sketch;
   if(sketch)applySketchFrame(c,r,w,h,sketch,rush.age,rush.level);
   finishApocalypse(c,t,data,r,w,h,{paper:rushPaper||inkTone==='paper',sketch:Boolean(sketch),charInk:rush.charStyle==='ink'});
   if(legacyAccent&&!sketch&&!rushPaper&&rush.sketchOverlay){
    applySketchOverlay(c,r,w,h,rush.sketchOverlay.tone,rush.sketchOverlay.strength);
   }
   if(legacyAccent)drawV44Rush(c,t,data,w,h,r,{panels:false});
  }else if(rush&&legacyAccent)drawV47BeatAccent(c,t,rush,w,h,{paper:rushPaper,bleached,hot});
  if(data.v50){
   if(legacyAccent&&!climax54){fault(c,r,e);outflow(c,e)}
   if(band){
    if(cast)drawPanel51(c,r,e,band);
    else cutIn(c,r,e,band);
    lyricBack(c,t,r,data,w,h,inkTone);
   }
  }
  if(v62)signal(c,r,e,inkTone==='paper'||rushPaper||bleached);
  if(data.v63){loss(c,r,t);front45(c,t,r,data,w,h)}
  else if(data.v54&&r.jizuraDraw){
   const reading=r.finaleReadingAt?.(t)?null:cameraAt(data,t,true);
   c.save();
   if(reading?.enabled){
    const ax=1920*reading.anchorX,ay=1080*reading.anchorY;
    c.translate(ax+reading.panX,ay+reading.panY);
    c.rotate(reading.roll);c.scale(reading.zoom,reading.zoom);c.translate(-ax,-ay);
   }
   r.jizuraDraw(c,t,data,'front',null,v62?inkTone:null);
   c.restore();
  }else if(data.v50&&e.n===126&&r.jizuraDraw){
   const sheet=r.lastLine50??=r.makeCanvas(1920,1080);
   const type=sheet.getContext('2d');
   type.clearRect(0,0,1920,1080);
   r.jizuraDraw(type,t,data,'front');
   c.save();c.shadowColor='#070513';c.shadowBlur=10*w/1920;
   c.drawImage(sheet,0,0);c.drawImage(sheet,0,0);c.restore();
  }else if(e.n)r.jizuraDraw?.(c,t,data,'front',safe||px(960,483,1130,730),inkTone);
  // V47 编辑框
  drawV47EditorialFrame(c,t,data,r,w,h,{
   paper:inkTone?inkTone==='paper':rushPaper,bleached:inkTone==='red'?false:bleached,hot,flash:false,
   letterbox:close||[7,10,11].includes(cue.id),
   sceneLabel:e.stage.title||null,
  });
  if(v62&&!data.v63)loss(c,r,t);
  if(t>241.12){
   c.globalAlpha=smooth((t-241.12)/1.25);c.fillStyle='#0b0e1c';c.fillRect(0,0,1920,1080);
  }
  c.restore();
  if(e.n)r.jizuraSubtitle?.(c,t,data,w,h,inkTone);
 };
}

