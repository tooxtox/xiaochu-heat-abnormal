// One swallow leaves the optical well. It returns with company, then alone.
// The keyframes follow the V18 server-camera cuts. Each point holds the projected
// centre (1920 x 1080), apparent scale and bank in radians, in that order.
const paths = [
  [135.1, 137+50/60, 0, [[950,409,.035,0],[860,334,.31,-.55],[605,396,.69,-.3],[360,628,1.45,.52],[-280,549,2.75,.15]]],
  // A moment of empty screen on the laptop close-up.
  [143+5/60, 145.7, 0, [[2210,958,2.38,-.5],[1518,602,1.33,.2],[1090,566,.79,-.52],[884,423,.34,-.93],[960,298,.04,0]]],
  [145.7, 148, 1, [[960,292,.04,.26],[1106,262,.27,.6],[1460,481,.59,.11],[2010,364,.86,-.62]]],
  [145.86, 148, 2, [[947,324,.03,-.18],[820,466,.34,-.6],[265,561,.76,.2],[-199,281,1.52,.6]]],
  [145.7, 148, 0, [[950,316,.06,.2],[973,513,.63,.8],[563,704,1.26,.29],[-339,537,2.32,-.45]]],
  // Climbing between the racks. The rear bird makes a wider turn.
  [148, 152.58, 3, [[-120,659,.8,.13],[551,555,.55,-.33],[793,364,.34,-.14],[977,102,.13,.1],[1034,-70,.07,.3]]],
  [148.23, 152.58, 2, [[2060,542,1.1,.4],[1518,655,.76,.54],[1258,502,.45,-.21],[1149,190,.21,-.19],[1064,-52,.1,.08]]],
  [148.51, 152.58, 1, [[-150,991,1.26,-.58],[759,671,.9,.21],[1377,413,.43,-.86],[1180,200,.22,-.51],[1113,-50,.08,.24]]],
  [148, 152.58, 0, [[2130,1095,2.19,.3],[1471,808,1.4,.14],[891,691,.86,.64],[642,436,.61,.5],[848,251,.4,-.37],[1055,63,.14,-.25],[1065,-75,.07,.1]]],
  // Fan out over the portal. Leave the lower left for Xiaochu.
  [153.45, 157.5, 3, [[911,360,.06,0],[789,327,.24,.6],[518,218,.43,-.2],[-180,412,1.09,-.25]]],
  [153.92, 157.5, 2, [[899,381,.04,0],[1090,241,.33,.51],[1503,327,.47,.42],[2160,588,1.41,-.28]]],
  [154.14, 157.5, 1, [[865,379,.03,-.4],[837,458,.42,-.73],[1136,683,.82,-.46],[1448,1238,1.61,.65]]],
  [152+35/60, 157.5, 0, [[950,341,.03,-.04],[835,455,.37,-.85],[1082,609,.74,-.3],[1280,474,1.09,-.71],[1605,284,1.85,.49],[2300,365,2.89,.39]]],
  [157+31/60, 160.1, 2, [[-116,356,.86,.12],[492,412,.53,-.31],[928,320,.07,-.16]]],
  [157+31/60, 160.1, 1, [[2091,662,1.32,.34],[1479,458,.61,.67],[934,305,.055,.07]]],
  [157+31/60, 160.1, 0, [[395,1333,2.6,.18],[1035,747,1.22,-.43],[1211,454,.63,-.88],[953,322,.04,-.2]]],
  // A single close pass above her head.
  [160.13, 163.63, 0, [[-265,598,1.82,-.32],[436,289,1.51,.34],[920,187,.97,.13],[1367,229,1.12,.56],[1726,463,1.84,-.17],[2230,450,2.38,-.54]]],
  [164+4/60, 166.54, 0, [[2270,770,2.34,-.45],[1379,705,1.24,.6],[865,506,.74,.32],[718,335,.32,.68],[844,286,.03,0]]],
];

const {sin, cos, PI} = Math;
function smooth(x) {
  x = Math.max(0,Math.min(1,x));
  return x*x*(3-2*x);
}

// Open Catmull–Rom spline. Re-evaluating the path also gives the actual
// instantaneous direction and the entire wake on a direct seek.
function at(keys, u) {
  const last=keys.length-1, h=Math.max(0,Math.min(1,u))*last;
  const i=Math.min(last-1,Math.floor(h)), f=h-i;
  const a=keys[Math.max(0,i-1)], b=keys[i], d=keys[i+1], e=keys[Math.min(last,i+2)];
  const out=[];
  for(let n=0;n<4;n++){
    const m=(d[n]-a[n])*.5, r=(e[n]-b[n])*.5, delta=d[n]-b[n];
    out.push(b[n]+f*(m+f*((3*delta-2*m-r)+f*(m+r-2*delta))));
  }
  return out;
}

