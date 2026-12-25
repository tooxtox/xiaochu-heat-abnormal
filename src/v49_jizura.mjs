// V49 — phrases are still timed and composed by the project's JIZURA engine.
// Here we direct its parts by lyric, then place the resulting cut in the camera's
// negative space. The three ink colours are shared by every type of shot.
const W=1920, H=1080;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const night={bg:'#0a0e20',fg:'#f7f0dd',sub:'#9dabd4',accent:'#ff5539',ghostA:'#ef4429',ghostB:'#869ce0'};
const day={bg:'#f1ecda',fg:'#101634',sub:'#474e76',accent:'#c02816',ghostA:'#df361d',ghostB:'#44507f'};
const heatIn=12844/60, heatOut=12874/60;
const tech=(layout,enter='cut',treat='none',exit='cut',hold='still')=>({layout,enter,treat,exit,hold});

// Each entry after the first is a separate vocal phrase, never a timed recap.
// The first verse returns at half length in L063, then dissolves in L092.
const score={
  1:[tech('vcols','type','none','backspace'),tech('ring','strokeDraw','none','dissolve')],
  2:[tech('tyBaseline','tyLineWipe'),tech('mixed','inkDrop','none','hazeOut','breathe')],
  3:[tech('tyFullTrack','trackIn'),tech('vcols','fadeStagger','none','tyUnderSink','drift')],
  4:[tech('vcols','brushReveal'),tech('tyLineFocus','strokeDraw','none','eraserOut')],
  5:[tech('mixed','printRegister','cutShift')],
  6:[tech('center','vSlice','tall'),tech('vcols','tyLineWipe','none','zipOut')],
  7:[tech('tyBaseline','riseMask','none','hazeOut')],
  8:[tech('vcols','tyKeyFirst'),tech('depthStack','splitJoin')],
  17:[tech('tyKeySplit','snapRail','none','shatterLite')],
  18:[tech('vcols','riseMask','tyHollowKey')],
  19:[tech('mixed','knPushIn'),tech('knFlowSnap','cut','none','shredOut')],
  20:[tech('tyFullTrack','trackIn')],
  21:[tech('arcTop','strokeDraw'),tech('mixed','tyUnderLift','emphasisDots')],
  22:[tech('center','cut','tall')],
  31:[tech('depthStack','resolve'),tech('tyScaleSteps','tyLineWipe','none','shatterLite')],
  32:[tech('vcols','dropMask')],
  33:[tech('center','tyLineWipe','emphasisDots'),tech('mixed','inkBleed','none','burn')],
  34:[tech('tyFullTrack','trackOut'),tech('mixed','cut')],
  35:[tech('tyFullTrack','riseMask'),tech('vcols','dropMask','none','sinkMask')],
  36:[tech('center','cut','tyHeadBig')],
  45:[tech('vcols','fadeStagger','none','hazeOut','breathe')],
  46:[tech('tyBaseline','tyLineWipe')],
  47:[tech('arcTop','resolve'),tech('center','trackIn','none','tyToDot')],
  48:[tech('vcols','tyKeyFirst','none','tyStrike')],
  49:[tech('wave','fadeStagger'),tech('mixed','stamp','none','shatterLite')],
  58:[tech('tyFullTrack','tyLineWipe','none','hazeOut','trackBreathe')],
  59:[tech('mixed','printRegister'),tech('tyKeySplit','strokeDraw','none','dissolve')],
  60:[tech('arcTop','clockWipe','none','clockOut')],
  61:[tech('vcols','brushReveal'),tech('tyKeySplit','inkDrop','none','tyKeyLast')],
  62:[tech('tyBaseline','tyLineWipe'),tech('vcols','fadeStagger','none','sandOut')],
  63:[tech('tyErode','type','none','backspace')],
  64:[tech('tyKeySplit','resolve','none','hazeOut')],
  65:[tech('vcols','fadeStagger'),tech('center','tyBracketOpen','bracketsQuote','dissolve')],
  66:[tech('orbit','resolve'),tech('tyFullTrack','trackIn','none','tyToDot')],
  67:[tech('vcols','dropMask'),tech('mixed','inkDrop','none','melt')],
  68:[tech('staircase','riseMask'),tech('center','trackIn','none','sandOut')],
  69:[tech('tyScaleSteps','tyLineWipe')],
  70:[tech('center','tyKeyFirst','kerningWide'),tech('tyBaseline','tyLineWipe','none','tyStrike')],
  78:[tech('depthStack','splitJoin','none','shatterLite')],
  79:[tech('vcols','tyLineWipe'),tech('center','trackOut','emphasisDots')],
  80:[tech('tyBaseline','brushReveal')],
  81:[tech('wave','cut')],
  82:[tech('mixed','inkDrop'),tech('vcols','riseMask','none','sandOut')],
  91:[tech('tyKeySplit','strokeDraw','none','tyKeyLast')],
  92:[tech('vcols','type'),tech('ring','strokeDraw','none','tyToDot')],
  93:[tech('tyErode','type'),tech('vcols','inkBleed','none','hazeOut','breathe')],
  94:[tech('wave','fadeStagger'),tech('vcols','strokeDraw','none','tyUnderSink')],
  95:[tech('vcols','brushReveal'),tech('tyLineFocus','tyRetype','none','backspace')],
  96:[tech('mixed','inkDrop'),tech('wave','fadeStagger','none','dissolve')],
  97:[tech('tyBaseline','tyLineWipe','none','eraserOut')],
  98:[tech('arcTop','strokeDraw'),tech('tyFullTrack','trackIn','none','undraw')],
  99:[tech('center','tyLineWipe'),tech('vcols','brushReveal','none','hazeOut')],
  100:[tech('staircase','riseMask'),tech('tyKeySplit','tyKeyFirst','none','tyKeyLast')],
  101:[tech('vcols','inkDrop','none','melt')],
  102:[tech('vcols','fadeStagger'),tech('center','tyBracketOpen','bracketsQuote','dissolve')],
  103:[tech('orbit','resolve'),tech('tyFullTrack','trackIn','none','tyToDot')],
  104:[tech('center','trackOut','knWordScale'),tech('mixed','cut')],
  105:[tech('vcols','riseMask'),tech('tyKeySplit','cut','none','shatterLite')],
  106:[tech('tyFullTrack','trackIn')],
  107:[tech('tyFullTrack','tyLineWipe'),tech('center'),tech('center','slice','cutShift')],
  108:[tech('center','printRegister','tall')],
  109:[tech('tyFullTrack'),tech('depthStack','cut')],
  110:[tech('mixed'),tech('perspective','cut')],
  111:[tech('center','cut','outlineFill'),tech('tyErode','cut','none','shredOut')],
  112:[tech('tyFullTrack'),tech('tyScaleSteps','tyKeyFirst','none','shatterLite')],
  113:[tech('vcols','dropMask','tyHollowKey')],
  114:[tech('mixed','knPushIn'),tech('knFlowSnap','cut','none','shredOut')],
  115:[tech('tyFullTrack','trackIn')],
  116:[tech('arcTop','strokeDraw'),tech('mixed','tyUnderLift','emphasisDots')],
  117:[tech('center','cut','tall')],
  126:[tech('depthStack','cut','none','shatterLite')],
};
const splits={
  2:'数え事が/孕んだ熱',3:'どこに送る/あてもなく',8:'黒い鎖鎌が/ついてきている',
  34:'コレクションに/キスして',82:'垂れ流した血の/匂いが立ちこめる',92:'死んだ変数で/繰り返す',93:'数え事が/孕んだ熱',
  94:'どこに送る/あても無く',95:'あわれな独り言を/記している',103:'色をした星に/問いかけている',
  114:'叫んだ音は/既に列を成さないで',116:'腐りきった三日月が/笑っている',
};
// Repetition gets a progression, with a stable word order on every half-second hit.
const bursts=[
  [9, ['center','tyFullTrack','center','mixed','tyErode','vcols','tyErode','depthStack']],
  [23,['center','tyFullTrack','depthStack','perspective','center','depthStack','perspective','mixed']],
  [37,['vcols','vcols','center','vcols','vcols','mixed','vcols','vcols']],
  [50,['center','arcTop','mixed','orbit','center','arcTop','orbit','mixed']],
  [71,['mixed','center','vcols','center','depthStack','vcols','mixed']],
  [83,['tyFullTrack','mixed','orbit','arcTop','orbit','center','arcTop','orbit']],
  [118,['mixed','depthStack','perspective','tyFullTrack','depthStack','mixed','perspective','depthStack']],
];
const repeats=new Map();
for(const [first,layouts] of bursts)layouts.forEach((layout,step)=>{
  repeats.set(first+step,{first,step,star:first===50||first===83});
  let treat='none';
  if(first===9)treat=['none','none','tyHollowKey','cutShift','none','outlineFill','strike','none'][step];
  if(first===37&&step===2)treat='bracketsQuote';
  if(first===71&&step===3)treat='emphasisDots';
  const exit=first===9?['cut','tyStrike','cut','cut','cut','tyStrike','cut','eraserOut'][step]:'cut';
  score[first+step]=[tech(layout,'cut',treat,exit)];
});

