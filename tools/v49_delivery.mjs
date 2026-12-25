import {execFileSync} from 'node:child_process';
import {deliver} from './mv_delivery.mjs';

await deliver(49,{
 compare:[1.6,6.75,29.80,54.33,65.27,131.25,155.5,195.47,214.25,217.17],
 frames:[1.6,6.75,29.80,54.33,65.27,95.5,131.25,155.5,195.47,214.25,217.17,239.8],
});

// Continuous 60 fps excerpt, with 0.1 s and 0.35 s sound fades at the edit
// points. Original AAC is stream-copied in both full-length deliveries.
if(process.argv.includes('--excerpt')){
 const file='export/v49/finale.mp4';
 const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-xerror','-nostdin',...args],{windowsHide:true});
 ff('-n','-ss','189','-i','export/LAST-SIGNAL-V49-1080p60.mp4','-t','42.7',
  '-map','0:v','-map','0:a','-vf','scale=1280:720:flags=lanczos',
  '-af','afade=t=in:d=0.1,afade=t=out:st=42.35:d=0.35',
  '-c:v','h264_nvenc','-preset','p6','-rc','vbr','-b:v','4500k','-maxrate','6600k',
  '-bufsize','8M','-profile:v','high','-pix_fmt','yuv420p','-c:a','aac','-b:a','256k',
  '-movflags','+faststart',file);
 ff('-i',file,'-f','null','-');
}
