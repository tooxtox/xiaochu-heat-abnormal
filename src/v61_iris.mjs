// V61 · The same eclipse first appears in Xiao Chu's eyes.
// Each variant of the original drawing is 1672 × 941. Work in those coordinates,
// before the insert releases its camera matrix and before either lyric plane.
const {PI, sin, cos, sqrt, min, max, abs} = Math;
const TAU = 2 * PI;
const sat = x => max(0, min(1, x));
const ease = x => (x = sat(x), x*x*(3 - 2*x));
const rise = (from, to, t) => ease((t-from)/(to-from));
const fract = x => x - Math.floor(x);
const key = n => fract(sin(n*71.137+891.85)*25617.37);
const mix = (a, b, p) => a + (b-a)*p;
const tone = (a, b, p) => 'rgb(' + a.map((v,i)=>Math.round(mix(v,b[i],p))).join(',') + ')';
const clear = color => color[0]==='#' ? color+'00' : color.replace('rgb(','rgba(').replace(')',',0)');

// Inside the dark limbus. The cutouts retain the five original catchlights
// of each eye (in particular their inverted ink on the negative print).
const eyes = [
  {
    x:445.5, y:582.7,
    edge:'M450 467 C514 466 562 518 564 592 C565 634 550 671 516 695 Q484 711 452 714 C392 709 337 651 337 582 C338 511 387 467 450 467 Z',
    glints:[[432.4,518.6,16.8,23.3,-.22],[516.1,502.1,17.7,13.7,-.44],[355.6,644.6,12.3,7.4,-.41],[559.1,635.6,11.5,9,.33],[394,687,11,5,-.54]],
  },
  {
    x:1236.7, y:464.1,
    edge:'M1245 345 C1307 344 1354 395 1355 463 C1356 515 1335 562 1293 587 Q1256 593 1218 589 C1168 565 1138 523 1138 464 C1138 399 1183 346 1245 345 Z',
    glints:[[1228.2,399.9,16.5,23.5,-.17],[1311.6,379.5,17.8,13.2,-.44],[1148.1,513.7,11.6,6.5,-.34],[1345.2,526.7,12,9,.29],[1176.7,558.5,8.2,4.1,-.54]],
  },
];

function lensMask(c, eye) {
  c.clip(eye.path ??= new Path2D(eye.edge));
  if (!eye.mask) {
    const mask = new Path2D();
    mask.rect(eye.x - 145, eye.y - 145, 290, 290);
    for (const [x,y,rx,ry,a] of eye.glints) {
      mask.moveTo(x + rx*cos(a), y + rx*sin(a));
      mask.ellipse(x,y,rx,ry,a,0,TAU);
    }
    eye.mask = mask;
  }
  c.clip(eye.mask,'evenodd');
  c.translate(eye.x,eye.y);
}

function stroke(c, color, w, alpha) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.globalAlpha = alpha;
  c.stroke();
}

function orb(c, x, y, r, color, alpha) {
  c.beginPath();
  c.arc(x,y,r,0,TAU);
  c.fillStyle=color;
  c.globalAlpha=alpha;
  c.fill();
}

function flare(c,x,y,r,color,alpha) {
  const g = c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,clear(color));
  orb(c,x,y,r,g,alpha);
}

function exposure(t, thermal) {
  const memory = t >= 105 && t < 113;
  const pulse = sat(thermal?.pulse || 0);
  const fault = sat(thermal?.fault || 0);
  const heat = sat(thermal?.heat || 0);
  // The long hold is a single shot. One flock crosses the cornea, then the
  // three measured high transients in the break ignite three successive arcs.
  if (memory) {
    const cue = (rise(112.21,112.275,t) + rise(112.44,112.505,t) + rise(112.67,112.735,t)) / 3;
    return {
      t, memory, pulse:cue*.32, fault:0, cue,
      heat:.06 + .24*rise(107.03,111.5,t) + .44*cue,
      strength:.15 + .69*rise(105.38,107.68,t) + .15*cue,
      travel:rise(105.38,112.2,t), collapse:0,
    };
  }
  const u = t < 25 ? .41 : t < 50 ? .63 : t < 90.32 ? .87 :
    t < 135 ? .45 : t < 199 ? .68 : 1;
  return {
    t, memory, pulse, fault, cue:0, heat:sat(.39*u + .55*heat + .13*pulse),
    strength:.57 + .41*u, travel:0, collapse:rise(202,231.5,t),
  };
}

