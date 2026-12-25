// V50 partial render. Boundaries refer to the 60 Hz V49 master, never the
// share encode. Keep the original H.264 samples in the four unchanged spans.
import {createHash} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync,renameSync} from 'node:fs';
import {join,basename} from 'node:path';
import {projectRoot} from './serve.mjs';
import {verifyJoins} from './check_joins.mjs';

process.chdir(projectRoot);
const args=process.argv.slice(2);
const copyOnly=args.includes('--copy-only');
const only=args.includes('--part')?Number(args[args.indexOf('--part')+1]):null;
const workers=args.includes('--jobs')?Number(args[args.indexOf('--jobs')+1]):3;
if(!Number.isInteger(workers)||workers<1||workers>3||
   args.some((a,i)=>!['--copy-only','--jobs','--part'].includes(a)&&!['--jobs','--part'].includes(args[i-1])))
 throw Error('Usage: node tools/v50_render.mjs [--copy-only] [--jobs 1|2|3] [--part startSeconds]');
const root='work/v50-copy',base='export/LAST-SIGNAL-V49-1080p60.mp4';
const audio='assets/audio/song.m4a',output='export/LAST-SIGNAL-V50-1080p60.mp4';
const fps=60,count=14553,ticks=1000,scale=['-video_track_timescale','60000','-movie_timescale','60000'];
const cut=[0,23,46,69,92,111,136,188,210,233,count/fps];
const parts=cut.slice(0,-1).map((start,i)=>({
 start,offset:Math.round(start*fps),frames:Math.round((cut[i+1]-start)*fps),
 copy:[0,92,136,233].includes(start),
}));
mkdirSync(root,{recursive:true});
const run=(exe,params)=>execFileSync(exe,params,{encoding:'utf8',windowsHide:true,maxBuffer:16<<20});
const ff=(...params)=>run('ffmpeg',['-nostdin','-v','error','-xerror','-y',...params]);
const probe=(file,...params)=>run('ffprobe',['-v','error',...params,file]);
const read=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const write=(file,obj)=>writeFileSync(file,JSON.stringify(obj,null,2));
const qaPath=file=>file.replace(/\.mp4$/,'.qa.json');
const audioHash=file=>ff('-i',file,'-map','0:a:0','-c:a','copy','-f','hash','-hash','sha256','-').trim();
const hash=str=>createHash('sha256').update(str).digest('hex');
function ensure(ok,msg){if(!ok)throw Error(msg)}

// Sample signatures include every packet in decode order. Rebase PTS and DTS
// by the span offset so a one-frame drift is detected even on still images.
function inspect(file,n,config){
 const info=JSON.parse(probe(file,'-show_streams','-show_data_hash','sha256','-of','json'));
 const v=info.streams.find(s=>s.codec_type==='video'),a=info.streams.find(s=>s.codec_type==='audio');
 ensure(v?.codec_name==='h264'&&v.width===1920&&v.height===1080&&v.time_base==='1/60000'&&
   v.start_pts===0&&+v.duration_ts===n*ticks&&+v.nb_frames===n&&v.avg_frame_rate==='60/1'&&
   v.extradata_hash&&(!config||v.extradata_hash===config),'Unexpected codec, timebase or frame count in '+file);
 const rows=probe(file,'-select_streams','v:0','-show_packets','-show_entries','packet=pts,dts,flags,data_hash',
   '-show_data_hash','sha256','-of','csv=p=0').trim().split(/\r?\n/);
 ensure(rows.length===n,'Unexpected H.264 packet count in '+file);
 const seen=new Set();
 const packets=rows.map((row,index)=>{
  const [p,d,flags,sha]=row.split(','),pts=+p/ticks,dts=+d/ticks;
  ensure(Number.isInteger(pts)&&pts>=0&&pts<n&&!seen.has(pts)&&dts===index-2&&sha?.startsWith('SHA256:'),
   'Unexpected timestamp at packet '+index+' in '+file);
  seen.add(pts);
  return {pts,dts,key:flags.includes('K'),sha};
 });
 ensure(packets[0].key&&packets[0].pts===0,'Span must begin on a keyframe in '+file);
 return {v,a,packets};
}
function digest(packets,start,n){
 const h=createHash('sha256');
 for(const {pts,dts,sha} of packets.slice(start,start+n))h.update([pts-start,dts-start,sha].join('/')+'\n');
 return h.digest('hex');
}

