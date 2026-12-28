// Group actual captured frames by time, preserving the scene and camera information.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createCanvas,loadImage} from '@napi-rs/canvas';
const [folder,x=5,y=5,w=288,stride=1,offset=0]=process.argv.slice(2);
const dir=join('work','v62',folder),rows=JSON.parse(readFileSync(join(dir,'frames.json'),'utf8'));
const width=Number(w),height=Math.round(width*9/16),cols=+x,lines=+y;
const canvas=createCanvas(cols*(width+2),lines*(height+2)),c=canvas.getContext('2d');
let n=0,sheet=0;
const draw=()=>{writeFileSync(join(dir,'sheet'+String(++sheet).padStart(2,'0')+'.jpg'),canvas.toBuffer('image/jpeg',92))};
for(let k=+offset;k<rows.length;k+=+stride){
 const {file,t,stage}=rows[k];
 const xx=n%cols*(width+2),yy=Math.floor(n/cols)*(height+2);
 if(n===0){c.fillStyle='#151515';c.fillRect(0,0,canvas.width,canvas.height)}
 c.drawImage(await loadImage(join(dir,file)),xx,yy,width,height);
 c.font='bold 13px Consolas';c.fillStyle='#000c';c.fillRect(xx,yy,stage?115:81,16);c.fillStyle='#fff6d3';
 const tag=stage?(stage.pov!=null?'p'+stage.pov:(stage.outside?'w':'r')+stage.id):'';
 c.fillText(t.toFixed(2)+' '+tag+' #'+k,xx+3,yy+12);
 if(++n===cols*lines){draw();n=0}
}
if(n)draw();
console.log(folder,rows.length,sheet+' sheets');
