// Report near collisions, large foreground occluders, exposed floor edges and
// sky at the back of enclosed rooms. These are candidates for a visual check.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir=join('work','v62',process.argv[2]||'clearance');
const frames=JSON.parse(readFileSync(join(dir,'frames.json'),'utf8')),groups={};
const rooms=new Set(['relay-gallery','corridor','rebuild-3','rebuild-4','rebuild-13','rebuild-17','rebuild-21']);
const names=['clip','block','center','bottom','sky','noAlpha'];
const pct=q=>+(100*q).toFixed(3);
let failed=0;
const runs=[];
for(const {t,stage:s,clearance:a,pose:p,file} of frames){
 if(!a||!p)throw Error('Missing depth pass '+t);
 const shot=s.pov!=null?'pov'+s.pov:s.outside?'world'+s.id:s.room;
 const closed=rooms.has(shot)||shot==='pov4'||shot==='pov6';
 const g=groups[shot]??={n:0,nearest:7,zTravel:0,last:null,maxSpeed:0};
 const pos=p.pos;
 if(g.last&&t-g.last.t<.3){
  g.zTravel+=g.last.z-pos[2];
  g.maxSpeed=Math.max(g.maxSpeed,Math.abs(pos[2]-g.last.z)/(t-g.last.t));
 }
 g.last={t,z:pos[2]};g.n++;
 for(const key of names)if(!g[key]||a[key]>g[key].value)g[key]={value:a[key],at:t};
 g.nearest=Math.min(g.nearest,a.closest);
 const flags=[];
 if(a.noAlpha)flags.push('alpha');
 if(a.clip>.001)flags.push('near');
 if(a.block>.22||a.center>.06)flags.push('block');
 if(a.bottom>.0075)flags.push('bottom');
 if(closed&&a.sky>.001)flags.push('room');
 if(!flags.length)continue;
 failed++;
 const last=runs.at(-1),key=shot+'/'+flags.join('+');
 if(last&&last.key===key&&t-last.end<.12)last.end=t;
 else runs.push({key,start:t,end:t,file});
}
for(const [key,g] of Object.entries(groups)){
 console.log(key,g.n,'near',+g.nearest.toFixed(2),'m',names.filter(k=>g[k].value>0).map(k=>k+' '+pct(g[k].value)+'% @'+g[k].at.toFixed(2)).join(' '));
}
console.log('Candidate frames',failed,'/',frames.length);
console.log(runs.map(r=>r.key+' '+r.start.toFixed(3)+'–'+r.end.toFixed(3)).join(' | '));
writeFileSync(join(dir,'review.json'),JSON.stringify({failed,count:frames.length,runs,groups},null,2));
