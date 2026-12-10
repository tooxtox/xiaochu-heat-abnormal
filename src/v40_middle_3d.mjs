import * as THREE from '../node_modules/three/build/three.module.js';

const TAU = Math.PI * 2;
const mix = (a, b, p) => a + (b - a) * p;
const clamp = n => Math.max(0, Math.min(1, n));
const ramp = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
const vector = (x, y, z) => new THREE.Vector3(x, y, z);
const salt = n => Math.sin(n * 117.171 + 7.299) * 25781.4837;
const sample = n => salt(n) - Math.floor(salt(n));
const cube = new THREE.BoxGeometry(1, 1, 1);
const whiteLambert = new THREE.MeshLambertMaterial();
const whiteEmit = new THREE.MeshBasicMaterial();
const transform = new THREE.Object3D();

function blocks(scene, rows, material = whiteLambert) {
  if (!rows.length) return;
  const instance = new THREE.InstancedMesh(cube, material, rows.length);
  const color = new THREE.Color();
  for (let i = 0; i < rows.length; i++) {
    const [x, y, z, w, h, d, tint, yaw = 0, roll = 0] = rows[i];
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.set(0, yaw, roll);
    transform.updateMatrix();
    instance.setMatrixAt(i, transform.matrix);
    instance.setColorAt(i, color.set(tint));
  }
  scene.add(instance);
  return instance;
}

function linework(scene, vertices, color, opacity = .67) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  scene.add(lines);
  return lines;
}

function insert(scene, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}

function torus(scene, x, y, z, radius, tube, color, sideCount = 72, lit = false) {
  const material = lit ? new THREE.MeshLambertMaterial({ color }) : new THREE.MeshBasicMaterial({ color });
  return insert(scene, new THREE.TorusGeometry(radius, tube, 6, sideCount), material, x, y, z);
}

function set(scene, options) {
  const { horizon, sky, ground, accent, shadow, fog = .025, intensity = 2 } = options;
  scene.background = new THREE.Color(horizon);
  scene.fog = new THREE.FogExp2(horizon, fog);
  scene.add(new THREE.HemisphereLight(sky, ground, intensity));
  const sun = new THREE.DirectionalLight(sky, .9);
  sun.position.set(-6, 12, 5);
  scene.add(sun);
  scene.userData.characterLight = { key: sky, bounce: accent, shadow, sourceX: 740 };
}

function aim(camera, eye, target, fov = 43, roll = 0) {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.position.set(...eye);
  camera.lookAt(...target);
  if (roll) camera.rotateZ(roll);
}

function actor(scene, x, y, z, height = 2.08) {
  const subject = scene.userData.subject ??= { position: vector(0, 0, 0), height };
  subject.position.set(x, y, z);
  subject.height = height;
}

function phase(t, cue) { return clamp((t - cue.start) / (cue.end - cue.start)); }

function cameraScale(shot) {
  if (shot.mode === 'portrait') return .62;
  if (shot.mode === 'hand' || shot.mode === 'eye') return .78;
  return shot.mode === 'wide' ? .98 : 1;
}

function dust(scene, count, stretch, center, color, size, opacity) {
  const vertices = [];
  for (let i = 0; i < count; i++) {
    for (let axis = 0; axis < 3; axis++) vertices.push(center[axis] + stretch[axis] * (sample(i * 13 + axis * 37) - .5));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(points);
  return points;
}

function lightShaft(scene, from, to, radius, color, opacity) {
  const start = vector(...from), end = vector(...to), direction = end.clone().sub(start);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { tint: { value: new THREE.Color(color) }, strength: { value: opacity } },
    vertexShader: 'varying vec2 uvp; void main(){uvp=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 uvp; uniform vec3 tint; uniform float strength;
      void main(){float a=smoothstep(.0,.20,uvp.y)*(1.-smoothstep(.65,1.,uvp.y));
      gl_FragColor=vec4(tint,a*strength*(.78+.22*sin(uvp.x*6.283)));}`,
  });
  const mesh = insert(scene, new THREE.CylinderGeometry(.38, radius, direction.length(), 18, 1, true), material);
  mesh.position.copy(start).add(end).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(vector(0, 1, 0), direction.normalize());
  return mesh;
}

function water(scene, x, y, z, width, depth, low, high) {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, charge: { value: 0 }, low: { value: new THREE.Color(low) },
      high: { value: new THREE.Color(high) }, brine: { value: new THREE.Color('#d85e63') } },
    vertexShader: `varying vec3 p; varying vec3 world;
      void main(){p=position;world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `uniform vec3 low, high, brine; uniform float time, charge; varying vec3 p, world;
      void main() {
        vec2 q=p.xy; vec3 eye=normalize(cameraPosition-world);
        float wave=sin(q.y*2.8+sin(q.x*.43+time*1.12)*1.75+time*1.7);
        float ripple=sin(q.y*8.4+q.x*.75+sin(q.x*1.81-time*.87)+time*2.);
        float edge=pow(max(0.,wave*.48+ripple*.48),9.);
        float smoothglint=pow(1.-abs(eye.y),2.4)*(.21+.30*wave);
        float cloud=.5+.5*sin(q.x*.48+q.y*.43+time*.73);
        vec3 light=mix(high,brine,charge*(.28+.65*cloud));
        gl_FragColor=vec4(mix(low,light,.18+smoothglint*.44+edge*.55)+light*edge*.29,1.);
        #include <colorspace_fragment>
      }`,
  });
  const surface = insert(scene, new THREE.PlaneGeometry(width, depth), material, x, y, z);
  surface.rotation.x = -Math.PI / 2;
  return material.uniforms;
}

