import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright';import {startServer,projectRoot} from './serve.mjs';
const {server,url}=await startServer();
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
const browser=await chromium.launch({executablePath,headless:true,args:['--mute-audio','--enable-webgl','--ignore-gpu-blocklist']});
try{const p=await browser.newPage();p.on('pageerror',e=>console.log(e.message));p.on('console',m=>{if(/shader error|VALIDATE_STATUS/i.test(m.text()))console.log(m.text())});
await p.route('**/audio/song.m4a',r=>r.abort());await p.goto(url+'/?v=59&export=1&at=2',{timeout:180000,waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.MV_READY,null,{timeout:180000});
const runs=await p.evaluate(async()=>{
 const {shotAt}=await import('/src/film.mjs'),{montage54}=await import('/src/v54_edit.mjs'),{witnessAt}=await import('/src/v55_subjective.mjs'),data=window.MVData;
 const runs=[];let cur=null;
 for(let f=0;f<Math.floor(data.config.duration*60);f++){
  const t=f/60,w=witnessAt(t),shot=shotAt(t,data),m=montage54(data,shot,t);
  const type=w?'pov':m?.style.endsWith('-city')?'legacy:'+m.style:'none';
  if(type!==cur?.type){if(cur)runs.push(cur);cur={type,start:t,end:t,id:shot.id};}else cur.end=t;
 }
 if(cur)runs.push(cur);return runs.filter(x=>x.type!=='none');
});
const folder=path.join(projectRoot,'work','v59');fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'runs.json'),JSON.stringify(runs,null,2));
console.log(runs);
}finally{await browser.close();server.close()}
