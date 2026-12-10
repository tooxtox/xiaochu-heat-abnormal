import * as THREE from '../node_modules/three/build/three.module.js';
import { createBlackStar, skyDome } from './v18_city_3d.mjs';
import { createCityInkWrap } from './v35_city_ink_wrap.mjs';

const tau = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
const random = n => THREE.MathUtils.euclideanModulo(Math.sin(n * 39.715 + .91) * 84272.975, 1);
const cube = new THREE.BoxGeometry();
const ball = new THREE.SphereGeometry(1, 20, 12);
const prism = new THREE.CylinderGeometry(1, 1, 1, 8);
const dummy = new THREE.Object3D();
const axis = new THREE.Vector3(0, 1, 0);

function boxRows(parent, rows, emissive = false) {
  const material = emissive ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(cube, material, rows.length);
  rows.forEach(([x,y,z,w,h,d,color,yaw=0,roll=0], i) => {
    dummy.position.set(x,y,z);
    dummy.scale.set(w,h,d);
    dummy.rotation.set(0,yaw,roll);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    mesh.setColorAt(i,new THREE.Color(color));
  });
  parent.add(mesh);
  return mesh;
}

function solid(parent, geometry, color, at, scale, basic = false) {
  const material = basic ? new THREE.MeshBasicMaterial({color}) : new THREE.MeshLambertMaterial({color});
  const mesh = new THREE.Mesh(geometry,material);
  mesh.position.set(...at);
  mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

function rod(parent, a, b, radius, color, basic = false) {
  const from = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  end.sub(from);
  const mesh = solid(parent,prism,color,a,[radius,end.length(),radius],basic);
  mesh.position.addScaledVector(end,.5);
  mesh.quaternion.setFromUnitVectors(axis,end.normalize());
  return mesh;
}

function ring(parent, radius, thickness, color, at, angle = 0, sides = 48) {
  const mesh = solid(parent,new THREE.TorusGeometry(radius,thickness,6,sides),color,at,[1,1,1],true);
  mesh.rotation.x = angle;
  return mesh;
}

function stage(horizon, zenith, fog, sun, groundLight, lighting) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(horizon);
  scene.fog = new THREE.FogExp2(fog,.014);
  scene.add(new THREE.HemisphereLight('#d7d1ed',groundLight,1.66));
  const key = new THREE.DirectionalLight(sun,2.05);
  key.position.set(-13,30,9);
  scene.add(key);
  const sky = skyDome();
  const uniforms = sky.material.uniforms;
  uniforms.horizon.value.set(horizon);
  uniforms.zenith.value.set(zenith);
  scene.add(sky);
  scene.userData.characterLight = { key:sun,bounce:lighting,shadow:zenith,sourceX:505 };
  return {scene,sky,uniforms};
}

