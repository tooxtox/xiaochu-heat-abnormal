// V49 · 家燕. One room-local, depth-tested flock. All poses are functions of the
// soundtrack clock so a seek, a reverse scrub and a worker render agree.
import * as THREE from '../node_modules/three/build/three.module.js';

const {sin, cos, PI, abs, max, min} = Math;
const sat = x => max(0, min(1, x));
const smooth = x => (x = sat(x), x*x*(3-2*x));
const mix = (a,b,u) => a+(b-a)*u;
const V = THREE.Vector3;
const rooms = new WeakMap();

// Author in a two-unit wingspan, +X beak, +Y crown, +/-Z port/starboard.
// Vertices shared by different feather colours retain identical joint weights.
function anatomy() {
  const pos=[], col=[], parts=[];
  const ink=0x101125, night=0x1a2040, indigo=0x293863, slate=0x425984;
  const sky=0xa6c5d8, silver=0xcfd9de, bone=0xffefd0, cream=0xfffbeb;
  const rust=0x9a2736, throat=0xee4331, flame=0xff9554;
  const tri = (a,b,c,color,part=0) => {
    pos.push(...a,...b,...c);
    col.push(color,color,color);
    parts.push(part,part,part);
  };
  const quad = (a,b,c,d,color,part) => {
    tri(a,b,c,color,part); tri(a,c,d,color,part);
  };
  // Continuous loft across nape, breast and rump. Segments run crown to
  // belly, allowing the ink cap, gorget, collar and pale breast to wrap.
  const rings = [
    [-.326, .023,.028,.035, [sky,slate,indigo,night,ink,silver]],
    [-.250, .027,.056,.068, [slate,indigo,night,ink,silver,bone]],
    [-.163, .018,.082,.092, [slate,indigo,night,ink,silver,bone]],
    [-.024, .002,.115,.118, [indigo,night,ink,silver,bone,cream]],
    [ .091, .001,.110,.108, [indigo,night,ink,night,bone,cream]],
    [ .150, .020,.092,.091, [slate,indigo,night,ink,ink,night]],
    [ .180, .044,.090,.089, [slate,indigo,night,ink,rust,throat]],
    [ .235, .061,.088,.085, [slate,indigo,ink,rust,throat,flame]],
    [ .286, .064,.073,.071, [throat,rust,ink,throat,flame,flame]],
    [ .315, .057,.037,.050, [night,ink,ink,ink,rust,rust]],
    [ .397, .048,.001,.001, []]
  ];
  for(const s of [-1,1]) {
    const body = (i,j) => {
      const [x,y,h,w]=rings[i], a=PI*j/6;
      return [x,y+h*cos(a),s*w*sin(a)];
    };
    for(let i=0;i<rings.length-1;i++) for(let j=0;j<6;j++)
      quad(body(i,j),body(i+1,j),body(i+1,j+1),body(i,j+1),rings[i][4][j]);
    for(let j=0;j<6;j++)tri(body(0,j),body(0,j+1),[-.332,.023,0],ink);
    // Glazed eye with a fine warm rim and a single tiny catchlight.
    for(const [x,y,z,r,c] of [[.258,.071,.083,.022,flame],[.258,.071,.084,.019,ink],[.265,.077,.087,.006,cream]]) {
      const rim = a => [x+r*cos(a),y+r*sin(a),s*(z-.19*r*cos(a))];
      for(let j=0;j<10;j++)tri([x,y,s*z],rim(j*PI/5),rim((j+1)*PI/5),c);
    }

    // Airfoil stations from shoulder through elbow and wrist to the hooked
    // wingtip. Five chordwise strips form the dorsal and ventral surfaces.
    const wing = [
      // span, leading X, trailing X, camber, half thickness
      [.059, .121,-.194,.035,.041],
      [.186, .156,-.246,.077,.037],
      [.341, .195,-.233,.103,.030],
      [.491, .241,-.198,.094,.024],
      [.631, .213,-.167,.060,.018],
      [.804, .105,-.157,.021,.011],
      [.941,-.024,-.139,.000,.006],
      [1.04,-.153,-.154,.008,.001]
    ];
    const air = (i,u,face) => {
      const [z,lead,trail,h,w]=wing[i];
      return [mix(lead,trail,u),h+face*w*sin(PI*u)**.6-.045*u*(1-z*.72),s*z];
    };
    const chord = [0,.082,.27,.54,.69,1];
    for(let i=0;i<wing.length-1;i++) {
      const upper=[i<5?silver:bone,slate,indigo,i<2?indigo:i<5?sky:night,night];
      const lower=[i<5?bone:silver,i<5?silver:slate,i<5?bone:indigo,i<6?cream:night,ink];
      for(const face of [-1,1])for(let j=0;j<5;j++) {
        const a=chord[j],b=chord[j+1];
        quad(air(i,a,face),air(i+1,a,face),air(i+1,b,face),air(i,b,face),
          (face>0?upper:lower)[j],1);
      }
    }
    // Layered primaries. Each feather has its own fine shaft and vane;
    // the outer three fingers sweep aft and separate at the tip.
    const feather = [
      [.116,.208,-.282,.156],[.197,.294,-.304,.260],[.283,.377,-.297,.360],
      [.366,.458,-.280,.459],[.448,.543,-.254,.566],[.529,.633,-.229,.683],
      [.618,.738,-.224,.801],[.716,.846,-.223,.898],[.816,.951,-.213,.979],
      [.912,1.028,-.180,1.049]
    ];
    const edge = z => {
      let i=0;
      while(wing[i+1][0]<z)i++;
      const a=air(i,.96,1),b=air(i+1,.96,1),u=(z-wing[i][0])/(wing[i+1][0]-wing[i][0]);
      return [mix(a[0],b[0],u),mix(a[1],b[1],u),s*z];
    };
    feather.forEach(([a,b,x,z],i) => {
      const A=edge(a),B=edge(b),M=edge((a+b)*.5);
      const tip=[x,(A[1]+B[1])*.5-.012,s*z];
      tri(A,M,tip,i%2?night:indigo,1);
      tri(M,B,tip,ink,1);
    });

    // Broad fan at the rump, a cream window, then two long fork streamers.
    const tail=[
      [-.239,.035,.011,.061],[-.345,.040,.005,.119],[-.434,.052,.009,.164],
      [-.505,.068,.066,.190],[-.612,.072,.143,.224],[-.768,.083,.219,.258],
      [-.944,.120,.296,.300]
    ];
    const vane=(i,u)=>{
      const [x,y,l,h]=tail[i];
      return [x,y+.011*sin(u*PI),s*mix(l,h,u)];
    };
    for(let i=0;i<tail.length-1;i++) {
      const c=[ink,indigo,i===2?bone:i<4?slate:night,ink];
      for(let j=0;j<4;j++)quad(vane(i,j*.25),vane(i+1,j*.25),vane(i+1,(j+1)*.25),vane(i,(j+1)*.25),c[j],2);
    }
  }
  return {rest:new Float32Array(pos),col,parts};
}