export function applyV49Direction(direction){
  const lines=direction.lines.map(d=>{
    const n=+d.id.slice(1), parts=score[n];
    if(!parts)throw Error('V49 missing direction '+d.id);
    const cutTech=Object.fromEntries(parts.map((part,i)=>[i,part]));
    const cutTime=n===107?{1:heatIn-d.time,2:heatOut-d.time}:undefined;
    return {...d,...parts[0],plan:'indigo',layer:'front',cam:'push',decor:[],
      break:parts.length>1?splits[n]||d.break:undefined,cuts:parts.length,cutTech,cutTime};
  });
  const plans={indigo:{style:'specimen',schemes:[0],colors:{...night,enabled:true,accentOn:true},
    fx:{motion:.66,glitch:.14,chroma:0,decor:0,density:.5,texture:.28,flash:false,koma:0,hud:'off'}}};
  return {...direction,plans,lines};
}

const eyeRows=new Set(['center','mixed','tyFullTrack','wave']);
const wideRows=new Set(['center','mixed','tyFullTrack','wave','depthStack','perspective']);
const kinetic=new Set(['wave','perspective','depthStack','knFlowSnap','orbit']);
const hotGlyphs={1:'変',2:'熱',5:'撃',6:'血',8:'鎌',17:'無',18:'喉',19:'音',21:'月',33:'火',34:'キス',35:'棺',49:'爆',58:'見',59:'光',60:'鐘',62:'砂',63:'変',64:'熱',65:'瞳',66:'星',68:'塩',70:'値',78:'鳴',81:'海',82:'血',91:'私',92:'変',93:'熱',96:'海',98:'燕',101:'手',102:'瞳',103:'星',104:'愛',105:'殺',108:'現',109:'現',110:'現',111:'実',112:'耐',113:'喉',116:'月',126:'来'};