const source=inspect(base,count);
const config=source.v.extradata_hash;
const sourceHash=audioHash(audio);
ensure(audioHash(base)===sourceHash,'The V49 master and project audio have different AAC packets');
for(const part of parts.filter(p=>p.copy)){
 const {offset,start,frames}=part;
 const anchor=source.packets[offset];
 ensure(anchor.key&&anchor.pts===offset,'No V49 keyframe at '+start);
 const key=digest(source.packets,offset,frames);
 const file=join(root,'v49-'+start+'-'+key.slice(0,14)+'.mp4');
 if(!existsSync(file))ff('-ss',String(start),'-i',base,'-map','0:v:0','-an','-frames:v',String(frames),'-c:v','copy',...scale,file);
 const copy=inspect(file,frames,config);
 ensure(digest(copy.packets,0,frames)===key,'Copied samples differ at '+start);
 Object.assign(part,{file,key});
 console.log('V49 stream copy verified:',start,'s,',frames,'frames');
}
write(join(root,'copies.json'),parts.filter(p=>p.copy));
if(copyOnly)process.exit(0);

// Resume only outputs from this exact project revision. Source changes during
// a long run invalidate that run but do not delete any earlier work.
const settings=['tools/render.mjs','--v50','--gpu','--angle','vulkan','--nvenc','--jobs','1',
 '--chunk-duration','0','--silent','--encoder-threads','2','--crf','18'];
function fingerprint(){
 const h=createHash('sha256').update(JSON.stringify(settings));
 const files=['index.html','config.json','package-lock.json','tools/render.mjs','tools/serve.mjs','tools/v45_frames.mjs'];
 for(const dir of ['src','jizura/app','data','assets']){
  for(const entry of readdirSync(dir,{recursive:true,withFileTypes:true})){
   if(!entry.isFile())continue;
   if(dir==='data'&&!entry.name.endsWith('.json'))continue;
   files.push(join(entry.parentPath??entry.path,entry.name));
  }
 }
 for(const path of files.sort())h.update(path).update(hash(readFileSync(path)));
 return h.digest('hex');
}
const inputFingerprint=fingerprint();
const dir=join(root,inputFingerprint.slice(0,18));
mkdirSync(dir,{recursive:true});
console.log('V50 cache:',dir);
function launch(part){
 const {start,frames,file}=part;
 return new Promise((resolve,reject)=>{
  const proc=spawn(process.execPath,[...settings,'--start',String(start),'--duration',String((frames-1e-6)/fps),'--output',file],
   {windowsHide:true,stdio:['ignore','pipe','pipe']});
  proc.stdout.on('data',b=>process.stdout.write('['+start+'s] '+b));
  proc.stderr.on('data',b=>process.stderr.write('['+start+'s] '+b));
  proc.on('error',reject);
  proc.on('close',code=>code===0?resolve():reject(Error('Render failed at '+start+'s, code '+code)));
 });
}
function verifyNew(part){
 const {file,frames,start}=part;
 const q=read(qaPath(file));
 ensure(q.start===start&&q.checks.encoding?.passed&&q.checks.encoding.frames===frames&&
  q.checks.determinism?.passed&&q.checks.firstFrameRetention?.passed,'Invalid render report at '+start+'s');
 const video=inspect(file,frames,config);
 const key=digest(video.packets,0,frames);
 return {q,key};
}
async function render(part){
 const {start,frames}=part;
 part.file=join(dir,'v50-'+start+'-'+frames+'.mp4');
 const marker=part.file+'.ok.json';
 if(existsSync(marker)){
  try{
   const check=verifyNew(part);
   if(read(marker).key===check.key){
    Object.assign(part,check);
    console.log('Reusing verified V50 part at',start,'s');
    return;
   }
  }catch(e){console.warn('Invalid cached part, redrawing:',e.message)}
 }
 for(let attempt=0;attempt<2;attempt++){
  try{
   await launch(part);
   Object.assign(part,verifyNew(part));
   write(marker,{inputFingerprint,key:part.key});
   return;
  }catch(e){if(attempt)throw e;console.warn('Retry after',e.message)}
 }
}
const changed=parts.filter(p=>!p.copy).sort((a,b)=>b.frames-a.frames);
const jobs=changed.filter(p=>only===null||only===p.start);
ensure(jobs.length>0,'Expected one of these render start times: '+changed.map(p=>p.start).join(', '));
async function worker(){while(jobs.length)await render(jobs.shift())}
const results=await Promise.allSettled(Array.from({length:workers},worker));
for(const result of results)if(result.status==='rejected')throw result.reason;
ensure(inputFingerprint===fingerprint(),'Project changed while rendering. Run again to refresh the cache.');
if(only!==null)process.exit(0);