const bird = anatomy();
function newBird() {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(bird.rest.slice(),3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(bird.rest.length),3));
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide, vertexColors:true, fog:false, toneMapped:false}));
  m.name='家燕 / Hirundo rustica';
  m.frustumCulled=false;
  return m;
}

function pose(m,t,id,bank,drive,style) {
  const g=m.geometry;
  if(m.userData.style!==style) {
    const colors = new THREE.Color(), ivory = new THREE.Color(0xffefd4), attr=g.attributes.color;
    bird.col.forEach((c,i) => {
      colors.setHex(c);
      if(style==='ink')colors.multiplyScalar(.28);
      if(style==='ivory')colors.lerp(ivory,.77);
      attr.setXYZ(i,colors.r,colors.g,colors.b);
    });
    attr.needsUpdate=true;
    m.userData.style=style;
  }
  const phase = 2*PI*t*(4.19+.077*(id%5))+id*2.73+.41*sin(5.66*t+id);
  const power = .13+.87*smooth(.39+.87*sin(t*4.37+id*1.84)+drive*.15);
  const spread = 1+sin(t*5+id)*.1+abs(bank)*.22;
  const flap = .12+power*(.82*sin(phase)+.104*sin(2*phase));
  const wrist = power*(.54*sin(phase-1.35)-.27);
  const sweep = power*.165*(.5+.5*cos(phase-.84));
  const torsion=.145*power*cos(phase-.56);
  const a=g.attributes.position,p=a.array;
  const featherLift=.13*cos(phase-.97)*power+.105*sin(5.6*t);
  for(const side of [-1,1]) {
    const b=flap+side*.17*bank, e=b+wrist;
    const sb=sin(b),cb=cos(b),se=sin(e),ce=cos(e);
    const {rest,parts}=bird;
    for(let i=0,j=0;i<parts.length;i++,j+=3) {
      const part=parts[i];
      if(!part)continue;
      const x=rest[j],y=rest[j+1],z=side*rest[j+2];
      if(z<0)continue;
      if(part===1) {
        // Rigid upper arm, flexible carpus and twisted primaries. Folding
        // the wrist on the recovery stroke shortens the apparent wingspan.
        const arm=min(.416,z-.059), hand=max(0,z-.475);
        const twist=(.20-x)*torsion*z;
        p[j]=x-sweep*hand*1.53;
        p[j+1]=y+sb*arm+se*hand+twist;
        p[j+2]=side*(.059+cb*arm+ce*hand);
      } else {
        const k=max(0,-x-.25);
        p[j+1]=y+featherLift*k*k+side*bank*k*.098;
        p[j+2]=side*z*(1+(spread-1)*k*1.36);
      }
    }
  }
  a.needsUpdate=true;
  g.computeVertexNormals();
}