function memoryAtrium() {
  const scene = new THREE.Scene();
  set(scene, { horizon: '#9f8d7b', sky: '#ffebc8', ground: '#736467', accent: '#ab805f', shadow: '#3c3740', fog: .024, intensity: 2.2 });
  const shell = [[0,-.42,-10,38,.8,54,'#9c8a76'],[0,9.65,-13,31,.65,43,'#898482']];
  const copper = [], glass = [], sun = [], detail = [];
  const glassMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: .23, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const z = 7 - i*4.5;
    for (const sign of [-1, 1]) {
      shell.push([sign*11.5,3.65,z,.36,7.25,.43,'#a8927d'],
        [sign*11.28,.54,z-2.05,.46,1.08,4.36,'#746f69']);
      copper.push([sign*11.43,7.75,z,1.17,.26,4.5,'#706259'],
        [sign*9.12,8.60,z,5.4,.27,.49,'#93806d', 0, sign*-.37]);
      glass.push([sign*11.56,4.14,z-2.2,.05,6.19,4.10,i%2 ? '#efc99f' : '#d6c9b5']);
      for (let tier=0;tier<4;tier++) {
        const x=sign*(8.9+tier*.67);
        shell.push([x,.18+tier*.17,z-2.22,.68,.35+tier*.34,4.35,'#a99886']);
        copper.push([x-sign*.23,.37+tier*.34,z-2.22,.04,.022,4.1,'#746565']);
      }
      for (let n=0;n<4;n++) {
        const h=1.2+n*1.62;
        detail.push(sign*11.50,h,z-.12,sign*11.50,h,z-4.12);
      }
      sun.push([sign*6.79,9.1,z-1.9,2.32,.055,3.72,'#ecd4b3']);
    }
    detail.push(-8.6,.015,z,8.6,.015,z);
  }
  for (let i=0;i<25;i++) {
    const x = -10.7 + i*.86;
    detail.push(x,.012,7.8,x,.012,-32.5);
  }
  shell.push([0,1.42,-26.85,11.2,2.85,8.5,'#ae967e']);
  copper.push([0,2.87,-24.2,11.8,.18,7.03,'#8d7061'],[-3.9,3.39,-21.52,1.8,.96,1.1,'#c2a184']);
  // An open lightwell replaces the last window; shelves recede behind its floor ledge.
  for (let i=0;i<11;i++) {
    const x=-4.6+i*.93;
    shell.push([x,5.25,-28.2,.37,5.2,1.15,'#89746c']);
    sun.push([x+.19,5.29,-27.61,.033,5.02,.04,'#e8c599']);
  }
  blocks(scene,shell); blocks(scene,copper); blocks(scene,sun,whiteEmit); blocks(scene,glass,glassMaterial);
  linework(scene,detail,'#f1d8b2',.41);
  for (let i=0;i<5;i++) lightShaft(scene,[-10.5,8.6,5-i*6.8],[.4,.5,-.4-i*6.8],2.2,'#ffe0b8',.082);
  const dustCloud = dust(scene,175,[20,8,35],[0,4,-10],'#ffe0b5',.032,.55);
  return ({t,shot,camera,sceneCue}) => {
    const p=phase(t,sceneCue), close=cameraScale(shot);
    const glide=ramp(p);
    aim(camera,[mix(-6.5,5.5,glide),mix(3.4,5.5,glide),8*close-6.2*glide],
      [mix(-2.5,1.7,p),2.85,-15.4],43+2*p,.025*Math.sin(p*Math.PI));
    dustCloud.position.set(-.34*p,.14*Math.sin(t*.23),.7*p);
    actor(scene,2.85,.025,-2.75,1.99);
    return scene;
  };
}

function saltLevee() {
  const scene = new THREE.Scene();
  set(scene, { horizon:'#53677d',sky:'#d8e5ed',ground:'#75839e',accent:'#9d81ae',shadow:'#303c60',fog:.019 });
  const concrete = [[0,-.73,-19,115,.7,100,'#9a8b8d'],[0,-.22,-6,8.5,.43,41,'#716e80']];
  const flecks=[], cables=[], veins=[];
  for (let i=0;i<43;i++) {
    const z=-5+(sample(i+22)-.6)*68;
    const side=i%2 ? 1 : -1;
    const x=side*(5.4+sample(i*7)*44);
    const width=1.0+sample(i*71)*5.9, height=.23+sample(i*17)*1.12;
    concrete.push([x,-.35+height*.5,z,width,height,width*1.8,'#a8a0ab',sample(i*9)*TAU]);
    for (let j=0;j<4;j++) {
      const xx=x+width*(sample(i*11+j+300)-.5);
      const zz=z+width*(sample(i*73+j)-.5);
      veins.push(xx,-.29,zz,xx+scaleFor(j,1.2,2.6),-.27,zz+1.4);
    }
  }
  for (let j=0;j<2;j++) {
    const x=j ? 4.39 : -4.39;
    for(let i=0;i<15;i++) {
      const z=11-i*3.15;
      concrete.push([x,.62,z,.16,1.34,.16,'#536174']);
      flecks.push([x,.71,z,.20,.12,.19,'#cfbcce']);
      if(i) cables.push(x,.88,z,x,.79,z+1.575,x,.79,z+1.575,x,.88,z+3.15);
    }
  }
  const prism = new THREE.CylinderGeometry(.24,.54,1.7,5,1,false);
  const pillars = new THREE.InstancedMesh(prism,new THREE.MeshLambertMaterial(),190);
  const tint=new THREE.Color();
  for (let i=0;i<190;i++) {
    const sign=i%2 ? 1 : -1, z=13-sample(i*21+12)*62;
    const x=sign*(4.85+Math.pow(sample(i*11+1),1.62)*29);
    const sy=.43+Math.pow(sample(i*17+33),3.3)*3.2;
    const sx=.37+sample(i*29+19)*.98;
    const tilt=(sample(i*13)-.5)*.7;
    transform.position.set(x,sy*.68-.42,z);
    transform.scale.set(sx,sy,sx);
    transform.rotation.set(tilt,sample(i)*TAU,tilt*.6);
    transform.updateMatrix();
    pillars.setMatrixAt(i,transform.matrix);
    pillars.setColorAt(i,tint.set(i%13 ? '#b6b2c5' : '#e4c6bd'));
  }
  scene.add(pillars);
  blocks(scene,concrete); blocks(scene,flecks,whiteEmit);
  linework(scene,cables,'#f4deda',.62); linework(scene,veins,'#8d8199',.45);
  const sheen = dust(scene,180,[33,3,33],[0,1.7,-12],'#faf0ee',.048,.58);
  return ({t,shot,music,camera,sceneCue}) => {
    const p=phase(t,sceneCue), q=ramp((t-114.198875)/1.15), kick=music.onset||0;
    const k=cameraScale(shot);
    aim(camera,[mix(-3.4,1,p)*k,1.76+q*.64,9.8*k-1.3*p],
      [1.68,1.56,-4.5-q*4],37+q*7,-.021);
    sheen.position.set(.7*p,Math.sin(p*Math.PI)*(q*.47+kick*.12),p*.4);
    sheen.material.opacity=.25+.45*q+kick*.12;
    actor(scene,1.74,.01,-3.48);
    return scene;
  };
}

