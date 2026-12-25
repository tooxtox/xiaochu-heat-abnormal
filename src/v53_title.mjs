import { sat, smooth } from './v48_print.mjs';

export const titleRange53 = [12802, 113]; // L107, including the first possible visible frame.
const revealAt = 12844/60, releaseAt = 12879/60;
const baseTime = 213.356875;
const layoutKey = 'heatImprint53';
const font = 'mincho_bold';

export function directTitle53(direction,lines) {
  const source=lines.find(l=>l.id==='L107');
  if (source?.text.replace(/\s/g,'')!=='その中枢には熱異常が起こっている') return direction;
  return {
    ...direction,
    lines:direction.lines.map(l=>l.id!=='L107'?l:{
      ...l,
      cutTech:{
        0:{layout:'tyBaseline',enter:'tyLineWipe',hold:'still',exit:'tyStrike',treat:'none',cam:'push',decor:'none'},
        1:{layout:layoutKey,enter:'vSlice',hold:'still',exit:'shatterLite',treat:'doubleOutline',cam:'push',decor:'none'},
        2:{layout:'tyFullTrack',enter:'trackIn',hold:'breathe',exit:'shredOut',treat:'none',cam:'push',decor:'none'},
      },
      fx:{...l.fx,koma:0,chroma:0,flash:false},
      heat53:true,
    }),
  };
}

function union(a,b) {
  if(!a)return b;
  if(!b)return a;
  const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);
  return {x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y};
}

export function registerTitle53(J) {
  J.register('layout',layoutKey,{
    name:'熱異常', tags:['editorial'], w:1,
    plan:()=>({font}),
    render(env) {
      const {W,H,lt,cut,sc}=env, chars=[...cut.text.replace(/\s/g,'')];
      const n=Math.min(chars.length,4), strike=Math.exp(-lt*12);
      const reveal=smooth(lt/.17), fracture=smooth((lt-cut.dur+.145)/.145);
      const x0=W*.48, y0=H*.478, em=H*.265;
      const glyphs=[[-1.10,-.16,-12],[0,.28,13],[1.10,-.11,15],[1.94,.20,4]];
      let bounds=null;
      for(let i=0;i<n;i++){
        const [x,y,tilt]=glyphs[i];
        const local=lt-i*.024;
        if(local<0)continue;
        const land=1-Math.pow(1-sat(local/.145),3);
        const fx=(1-land)*Math.sign(x||-1);
        const heat=Math.exp(-Math.pow((local-.238)/.060,2))*(1-fracture);
        const size=em*(i===3?.40:1)*(.84+.16*land+.05*strike+.065*heat);
        const px=x0+x*em+fx*(108+i*9)+(x*19+19)*fracture+4*heat;
        const py=y0+em*y*(1-land)+fracture*(i%2?-34:69);
        const rot=tilt*(1-land)+fracture*(i%2?-13:16);
        const ribbon=(.65*strike+.50*heat+.39*fracture)*smooth(local/.048);
        if(ribbon>.025)env.draw({text:chars[i],font,size,x:px+21*strike+28*heat+52*fracture,
          y:py-8-27*fracture,rot,fill:false,stroke:Math.max(2,size*.031),
          color:sc.accent,strokeColor:sc.accent,alpha:ribbon,ghost:false});
        const item={text:chars[i],font,size,x:px,y:py,rot,color:sc.fg,mi:i};
        bounds=union(bounds,J.mainDraw(env,item));
      }
      const reach=373*reveal+90*fracture, a=.58*(1-fracture);
      if(a>.02&&reach>9){
        env.line([[x0-reach,y0+em*.63],[x0+reach,y0+em*.63]],sc.accent,2,a,false);
        env.line([[x0-reach*.81,y0-em*.58],[x0+reach*.38,y0-em*.58]],sc.sub,1,a*.66,false);
      }
      return bounds;
    },
  },'v53');
  return layoutKey;
}

export function timeTitle53(plan,row,line) {
  const cuts=plan.cuts.filter(c=>c.line===row);
  if(cuts.length!==3||cuts[1].layout!==layoutKey)throw Error('L107 did not compile into the three title phrases.');
  const length=line.end-line.time, stretch=length/(215.235875-baseTime);
  const bounds=[line.time,line.time+(revealAt-baseTime)*stretch,line.time+(releaseAt-baseTime)*stretch,line.end];
  cuts.forEach((cut,k)=>{
    cut.start=bounds[k];
    cut.end=bounds[k+1];
    cut.dur=cut.end-cut.start;
    cut.params.font=font;
  });
  Object.assign(cuts[0].params,{nl:1,key:false,right:false});
  Object.assign(cuts[1],{inDur:Math.min(.134,cuts[1].dur*.31),
    outDur:Math.min(.15,cuts[1].dur*.29),stagger:Math.min(.024,cuts[1].dur*.053)});
  Object.assign(cuts[1].treatP,{k:.044,a:.025,b:.017,c:2});
  Object.assign(cuts[2].params,{caps:false,rule:true});
  cuts[2].inDur=Math.min(.20,cuts[2].dur*.35);
}

export function drawTitle53(c,plate,t,cut,W,H) {
  const isHero=cut?.layout===layoutKey;
  const p=sat((t-(cut?.start??t))/Math.max(.1,cut?.dur??.1));
  c.save();
  const shade=c.createRadialGradient(W/2,H*.479,40,W/2,H*.479,880);
  shade.addColorStop(0,isHero?'#0e060bc4':'#0c070b83');
  shade.addColorStop(1,'#10080a00');
  c.fillStyle=shade;
  c.fillRect(0,0,W,H);
  if(isHero){
    const r=240+380*(1-Math.pow(1-p,3));
    c.globalAlpha=.48*(1-p);
    c.strokeStyle='#ff7051';
    c.lineWidth=2.2;
    c.beginPath();c.arc(W/2,H*.477,r,-2.96+p*.62,.68+p*.69);c.stroke();
    c.beginPath();c.arc(W/2,H*.477,r+12,1.56-p*.23,3.14+p*.23);c.stroke();
  }
  c.globalAlpha=1;
  c.shadowColor='#11050dee';
  c.shadowBlur=13*Math.hypot(c.getTransform().a,c.getTransform().b);
  c.drawImage(plate,0,0,W,H);
  c.restore();
}
