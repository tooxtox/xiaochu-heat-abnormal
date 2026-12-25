import {execFileSync} from 'node:child_process';
import {writeFileSync,mkdirSync} from 'node:fs';
import {createCanvas,GlobalFonts} from '@napi-rs/canvas';
import {deliver} from './mv_delivery.mjs';
import {projectRoot} from './serve.mjs';

process.chdir(projectRoot);
const master=v=>'export/LAST-SIGNAL-V'+v+'-1080p60.mp4';
const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-xerror','-nostdin',...args],{windowsHide:true});
const fps=60;
const renderOptions=['-c:v','h264_nvenc','-preset','p6','-rc','vbr','-b:v','6400k','-maxrate','8500k',
 '-bufsize','12M','-profile:v','high','-g','120','-pix_fmt','yuv420p','-colorspace','bt709',
 '-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','60000'];
const audio=['-c:a','aac','-b:a','256k','-movflags','+faststart'];
const schedule=[
 [1784,2098,'消去','一道横切，旧版眼睛先于人物入画'],
 [3128,3434,'低空疾走','镜头从电线间冲出，眼神和动作交替切入'],
 [7084,7401,'逆向对切','两格沿相反方向滑动，视线在斜线两侧相遇'],
 [12754,13902,'断层','题字落定，画面逐拍碎开，最后一次眨眼收成地平线'],
];
const out='export/v50/',cache='work/v50/reel/';
mkdirSync(cache,{recursive:true});
function verify(file,frames){
 const metadata=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file],{windowsHide:true}));
 const v=metadata.streams.find(s=>s.codec_type==='video'),a=metadata.streams.find(s=>s.codec_type==='audio');
 if(+v.nb_frames!==frames||v.avg_frame_rate!=='60/1'||!a||+v.start_time!==0||Math.abs(+a.duration-frames/fps)>.035)
  throw Error('Excerpt timing mismatch in '+file);
 ff('-i',file,'-f','null','-');
 console.log(file,frames,'frames');
}
function compareMotion(){
 GlobalFonts.registerFromPath('assets/fonts/NotoSerifJP.ttf','Mincho');
 GlobalFonts.registerFromPath('assets/fonts/NotoSansSC.ttf','SansSC');
 const stamp=f=>[Math.floor(f/3600),Math.floor(f/60)%60,f%60].map(n=>('0'+n).slice(-2)).join(':');
 const video=[],sound=[];
 for(const [index,[start,end,title,note]] of schedule.entries()){
  const n=end-start,duration=n/fps;
  const plate=createCanvas(1920,690),g=plate.getContext('2d');
  g.fillStyle='#10111a';g.fillRect(0,0,1920,690);
  function type(s,x,y,size,color,font='SansSC',align='left'){
   g.font=size+'px '+font;g.fillStyle=color;g.textAlign=align;g.fillText(s,x,y);
  }
  for(let i=0;i<2;i++){
   const x=24+i*944;
   const color=i?'#ff5838':'#98a7c3';
   g.fillStyle=color;g.fillRect(x,24,7,32);
   type(i?'V50　断层':'V49　疾走',x+20,51,28,'#fff2dc');
   type('熱異常　／　小初',x+926,49,21,'#c1bdb8','Mincho','right');
  }
  type('0'+(index+1),25,654,29,'#ff5838','Mincho');
  type(title,88,655,29,'#fff1da');type(note,293,654,25,'#c3c6d1');
  type(stamp(start)+'  —  '+stamp(end),1891,654,21,'#e4dccc','SansSC','right');
  const img=cache+index+'.png',file=cache+index+'.mp4';
  writeFileSync(img,plate.toBuffer('image/png'));
  const input=v=>['-ss',String(start/fps-.00001),'-t',String(duration+.035),'-i',master(v)];
  const graph='[0:v]setpts=PTS-STARTPTS,scale=928:522:flags=lanczos[L];[1:v]setpts=PTS-STARTPTS,scale=928:522:flags=lanczos[R];[2:v][L]overlay=24:76:shortest=1[base];[base][R]overlay=968:76:shortest=1[out]';
  ff('-y',...input(49),...input(50),'-loop','1','-framerate','60','-i',img,
    '-filter_complex',graph,'-map','[out]','-frames:v',String(n),...renderOptions,'-movie_timescale','60000',file);
  video.push("file '"+index+".mp4'");
  sound.push('[1:a]atrim=start='+start/fps+':end='+end/fps+',asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st='+(duration-.06)+':d=0.06[a'+index+']');
 }
 writeFileSync(cache+'segments.txt',video.join('\n')+'\n');
 const mix=sound.join(';')+';'+schedule.map((_,i)=>'[a'+i+']').join('')+'concat=n='+schedule.length+':v=0:a=1[mix]';
 const file=out+'motion.mp4';
 ff('-n','-f','concat','-safe','0','-i',cache+'segments.txt','-i','assets/audio/song.m4a',
  '-filter_complex',mix,'-map','0:v','-map','[mix]','-c:v','copy',...audio,file);
 verify(file,schedule.reduce((sum,[a,b])=>sum+b-a,0));
}
if(!process.argv.includes('--clips-only')){
 await deliver(50,{
  compare:[29.82,53.16,62.55,87.73,119.88,195.8,217.23,229.95,231.15],
  frames:[29.82,40.37,53.16,62.55,87.73,119.88,132.78,195.8,214.25,217.23,229.95,231.15],
 });
}
if(process.argv.includes('--excerpt')){
 const file=out+'finale.mp4';
 ff('-n','-ss','189','-i',master(50),'-t','42.7','-map','0:v','-map','0:a',
  '-af','afade=t=in:d=0.1,afade=t=out:st=42.35:d=0.35',...renderOptions,...audio,file);
 verify(file,2562);
}
if(process.argv.includes('--compare-motion'))compareMotion();