// Each station specifies horizontal and vertical framing (fractions of
// half-frame, +Y up), distance along the optical axis in metres, and roll.
// The same physical wingspan moves through perspective instead of scaling
// a screen sprite. Breaks in the tracks are the cuts of the machine room.
const tracks = [
  [0,2.795875,0,'ink',[[.07,.67,12,-.94],[.42,.78,11,-.61],[.80,.73,10,-.94],[1.21,.56,9,-.63]]],
  [90.215,97.517,0,'ink',[[1.25,.38,9,.78],[.61,.63,7.5,1.06],[.03,.61,6.4,.56],[-.59,.41,7.3,-.81],[-1.19,.23,9,-1.08]]],
  [135.1,137+50/60,0,'flare',[[-.01,.24,16,0],[-.12,.38,10,-.55],[-.39,.27,5.5,-.36],[-.62,-.16,2.9,.52],[-1.58,-.03,1.55,.19]]],
  [143+5/60,145.7,0,'flare',[[1.55,-.76,1.80,-.46],[.58,-.12,3.1,.20],[.16,-.05,5.1,-.52],[-.08,.23,10,-.93],[0,.45,16,0]]],
  [145.7,148,1,'blue',[[0,.46,16,.26],[.15,.51,10,.60],[.52,.11,6,.11],[1.24,.32,4.7,-.62]]],
  [145.86,148,2,'blue',[[-.01,.40,16,-.18],[-.15,.14,10,-.60],[-.72,-.04,5.0,.20],[-1.37,.48,2.8,.60]]],
  [145.7,148,0,'flare',[[-.01,.42,16,.20],[.01,.05,6.1,.80],[-.41,-.30,3.2,.29],[-1.65,0,1.87,-.45]]],
  [148,152.58,3,'blue',[[-1.21,-.22,4.8,.13],[-.43,-.03,7,-.33],[-.17,.32,9.4,-.14],[.02,.81,13,.10],[.08,1.20,17,.30]]],
  [148.23,152.58,2,'blue',[[1.29,0,3.7,.40],[.58,-.21,5.2,.54],[.31,.07,8,-.21],[.20,.65,12,-.19],[.11,1.18,17,.08]]],
  [148.51,152.58,1,'blue',[[-1.33,-.83,3.2,-.58],[-.21,-.24,4.5,.21],[.43,.24,8.3,-.86],[.23,.63,12,-.51],[.16,1.18,16,.24]]],
  [148,152.58,0,'flare',[[1.53,-1.16,1.91,.3],[.53,-.49,2.9,.14],[-.07,-.28,4.8,.64],[-.33,.19,6.4,.50],[-.12,.54,9,-.37],[.10,.88,13,-.25],[.11,1.19,17,.1]]],
  [153.45,157.5,3,'blue',[[-.05,.33,16,0],[-.18,.39,11,.60],[-.46,.60,8.4,-.20],[-1.26,.24,3.8,-.25]]],
  [153.92,157.5,2,'blue',[[-.06,.29,16,0],[.14,.55,10,.51],[.57,.39,7.7,.42],[1.33,-.09,3.1,-.28]]],
  [154.14,157.5,1,'blue',[[-.10,.30,16,-.40],[-.13,.15,8.6,-.73],[.18,-.26,5.1,-.46],[.51,-1.46,2.7,.65]]],
  [152+35/60,157.5,0,'flare',[[-.01,.37,16,-.04],[-.13,.16,9,-.85],[.13,-.13,5.4,-.30],[.33,.12,3.7,-.71],[.67,.47,2.4,.49],[1.67,.32,1.53,.39]]],
  [157+31/60,160.1,2,'blue',[[-1.23,.34,4.9,.12],[-.49,.24,7.4,-.31],[-.03,.41,16,-.16]]],
  [157+31/60,160.1,1,'blue',[[1.29,-.23,3.2,.34],[.54,.15,6.5,.67],[-.03,.43,16,.07]]],
  [157+31/60,160.1,0,'flare',[[-.59,-1.68,1.73,.18],[.08,-.38,3.4,-.43],[.26,.16,6.4,-.88],[-.01,.40,16,-.20]]],
  [160.13,163.63,0,'flare',[[-1.45,-.11,2.4,-.32],[-.55,.46,2.8,.84],[-.04,.65,3.9,1.04],[.42,.58,3.6,.76],[.80,.14,2.5,-.48],[1.61,.17,1.93,-.86]]],
  [164+4/60,166.54,0,'flare',[[1.61,-.42,1.90,-.45],[.44,-.31,3.4,.60],[-.10,.06,5.4,.32],[-.25,.38,10,.68],[-.12,.47,16,0]]],
  [194.266875,196.815875,0,'flare',[[-1.23,-.08,7.2,.66],[-.61,.27,5.4,1.12],[.03,.68,4.0,.83],[.65,.58,4.9,-.84],[1.28,-.05,6.6,-1.14]]],
  [231.69,238,0,'blue',[[.27,-.37,16,.05],[.06,-.27,10,-.58],[-.27,.16,7,.80],[-.62,.61,5.2,1.10],[-1.29,.75,4.49,.51]]],
  [238,242.538333,0,'ivory',[[.07,.67,12,-.94],[.42,.78,11,-.61],[.80,.73,10,-.94],[1.21,.56,9,-.63]]]
];
for(let i=0;i<9;i++) {
  const x=-.89+i*.248, y=.44+sin(i*9.2)*.18, d=7.7+3.4*cos(i*2.3);
  tracks.push([196.815875,199.447875,i,'ink',[
    [x,y,d,.92],[x+.33,y+.056*sin(i),d+.57,-.57],[x+.69,y+.086*cos(i),d+.41,-1.07]
  ]]);
}