const paper='#fff5df', ink='#131c2b', cinnabar='#f64a32';

function plumage(c, side, bank, stroke, delay, silhouette) {
  c.save();
  // Foreshortening of the two hinged sections. The pinions lag behind
  // the wrist. On an upstroke their tips fold back towards the tail.
  const tilt=side*bank;
  const wrist=.22+.78*cos(.78*stroke+tilt);
  const tips=.28+.72*cos(.96*delay+tilt);
  const bend=Math.max(0,stroke-delay)*26+Math.abs(delay)*8;
  const y=40*wrist, apex=y+74*tips;
  c.scale(1,side);
  c.beginPath();
  c.moveTo(19,5);
  c.bezierCurveTo(24,13*wrist,28,24*wrist,25,y);
  c.bezierCurveTo(20,y+23*tips,-12-bend*.62,apex-6*tips,-54-bend,apex);
  c.quadraticCurveTo(-33-bend,apex-7*tips,-27-bend*.8,apex-15*tips);
  c.lineTo(-38-bend*.8,apex-10*tips);
  c.quadraticCurveTo(-19-bend*.55,apex-26*tips,-15-bend*.4,y+34*tips);
  c.lineTo(-23-bend*.5,y+40*tips);
  c.quadraticCurveTo(-15,y+22*tips,-18,y+14*tips);
  c.lineTo(-20,y+18*tips);
  c.bezierCurveTo(-22,y*.92,-14,y*.55,-25,4);
  c.closePath();
  const shade=smooth(.5+tilt);
  c.fillStyle=silhouette || `rgb(${255-51*shade},${245-35*shade},${223-19*shade})`; c.fill();
  if(silhouette){c.restore();return;}
  c.strokeStyle=ink; c.lineWidth=1.1; c.stroke();
  c.clip();
  // Cut the grain into the paper from the trailing edge.
  c.fillStyle=ink;
  c.beginPath();
  for(let k=0;k<10;k++){
    const q=k/10;
    const x=-46-bend+(39+bend)*q, end=apex-(5+58*q)*tips;
    c.moveTo(13-q*5,y*(1.21-q*.45));
    c.quadraticCurveTo(x+24-q*23,end-21*tips,x-8,end+7*tips);
    c.quadraticCurveTo(x+23-q*26,end-13*tips,13-q*5,y*(1.21-q*.45));
  }
  for(let k=0;k<8;k++){
    c.moveTo(3,(.23+k*.115)*y);
    c.lineTo(-24,(.55+k*.117)*y);
    c.lineTo(-24,(.44+k*.115)*y);
  }
  c.fill();
  c.strokeStyle='#354051'; c.lineWidth=.85;
  c.beginPath(); c.moveTo(14,9); c.quadraticCurveTo(36,y,-2-bend*.4,y+43*tips); c.stroke();
  c.restore();
}

function swallow(c, s, bank, angle, phase, beat, fan, silhouette) {
  const stroke=beat*sin(phase), delay=beat*sin(phase-.82);
  const tail=1+.21*fan+.16*stroke;
  c.save();
  c.scale(s,s);
  c.rotate(.048*stroke);
  c.lineJoin='round';
  // Two streamers on either side of the shorter tail feathers.
  c.save();
  c.translate(-26,0);
  c.rotate(bank*.19-.045*delay);
  c.scale(1,tail);
  c.beginPath();
  c.moveTo(3,5);
  c.quadraticCurveTo(-26,15,-81,31);
  c.quadraticCurveTo(-60,18,-43,9);
  c.lineTo(-51,10); c.lineTo(-34,0); c.lineTo(-51,-10); c.lineTo(-43,-9);
  c.quadraticCurveTo(-60,-18,-81,-31);
  c.quadraticCurveTo(-26,-15,3,-5);
  c.closePath(); c.fillStyle=silhouette||paper; c.fill(); c.strokeStyle=silhouette||ink; c.lineWidth=1; c.stroke();
  c.beginPath();
  for(const d of [-1,1]) {
    c.moveTo(-58,20*d); c.lineTo(-13,d*5); c.lineTo(-27,d*6);
    c.moveTo(-45,d*8); c.lineTo(-18,0); c.lineTo(-37,d*4);
  }
  c.fillStyle=silhouette||ink; c.fill();
  c.restore();
  plumage(c, 1,bank,stroke,delay,silhouette);
  plumage(c,-1,bank,stroke,delay,silhouette);
  // The throat rolls underneath the head as the bird crosses vertical.
  c.beginPath();
  c.moveTo(-41,0); c.bezierCurveTo(-29,-6,-14,-13,1,-13);
  c.quadraticCurveTo(12,-13,18,-9); c.quadraticCurveTo(34,-12,37,-2);
  c.lineTo(49,1); c.lineTo(37,3); c.quadraticCurveTo(32,10,19,9);
  c.bezierCurveTo(2,18,-14,12,-41,0); c.closePath();
  c.fillStyle=silhouette||paper; c.fill();
  if(silhouette){c.restore();return;}
  c.lineWidth=.95; c.strokeStyle=ink; c.stroke();
  const view=Math.tanh(3.2*cos(angle));
  c.fillStyle=ink;
  c.beginPath(); c.moveTo(-37,0); c.lineTo(-10,-6); c.lineTo(-21,-1);
  c.lineTo(-7,-3); c.lineTo(-14,0); c.lineTo(-1,2); c.lineTo(-17,4); c.fill();
  c.beginPath(); c.moveTo(43,0); c.quadraticCurveTo(31,-9-view,16,-3-4*view);
  c.quadraticCurveTo(23,-1,16,3-4*view); c.quadraticCurveTo(31,9-view,43,0); c.fill();
  c.scale(1,view<0?-1:1);
  c.fillStyle=paper; c.beginPath(); c.arc(30,-2.6,1.35,0,2*PI); c.fill();
  const opacity=c.globalAlpha;
  c.globalAlpha=opacity*(1-Math.abs(view));
  c.beginPath(); c.arc(30,2.6,1.35,0,2*PI); c.fill();
  c.globalAlpha=opacity*Math.abs(view);
  c.beginPath();
  c.moveTo(36,2); c.quadraticCurveTo(21,1,10,6); c.quadraticCurveTo(27,16,36,2);
  c.fillStyle=cinnabar; c.fill();
  c.restore();
}

