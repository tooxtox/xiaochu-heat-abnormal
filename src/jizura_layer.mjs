// V15 JIZURA 字面 lyric layer.
//
// Every lyric line carries a semantic direction (data/jizura_direction.json): which plan
// (colour world + material pool), which layout, how it enters / holds / leaves, which
// decorations, and the LRC marks (emphasis, phrase break, key line) that the engine's own
// parser understands. The engine plans the cuts; the director decides what they mean.
//
// Three things this layer owns that the engine cannot know:
//   1. which plan renders which line  — colour world follows the background, not the lyrics;
//   2. where the Chinese translation sits — a subtitle band that survives any background;
//   3. determinism — every renderer is built and every paper texture is pre-warmed while a
//      seeded Math.random shim is installed, so separate render workers agree pixel for pixel.
import {createType62,directed62} from './v62_type.mjs';
import { editorialShotAt } from './transitions.mjs';
import { finaleLyricFraming } from './v20_lyric_camera.mjs';
import { drawV22FinaleLyric } from './v22_lyric_style.mjs';
import { lyricShakeAt } from './v22_rhythm.mjs';
import { IMPACT_BEAT, DIVE_END } from './v25_impact.mjs';
import { finaleShotAnchorAt, finaleShotPlanAt, drawV23FinaleLyric } from './v23_lyric_style.mjs';
import { isPaperMontage, montageAt } from './v30_montage.mjs';
import { isRushPaper } from './v44_rush.mjs';
import { applyV44JizuraDirection, drawV44HeatCenterpiece, drawV44FinaleLyricFX, isV44CenteredLayout } from './v44_jizura.mjs';
import { applyV47JizuraDirection, drawV47HeatCenterpiece, drawV47FinaleLyricFX } from './v47_jizura.mjs';
import { directTitle53, registerTitle53, timeTitle53, drawTitle53 } from './v53_title.mjs';

const W = 1920, H = 1080;
const HEAT_FROM = 12844 / 60, HEAT_TO = 12874 / 60;
const leftLyrics = new Set(['L092','L093','L094','L095']);
const spelling = new Map([['L060',['お別かれ','お別れ']],['L079',['手放なす','手放す']]]);
function corrected(line, text) {
  const pair = spelling.get(line.id);
  return pair ? text.replace(...pair) : text;
}