// Architectural reflection on a convex surface. The normal is the bisector
// of the outgoing ray and eye-to-object ray. Farther roofs drift more slowly,
// wires sag before projection and the foreground mast leans as it collapses.
function skyline(c, e, side, ink, invert) {
  const {t, heat, strength, collapse, travel, memory} = e;
  const cameraX = memory ? -3.5 + 7.2*travel : sin(t*.61)*2.3;
  const pitch = .87 - travel*.10 + .026*cos(.74*t);
  const pigment = invert ? '#a9ffe5' : ink ? '#14121d' : tone([27,46,68],[40,14,35],heat);
  const sun = invert ? '#250c26' : ink ? '#fa321b' : tone([222,248,255],[255,182,67],heat);
  const alpha = strength*(memory ? .83 : .94);
  // Mirror in X. Purely specular central ray, with a slight left/right offset.
  const reflect = (x,y,z) => {
    x = cameraX + side*.65 - x;
    y += pitch*z;
    const len = sqrt(x*x+y*y+z*z), s = 210/sqrt(2*len*(len+z));
    return [x*s,y*s];
  };
  const add = (x,y,z) => c.lineTo(...reflect(x,y,z));
  // The descending baseline belongs to the same curved image as the roofs.
  // Low haze buries the bottom of every facade instead of cutting it flat.
  const undercity = c.createRadialGradient(0,0,64,0,0,123);
  undercity.addColorStop(0,clear(pigment));
  undercity.addColorStop(.36,pigment);
  undercity.addColorStop(1,pigment);
  c.fillStyle = undercity;
  c.globalAlpha = .77*alpha;
  c.beginPath();
  c.moveTo(-145,17);
  c.quadraticCurveTo(0,99,145,17);
  c.lineTo(145,145); c.lineTo(-145,145);
  c.fill();
  for (const depth of [0,1]) {
    const stride = depth ? 5.6 : 4.8;
    const z = depth ? 22 : 41;
    const rows = depth ? 10 : 18;
    for (let j = -rows; j <= rows; j++) {
      const k = 74 + j + depth*78;
      const x = j*stride;
      const d = z + key(k)*6;
      const w = stride*(.65 + .39*key(k+4));
      const high = min(1,abs(x)/(d*.66));
      const y = (depth ? 3 : -5.5) - (3.5+high*(depth ? 13 : 19))*key(k+16);
      const tilt = collapse*max(0,key(k*5)-.58)*9*Math.sign(x);
      const facade = (u,v) => [x+u+tilt*(v-y)/19,v,d];
      const edge = x < 0 ? w : 0;
      const flank = (v,limit) => {
        const [xx,yy] = facade(edge,v);
        return [xx,yy,d+limit];
      };
      c.beginPath();
      add(...flank(y,0)); add(...flank(y,.67*w));
      add(...flank(10,.67*w)); add(...flank(38,.67*w));
      add(...flank(38,0)); add(...flank(10,0)); c.closePath();
      c.globalAlpha=alpha*(depth ? .65 : .43);
      c.fillStyle=pigment;
      c.fill();
      c.beginPath();
      add(...facade(0,y));
      add(...facade(w,y-.16));
      add(...facade(w,10));
      add(...facade(w,38));
      add(...facade(0,38));
      add(...facade(0,10));
      c.closePath();
      c.globalAlpha = alpha*(depth ? .91 : .61);
      c.fillStyle = pigment;
      c.fill();
      c.beginPath();
      add(...facade(w-edge,y));
      add(...facade(edge,y-.16));
      add(...facade(edge,y+2.5));
      stroke(c,sun,depth ? .76 : .49,alpha*.89);
      if (j%3 === 1 || j%4 === -1) {
        c.beginPath();
        add(...facade(.45*w,y));
        add(...facade(.45*w,y-.9));
        add(...facade(.75*w,y-.9));
        add(...facade(.75*w,y));
        c.moveTo(...reflect(...facade(.53*w,y)));
        add(...facade(.53*w,y-key(k+109)*4-.9));
        stroke(c,pigment,.89,alpha);
      }
      c.beginPath();
      for (let n=0; n<(depth ? 8 : 5); n++) {
        if (key(k*12+n) < .29) continue;
        const v = y+1.1+n;
        const u = n%3 ? .16*w : .63*w;
        c.moveTo(...reflect(...facade(u,v)));
        add(...facade(u+.22*w,v));
      }
      stroke(c,sun,depth ? .82 : .59,alpha*(.69+.22*sin(k+t*.87)));
    }
  }
  const wire = (x, h) => reflect(x,h,13);
  const pylon = -13.5;
  const lean = 2.6*collapse;
  c.beginPath();
  c.moveTo(...wire(pylon,16));
  c.lineTo(...wire(pylon+lean,-10));
  stroke(c,pigment,2.1,alpha);
  for (const [offset,height] of [[-2,-9.2],[1.7,-9.2],[.7,-7.7]]) {
    const a = pylon+lean+offset;
    c.beginPath();
    c.moveTo(...wire(a,height-.4));
    c.lineTo(...wire(a,height+.2));
    c.lineTo(...wire(pylon+lean,height+.2));
    stroke(c,pigment,1.15,alpha);
    c.beginPath();
    for (let j=-10; j<=30; j++) {
      const p = j/30;
      c.lineTo(...wire(a+p*44,height + p*7 + 5.2*sin(p*PI) - 2.2*collapse*p));
    }
    stroke(c,pigment,.68,alpha);
  }
}

