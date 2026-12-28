// Visual and destruction acceptance: normal browser entry, audio blocked.
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
import {startServer,projectRoot} from './serve.mjs';
const earlyMotion=process.argv.includes('--early-motion'),early=earlyMotion||process.argv.includes('--early'),hd=process.argv.includes('--hd'),hall=process.argv.includes('--hall'),harbor=process.argv.includes('--harbor'),motion=earlyMotion||hall||harbor||process.argv.includes('--motion'),out=path.join(projectRoot,'work',early?'v58-early':hd?'v58-hd':'v58');fs.mkdirSync(out,{recursive:true});
const {server,url}=await startServer();
const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
const browser=await chromium.launch({executablePath,headless:true,args:['--mute-audio','--enable-webgl','--ignore-gpu-blocklist']});
const moments=[8.58,25.62,55.74,57.90,58.46,58.49,58.68,58.97,59.30,60.10,61.35,131.60,132.13,132.65,154.55,155.35,156.52,157.12,191.72,216.55,217.67,218.60,218.82,218.85,218.88,218.99,219.15,219.33,219.58,220.05,220.55,221.25,221.50,222.08];
const tests=[];
try{for(const ver of motion?[58]:[57,58]){
 const p=await browser.newPage();let errors=[];
 p.on('pageerror',er=>{errors.push(er.message);console.error('PAGE',er.message)});
 p.on('console',m=>{if(/shader error|VALIDATE_STATUS|THREE.WebGLProgram: Shader Error/i.test(m.text())){errors.push(m.text());console.error('GL',m.text())}});
 await p.route('**/audio/song.m4a',route=>route.abort());
 await p.goto(url+'/?v='+ver+'&export=1&at=2',{timeout:180000,waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.MV_READY,null,{timeout:180000});
 const frames=motion?Array.from({length:earlyMotion?84:hall||harbor?96:130},(_,i)=>(earlyMotion?64.98:hall?154.5:harbor?56.65:216.55)+i/24):early?[65.35,66.45,66.72,67.2,67.7,68.36]:hd?[218.60,219.33,219.58,220.05,220.55,221.50]:moments;
 for(let i=0;i<frames.length;i++){
  const t=frames[i],file=motion?(hall?'hall_':harbor?'harbor_':'film_')+String(i).padStart(3,'0')+'.jpg':'v'+ver+'_'+t.toFixed(2)+'.jpg';
  const {jpg,range,broken,detail,struct}=await p.evaluate(async ({t,hd})=>{
    await window.renderAt(t,{width:hd?1280:640,height:hd?720:360});const c=document.querySelector('#film'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let low=255,high=0;for(let j=0;j<d.length;j+=212){let v=(d[j]+d[j+1]+d[j+2])/3;low=Math.min(low,v);high=Math.max(high,v)}
    return {jpg:c.toDataURL('image/jpeg',.91).split(',')[1],range:high-low,broken:window.V56_DAMAGE_COUNT??null,detail:window.V57_DETAIL_COUNT??null,struct:window.V58_STRUCTURE??null};
  },{t,hd});
  if(range<8)throw Error('Blank sample '+ver+' '+t);fs.writeFileSync(path.join(out,file),Buffer.from(jpg,'base64'));tests.push({ver,t,file,range,broken,detail,struct});if(!motion||i%10===0)console.log(file,Math.round(range),broken,struct?.sections??null,struct?.detached??null);
 }
 if(ver===58&&!tests.some(x=>x.detail?.every(n=>n>1000)))throw Error('V58 details missing');if(errors.length)throw Error(errors.join('\n'));await p.close();
}
 const q=tests.filter(x=>x.ver===58&&(hall?x.t>=154.5&&x.t<159.45:harbor?x.t>=56.65&&x.t<61.35:x.t>=216.55&&x.t<222.08));
 if(!early&&!hd&&(!q.some(x=>x.t<(hall?156.35:harbor?58.40:218.80)&&x.broken===0)||!q.some(x=>x.t>(hall?156.95:harbor?58.95:219.4)&&x.broken>=150)))throw Error('V58 props must be intact before pulse and fragmented after');
 if(earlyMotion&&(!tests.some(x=>x.t<66.52&&x.struct?.detached===0)||!tests.some(x=>x.t>67&&x.struct?.detached>1000)))throw Error('Early city architecture did not detach');
 if(!hall&&!harbor&&!hd&&!early&&(!q.some(x=>x.t<218.80&&x.struct?.detached===0)||!q.some(x=>x.t>219.6&&x.struct?.sections>=20&&x.struct?.detached>=400)))throw Error('Architecture did not detach');
 fs.writeFileSync(path.join(out,hall?'hall.json':harbor?'harbor.json':motion?'motion.json':'stills.json'),JSON.stringify(tests,null,2));
}finally{await browser.close();server.close()}