// All sources have identical AVC configuration. Disabling concat's automatic
// Annex B repacking preserves the actual compressed payload at each IDR.
const list=join(root,'concat.txt'),pending=join(dir,'assembled.mp4');
writeFileSync(list,parts.map(p=>"file '"+p.file.slice(root.length+1).replaceAll('\\','/')+"'\nduration "+(p.frames/fps).toFixed(9)+'\n').join(''));
ff('-f','concat','-auto_convert','0','-safe','0','-i',list,'-i',audio,'-map','0:v:0','-map','1:a:0',
 '-c','copy',...scale,'-movflags','+faststart',pending);
const {packets,v,a}=inspect(pending,count,config);
for(const p of parts)ensure(digest(packets,p.offset,p.frames)===p.key,'Joined sample mismatch at '+p.start);
const outputHash=audioHash(pending);
ensure(sourceHash===outputHash&&a?.codec_name==='aac'&&+a.start_time===0&&
 Math.abs(+a.duration-242.538333)<.000002,'AAC stream mismatch');
console.log('Checking first/last frame pairs across the joins…');
const joinFrames=verifyJoins(pending,parts.map(p=>p.file));
ensure(joinFrames.passed,'Decoded join mismatch');
joinFrames.movie=basename(output);
const checks={
 encoding:{passed:true,codec:v.codec_name,pixelFormat:v.pix_fmt,width:v.width,height:v.height,fps,frames:count,audioCodec:a.codec_name,duration:+v.duration},
 determinism:{passed:true,scope:'Rerendered spans only',samples:changed.flatMap(p=>p.q.checks.determinism.samples)},
 firstFrameRetention:{passed:true,scope:'Rerendered spans only',chunks:changed.map(p=>({start:p.start,...p.q.checks.firstFrameRetention}))},
 joinFrames,sourceAudioPackets:{passed:true,sourceHash,outputHash},
 videoPackets:{passed:true,frames:count,method:'Every packet SHA-256, PTS and DTS compared in decode order, including copied V49 spans.'},
};
const qa={schemaVersion:1,output:basename(output),engine:'browser',start:0,requestedDuration:+a.duration,encodedDuration:count/fps,
 width:1920,height:1080,fps,expectedFrames:count,withAudio:true,encoder:'h264_nvenc',inputFingerprint,
 source:base,gpu:changed.map(p=>p.q.gpu),checks,
 segments:parts.map(p=>({name:basename(p.file),start:p.start,frames:p.frames,mode:p.copy?'copy-v49':'render-v50',sha256:p.key}))};
write(qaPath(pending),qa);
renameSync(pending,output);
renameSync(qaPath(pending),qaPath(output));
console.log('Saved',output,',',count,'frames, original AAC packets and all joins verified.');