function spline(keys,u,pt) {
  const n=keys.length-1,v=sat(u)*n,i=min(n-1,Math.floor(v)),s=v-i;
  const a=keys[max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[min(n,i+2)];
  const k=j=>b[j]+.5*s*(c[j]-a[j]+s*(2*a[j]-5*b[j]+4*c[j]-d[j]+s*(3*(b[j]-c[j])+d[j]-a[j])));
  const z=k(2);
  pt.set(k(0)*z,k(1)*z,-z);
  return k(3);
}

const up=new V(0,1,0),right=new V(),sky=new V(),direction=new V(),matrix=new THREE.Matrix4();
const center=new V(),before=new V(),after=new V();
function fly(cache,t,id,style,scale,bank,drive) {
  const k=cache.count++;
  let m=cache.models[k];
  if(!m) {
    m=cache.models[k]=newBird();
    cache.root.add(m);
  }
  m.visible=true;
  m.position.copy(center);
  direction.subVectors(after,before).normalize();
  right.crossVectors(direction,up).normalize();
  sky.crossVectors(right,direction);
  m.quaternion.setFromRotationMatrix(matrix.makeBasis(direction,sky,right));
  m.rotateX(bank);
  m.scale.setScalar(scale);
  pose(m,t,id,bank,drive,style);
}

// Tapered strips left in the camera's 3D flight volume, sampled behind the
// leading edge. Both the ribbon and the birds respect opaque set geometry.
function wakeMesh() {
  const g=new THREE.BufferGeometry(),p=new Float32Array(33*6),idx=[];
  const c=[];
  for(let i=0;i<=32;i++) {
    const color = new THREE.Color(i<6?0xffecd0:i<8?0xff9a66:0xf13728);
    c.push(...color.toArray(),...color.toArray());
    const j=i*2;
    if(i)idx.push(j-2,j-1,j,j,j-1,j+1);
  }
  g.setAttribute('position',new THREE.BufferAttribute(p,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true,fog:false,toneMapped:false}));
  m.name='朱の航跡';
  m.frustumCulled=false;
  return m;
}
const pos=new V(),last=new V(),perp=new V(),quill=new V();
function trail(cache,track,u,t,project,drive) {
  let m=cache.wake;
  if(!m) { m=cache.wake=wakeMesh();cache.root.add(m); }
  m.visible=true;
  const g=m.geometry,a=g.attributes.position,duration=track[1]-track[0];
  const span=track[0]>190?.92:.45;
  const leader=cache.models[cache.count-1];
  quill.set(-.41,.045,0).multiplyScalar(leader.scale.x).applyQuaternion(leader.quaternion).add(center);
  last.copy(center);
  for(let i=0;i<=32;i++) {
    const f=i/32,v=u-(.066+f*span)/duration;
    spline(track[4],v,pos);
    pos.multiply(project).lerp(quill,1-smooth(f*4));
    perp.subVectors(last,pos).cross(pos).normalize();
    const delta=.0019*(1-f)*(-pos.z)*(1+drive*.4)*smooth(v*23);
    perp.multiplyScalar(delta);
    a.setXYZ(i*2,pos.x+perp.x,pos.y+perp.y,pos.z+perp.z);
    a.setXYZ(i*2+1,pos.x-perp.x,pos.y-perp.y,pos.z-perp.z);
    last.copy(pos);
  }
  a.needsUpdate=true;
  g.computeVertexNormals();
}