// A caller may also use the same cut-paper bird outside the interlude.
// Width means the open span; angle is clockwise from right. Phase is in cycles.
export function drawSwallow(c,x,y,w,angle=0,phase=0,color=null) {
  if(!(w>0))return;
  c.save();
  c.translate(x,y); c.rotate(angle);
  swallow(c,w/228,.26,angle,2*PI*phase,.94,cos(2*PI*phase),color);
  c.restore();
}

function wake(c,keys,u,span) {
  const length=Math.min(u,.49,1.06/span);
  if(length<.01)return;
  c.save();
  const a=at(keys,u-length), b=at(keys,u);
  const trail=c.createLinearGradient(a[0],a[1],b[0],b[1]);
  trail.addColorStop(0,'#f64a3200');
  trail.addColorStop(.55,cinnabar);
  trail.addColorStop(1,'#ff7651');
  c.strokeStyle=trail;
  c.beginPath();
  for(let i=0;i<=24;i++) {
    const p=at(keys,u-length*(1-i/24));
    if(i) c.lineTo(p[0],p[1]); else c.moveTo(p[0],p[1]);
  }
  c.lineWidth=2.05;
  c.globalAlpha*=.91;
  c.stroke();
  c.fillStyle=paper;
  for(let i=2;i<22;i+=3) {
    const p=at(keys,u-length*(1-i/24));
    const r=1.5*p[2]+.42;
    c.beginPath(); c.arc(p[0]+(24-i)*sin(i*38)*.8,p[1]+(24-i)*cos(i*6)*.55,r,0,2*PI); c.fill();
  }
  c.restore();
}

function ember(c,x,y,opacity) {
  if(opacity<=0)return;
  c.save(); c.globalAlpha*=opacity;
  const glow=c.createRadialGradient(x,y,1,x,y,76);
  glow.addColorStop(0,'#ffefd9'); glow.addColorStop(.08,'#ef7044bb');
  glow.addColorStop(.25,'#df49242f'); glow.addColorStop(1,'#ef492300');
  c.fillStyle=glow; c.fillRect(x-76,y-76,152,152);
  c.fillStyle=paper; c.beginPath(); c.arc(x,y,4.5,0,2*PI); c.fill(); c.restore();
}

export function drawInterlude(c,t,data,resources) {
  if(t<134.593 || t>=167.982875)return;
  ember(c,950,409,smooth((t-134.72)*2.6)*smooth((135.42-t)*4));
  for(const [start,end,id,keys] of paths) {
    if(t<start || t>=end)continue;
    const u=(t-start)/(end-start);
    const [x,y,s,bank]=at(keys,u);
    const a=at(keys,u-.005), b=at(keys,u+.005);
    c.save();
    c.globalAlpha*=Math.min(1,.62+s*.7)*smooth((t-start)*10)*smooth((end-t)*9);
    if(!id)wake(c,keys,u,end-start);
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const phase=t*2*PI*(4.32+.14*id)+id*2.7;
    const beat=.1+.9*smooth(.24+.94*sin(t*4.36+id*2.2));
    c.translate(x,y); c.rotate(angle);
    swallow(c,s,bank,angle,phase,beat,cos(t*4+id));
    c.restore();
  }
  ember(c,844,286,smooth((t-166.29)*5)*smooth((167.94-t)*1.5));
}