function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error(`Cannot load ${src}`));document.head.append(s)})}
function stamp(t){const m=Math.floor(t/60),s=t-m*60;return `[${String(m).padStart(2,'0')}:${s.toFixed(3).padStart(6,'0')}]`}
function clamp(v,a,b){return v<a?a:v>b?b:v}
function hexA(hex,a){const h=hex.replace('#','');const n=parseInt(h.length===3?h.split('').map(c=>c+c).join(''):h,16);return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`}

// ---------------------------------------------------------------- LRC with meaning
// The engine understands three marks: *word* (emphasis), / (phrase break) and a trailing !
// (key line). Interludes are written as explicit [間奏 N] rows so the engine never falls
// back to its countdown variant in the long instrumental gaps.
function buildLrc(lines, direction){
  const rows=[], lyricRow=new Map(), gaps=[];
  lines.forEach((line,i)=>{
    const d=direction.lines[i]||{};
    let text=line.text;
    if(d.break) text=d.break.split('/').map(part=>part.trim()).filter(Boolean).join('/');
    if(d.emphasis&&text.includes(d.emphasis)) text=text.replace(d.emphasis,`*${d.emphasis}*`);
    if(d.kime) text=text.replace(/[!！]+$/,'')+'!';
    rows.push(`${stamp(line.time)}${text}`);
    lyricRow.set(i,rows.length-1);
    const next=lines[i+1]?lines[i+1].time:Infinity;
    const gap=next-line.end;
    if(Number.isFinite(line.end)&&Number.isFinite(gap)&&gap>0.2){
      rows.push(`${stamp(line.end)}[間奏 ${Math.max(0.5,gap-0.02).toFixed(2)}]`);
      gaps.push({row:rows.length-1,start:line.end,end:next});
    }
  });
  return {lrc:rows.join('\n'),lyricRow,gaps};
}

// ---------------------------------------------------------------- plan overrides
// project.overrides is keyed by the LRC row index, so the row map from buildLrc is used
// here. Every cut gets trans:'none' — JIZURA's own transitions would overwrite the exit
// motion of the previous line, and the exits here carry the meaning.
function buildOverrides(direction,lrc,isFinaleLine,fixedFinale){
  const overrides={};
  direction.lines.forEach((d,i)=>{
    const row=lrc.lyricRow.get(i);
    if(row==null) return;
    if(fixedFinale&&isFinaleLine(d)){
      overrides[row]={
        layout:d.layout==='scatter'?'vcols':d.layout,enter:'cut',exit:'cut',hold:'still',
        decor:[],treat:'none',cam:'push',bg:'none',cuts:1,cutTech:{0:{trans:'none'}},
      };
      return;
    }
    const cuts=Math.max(1,d.cuts||1);
    const cutTech={};
    for(let k=0;k<cuts;k++) cutTech[k]={trans:'none'};
    if(d.cutTech) for(const [k,tech] of Object.entries(d.cutTech)) cutTech[k]=Object.assign({},cutTech[k],tech);
    overrides[row]={
      layout:d.layout,enter:d.enter,exit:d.exit,hold:d.hold,
      decor:d.decor||[],treat:isFinaleLine(d)&&d.treat==='marker'?'outline':d.treat,cam:d.cam,bg:'none',cuts,cutTech,
    };
  });
  direction.interludes.forEach((spec,i)=>{
    const gap=lrc.gaps[i];
    if(gap) overrides[gap.row]={bg:'none',decor:spec.decor||[],cam:'push'};
  });
  return overrides;
}

// ---------------------------------------------------------------- material pool
// Deny-lists adapted from the vocaloid-style-mv reference: no opaque plates, no novelty
// props, no full-frame effects (the film's own glitch pass owns those), no horror set.
const DENY={
  layout:'wall cylinder cube subtitleBar tile kaleido bubble bubbles chat notification searchBar keycaps slotMachine stickerBomb crossword wordSearch puzzle burst balloons magnets tiles bulbs ledScroll billboard crowdBubbles flipCards accordion pile blocks knSlamStack halftoneBig tySquare tyRotBlock popArt flags',
  cam:'knCardFlip knTiltKick knReadPan knShearKick knRushIn knJumpCut jelly bounce',
  decor:'tyColophon tyTextRule tyTypeScale dateStamp dots arrows shapes qrBlock triangleSpin checkerStrip confetti petals heartsStars memphis starburst cursorClick windowChrome progressBar toggleSwitch notifBell likeCounter mediaControls volumeBars bubbles tapePieces highlightMark staple paperClip',
  fx:'flash bloomFlash strobe whiteFrame blackFrame colorBars invert panelWipe irisTrans doors kaleido posterize ditherBit splitSlide blindsTrans vhsRoll trackingNoise',
  treat:'boxed marker sticker circled rainbow chrome knWordPlate',
};
const MOODS=['glitch','editorial','calm','emotional'];

function buildEnabled(){
  const enabled={};
  for(const group of window.J.GROUP_KEYS){
    enabled[group]={};
    const no=new Set((DENY[group]||'').split(/\s+/));
    for(const key of window.J.order(group)){
      const def=window.J.registry(group)[key]||{},tags=Array.isArray(def.tags)?def.tags:null;
      enabled[group][key]=key==='none'||(!no.has(key)&&!/^hr[A-Z]/.test(key)&&def.set!=='horror'&&(!tags||tags.some(t=>MOODS.includes(t))));
    }
  }
  return enabled;
}

export async function createJizuraLayer(data){
  let direction=data.jizuraDirection;
  if(data.v37 && direction?.lines){
    direction={...direction,lines:direction.lines.map(d=>{
      const spellingFix=d.break ? {break:corrected(d,d.break)} : {};
      if(d.id==='L004')return {...d,treat:'outline',...spellingFix};
      if(leftLyrics.has(d.id))return {...d,layer:'front',plan:'data',cam:data.v44?d.cam:'push',...spellingFix};
      return {...d,...spellingFix};
    })};
  }
  if(data.v44 && direction?.lines){
    direction=applyV44JizuraDirection(direction);
    if(data.v61){
      // A closing opaque curtain used to hide the first pressure front.
      direction.lines=direction.lines.map(d=>d.id==='L007'
        ? {...d,layout:'center',enter:'vSlice',hold:'float',exit:'hazeOut',treat:'doubleOutline',cam:'push'}
        : d);
    }
  }
  if(data.v47 && direction?.lines){
    direction=applyV47JizuraDirection(direction);
  }
  if(data.v53 && direction?.lines){
    direction=directTitle53(direction,data.lyrics.lines);
  }
  if(!direction||!direction.lines||!direction.lines.length) throw new Error('data/jizura_direction.json is required for the JIZURA lyric layer.');
  const lines=data.v37 ? data.lyrics.lines.map(line=>({...line,text:corrected(line,line.text)})) : data.lyrics.lines;
  const translations=new Map();
  let previousTranslation;
  for(const line of lines){
    const text=line.translation==='已经' && data.v37 ? '已经近在咫尺' : line.translation;
    const joined=data.v37 && previousTranslation && Math.abs(line.time-previousTranslation.end)<.002 &&
      (previousTranslation.text===text || (previousTranslation.text==='已经近在咫尺' && text==='近在咫尺'));
    const entry=joined ? {...previousTranslation,end:line.end} : {text,start:line.time,end:line.end};
    translations.set(line.id,entry);
    previousTranslation=entry;
  }
  const lrc=buildLrc(lines,direction);
  const isFinaleLine=line=>line&&data.finaleEdit&&line.time>=data.finaleEdit.start&&line.time<data.finaleEdit.end;
  // V22 stripped the finale down to one static cut per line. V23 keeps the director's
  // full direction there — layout, enter, exit, hold, decor, camera and the per-cut
  // tech — and only adds the per-shot ink on top.
  const overrides=buildOverrides(direction,lrc,isFinaleLine,data.v22&&!data.v23);
  // The lyric rows carry an id, not an index; the direction table is matched by id.
  const byId=new Map(direction.lines.map(d=>[d.id,d]));
  const heatIndex=direction.lines.findIndex(line=>line.heat53);

  // The engine draws glyphs from a pool for scramble / randomOrder / reel layouts; those
  // characters are not part of the lyric text, so they have to be requested explicitly.
  let poolText='';

  // Seeded window: engine load, plan building and texture pre-warm all happen here, so
  // every render worker produces identical pixels.
  const random=Math.random;
  let seed=0x5a4e4b4f;
  Math.random=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  const info=[];
  try{
    await script('./jizura/app/jizura_engine.js');
    await script('./jizura/app/jizura_adapter.js');
    // Use locally bundled fonts instead of blocking startup for 30-60s on external
    // fonts.googleapis.com links (also keeps browser preview 100% identical to offline render).
    if(window.J && typeof window.J.ensureFonts==='function'){
      window.J.ensureFonts=async()=>{
        if(!document.fonts||!document.fonts.load) return;
        await Promise.all(['Noto Serif JP','Noto Sans JP','Noto Sans SC'].map(n=>document.fonts.load(`32px "${n}"`).catch(()=>null)));
        window.J.glyphs?.clear?.();
        window.J.metrics?.clear?.();
      };
    }
    try{ poolText=Object.values(window.J.POOLS||{}).map(group=>Object.values(group||{}).join('')).join(''); }catch{ poolText=''; }
    const titleLayout=heatIndex>=0?registerTitle53(window.J):null;
    const enabled=buildEnabled();
    if(titleLayout)enabled.layout[titleLayout]=false;
    const common={
      lyrics:lrc.lrc,fps:60,res:1080,aspect:'16:9',seed:4114,
      unify:false,typeset:false,extra:true,wa:false,horror:false,enabled,
      centerFree:false,lang:'ja',fontText:poolText,
    };
    for(const [name,plan] of Object.entries(direction.plans)){
      const project=Object.assign({},common,{
        style:plan.style,schemes:plan.schemes,colors:plan.colors,fx:plan.fx,overrides,
      });
      info.push(await window.JZ.addPlan(name,project));
      const built=window.JZ.plans[name];
      if(heatIndex>=0)timeTitle53(built.plan,lrc.lyricRow.get(heatIndex),lines[heatIndex]);
      // Renderer.paper() is built lazily on the first frame that needs it; force it now,
      // while the seeded shim is still installed (the paper styles would otherwise differ
      // between render workers).
      if(built&&built.R&&typeof built.R.paper==='function') built.R.paper(built.plan.W,built.plan.H);
    }
  } finally { Math.random=random; }

  const baseFx={};
  for(const [name,plan] of Object.entries(direction.plans)) baseFx[name]=Object.assign({},plan.fx);

  const type62=data.v62?createType62():null;
  const canvas=document.createElement('canvas');
  canvas.width=W; canvas.height=H;
  const layer=canvas.getContext('2d');

  function lineAt(t){
    let lo=0,hi=lines.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(lines[mid].time<=t)lo=mid+1;else hi=mid;}
    const line=lines[lo-1];
    return line&&t<(line.end??Infinity)?line:null;
  }
  function gapAt(t){
    for(const gap of lrc.gaps) if(t>=gap.start&&t<gap.end) return gap;
    return null;
  }
  const V47_BLEACHED_ROOMS = new Set(['rebuild-15', 'rebuild-16', 'rebuild-19', 'rebuild-23']);
  function isV47BleachedAt(t){
    if(!data.v47 || !data.v40Stages) return false;
    const st = data.v40Stages.find(s => t + 1e-8 >= s.start && t + 1e-8 < s.end);
    return Boolean(st && V47_BLEACHED_ROOMS.has(st.room));
  }
  // Which plan renders the moment: the line's own plan, or — inside an instrumental gap —
  // the plan of the line that follows it.
  function stateAt(t){
    const line=lineAt(t);
    const v47Bleached=isV47BleachedAt(t);
    if(line){
      const d=byId.get(line.id);
      if(!d) return null;
      // Probe hook: tools/jizura_variant_probe.mjs swaps one line's colour world to A/B the
      // two ink polarities against the real picture. It only measures — the director table
      // still decides what is actually rendered.
      const probe=window.__MZ_PLAN_PROBE;
      if(isFinaleLine(line)){
        const family=d.plan.replace(/Alt$/,'');
        const base=family==='light'?'red':family;
        // V23 lets the picture pick the colour world, so the style changes with the cut.
        const paper=v47Bleached||(data.v30&&isPaperMontage(montageAt(data,editorialShotAt(data,t),t)))||(data.v44&&isRushPaper(data,t));
        const plan=probe?.[line.id]||(paper?'light':data.v23?finaleShotPlanAt(data,t,base):base);
        return {line,d,plan,plane:'front',finale:true,v47Bleached};
      }
      // The V17 reactor replaced the brighter V16 plate. Keep the same motion and use its light ink variant.
      const reactorInk=data.frontEdit&&(line.id==='L106'||line.id==='L107')&&d.plan==='redAlt'?'red':d.plan;
      const shot=data.v18?editorialShotAt(data,t):null;
      const city=shot&&[5,6,9].includes(shot.scene);
      const opposite=reactorInk.replace(/Alt$/,'');
      const cityInk=city&&shot.mode!=='eye'&&direction.plans[opposite]?opposite:reactorInk;
      const paper=v47Bleached||(data.v31&&isPaperMontage(montageAt(data,shot,t)))||(data.v44&&isRushPaper(data,t));
      const plan=probe?.[line.id]||(paper?'light':cityInk);
      if(data.v37){
        if(line.id==='L004')return {line,d,plan:v47Bleached?'light':'data',plane:'front',v47Bleached};
        if(line.id==='L062')return {line,d,plan:paper?'light':'dark',plane:'front',placement:shot?.mode==='portrait'?'right':null,v47Bleached};
        if(line.id==='L063'&&shot?.mode==='eye')return {line,d,plan:montageAt(data,shot,t)==='eye-negative'?'data':'light',plane:'front',v47Bleached};
        if(leftLyrics.has(line.id))return {line,d,plan:v47Bleached?'light':'data',plane:'front',placement:shot?.mode==='hand'?'hand-left':'left',v47Bleached};
      }
      return {line,d,plan,plane:d.layer==='behind'?'back':'front',interlude:false,cityEye:city&&shot.mode==='eye',v47Bleached};
    }
    const gap=gapAt(t);
    if(!gap) return null;
    const index=direction.lines.findIndex(d=>d.time>=gap.start);
    const d=index>=0?direction.lines[index]:null;
    const spec=direction.interludes[direction.interludes.findIndex((_,i)=>lrc.gaps[i]===gap)]||{};
    const base=d?d.plan:'dark';
    // Inside the finale the interlude card follows the same world the lyric does.
    const inFinale=data.v23&&data.finaleEdit&&t>=data.finaleEdit.start&&t<data.finaleEdit.end;
    const plan=inFinale?finaleShotPlanAt(data,t,base):base;
    return {line:null,d:null,plan,plane:spec.plane||'back',interlude:true};
  }

  function schemeOf(planName){
    const built=window.JZ.plans[planName];
    if(!built) return {fg:'#F5EEEA',bg:'#060607'};
    const cut=built.plan.cuts[0];
    const index=cut?cut.scheme:0;
    const scheme=(built.plan.style.schemes[index]||built.plan.style.schemes[0])||{};
    return {fg:scheme.fg||'#F5EEEA',bg:scheme.bg||'#060607',accent:scheme.accent||'#ED8B50'};
  }

  // Chinese translation: a subtitle band that stays readable over any background. The
  // band owns its own colours — the film's black and paper — instead of borrowing the
  // plan's ink, so the Japanese line can flip to dark ink on a bright shot without the
  // translation turning into a milky strip.
  const TRANSLATION_BG = '#090C13';
  const TRANSLATION_FG = '#E9EDE5';
  function matchInk(state,inkTone){
    if(!data.v53||!state.line)return;
    if(state.d?.heat53){state.plan='red';return}
    if(!inkTone)return;
    state.inkTone=inkTone;
    state.plan=inkTone==='paper'?'light':'red';
  }

  function endingPalette(state,t){
    if(!data.v54Palette||!state.line||t<182.55)return null;
    const cool=t<199.47||t>=229.633333;
    const pale=state.plan==='light';
    return {
      ink:pale?(cool?'#253b46':'#493035'):(cool?'#b8d6e4':'#eead93'),
      translation:cool?'#d5e5ee':'#f3dfd2',
      weight:.12*clamp((t-182.55)/.7,0,1),
    };
  }

  function drawTranslation(c,state){
    const line=state.line;
    const translation=line && translations.get(line.id);
    if(!translation?.text) return;
    // Only fade in. Repeated lines share the same Chinese text, so an out-fade would
    // make the subtitle flicker on every repetition.
    const fade=clamp((state.t-translation.start)/0.12,0,1);
    if(fade<=0) return;
    c.save();
    if(data.v47){
      const lightPaper = state.inkTone?state.inkTone==='paper':Boolean(state.v47Bleached || state.plan === 'light');
      const scrim=c.createLinearGradient(0,H-180,0,H);
      scrim.addColorStop(0,lightPaper?'rgba(232,227,218,0)':'rgba(9,10,15,0)');
      scrim.addColorStop(1,lightPaper?'rgba(232,227,218,0.42)':'rgba(9,10,15,0.48)');
      c.fillStyle=scrim;c.fillRect(0,H-180,W,180);
      const x=96,y=H-84;
      c.font='400 28px "Noto Serif JP", "Noto Sans SC", serif';
      c.textBaseline='alphabetic';c.textAlign='left';
      c.shadowColor=lightPaper?'rgba(244,240,232,0.88)':'rgba(8,9,14,0.92)';
      c.shadowBlur=10;
      if(data.v62){
        c.font='500 31px "Noto Sans SC", "Microsoft YaHei", sans-serif';
        c.lineWidth=4.2;c.lineJoin='round';
        c.strokeStyle=hexA(lightPaper?'#fff8e8':'#110813',fade*.90);
        c.strokeText(translation.text,x,y);
      }
      c.fillStyle=lightPaper?hexA('#1E1B1A',fade*0.92):hexA('#EFECE4',fade*0.94);
      c.fillText(translation.text,x,y);
      c.restore();
      return;
    }
    const scrim=c.createLinearGradient(0,H-210,0,H);
    scrim.addColorStop(0,hexA(TRANSLATION_BG,0));
    scrim.addColorStop(1,hexA(TRANSLATION_BG,0.26));
    c.fillStyle=scrim;c.fillRect(0,H-210,W,210);
    // 基线抬到 H-96：字脚离底部 HUD 进度线（y=1021）还有 20 多像素，不再压住页脚。
    const x=112,y=H-96;
    c.font='34px "Noto Sans SC", "Noto Sans JP", sans-serif';
    c.textBaseline='alphabetic';c.textAlign='left';
    c.lineJoin='round';c.miterLimit=2;c.lineWidth=7;
    c.strokeStyle=hexA(TRANSLATION_BG,0.92*fade);
    const ending=endingPalette(state,state.t);
    c.fillStyle=hexA(ending?.translation??TRANSLATION_FG,fade);
    c.strokeText(translation.text,x,y);
    c.fillText(translation.text,x,y);
    c.restore();
  }
  // 字幕固定在屏幕空间，不跟随歌词镜头推拉：跟着推拉时它会被推到底部 HUD 上，
  // 放大时还会被推出画面。阅读层的稳定性优先于「和歌词一起动」。
  function subtitle(c,t,dataOrWidth,widthOrHeight,maybeHeight,inkTone){
    const width=typeof dataOrWidth==='number'?dataOrWidth:widthOrHeight;
    const height=typeof dataOrWidth==='number'?widthOrHeight:maybeHeight;
    const state=stateAt(t);
    if(!state) return;
    matchInk(state,inkTone);
    state.t=t;
    c.save();
    c.setTransform(width/W,0,0,height/H,0,0);
    drawTranslation(c,state);
    c.restore();
  }

  function draw(c,t,data_,plane,_placement,inkTone){
    const state=stateAt(t);
    if(!state) return;
    matchInk(state,inkTone);
    state.t=t;
    if(type62&&directed62(state.line)){
      if(plane!=='front'||type62(c,state))return;
    }
    if(state.plane===plane){
      const built=window.JZ.plans[state.plan];
      if(built){
        // per-line intensity: repeated sections escalate, and the change is a pure
        // function of the song time, so it stays deterministic.
        const base=baseFx[state.plan]||{};
        const fx=state.d&&state.d.fx?Object.assign({},base,state.d.fx):base;
        Object.assign(built.plan.fx,fx);
        layer.setTransform(1,0,0,1,0,0);
        layer.globalAlpha=1;layer.globalCompositeOperation='source-over';
        layer.clearRect(0,0,W,H);
        // noPost: the engine's transparent post pass multiplies the layer alpha by itself once per
        // active impact event, so an emphasised line (chroma + shake) fades the whole lyric away.
        // The film's own glitch pass drives the screen-level impact instead.
        const animatedTitle=data.v53&&state.d?.heat53;
        const heat=data.v37&&state.line?.id==='L107';
        const lockedTitle=!data.v44&&heat&&t>=HEAT_FROM&&t<HEAT_TO;
        const arrival=data.v37&&state.line?.id==='L126'&&t<DIVE_END;
        const activeCut=window.J.cutAt(built.plan,t);
        if(animatedTitle){
          window.JZ.drawPlan(state.plan,layer,t,'front',{noPost:true,noGhost:true,noTrans:true,lockCamera:true});
        }else if(lockedTitle){
          const cut=built.plan.cuts.find(c=>c.text.includes('熱異常')&&c.start>=state.line.time-.005&&c.end<=state.line.end+.005);
          if(cut){
            const saved={cam:cut.cam,enter:cut.enter,exit:cut.exit,hold:cut.hold,treat:cut.treat,treatP:cut.treatP};
            const shot=editorialShotAt(data,t);
            Object.assign(cut,{cam:'fixed',enter:'cut',exit:'cut',hold:'still',
              treat:shot.id%2===0?'outlineFill':'doubleOutline',treatP:{k:.035,a:.032,b:.022,c:2}});
            try{window.JZ.drawPlan(state.plan,layer,(cut.start+cut.end)/2,'front',{noPost:true,noGhost:true,lockCamera:true});}
            finally{Object.assign(cut,saved);}
          }
        }else if(arrival){
          const age=t-IMPACT_BEAT;
          const cut=activeCut;
          if(cut?.layout==='perspective'){
            const params=cut.params,treat=cut.treat;
            cut.params={...params,guides:false,cover:clamp((age+.85)/.85,0,1)};
            if(age>=0&&!data.v44)cut.treat='outline';
            try{drawV23FinaleLyric(window.J,window.JZ,state.plan,layer,data,t,{noGhost:!data.v44,lockCamera:!data.v44});}
            finally{cut.params=params;cut.treat=treat;}
          }else drawV23FinaleLyric(window.J,window.JZ,state.plan,layer,data,t);
        }else if(data.v23&&state.finale) drawV23FinaleLyric(window.J,window.JZ,state.plan,layer,data,t,data.v44&&state.line?.id==='L107'?{noGhost:true}:undefined);
        else if(data.v22&&state.finale) drawV22FinaleLyric(window.J,window.JZ,state.plan,layer,data,t,state.line.time);
        else window.JZ.drawPlan(state.plan,layer,t,'front',{noPost:true});
        const ending=endingPalette(state,t);
        if(ending){
          layer.save();
          layer.setTransform(1,0,0,1,0,0);
          layer.globalCompositeOperation='source-atop';
          layer.globalAlpha=ending.weight;
          layer.fillStyle=ending.ink;
          layer.fillRect(0,0,W,H);
          layer.restore();
        }
        const shake=state.line&&!animatedTitle?lyricShakeAt(data,t):null;
        if(shake){c.save();c.translate(shake.x,shake.y);}
        if(animatedTitle){
          drawTitle53(c,canvas,t,activeCut,W,H);
        }else if(data.v44 && (state.line?.id==='L106' || state.line?.id==='L107')){
          c.save();
          if(data.v47) drawV47HeatCenterpiece(c,canvas,t,state,activeCut,W,H);
          else drawV44HeatCenterpiece(c,canvas,t,state,activeCut,W,H);
          c.restore();
        }else if(state.finale){
          c.save();
          if(!data.v22){
            const frame=finaleLyricFraming(data,t,state.line.time);
            c.translate(W*.5+frame.x,H*.5+frame.y);
            c.transform(frame.sx,0,frame.shear,frame.sy,0,0);
          }
          const cutLayout=activeCut?.layout||state.d.layout;
          let [x,y]=lockedTitle||arrival?[0,0]:data.v23?finaleShotAnchorAt(data,t,cutLayout):data.v22?[0,0]:[-W/2,-H/2];
          if(data.v44 && isV44CenteredLayout(cutLayout)){ x*=0.25; y*=0.25; }
          if(data.v47){
            drawV47FinaleLyricFX(c,canvas,t,state,activeCut,x,y,W,H);
          }else if(data.v44){
            drawV44FinaleLyricFX(c,canvas,t,state,activeCut,x,y,W,H);
          }else{
            c.shadowColor='#10080DE8';
            c.shadowBlur=10*Math.hypot(c.getTransform().a,c.getTransform().b);
            c.drawImage(canvas,x,y,W,H);
          }
          c.restore();
        }else if(data.v44 && state.line && state.line.time>=188.98 && !state.placement){
          c.save();
          if(data.v47) drawV47FinaleLyricFX(c,canvas,t,state,activeCut,0,0,W,H);
          else drawV44FinaleLyricFX(c,canvas,t,state,activeCut,0,0,W,H);
          c.restore();
        }else if(state.placement){
          const left=state.placement!=='right';
          const hand=state.placement==='hand-left';
          c.save();
          if(data.v44 && hand){
            c.translate(450, 620);
            c.scale(.58,.58);
          }else{
            c.translate(hand?310:left?520:1420, hand?675:left?510:490);
            const scale=hand?.66:left?.73:.77;
            c.scale(scale,scale);
          }
          c.shadowColor='#090C13';
          c.shadowBlur=16*Math.hypot(c.getTransform().a,c.getTransform().b);
          c.drawImage(canvas,-W/2,-H/2,W,H);
          c.restore();
        }else if(state.cityEye){
          c.save();
          c.shadowColor=state.plan.endsWith('Alt')?'#E9EDE5BB':'#090C13DC';
          c.shadowBlur=8*Math.hypot(c.getTransform().a,c.getTransform().b);
          c.drawImage(canvas,0,0,W,H);
          c.restore();
        }else if(data.v47){
          c.save();
          const paper = state.plan === 'light';
          c.shadowColor = paper ? 'rgba(236, 231, 222, 0.85)' : 'rgba(8, 9, 14, 0.88)';
          c.shadowBlur = (paper ? 5 : 12) * Math.hypot(c.getTransform().a, c.getTransform().b);
          c.drawImage(canvas,0,0,W,H);
          c.restore();
        }else c.drawImage(canvas,0,0,W,H);
        if(shake)c.restore();
      }
    }
  }

  return {draw,subtitle,info,lrc:lrc.lrc,finaleReadingAt:t=>isFinaleLine(lineAt(t))};
}