function scaleFor(i,min,max) { return mix(min,max,sample(i*9+1)); }

function prayerWeights() {
  const scene = new THREE.Scene();
  set(scene,{horizon:'#282637',sky:'#f5d4b1',ground:'#514458',accent:'#a98365',shadow:'#2b2536',fog:.021});
  const arches=[], walk=[], bulbs=[], strings=[];
  const weights=new THREE.Group();
  scene.add(weights);
  walk.push([0,-.32,-9,8.8,.63,39,'#615252'],[-14,-1.46,-12,20,.5,62,'#3b3949'],[14,-1.46,-12,20,.5,62,'#3b3949']);
  const crown = new THREE.CylinderGeometry(1.07,1.28,.48,6);
  const scaleArm = new THREE.BoxGeometry(9.8,.16,.21);
  const armMaterial = new THREE.MeshLambertMaterial({ color:'#907058' });
  const lanternMaterial = new THREE.MeshBasicMaterial({ color:'#dcb889' });
  for(let i=0;i<12;i++) {
    const z=5-i*3.55;
    arches.push([-4.42,4.32,z,.46,8.6,.58,'#72645f'],[4.42,4.32,z,.46,8.6,.58,'#72645f']);
    arches.push([-2.25,8.19,z,5.05,.45,.61,'#76685f',0,.29],[2.25,8.19,z,5.05,.45,.61,'#76685f',0,-.29]);
    bulbs.push([-4.13,2.36,z,.11,.42,.17,'#f2ce9f'],[4.13,2.36,z,.11,.42,.17,'#f2ce9f']);
    const balance=new THREE.Group();
    balance.position.set(0,5.55,z);
    weights.add(balance);
    insert(balance,scaleArm,armMaterial);
    strings.push(0,8.1,z,0,5.55,z);
    for(const sign of [-1,1]) {
      insert(balance,crown,armMaterial,sign*4.75,-.94,0);
      insert(balance,new THREE.IcosahedronGeometry(.37,0),lanternMaterial,sign*4.75,-.54,0);
    }
  }
  blocks(scene,arches); blocks(scene,walk); blocks(scene,bulbs,whiteEmit);
  linework(scene,strings,'#ccab8b',.63);
  const glimmer = dust(scene,93,[10,7,43],[0,4,-10],'#efb995',.041,.42);
  return ({t,shot,music,camera,sceneCue}) => {
    const p=phase(t,sceneCue), value=ramp((t-116.550875)/.8), k=cameraScale(shot);
    const onset=music.onset||0;
    weights.children.forEach((balance,i)=>{balance.rotation.z=Math.sin(i*.61+p*.92)*(.13+.09*onset)+value*.22;});
    glimmer.position.y=.35*value;
    aim(camera,[mix(-1.1,1.08,p),2.54,10.9*k-2.25*p],[.085,4.15+value*.42,-17.8],48,-.036);
    return scene;
  };
}

const SHUTTER_CUES=[118.062875,118.633875,119.082875,119.598875,120.105875,120.569875,121.100875];

function acousticLocks() {
  const scene = new THREE.Scene();
  set(scene,{horizon:'#413343',sky:'#e2afad',ground:'#564051',accent:'#bd585f',shadow:'#251e38',fog:.036});
  const beams=[], shutters=[], edges=[], stripes=[];
  const doorMat=new THREE.MeshLambertMaterial({color:'#926775'});
  const tipMat=new THREE.MeshBasicMaterial({ color:'#e6a0a2' });
  for(let i=0;i<SHUTTER_CUES.length;i++){
    const z=2.2-i*4.7;
    beams.push([-6.43,3.43,z,.55,6.9,.73,'#665260'],[6.43,3.43,z,.55,6.9,.73,'#665260']);
    beams.push([0,6.78,z,13.15,.56,1.38,'#534a5c'],[0,-.29,z,13.3,.56,4.7,'#746070']);
    stripes.push([-5.2,5.59,z+.56,1.55,.085,.045,'#bd7b89'],[5.2,5.59,z+.56,1.55,.085,.045,'#bd7b89']);
    for(let j=0;j<11;j++){
      const x=(j-5)*.98;
      edges.push(x,.026,z-2.25,x+.5,.026,z-2.25);
    }
    const gate = new THREE.Group();
    gate.position.set((i%2?1:-1)*6.11,4.85,z+.28);
    scene.add(gate); shutters.push(gate);
    const sign=i%2 ? -1 : 1;
    for(let j=0;j<6;j++){
      const y=-.49*j;
      insert(gate,new THREE.BoxGeometry(7.35,.44,.27),doorMat,sign*3.65,y,0);
      insert(gate,new THREE.BoxGeometry(7.25,.033,.023),tipMat,sign*3.63,y-.18,.15);
    }
  }
  const resonance=[];
  const resonanceMaterial = new THREE.MeshBasicMaterial({color:'#ffc1bd',transparent:true,opacity:.55,depthWrite:false});
  const ringGeometry=new THREE.TorusGeometry(1,.018,5,68);
  for(let i=0;i<5;i++) resonance.push(insert(scene,ringGeometry,resonanceMaterial,0,3.8,-18));
  blocks(scene,beams); blocks(scene,stripes,whiteEmit); linework(scene,edges,'#bba0a6',.39);
  return ({t,shot,music,camera,sceneCue})=>{
    const p=phase(t,sceneCue), voice=ramp((t-121.454875)/.63), shake=(music.onset||0)*voice;
    shutters.forEach((gate,i)=>{
      const closed=ramp((t-SHUTTER_CUES[i])/.28);
      gate.rotation.y=(i%2 ? 1:-1)*(1.39*(1-closed)+voice*Math.sin(t*28-i*1.4)*.16);
      gate.position.y=4.85+Math.sin(t*23-i)*.15*shake;
    });
    resonance.forEach((ring,i)=>{
      const q=((t-121.454875)*.86+i/5)%1;
      ring.visible=voice>.012;
      ring.position.set(0,3.42,-19+q*21);
      ring.scale.setScalar(.32+q*3.8);
    });
    resonanceMaterial.opacity=.25+voice*.2+shake*.2;
    const scale=cameraScale(shot);
    aim(camera,[mix(2.2,-.9,p),2.85+voice*.25,10.45*scale-2.6*p],[0,3.2,-14],44+voice*4,voice*.031);
    actor(scene,-1.85,.015,-.85);
    return scene;
  };
}

