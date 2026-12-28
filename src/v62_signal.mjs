// One sample of the current exposure. Never read the previous frame: the
// cuts have to survive an arbitrary seek and independently encoded reels.
import {smooth, sat, rnd, line} from './v48_print.mjs';
import {glitchToggle} from './glitch.mjs';

function source(c,r){
 const {width:w,height:h}=c.canvas;
 const plate=r.exposure62??=r.makeCanvas(w,h);
 if(plate.width!==w||plate.height!==h){plate.width=w;plate.height=h}
 const g=plate.getContext('2d');
 g.globalCompositeOperation='copy';g.drawImage(c.canvas,0,0);
 return plate;
}

export function gate(g,e){
 if(!g||!e.v62)return g;
 const {heat,hold,fault,shock}=e.thermal;
 // Brief frame shear and chroma registration replace the older large blocks
 // everywhere except the deliberate cutaways on the word repeats.
 const sustain=(1-hold)*(.50+.32*heat+.18*shock);
 const cut=e.n>=9&&e.n<=16||e.n>=23&&e.n<=30||e.n>=118&&e.n<=125;
 const strong=cut&&fault>.47;
 return {...g,
   intensity:g.intensity*sustain,
   strength:(g.strength??1)*sustain,
   pixelate:strong?g.pixelate*.59:0,
   rollBand:g.rollBand*(strong?.58:.19),outline:g.outline*.65,
   blocks:strong?Math.min(3,g.blocks):0,mosh:Math.min(g.mosh,strong?3:1),
   fragments:(g.fragments??0)*(strong?.78:.32),
   tear:Math.min(strong?6:3,g.tear),
   shutter:(g.shutter??0)*.48,mono:g.mono*.64,split:g.split*(strong?.86:.60),
 };
}

// The brief pauses keep the last heat in the blacks. As the key returns,
// the film slips sideways in narrow splinters of the actual picture.
export function signal(c,r,e,paper=false){
 if(!glitchToggle.enabled||e.t<2.75||e.t>=231.26)return;
 const {heat,fault,shock,hold,age,seed}=e.thermal;
 const power=smooth((Math.max(fault,shock*.95)-.37)/.62)*(.55+.45*heat);
 if(power<.035&&hold<.02)return;
 c.save();
 const w=c.canvas.width,h=c.canvas.height;
 c.setTransform(w/1920,0,0,h/1080,0,0);
 if(hold>.02){
  c.fillStyle=paper?'#ddd2bd':'#08081a';
  c.globalAlpha=(e.t>111.5&&e.t<112.9?.13:.32)*hold;
  c.fillRect(0,0,1920,1080);
  c.globalAlpha=.30*hold;
  const rim=c.createRadialGradient(960,500,316,960,500,1120);
  rim.addColorStop(0,'#0d071500');rim.addColorStop(.69,'#150b216b');rim.addColorStop(1,'#0e061b');
  c.fillStyle=rim;c.fillRect(0,0,1920,1080);
 }
 if(power>.035){
  const plate=source(c,r),dx=w/1920,dy=h/1080;
  const width=91+170*power,dir=rnd(seed*2)<.5?-1:1;
  const g=age*3.8;
  for(let i=0;i<(shock>.6?5:3);i++){
   const key=seed*8+i*217,s=i%2?-dir:dir;
   const x0=rnd(key)*531+98,y0=85+875*rnd(key+3);
   const len=width*(.84+1.49*rnd(key+2));
   const x=s>0?x0:1920-x0-len,amp=power*(39+121*rnd(key+211));
   const y=y0+31*g*s;
   for(let j=0;j<6;j++){
    const k=key+j*839;
    const yy=y+j*(1.9+1.6*rnd(k+63)),dh=j===0?2.6+5.5*power:1.21+2*rnd(k+71);
    const shift=amp*s*(1-j*.09)*(1+.30*Math.cos(g+j*.61));
    const l=len*(.51+.53*rnd(k+70)),u=x+12*j;
    c.globalAlpha=power*(j===0?.92:.75-.06*j);
    c.drawImage(plate,u*dx,yy*dy,l*dx,dh*dy,u+shift,yy,l,dh);
    if(j===0||j===3){
     c.globalAlpha=power*(j===0?.77:.41);
     const xf=s>0?u+l+shift:u+shift;
     line(c,xf,yy,xf-s*l*.41,yy,paper?'#5b1516':i%2?'#ff6c24':'#fff1b1',j===0?1.7:1);
    }
   }
  }
 }
 c.restore();
}

// The final blink at 231.2667 leaves the figure visible before the deflection
// collapses to a filament. A cold carrier picks up the shot on the other shore.
export function loss(c,r,t){
 if(!glitchToggle.enabled||t<231.31||t>=232.055)return;
 const plate=source(c,r),w=plate.width,h=plate.height;
 const warm=t<231.6;
 const pull=smooth((t-231.31)/.238),open=smooth((t-231.622)/.433);
 const gain=warm?1-pull:open;
 const narrow=sat(1-gain),phase=warm?pull:1-open;
 const visible=warm?gain**1.63:gain**.76;
 const y=540-42*narrow;
 c.save();c.setTransform(w/1920,0,0,h/1080,0,0);
 c.globalAlpha=1;c.fillStyle='#090814';c.fillRect(0,0,1920,1080);
 if(visible>.0012){
  const lines=48;
  c.globalAlpha=warm?1-.17*phase:.75+.25*open;
  const edge=warm?1.07:1;
  const snatch=warm?Math.sin(Math.PI*pull):.47*Math.sin(Math.PI*open);
  for(let i=0;i<lines;i++){
   const j=i/lines-.5;
   const shear=snatch*(8.5*Math.cos(10*j)+71*(rnd(i+30)-.5));
   const dy=y+1080*j*visible;
   const scale=1+(edge-1)*narrow+.015*snatch;
   c.drawImage(plate,0,h*i/lines,w,h/lines,
     960*(1-scale)+shear,dy,1920*scale,1080*visible/lines+.52*snatch);
  }
 }
 const energy=warm?smooth((pull-.1)/.9)*(1-smooth((t-231.524)/.088)):(1-open)*.4;
 const half=warm?915*(1-smooth((t-231.517)/.097)):960*smooth((t-231.63)/.134);
 if(energy>.02&&half>.1){
  c.save();c.translate(960,y);c.scale(half/123,.115+energy*.063);
  const glow=c.createRadialGradient(0,0,0,0,0,130);
  const hue=warm?'#ff4612':'#719de8';
  glow.addColorStop(0,hue);glow.addColorStop(.35,hue+'9b');glow.addColorStop(1,hue+'00');
  c.globalAlpha=energy*.71;c.fillStyle=glow;c.fillRect(-130,-130,260,260);
  c.restore();
  c.globalAlpha=energy;
  line(c,960-half,y,960+half,y,warm?'#ff7d36':'#9cadcf',3.5);
  line(c,960-half*.87,y,960+half*.87,y,warm?'#fff9ce':'#edf1ff',1.4);
  for(let i=0;i<47;i++){
   const a=960+half*(2*rnd(i+378)-1),yy=y+24*(rnd(i)-.5);
   line(c,a,yy,a+.081*half*rnd(i+13),yy,i%3?'#fff7cf':hue,1.3);
  }
 }
 c.restore();
}