function styleCut(original,n,variant,plan){
  const J=window.J, cut={...original,params:{...original.params}};
  const rep=repeats.get(n), step=rep?.step||0;
  const title=n===107&&cut.text.includes('熱異常');
  const heavy=(rep&&[9,23,71,118].includes(rep.first)&&step>=4)||(n>=108&&n<=112);
  const font=heavy?'gothic_bold':'mincho_bold';
  let layout=cut.layout;
  if(variant==='strip'&&!eyeRows.has(layout))layout=cut.text.length>10||(rep&&step%2)?'tyFullTrack':'center';
  if(variant==='strip'&&['tyUnderLift','tyLineWipe'].includes(cut.enter))cut.enter='trackIn';
  if(variant==='column'&&wideRows.has(layout)&&!rep?.star&&cut.text.length>=5)layout='vcols';
  if(layout!==cut.layout){
    cut.params=J.LAYOUTS[layout].plan(J.rng(cut.seed),{text:cut.text,n:cut.text.length,W,H,dur:cut.dur},plan.style);
    cut.layout=layout;
  }
  const p=cut.params;
  Object.assign(p,{font,fs:'mincho',fo:'mincho',fontC:'mincho_bold',fontBig:font,fontSmall:'mincho'});
  switch(layout){
    case 'center':
      Object.assign(p,{sub:false,under:false,accent:false,ox:0,oy:0,sx:1,track:title ? .14 : rep?.star ? .18 : .10});
      break;
    case 'vcols': {
      const repeat=rep?.first===37&&step>=3;
      Object.assign(p,{variant:repeat?'repeat':'split',perCol:6,cols:step>5?5:3,side:step===4?'dim':'outline'});
      break;
    }
    case 'ring':Object.assign(p,{center:'word',orient:'tangent',R:.34,speed:n===92?-19:15});break;
    case 'arcTop':Object.assign(p,{span:rep?72+step*5:116,guide:'double',under:'no'});break;
    case 'orbit':Object.assign(p,{variant:'wide',unit:'self',speed:n>=83?-96:72,tilt:n>=83?7:-8});break;
    case 'mixed':Object.assign(p,{rotAmp:2.2,mode:rep?.star||variant==='strip'?'line':'stair',smallK:variant==='strip' ? .72 : .58,accentIdx:-1});break;
    case 'staircase':Object.assign(p,{tread:'none',nums:false,flip:false,dir:n===68?'down':'up'});break;
    case 'perspective':Object.assign(p,{mode:step===2?'side':'floor',guides:false,copies:4,speed:.65});break;
    case 'depthStack':Object.assign(p,{copies:3+Math.floor(step/2),dist:.5,style:'outline',ang:n>=108?-35:-135,sway:false});break;
    case 'wave':Object.assign(p,{trail:2,amp:.065,freq:.88,travel:.11});break;
    case 'tyScaleSteps':Object.assign(p,{dir:'up',labels:false,ratio:1.8});break;
    case 'tyKeySplit':Object.assign(p,{mode:'kanji',rule:false,big:'fill'});break;
    case 'tyFullTrack':Object.assign(p,{caps:false,rule:false});break;
    case 'tyErode':Object.assign(p,{idx:false,mode:n===63||n===93?'grow':'erode'});break;
    case 'tyBaseline':Object.assign(p,{nl:2,key:false,right:false});break;
    case 'tyLineFocus':p.mark='dot';break;
  }
  // Rapid attacks get a full hold. Slow phrases keep the engine's stagger.
  cut.inDur=Math.min(cut.inDur,cut.dur*.235,cut.dur>2 ? .57 : .28);
  cut.outDur=Math.min(cut.outDur,cut.dur*.17,.25);
  cut.stagger=cut.enter==='cut'?0:Math.min(cut.stagger,cut.inDur*.55/Math.max(1,cut.text.length-1));
  if(cut.dur>1.85&&cut.hold==='still'&&['vcols','center'].includes(cut.layout))cut.hold='breathe';
  if(title)cut.text='熱異常';
  const accent=rep?.star?'星':rep?.first===9?'消':rep?.first===71?'背':hotGlyphs[n];
  if(accent||title){
    cut.treatP={base:cut.treat,params:cut.treatP,accent,title};
    cut.treat='v49Ink';
  }
  return {cut,n,title,rep};
}