function tidalAqueduct() {
  const scene = new THREE.Scene();
  set(scene,{horizon:'#1f3849',sky:'#b8dae4',ground:'#36475c',accent:'#e28482',shadow:'#213149',fog:.018});
  const bank=[], edges=[], windows=[], rail=[];
  const channel=water(scene,0,-1.75,-18,70,112,'#13283d','#73a9b6');
  for (let i=0;i<12;i++) {
    const z=11-i*5.3;
    bank.push([-9.8,-.76,z,4.13,1.54,5.25,'#596d76'],[11.7,-1.18,z,5.3,1.34,5.22,'#45606b']);
    edges.push([-7.71,-.18,z,.10,.16,5.23,'#627d8c'],[9.06,-.49,z,.08,.14,5.20,'#4d7485']);
    for (let j=0;j<3;j++) {
      const x=13.75+j*3.2;
      const w=2.75+sample(i+j*19),h=3.2+sample(i*37+j)*9;
      const tint=j%2 ? '#415e72' : '#507080';
      bank.push([x,-.54+h*.5,z,w,h,4.92,tint]);
      for(let k=0;k<5;k++){
        const y=.68+k*1.27;
        if(y<h-.3) windows.push([x-w*.51,y,z,.036,.36,2.1,i%3 ? '#6891a1' : '#8ab3b9']);
      }
    }
    if(i%2===0) {
      bank.push([-.3,2.7,z,22.9,.42,1.22,'#536b7b']);
      for(const x of [-6.5,6.3]) bank.push([x,.35,z,.67,4.7,1.21,'#607b8a']);
      rail.push(-11.22,3.28,z+.61,10.35,3.28,z+.61,-11.22,2.94,z+.61,10.35,2.94,z+.61);
    }
  }
  const steps=[];
  for(let i=0;i<14;i++){
    steps.push([-4.48,-.12+Math.sin(i*.45)*.07,9.8-i*.87,6.8,.22,.83,'#7c8190']);
  }
  blocks(scene,bank); blocks(scene,edges); blocks(scene,windows,whiteEmit); blocks(scene,steps);
  linework(scene,rail,'#b7dae1',.54);
  const fish=new THREE.Group(); scene.add(fish);
  const body=new THREE.SphereGeometry(1,8,6);
  const plate = new THREE.BufferGeometry();
  plate.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.60,.44,0,-.56,-.42,0],3));
  const metal=new THREE.MeshLambertMaterial({color:'#96b7c3'});
  const membrane=new THREE.MeshBasicMaterial({color:'#b5d6cc',side:THREE.DoubleSide});
  for(let i=0;i<22;i++){
    const group=new THREE.Group(); fish.add(group);
    insert(group,body,metal).scale.set(.58,.19,.095);
    insert(group,plate,membrane,-.47,0,0);
    group.scale.setScalar(.39+sample(i*17)*.83);
  }
  return ({t,shot,music,camera,sceneCue})=>{
    const p=phase(t,sceneCue), tide=ramp((t-126.933875)/.95), onset=music.onset||0, k=cameraScale(shot);
    channel.time.value=t-sceneCue.start;
    channel.charge.value=tide*.85+onset*.06;
    fish.children.forEach((body,i)=>{
      const q=sample(i*7), dx=-2.9+12*p+q*6.2, dy=-.7+sample(i*23)*1.4;
      body.position.set(dx,dy+Math.sin(p*TAU+i*.9)*.33,-4.9+sample(i*59)*17+i*.035);
      body.rotation.y=.54 + Math.cos(t*5.5+i*.33)*.18;
      body.children[1].rotation.y=Math.sin(t*12+i*.4)*.71;
    });
    const drop=ramp((p-.25)/.54);
    aim(camera,[mix(-10.8,-5.1,p),mix(4.65,1.66,drop),18.15*k-7.66*p],[mix(-.6,3.1,p),.68,-12.8],49,.032);
    actor(scene,-5.35,.015,2.05,2.08);
    return scene;
  };
}

const STAR_CUES=[128.580875,129.158875,129.656875,130.144875,130.724875,131.243875,131.707875,132.308875];

