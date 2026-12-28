// Directional light from the star. Cache a small number of source-space
// mattes. No blur/filter of the original eyes, face or ink contours.
const cache=new WeakMap();
function foil(r,image,right,warm){
 let bySide=cache.get(image);
 if(!bySide){bySide=new Map();cache.set(image,bySide)}
 const key=2*Number(right)+Number(warm);
 if(bySide.has(key))return bySide.get(key);
 const h=Math.min(1140,image.height),w=Math.round(h*image.width/image.height);
 const plate=r.makeCanvas(w,h),c=plate.getContext('2d'),s=right?-1:1;
 // The thin side of the rim is hot. A wider, softer trace further in is
 // cut from the same alpha. An opaque cel can never spill into the scenery.
 c.drawImage(image,0,0,w,h);
 c.globalCompositeOperation='source-in';
 const glow=c.createLinearGradient(right?w:0,.33*h,right?0:w,.65*h);
 const amber=warm?'#ff9e43':'#bceeff';
 glow.addColorStop(0,warm?'#ffdb76':'#eeffff');
 glow.addColorStop(.29,amber);
 glow.addColorStop(.64,warm?'#ff45159b':'#3397ef84');
 glow.addColorStop(.97,warm?'#ef201700':'#2c48ed00');
 c.fillStyle=glow;c.fillRect(0,0,w,h);
 c.globalCompositeOperation='destination-out';
 for(const [off,opacity] of [[4.3,.52],[10,.44],[21,.4],[43,.49]]){
  c.globalAlpha=opacity;
  c.drawImage(image,s*off*h/1080,off*(warm?.46:.67)*h/1080,w,h);
 }
 bySide.set(key,plate);
 return plate;
}

export function expose(c,r,key,image,x,y,w,h,cold){
 const {heat,pulse,hold,t}=r.light62;
 if(key==='hand'||(t>=90.22&&t<112.71))return;
 const ratio=Math.max(0,Math.min(1,(heat-.30)/.27));
 for(const warm of [false,true]){
  const weight=warm?ratio:1-ratio;
  if(weight<.001)continue;
  const a=(warm?.46+.4*heat:cold?.39:.23)*(1+.19*pulse)*(1-.46*hold);
  const mask=foil(r,image,x<960,warm);
  c.save();c.globalAlpha*=weight*Math.min(1,a);
  c.drawImage(mask,x-w*.5,y-h,w,h);c.restore();
 }
}
