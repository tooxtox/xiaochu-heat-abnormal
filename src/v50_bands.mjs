// Horizontal cut-ins. The original V44 panel track supplies the exposure,
// key, polarity and bank. These extra anchors answer the repeated vocal lines.
import {smooth,sat,rnd,line} from './v48_print.mjs';
import {glitchToggle} from './glitch.mjs';
const cream='#fff0d7', ink='#100f1c', vermilion='#ff482f';
const pickups=[
 // first frame, frames held, source, paper, centre, direction
 [1784,17,'eyes',false,245,1],[1815,11,'v17Dial',true,701,-1],
 [1998,12,'eyes',true,234,-1],[2023,14,'fear',false,688,1],
 [2418,12,'v17Brace',false,244,-1],[2471,11,'eyes',false,681,1],
 [2651,14,'v16Reach',true,230,1],
 [3748,14,'eyes',false,218,1],[3876,12,'v16Look',true,718,-1],[3989,13,'eyes',true,224,1],
 [7715,14,'eyes',true,722,-1],[7844,12,'v16Look',false,221,1],[7963,13,'eyes',false,710,-1],
 [13758,15,'eyes',false,236,-1],[13787,16,'eyes',true,694,1],
];
export const extraPanels=pickups.map(([frame,length,key,paper,y,dir])=>({frame,length,key,paper,y,dir}));
// Offsets are authored in the 1920 x 1080 master. Stay out of the translated
// subtitle and avoid cutting across the song title or the bird's leading edge.
const track={
 3185:752,3264:755,3303:217,3342:724,4169:206,4906:214,4995:745,5153:733,
 5201:229,5260:761,5369:757,7002:193,7041:223,7149:691,7189:186,7277:200,7326:205,7366:195,
 11664:233,11743:738,11822:704,11890:734,12077:707,12116:223,12156:235,12254:216,
 12362:743,12441:223,12480:759,12520:230,12569:753,12617:205,12677:211,12716:216,
 12755:730,12795:207,12835:195,12913:222,12953:715,12992:221,13030:194,13071:223,
 13140:707,13189:226,13226:716,13268:201,13307:209,13346:711,13385:214,13424:700,
 13465:720,13503:193,13543:219,13582:199,13621:228,13671:198,13710:226,
};
export function panelAt(e){
 const f=e.t*60+1e-6,cut=e.rush,j=cut?.panelCut;
 const q=j?{frame:cut.frame,key:j.kind==='eye-strip'?'eyes':j.pose,
  y:track[cut.frame]??(j.band==='upper'?240:690),paper:j.ink,dir:Math.sign(j.tilt),
  length:Math.min(14,Math.round(cut.duration*60),12835===cut.frame?9:14)}
  :extraPanels.find(p=>p.frame<=f&&f<p.frame+p.length);
 if(!q||f-q.frame>=q.length||f<q.frame||f>=12844&&f<12874)return null;
 const age=f-q.frame;
 const tear=q.frame>=12913?.26+.74*sat((f-12913)/852):0;
 const eclipse=[3748,3989,7715,7963,13787].includes(q.frame);
 return {...q,age,p:age/q.length,tear,eclipse,paired:!eclipse&&q.frame>=5201&&q.frame<13787&&
  (e.iris||q.frame%3!==0||tear>.1)&&![7002,7277,11664,12116,12992,13465,13671].includes(q.frame),drive:Math.exp(-age*.48)};
}

