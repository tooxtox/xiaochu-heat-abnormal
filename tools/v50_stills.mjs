// Review the actual browser compositor at line midpoints, or at custom times.
import {chromium} from 'playwright';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {startServer} from './serve.mjs';

const service=await startServer(),dir='work/v50/stills';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync),args:['--disable-accelerated-2d-canvas','--enable-gpu','--force-high-performance-gpu','--use-angle=vulkan']});
const page=await browser.newPage();
const failed=[];
page.on('pageerror',e=>{console.error(e);failed.push(e.message)});
page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
const lines=JSON.parse(readFileSync('data/lyrics.json','utf8')).lines;
const panels=process.argv.includes('--panels'),broad=process.argv.includes('--all');
const defaults=[1.6,6.75,9,15.5,20.5,26.7,32.55,36.87,43.56,48.55,54.33,59.33,65.27,67.55,69.5,72.85,77.55,81.62,86.74,95.5,101.67,113.45,117.07,120.37,125.53,131.01,133.66,142.4,155.5,175.58,186,190.52,195.47,200.62,207.64,211.46,213,214.25,217.16,222.61,224.6,227.53,230.8,234.53,239.8];
const times=panels?[]:broad?[1.2,...lines.map(l=>(l.time+l.end)/2),93,104,109,134.7,137,146,152,159,165,236.5,240]:process.argv.length>2?process.argv.slice(2).map(Number):defaults;
const w=+(process.env.MV_WIDTH||960),h=w*9/16,tw=broad?314:398,th=Math.round(tw*9/16);
try{
 await page.goto(service.url+'/?v='+(process.env.MV_VERSION||50)+'&export=1&width='+w+'&height='+h,{waitUntil:'load',timeout:90000});
 await page.waitForFunction(()=>window.MV_READY,null,{timeout:90000});
 const edit=await page.evaluate(async()=>{
  const {v44RushAt}=await import('./src/v44_rush.mjs');
  const rush=[];
  for(let i=0;i<14553;i++){
   const cut=v44RushAt(window.MVData,i/60);
   if(cut&&cut.start!==rush.at(-1)?.start)rush.push(cut);
  }
  return {shots:window.MVData.shots.shots,rush};
 });
 writeFileSync('work/v50/cuts.json',JSON.stringify(edit));
 if(panels){
  const {extraPanels}=await import('../src/v50_bands.mjs');
  const old=edit.rush.filter(r=>r.panelCut);
  const flashes=[...extraPanels,...old].sort((a,b)=>a.frame-b.frame);
  for(const q of flashes)times.push((q.frame+4)/60);
  times.push(231,231.12,231.2,231.25);
 }
 const cols=broad?6:4,per=broad?48:24;
 for(let row=0;row<times.length;row+=per){
  const sheet=createCanvas(cols*tw,Math.ceil(Math.min(per,times.length-row)/cols)*(th+21)),ctx=sheet.getContext('2d');
  ctx.fillStyle='#161623';ctx.fillRect(0,0,sheet.width,sheet.height);
  for(const [i,at] of times.slice(row,row+per).entries()){
   const t=Math.round(at*60)/60;
   const frame=await page.evaluate(async({t,w,h})=>{
    await window.renderAt(t,{width:w,height:h});
    return document.querySelector('#film').toDataURL('image/jpeg',.94).split(',')[1];
   },{t,w,h});
   const jpeg=Buffer.from(frame,'base64');
   writeFileSync(dir+'/'+t.toFixed(2)+'.jpg',jpeg);
   const x=(i%cols)*tw,y=Math.floor(i/cols)*(th+21);
   ctx.drawImage(await loadImage(jpeg),x,y,tw-2,th);
   ctx.fillStyle='#ffe4c1';ctx.font='14px Consolas';ctx.fillText(t.toFixed(2)+'  /  '+(lines.find(l=>l.time<=t&&t<l.end)?.id||''),x+6,y+th+15);
  }
  const file='work/v50/'+(panels?'bands':broad?'all':'sample')+Math.floor(row/per)+'.jpg';
  writeFileSync(file,sheet.toBuffer('image/jpeg',93));console.log(file);
 }
 if(failed.length)process.exitCode=1;
}finally{await browser.close();service.server.close();}

