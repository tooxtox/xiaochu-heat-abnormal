// Silent visual regression capture for the V55 subjective edit. Run from repository root.
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
import {startServer,projectRoot} from './serve.mjs';
const motion=process.argv.includes('--motion'),out=path.join(projectRoot,'work','v55');
fs.mkdirSync(out,{recursive:true});
const {server,url}=await startServer();
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
const browser=await chromium.launch({executablePath,headless:true,args:['--mute-audio','--enable-webgl','--ignore-gpu-blocklist']});
const moments=[6.55,9.1,25.84,55.74,57.90,58.40,58.62,59.05,61.35,66.53,94.58,131.83,155.35,191.72,214.87,217.24,218.74,218.91,219.15,221.8,234.03];
const tests=[];
try{
 for(const ver of motion?[55]:[54,55]){
  const page=await browser.newPage();let errors=[];
  page.on('pageerror',er=>{errors.push(er.message);console.error('PAGE',er.message)});
  page.on('console',m=>{if(/shader error|VALIDATE_STATUS|THREE.WebGLProgram: Shader Error/i.test(m.text())){errors.push(m.text());console.error('GL',m.text())}});
  await page.route('**/audio/song.m4a',route=>route.abort());
  await page.goto(url+'/?v='+ver+'&export=1&at=2',{timeout:180000,waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.MV_READY,null,{timeout:180000});
  const frames=motion?Array.from({length:74},(_,i)=>216.55+i/18):moments;
  for(let i=0;i<frames.length;i++){
   const t=frames[i],file=motion?'film_'+String(i).padStart(3,'0')+'.jpg':'v'+ver+'_'+t.toFixed(2)+'.jpg';
   const {jpg,range}=await page.evaluate(async t=>{
    await window.renderAt(t,{width:640,height:360});const c=document.querySelector('#film'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let low=255,high=0;for(let j=0;j<d.length;j+=212){let v=(d[j]+d[j+1]+d[j+2])/3;low=Math.min(low,v);high=Math.max(high,v)}
    return {jpg:c.toDataURL('image/jpeg',.91).split(',')[1],range:high-low};
   },t);
   if(range<8) throw Error('Blank sample '+ver+' '+t);
   fs.writeFileSync(path.join(out,file),Buffer.from(jpg,'base64'));tests.push({ver,t,file,range});if(!motion||i%10===0)console.log(file,Math.round(range));
  }
  await page.close();if(errors.length)throw Error(errors.join('\n'));
 }
 fs.writeFileSync(path.join(out,motion?'motion.json':'stills.json'),JSON.stringify(tests,null,2));
}finally{await browser.close();server.close()}