// Normalised eye lines in the supplied drawings. Tight registration matters
// when cutting from the old V45 gaze to a different head angle on a half-beat.
const focus={
 eyes:[.504,.556,.153],fear:[.568,.403,.19],sad:[.583,.397,.21],
 v16Shield:[.587,.288,-.145],v16Look:[.669,.288,.187],v16Reach:[.424,.293,.195],
 v17Brace:[.365,.457,.209],v17Profile:[.71,.334,-.21],v17Dial:[.376,.375,.21],
};
function inked(r,key,paper,cold){
 const id=key+paper+cold,store=r.press50??=new Map();
 if(store.has(id))return store.get(id);
 const src=r[key],w=src.width,h=src.height;
 const plate=r.makeCanvas(w,h),c=plate.getContext('2d',{willReadFrequently:true});
 c.drawImage(src,0,0);
 const im=c.getImageData(0,0,w,h),bytes=im.data;
 const low=cold?[11,21,48]:[23,14,25],mid=cold?[62,105,170]:[174,60,45],high=[255,240,213];
 const solar=cold&&!paper;
 for(let i=0;i<bytes.length;i+=4){
  if(!bytes[i+3])continue;
  const a=bytes[i],b=bytes[i+1],d=bytes[i+2],v=(a*.27+b*.63+d*.1)/255;
  const iris=smooth((a-b-21)/43)*smooth((d-b+5)/42);
  const l=paper?smooth((v-.26)/.39):smooth((v-.13)/.49);
  const h0=paper?smooth((v-.42)/.34):smooth((v-.58)/.37);
  const dot=(i>>2),x=dot%w,y=(dot/w)|0;
  const hatch=paper&&v<.73&&((x+2*y)%6===0)?.15:0;
  for(let k=0;k<3;k++){
   const tone=low[k]+(mid[k]-low[k])*l;
   const pigment=tone+(high[k]-tone)*h0;
   const rgb=paper?pigment*.76+v*61:pigment*.87+bytes[i+k]*.13;
   const base=solar?high[k]-(high[k]-low[k])*smooth((v-.1)/.83):rgb;
   const pupil=solar?[254,141,71]:[225+30*v,29+49*sat((v-.49)*3),27+44*sat((v-.52)*3)];
   bytes[i+k]=(base*(1-iris*.9)+pupil[k]*iris*.9)*(1-hatch);
  }
 }
 c.putImageData(im,0,0);
 if(store.size>=8)store.delete(store.keys().next().value);
 store.set(id,plate);
 return plate;
}
const span=2368,depth=358;
function portrait(c,r,key,q,anchor,height,cold,invert=false){
 const {paper,dir,p,drive}=q;
 const texture=inked(r,key,invert?!paper:paper,cold);
 const [fx,fy,roll]=focus[key];
 const z=height*(1+.092*drive+.052*p);
 const dx=(invert?-dir:dir)*(drive*127+(p-.52)*89);
 c.save();c.translate(anchor+dx,0);c.rotate(roll+(q.tear*.026-dir*.017)*p);
 c.scale(z/texture.height,z/texture.height);
 c.drawImage(texture,-texture.width*fx,-texture.height*fy);c.restore();
 if(key==='eyes'&&q.eclipse){
  // Match the centre of each disk to the original iris in source pixels.
  // The thin crescent closes towards the centre in the final exposure.
  c.save();c.translate(anchor+dx,0);c.rotate(roll+(q.tear*.026-dir*.017)*p);
  c.scale(z/941,z/941);c.translate(-1672*fx,-941*fy);
  for(const [x,y] of [[447,590],[1236,468]]){
   c.save();c.translate(x,y);c.scale(.84,1);
   c.beginPath();c.arc(0,0,137,0,Math.PI*2);c.clip();
   c.translate((q.frame===13787?0:dir*(p-.54)*127),0);
   const radius=53+51*smooth(p);
   c.fillStyle=ink;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.fill();
   c.lineWidth=2.5;c.strokeStyle=cream;c.stroke();
   c.beginPath();c.arc(0,0,radius+12,p*4,p*4+4.48);c.stroke();
   c.restore();
  }
  c.restore();
 }
}
function tapered(c,x,y,u,v,w){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v-w/2);c.lineTo(u,v+w/2);c.fill();
}
function artwork(r,e,q){
 const plate=r.band50??=r.makeCanvas(span,depth);
 const c=plate.getContext('2d'),{frame,key,p,dir,paired,paper,drive}=q;
 const cold=e.heat<.5,eyes=key==='eyes',accent=cold?'#ff5c42':vermilion;
 const onLeft=dir>0;
 c.save();c.translate(span/2,depth/2);
 c.fillStyle=paper?cream:ink;c.fillRect(-span/2,-depth/2,span,depth);
 // The sun behind the face is held still, so the internal counter-pan reads.
 c.fillStyle=paper?ink:accent;
 const centre=paired?-dir*411:dir*235;
 c.beginPath();c.arc(centre,0,315+drive*34,0,Math.PI*2);c.fill();
 for(let i=0;i<112;i++){
  const sign=i%2?1:-1, y=(rnd(i*4+frame)-.5)*depth;
  const len=250+711*rnd(i+67), x=sign*(1195-len+151*p);
  c.fillStyle=paper?i%3?'#4811108c':'#da281a':i%5?'#eee3d773':accent;
  tapered(c,x,y,sign*1200,y*1.19,1+rnd(i+423)**4*7);
 }
 if(!paired){
  portrait(c,r,key,q,eyes?0:centre,eyes?(q.eclipse?1100:1220):1420,cold);
 }else{
  // Two cameras in opposition, separated by a scythe-shaped diagonal cut.
  const joint=dir*(172+35*p-64*drive);
  portrait(c,r,key,q,eyes?-dir*155:centre,eyes?978:1355,cold);
  c.save();c.beginPath();c.moveTo(joint-dir*110,depth/-2);
  c.lineTo(dir*1200,-depth/2);c.lineTo(dir*1200,depth/2);c.lineTo(joint+dir*110,depth/2);c.closePath();c.clip();
  c.fillStyle=accent;c.fillRect(-1200,-180,2400,360);
  const other=eyes?(e.iris?'v17Brace':onLeft?'v16Look':'fear'):'eyes';
  portrait(c,r,other,q,other==='eyes'?dir*53:dir*565,other==='eyes'?1240:1930,cold,true);
  c.restore();
  line(c,joint-dir*110,-depth/2,joint+dir*110,depth/2,ink,28);
  line(c,joint-dir*110,-depth/2,joint+dir*110,depth/2,accent,6);
 }
 for(let i=0;i<49;i++){
  const side=i%2?1:-1,z=rnd(i*17+frame),y=(rnd(i+62)-.5)*depth;
  c.fillStyle=i%6?paper?'#0c12249a':'#fff0ddc9':accent;
  tapered(c,side*(386+z*590+177*p),y,side*1188,y*.94,i%9===0?5.5:1.6);
 }
 c.restore();
 return plate;
}