function boxFor(layout,n,title){
  const eye=layout.mode==='eye', full=title||repeats.get(n)?.star;
  const x=clamp(layout.x??(full||eye?960:443),90,1830),y=clamp(layout.y??(eye?796:490),70,908);
  const w=Math.min(layout.w??(full||eye?1350:648),2*Math.min(x-42,1878-x));
  const h=Math.min(layout.h??(eye?175:730),2*Math.min(y-34,949-y));
  return {x,y,w,h,variant:title?'normal':eye||w/h>4.25?'strip':w/h<.73?'column':'normal'};
}

export function createV49Jizura({shots=[],lines,translations,lineAt,lrc,layer,info,isFinaleLine}){
  const J=window.J,{R,plan}=window.JZ.plans.indigo;
  // A local treatment combines a selected native treatment with a second
  // printing plate. 'special' keeps the part out of the auto-selection pool.
  J.register('treat','v49Ink',{name:'朱版',special:true,apply(env,it,p){
    J.TREAT[p.base].apply(env,it,p.params);
    if(p.title){
      it.echo={n:1,dx:it.size*.026,dy:it.size*.012,a:1,color:env.sc.accent};
    }else if(it.size>=72&&it.fill!==false&&it.color===env.sc.fg&&
      p.base!=='outlineFill'&&p.base!=='tyHollowKey'){
      it.charFns.push((i,g)=>p.accent.includes(g.ch)?{color:env.sc.accent}:null);
    }
  }},'v49');
  const byRow=new Map(), phrases=new Map();
  for(const cut of plan.cuts){
    if(!byRow.has(cut.line))byRow.set(cut.line,[]);
    byRow.get(cut.line).push(cut);
  }
  lines.forEach((line,i)=>{
    const cuts=byRow.get(lrc.lyricRow.get(i));
    if(!cuts?.length)throw Error('JIZURA skipped '+line.id);
    // Millisecond-rounded LRC times must not move a sync point across a 60 Hz frame.
    const bounds=cuts.map((c,k)=>{
      if(k===0)return line.time;
      if(line.id==='L107')return k===1?heatIn:heatOut;
      // Only snap a phrase split when its edit is within five frames.
      // The line onset and the two lines on either side of a gap stay exact.
      let best=c.start,error=5/60;
      for(const {start} of shots){
        const diff=Math.abs(c.start-start);
        if(diff<error&&start-line.time>.30&&line.end-start>.30){best=start;error=diff;}
      }
      return best;
    });
    bounds.push(line.end);
    cuts.forEach((cut,k)=>Object.assign(cut,{start:bounds[k],end:bounds[k+1],dur:bounds[k+1]-bounds[k]}));
    phrases.set(line.id,cuts);
  });
  const sample=document.createElement('canvas');
  sample.width=320;sample.height=180;
  const probe=sample.getContext('2d',{willReadFrequently:true}),cache=new Map();

  // Call the engine's cut renderer directly. Its ordinary frame() clears the
  // host canvas and quantises time before the edit decision. Both are wrong
  // here: we need an independently projected type plane and exact vocal cuts.
  function expose(ctx,style,lt,scale,pale){
    const {cut,title}=style;
    const sc={...plan.style.schemes[0],...(pale?day:night)};
    const env=R.makeEnv(ctx,plan,cut,sc,{pass:'main',layer:'front',lt,ltb:lt,
      t:cut.start+lt,scale,allowFilter:false,step:Math.floor(lt*24),energy:null,beat:null});
    // Strip generated row numbers and timestamps from these editorial layouts.
    if(['arcTop','tyKeySplit','tyBaseline'].includes(cut.layout)){
      const draw=env.draw;
      env.draw=it=>it.size<52?null:draw(it);
      if(cut.layout==='arcTop')env.line=()=>{};
    }
    if(title){
      const bb=R.drawCut(env);
      env.draw({text:'が',font:'mincho_bold',size:91,x:bb.x1+59,y:bb.y1-85,color:sc.fg});
    }else R.drawCut(env);
  }

  // Measure ink at rest (and at both ends of travelling layouts), once per
  // cut, never once per frame. A letter appearing or dissolving must not
  // recenter its whole phrase or cause a zoom during the hold.
  function measure(style){
    const {cut}=style, k=.125;
    probe.clearRect(0,0,320,180);
    probe.save();probe.translate(40,22.5);probe.scale(k,k);
    const phases=kinetic.has(cut.layout)?[.28,.56,.81]:cut.enter==='stamp'?[.23,.6]:[.6];
    for(const phase of phases){
      probe.save();
      if(cut.layout==='tyErode'){
        // The lower echoes accumulate over 0.56 s, even on shorter cuts.
        expose(probe,{...style,cut:{...cut,outDur:0}},Math.max(.59,cut.dur*phase),k,false);
      }else expose(probe,style,cut.dur*phase,k,false);
      probe.restore();
    }
    probe.restore();
    const pixels=probe.getImageData(0,0,320,180).data;
    let l=320,r=0,t=180,b=0;
    for(let y=0;y<180;y++)for(let x=0;x<320;x++)if(pixels[(y*320+x)*4+3]>20){
      l=Math.min(x,l);r=Math.max(x,r);t=Math.min(y,t);b=Math.max(y,b);
    }
    if(l>r||t>b)return {x:W/2,y:H/2,w:W,h:H};
    return {x:((l+r+1)/2-40)/k,y:((t+b+1)/2-22.5)/k,w:(r-l+3)/k,h:(b-t+3)/k};
  }
  function draw(c,t,data,plane='front',layout={}){
    if(plane!=='front')return;
    const line=lineAt(t);
    if(!line)return;
    J.setLang('ja');J.setTypeset(false);
    const n=+line.id.slice(1),original=phrases.get(line.id).find(c=>t<c.end);
    if(!original)return;
    const title=n===107&&original.text.includes('熱異常'), box=boxFor(layout||{},n,title);
    const key=original.index+'/'+box.variant;
    if(!cache.has(key)){
      const style=styleCut(original,n,box.variant,plan);
      style.bounds=measure(style);cache.set(key,style);
    }
    const style=cache.get(key), {cut,bounds,rep}=style;
    const age=t-cut.start, phase=age/cut.dur;
    const pale=!!layout?.pale;
    const impulse=Math.exp(-age*21);
    let size=title ? .94 : rep?.star ? .81+.019*rep.step : rep ? .76+.024*rep.step : .88;
    if(!title)size*=1+.035*phase+(rep ? .07 : .038)*impulse;
    const scale=Math.min(box.w/bounds.w,box.h/bounds.h,title ? 1.16 : rep ? .98 : 1.08)*size;
    const dx=title?0:(n%2?-1:1)*Math.min(23,box.w*.035)*impulse;
    const x0=Math.floor(box.x-box.w/2), y0=Math.floor(box.y-box.h/2);
    const width=Math.ceil(box.w),height=Math.ceil(box.h);
    layer.clearRect(x0,y0,width,height);
    layer.save();
    layer.translate(box.x+dx,box.y);
    layer.scale(scale,scale);
    layer.translate(-bounds.x,-bounds.y);
    const local=title?cut.dur/2:cut.enter==='cut'?age:Math.min(cut.dur,age+.022*(1-clamp(age/cut.inDur)));
    expose(layer,style,local,scale,pale);
    layer.restore();
    c.save();
    const m=c.getTransform();
    c.shadowColor=pale?'#f0eaddeb':'#060a1cf5';
    c.shadowBlur=Math.hypot(m.a,m.b)*(pale?6:10);
    c.drawImage(layer.canvas,x0,y0,width,height,x0,y0,width,height);
    c.restore();
  }
  function subtitle(c,t,data,width=W,height=H){
    const line=lineAt(t),translation=translations.get(line?.id);
    if(!translation?.text)return;
    c.save();
    c.scale(width/W,height/H);
    c.font='500 37px "Noto Sans SC",sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.letterSpacing='3px';c.lineJoin='round';
    const shade=c.createLinearGradient(0,933,0,1080);
    shade.addColorStop(0,'#080b1b00');shade.addColorStop(.5,'#080b1ba0');shade.addColorStop(1,'#080b1b95');
    c.fillStyle=shade;c.fillRect(0,933,W,147);
    c.strokeStyle='#06091daa';c.lineWidth=4;
    c.strokeText(translation.text,960,1005,1710);
    c.fillStyle='#f7f0dd';c.fillText(translation.text,960,1005,1710);
    c.restore();
  }
  return {draw,subtitle,info,lrc:lrc.lrc,finaleReadingAt:t=>isFinaleLine(lineAt(t))};
}
