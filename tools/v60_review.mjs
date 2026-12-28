// V60 visual proof, with no audio playback or fetching. The normal preview entry
// and edition selector are used, and no user-owned server is modified.
import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright';import {startServer,projectRoot} from './serve.mjs';
const motionId=process.argv.find(a=>a.startsWith('--motion='))?.split('=')[1],motion=!!motionId,hd=process.argv.includes('--hd');
const rangeMap={early:[64.98,84],climax:[216.55,130],port:[56.65,96],legacy:[126.5,96]};
let range=rangeMap[motionId]??null;
const out=path.join(projectRoot,'work','v60'+(hd?'-hd':''));fs.mkdirSync(out,{recursive:true});
const extra=process.argv.find(a=>a.startsWith('--times='))?.split('=')[1].split(',').map(Number)??[];
const moments=[8.58,25.62,55.74,57.90,58.68,59.30,61.35,65.35,66.45,66.72,67.20,67.70,68.36,131.60,132.13,132.65,155.35,156.52,157.12,191.72,216.55,218.60,218.85,219.15,219.33,219.58,220.05,220.55,221.50,222.08,...extra];
const {server,url}=await startServer();const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
const browser=await chromium.launch({executablePath,headless:true,args:['--mute-audio','--enable-webgl','--ignore-gpu-blocklist']});const tests=[];
try{
 for(const ver of motion?[60]:[59,60]){
  const p=await browser.newPage(),errors=[];
  p.on('pageerror',er=>{errors.push(er.message);console.error('PAGE',er.message)});p.on('console',m=>{if(/shader error|VALIDATE_STATUS|THREE.WebGLProgram: Shader Error/i.test(m.text())){errors.push(m.text());console.error('GL',m.text())}});
  await p.route('**/audio/song.m4a',route=>route.abort());await p.goto(url+'/?v='+ver+'&export=1&at=2',{timeout:180000,waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.MV_READY,null,{timeout:180000});
  const requestedRange=process.argv.find(a=>a.startsWith('--range='))?.split('=')[1]?.split(',').map(Number);if(requestedRange)range=requestedRange;
  const frames=motion?Array.from({length:range[1]},(_,i)=>range[0]+i/24):hd?extra:moments;
  for(let i=0;i<frames.length;i++){
   const t=frames[i],file=motion?motionId+'_'+String(i).padStart(3,'0')+'.jpg':'v'+ver+'_'+t.toFixed(3)+'.jpg';
   const {jpg,span,lines,kind,struct,flow}=await p.evaluate(async ({t,hd})=>{
    window.V59_INK_SEGMENTS=0;window.V59_INK_KIND='none';window.V60_FLOW=null;window.V58_STRUCTURE=null;
    await window.renderAt(t,{width:hd?1280:640,height:hd?720:360});const c=document.querySelector('#film'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let low=255,high=0;for(let j=0;j<d.length;j+=212){let v=(d[j]+d[j+1]+d[j+2])/3;low=Math.min(low,v);high=Math.max(high,v);}
    return {jpg:c.toDataURL('image/jpeg',.92).split(',')[1],span:high-low,lines:window.V59_INK_SEGMENTS,kind:window.V59_INK_KIND,struct:window.V58_STRUCTURE,flow:window.V60_FLOW};
   },{t,hd});
   if(span<8)throw Error('Blank frame '+file);fs.writeFileSync(path.join(out,file),Buffer.from(jpg,'base64'));tests.push({ver,t,file,span,kind,lines,struct,flow});if(!motion||i%12===0)console.log(file,kind,lines,struct?.sections??null);
  }
  if(errors.length)throw Error(errors.join('\n'));await p.close();
 }
 const active=tests.filter(x=>x.ver===60&&x.lines>200);
 if(!tests.some(x=>x.ver===60&&x.flow?.optic?.packets>10))throw Error('No moving line packets');if(!active.length)throw Error('No spatial filaments were drawn');
 if(motionId==='legacy'&&!active.some(x=>x.kind==='legacy'))throw Error('No legacy ink in requested clip');
 if(motionId==='climax'&&!tests.some(x=>x.struct?.detached>2000))throw Error('Structural damage regression');
 fs.writeFileSync(path.join(out,motionId?motionId+'.json':'stills.json'),JSON.stringify(tests,null,2));
}finally{await browser.close();server.close()}
