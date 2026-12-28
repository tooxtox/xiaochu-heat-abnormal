// Real backing architecture for the moving camera. Coordinates use the same
// metres and origin as layout() and the GLB assets. All runs are instanced.
import * as T from 'three';
import {rnd} from './v48_print.mjs';

function ironwork(root){
 const list=[[],[]],d=new T.Object3D(),up=new T.Vector3(0,1,0);
 function box(x,y,z,w,h,l,tone,basic=0,q=null){
  d.position.set(x,y,z);d.scale.set(w,h,l);d.quaternion.identity();
  if(q)d.quaternion.copy(q);
  d.updateMatrix();list[basic].push([d.matrix.clone(),tone]);
 }
 function span(a,b,r,tone,bar=0){
  const p=new T.Vector3(...a),v=new T.Vector3(...b).sub(p),m=p.addScaledVector(v,.5);
  box(m.x,m.y,m.z,r,v.length()+.016,r,tone,bar,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
 }
 function finish(){
  for(const [i,poses] of list.entries()){
   if(!poses.length)continue;
   const mat=i?new T.MeshBasicMaterial():new T.MeshLambertMaterial();
   const o=new T.InstancedMesh(new T.BoxGeometry(),mat,poses.length);
   o.name=i?'Recessed signals':'Retaining walls and service bridges';
   for(let j=0;j<poses.length;j++){
    const [m,tint]=poses[j];o.setMatrixAt(j,m);o.setColorAt(j,new T.Color(tint));
   }
   o.receiveShadow=true;root.add(o);
  }
 }
 return {box,span,finish};
}
const sides=[-1,1],slate='#233041',recess='#0e1726',steel='#384658',blue='#91dafa',amber='#ff6a2c';
const warehouse=new Set(['relay',3,4,13,17,21]);

function hall(id,{box,span}){
 const server=id===21,iron=id===4||id===3||id===17,hot=iron||id===25||id===11||id===13;
 const line=hot?'#ff8840':blue,frame=hot?'#37272a':slate,wall=hot?'#241c27':'#202c3c';
 const x=server?11.75:id===13?15.5:id===4?21:id===11?9.6:id===3?12.5:15.5;
 const low=server?-10:-4,high=server?12.85:id===13?18:16.75,z1=server?-66:-52,z2=server?23:26;
 const depth=z2-z1,H=high-low,cz=(z1+z2)*.5;
 // The elevator lives below the upper aisle. The far wall and returns need
 // two faces because the camera looks back towards the terminal on its way up.
 box(0,low-.35,cz,x*2+.8,.7,depth,wall);
 box(0,high+.27,cz,x*2+.8,.54,depth,wall);
 for(const z of [z1,z2]){
  box(0,low+H*.5,z,x*2+.7,H,.65,wall);
  const g=z===z1?1:-1;
  for(let i=-3;i<=3;i++){
   box(x*i*.26,low+H*.5,z+g*.6,.37,H,.8,recess);
   box(x*i*.26,low+H*.68,z+g*1.04,.058,3.5,.08,line,1);
  }
 }
 for(const s of sides){
  box(x*s,low+H*.5,cz,.55,H,depth,wall);
  for(let j=0;j<Math.ceil(depth/5);j++){
   const z=z2-2.5-j*5;
   box((x-.33)*s,(high+low)*.5,z,.5,H,4.76,j%3?wall:frame);
   box((x-.73)*s,(high+low)*.5,z+2.38,.61,H,.27,recess);
   for(let k=0;k<4;k++){
    box((x-.66)*s,5.8+k*1.18,z,.22,.73,4.12,recess);
    box((x-.79)*s,6.17+k*1.18,z,.27,.079,4.32,steel);
    if((j+2*k)%5===1)box((x-.88)*s,5.79+k*1.18,z,.12,.062,3.65,line,1);
   }
   if(j%2)span([s*(x-.94),3,z+2.24],[s*(x-.94),10.8,z-2.25],.18,frame);
   if(s===1){
    box(0,high-.35,z,x*2,.7,.46,frame);
    box(0,high-.75,z,6,.08,.11,line,1);
   }
  }
 }
 if(!server){
  box(0,-.52,cz,x*2,.87,depth,frame);
  if(id===4){
   // Finish the wall behind the iris rather than exposing the top of its lock.
   box(0,8.2,-21.1,42,17.1,.76,'#42242a');
   for(let k=-5;k<=5;k++){
    box(4*k,9,-20.2,.37,18,.83,recess);
    box(4*k+.4,11.45,-20.42,2.75,.081,.1,line,1);
    for(let j=0;j<6;j++)box(4*k+.4,11.96+j*.47,-20.55,2.75,.22,.18,'#150f1d');
   }
   for(const s of sides){
    box(1+10.6*s,7.9,-15.96,.41,15.8,.86,'#1e131c');
    box(1+10.6*s,7.9,-15.49,.09,10.5,.12,amber,1);
   }
  }
  if(id===13){
   // The upper shot now looks down into a captive drum rather than at a floating rack.
   for(let k=0;k<32;k++){
    const a=k*Math.PI/16,c=Math.cos(a),s=Math.sin(a),u=13*c,z=-14.5+13*s;
    if(s>.47)continue;
    box(u,6.5,z,.44,13,.44,recess);
    box(12.76*c,3.4,z-.24*s,.043,5.85,.09,k%4?line:'#fff2ae',1);
    const v=a+Math.PI/16;
    for(const y of [.33,9.44,12.76])span([u,y,z],[13*Math.cos(v),y,13*Math.sin(v)-14.5],.24,frame);
   }
  }
  return;
 }
 // No holes between the free-standing racks or beyond the last floor tile.
 box(0,-.57,-10,23.6,.96,68,frame);
 for(const s of sides){
  box(8.52*s,-.55,-51,6.54,.86,22,wall);
  box(5.24*s,-3.7,-49,.41,7.25,12,recess);
  for(let k=0;k<5;k++){
   const z=-43.4-3.98*k;
   box(s*8.94,1.2,z,.76,21.6,.87,frame);
   for(let b=0;b<3;b++)box(s*(8.36-b*.27),.8,z-.78,.13,20.75,.13,steel);
   box(s*7.76,.8,z-.78,.047,20.72,.048,k%2?amber:blue,1);
  }
  for(let i=0;i<27;i++){
   const z=13-i*2.02;
   for(const x of [2.33,3.87]){
    box(s*x,.014,z,.07,.016,1.98,steel);
    box(s*(x+.08),.023,z,.035,.017,1.89,i%6===0?amber:'#6ca0ba',1);
   }
   box(0,.009,z-1,8,.017,.023,recess);
   if(i%3===1)box(s*3.24,.024,z,.36,.018,.058,blue,1);
  }
  for(let j=0;j<11;j++){
   const z=11-j*5.32;
   box(3.68*s,10.47,z,.105,.08,4.4,j>8?amber:blue,1);
   box(3.68*s,10.6,z,.48,.15,4.96,steel);
  }
  // Vertical service lights unveil the lift's movement, also in the reverse angle.
  for(let j=0;j<13;j++){
   const y=-8.6+1.64*j;
   box(s*7.12,y,-50.8,.23,.21,14.3,steel);
   box(s*6.99,y+.12,-51.5,.082,.067,8.85,j%3===0?amber:blue,1);
   box(s*3.79,y,-60,5.45,.18,.22,steel);
   box(s*3.79,y+.12,-59.83,3.82,.068,.054,j%3?blue:amber,1);
  }
 }
 for(const z of [-41.4,-39.8,-38.2,-36.6,-35]){
  box(0,-.23,z,10.5,.35,1.59,slate);
  for(const s of sides)box(s*3.17,-.032,z,.12,.02,1.55,amber,1);
 }
}

// Beyond the original facade lines, put real buildings at staggered depths.
// The second order of silhouettes is low enough to leave the corona visible.
function district(id,{box,span}){
 const hot=![15,16,22,33].includes(id),high=id===27||id===7||id===26||id===14||id===12;
 const low=high?-24:id===32?-39:-13;
 const offset=id===15||id===22?35:id===32?32:27;
 const cold=id===15||id===16;
 const tint=cold?['#697381','#939899','#888591']:hot?['#271622','#3c2630','#331925','#473139']:['#172530','#293854','#1c263d'];
 const shine=hot?amber:'#97c8e2';
 for(let i=0;i<113;i++){
  const n=i*7+id*317,sgn=i%2?1:-1;
  const x=sgn*(offset+12*(i%3)+rnd(n)*8),z=27-9.1*Math.floor(i/6)*1.16+7*rnd(n+40);
  const w=5+9*rnd(n+61),d=6+9*rnd(n+62);
  const top=(id===15?3:high?-5:id===32?-1:1)+(9+13*rnd(n+44))*rnd(n+3)**1.8;
  const h=top-low;
  box(x,top-h*.5,z,w,h,d,tint[i%tint.length]);
  const edge=x-sgn*(w*.5+.06);
  for(let j=0;j<6;j++){
   const y=top-1.31-j*2.75;
   if(y<low+.8)break;
   box(edge,y,z,.13,.74,d*.76,cold?'#536176':recess);
   if((i+j)%3===1)box(edge-sgn*.09,y,z+.13*d,.07,.21,d*(.09+.28*rnd(n+j)),shine,1);
  }
  if(i%4===1){
   box(x,top+1,z,w*.51,2,d*.35,tint[(i+1)%tint.length]);
   box(x,top+3.96,z,.18,5.98,.18,recess);
   box(x,top+7,z,.31,.31,.31,shine,1);
  }
 }
 if(id!==32)box(0,low-1,-50,312,1.25,340,tint[1]);
 for(const s of sides){
  if(high){
   for(let j=0;j<10;j++){
    const z=8-j*10;
    box(s*17,-12.4,z,1.28,22.7,1.14,recess);
    span([s*17,-13,z],[s*17,-3,z-10],.46,slate);
   }
   box(17*s,-2,-39,1.44,1.9,105,slate);
  }
 }
}

// Barriers, rail joints and lamp posts have independent parallax at the edge.
function avenue(id,{box,span}){
 const defs={
  5:[8.7,8,-12],6:[4.82,12,-48],7:[5.65,12,-42],12:[8,15,-22],
  14:[4.89,13,-46],25:[5.91,22,-22],26:[9.35,16,-46],27:[11.33,22,-54],
  30:[5.85,16,-22],31:[4.34,25,-75],32:[9.7,28,-24],
 };
 if(!defs[id])return;
 const [edge,start,end]=defs[id],y=id===27?1.96:0;
 for(const s of sides){
  for(let z=start,i=0;z>=end;i++,z-=4.6){
   const x=s*edge;
   box(x,y+.39,z,.124,.78,.15,slate);
   box(x,y+.63,z,.146,.083,.172,'#ffb14c',1);
   box(x,y+.36,z-2.3,.106,.075,4.6,steel);
   if(i%3===1){
    box(x,y+2.13,z,.13,4.26,.16,recess);
    box(x-s*.22,y+4.18,z,.63,.13,.2,steel);
    box(x-s*.38,y+4.12,z,.37,.135,.13,'#ffac51',1);
    span([x,y+3.58,z],[x-s*.42,y+4.08,z],.052,recess);
   }
  }
 }
}

// When the tessellated road is pulled into the star, there is a lower city
// beneath it, with a layer of hot rock exposed in the wake of the last plates.
function foundation(scene){
 const floor=new T.Mesh(new T.PlaneGeometry(580,580),new T.ShaderMaterial({
  vertexShader:`varying vec3 pt;
  void main(){vec4 wp=modelMatrix*vec4(position,1.);pt=wp.xyz;
    gl_Position=projectionMatrix*viewMatrix*wp;}`,
  fragmentShader:`varying vec3 pt;
  float h(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1031,.1137,.1271));q+=dot(q.yzx,q+19.2);
   return fract((q.x+q.z)*q.y);
  }
  float n(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
  }
  void main(){
   vec2 p=pt.xz*vec2(.31,.15);
   float k=n(p*.6)+n(p*1.55)*.51+n(p*3.3)*.24+n(p*9.)*.13;
   float d=length(cameraPosition-pt);
   float l=sin(p.x*.95+sin(p.y)+k*3.36);
   float spread=smoothstep(3.,21.,-pt.z);
   float seam=1.-smoothstep(.0,.09+fwidth(l),abs(l));
   float ridge=pow(1.-abs(l),5.)*(.10+.12*spread);
   float glint=pow(max(.0,1.-abs(k-.83)),6.)*(.45+.55*n(p*.37));
   vec3 c=vec3(.014,.005,.015)*(.2+.84*k);
   c+=vec3(1.18,.117,.001)*(ridge+seam*.88)*glint;
   c+=vec3(.36,.027,.008)*glint*glint;
   c*=.15+.85*spread;
   gl_FragColor=vec4(mix(c,vec3(.12,.009,.006),smoothstep(32.,128.,d)),1.);
  }`
 }));
 floor.name='Subgrade · exposed igneous seams';floor.rotation.x=-Math.PI*.5;
 floor.position.set(0,-2.42,-37);scene.add(floor);
}

export function extendSets(scene,id){
 const env=ironwork(scene);
 if(id===32)foundation(scene);
 if(id===2){
  const {box}=env;
  for(const sign of sides){
   box(6.49*sign,3.65,-41,.44,8.16,154,slate);
   for(let k=0;k<24;k++){
    box(6.18*sign,3.14,16-6*k,.3,6.24,.16,recess);
    box(6.16*sign,4.41,15-6*k,.14,.14,4.73,'#597b98',1);
   }
  }
  box(0,3.3,-63.7,14,9,.5,recess);
  box(0,7.42,-44,14,.63,153,recess);
  box(0,-.26,-40,14,.43,146,recess);
 }
 if(id===11){
  const {box}=env;
  box(0,-.64,-36,124,.83,118,'#1e121c');
  for(let k=0;k<13;k++){
   const x=(k-6)*5.4;
   const height=1.32+5.7*rnd(k*47);
   box(x,height*.5-.3,-49.4,5.31,height,8.3,slate);
   box(x,height-.61,-45.2,4.44,.081,.084,amber,1);
  }
 }
 if(warehouse.has(id))hall(id,env);
 if([5,6,7,9,12,14,15,16,22,25,26,27,30,31,32,33].includes(id))district(id,env);
 avenue(id,env);
 env.finish();
}
