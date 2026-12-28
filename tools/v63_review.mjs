// Verify real browser output against V45, not just version booleans.
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {startServer,projectRoot} from './serve.mjs';
const out=join(projectRoot,'work','v63','qa');mkdirSync(out,{recursive:true});
const {url,server}=await startServer();
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
const errors=[],res={};
const browser=await chromium.launch({headless:true,executablePath,args:['--mute-audio','--enable-gpu','--use-angle=vulkan','--disable-accelerated-2d-canvas']});
try{
 for(const version of [45,62,63]){
  const page=await browser.newPage({viewport:{width:960,height:600}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(/GL_INVALID|Shader Error|context lost/i.test(e.text()))errors.push(e.text())});
  await page.goto(url+'/?export=1&at=.1&v='+version,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.MV_READY,null,{timeout:120000});
  const a=res[version]={};
  if(version!==62){
   a.type=await page.evaluate(async()=>{
    const d=MVData,r=MVResources,layer=document.createElement('canvas');layer.width=480;layer.height=270;
    const ctx=layer.getContext('2d',{willReadFrequently:true});
    const seek=d.lyrics.lines.flatMap(l=>[l.time+(l.end-l.time)*.27,l.time+(l.end-l.time)*.74]);
    seek.push(24.91,27.42,63.1,106.33,189.32,211.19,214.05,214.43,218.98,231.35);
    const hashes=[];
    for(const t of seek){
     // Keep independent pixels for back/front/translated strip. A transparent
     // layer can't be mistaken for an unpainted layer from a covered scene.
     const row=[];
     for(const p of ['back','front','sub']){
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,480,270);ctx.scale(.25,.25);
      if(p==='sub')r.jizuraSubtitle(ctx,t,d,480,270,null);else r.jizuraDraw(ctx,t,d,p,null,null);
      const px=ctx.getImageData(0,0,480,270).data;
      row.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',px)),x=>x.toString(16).padStart(2,'0')).join(''));
     }
     hashes.push(row);
    }
    return {lines:d.lyrics.lines.length,samples:seek.length,hashes};
   });
   console.log('type',version,a.type.samples);
  }
  if(version>=62){
   a.scene=await page.evaluate(async v=>{
    const d=MVData,r=MVResources,cv=document.querySelector('#film');
    const saved=[r.jizuraDraw,r.jizuraSubtitle],rows=[];
    r.jizuraDraw=()=>{};r.jizuraSubtitle=()=>{};
    try{
     for(const t of [6.61,17.1,26.12,49.3,58.5,72.4,94.31,101.9,117.1,134.73,149.61,155.15,176.7,190.1,202.46,210.9,219.10,226.8,234.7]){
      await window.renderAt(t,{width:480,height:270});
      const x=cv.getContext('2d').getImageData(0,0,480,270).data;
      const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',x)),i=>i.toString(16).padStart(2,'0')).join('');
      let sum=0,sum2=0;for(let n=0;n<x.length;n+=16){const l=(x[n]+x[n+1]+x[n+2])/3;sum+=l;sum2+=l*l}
      const count=x.length/16;rows.push({t,sha,avg:sum/count,std:Math.sqrt(sum2/count-(sum/count)**2)});
     }
    }finally{[r.jizuraDraw,r.jizuraSubtitle]=saved}
    return rows;
   },version);
   console.log('scene',version,a.scene.length);
  }
  await page.close();
 }
 const a=res[45].type,b=res[63].type,issues=[];
 a.hashes.forEach((r,i)=>r.forEach((h,j)=>{if(h!==b.hashes[i][j])issues.push([i,j])}));
 const comparison=res[62].scene.map((p,i)=>({t:p.t,changed:p.sha!==res[63].scene[i].sha,std63:res[63].scene[i].std}));
 const summary={lyrics:a.lines,times:a.samples,layerComparisons:3*a.samples,mismatches:issues,scenes:comparison,errors};
 writeFileSync(join(out,'checks.json'),JSON.stringify(summary,null,2));
 console.log(JSON.stringify(summary));
 if(issues.length||errors.length||comparison.some(p=>p.std63<1))process.exitCode=1;
}finally{await browser.close();server.close()}