// A glowing seed in the optical well before the bird emerges, and after
// its last dive. The lens flare is additive, the tiny bright core is solid.
function ember(cache,t,project,drive) {
  const first=t<140;
  const strength=first
    ? smooth((t-134.72)*2.6)*smooth((135.42-t)*4)
    : smooth((t-166.29)*5)*smooth((167.94-t)*1.5);
  if(strength<=0)return;
  if(!cache.spark) {
    const seed=new THREE.Mesh(new THREE.OctahedronGeometry(.033),new THREE.MeshBasicMaterial({color:0xfff6db,fog:false}));
    const glow=new THREE.Mesh(new THREE.CircleGeometry(.455,32),new THREE.ShaderMaterial({
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
      vertexShader:`varying vec2 v;
        void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;
        void main(){
          float r=length(v);
          float core=exp(-34.*r)+.22*exp(-9.*r);
          float ray=.36*exp(-7.*abs(v.x)-135.*abs(v.y));
          gl_FragColor=vec4(1.,.18,.035,(core+ray)*(1.-smoothstep(.38,.5,r)));
        }`
    }));
    // Layer one is visible to the beauty camera only. The GTAO override
    // would otherwise turn the transparent flare into a solid occluder.
    glow.layers.set(1);
    seed.name='光井 / 燕火';
    seed.add(glow);
    cache.root.add(seed);
    cache.spark=seed;
  }
  const seed=cache.spark;
  seed.visible=true;
  const z=9;
  seed.position.set((first?-.01:-.12)*z,(first?.24:.47)*z,-z).multiply(project);
  seed.scale.setScalar(strength*(1+.21*drive+.065*sin(t*22)));
}

