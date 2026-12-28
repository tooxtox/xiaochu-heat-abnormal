// Inspect the actual player and the exact CPU Canvas + WebGL path used for the master.
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {startServer,projectRoot} from './serve.mjs';

const arg=(k,def='')=>process.argv.find(v=>v.startsWith('--'+k+'='))?.split('=')[1]??def;
const versions=arg('v','61').split(',').map(Number), width=Number(arg('width',960));
const sceneSamples=[.25,4.5,8.7,11.1,16,24.6,25.8,28,30.5,37,42.5,46.04,47.8,53.6,57.5,58.65,60,62.6,65.8,66.64,67.3,69.2,70.86,74.06,81,86,89,95.5,101.5,106,112.3,114,118.7,120.5,124.67,128.97,132.5,140,147,155.8,156.76,158.6,166.25,172.5,180.7,187.6,190.8,192.17,196.23,198.17,200.4,202.13,204.2,206.92,208.9,210.18,212.4,213.4,214.43,215,215.55,216.13,216.8,218.15,218.73,218.98,219.13,219.54,220.17,221.3,222.01,222.75,223.25,225.34,226.1,228,230.12,231.2,232.4,233.9,236.23,239.2];
const [start,n,step=1]=arg('range').split(',').map(Number);
const spans=arg('spans').split(',').filter(Boolean).map(v=>v.split('-').map(Number));
const frames=spans.length?spans.flatMap(([a,b])=>Array.from({length:Math.ceil(b*60)-Math.ceil(a*60)},(_,i)=>(Math.ceil(a*60)+i)/60)):arg('range')?Array.from({length:n},(_,i)=>(Math.round(start*60)+i*step)/60):arg('times')?arg('times').split(',').map(Number):sceneSamples;
const study=arg('study'),plates=study==='plates'||study==='depth';
const out=join(projectRoot,'work',study||versions.includes(62)?'v62':'v61',arg('dir','stills'));
mkdirSync(out,{recursive:true});
const {url,server}=await startServer();
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath,args:['--mute-audio','--enable-gpu','--disable-accelerated-2d-canvas','--force-high-performance-gpu','--use-angle='+arg('angle','vulkan')]});
 const report=[];
 for(const version of versions){
  const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
  page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID|context lost/i.test(m.text())){errors.push(m.text());console.log(m.text())}});
  await page.route('**/audio/song.m4a',r=>r.abort());
  const probe=study?await import('./v62_study.mjs'):null;
  if(probe)await probe.studyPage(page,plates,study==='depth');
  await page.goto(url+'/?export=1&v='+version+'&at=0.1',{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.MV_READY||/脚本错误|加载失败/.test(document.querySelector('#status').textContent),null,{timeout:120000});
  if(errors.length)throw Error(errors.join('\n'));
  const ready=await page.evaluate(({version,ink,fx})=>{
    if(!window.MVData['v'+version])throw Error('Edition '+version+' missing');
    if(!ink){window.MVResources.jizuraDraw=null;window.MVResources.jizuraSubtitle=null}
    if(!fx)document.querySelector('#glitchEnabled').click();
    window.MVData.v45Export=true;
    return {version,gpu:window.v45GPU,lyrics:MVData.lyrics.lines.length};
  },{version,ink:arg('type','1')!=='0',fx:arg('fx','1')!=='0'});
  console.log(ready);
  if(probe){
   const log=await probe.trace(page);
   writeFileSync(join(out,'trace'+version+'.json'),JSON.stringify(log,null,2));
   console.log('Hand cuts',log.handFrames,'frames',log.hands);
   if(study==='trace'){await page.close();continue;}
  }
  const then=Date.now();
  for(let i=0;i<frames.length;i++){
   const t=frames[i],file='v'+version+'_'+String(i).padStart(4,'0')+'.jpg';
   const res=await page.evaluate(async ({t,width})=>{
    window.V58_STRUCTURE=null;window.V59_INK_KIND=null;window.V59_INK_SEGMENTS=0;
    window.V61_THERMAL=null;window._pose=null;
    await window.renderAt(t,{width,height:width*9/16});
    const c=document.querySelector('#film');
    return {clearance:window._clearance?.(c),frame:c.toDataURL('image/jpeg',.95).split(',')[1],struct:window.V58_STRUCTURE,pose:window._pose,stage:window._stage,
     ink:window.V59_INK_KIND,segments:window.V59_INK_SEGMENTS,thermal:window.V61_THERMAL};
   },{t,width});
   if(errors.length)throw Error(errors.join('\n'));
   const {frame,...stats}=res;
   writeFileSync(join(out,file),Buffer.from(frame,'base64'));
   report.push({file,version,t,...stats});
   if(i%24===0||i===frames.length-1)console.log(file,t.toFixed(3),((Date.now()-then)/(i+1)).toFixed(1)+' ms/frame');
  }
  await page.close();
 }
 writeFileSync(join(out,'frames.json'),JSON.stringify(report,null,2));
}finally{await browser?.close();server.close()}
