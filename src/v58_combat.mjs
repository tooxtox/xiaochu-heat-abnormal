// Seekable illustrated impact poses and world-anchored destruction.
import * as T from 'three';
const TAU=Math.PI*2, clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const rnd=x=>{const v=Math.sin(x*62.198+23.43)*43758.5453;return v-Math.floor(v)};
export function comicClock(e){
 const t=e.hit,visual=t<0?Math.ceil(t*12-1e-6)/12:Math.floor(t*12+1e-6)/12;
 return {...e,age:e.age+visual-t,hit:visual,build:Math.round(e.build*15)/15};
}
export function makeBreakables(scene,place,v62=false){
 const root=new T.Group(),defs=[],smokeSeeds=[];scene.add(root);
 let seed=0;
 function solid(x,y,z,w,h,d,color,div,kind){
  const id=++seed,nx=div[0],ny=div[1],nz=div[2];
  for(let j=0;j<nx;j++)for(let k=0;k<ny;k++)for(let l=0;l<nz;l++){
   const q=++seed,px=x+(j+.5-nx/2)*w/nx,py=y+(k+.5-ny/2)*h/ny,pz=z+(l+.5-nz/2)*d/nz;
   const arrival=Math.max(.03,(z+63)/70*.26)+.045*rnd(id);
   defs.push({px,py,pz,size:[w/nx,h/ny,d/nz],color,arrival,side:Math.sign(x)||1,phase:q,kind});
  }
  if(kind===1)smokeSeeds.push({x,y:y+h*.18,z,arrival:Math.max(.03,(z+63)/70*.26),num:id});
 }
 const colors=place===1?['#927c74','#483b46','#b2a08c']:place===2?['#49647a','#29394a','#87b7c5']:['#906260','#3d3040','#c58a74'];
 for(let j=0;j<8;j++){
  const z=5-j*7.1;
  for(const s of [-1,1]){
   const x=s*(place===2?3.45:3.85);
   solid(x,.68,z,.17,1.36,.20,colors[1],[1,3,1],1);
   solid(x,.38,z-3.52,.13,.12,7.02,colors[0],[1,1,6],0);
   solid(x,1.05,z-3.52,.13,.11,7.02,colors[1],[1,1,6],0);
   if(j%2===0){
    const cx=x+s*.69,cy=place===2?1.18:1.4;
    solid(cx,cy,z-.78,.96,cy*1.98,1.48,colors[0],[2,4,3],1);
    solid(cx-s*.52,cy+.45,z-.78,.10,.64,1.24,colors[2],[1,2,4],0);
    solid(cx,cy*2.05,z-.78,1.08,.18,1.62,colors[1],[2,1,3],0);
   }
  }
  if(j%3===0){
   const y=3.95+j*.21;
   solid(-2.85,y,z,2.51,.41,.27,colors[1],[4,2,1],1);solid(2.85,y,z,2.51,.41,.27,colors[1],[4,2,1],1);
   solid(2.85,y-.60,z+.22,1.45,.83,.16,colors[0],[4,3,1],1);
   solid(2.85,y-.60,z+.32,1.21,.40,.04,colors[2],[3,2,1],0);
  }
 }
 // Mount each hanging sign to the post beneath it. Put the new fragments
 // last so existing trajectories retain the same random seed on every cut.
 if(v62)for(let j=0;j<8;j+=3){
  const y=3.95+j*.21,z=5-j*7.1;
  for(const s of [-1,1]){
   const x=s*(place===2?3.45:3.85);
   solid(x,(y+1.31)*.5,z,.174,y-1.31,.185,colors[1],[1,5,1],0);
   solid(x,y*.79,z,.19,.29,.20,colors[2],[1,1,1],0);
   solid(s*2.21,y-.2,z+.15,.9,.07,.08,colors[2],[2,1,1],0);
  }
 }
 const material=new T.MeshLambertMaterial({color:0xffffff,emissive:'#201525',emissiveIntensity:.18});
 const fragments=new T.InstancedMesh(new T.BoxGeometry(),material,defs.length);root.add(fragments);fragments.frustumCulled=false;defs.forEach((o,i)=>fragments.setColorAt(i,new T.Color(o.color)));
 const bill=new T.PlaneGeometry(1,1);
 const dustFrag=`varying vec2 v;uniform float opacity,age,seed;void main(){vec2 p=(v-.5)*2.;float rr=length(p);float a=atan(p.y,p.x);float billow=rr+.12*sin(a*7.+seed)+.08*sin(a*13.-age*3.);float inside=1.-smoothstep(.65,1.,billow);float fleck=fract(sin(dot(floor(p*33.),vec2(27.13,56.71))+seed)*12341.5);vec3 c=mix(vec3(.20,.11,.17),vec3(.63,.49,.54),.5+.5*sin(rr*7.+age));gl_FragColor=vec4(c,opacity*inside*(.73+.27*fleck));}`;
 const dust=smokeSeeds.map((o,j)=>{
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{opacity:{value:0},age:{value:0},seed:{value:j*.87}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:dustFrag});
  const q=new T.Mesh(bill,m);root.add(q);return q;
 });
 const d=new T.Object3D();
 return function update(e,camera,visible){
  root.visible=visible;if(!visible)return 0;
  const hit=e.lens==='after'?Math.max(1.35,e.hit+1.8):e.hit, strength=e.lens==='after'?.9:e.strength,energy=strength>.30;
  let count=0;
  defs.forEach((o,i)=>{
   const dt=energy?Math.max(0,hit-o.arrival):0,seed=o.phase,travel=Math.min(dt,2.2)*(2.5+6.8*rnd(seed))*strength;
   let dx=0,dy=0,dz=0,ax=0,ay=0,az=0;
   if(dt>0){
    count++;dx=o.side*travel*(.65+.52*rnd(seed+1));dz=travel*(.35+.78*rnd(seed+3));
    dy=Math.max(-o.py+o.size[1]*.26,(4+9*rnd(seed+5))*dt-6.3*dt*dt);
    const stopped=Math.min(dt,1.5);ax=stopped*(rnd(seed+12)-.5)*11;ay=stopped*(rnd(seed+9)-.5)*8;az=stopped*(rnd(seed+4)-.5)*10;
   }
   d.position.set(o.px+dx,o.py+dy,o.pz+dz);d.rotation.set(ax,ay,az);
   const k=dt>0?1-clamp(dt*.35)*.17:1;d.scale.set(o.size[0]*k,o.size[1]*k,o.size[2]*k);d.updateMatrix();fragments.setMatrixAt(i,d.matrix);
  });fragments.instanceMatrix.needsUpdate=true;
  dust.forEach((q,j)=>{const o=smokeSeeds[j],dt=hit-o.arrival-.07;q.visible=energy&&dt>0&&dt<2.55;if(!q.visible)return;
   q.position.set(o.x+Math.sign(o.x)*dt*1.5,o.y+dt*2.3,o.z+dt*3.5);q.quaternion.copy(camera.quaternion);q.scale.setScalar(1.3+dt*4.1);
   const u=q.material.uniforms;u.opacity.value=.48*strength*ease(dt/.13)*(1-ease((dt-.50)/2.05));u.age.value=dt;
  });return count;
 };
}
export function celEnergy(c,e,center){
 const strength=e.strength,hit=e.hit;if(strength<.30)return;
 const X=(.5+.5*center.x)*1920,Y=(.5-.5*center.y)*1080;
 if(!Number.isFinite(X)||!Number.isFinite(Y)||X< -400||X>2320||Y< -400||Y>1480)return;
 const frame=Math.round((hit+10)*12),priming=hit<0?ease((e.build-.15)/.82):0,force=hit>=0?1-ease((hit-.23)/1.42):0;
 c.save();c.lineCap='round';c.lineJoin='round';
 function lightning(points,color,width,alpha){
  c.globalAlpha=alpha;c.strokeStyle='#160d24';// Taper, hard highlights and branches make each exposure resemble an ink drawing.
  for(let j=1;j<points.length;j++){const q=j/(points.length-1),taper=Math.max(.16,Math.sin(q*Math.PI)*.85+.15),a=points[j-1],b=points[j];
   c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.strokeStyle='#26103d';c.lineWidth=width*taper+2.8;c.stroke();c.strokeStyle=color;c.lineWidth=width*taper;c.stroke();c.strokeStyle='#efffff';c.lineWidth=Math.max(.65,width*taper*.35);c.stroke();
   if(j%4===1&&q>.15&&q<.8){let dx=(b[0]-a[0])*.56,dy=(b[1]-a[1])*.56;c.strokeStyle=color;c.lineWidth=Math.max(1,width*taper*.52);c.beginPath();c.moveTo(b[0],b[1]);c.lineTo(b[0]+dx-dy*.4,b[1]+dy+dx*.4);c.stroke();}
  }
 }
 if(priming>0){
  const tight=1-ease(e.build),radius=110+240*tight;
  for(let k=0;k<10;k++){
   const angle=TAU*k/10+frame*.027+Math.sin(frame*.91+k)*.045,reach=(.6+rnd(k+6)*.72)*(350+180*priming),pts=[];
   for(let j=0;j<=11;j++){const q=j/11,r=radius+reach*(1-q)*(.6+.4*(1-q)),a=angle+(j*.075+Math.sin(j*2.6+k+frame*.75)*.055)*(-1+2*(k%2));pts.push([X+r*Math.cos(a),Y+r*.84*Math.sin(a)]);}
   lightning(pts,k%3===0?'#66fbe8':k%3===1?'#b66aff':'#f38afa',2+5*priming*(k%2),.55*priming*strength);
  }
 }
 if(force>0){
  for(let k=0;k<15;k++){
   const angle=k/15*TAU+.19*Math.sin(k*2.7+frame*1.6),r0=45+Math.max(0,hit)*750,reach=140+460*rnd(k*7+frame),pts=[];
   for(let j=0;j<=13;j++){const q=j/13,r=r0+q*reach,a=angle+(.15*Math.sin(q*14+k+frame)+.041*Math.sin(q*49+k*4+frame*.67))*Math.sin(q*Math.PI);pts.push([X+Math.cos(a)*r,Y+.92*Math.sin(a)*r]);}
   lightning(pts,k%4===0?'#53e8ef':'#aa5bfd',3+force*(k%3===0?14:4),.40+force*.50);
  }
  for(let k=0;k<24;k++){
   const a=k*TAU/24+rnd(k+frame)*.08,r=520+340*rnd(k+19),reach=80+280*rnd(k*7+2);
   c.globalAlpha=force*.58;c.fillStyle=k%5===0?'#c8fff0':k%3===0?'#e9a5ff':'#fff2ef';
   c.beginPath();c.moveTo(X+Math.cos(a)*r,Y+Math.sin(a)*r);c.lineTo(X+Math.cos(a+.008)*(r+reach),Y+Math.sin(a+.008)*(r+reach));c.lineTo(X+Math.cos(a-.012)*(r+reach),Y+Math.sin(a-.012)*(r+reach));c.fill();
  }
 }
 c.restore();
}