// Forked tails and short, independent wingbeats like the swallows outside.
function crossing(c, t) {
  for(const [start,duration,y,size] of [[106.26,2.99,-41,6.6],[106.8,3.55,-30,4.3],[108.2,3.25,-26,11]]) {
    const p=(t-start)/duration;
    if (p <= 0 || p >= 1) continue;
    const x=-153+308*p,h=y-16*sin(p*PI)+5*sin(6*p+size);
    const flap=sin(21*t+size);
    c.save();
    c.translate(x,h);
    c.rotate(-.24+.34*cos(p*5));
    c.scale(size,size);
    c.beginPath();
    c.moveTo(-1.2,.37); c.lineTo(-.46,.02); c.lineTo(-1.13,-.19);
    c.lineTo(-.18,-.08); c.quadraticCurveTo(-.24,-.72*flap,-.7,-1.09*flap);
    c.quadraticCurveTo(.22,-.66*flap,.20,-.11); c.lineTo(.61,-.08);
    c.lineTo(.23,.11); c.quadraticCurveTo(-.03,.65*flap,-.77,1.12*flap);
    c.quadraticCurveTo(-.32,.33*flap,-.21,.1);c.closePath();
    c.fillStyle='#e4faff';
    c.globalAlpha=.80;
    c.fill();
    c.restore();
  }
}

function corona(c,e,ink,invert) {
  const {t,heat,pulse,fault,collapse,memory,cue,strength} = e;
  const k = memory ? .7+cue*.3 : 1;
  const radius = 30.7 + 1.4*cos(t*1.7) + 3.8*collapse - 5.6*pulse - 6*cue;
  const gold = ink ? '#ff1b12' : invert ? '#ce2731' : tone([180,229,255],[255,65,8],heat);
  const white = invert ? '#210d27' : ink ? '#faf1da' : tone([232,249,255],[255,229,158],heat);
  const dark = invert ? '#a6ffdc' : ink ? '#110f17' : tone([9,34,46],[19,7,27],heat);
  c.save();
  c.rotate(-.18);
  c.scale(memory ? .73+.27*strength : 1,1.19-.145*heat);
  const halo = c.createRadialGradient(0,0,0,0,0,114);
  halo.addColorStop(0,dark);
  halo.addColorStop((radius-.4)/114,gold);
  halo.addColorStop((radius+1.8)/114,white);
  halo.addColorStop((radius+6)/114,gold);
  halo.addColorStop(1,clear(gold));
  orb(c,0,0,115,halo,strength*(ink ? .30 : invert ? .39 : .34+.47*heat));

  // Fine curved sparks radiating from the limb. Their seeds are fixed even
  // when the aperture contracts. The filaments carry varying wave velocities.
  for (let layer=0; layer<3; layer++) {
    c.beginPath();
    for (let i=0; i<66; i++) {
      const j=i+layer*69;
      const a=TAU*key(j)+.038*sin(t*.88+j);
      const phase=fract(t*(.14+.74*key(j+150)) + key(j+37));
      const r=radius+phase*phase*42;
      const l=(2+key(7*j)**4*32)*(1-phase)*(.35+.89*heat+fault*.46);
      c.moveTo(cos(a)*r,sin(a)*r);
      c.lineTo(cos(a+.008)*(r+l),sin(a+.008)*(r+l));
    }
    stroke(c,layer ? white : dark,.39+.21*layer,strength*k*(layer===2 ? .59 : .34));
  }
  const hot = memory ? .14 + cue*.82 : heat;
  // A crawling rim under the longer loops. The ascending side is hottest.
  const angle=.78+sin(.71*t)*.65-.7*cue;
  for (let j=0; j<3; j++) {
    const start=j*TAU/3 + angle;
    const burn = memory ? .05+.95*sat(cue*3 - j) : hot;
    c.beginPath();
    for (let i=0; i<=80; i++) {
      const a=start+i*TAU/240;
      const wave=sin(a*7+t*2.1)+.68*sin(a*23-t*4.3)+.44*cos(a*44+t*2.7);
      const d=radius+2+burn*(1.51*wave + 3*max(0,cos(a*7-t*2.5))**7);
      c.lineTo(cos(a)*d,sin(a)*d);
    }
    stroke(c,gold,1.4+9.1*burn,strength*.32);
    stroke(c,gold,.9+3.7*burn,strength*.87);
    stroke(c,white,1.03,strength*.81);
  }
  // Each plume rises and spills back onto its own two points at the limb.
  for (let j=0; j<12; j++) {
    const drift = sin((1.2 + key(j))*t+j);
    const arc = TAU*key(j+18) + .14*drift;
    const strengthAtArc = hot*(.5+.5*sin(.94*t+j*7.5))**2;
    const lift = radius + (6+18*key(j+301)+drift*4)*strengthAtArc;
    const span = 3+key(j+74)*11;
    c.save();
    c.rotate(arc);
    c.beginPath();
    c.moveTo(radius-4,-span);
    c.bezierCurveTo(radius+5,-span,lift,drift*3,lift,span*.68);
    c.bezierCurveTo(lift-1,span*1.4,radius+2,span+drift*4,radius-8,span);
    stroke(c,gold,6.2,strength*.49*strengthAtArc);
    stroke(c,white,.99,strength*.94*strengthAtArc);
    c.restore();
  }
  orb(c,0,0,radius,dark,.98);
  c.beginPath();
  c.arc(0,0,radius,0,TAU);
  const x=cos(angle)*radius,y=sin(angle)*radius;
  const rim=c.createLinearGradient(-x,-y,x,y);
  rim.addColorStop(0,gold); rim.addColorStop(.65,white); rim.addColorStop(1,invert?'#2e101a':'#fffce5');
  stroke(c,rim,1.4+hot*1.12,strength);
  flare(c,x,y,36,gold,strength*.9);
  flare(c,x,y,13,white,strength);
  const width=17+14*hot+11*pulse;
  c.save();
  c.translate(x,y); c.rotate(.02);
  c.scale(width,.68);
  flare(c,0,0,1,white,strength);
  c.restore();
  orb(c,x,y,1.7+.88*hot,white,strength);
  c.restore();
}