function setView(camera, position, target, fov, tilt = 0) {
  camera.position.set(...position);
  camera.lookAt(...target);
  camera.rotateZ(tilt);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

function timeFor({ t, shot, music, sceneCue }, start, end) {
  const p = clamp((t-(sceneCue?.start ?? start)) / ((sceneCue?.end ?? end)-(sceneCue?.start ?? start)));
  const shotP = clamp((t-shot.start)/Math.max(.12,shot.end-shot.start));
  return {p,shotP,energy:clamp(music?.energy ?? 0),hit:clamp(music?.onset ?? 0),
    sign:shot.id % 2 ? -1 : 1,t};
}

function lens(stageData, ctx, view, subject, star, ink, radius = 1) {
  const {scene,sky,uniforms}=stageData;
  const { camera,t,cityInk,music } = ctx;
  setView(camera,...view);
  sky.position.copy(camera.position);
  uniforms.time.value=t;
  scene.userData.subject=subject;
  if(star){
    star.corona.quaternion.copy(camera.quaternion);
    star.corona.material.uniforms.heat.value=music?.onset ?? 0;
  }
  scene.userData.star=star?.object.position ?? null;
  ink?.(cityInk,camera,star?.object ?? {visible:false},radius);
  return scene;
}

function starAt(scene, at, radius, rim, discTilt = -.23) {
  const star = createBlackStar(scene);
  star.object.position.set(...at);
  star.object.scale.setScalar(radius);
  star.disc.rotation.set(1.25,-.19,discTilt);
  star.corona.material.uniforms.tint.value.set(rim);
  for (let i=0;i<star.tint.length;i++) star.tint[i].color.set(i%3===0?'#ffb78b':rim);
  return star;
}

function masonryFloor(scene,color,at,size) {
  // Copy-compatible geometry for the existing contour pass.
  return solid(scene,new THREE.BoxGeometry(...size),color,at,[1,1,1]);
}

function dockWater(scene, w, d, at, deep, shallow) {
  const material = new THREE.ShaderMaterial({
    uniforms:{time:{value:0},deep:{value:new THREE.Color(deep)},shallow:{value:new THREE.Color(shallow)}},
    vertexShader:`varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`varying vec3 world;
      uniform float time; uniform vec3 deep; uniform vec3 shallow;
      void main(){
        float z=world.z*.57; float x=world.x;
        float w=sin(z*4.+sin(x*.53-z*.57)*1.29+time*2.4)*.5+.5;
        float l=pow(w,10.)*(.22+.78*pow(sin(x*.16+z*.13+time*.38)*.5+.5,3.));
        float sky=exp(-.026*abs(x+12.+sin(z*.31)*4.))*.48;
        float haze=(1.-smoothstep(-151.,-8.,world.z))*.30;
        gl_FragColor=vec4(mix(deep,shallow,min(.94,l*.56+sky+haze)),1.);
        #include <colorspace_fragment>
      }`,
  });
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(w,d),material);
  surface.rotation.x=-Math.PI/2;
  surface.position.set(...at);
  scene.add(surface);
  return surface;
}

function skyline(rows, lights, offset, count, hues, lamp, floorY=0) {
  for (let i=0;i<count;i++) {
    const x=offset[0]+(i-count/2)*4.5+(random(i+18)-.5)*2.1;
    const z=offset[1]-random(i+11)*19;
    const w=2.2+random(i+41)*3.2, h=4.6+random(i+30)*17.1, d=3.0+random(i+9)*5.7;
    rows.push([x,floorY+h/2,z,w,h,d,hues[i%hues.length]]);
    rows.push([x,floorY+h+.22,z,w*.88,.45,d*.87,hues[(i+1)%hues.length]]);
    for(let j=0;j<Math.floor(h*.55);j++){
      if(random(i*13+j*71)<.48)continue;
      for(let k=0;k<3;k++){
        if(random(i*17+j*33+k*45)<.56)continue;
        lights.push([x+(k-1)*w*.27,floorY+.63+j*1.64,z+d*.5+.019,w*.10,.26,.028,lamp]);
      }
    }
  }
}

function actor(x,y,z,height=3.05) {
  return {position:new THREE.Vector3(x,y,z),height};
}

function swallowViaduct() {
  const set=stage('#d26870','#391a32','#924653','#ffc0a2','#6c4c65','#a7707b');
  const {scene}=set, concrete=[], lamps=[];
  const street=masonryFloor(scene,'#553744',[0,-.8,-41],[180,1.6,172]);
  skyline(concrete,lamps,[0,-70],30,['#553247','#5f4255','#715260'],'#ffd4ab');
  skyline(concrete,lamps,[-6,-40],16,['#744454','#5b4559','#755157'],'#f4b18b');

  // Two stacked freight rails cross above a real city void.
  for(let i=0;i<20;i++){
    const z=15-i*4.5;
    concrete.push([5.7,4.71,z,10.7,.68,4.48,'#6d5665']);
    concrete.push([5.7,0,z,.88,9.5,1.2,'#55394e']);
    concrete.push([5.7,6.35,z,10.7,.12,.22,'#c8a5ac']);
    for(const side of [-1,1]){
      const x=5.7+side*5.0;
      concrete.push([x,5.46,z,.15,.95,.22,'#806874']);
      concrete.push([x,5.9,z-2.25,.17,.11,4.6,'#a89097']);
      lamps.push([x,5.2,z-2.2,.065,.075,4.18,'#ffb882']);
      if(i%2===0)concrete.push([5.7+side*2.3,1.8,z,4.9,.39,.36,'#896474',0,side*.55]);
    }
  }
  for(let i=0;i<12;i++){
    const x=-32+5.8*i, y=9.7+i*.1;
    concrete.push([x,y,-21,5.82,.51,3.05,'#78566c']);
    concrete.push([x,y+.67,-19.5,.16,1.34,.22,'#866c7b']);
    lamps.push([x,y+1.34,-19.55,5.80,.08,.10,'#ffc2a1']);
  }
  const architecture=boxRows(scene,concrete);
  boxRows(scene,lamps,true);
  const ink=createCityInkWrap(scene,street,architecture);
  const star=starAt(scene,[-8,25,-101],13,'#fa5b4f',.28);
  const subject=actor(2.45,5.05,-4);
  const flight=new THREE.BufferGeometry();
  const silhouettes=new Float32Array(66*18);
  const placement=new THREE.BufferAttribute(silhouettes,3).setUsage(THREE.DynamicDrawUsage);
  flight.setAttribute('position',placement);
  const flock=new THREE.Mesh(flight,new THREE.MeshBasicMaterial({color:'#311729',side:THREE.DoubleSide}));
  flock.frustumCulled=false;
  scene.add(flock);

  return ctx=>{
    const {p,t,hit,shotP,sign}=timeFor(ctx,194.233,199.467);
    const rise=smooth((t-196.815875)/2.6);
    for(let i=0;i<66;i++){
      const u=clamp(.15+random(i*7)*.66+p*.24);
      const x=-32+u*66+Math.sin(i*1.06+t)*1.8;
      const y=13+10*Math.sin(u*Math.PI*.88)+(random(i*9+71)-.5)*12;
      const z=-56+random(i*19+1)*39-u*11;
      const wing=.29+random(i*28)*.28, flap=wing*(.25+.58*Math.sin(t*16+i*.4));
      silhouettes.set([x-wing,y+flap,z+.11,x,y,z,x+.03,y-.12,z+.48,
        x,y,z,x+wing,y+flap,z+.08,x+.03,y-.12,z+.48],i*18);
    }
    placement.needsUpdate=true;
    set.uniforms.horizon.value.set('#d26870').lerp(new THREE.Color('#a56870'),rise*.58);
    star.disc.rotation.z=.27+.055*hit;
    return lens(set,ctx,[[-13+p*13+sign*.9,13+p*4,23-p*12-shotP*1.1],[6.8,9+rise*4,-46],49],subject,star,ink,13);
  };
}

function honourExchange() {
  const set=stage('#be8067','#492932','#8b4f4e','#ffe2ad','#805574','#b8774f');
  const {scene}=set, masonry=[], lamps=[];
  const floor=masonryFloor(scene,'#585270',[0,-.75,-18],[79,1.5,99]);
  for(const sign of [-1,1]){
    for(let i=0;i<7;i++){
      const z=10-i*8;
      masonry.push([sign*18,4.4,z,6.2,8.8,8,'#8c6469']);
      masonry.push([sign*12.9,8.91,z,16.5,.4,8.05,'#af807d']);
      masonry.push([sign*9,5.31,z,1.27,10.64,1.36,'#ad8985']);
      masonry.push([sign*6.3,4.4,z,4.7,.65,7.2,'#7a5366']);
      masonry.push([sign*9,10.79,z,1.94,.58,1.94,'#cba094']);
      masonry.push([sign*10.5,.27,z,4.4,.56,7.98,'#855f67']);
      lamps.push([sign*6.4,4.74,z,.09,.09,7.12,'#fbc483']);
      for(let n=0;n<5;n++){
        masonry.push([sign*2.9,.14+n*.2,z-2.7+n*.34,6.6,.24,2.0,'#725865']);
        masonry.push([sign*(11+n*1.25),9.25+n*.21,z-.1,1.13,.17,7.7,'#a87b7d']);
      }
    }
  }
  for(let i=0;i<48;i++){
    const x=-10+20*random(i*22+17), z=-29+39*random(i*17+19);
    const w=.11+1.1*random(i*42);
    masonry.push([x,w*.12,z,w,w*.24,w*.52,'#876b6a',random(i*38)*tau,.14]);
  }
  const architecture=boxRows(scene,masonry);
  boxRows(scene,lamps,true);
  const ink=createCityInkWrap(scene,floor,architecture);
  const star=starAt(scene,[2,23,-90],10,'#ed8e68');
  const subject=actor(-3.7,.79,-3.5);
  const coins=[];
  for(let i=0;i<7;i++){
    const medal = new THREE.Group();
    medal.position.set(-5.9+i*2.1,4.7+Math.sin(i*.89)*1.7,-14-4.5*i);
    medal.userData.origin=medal.position.clone();
    const metal = solid(medal,prism,'#cd9573',[0,0,0],[1.47,.24,1.47]);
    metal.rotation.x=Math.PI/2;
    ring(medal,1.22,.06,'#ffcd8e',[0,0,.15],0,18);
    ring(medal,.84,.034,'#d89a68',[0,0,.18],0,8);
    const medallion=solid(medal,prism,'#9e5961',[0,0,.19],[.37,.052,.37],true);
    medallion.rotation.x=Math.PI/2;
    rod(medal,[0,11,0],[0,1.42,0],.012,'#b18c8c');
    scene.add(medal);
    coins.push(medal);
  }
  return ctx=>{
    const {p,t,sign,shotP,hit}=timeFor(ctx,199.467,204.733);
    const fall=smooth((t-202.322875)/2.4);
    for(let i=0;i<coins.length;i++){
      const medal=coins[i];
      medal.position.y=medal.userData.origin.y-(1+random(i+31)*2.2)*fall;
      medal.rotation.y=(i*.74+p*.7)+Math.sin(t*2+i)*(.09+hit*.06);
      medal.rotation.z=fall*Math.sin(i)*.42;
    }
    return lens(set,ctx,[[3.7-6.6*p+sign*.4,3.7+p*1.5,18-8*p-shotP*1.5],[-.1,5.6,-26],49],subject,star,ink,10);
  };
}

function starObservatory() {
  const set=stage('#6783aa','#24334e','#51536e','#abcfff','#39486c','#64799a');
  const {scene}=set, terraces=[], lamps=[];
  const slab=masonryFloor(scene,'#42506b',[0,-.43,-18],[97,.86,91]);
  skyline(terraces,lamps,[3,-73],30,['#324261','#405173','#525e7a'],'#cce7e7',-5);
  for(let i=0;i<20;i++){
    const a=i*tau/20;
    const x=Math.sin(a)*14,z=-23+Math.cos(a)*14;
    terraces.push([x,1.5,z,.85,3.0,.92,'#8b9db1',a]);
    terraces.push([x,-.07,z,4.8,.59,4.8,'#435673',a]);
    lamps.push([x,3.08,z,.65,.07,.65,'#cdf6f9',a]);
  }
  for(let i=0;i<25;i++){
    const z=12-i*2.05;
    for (const side of [-1,1]){
      terraces.push([side*5.8,.20,z,.35,.40,1.90,'#8c9eb2']);
      lamps.push([side*5.8,.42,z,.07,.06,1.17,'#8debda']);
    }
  }
  const architecture=boxRows(scene,terraces);
  boxRows(scene,lamps,true);
  const ink=createCityInkWrap(scene,slab,architecture);
  const iris=new THREE.Group();
  iris.position.set(1,8.4,-27);
  iris.rotation.x=-.27;
  iris.rotation.y=.21;
  scene.add(iris);
  ring(iris,8.3,.39,'#435878',[0,0,0],0,48);
  ring(iris,7.63,.075,'#c0f3f4',[0,0,.55]);
  ring(iris,6.3,.06,'#94b7d5',[0,0,.49]);
  ring(iris,5.75,.10,'#739dbd',[0,0,.65],0,16);
  const blades=[];
  for(let i=0;i<12;i++){
    const angle=i*tau/12;
    const root=new THREE.Group();
    root.position.set(6.5*Math.cos(angle),6.5*Math.sin(angle),.81);
    root.rotation.z=angle;
    const blade = solid(root,cube,i%2?'#829bb5':'#a3bdd0',[-1.54,-.32,0],[4.43,1.36,.32]);
    blade.rotation.z=.48;
    const tip = solid(root,cube,'#cee7ef',[-1.81,-.76,.18],[3.72,.045,.12],true);
    tip.rotation.z=.48;
    iris.add(root);
    blades.push(root);
  }
  const star=starAt(scene,[5,18,-75],8,'#87ddeb',-.3);
  const subject=actor(-5.4,.06,-8.5);
  return ctx=>{
    const {p,t,sign,shotP,hit}=timeFor(ctx,204.733,209.967);
    const focus=smooth((t-207.309875)/2.7);
    blades.forEach((blade,i)=>{blade.rotation.z=i*tau/12+(focus*.65+hit*.06);});
    star.object.position.x=3.7+.13*Math.sin(t*1.6);
    star.object.position.y=17.3+.68*focus;
    star.disc.rotation.z=-.31+focus*.18;
    return lens(set,ctx,[[10-p*13+sign*.72,5.3+2.5*p,13-p*10-shotP*1.5],[1,8.36,-27],45-focus*3],subject,star,ink,8);
  };
}

function splitBridge() {
  const set=stage('#ac6270','#412437','#785268','#e8bdb0','#494a70','#ad646b');
  const {scene}=set, structures=[],lamps=[];
  const water=dockWater(scene,230,252,[0,-19,-57],'#24243e','#a16579');
  skyline(structures,lamps,[0,-74],32,['#554059','#6a4c65','#5f4d6e'],'#eeb4a6',-17.5);
  const wings=[];
  scene.userData.bridgeWings=wings;
  for(const side of [-1,1]){
    const wing = new THREE.Group(), span=[],lights=[];
    wing.position.set(side*11,1.5,-6);
    for(let i=0;i<16;i++){
      const x=side*(i*1.34-8.7);
      span.push([x,0,0,1.32,.82,6.9,'#7d6271']);
      span.push([x,-.54,3.4,1.32,.53,.18,'#8e6874']);
      span.push([x,.33,-3.35,1.31,.58,.18,'#9b727e']);
      for(const z of [-3.43,3.43]){
        span.push([x,.89,z,.125,1.03,.135,'#b38d8f']);
        lights.push([x,1.47,z,1.34,.056,.070,side<0?'#a6ecdc':'#ffb590']);
      }
    }
    boxRows(wing,span);boxRows(wing,lights,true);
    scene.add(wing);
    wings.push(wing);
    rod(scene,[side*16,-16,-6],[side*16,12,-6],.84,'#796371');
    rod(scene,[side*16,12,-6],[side*27,1.4,1],.13,'#8d7787');
    rod(scene,[side*16,12,-6],[side*26,1.4,-13],.13,'#8d7787');
  }
  const architecture=boxRows(scene,structures);
  boxRows(scene,lamps,true);
  const ink=createCityInkWrap(scene,water,architecture);
  const star=starAt(scene,[8,20,-95],11,'#ed766c',.19);
  const meetingLeft=solid(scene,ball,'#b6fff0',[-2.5,3.4,-5.1],[.36,.36,.36],true);
  const meetingRight=solid(scene,ball,'#ffd8b0',[2.5,3.4,-5.1],[.36,.36,.36],true);
  const cord=rod(scene,[-2.5,3.4,-5.1],[2.5,3.4,-5.1],.055,'#ffe4bf',true);
  const subject=actor(-8.4,1.98,-4.3);
  return ctx=>{
    const {p,t,sign,shotP,hit}=timeFor(ctx,209.967,212.583);
    const connecting=smooth((t-209.982875)/.6),fracture=smooth((t-211.097875)/.37);
    water.material.uniforms.time.value=t;
    wings[0].rotation.z=-.31*fracture;wings[1].rotation.z=.36*fracture;
    wings[0].position.x=-11-.94*fracture;wings[1].position.x=11+1.06*fracture;
    meetingLeft.position.x=-2.4+2.08*connecting-2.6*fracture;
    meetingRight.position.x=2.4-2.08*connecting+2.75*fracture;
    meetingLeft.scale.setScalar(.32+hit*.11);
    meetingRight.scale.copy(meetingLeft.scale);
    cord.scale.y=Math.max(.12,meetingRight.position.x-meetingLeft.position.x);
    cord.visible=connecting>.72&&fracture<.3;
    return lens(set,ctx,[[18-39*p+sign*1.6,10-5.4*p,24-9*p-shotP*1.4],[0,3.2,-17],48,.07*fracture],subject,star,ink,11);
  };
}

function thermalCore() {
  const set=stage('#a34c5c','#391d31','#733949','#f8a697','#5d233a','#b55656');
  set.scene.fog.density=.009;
  const {scene}=set,top=[],lamps=[];
  const platform=masonryFloor(scene,'#4f3447',[0,-9.7,-8],[72,1.2,81]);
  const stack=new THREE.Group();
  stack.position.set(1,1,-15);
  scene.add(stack);
  const chamberFoot=solid(stack,prism,'#50384a',[0,-7.6,0],[9.6,1,9.6]);
  chamberFoot.rotation.y=Math.PI/8;
  for(let i=0;i<12;i++){
    const a=i*tau/12, sx=Math.cos(a), sz=Math.sin(a);
    const position=(r,y)=>[r*sx,y,r*sz];
    rod(stack,position(7.9,-7),position(10.95,12),.35,'#9e676a');
    rod(stack,position(6.6,-6.5),position(8.55,11.2),.13,'#ee8f83',true);
    rod(stack,position(10.6,8.8),position(6.7,14.5),.31,'#ad7276');
    for(let level=0;level<3;level++){
      const y=-5+level*6, p=position(10.5,y);
      top.push([p[0]+1,p[1]+1,p[2]-15,2.65,.62,2.94,'#975e65',-a]);
      lamps.push([p[0]+1,p[1]+1.35,p[2]-15,.59,.073,2.16,'#fca997',-a]);
    }
  }
  for(let i=0;i<12;i++){
    const z=13-i*1.8;
    top.push([-8.6,-.49,z,4.2,.81,1.79,'#6d4a55']);
    top.push([-10.63,.5,z,.16,1.05,.12,'#98646b']);
    top.push([-10.63,1.02,z-.85,.13,.07,1.76,'#c18683']);
    lamps.push([-6.62,-.06,z,.06,.04,.8,'#fcb2a7']);
  }
  const architecture=boxRows(scene,top);
  boxRows(scene,lamps,true);
  const ink=createCityInkWrap(scene,platform,architecture);
  const rings=[
    ring(stack,5.4,.16,'#ff9a8d',[0,-3.6,0],Math.PI/2,36),
    ring(stack,5.9,.22,'#ed6d72',[0,1,0],Math.PI/2,36),
    ring(stack,6.8,.15,'#ffbb9c',[0,5,0],Math.PI/2,36),
    ring(stack,8.7,.13,'#e3a1a0',[0,10.6,0],Math.PI/2,36),
  ];
  const core=solid(stack,ball,'#ff8b76',[0,2.2,0],[2.28,6.3,2.28],true);
  const sheath=solid(stack,new THREE.IcosahedronGeometry(1,1),'#cc6569',[0,1.7,0],[2.83,5.5,2.83]);
  sheath.material.transparent=true;sheath.material.opacity=.41;sheath.material.depthWrite=false;
  const rays=new THREE.PointLight('#ff7668',1320,44,1.6);
  rays.position.set(1,3,-15);
  scene.add(rays);
  const subject=actor(-7.8,-.1,-2.8);
  return ctx=>{
    const {p,t,sign,shotP,hit}=timeFor(ctx,212.583,215.217);
    const heat=smooth((t-213.356875)/.52);
    core.scale.set(2.0+1.26*heat+.35*hit,5.2+heat*2.4,2.0+1.26*heat+.35*hit);
    core.material.color.setRGB(1,.19+.29*heat+.08*hit,.11+.25*heat);
    sheath.rotation.y=t*.7;
    rings.forEach((band,i)=>{
      band.rotation.x=Math.PI/2+heat*Math.sin(i+1)*.47+.11*hit;
      band.rotation.y=heat*Math.sin(i*1.93)*.37;
      band.scale.setScalar(1+heat*(.053+i*.012));
    });
    rays.intensity=400+880*heat+480*hit;
    return lens(set,ctx,[[12-p*20+sign*1.2,13-p*9,16-p*6-shotP],[1,3.2+heat*1.7,-15],49],subject,null,ink);
  };
}

const rejectionStarts=[215.235875,216.006875,216.876875,217.890875,218.893875];
function gravityFault() {
  const set=stage('#cb5366','#532239','#9b5261','#ffc2aa','#542d52','#95616e');
  const {scene}=set,buildings=[],glow=[];
  const floor=masonryFloor(scene,'#554459',[0,-.4,-29],[125,.78,120]);
  skyline(buildings,glow,[1,-81],28,['#684662','#64425b','#8a5167'],'#ffd4ae');
  const spans=[];
  for(let i=0;i<7;i++){
    const span=new THREE.Group(),rows=[],lamps=[];
    const x=(i%2?1:-1)*(5.2+i*.46), z=-2-i*9.4;
    span.position.set(x,i*.66-1.7,z);
    span.userData.base=span.position.clone();
    for(let j=0;j<5;j++){
      const angle=(j-2)*.11;
      rows.push([j*2.1-4.2,0,j-1.5,2.07,.82,10.2,'#99697c',angle]);
      rows.push([j*2.1-4.2,1.3,j-6.3,2.06,2.73,.52,'#82536a',angle]);
      lamps.push([j*2.1-4.2,.45,j-1.5,1.2,.035,.11,'#e28b93',angle]);
      const h=3.6+random((i+18)*43+j)*6.8;
      rows.push([j*2.1-4.2,h*.44,-7.3+j*.89,1.87,h,1.09,'#764b6a',angle]);
      for(let n=1;n<h*.56;n++) lamps.push([j*2.1-4.2,n*1.5,-6.72+j*.89,.52,.23,.035,'#ffd0b0',angle]);
    }
    boxRows(span,rows);boxRows(span,lamps,true);
    scene.add(span);
    spans.push(span);
  }
  for(let i=0;i<62;i++){
    const r=.22+random(i*13)*1.7;
    const x=(random(i*7+19)-.5)*61;
    const z=-(random(i*35)*51);
    buildings.push([x,.19+random(i*91)*.37,z,2.1*r,r*.54,r,'#876174',random(i*41)*tau,random(i*13)*.42]);
  }
  const architecture=boxRows(scene,buildings);
  boxRows(scene,glow,true);
  const ink=createCityInkWrap(scene,floor,architecture);
  const star=starAt(scene,[-9,28,-94],13.7,'#ff755d',-.30);
  const subject=actor(3.2,0,-7.5);
  return ctx=>{
    const {p,t,sign,shotP,hit}=timeFor(ctx,215.217,220.617);
    const stage=rejectionStarts.findLastIndex(mark=>t+1e-8>=mark)+1;
    const cueAge=stage?t-rejectionStarts[stage-1]:0;
    const s=stage-1+smooth(cueAge/.25);
    spans.forEach((group,i)=>{
      const base=group.userData.base;
      const side=i%2?-1:1,section=Math.max(0,s-i*.36);
      group.rotation.z=side*.13+section*side*.123+hit*.065;
      group.rotation.x=-section*.056;
      group.rotation.y=side*section*.10;
      group.position.set(base.x-section*side*.93,base.y+section*(1.14+i*.12),base.z-section*.71);
    });
    star.disc.rotation.z=-.43+hit*.14;
    return lens(set,ctx,[[7-p*9+sign*2.5,4.4+p*6+hit*.4,21-p*11-shotP],[0,8.1+stage*.5,-43],49,sign*(.04+stage*.018)],subject,star,ink,13.7);
  };
}

function brokenVoice() {
  const set=stage('#a58a99','#4b344f','#806a81','#fbd1b4','#565271','#9c5c76');
  const {scene}=set,steps=[],lights=[];
  const paving=masonryFloor(scene,'#635668',[0,-.48,-19],[92,.96,111]);
  for(let i=0;i<26;i++){
    const a=-1.62+i*.135;
    for(let j=0;j<6;j++){
      const r=12+j*1.73;
      const x=Math.sin(a)*r,z=-16-Math.cos(a)*r;
      const h=(j+1)*.47;
      steps.push([x,h*.5,z,2.33,h,1.88,i%4?'#8b7887':'#a48d93',-a]);
      if(j===4&&i%3===0)lights.push([x,h+.046,z,.56,.091,.79,'#ffccaa',-a]);
    }
    if(i%6===1){
      const r=23.1,x=Math.sin(a)*r,z=-16-Math.cos(a)*r;
      steps.push([x,4.8,z,.82,9.6,.77,'#957d8a',-a]);
      steps.push([x,9.77,z,1.44,.45,1.41,'#aa8d97',-a]);
    }
  }
  for(let i=0;i<17;i++){
    const x=-14+random(i*19+3)*28,z=-4-random(i*12+7)*21;
    steps.push([x,.13,z,.65+random(i*22),.24,.40,'#907989',random(i*17)*tau,.18]);
  }
  const architecture=boxRows(scene,steps);
  boxRows(scene,lights,true);
  const ink=createCityInkWrap(scene,paving,architecture);
  const chair=new THREE.Group();
  chair.position.set(-1,.33,-12);
  chair.rotation.y=.36;
  solid(chair,cube,'#997981',[0,.83,0],[1.8,.36,1.59]);
  const back=solid(chair,cube,'#795d73',[0,1.69,-.68],[1.76,1.82,.31]);
  back.rotation.x=-.18;
  for(const sign of [-1,1]){
    rod(chair,[sign*.71,.72,.57],[sign*.78,0,.8],.058,'#b99a9c');
    rod(chair,[sign*.71,.72,-.64],[sign*.94,0,-.72],.051,'#b99a9c');
    boxRows(chair,[[sign*.93,1.23,-.06,.19,.18,1.57,'#b99a9c'],[sign*.90,.98,.4,.11,.66,.09,'#b99a9c']]);
  }
  scene.add(chair);
  const moon=new THREE.Group();
  moon.position.set(-14.7,15,-79);
  const points=[];
  const radius=7;
  for(let i=0;i<=30;i++){
    const a=.48+i*(tau-.96)/30;
    points.push(new THREE.Vector2(Math.cos(a)*radius,Math.sin(a)*radius));
  }
  for(let i=30;i>=0;i--){
    const a=.56+i*(tau-1.12)/30;
    points.push(new THREE.Vector2(2.63+Math.cos(a)*radius*.79,Math.sin(a)*radius*.73));
  }
  const grove=new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points)),new THREE.MeshBasicMaterial({color:'#fdbb9d',side:THREE.DoubleSide,fog:false}));
  moon.add(grove);
  scene.add(moon);
  const sound=[ring(scene,6,.045,'#e2acaa',[0,.2,-15],Math.PI/2,42),ring(scene,7,.027,'#e1adb2',[0,.22,-15],Math.PI/2,42)];
  sound.forEach(mesh=>{mesh.material.transparent=true;mesh.material.depthWrite=false;});
  const subject=actor(3.9,0,-4.6);
  return ctx=>{
    const {p,t,sign,shotP,hit}=timeFor(ctx,220.617,225.85);
    const call=clamp((t-221.470875)/1.5);
    const moonEntry=smooth((t-224.043875)/.66);
    grove.scale.setScalar(.41+.59*moonEntry);
    sound.forEach((mesh,i)=>{
      mesh.visible=call>0&&call<.99;
      mesh.scale.setScalar(.23+call*2.54+i*.20);
      mesh.material.opacity=(1-call)*(.59+hit*.29);
    });
    return lens(set,ctx,[[11-p*22+sign,4.8+p*.35,17-p*11-shotP],[0,3.1+moonEntry*2.2,-18],51],subject,null,ink);
  };
}

const approachLyrics=[225.871875,226.312875,226.744875,227.284875,227.786875,228.285875,228.805875,229.299875];
function eclipseApproach() {
  const set=stage('#bc525e','#4c1c32','#873d52','#ffae8f','#573651','#9b5857');
  set.scene.fog.density=.010;
  const {scene}=set, piers=[], beams=[], lamps=[];
  const water=dockWater(scene,230,260,[0,-3.4,-65],'#372537','#bb6d72');
  skyline(beams,lamps,[0,-90],28,['#785268','#68465a','#865a68'],'#ffbe9b',-1.5);
  for(let i=0;i<20;i++){
    const z=18-5.3*i;
    beams.push([0,-.55,z,12.1,1.1,5.35,'#8d6770']);
    beams.push([0,-1.16,z,7.91,1.41,1.13,'#704957']);
    for(const side of [-1,1]){
      beams.push([side*6,.39,z,.19,.78,.28,'#a97a7d']);
      beams.push([side*6,.79,z-2.52,.18,.09,5.29,'#bb8b8c']);
      lamps.push([side*5.33,.08,z,.15,.07,2.24,'#f1a690']);
    }
  }
  for(let i=0;i<8;i++){
    const z=10-i*8.6;
    const pier=new THREE.Group(), rows=[],trims=[];
    for(const side of [-1,1]){
      rows.push([side*6.52,3.1,z,1.25,7.3,1.17,'#8d6572']);
      rows.push([side*5.07,6.55,z,4.61,.52,.69,'#a47a7d',0,side*.42]);
      rows.push([side*6.51,6.92,z,1.73,.46,1.32,'#aa7880']);
      trims.push([side*5.83,3.83,z+.52,.098,5.65,.082,'#ffae90']);
      rows.push([side*5.42,2.2,z,1.15,.44,1.69,'#825863']);
    }
    boxRows(pier,rows);boxRows(pier,trims,true);
    scene.add(pier);
    piers.push(pier);
  }
  const architecture=boxRows(scene,beams);
  boxRows(scene,lamps,true);
  const atom=starAt(scene,[-8,17,-106],17.6,'#ff755d',-.3);
  const ink=createCityInkWrap(scene,water,architecture);
  const subject=actor(2.7,.05,-12.0);
  return ctx=>{
    const {p,t,sign,shotP,hit}=timeFor(ctx,225.85,229.633);
    const step=approachLyrics.findLastIndex(mark=>t+1e-8>=mark);
    const gate=step<0?0:step+smooth((t-approachLyrics[step])/.23);
    piers.forEach((pier,i)=>{pier.position.y=-1.13*clamp(gate-i);});
    atom.object.position.set(-8-7.8*p,17+15.2*p,-106-5.7*p);
    const radius=16.4+3.88*p+hit*.46;
    atom.object.scale.setScalar(radius);
    atom.disc.rotation.z=-.30+hit*.075;
    water.material.uniforms.time.value=t;
    return lens(set,ctx,[[2.8*sign*(1-p),3.4+p*3.0,23-p*29-shotP],[-4.2-3.2*p,10.1+7.8*p,-85],51],subject,atom,ink,radius);
  };
}

function signalPier() {
  const set=stage('#699a9a','#253f52','#476b77','#bfe4ce','#466778','#789fa7');
  const {scene}=set, piers=[],lamps=[];
  const water=dockWater(scene,207,280,[0,-1.4,-67],'#273c53','#7eaab2');
  skyline(piers,lamps,[6,-84],30,['#55788b','#476d7c','#3d5b70'],'#d9e2ba',-1.3);
  for(let i=0;i<16;i++){
    const z=19-4*i;
    piers.push([0,0,z,8.4,.56,3.95,'#61737d']);
    piers.push([0,-1.43,z,7.6,1.88,.69,'#465465']);
    for(const side of [-1,1]){
      piers.push([side*3.94,.82,z,.14,1.58,.22,'#88a6a4']);
      piers.push([side*3.94,1.61,z-1.93,.10,.087,4.0,'#a2bfbb']);
      if(i%3===0)lamps.push([side*3.94,1.69,z,.21,.10,.38,'#f1eea8']);
    }
  }
  piers.push([0,.09,-37,18.6,.64,15.7,'#718993']);
  piers.push([-10.9,.25,-31,9.4,.74,5.6,'#5b7782']);
  piers.push([-10.9,-1.86,-31,1.12,3.55,1.05,'#566b7b']);
  piers.push([-8.7,.91,-31,4.47,.42,2.21,'#718e97']);
  piers.push([-.8,1.8,-37,5.2,3.1,3.7,'#6d8893']);
  lamps.push([-.8,2.38,-35.14,3.5,.82,.043,'#b2f3d8']);
  const architecture=boxRows(scene,piers);
  boxRows(scene,lamps,true);
  const ink=createCityInkWrap(scene,water,architecture);
  rod(scene,[-1,2.9,-37],[-1,13.4,-37],.096,'#8db1ae');
  for(let i=0;i<5;i++)rod(scene,[-3.3+i*.44,11.1+i*.31,-37],[1.3-i*.44,11.1+i*.31,-37],.047,'#a5c7be');
  const lamp=solid(scene,ball,'#e0ffcf',[-1,13.5,-37],[.21,.21,.21],true);
  const waves=Array.from({length:3},()=>ring(scene,1,.05,'#d7eec5',[-1,13.5,-37],0,32));
  for(const wave of waves){wave.material.transparent=true;wave.material.depthWrite=false;}
  const subject=actor(2.5,.29,-3.1);
  return ctx=>{
    const {p,t,energy}=timeFor(ctx,231.6,238.167);
    water.material.uniforms.time.value=t;
    for(let i=0;i<waves.length;i++){
      const q=clamp(p*1.42-i*.16);
      const wave=waves[i];
      wave.visible=q>0&&q<1;
      wave.scale.setScalar(.25+9*q);
      wave.material.opacity=(1-q)**2*(.55+energy*.2);
    }
    lamp.scale.setScalar(.14+.17*Math.sin(p*Math.PI)**2);
    const result=lens(set,ctx,[[-18+13*p,5.7-2.0*p,18-15*p],[-1,4,-37],49],subject,null,ink);
    for(const wave of waves)wave.quaternion.copy(ctx.camera.quaternion);
    return result;
  };
}

function shutdownDeck() {
  const set=stage('#476974','#25333e','#354653','#b2d1c3','#3b5260','#648d91');
  const {scene}=set, chassis=[],lamps=[],seal=[];
  const hull=masonryFloor(scene,'#4e6770',[0,-.44,-4],[51,.89,70]);
  for(let i=0;i<9;i++){
    const a=i*tau/9, x=Math.cos(a)*6.55,z=-11+Math.sin(a)*6.55;
    chassis.push([x,1.28,z,.73,2.56,2.85,'#678187',-a]);
    chassis.push([x,2.62,z,1.29,.18,2.41,'#9badac',-a]);
    lamps.push([x,2.72,z,.28,.078,1.82,'#afdfcc',-a]);
  }
  for(let i=0;i<16;i++){
    const z=10-i*3.4;
    chassis.push([-8.5,.95,z,.28,1.9,.24,'#719394']);
    chassis.push([-8.5,1.94,z-1.5,.14,.1,3.39,'#8fada9']);
    if(i>1)seal.push([8.8,.29,z,2.6,.58,3.30,'#5b737b']);
  }
  const architecture=boxRows(scene,chassis);
  boxRows(scene,seal);
  const guides=boxRows(scene,lamps,true);
  const ink=createCityInkWrap(scene,hull,architecture);
  const iris=new THREE.Group();
  iris.position.set(0,1.75,-11.5);
  iris.rotation.x=-Math.PI/2;
  scene.add(iris);
  ring(iris,5.68,.20,'#83a3a9',[0,0,0],0,36);
  ring(iris,4.75,.046,'#aaccc3',[0,0,.20],0,45);
  const light=solid(iris,ball,'#d7f2bf',[0,0,.33],[.76,.76,.22],true);
  const shutter=[];
  for(let i=0;i<7;i++){
    const a=i*tau/7;
    const blade=new THREE.Group();
    blade.rotation.z=a;
    blade.position.set(3.94*Math.cos(a),3.94*Math.sin(a),.22);
    const arm=solid(blade,cube,'#5d7b85',[-1.15,0,0],[2.71,1.75,.17]);
    arm.rotation.z=.39;
    iris.add(blade);shutter.push(blade);
  }
  return ctx=>{
    const {t,p}=timeFor(ctx,238.167,242.538);
    const sealage=smooth((t-238.37)/2.94),fade=1-smooth((t-240.94)/.62);
    for(let i=0;i<shutter.length;i++)shutter[i].rotation.z=i*tau/7-sealage*.89;
    guides.material.color.setScalar(fade);
    light.scale.set(.76*fade+.02,.76*fade+.02,.22);
    light.material.color.set('#d7f2bf').multiplyScalar(fade);
    set.uniforms.horizon.value.set('#476974').multiplyScalar(.16+.84*fade);
    set.uniforms.zenith.value.set('#25333e').multiplyScalar(.16+.84*fade);
    return lens(set,ctx,[[6-5*p,6.5+p*1.8,7-13*p],[0,1.4,-11.5],40],null,null,ink);
  };
}

export const finalRooms = {
  24: swallowViaduct,
  25: honourExchange,
  26: starObservatory,
  27: splitBridge,
  28: thermalCore,
  29: gravityFault,
  30: brokenVoice,
  31: eclipseApproach,
  33: signalPier,
  34: shutdownDeck,
};