const origin=new V();
function orbit(cache,camera,data,t,project,drive) {
  const time=t-212.568875;
  const swell=smooth(time/1.51),burst=smooth((time-1.95)/.717);
  let r=.53+.26*swell+1.26*burst;
  origin.set(0,.08,-12);
  if(data.star?.isVector3 && data.blackStar?.radius>0) {
    origin.copy(data.star).applyMatrix4(camera.matrixWorldInverse);
    // Retain the true angular size while bringing distant sun orbits into
    // the near air. Their oblique planes still intersect in 3D.
    if(origin.z<-.1) {
      r=max(.32,min(2.4,data.blackStar.radius/(-origin.z*project.y)))+.78*burst;
      origin.multiplyScalar(12/-origin.z);
    } else origin.set(0,.08,-12);
  }
  for(let i=0;i<14;i++) {
    const angle=i*2.39996+time*(.59+.051*(i%4))+.39*swell+.78*burst;
    const radius=(r+.133+.32*(.5+.5*sin(i*60)))*12*project.y;
    const arc=(out,a)=>out.set(
      radius*cos(a), radius*sin(a)*(.82+.16*cos(i)), radius*.54*sin(a+i*.26)
    ).add(origin);
    arc(center,angle);
    arc(before,angle-.012);
    arc(after,angle+.012);
    if(center.z>-.84)continue;
    fly(cache,t,i,'ink',.43+.21*(1+sin(4*i)),.93+.36*sin(time*2.5+i),drive);
  }
}

const project=new V();
// Call once per frame after the camera and star have been updated, before
// the scene's render pass. Group ownership stays with that room for LRU disposal.
export function updateSwallows(scene,camera,t,music={}) {
  let cache=rooms.get(scene);
  const core=t>=212.568875 && t<215.235875;
  const spark=(t>=134.72 && t<135.42) || (t>=166.29 && t<167.94);
  if(!core && !spark && !tracks.some(([a,b])=>t>=a && t<b)) {
    if(cache)cache.root.visible=false;
    return;
  }
  if(!cache) {
    const root=new THREE.Group();
    root.name='燕の群れ / 3D';
    root.matrixAutoUpdate=false;
    cache={root,models:[],count:0};
    rooms.set(scene,cache);
    scene.add(root);
  }
  const {root}=cache;
  root.visible=true;
  root.matrix.copy(camera.matrixWorld);
  root.matrixWorldNeedsUpdate=true;
  cache.count=0;
  if(cache.wake)cache.wake.visible=false;
  if(cache.spark)cache.spark.visible=false;
  const f=camera.projectionMatrix.elements;
  project.set(1/f[0],1/f[5],1);
  const drive=sat(music?.onset||0);
  if(spark)ember(cache,t,project,drive);
  if(core)orbit(cache,camera,scene.userData,t,project,drive);
  else for(const track of tracks) {
    const [start,end,id,style,keys]=track;
    if(t<start || t>=end)continue;
    const u=(t-start)/(end-start);
    const bank=spline(keys,u,center);
    spline(keys,u-.008,before);
    spline(keys,u+.008,after);
    center.multiply(project);
    before.multiply(project);
    after.multiply(project);
    const enter=keys[0][2]>=16?smooth((t-start)*3.4):1;
    const leave=keys.at(-1)[2]>=16 && abs(keys.at(-1)[1])<1?smooth((end-t)*3.4):1;
    // The wide sea camera leaves room for an isolated near pass. Keep the
    // following flock farther out so the next cut opens the horizon again.
    const coast=start>=194 && start<200;
    const size=style==='flare'?(coast?.726:.464):(coast?.476:.403);
    fly(cache,t,id,style,size*max(.006,enter*leave),bank,drive);
    if(style==='flare')trail(cache,track,u,t,project,drive);
  }
  for(let i=cache.count;i<cache.models.length;i++)cache.models[i].visible=false;
}