function occultationCistern() {
  const scene = new THREE.Scene();
  set(scene,{horizon:'#252637',sky:'#dad0df',ground:'#4c4d6c',accent:'#8d728b',shadow:'#27263b',fog:.020});
  const wall=[], marks=[], wet=[];
  const waterline=water(scene,0,-.65,-5,80,89,'#222b42','#78879c');
  // Enclosure terraces surround a deliberately open star sightline.
  for(let i=0;i<30;i++){
    const a=TAU*i/30, x=Math.sin(a)*19, z=-12.8+Math.cos(a)*19;
    const height=3.1+sample(i*47)*3.9;
    wall.push([x,height*.5-.63,z,3.8,height,.89,'#495068',a]);
    wall.push([x,height-.61,z,3.9,.34,1.19,'#62627d',a]);
    wet.push([Math.sin(a)*18.65,-.40,-12.8+Math.cos(a)*18.65,3.5,.17,.08,'#737991',a]);
    if(i%2===0) {
      const x2=Math.sin(a)*18.43,z2=-12.8+Math.cos(a)*18.43;
      marks.push(x2,.97,z2,x2,height-.74,z2);
    }
  }
  wall.push([-5.3,-.24,-.87,4.6,.48,23,'#615c73'],[-7.05,-.05,4.6,1.2,.20,2.45,'#748095']);
  blocks(scene,wall); blocks(scene,wet,whiteEmit); linework(scene,marks,'#b3adce',.56);
  const center=vector(4.5,8.65,-37);
  const globe = insert(scene,new THREE.SphereGeometry(6.4,48,32),new THREE.MeshBasicMaterial({color:'#0e1324',fog:false}),...center);
  scene.userData.star=center;
  const orbit=new THREE.Group();
  orbit.position.copy(center);
  scene.add(orbit);
  const frames=[];
  for(let i=0;i<8;i++){
    const ring = torus(orbit,0,0,-i*1.97,7.45+i*.88,.039+(i===0?.055:0),i%3?'#aa8a9d':'#ecc4ac');
    ring.scale.y=1.08;
    frames.push(ring);
  }
  for(let i=0;i<11;i++){
    const radius=8.05+i*.48;
    const ring=torus(scene,0,-.625,-14.2,radius,.013,'#6192a3');
    ring.rotation.x=Math.PI/2;
  }
  const l = lightShaft(scene,[-9,13,-.1],[-2,-.6,-12],3.6,'#c0a9ca',.10);
  const motes=dust(scene,171,[44,9,48],[1,3,-15],'#d7c3cc',.052,.45);
  return ({t,shot,music,camera,sceneCue})=>{
    const p=phase(t,sceneCue), k=cameraScale(shot), onset=music.onset||0;
    const reveal=STAR_CUES.findLastIndex(cue=>cue<=t);
    const close=ramp((t-132.701875)/.59);
    waterline.time.value=t-sceneCue.start;
    waterline.charge.value=onset*.14+close*.24;
    globe.scale.setScalar(1+Math.max(reveal,0)*.042+close*.17);
    orbit.rotation.set(.21+p*.96,-.24+close*.36,p*.56);
    frames.forEach((ring,i)=>{ring.visible=i<=reveal;ring.rotation.set(i*.12,p*(.42-i*.04),i*.11);});
    l.material.uniforms.strength.value=.09+close*.035;
    motes.rotation.y=p*.14;
    aim(camera,[mix(-10.3,-5.4,p),mix(2.87,2.35,p),4.12*k-2.33*p],[mix(-.91,3.61,p),4.89+close*.42,-30.7],49,-.02+close*.04);
    actor(scene,-4.75,.02,-3.85,2.21);
    return scene;
  };
}

