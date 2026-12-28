// QA instrumentation lives only on the intercepted test page. No runtime debug flags.
import {readFileSync} from 'node:fs';
export async function studyPage(page,plates,depth=false){
 if(depth)await depthView(page);
 const replace=(text,a,b)=>{if(!text.includes(a))throw Error('stale hook '+a);return text.replace(a,b)};
 const getCamera=`window._pose={pos:camera.position.toArray(),dir:camera.getWorldDirection(new T.Vector3()).toArray(),fov:camera.getEffectiveFOV(),near:camera.near,far:camera.far,speed:e.speed};`;
 for(const name of ['v49_film','v60_subjective']){
  let s=readFileSync(new URL('../src/'+name+'.mjs',import.meta.url),'utf8');
  if(name==='v49_film'){
   s=replace(s,'  updateSwallows(scene,camera,e.t,music);','  updateSwallows(scene,camera,e.t,music);'+getCamera);
   s=replace(s,'  if(pov){',`
    window._stage={id,room:e.stage.room,shot:shot.id,mode:shot.mode,n:e.n,pov:pov?.i,outside:e.outside};
    ${plates?`c.save();c.setTransform(w/1920,0,0,h/1080,0,0);
      e.drive=v62?drive62:drive;e.resources=r;e.fracture=false;
      if(pov)witness(c,pov,r,w,h);else stage3d(c,e,music,w,h,data);
      c.restore();return;`:''}
    if(pov){`);
   s+='\nexport {editorial};\n';
  }else{
   s=replace(s,'  renderer.setRenderTarget(rt);',getCamera+'  renderer.setRenderTarget(rt);');
   if(plates)s=replace(s,'  // Small foreground gesture','  return;\n  // Small foreground gesture');
  }
  await page.route('**/src/'+name+'.mjs',r=>r.fulfill({contentType:'application/javascript',body:s}));
 }
}
async function depthView(page){
 for(const [name,main,uv] of [
   ['v49_print','  vec2 uv=pos,v=uv-.5;','pos'],
   ['v61_optics','  vec2 d=(v-center)*aspect61;','v']
 ]){
  const raw=readFileSync(new URL('../src/'+name+'.mjs',import.meta.url),'utf8');
  if(!raw.includes(main))throw Error('Depth test hook changed: '+name);
  const shader=`
   float distance62=distance(space61(${uv}),eye61);
   gl_FragColor=vec4(min(distance62/7.,1.),step(.999998,texture2D(depth61,${uv}).r),min(distance62/140.,1.),1.);
   return;
  `;
  await page.route('**/src/'+name+'.mjs',r=>r.fulfill({contentType:'application/javascript',body:raw.replace(main,shader+main)}));
 }
 await page.addInitScript(()=>{
  window._clearance=canvas=>{
   const w=canvas.width,h=canvas.height,n=w*h;
   const px=canvas.getContext('2d').getImageData(0,0,w,h).data;
   let closest=7,clip=0,sky=0,bottom=0,block=0,center=0,noAlpha=0;
   for(let j=0;j<n;j++){
    const d=px[j*4]*7/255,y=j/w|0;
    if(d<closest)closest=d;
    if(d<.25)clip++;
    if(d<1.03){
     block++;
     if(y>.31*h&&y<.69*h&&j%w>.27*w&&j%w<.73*w)center++;
    }
    if(px[j*4+1]>164){sky++;if(y>=h*.85)bottom++}
    if(px[j*4+3]<254)noAlpha++;
   }
   return {closest,clip:clip/n,sky:sky/n,bottom:bottom/(n*.15),block:block/n,center:center/(.38*.46*n),noAlpha};
  };
 });
}
export async function trace(page){
 return page.evaluate(async()=>{
  const [{editorial},{witnessAt},{shotAt},{castAt},{montage54}]=await Promise.all(
   ['v49_film','v55_subjective','film','v51_edit','v54_edit'].map(k=>import('/src/'+k+'.mjs')));
  const {offering}=await import('/src/v62_cast.mjs');
  const data=window.MVData,runs=[],hands=[],scenes=[];
  function record(arr,f,key){
   const last=arr.at(-1);
   if(last?.key===key&&last.end===f)last.end++;
   else if(key)arr.push({key,start:f,end:f+1});
  }
  for(let f=0;f<Math.ceil(data.config.duration*60);f++){
   const t=f/60,shot=shotAt(t,data),e=editorial(t,data,shot,{onset:0}),pov=witnessAt(t),id=e.stage.segment;
   const cast=castAt(shot,e.rush),montage=montage54(data,shot,t);
   const place=pov?'pov'+pov.i:(e.outside?'world':'room')+id;
   const show=cast.portrait||id===28||cast.fracture;
   const path=pov?pov.lens:montage?.style??e.rush?.insert??(cast.eye&&e.iris?'iris':show?shot.mode:'stage');
   let hand='';
   if(pov){
    const smooth=a=>a<=0?0:a>=1?1:a*a*(3-2*a);
    const brace=data.v62?0:
      (pov.lens==='shelter'||pov.lens==='breach')?smooth((pov.age-.6)/.75)*(1-smooth((pov.hit-.38)/1.13)):0;
    if(brace>.01)hand=place;
   }else if(path.startsWith('hand-'))hand=path;
   else if(path==='hand'&&![1,8,18,21,28,29,34].includes(id)&&![98,99].includes(e.n)&&!(id===15&&t<97.517)){
    if(!data.v62||id===15&&offering(t))hand='actor'+id;
   }
   record(scenes,f,place);
   record(runs,f,[place,shot.id,path,shot.mode,e.n].join('/'));
   record(hands,f,hand);
  }
  return {runs,hands,scenes,handFrames:hands.reduce((n,x)=>n+x.end-x.start,0)};
 });
}