// The intact print travels as one strip. In the last verse, successive
// pieces keep their own velocities and shear away from that same print.
export function cutIn(c,r,e,q){
 const {frame,age,length,p,dir,drive,tear}=q;
 const plate=artwork(r,e,q),core=e.stage.segment===28;
 const open=smooth((age+.7)/2.18),shut=smooth((length-age)/2.92);
 const release=1-shut,crash=glitchToggle.enabled?tear:0;
 const height=(q.height??(core?169:q.paired?220:239))*(1+drive*.14)*(.37+.63*open)*(.46+.54*shut);
 const bank=dir*(.031+.023*rnd(frame)+crash*.047)*(q.y>650?-.82:1);
 const edge=q.paper?vermilion:cream;
 const split=crash>0?4+Math.floor(crash*6):1;
 c.save();c.translate(960,q.y+dir*(drive*32-release*36));c.rotate(bank);
 c.globalAlpha=.57+.43*open*shut;
 // A matching travelling shutter at either end of the exposure.
 const from=-1120+1840*release,to=1120-1840*(1-open);
 c.beginPath();c.moveTo(dir*(from-46),-350);c.lineTo(dir*(to-46),-350);
 c.lineTo(dir*(to+46),350);c.lineTo(dir*(from+46),350);c.closePath();c.clip();
 const top=-height/2,bottom=height/2;
 for(let j=0;j<split;j++){
  const start=-1080+j*2160/split,end=start+2160/split;
  const f=72*(rnd(frame+j)-.5),g=72*(rnd(frame+j+1)-.5);
  const deformation=crash*(drive*.59+.55*p*p+.57*release+.15);
  c.save();
  c.translate((rnd(j+72)-.5)*166*deformation,(rnd(j*13)-.5)*192*deformation);
  c.translate((start+end)*.5,0);c.rotate((rnd(2*j+514)-.5)*deformation*.39);c.translate(-(start+end)*.5,0);
  if(split>1){
   c.beginPath();c.moveTo(start+f+7*deformation,top-32);c.lineTo(end+g,top-32);
   c.lineTo(end-g,bottom+32);c.lineTo(start-f+7*deformation,bottom+32);c.closePath();c.clip();
  }
  c.fillStyle=ink;c.fillRect(-1124,top-10,2248,height+20);
  c.drawImage(plate,0,(depth-height)/2,span,height,-span/2,top,span,height);
  c.fillStyle=edge;c.fillRect(-1114,top-5,2228,2.8);c.fillRect(-1114,bottom+2,2228,2.8);
  c.fillStyle=vermilion;
  c.fillRect(-963+342*p,top-10,476,5);c.fillRect(440-492*p,bottom+5,648,5);
  if(split>1)line(c,start+f,top-11,start-f,bottom+11,vermilion,4);
  c.restore();
 }
 // Fine bleeds of the same plate outside its keyline, retaining actual pixels.
 for(let i=0;i<(split===1?4:15);i++){
  const w=94+rnd(frame+i)*550,h=1.7+rnd(71+i)*(crash>.35?17:5);
  const x=(rnd(i+12)-.5)*(1920-w)-w/2;
  const y=(i%2?1:-1)*(height*.5+15+rnd(i*17)*(22+crash*88));
  const d=(i%2?-1:1)*(34+drive*111+crash*142);
  c.drawImage(plate,x+span/2,20+rnd(frame+6*i)*289,w,h,x+d,y,w,h);
 }
 c.restore();
}