function paint(c,e,eye,side,style) {
  c.save();
  lensMask(c, eye);
  const ink=style==='eye-ink', invert=style==='eye-negative';
  const {heat,strength,t,memory} = e;
  const sky = c.createLinearGradient(0,-120,0,115);
  sky.addColorStop(0,invert ? '#fff4d4' : '#071429');
  sky.addColorStop(.48,invert ? '#68b8be' : tone([49,88,128],[152,21,52],heat));
  sky.addColorStop(.66,invert ? '#1a0f25' : tone([210,236,255],[255,151,57],heat));
  sky.addColorStop(1,invert ? '#91eed5' : '#b25872');
  c.fillStyle=sky;
  c.globalAlpha=strength*(ink ? .07 : invert ? .22 : .6);
  c.fillRect(-141,-141,282,282);

  corona(c,e,ink,invert);
  skyline(c,e,side,ink,invert);
  if (memory) crossing(c,t);

  // Light catches the moist lower rim and the bevel of the existing iris.
  const glint = invert ? '#050d1b' : ink ? '#faf8ed' : '#fff7df';
  flare(c,22,100,54,glint,.25*strength);
  c.beginPath();
  c.ellipse(5,3,108,119,-.1,.85,2.48);
  stroke(c,glint,1.3,.56*strength);
  c.beginPath();
  c.ellipse(5,3,97,112,-.15,1.72,2.45);
  stroke(c,glint,.69,.83*strength);
  for (let i=0;i<14;i++) {
    const p=fract(key(i+7)+t*(.04+.12*key(i)));
    const x=key(i+39)*233-113+5*sin(t*1.6+i);
    const y=97-p*174;
    orb(c,x,y,.5+1.17*key(i+67),glint,strength*sin(p*PI));
  }
  c.restore();
}

export function iris61(t, thermal) {
  return (c,sx,sy,sw,sh,style) => {
    const e = exposure(t,thermal);
    c.save();
    c.translate(-960,-540);
    c.scale(1920/sw,1080/sh);
    c.beginPath();
    c.rect(0,0,sw,sh);
    c.clip();
    c.translate(-sx,-sy);
    for (const [i,eye] of eyes.entries()) {
      if (eye.x+140 < sx || eye.x-140 > sx+sw) continue;
      paint(c,e,eye,i ? 1 : -1,style);
    }
    c.restore();
  };
}
