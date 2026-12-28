import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { startServer, projectRoot } from './serve.mjs';
import { currentEdition, editions } from '../src/edition.mjs';

const value = (name, fallback) => process.argv.find(x=>x.startsWith('--'+name+'='))?.slice(name.length+3) ?? fallback;
const port=Number(value('port','4173')), edition=Number(value('v',String(currentEdition)));
const angle=value('angle','vulkan');
if(!Number.isInteger(port)||port<1||port>65535||!editions.includes(edition)||!['vulkan','d3d11','gl'].includes(angle))throw new Error('Invalid --port, --v, or --angle');
const browserPath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&existsSync(p));
const origin='http://127.0.0.1:'+port;
let service=null,browser=null,closing=false;
const cleanup=async()=>{
 if(closing)return;closing=true;
 await browser?.close().catch(()=>{});
 if(service)await new Promise(resolve=>service.server.close(resolve));
};
process.once('SIGINT',()=>cleanup().then(()=>process.exit(0)));
process.once('SIGTERM',()=>cleanup().then(()=>process.exit(0)));
try{
 try{service=await startServer(projectRoot,port);}
 catch(error){
   if(error.code!=='EADDRINUSE')throw error;
   const check=await fetch(origin+'/?v='+edition,{signal:AbortSignal.timeout(5000)});
   if(!check.ok||!(await check.text()).includes('LAST SIGNAL · 导演预览台'))throw Error('Port '+port+' is occupied by another service; choose --port=4174.');
   console.log('Reusing existing MV preview service.');
 }
 const args=['--enable-gpu','--enable-accelerated-2d-canvas','--enable-gpu-rasterization','--force-high-performance-gpu','--use-angle='+angle,'--start-maximized'];
 browser=await chromium.launch({headless:false,...(browserPath?{executablePath:browserPath}:{}),args});
 let disconnected;
 const closed=new Promise(resolve=>{disconnected=resolve;browser.once('disconnected',resolve)});
 const context=await browser.newContext({viewport:null});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',error=>{errors.push(error.message);console.error('Preview error:',error.message)});
 await page.goto(origin+'/?v='+edition,{waitUntil:'domcontentloaded',timeout:120000});
 await page.waitForFunction(()=>window.MV_READY===true,null,{timeout:120000});
 const cdp=await browser.newBrowserCDPSession();
 const {gpu}=await cdp.send('SystemInfo.getInfo'); await cdp.detach();
 const render=await page.evaluate(()=>({gpu:window.v45GPU,edition:document.querySelector('#edition')?.textContent}));
 const status={url:page.url(),edition:render.edition,webglRenderer:render.gpu,devices:gpu.devices.map(d=>d.deviceString),status:gpu.featureStatus,errors};
 console.log('PREVIEW_GPU_READY '+JSON.stringify(status));
 if(!render.gpu||/SwiftShader|Software|Basic Render/i.test(render.gpu))console.warn('WARNING: browser is not using hardware WebGL; try --angle=d3d11.');
 await closed;
}finally{await cleanup()}