// Graphite strokes start beyond the central lyric and move outward along
// the optical axis. The step at the last downbeat consumes them all.
export function outflow(c,e){
 const {rush,t}=e;
 if(!glitchToggle.enabled||!rush||!rush.hyper||t>=213.96&&t<215.24||e.stage.segment===21)return;
 const a=rush.age, k=Math.exp(-a*10);
 if(k<.065)return;
 const collapse=t>215.24, cx=960+rush.angle.panX*1200,cy=494;
 const amount=collapse?91:53;
 c.save();
 for(let i=0;i<amount;i++){
  const seed=i*71+rush.frame,angle=6.283185*rnd(seed);
  const step=264+155*rnd(seed+9)+a*(1088+214*rnd(i+85));
  const w=(collapse?.72:.48)+rnd(i+81)**8*(collapse?10:4);
  c.fillStyle=i%4===1?vermilion:i%3?cream:ink;
  c.globalAlpha=(.24+.49*rnd(seed+82))*k;
  c.save();c.translate(cx,cy);c.scale(1.88,1);c.rotate(angle);
  tapered(c,step,0,step+30+341*rnd(i+17),0,w);
  c.restore();
 }
 c.restore();
}


// After the eye has disappeared, carry its two cut edges through the city.
// During the last plunge the gaps close towards the black star. The sample
// is from the current exposure, including when seeking backwards.
export function fault(c,r,e){
 const f=e.t*60,land=13876;
 if(!glitchToggle.enabled||f<12913||f>=land||e.iris||e.rush?.insert)return;
 const dive=smooth((f-13785)/76),breaking=sat((f-12913)/870);
 const force=e.rush?Math.exp(-e.rush.age*12)*(.18+.82*breaking):0;
 const hit=Math.max(force,dive)*(1-smooth((f-land+7)/7));
 if(hit<.09)return;
 const w=c.canvas.width,h=c.canvas.height;
 const sample=r.fault50??=r.makeCanvas(w,h);
 if(sample.width!==w||sample.height!==h){sample.width=w;sample.height=h}
 const ctx=sample.getContext('2d');
 ctx.clearRect(0,0,w,h);
 ctx.drawImage(c.canvas,0,0);
 c.save();
 const fall=1-.92*dive;
 for(let j=0;j<8;j++){
  const heading=j%2?1:-1;
  const a=(84+Math.floor(j/2)*92+40*rnd(77+j))*heading;
  const y=465+a*fall,thickness=(10+38*rnd(25+j))*hit;
  const drift=heading*(57+130*rnd(51+j))*hit;
  const roll=heading*(.023+.086*rnd(j+19))*fall;
  c.save();c.translate(960,y);c.rotate(roll);
  c.beginPath();c.moveTo(-973,-thickness);c.lineTo(973,-thickness*.28);
  c.lineTo(973,thickness*.43);c.lineTo(-973,thickness*.42);c.closePath();c.clip();
  c.fillStyle=ink;c.fillRect(-980,-120,1960,240);
  c.rotate(-roll);c.translate(-960,-y);
  c.drawImage(sample,drift,heading*(1-fall)*85,1920,1080);
  c.restore();
  if(j%3===0){
   c.save();c.translate(960,y);c.rotate(roll);
   c.fillStyle=j===3?cream:vermilion;
   tapered(c,heading*(760-hit*769),-thickness*.3,heading*999,-thickness*.33,hit*5);
   c.restore();
  }
 }
 c.restore();
}