function signalVault() {
  const scene = new THREE.Scene();
  set(scene,{horizon:'#142738',sky:'#b6dce8',ground:'#476076',accent:'#78a5bf',shadow:'#1a2b40',fog:.023,intensity:2.34});
  const deck=[], steel=[], LEDs=[], screens=[], wires=[];
  const desks=new THREE.MeshBasicMaterial({color:'#80b7ce',transparent:true,opacity:.19,depthWrite:false});
  deck.push([0,-.48,-1,24,.94,29,'#4a6375'],[0,-.44,-29,7.5,.86,27,'#4d6378']);
  deck.push([-9.8,-3.8,-30,11.3,.64,32,'#3c526b'],[9.8,-3.8,-30,11.3,.64,32,'#3c526b']);
  // The entry has stacked drawers and a horizontal span; the next zone opens into a cable trench.
  for(let i=0;i<7;i++){
    const z=7.5-i*4.1;
    for(const sign of [-1,1]) {
      const x=sign*(7.65+sample(i*13+sign)*.83);
      deck.push([x,2.28,z,2.04,4.58,1.53,'#384c62']);
      steel.push([x,4.68,z,2.32,.27,1.88,'#55758c'],[x,1.6,z+.85,2.08,3.1,.20,'#49647d']);
      screens.push([x,2.3,z+.99,1.85,3.08,.041,'#90b8c6']);
      for(let j=0;j<8;j++){
        const y=.54+j*.43;
        steel.push([x,y,z+.9,1.83,.15,.105,'#5d8097']);
        LEDs.push([x-.61,y+.09,z+.99,.18,.035,.04,i%4===j%4?'#e2ad79':'#7db4c9']);
      }
    }
    steel.push([0,6.56,z,20.7,.28,.38,'#57768e']);
    LEDs.push([0,6.33,z,6.34,.051,.05,'#97c8dd']);
  }
  for(let i=0;i<40;i++){
    const z=11-i*1.05;
    wires.push(-11.2,.012,z,11.2,.012,z);
  }
  for(let i=0;i<27;i++){
    const z=-16-i*1.11;
    for(const sign of [-1,1]) {
      steel.push([sign*3.44,.53,z,.075,1.04,.082,'#8096aa']);
      if(i%3===0) LEDs.push([sign*3.51,1.083,z,.23,.043,1.36,'#93b9ce']);
      if(i%5===0) {
        steel.push([sign*3.8,-1.79,z,.35,3.52,.42,'#4c6681']);
        for(let j=0;j<4;j++){
          const y=-.77-j*.62;
          steel.push([sign*(5.95+j*.55),y,z+sign*.14,3.48+j*.32,.27,.37,'#5d7894',sign*.07]);
        }
      }
    }
  }
  for(const sign of [-1,1]){
    for(let i=0;i<10;i++){
      const x=sign*(4.18+i*.71);
      wires.push(x,-2.95,-47,x,-2.95,-16);
    }
  }
  for(let level=-3;level<7;level++){
    const y=level*2.00;
    for(const sign of [-1,1]){
      steel.push([sign*5.79,y,-52,.26,.31,13.4,'#68849c']);
      steel.push([0,y,-52+sign*6.56,11.8,.31,.30,'#637a92']);
      LEDs.push([sign*5.6,y+.09,-52,.052,.08,13.1,'#97bece']);
    }
    edgesForLift(wires,y);
  }
  for(let i=0;i<12;i++){
    const x=(i%4-1.5)*3.86,z=-46.3-Math.floor(i/4)*5.7;
    steel.push([x,5.9,z,.27,27.5,.28,'#5f748a']);
  }
  steel.push([0,2.08,-24.65,5.5,.18,.22,'#6e8da4'],[0,3.75,-24.65,5.5,.22,.24,'#6e8da4']);
  const optical = new THREE.Group();
  optical.position.set(0,3.10,-25.8);
  scene.add(optical);
  torus(optical,0,0,0,2.37,.096,'#a1c7d7',80,true);
  torus(optical,0,0,0,2.02,.032,'#c3dbe5');
  const iris=torus(optical,0,0,0,1.69,.039,'#9eceda');
  const shutter=new THREE.Group(); optical.add(shutter);
  const shutterMat=new THREE.MeshLambertMaterial({color:'#4f7798',side:THREE.DoubleSide});
  const leaves=new THREE.CylinderGeometry(.06,.17,1.73,5);
  for(let i=0;i<16;i++) {
    const a=i*TAU/16;
    const leaf=insert(shutter,leaves,shutterMat,1.22*Math.cos(a),1.22*Math.sin(a),-.08);
    leaf.rotation.z=a+1.31; 
  }
  const lift=new THREE.Group(); scene.add(lift);
  lift.position.set(0,-3.2,-52.5);
  insert(lift,new THREE.CylinderGeometry(2.65,2.65,.28,8),new THREE.MeshLambertMaterial({color:'#5e8398'}));
  const footRing=torus(lift,0,.17,0,2.43,.043,'#bdd6cf',24); footRing.rotation.x=Math.PI/2;
  const consoleBlock = new THREE.Group();
  consoleBlock.position.set(-3.25,0,2.85);
  scene.add(consoleBlock);
  blocks(consoleBlock,[[0,.7,0,3.2,1.4,.92,'#42566b'],[0,1.41,.25,3.43,.18,1.43,'#7895a8'],
    [0,2.13,-.58,2.85,1.17,.2,'#627f97']]);
  const scope=new THREE.ShaderMaterial({
    uniforms:{ time:{value:0}, pulse:{value:0} },
    vertexShader:'varying vec2 uvp; void main(){uvp=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 uvp; uniform float time,pulse;
      void main(){float u=uvp.x;float wave=.48+(.11+.08*pulse)*sin(45.*u+time*2.)*(.2+.8*sin(u*3.14159));
      float edge=exp(-101.*abs(uvp.y-wave));vec2 grid=abs(fract(uvp*vec2(14.,9.))-.5);
      vec3 col=vec3(.025,.096,.144)+vec3(.08,.17,.21)*smoothstep(.465,.497,max(grid.x,grid.y));
      col+=vec3(.38,.64,.68)*edge;
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
      }`
  });
  insert(consoleBlock,new THREE.PlaneGeometry(2.60,.98),scope,0,2.13,-.466);
  blocks(scene,deck); blocks(scene,steel); blocks(scene,LEDs,whiteEmit);
  blocks(scene,screens,desks); linework(scene,wires,'#8cadae',.29);
  const token=insert(scene,new THREE.IcosahedronGeometry(.31,0),new THREE.MeshBasicMaterial({color:'#ffc782'}));
  const outer=insert(token,new THREE.IcosahedronGeometry(.48,0),new THREE.MeshBasicMaterial({color:'#e3a76d',wireframe:true,transparent:true,opacity:.75}));
  const lamps=dust(scene,120,[11,9,57],[0,3,-19],'#c6e1ec',.045,.39);
  return ({t,shot,music,camera,sceneCue})=>{
    const p=phase(t,sceneCue), onset=music.onset||0;
    const q=ramp((t-shot.start)/Math.max(.08,shot.end-shot.start));
    const view = VAULT_CAMERAS[shot.coldScene] ?? VAULT_CAMERAS.archive;
    const look = pathSample(view[2],view[3],q);
    const eye = pathSample(view[0],view[1],q);
    aim(camera,eye,look,view[4],view[5]);
    token.position.set(mix(-3.15,2.1,p)+Math.sin(p*18)*1.4,2.2+Math.sin(p*10)*.9,2.7-p*45);
    token.rotation.set(p*TAU*2.45,-p*7.4,p*2.4);
    outer.scale.setScalar(1+.18*onset);
    iris.rotation.set(.69+p*2.1,.6+p*4,.17);
    shutter.rotation.z=.65+p*3.17;
    shutter.scale.setScalar(.44+.7*ramp((p-.52)/.25));
    scope.uniforms.time.value=t;
    scope.uniforms.pulse.value=onset;
    lift.position.y=-3.05+8.73*ramp((t-160.13)/3.94);
    lamps.position.y=Math.sin(p*2.4)*.54;
    if (shot.coldScene==='archive') actor(scene,1.69,.02,.89);
    else if (shot.coldScene === 'lift') actor(scene,.78,lift.position.y+.14,-52.03,1.98);
    else if (shot.coldScene==='reach'||shot.coldScene==='eclipse') actor(scene,-2.85,.024,-23.40,2.11);
    else delete scene.userData.subject;
    return scene;
  };
}

function edgesForLift(edges,y){
  for(const x of [-5.55,5.55]){
    edges.push(x,y+.87,-45.55,x,y+.87,-58.45,x,y+.47,-45.55,x,y+.47,-58.45);
    for(let i=0;i<6;i++){
      const z=-45.5-i*2.55;
      edges.push(x,y+.03,z,x,y+.88,z);
    }
  }
}

function pathSample(a,b,q){return a.map((n,i)=>mix(n,b[i],q));}

const VAULT_CAMERAS={
  archive:[[-2.1,4.4,13.8],[1.2,3.2,9.8],[0,2.3,-14],[.4,2.3,-16],44,-.028],
  console:[[-2.2,2.8,8.4],[-1.6,2.9,7.1],[-3.30,2.1,1.55],[-3.26,2.12,1.22],49,.028],
  trace:[[-4.8,2.94,6.65],[-3.85,2.99,5.22],[-3.26,2.1,2.10],[-3.19,2.16,1.9],39,-.08],
  window:[[6.9,3.07,.8],[5.6,3.6,-2.65],[3.45,1.85,-16],[4.45,1.58,-16],42,.068],
  dive:[[-1.79,5.18,-7.66],[.72,1.93,-15.02],[0,.99,-26],[.5,1.6,-28],52,-.047],
  racks:[[-4.2,8.62,-16.35],[3.6,9.4,-18.28],[-2.35,-2.54,-27],[3.5,-2.20,-33],53,.05],
  eclipse:[[-1.35,2.77,-17.4],[1.27,3.24,-18.09],[.4,2.65,-25.4],[.28,3.24,-25.5],48,-.056],
  reach:[[-1.92,1.97,-16.28],[-.58,2.72,-18.75],[.13,2.38,-24.1],[.25,2.4,-25.5],49,.04],
  recover:[[-1.05,4.72,-25.92],[1.14,4.47,-28.65],[3.1,1.45,-39],[-.55,1.9,-46],44,.03],
  lift:[[3.15,-2.1,-46.56],[3.05,6.38,-46.28],[0,-1.62,-52.72],[0,6.79,-53.0],51,.049],
  release:[[2.74,7.42,-50.36],[2.9,7.83,-49.24],[.2,4.08,-40.7],[.05,3.70,-38.7],48,-.049],
};

function returnSwitchyard() {
  const scene = new THREE.Scene();
  set(scene,{horizon:'#453e3c',sky:'#edd0a7',ground:'#695c62',accent:'#c87753',shadow:'#35344b',fog:.020,intensity:2.1});
  const floor=[], masts=[], trim=[], signs=[], cables=[];
  floor.push([0,-.52,-7,47,1.02,42,'#575259']);
  for(let i=0;i<14;i++){
    const a=i*TAU/14+.12;
    const x=12.8*Math.cos(a), z=-9.5+12.8*Math.sin(a);
    const y=5.4+sample(i*17)*5;
    masts.push([x,y*.5,z,.76,y,.85,'#775f5c',a]);
    masts.push([x,y-.17,z,5.12,.45,.65,'#725b59',-a]);
    for(let k=0;k<5;k++) {
      const yy=y-k*.33-.42;
      trim.push([x,yy,z,.57,.14,.91,'#9a7868',a]);
    }
    signs.push([x,y*.75,z+.44,.36,.19,.06,'#e7b583',a]);
    cables.push(x,y-.58,z,x*.39,4.09,-9.5+(z+9.5)*.39);
  }
  const roundFloor=new THREE.CylinderGeometry(7.86,8.19,.28,48);
  insert(scene,roundFloor,new THREE.MeshLambertMaterial({color:'#796867'}),0,.05,-9.52);
  const registers=[];
  const rowMat=new THREE.MeshLambertMaterial({color:'#8b6359'});
  const displayMat=new THREE.MeshBasicMaterial({color:'#e0a272'});
  const frameMesh=new THREE.BoxGeometry(1.48,.88,.56);
  const lightMesh=new THREE.BoxGeometry(1.17,.053,.043);
  for(let i=0;i<11;i++){
    const a=i*TAU/11;
    const frame=new THREE.Group();
    frame.position.set(Math.cos(a)*5.77,2.14,-9.52+Math.sin(a)*5.77);
    frame.rotation.y=-a;
    scene.add(frame); registers.push(frame);
    insert(frame,frameMesh,rowMat);
    for(let k=0;k<4;k++) insert(frame,lightMesh,displayMat,0,-.25+k*.158,.294);
    trim.push([frame.position.x,1.0,frame.position.z,.24,2.03,.24,'#8c655e',a]);
  }
  for(let i=0;i<3;i++) {
    const arc=torus(scene,0,.216,-9.52,4.82+i*.88,.023,['#aa9076','#e1b492','#9e7b66'][i],80);
    arc.rotation.x=Math.PI*.5;
  }
  const core=new THREE.Group();
  core.position.set(0,2.25,-9.52);
  scene.add(core);
  const relay=insert(core,new THREE.CylinderGeometry(.73,1.1,2.31,8),new THREE.MeshLambertMaterial({color:'#97745f'}));
  const flare=torus(core,0,1.11,0,.79,.038,'#ffd08d',24);
  flare.rotation.x=Math.PI*.5;
  const curl=[];
  const tokenGeo=new THREE.BoxGeometry(.68,.41,.036);
  const tokenMat=new THREE.MeshLambertMaterial({color:'#f0caa6'});
  for(let n=0;n<54;n++)curl.push(insert(scene,tokenGeo,tokenMat));
  blocks(scene,floor); blocks(scene,masts); blocks(scene,trim);
  blocks(scene,signs,whiteEmit); linework(scene,cables,'#c6a78a',.54);
  return ({t,shot,music,camera,sceneCue})=>{
    const p=phase(t,sceneCue), k=cameraScale(shot);
    const temp=ramp((t-173.319875)/1.4);
    const send=ramp((t-178.492875)/1.15);
    const solitude=ramp((t-183.641875)/1.45);
    const kick=music.onset||0;
    relay.rotation.y=p*6.2+kick*.09;
    flare.scale.setScalar(.89+temp*.21+kick*.2);
    flare.material.color.set('#ffd08d').lerp(new THREE.Color('#f38260'),temp);
    displayMat.color.set('#e0ac87').lerp(new THREE.Color('#e68e65'),temp*.75+kick*.13);
    for(let i=0;i<registers.length;i++){
      const row=registers[i], a=i*TAU/registers.length;
      row.rotation.y=-a+temp*.14*Math.sin(t*5.1+i)+send*.43*Math.sin(i*1.7-p*4);
      row.position.y=2.14+temp*.31*Math.sin(i*.85+p*14)-solitude*Math.pow(sample(i*21),1.23)*.68;
    }
    for(let i=0;i<curl.length;i++){
      const q=(sample(i*23)+p*.79)%1;
      const a=i*.371+p*7.31+q*2.2;
      const r=2.61+6.21*q*send;
      const card=curl[i];
      card.visible=i<9+send*45;
      card.position.set(Math.cos(a)*r,2.5+q*4.8*(1-solitude*.91),-9.52+Math.sin(a)*r);
      card.rotation.set(q*7.7,a+q*.61,a*.42);
    }
    const azimuth=mix(.52,1.48,p)+Math.sin(p*TAU)*.24;
    const viewingDistance=mix(11.35,10.42,k)+temp*.25;
    aim(camera,[Math.cos(azimuth)*viewingDistance,3.18+send*1.19-solitude*.92,-9.52+Math.sin(azimuth)*viewingDistance],
      [mix(-.35,-2.0,p),2.43-solitude*.51,-9.52],43-solitude*5,-.021+temp*.031);
    actor(scene,3.2,.23,-4.88,2.14);
    return scene;
  };
}

function foamHarbour() {
  const scene = new THREE.Scene();
  set(scene,{horizon:'#486474',sky:'#d8e4de',ground:'#44556c',accent:'#76b9bc',shadow:'#253c52',fog:.011,intensity:2.2});
  const piles=[], rock=[], details=[], glints=[];
  const surface=water(scene,0,-1.19,-33,146,154,'#26434d','#b5d3cb');
  // The detour around the breakwater points the camera across water, not down the canal again.
  for(let i=0;i<34;i++){
    const x=-17+i*1.25,z=-1.6-i*.31+Math.sin(i*.16)*3.3;
    const y=-.67+sample(i*13)*.28;
    rock.push([x,y,z,1.37,1.02,5.62,'#677785',.12+i*.014]);
    rock.push([x+sample(i*23)*1.8,y-.18,z-1.47,1.98,.60,1.14,'#4d6474',i*.33]);
    if(i%2===0){
      piles.push([x,-.14,z+2.55,.21,1.7,.25,'#766d6c']);
      glints.push([x, .662,z+2.55,.21,.082,.25,'#b7d6d2']);
      if(i<32){
        const nextX=x+2.5,nextZ=-1.6-(i+2)*.31+Math.sin((i+2)*.16)*3.3+2.55;
        details.push(x,.57,z+2.55,(x+nextX)*.5,.32,(z+2.55+nextZ)*.5,
          (x+nextX)*.5,.32,(z+2.55+nextZ)*.5,nextX,.57,nextZ);
      }
    }
  }
  for(let i=0;i<27;i++){
    const x=-64+i*4.95,z=-43-sample(i*29)*13,h=1+sample(i*19)*7.8;
    rock.push([x,-1.6+h*.43,z,4.8,h,6.7,'#627989',i%2*.13]);
    if(i%5===3){
      const u=.7+sample(i*35)*3;
      piles.push([x,h-.5,z,.15,u*2.5,.16,'#829aa0']);
      glints.push([x,h+u*.75,z,.31,.19,.30,'#d4b49f']);
    }
  }
  const daymark = new THREE.Group();
  daymark.position.set(-8.3,-.69,-10.6);
  daymark.rotation.y=.16;
  scene.add(daymark);
  blocks(daymark,[[0,.51,0,1.64,1.03,1.68,'#647b87'],[0,2.67,0,1,3.36,1.03,'#8d989c'],
    [0,4.24,0,1.18,.22,1.18,'#7b8d93'],[0,5.11,0,1.26,.23,1.26,'#77858b']]);
  const lens = insert(daymark,new THREE.CylinderGeometry(.42,.49,.61,9),new THREE.MeshBasicMaterial({color:'#b8dfda'}),0,4.69,0);
  const seabird = new THREE.BufferGeometry();
  seabird.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, -.69,.075,.06, -.29,.02,.25,0,0,0, .69,.075,.06, .29,.02,.25],3));
  const birdMat=new THREE.MeshLambertMaterial({color:'#deeadc',side:THREE.DoubleSide});
  const birds=[];
  for(let i=0;i<9;i++) birds.push(insert(scene,seabird,birdMat));
  const foamGeometry=new THREE.TorusGeometry(.37,.017,5,40);
  const foamMat=new THREE.MeshBasicMaterial({color:'#d4e3d9',transparent:true,opacity:.76,depthWrite:false});
  const rings=[];
  for(let i=0;i<54;i++){
    const ring=insert(scene,foamGeometry,foamMat);
    ring.rotation.x=Math.PI/2;
    rings.push(ring);
  }
  blocks(scene,rock); blocks(scene,piles); blocks(scene,glints,whiteEmit);
  linework(scene,details,'#a4babf',.66);
  return ({t,shot,music,camera,sceneCue})=>{
    const p=phase(t,sceneCue), k=cameraScale(shot), onset=music.onset||0;
    surface.time.value=t-sceneCue.start;
    surface.charge.value=onset*.10;
    lens.scale.setScalar(1+.09*onset);
    rings.forEach((ring,i)=>{
      const q=(sample(i*33)+p*.64)%1;
      ring.position.set(-24+sample(i*46)*47+Math.sin(p*3.1+i)*1.2,-1.146,-8.2-q*(15+sample(i*71)*14));
      ring.rotation.z=q*7.4;
      const s=(.2+.8*Math.sin(q*Math.PI))*(1.02+sample(i*16)*1.34);
      ring.scale.set(s,s*.66,s);
    });
    birds.forEach((bird,i)=>{
      bird.position.set(-6+sample(i*23)*38-p*12,3.45+sample(i*17)*4.2+Math.sin(p*TAU+i*.31)*.8,-30+p*7.54+sample(i*73)*12.8);
      const flap=.22*Math.sin(p*18+i*.39);
      bird.rotation.set(flap,-.46+p*.4,flap*.72);
    });
    aim(camera,[mix(13.7,9.4,p),mix(2.53,2.06,p),10.65*k-2.6*p],
      [mix(2.85,1.64,p),.42,-14.9],46-5.5*p,-.031+.022*p);
    actor(scene,7.46,-.01,-5.15,2.12);
    return scene;
  };
}

export const middleRooms = {
  15: memoryAtrium,
  16: saltLevee,
  17: prayerWeights,
  18: acousticLocks,
  19: tidalAqueduct,
  20: occultationCistern,
  21: signalVault,
  22: returnSwitchyard,
  23: foamHarbour,
};
