// Fixed-camera acceptance of the actual V59/V60 line modules, no soundtrack,
// typography, destruction, or camera movement. The only changing geometry is
// the field's internal longitudinal clock.
import fs from 'node:fs';import path from 'node:path';import {chromium} from 'playwright';import {startServer,projectRoot} from './serve.mjs';
const out=path.join(projectRoot,'work','v60-fixed');fs.mkdirSync(out,{recursive:true});
const {server,url}=await startServer();const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
const browser=await chromium.launch({executablePath,headless:true,args:['--mute-audio','--enable-webgl','--ignore-gpu-blocklist']});const errors=[];
try{
 const p=await browser.newPage();p.on('pageerror',er=>{errors.push(er.message);console.error(er.message)});p.on('console',m=>{if(/shader error|VALIDATE_STATUS/i.test(m.text()))errors.push(m.text())});
 await p.route('**/audio/song.m4a',route=>route.abort());await p.goto(url+'/?v=60&export=1&at=2',{timeout:180000,waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.MV_READY,null,{timeout:180000});
 const init=await p.evaluate(async()=>{
  const T=await import('three'),{createDepthField:old}=await import('/src/v59_depthfield.mjs'),{createDepthField:flow}=await import('/src/v60_depthfield.mjs');
  const w=540,h=304,renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(w,h,false);renderer.setPixelRatio(1);
  const origin=new T.Vector3(),camera=new T.PerspectiveCamera(54,w/h,.05,250);camera.position.set(0,0,63);camera.lookAt(origin);camera.updateMatrixWorld();camera.updateProjectionMatrix();
  const state=[old,flow].map(factory=>{
   const scene=new T.Scene();scene.background=new T.Color('#100d1a');const a=factory(scene),b=factory(scene,{optical:true});
   const core=new T.Mesh(new T.SphereGeometry(6.2,32,24),new T.MeshBasicMaterial({color:'#08060c'}));scene.add(core);
   const rim=new T.Mesh(new T.RingGeometry(6.19,6.28,112),new T.MeshBasicMaterial({color:'#7462a4',side:T.DoubleSide}));rim.position.z=.014;rim.renderOrder=5;scene.add(rim);
   return {scene,a,b,prev:null};
  });
  const temp=document.createElement('canvas'),ctx=temp.getContext('2d',{willReadFrequently:true});temp.width=w;temp.height=h;
  const board=document.createElement('canvas'),bc=board.getContext('2d');board.width=w*2;board.height=h+38;
  window.renderFixedV60=(i)=>{
   const t=i/24,metrics=[];bc.fillStyle='#110e19';bc.fillRect(0,0,board.width,board.height);bc.fillStyle='#eee8f5';bc.font='17px Arial';bc.fillText('V59  /  FIXED CAMERA',16,25);bc.fillText('V60  /  FLOWING HEAD & TAIL',w+16,25);
   for(let v=0;v<state.length;v++){
    const S=state[v],opts={origin,radius:6.2,legacyProgress:.68,legacyAge:t,strength:1,time:200+t};
    S.a.update(camera,opts);S.b.update(camera,opts);renderer.render(S.scene,camera);
    ctx.drawImage(renderer.domElement,0,0);const data=ctx.getImageData(0,0,w,h).data;let count=0,n=0,mean=0;
    if(S.prev)for(let j=0;j<data.length;j+=4){let x=(j/4)%w,y=Math.floor(j/4/w);if((x-w/2)**2+(y-h/2)**2<24**2)continue;const d=(Math.abs(data[j]-S.prev[j])+Math.abs(data[j+1]-S.prev[j+1])+Math.abs(data[j+2]-S.prev[j+2]))/3;mean+=d;if(d>12)count++;n++;}
    const track=S.b.motionStats?.()??null;metrics.push({fraction:n?count/n:0,mae:n?mean/n:0,track});S.prev=new Uint8ClampedArray(data);
    bc.drawImage(temp,w*v,38);
   }
   return {img:board.toDataURL('image/jpeg',.93).split(',')[1],metrics};
  };
  return {camera:camera.position.toArray(),fov:camera.fov,target:origin.toArray()};
 });
 const frames=[];
 for(let i=0;i<72;i++){const r=await p.evaluate(i=>window.renderFixedV60(i),i);fs.writeFileSync(path.join(out,'frame_'+String(i).padStart(3,'0')+'.jpg'),Buffer.from(r.img,'base64'));frames.push(r.metrics);}
 if(errors.length)throw Error(errors.join('\n'));
 const mean=(vals)=>vals.reduce((a,b)=>a+b,0)/vals.length;
 const old=mean(frames.slice(1).map(f=>f[0].fraction)),newer=mean(frames.slice(1).map(f=>f[1].fraction));
 const endpoints=frames[0][1].track.heads,subsequent=frames[1][1].track.heads;
 const matched=endpoints.map(a=>[a,subsequent.find(b=>b.id===a.id)]).filter(p=>p[1]).map(([a,b])=>({id:a.id,dHead:b.head-a.head,dTail:b.tail-a.tail}));
 const changed=matched.filter(x=>Math.abs(x.dHead)>.002&&Math.abs(x.dTail)>.002).length;
 console.log({init,old,newer,changed,matched});fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify({init,old,newer,changed,matched,frames},null,2));
 if(newer<.025||changed<2)throw Error('Fixed-view flow or packet endpoints did not change sufficiently');
}finally{await browser.close();server.close();}
