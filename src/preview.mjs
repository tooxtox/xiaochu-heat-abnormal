import {renderFrame,sceneAt,shotAt,clamp} from './film.mjs';
import {lyricData45} from './v63_stride.mjs';
import {currentEdition} from './edition.mjs';
import {glitchToggle} from './glitch.mjs';
const $=id=>document.getElementById(id), film=$('film'),ctx=film.getContext('2d'),audio=$('audio');
window.addEventListener('error',e=>{if($('status'))$('status').textContent=`预览脚本错误：${e.message||e}`;});
window.addEventListener('unhandledrejection',e=>{if($('status'))$('status').textContent=`预览加载失败：${e.reason?.message||e.reason}`;});
const read=path=>fetch(path).then(r=>{if(!r.ok)throw Error(`加载失败 ${path}`);return r.json()});
const query=new URLSearchParams(location.search),requestedVersion=query.get('v')||(query.has('jizura')?'14':String(currentEdition));
const version=requestedVersion==='21'?'20':requestedVersion==='39'?String(currentEdition):requestedVersion;
const v63=version==='63',v62=v63||version==='62',v61=v62||version==='61',v60=v61||version==='60',v59=v60||version==='59',v58=v59||version==='58',v57=v58||version==='57',v56=v57||version==='56',v55=v56||version==='55',v54=v55||version==='54',v53=v54||version==='53',v51=v53||version==='51',v50=v51||version==='50',v49=v50||version==='49',v48=version==='48',v47=v49||v48||version==='47',v46=version==='46',v45=v47||v46||version==='45',v44=v45||version==='44';
const v43=v44||version==='43',v42=v43||version==='42',v41=v42||version==='41',v40=v41||version==='40',v38=v40||version==='38',v37=v38||version==='37',v36=v37||version==='36',v35=v36||version==='35',v34=v35||version==='34',v33=v34||version==='33',v32=v33||version==='32',v31=v32||version==='31',v30=v31||version==='30',v29=v30||version==='29',v28=v29||version==='28',v27=v28||version==='27',v26=v27||version==='26',v25=v26||version==='25',v24=v25||version==='24',v23=v24||version==='23',v22=v23||version==='22',v20=v22||version==='20',v19=v20||version==='19',v18=v19||version==='18',v17=v18||version==='17',v16=v17||version==='16',exporting=query.get('export')==='1';
const AUDIO_HINT='未找到音源：请把音频放到 assets/audio/song.m4a，或用「替换本地音源」载入。';
let audioMissing=false;
audio.addEventListener('error',()=>{audioMissing=true;$('status').textContent=AUDIO_HINT});
const [config,features,cues,lyrics,baseShots,lyricDirection,sceneLayers,jizuraDirection,v38Grade]=await Promise.all([
 read('./config.json'),read('./data/audio_features.json'),read('./data/cues.json'),
 read('./data/lyrics.json').catch(()=>({lines:[]})),read('./data/shots.json'),
 read('./data/lyric_direction.json').catch(()=>({cues:[]})),read('./data/scene_layers.json'),
 read('./data/jizura_direction.json').catch(()=>({lines:[]})).then(d=>d.lines&&d.lines.length?d:{lines:[],plans:{},interludes:[]}),
 read('./data/v38_grade.json').catch(()=>null),
]);
const data={config,features,cues,lyrics,shots:baseShots,lyricDirection,sceneLayers,jizuraDirection,v38Grade:v40?null:v38Grade};
// V38：成片收尾层（影调表 + 柔光 + 暗角 + 颗粒）。?grade=0 可关掉收尾层做对照与实测。
data.v63=v63;data.v62=v62;data.v61=v61;
if(v61)data.rhythm61=await read('./data/rhythm_features.json');
data.v60=v60;data.v59=v59;data.v58=v58;data.v57=v57;data.v56=v56;data.v55=v55;data.v54=v54;data.v53=v53;data.v51=v51;data.v50=v50;data.v49=v49;data.v48=v48;data.v47=v47;data.v46=v46;data.v45=v45;data.v44=v44;data.v38=v38;data.v38GradeOff=query.get('grade')==='0';
if(v16){
 const [{applyV16Edit},cold,climax]=await Promise.all([
  import('./v16_edit.mjs'),read('./data/v16_cold_shots.json'),read('./data/v16_climax_shots.json'),
 ]);
 applyV16Edit(data,cold,climax);
 $('edition').textContent=`XIAOCHU — LAST OBSERVATORY / V${version}`;
}
if(v17){
 const [{applyV17Edit},front]=await Promise.all([import('./v17_edit.mjs'),read('./data/v17_front_shots.json')]);
 applyV17Edit(data,front);
}
if(v18){
 const [{applyV18Edit},edit]=await Promise.all([import('./v18_edit.mjs'),read('./data/v18_shots.json')]);
 applyV18Edit(data,edit);
}
if(v19)data.v19=true;
if(v20){
 const [{applyV20Edit},edit]=await Promise.all([import('./v20_edit.mjs'),read('./data/v20_finale_shots.json')]);
 applyV20Edit(data,edit);
}
if(v47){
 const {applyV47Assets}=await import('./v47_planar.mjs');
 const originalEyes=config.images.eyes;
 applyV47Assets(data);
 if(v49){
  config.images.eyes=originalEyes;
  // V47 的快切微插入需要手部墨线/单色差分（fx_*_hand），眼部差分已由 _eyes 保留。
  config.images=Object.fromEntries(Object.entries(config.images).filter(([k,p])=>p.startsWith('assets/v46/character/')||k==='eyes'||k.endsWith('_eyes')||k.endsWith('_hand')));
 }
 if(v48){
  // The current drawings are complete poses. Avoid decoding the unused V1 rig per worker.
  config.images=Object.fromEntries(Object.entries(config.images).filter(([k])=>!k.includes('rig_')));
 }
}else if(v46){
 const {applyV46Assets}=await import('./v46_pop_overlay.mjs');
 applyV46Assets(data);
}
const shots=data.shots,resources={rigData:(v47||v46)?null:config.rigs,gradeMap:config.fxAssets};
if(v22){
 const [rhythm,{drawV22Glitch}]=await Promise.all([read('./data/v22_rhythm.json'),import('./v22_glitch.mjs')]);
 data.v22=true;
 data.v22Rhythm=rhythm;
 resources.beatGlitch=drawV22Glitch;
}
if(v23){
 const {drawV23FirstImpact}=await import('./v23_first_impact.mjs');
 data.v23=true;
 resources.firstImpact=drawV23FirstImpact;
}
if(v24){
 const {applyV24Finale}=await import('./v24_finale.mjs');
 applyV24Finale(data);
}
if(v25)data.v25=true;
if(v29)data.v29=true;
if(v30)data.v30=true;
if(v31)data.v31=true;
if(v32)data.v32=true;
if(v33)data.v33=true;
if(v34)data.v34=true;
if(v35)data.v35=true;
if(v36)data.v36=true;
if(v37)data.v37=true;
if(v38)data.v38=true;
let stageAt;
if(v17){
 const [effects,space,reactor,archive,city,server,impact]=await Promise.all([
  import('./v17_front_fx.mjs'),import('./v17_space.mjs'),import('./v17_reactor_3d.mjs'),
  import('./v17_archive_3d.mjs'),v19?import('./v19_city_3d.mjs'):v18?import('./v18_city_3d.mjs'):null,
  v19?import('./v19_server_3d.mjs'):null,
  v25?import('./v25_impact_3d.mjs'):null,
 ]);
 resources.frontEffects=effects.drawFrontEffects;
 const roomFactories={
  reactor:()=>reactor.createReactorRoom({detail:v18}),
  archive:()=>archive.createArchiveRoom({detail:v18}),
  city:v19?()=>city.createV19CityRoom({detail:v20,finishedWindows:v25,damageGrades:v26,structuralDamage:v27,smoke:v28,directed:v37}):city?.createCityRoom,
  server:v19?()=>server.createServerRoom({detail:v20,continuousPacket:v29,portalSignal:v37}):undefined,
  impact:v25?()=>impact.createV25ImpactRoom({damage:v26?2:0,structuralDamage:v27,smoke:v28}):undefined,
 };
 const options={detail:v18,preferHighPerformance:v36};
 if(v40){
  const [rebuilt,{frontRooms},{middleRooms},{finalRooms}]=await Promise.all([
   import('./v40_stages.mjs'),import('./v40_front_3d.mjs'),import('./v40_middle_3d.mjs'),import('./v40_final_3d.mjs'),
  ]);
  const {stages,factories}=rebuilt.prepareV40Stages(data,frontRooms,middleRooms,finalRooms);
  if(v49){
   const labels={1:'燕与晨星',8:'高架天线 · 低空穿行',10:'黑星 · 塔屋',18:'逆风电线',19:'白浪',20:'黑星 · 潮汐',23:'海平线',24:'燕子归海',28:'热异常 · 核心',29:'现实裂解',34:'最后的信号'};
   for(const stage of stages)stage.title=labels[stage.segment]||stage.title;
  }
  if(!v45&&v42)options.dressScene=(await import('./v42_sets_3d.mjs')).dressV42Scene;
  else if(!v45&&v41)options.dressScene=(await import('./v41_dressing_3d.mjs')).dressV41Scene;
  let v43Dress=null;
  if(!v45&&v43){
   v43Dress=(await import('./v43_dress.mjs')).dressV43Scene;
   const base=options.dressScene;
   options.dressScene=(scene,context)=>{base?.(scene,context);v43Dress(scene,context);};
  }
  const spaceDraw=v47
   ?await (await import('./v47_space.mjs')).drawV47SpaceFactory({...roomFactories,...factories},v49,v55,v56,v57,v58,v59,v60,v61,v62)
   :v46
   ?await (await import('./v46_space.mjs')).drawV46SpaceFactory({...roomFactories,...factories})
   :v45
   ?await (await import('./v45_space.mjs')).drawV45SpaceFactory({...roomFactories,...factories})
   :v43
   ?(await import('./v43_space.mjs')).drawV43SpaceFactory({...roomFactories,...factories},{dressScene:options.dressScene,shots:data.shots.shots,dof:v44})
   :space.drawV17SpaceFactory({...roomFactories,...factories},options);
  if(v49)resources.drawV49=spaceDraw;
  window.__space=spaceDraw;
  if(!spaceDraw)$('status').textContent='V40 需要启用 WebGL 2，请使用支持硬件加速的浏览器。';
  resources.frontSpace=rebuilt.routeV40Space(spaceDraw,stages);
  if(v45){
   resources.frontSpace.depthInk=true;
   stages.find(cue=>cue.room==='impact').title='黑星吞没广场';
  }
  stageAt=time=>rebuilt.v40StageAt(stages,time);
  data.v40=true;
  data.v40Stages=stages;
  $('edition').textContent=v47?'XIAOCHU — 熱異常 / V47 25時夜色 × 公式曲絵 REDESIGN':v46?'XIAOCHU — LAST OBSERVATORY / V46 VOCALOID POP-ANIME PV':`XIAOCHU — LAST OBSERVATORY / V${version} 3D`;
  $('previewFooter').textContent=v47?'V47 热异常公式曲绘 × 25時 MV 重构版：漂白纸灰/夜色炭青/焦灼朱红三维影调 + 明朝体极简平面排版 + 热浪空气畸变 + 无霓虹波普残留（可点击上方按钮对照 V46）。':v46?'V46 前卫术力口手绘波普 PV 版：高清赛璐璐小初全套 PNG + 漫画网点差分 + 关键帧 CG + 三维平面波普 NPR 着色（可点击上方按钮同帧对照 V45）。':v44?'按 181.8 BPM 鼓点切镜、叠加白描/差分/特效，远景场景启用三维景深与分场景电影调色（?dof=0 / ?grade=0 对照）。':'沿用 V38 的剪辑、日中歌词与角色素材。每个 3D 场景只占连续的一段，可在时间轴下方逐场定位。';
 }
 else resources.frontSpace=space.drawV17SpaceFactory(roomFactories,options);
}
const wantsJizura=!v48&&(v16||query.get('jizura')==='1');
if(v49){
 await Promise.all([400,600,800].map(w=>document.fonts.load(w+' 64px Mincho48')));
 $('edition').textContent='小初　／　熱異常　　V49　疾走';
 $('previewFooter').textContent='V49　疾走　·　塔屋、电线、群燕与浪涌　／　JIZURA 动态歌排。对照 V50 可查看相同时间的画面。';
 if(v50){
  $('edition').textContent='小初　／　熱異常　　'+(v51?'V51　断層':'V50　断層');
  $('previewFooter').textContent=v51?'V51　断层　·　城市和燕群接过叙事，人物只在关键镜头出现。':'V50　断层　·　条状特写从单幅推进到双向对切，最后沿裂缝解体。';
 }
 if(v63){
  $('edition').textContent='小初　／　熱異常　　V63　踏频';
  $('previewFooter').textContent='V62 修订 · V45 原版歌排与译文；按原声拍点刻写的镜头加速与透视流线。可同刻对照 V62 和 V45。';
 }else if(v62){
  $('edition').textContent='小初　／　熱異常　　V62　热失控';
  $('previewFooter').textContent='V62 · 高架、码头与机房疾走，黑星过热，信号熔断。可同刻对照 V61。';
 }else if(v61){
  $('edition').textContent='小初　／　熱異常　　V61　熔断';
  $('previewFooter').textContent='V61 · 黑星日珥、街道熔裂与信号中断。可同刻对照 V60。';
 }else if(v60){
  $('edition').textContent='小初　／　熱異常　　V60　流界';
  $('previewFooter').textContent='V60 · 沿深度连续传播的独立线束，真实移动头尾、不同速度和聚拢/释放。可同刻对照 V59。';
 }else if(v59){
  $('edition').textContent='小初　／　熱異常　　V59　无界线场';
  $('previewFooter').textContent='V59 · 黑星放射以空间纵深线、长短细丝、撕裂切面与多层真实透视重构。可同刻对照 V58。';
 }else if(v58){
  $('edition').textContent='小初　／　熱異常　　V58　崩界';
  $('previewFooter').textContent='V58 · 主观镜头接回节拍崩坏，黑色城区建筑解体，放射延时。可同刻对照 V57。';
 }else if(v57){
  $('edition').textContent='小初　／　熱異常　　V57　光脉构筑';
  $('previewFooter').textContent='V57 · 细化建筑、港口与中继机房建模，沿放射路径真实照亮场景。可同刻对照 V56。';
 }else if(v56){
  $('edition').textContent='小初　／　熱異常　　V56　极光断层';
  $('previewFooter').textContent='V56 · 紫青黑星、手绘式冲击帧与真实场景破坏。可同刻对照 V55。';
 }else if(v55){
  $('edition').textContent='小初　／　熱異常　　V55　临界视点';
  $('previewFooter').textContent='V55 · 从小初身边看黑星。使用同刻对照可返回 V54。';
 }else if(v54){
  $('edition').textContent='小初　／　熱異常　　V54　断层';
  $('previewFooter').textContent='V45 切镜时序、黑星放射与高潮特效。可同刻对照 V45。';
 }else if(v53){
  $('edition').textContent='小初　／　熱異常　　V53　断層';
  $('previewFooter').textContent='V45 白描与红线稿，终章题字动态歌排。可同刻对照 V51。';
 }
}
if(v48){
 const {drawV48}=await import('./v48_film.mjs');
 resources.drawV48=drawV48;
 await Promise.all([400,600,800].map(w=>document.fonts.load(w+' 64px Mincho48')));
 $('edition').textContent='小初　／　熱異常　　V48　燕の軌跡';
 $('previewFooter').textContent='V48　燕迹　·　片头、黑星与片尾共用同一片天空。用「对照 V47」查看同一时刻的上一版。';
 if(exporting&&!lyrics.lines.length)throw Error('导出 V48 需要 data/lyrics.json。');
}
const hasJizuraInputs=lyrics.lines.length>0&&jizuraDirection.lines.length>0;
const lyricSettings = input => v63 ? lyricData45(input) : v54 ? {...input, v47:false, v48:false, v49:false, v50:false, v51:false, v53:false, v54:false, v54Palette:query.get('palette')!=='45'} : input;
if(wantsJizura&&!hasJizuraInputs&&exporting){
 throw Error('导出 JIZURA 版本需要 data/lyrics.json 和 data/jizura_direction.json。');
}
if(v45||(v44&&query.has('at')))document.documentElement.dataset.mvBundledFonts='1';
if(wantsJizura&&hasJizuraInputs){
 $('status').textContent='初始化 JIZURA 歌词层…';
 const {createJizuraLayer}=await import('./jizura_layer.mjs');
 const jizura=await createJizuraLayer(lyricSettings(data));resources.jizuraDraw=jizura.draw;resources.jizuraSubtitle=jizura.subtitle;resources.finaleReadingAt=jizura.finaleReadingAt;window.JIZURA_INFO=jizura.info;window.JIZURA_LRC=jizura.lrc;
}
const characterFxCues=cues.characterFx||[];
const reviews=[['消去循环 · 中量崩坏',9,1.2],['临近循环 · 中量崩坏',23,1.2],['低语循环 · 中量崩坏',37,1.2],['黑星循环Ⅰ · 中量崩坏',50,1.2],['背向循环 · 中量崩坏',71,1.2],['黑星循环Ⅱ · 中量崩坏',83,1.2],['终章循环 · 中量崩坏',118,1.2],['道路透视',33],['眼部竖排',65],['盐晶与泪',68],['鱼群海面',80],['燕迹与云',98],['掌心曲线',104],['热异常',107],['现实裂解 · 高潮崩坏',109]];
const sceneReviews=[['消去 · 眼部刻印',31.35],['燃旗 · 街道落点',47.8],['黑星 · 轨道字',63.1],['归海 · 城市远景',190.6],[v20?'燕迹 · 红云压城':'燕迹 · 窗边记忆',195.8],['热异常 · 核心断版',214.5]];
if(v16)sceneReviews.unshift(['冷色过渡 · 潜入档案',134.8],['冷色过渡 · 黑星与信号',148],['终章 · 对拍剪辑',199.47],['终章 · 核心熔毁',212.7]);
if(v17)sceneReviews.unshift(['前段 · 终端扫光',5.7],['前段 · 温度警报',25.65],['前段 · 删除循环',32.2],['前段 · 黑星引力',64.2],['冷色段 · 立体下潜',146.8],['高潮 · 立体反应堆',213.05]);
if(v18)sceneReviews.unshift(['V18 · 废城街道',48],['V18 · 黑星城上空',63.8],['V18 · 窗边长镜',96],['V18 · 临界城市',217.7],['V18 · 最后的城市灯光',234.1]);
if(v19)sceneReviews.unshift(['货运高架',47.9],['水淹码头',60.1],['黑星广场',63.9],['服务器大厅',135.4],['机柜俯拍',149.2],['竖井上升',162.3],['天际线尾声',234.1]);
if(v20)sceneReviews.unshift(['V20 · 黑星压城',63.9],['V20 · 机房冷通道',141.9],['V20 · 高潮入口',194.3],['V20 · 黑星回潮',206],['V20 · 城市终段',228]);
if(v22)sceneReviews.unshift(['V22 · 警报色差',24.4],['V22 · 废城信号错位',68.98],['V22 · 机房扫描故障',145.72],['V22 · 终章字形变化',203.13],['V22 · 反应堆重拍',216.88],['V22 · 黑星信号故障',227.68]);
if(v23)sceneReviews.unshift(['第一高潮 · 信号故障',68.99],['终章 · 前奏镜头',194.58],['终章 · 反应堆近景',213.43]);
if(v24)sceneReviews.unshift(['V24 · 牵手句起拍',data.finaleEdit.fastFrom],['V24 · 黑星故障峰值',229.68]);
if(v25)sceneReviews.unshift(['V25 · 城市窗户',42.65],['V25 · 黑星俯冲',229.64],['V25 · 黑星触地红光',231.28]);
if(v30)sceneReviews.unshift(['V30 · 城市线稿快切',210.32],['V30 · 眼部插镜',211.67]);
if(v37)sceneReviews.unshift(['V37 · 热异常题字',214.35],['V37 · 黑星触地',231.27],['V37 · 舱门信号',158.9]);
if(v38)sceneReviews.unshift(['V38 · 机房影调',150.2],['V38 · 记忆房影调',98.4],['V38 · 人物轮廓光',78.85],['V38 · 手部插镜打光',175.9],['V38 · 终章红城',230.6]);
if(v36)sceneReviews.unshift(['逐帧放射 · 黑星红城',195.89],['逐帧放射 · 冷色水城',127.03]);
if(v35)sceneReviews.unshift(['三维折线 · 黑星红城',196.20],['三维折线 · 冷色水城',127.46],['新增红线稿 · 黑星广场',66.76],['新增红线稿 · 终章快切',220.00]);
if(v34)sceneReviews.unshift(['冷色水城 · 白线稿',60.11],['冷色远景 · 白线稿',206.32],['终章 · 加长线稿',210.30]);
if(v33)sceneReviews.unshift(['线稿放射 · 第一高潮',76.533333],['线稿放射 · 终章快切',210.45]);
if(v32)sceneReviews.unshift(['线稿延时 · 第一高潮',76.60],['线稿延时 · 终章前段',199.90]);
if(v31)sceneReviews.unshift(['V31 · 第一高潮插镜',70.67],['V31 · 终章前段插镜',195.58]);
if(v29)sceneReviews.unshift(['V29 · 机房入场',134.68],['V29 · 竖井到返程',164.05]);
if(v28)sceneReviews.unshift(['V28 · 红城黑烟',66.2],['V28 · 橙城薄烟',36.6]);
if(v26)sceneReviews.unshift(['深色正常街区',42.65],[v27?'橙色 · 局部墙面破损':'橙色 · 局部起火',48.15],['红色 · 楼层坍塌',66.20]);
if(v40){
 sceneReviews.splice(0,sceneReviews.length,...data.v40Stages.map(stage=>[stage.title,stage.start]));
 if(v44)sceneReviews.unshift(['远景景深 · 燃旗高架',48.0],['第一高潮 · 鼓点快切',68.96],['记忆中庭 · 人物回归',96.0],['二段疾走 · 差分与白描',113.28],['分层机房 · 冷青滤镜',155.5],['终章崩坏 · BPM 紧切',207.55],['热异常核心 · 差分特写',214.0]);
 if(v49)sceneReviews.unshift(['塔屋 · 晨昏线',1.55],['消去 · 旧版眼眸',32.05],['俯冲 · 电线',54.5],['黑星 · 街垒',65.06],['黑星 · 潮汐',131.6],['机房 · 燕群',155.55],['燕子归海',195.4],['热异常',214.25],['解体',217.5],['尾声',240]);
 if(v48)sceneReviews.unshift(['片头 · 燕迹',1.6],['消去 · 瞳孔',32.6],['黑星 · 第一次',65.2],['黑星 · 海上',131.6],['机房 · 燕群',155.55],['燕子归海',195.4],['热异常',214.25],['尾声',240]);
 if(v55)sceneReviews.unshift(['低位 · 候车亭',57.7],['黑星 · 压缩释放',58.6],['疾走 · 横过街道',155.4],['终章 · 冲击波',219.1]);
 else if(v54)sceneReviews.unshift(['眼部白描',25.43],['船坞 · 黑星放射',57.84],['黑星 · 红色线稿',66.72],['肖像 · 套色重影',203.51],['熱異常 · 题字动画',213.38],['终章 · 黑星放射',217.95]);
 else if(v53)sceneReviews.unshift(['电击 · 眼部白描',24.45],['船坞 · 白色线稿',57.95],['黑星 · 红色线稿',66.9],['海面 · 白色线稿',127.25],['肖像 · 套色重影',203.51],['熱異常 · 题字动画',213.38],['崩坏 · 红色线稿',217.98]);
 else if(v51)sceneReviews.unshift(['消去 · 窄窗',29.82],['急行 · 竖格',40.37],['穿城 · 低位横切',53.16],['归海 · 倒影',195.80],['热异常 · 瞬停',214.25],['崩坏 · 斜裂',223.15],['触地前 · 俯冲',230.6]);
 else if(v50)sceneReviews.unshift(['消去 · 第一条眼部特写',29.82],['电线 · 横切',53.16],['逆风 · 双格',119.9],['归海 · 逆向掠过',195.8],['热异常 · 瞬停',214.25],['现实 · 裂片',217.27],['触地前 · 俯冲',230.6]);
 if(v62)sceneReviews.unshift(['疾走 · 引爆',26.12],['栈桥 · 破浪',57.42],['温室 · 放手',100.65],['机房 · 俯冲',149.2],['机房 · 掠过',155.92],['实验室 · 回声',179.3],['临界 · 高架',211.17],['熱異常',214.42],['终章 · 突破',219.25],['最后的信号',231.45]);
 else if(v61)sceneReviews.unshift(['熔断 · 初次放射',27.98],['黑星 · 热浪',46.16],['熔断 · 港口',58.79],['瞳孔 · 倒映',112.55],['机房 · 过载',157.02],['赤潮 · 逼近',208.14],['熱異常 · 熔断',214.33],['街道 · 冲击前沿',219.23],['街道 · 坍塌',220.92],['信号 · 余烬',234.22]);
 reviews.length=0;
}
$('fxReview').replaceChildren(new Option('跳转查看歌词与场景',''),...sceneReviews.map(([label,t])=>new Option(`${label} · ${t.toFixed(2)}s`,String(t))),...reviews.map(([label,n,offset=.25])=>new Option(`${label} · ${lyrics.lines[n-1]?.time.toFixed(2)||'0'}s`,String((lyrics.lines[n-1]?.time||0)+offset))));
resources.makeCanvas=(width,height)=>{const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;return canvas};
window.MVResources=resources;
await Promise.all(Object.entries(config.images).map(async([key,path])=>{const im=new Image();im.src=path;await im.decode();resources[key]=im}));
await Promise.all(['Noto Serif JP','Noto Sans JP','Noto Sans SC'].map(name=>document.fonts.load(`32px "${name}"`)));await document.fonts.ready;window.MV={duration:config.duration,fps:config.fps};window.MVData=data;
let time=0,playing=false,clockOrigin=0;
const format=t=>`${Math.floor(t/60).toString().padStart(2,'0')}:${(t%60).toFixed(3).padStart(6,'0')}`;
window.renderAt=async(t,size={})=>{if(size.width&&film.width!==size.width){film.width=size.width;film.height=size.height||size.width*9/16}time=clamp(t,0,config.duration);renderFrame(ctx,time,resources,data,film.width,film.height);if(!exporting){$('seek').value=time;$('clock').value=format(time);const sh=shotAt(time,data);$('scene').textContent=`${v40?stageAt(time).title:sceneAt(time,data).label} / SHOT ${String(sh.id).padStart(3,'0')} / ${sh.mode}`;drawWave()}return true};
function drawWave(){
 const canvas=$('wave'),c=canvas.getContext('2d'),width=canvas.width;
 c.fillStyle='#0C171C';
 c.fillRect(0,0,width,88);
 const envelope=features.envelope;
 c.fillStyle='#294f4c';
 for(let i=0;i<width;i++){
  const amplitude=envelope[Math.floor(i/width*envelope.length)]||0;
  c.fillRect(i,44-amplitude*34,1,Math.max(1,amplitude*68));
 }
 c.fillStyle='#ED8B5040';
 for(const shot of (v40?data.shots:shots).shots){
  c.fillRect(shot.start/config.duration*width,24,1,64);
 }
 for(const [i,scene] of (v40?data.v40Stages:cues.scenes).entries()){
  const x=scene.start/config.duration*width;
  c.fillStyle=scene.color;
  c.fillRect(x,0,1,88);
  c.font='10px Consolas';
  c.fillText(String(v40?i+1:scene.id).padStart(2,'0'),x+4,14);
 }
 c.fillStyle='#e9acc8';
 c.fillRect(time/config.duration*width-1,0,2,88);
}
function pause(){audio.pause();playing=false;$('play').textContent='播放'}
async function play(){if(playing){pause();return}if(audioMissing){clockOrigin=performance.now()-time*1000;playing=true;$('play').textContent='暂停';requestAnimationFrame(tick);return}audio.currentTime=time;try{await audio.play();playing=true;$('play').textContent='暂停';requestAnimationFrame(tick)}catch(e){$('status').textContent=e.message}}
function tick(){if(!playing)return;const t=audioMissing?Math.max(0,(performance.now()-clockOrigin)/1000):audio.currentTime;if(t>=config.duration){pause();window.renderAt(config.duration);return}window.renderAt(t);requestAnimationFrame(tick)}
function seek(t){pause();const v=clamp(t,0,config.duration);audio.currentTime=v;window.renderAt(v)}
$('fxEnabled').onchange=e=>{cues.characterFx=e.target.checked?characterFxCues:[];window.renderAt(time)};
$('glitchEnabled').onchange=e=>{glitchToggle.enabled=e.target.checked;window.renderAt(time)};
$('fxReview').onchange=e=>{if(!e.target.value)return;$('fxEnabled').checked=true;cues.characterFx=characterFxCues;seek(+e.target.value)};
$('play').onclick=play;$('prev').onclick=()=>seek(time-1/60);$('next').onclick=()=>seek(time+1/60);$('seek').oninput=e=>seek(+e.target.value);
$('wave').onclick=e=>seek((e.offsetX/($('wave').clientWidth))*config.duration);
audio.onended=()=>{pause();window.renderAt(config.duration)};
for(const [index,s] of (v40?data.v40Stages:cues.scenes).entries()){
 const b=document.createElement('button');
 b.textContent=`${String(v40?index+1:s.segment||s.id).padStart(2,'0')} ${v40?s.title:s.label}`;
 b.onclick=()=>seek(s.start+.1);
 $('chapters').append(b);
}
$('quality').onchange=e=>{film.width=+e.target.value;film.height=film.width*9/16;window.renderAt(time)};
$('still').onclick=()=>{const a=document.createElement('a');a.href=film.toDataURL('image/png');a.download=`LAST-SIGNAL-${time.toFixed(3)}.png`;a.click()};
document.onkeydown=e=>{if(/INPUT|SELECT|BUTTON/.test(e.target.tagName))return;if(e.code==='Space'){e.preventDefault();play()}if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(time+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?1:1/60))}};
$('audioFile').onchange=e=>{const file=e.target.files[0];if(!file)return;pause();audio.addEventListener('canplay',()=>{pause();audioMissing=false;audio.currentTime=time},{once:true});audio.src=URL.createObjectURL(file);$('status').textContent='已替换预览音源；离线导出请同步替换 assets/audio/song.m4a 并重新分析。'};
function parseLyrics(raw,isJson){
  let result;
  if(isJson)result=JSON.parse(raw);
  else{
   const offset=Number(raw.match(/\[offset:\s*([+-]?\d+)\s*\]/i)?.[1]||0)/1000,rows=[];
   for(const line of raw.split(/\r?\n/)){
    if(!/^\s*\[\d+:/.test(line))continue;
    const stamps=[...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text=line.replace(/^(?:\s*\[\d+:\d+(?:\.\d+)?\])+\s*/, '');
    if(/<\d+:\d+(?:\.\d+)?>/.test(text))throw Error('增强 LRC 请先用 tools/import_lyrics.py 转为 JSON。');
    for(const stamp of stamps)rows.push({time:Math.max(0,Number(stamp[1])*60+Number(stamp[2])+offset),text,words:[]});
   }
   if(!rows.length)throw Error('未找到 [mm:ss.xx] 时间标签。');
   result={lines:rows,offsetSeconds:offset};
  }
  if(!result||!Array.isArray(result.lines))throw Error('JSON 必须包含 lines 数组。');
  const lines=result.lines.map((line,i)=>{
   if(!line||!Number.isFinite(line.time)||line.time<0||line.time>config.duration||typeof line.text!=='string')throw Error(`第 ${i+1} 行需要有效的 time 与 text。`);
   if(line.end!==undefined&&(!Number.isFinite(line.end)||line.end<line.time))throw Error(`第 ${i+1} 行 end 无效。`);
   if(line.words!==undefined&&(!Array.isArray(line.words)||line.words.some(w=>!w||!Number.isFinite(w.time)||w.time<0||typeof w.text!=='string')))throw Error(`第 ${i+1} 行 words 无效。`);
   return{...line,words:line.words||[]};
  }).sort((a,b)=>a.time-b.time);
  for(const line of lines)line.end=Math.min(config.duration,line.end??lines.find(l=>l.time>line.time)?.time??config.duration);
  return{...result,lines};
}
$('lyricFile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;const previous=data.lyrics;
 const input=e.target;input.disabled=true;pause();
 const previousPlans=window.JZ ? {...window.JZ.plans} : null;
 try{
  const next=parseLyrics(await f.text(),f.name.toLowerCase().endsWith('.json'));
  if(wantsJizura){
   const direction=data.jizuraDirection.lines;
   if(next.lines.length!==direction.length || next.lines.some((line,i)=>line.id!==direction[i].id)){
    throw Error('此版本需要与 JIZURA 导演表行号一致的歌词 JSON。');
   }
   const jizuraDirection={...data.jizuraDirection,lines:direction.map((d,i)=>{
    const {time,end,id,text}=next.lines[i];
    const keepPhrases=text===lyrics.lines[i]?.text;
    return {...d,id,time,end,...(keepPhrases?{}:{break:undefined,cuts:1,cutTech:undefined})};
   })};
   const {createJizuraLayer}=await import('./jizura_layer.mjs');
   const jizura=await createJizuraLayer(lyricSettings({...data,lyrics:next,jizuraDirection}));
   data.jizuraDirection=jizuraDirection;
   resources.jizuraDraw=jizura.draw;
   resources.jizuraSubtitle=jizura.subtitle;
   resources.finaleReadingAt=jizura.finaleReadingAt;
   window.JIZURA_INFO=jizura.info;
   window.JIZURA_LRC=jizura.lrc;
  }
  data.lyrics=next;await window.renderAt(time);
  $('status').textContent=`已加载 ${next.lines.length} 行本地歌词；${next.lines.some(l=>l.words.length)?'包含导入的词级时间，请检查对齐。':'仅含行级时间，未声明逐字对齐。'}`;
 }catch(err){if(previousPlans)window.JZ.plans=previousPlans;data.lyrics=previous;$('status').textContent=`歌词格式错误：${err.message}`}
 finally{input.disabled=false;input.value=''}
};
$('status').textContent=audioMissing?AUDIO_HINT:wantsJizura&&!hasJizuraInputs?'画面已就绪 · JIZURA 歌词需在本地准备（见 README）。':lyrics.lines.length?`已加载 ${lyrics.lines.length} 行场景歌词 · ${lyrics.timingNote||'请检查演唱时间。'}`:'画面粗剪已就绪 · 尚未导入本地歌词。';
if(v44&&!exporting){
 const toggle=document.createElement('button');
 const compare=v63?'62':v62?'61':v61?'60':v60?'59':v59?'58':v58?'57':v57?'56':v56?'55':v55?'54':v54?'45':v53?'51':v51?'50':v50?'51':v49?'50':v48?'49':v47?'48':'47';
 toggle.textContent='对照 V'+compare;
 toggle.onclick=()=>{
   const url=new URL(location.href);
   url.searchParams.set('v',compare);
   url.searchParams.set('at',String(time));
   location.assign(url);
 };
 $('fxReview').after(toggle);
 if(v63){const old=document.createElement('button');old.textContent='对照 V45 歌词';old.onclick=()=>{const u=new URL(location.href);u.searchParams.set('v','45');u.searchParams.set('at',String(time));location.assign(u)};toggle.after(old)}
}
const initial=v44&&query.has('at')?Number(query.get('at')):v49||v48?0:6;
await window.renderAt(Number.isFinite(initial)?initial:6);window.MV_READY=true;

// GPU preview indicator (UI only; export frames are untouched).
if(!exporting&&window.v45GPU){
 const banner=document.querySelector('header .tag'), gpu=String(window.v45GPU);
 if(banner){const card=gpu.match(/(?:NVIDIA )?GeForce RTX [^()]+|AMD Radeon [^()]+|Intel\(R\) [^,()]+/)?.[0]?.trim()||gpu;
  banner.textContent=/SwiftShader|Software|Basic Render/i.test(gpu)?'软件渲染 · 检查硬件加速':'GPU · '+card;banner.title=gpu;
 }
}
