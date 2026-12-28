// Visual and destruction acceptance: normal browser entry, audio blocked.
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
import {startServer,projectRoot} from './serve.mjs';
const harbor=process.argv.includes('--harbor'),motion=harbor||process.argv.includes('--motion'),out=path.join(projectRoot,'work','v56');fs.mkdirSync(out,{recursive:true});
const {server,url}=await startServer();
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
const browser=await chromium.launch({executablePath,headless:true,args:['--mute-audio','--enable-webgl','--ignore-gpu-blocklist']});
const moments=[55.74,57.90,58.46,58.49,58.68,58.97,59.30,60.10,61.35,131.60,132.13,132.65,155.35,156.52,157.12,191.72,216.55,218.60,218.82,218.85,218.88,218.99,219.15,219.33,219.58,220.05,221.50,222.08];
const tests=[];
try{for(const ver of motion?[56]:[55,56]){
 const p=await browser.newPage();let errors=[];
 p.on('pageerror',er=>{errors.push(er.message);console.error('PAGE',er.message)});
 p.on('console',m=>{if(/shader error|VALIDATE_STATUS|THREE.WebGLProgram: Shader Error/i.test(m.text())){errors.push(m.text());console.error('GL',m.text())}});
 await p.route('**/audio/song.m4a',route=>route.abort());
 await p.goto(url+'/?v='+ver+'&export=1&at=2',{timeout:180000,waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.MV_READY,null,{timeout:180000});
 const frames=motion?Array.from({length:harbor?96:112},(_,i)=>(harbor?56.65:216.55)+i/24):moments;
 for(let i=0;i<frames.length;i++){
  const t=frames[i],file=motion?(harbor?'harbor_':'film_')+String(i).padStart(3,'0')+'.jpg':'v'+ver+'_'+t.toFixed(2)+'.jpg';
  const {jpg,range,broken}=await p.evaluate(async t=>{
    await window.renderAt(t,{width:640,height:360});const c=document.querySelector('#film'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let low=255,high=0;for(let j=0;j<d.length;j+=212){let v=(d[j]+d[j+1]+d[j+2])/3;low=Math.min(low,v);high=Math.max(high,v)}
    return {jpg:c.toDataURL('image/jpeg',.91).split(',')[1],range:high-low,broken:window.V56_DAMAGE_COUNT??null};
  },t);
  if(range<8)throw Error('Blank sample '+ver+' '+t);fs.writeFileSync(path.join(out,file),Buffer.from(jpg,'base64'));tests.push({ver,t,file,range,broken});if(!motion||i%10===0)console.log(file,Math.round(range),broken);
 }
 if(errors.length)throw Error(errors.join('\n'));await p.close();
}
 const q=tests.filter(x=>x.ver===56&&(harbor?x.t>=56.65&&x.t<61.35:x.t>=216.55&&x.t<222.08));
 if(!q.some(x=>x.t<(harbor?58.40:218.80)&&x.broken===0)||!q.some(x=>x.t>(harbor?58.95:219.4)&&x.broken>=150))throw Error('V56 props must be intact before pulse and fragmented after');
 fs.writeFileSync(path.join(out,harbor?'harbor.json':motion?'motion.json':'stills.json'),JSON.stringify(tests,null,2));
}finally{await browser.close();server.close()}