// Build previews only from decoded frames of the two finished videos.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {projectRoot} from './serve.mjs';

export async function deliver(version,{compare,frames}){
process.chdir(projectRoot);
const base='export/LAST-SIGNAL-V'+version+'-1080p60';
const master=base+'.mp4',previous='export/LAST-SIGNAL-V'+(version-1)+'-1080p60.mp4';
const share=base+'-share.mp4',out='export/v'+version+'/';
mkdirSync(out,{recursive:true});
const cmd=(binary,args)=>execFileSync(binary,args,{windowsHide:true,maxBuffer:16<<20});
const ff=(...args)=>cmd('ffmpeg',['-nostdin','-v','error','-xerror',...args]);
const hashAudio=file=>ff('-i',file,'-map','0:a:0','-c:a','copy','-f','hash','-hash','sha256','-').toString().trim();
const fromDisk=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const hashSource=hashAudio('assets/audio/song.m4a');
const qa=fromDisk(base+'.qa.json');
if(!['encoding','determinism','joinFrames','sourceAudioPackets','firstFrameRetention'].every(k=>qa.checks[k]?.passed))
 throw Error('First verify the complete V'+version+' render.');

async function audit(file){
 const info=JSON.parse(cmd('ffprobe',['-v','error','-show_streams','-of','json',file]));
 const [v,a]=['video','audio'].map(k=>info.streams.find(s=>s.codec_type===k));
 const hash=hashAudio(file);
 if(v.width!==1920||v.height!==1080||v.nb_frames!=='14553'||v.avg_frame_rate!=='60/1'||+v.start_time!==0||
   +a.start_time!==0||Math.abs(+a.duration-242.538333)>.000002||hash!==hashSource)throw Error('Timing, size or AAC mismatch in '+file);
 const digest=createHash('sha256');
 for await(const data of createReadStream(file)) digest.update(data);
 return {file,bytes:statSync(file).size,sha256:digest.digest('hex'),frames:+v.nb_frames,fps:v.avg_frame_rate,
   width:v.width,height:v.height,video:v.codec_name,video_seconds:+v.duration,audio:a.codec_name,
   audio_seconds:+a.duration,audio_start:+a.start_time,aac_packet_hash:hash};
}

async function grab(movie,time,w){
 const f=Math.round(time*60);
 return loadImage(ff('-ss',(f/60).toFixed(6),'-i',movie,'-an','-vf','scale='+w+':-2:flags=lanczos',
   '-frames:v','1','-c:v','png','-f','image2pipe','pipe:1'));
}

async function sheet(name,times,compare){
 const w=compare?640:560,h=w*9/16,cols=compare?2:3,pad=6,bar=compare?28:0;
 const canvas=createCanvas((w+pad)*cols+pad,(h+bar+pad)*Math.ceil(times.length/(compare?1:cols))+pad);
 const g=canvas.getContext('2d');
 g.fillStyle='#11111a';g.fillRect(0,0,canvas.width,canvas.height);
 g.font='bold 15px Consolas';g.fillStyle='#ffeed7';
 for(const [i,t] of times.entries()){
  const top=(compare?i:Math.floor(i/cols))*(h+bar+pad)+pad;
  if(compare){
   const label=String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0');
   g.fillText('V'+(version-1)+'   /   '+label,14,top+19);
   g.fillText('V'+version+'   /   '+label,w+pad+14,top+19);
   g.drawImage(await grab(previous,t,w),pad,top+bar,w,h);
  }
  g.drawImage(await grab(master,t,w),pad+(compare?1:i%cols)*(w+pad),top+bar,w,h);
 }
 writeFileSync(out+name+'.jpg',canvas.toBuffer('image/jpeg',95));
}

if(process.argv.includes('--share')){
 // Use the master, keep the AAC packets, and respect the previous ~200 MB delivery size.
 ff('-n','-i',master,'-map','0:v:0','-map','0:a:0','-c:v','h264_nvenc','-preset','p7',
   '-tune','hq','-rc','vbr','-multipass','fullres','-b:v','6100k','-maxrate','6300k','-bufsize','12M',
   '-rc-lookahead','32','-spatial-aq','1','-aq-strength','7','-profile:v','high','-bf','3','-g','120',
   '-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
   '-movie_timescale','60000','-video_track_timescale','60000','-c:a','copy','-movflags','+faststart',share);
}
const result={original_audio:hashSource,master:await audit(master)};
if(existsSync(share)){
 result.share=await audit(share);
 ff('-i',share,'-map','0:v:0','-map','0:a:0','-f','null','-');
 result.share.decoded=true;
}
if(existsSync(out+'flash.json')){
 const screen=fromDisk(out+'flash.json');
 result.master.decoded=screen.decode_passed;
 result.master.screening={certification:false,frames:screen.decoded_frames,flagged_windows:screen.flagged_windows};
}
writeFileSync(out+'delivery.json',JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
if(existsSync(previous))await sheet('compare',compare,true);
await sheet('frames',frames,false);
ff('-y','-ss','1.60','-i',master,'-frames:v','1','-q:v','1',out+'cover.jpg');
}
