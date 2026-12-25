import * as THREE from '../node_modules/three/build/three.module.js';

const vertex = `
varying vec3 world;
varying vec3 surfaceNormal;
void main(){
  vec4 point=vec4(position,1.);
  vec3 direction=normal;
  #ifdef USE_INSTANCING
    point=instanceMatrix*point;
    direction=mat3(instanceMatrix)*direction;
  #endif
  world=(modelMatrix*point).xyz;
  surfaceNormal=normalize(mat3(modelMatrix)*direction);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;

// Shared by the original surface meshes and V45's depth reconstruction.
export const cityInkFilaments = `
float hash(float key){
  return fract(sin(key*91.713+7.51)*18189.67);
}

float fold(float value,float seed){
  float leg=floor(value);
  return mix(hash(leg+seed),hash(leg+seed+1.),fract(value))*2.-1.;
}

float filament(float value,float width,float seed){
  float lane=floor(value+.5);
  float delta=abs(value-lane+(hash(lane+seed)-.5)*.48);
  return 1.-smoothstep(width,width+min(.062,fwidth(value)),delta);
}

float cityInkMask(vec3 world,vec3 surfaceNormal,vec2 source,float sweep,float progress,float seconds,float surge,float deflection){
  vec2 at=world.xz-source;
  float x=at.x+fold(at.y*.104,17.)*5.9+fold(at.y*.26,29.)*(1.6+surge*.75);
  float z=at.y+fold(at.x*.143,41.)*4.9+fold(at.x*.32,52.)*2.2;
  float distanceFromSource=max(abs(x),abs(z))+.38*min(abs(x),abs(z));
  float groundFace=step(.71,abs(surfaceNormal.y));
  float across=x*.145+z*.046+fold(z*.11,66.)*(.29+deflection*.09);
  float along=z*.138-abs(x)*.065+fold(x*.12+z*.027,87.)*.43;
  float floorBranch=filament(across,.026+surge*.007,17.);
  float floorCross=filament(along-seconds*.85,.019,91.);
  floorCross*=smoothstep(-.54,-.07,fold(x*.25+z*.097,102.));
  float height=world.y;
  float rising=across+height*.157+fold(height*.29+z*.031,109.)*(.66+deflection*.14);
  float belt=height*.351+x*.087+z*.093+fold(height*.25+x*.064,122.)*.57;
  float wallBranch=filament(rising,.020,141.);
  float wallCross=filament(belt-seconds*1.46,.022,188.);
  float signal=mix(max(wallBranch,wallCross*.86),max(floorBranch,floorCross),groundFace);
  float front=distanceFromSource+height*.32+fold(z*.091+x*.069,60.)*8.;
  float reached=1.-smoothstep(sweep-9.,sweep+12.,front);
  float peak=exp(-abs(front-sweep)*.19);
  signal*=.69+peak*(.31+surge*.17);
  float strength=signal*reached*(.78+.22*progress);
  return strength;
}
`;

const fragment = `
varying vec3 world;
varying vec3 surfaceNormal;
uniform vec2 source;
uniform float sweep;
uniform float progress;
uniform float seconds;
uniform float surge;
uniform float deflection;

${cityInkFilaments}
void main(){
  float strength=cityInkMask(world,surfaceNormal,source,sweep,progress,seconds,surge,deflection);
  if(strength<.13)discard;
  // The ink pass reserves green for surface effects and maps it to the shot palette.
  gl_FragColor=vec4(.028,1.,.045,strength);
}
`;

const rayCount=13;
const rayLegs=7;
const mix=(a,b,t)=>a+(b-a)*t;
const signedNoise=seed=>{
  const n=Math.sin(seed*91.713+7.51)*18189.67;
  return 2*(n-Math.floor(n))-1;
};

const surgeLevels=[.20,1,.34,.77,.28,.58];
const directions=[0,1,-.42,.66,-.65,.24];

export function cityInkPulseAt(age,duration){
  // Hold the released geometry for full groups of output frames.
  const holdFrames=duration<.24?4:6;
  const frames=Math.max(1,Math.round(duration*60));
  const tick=Math.min(Math.ceil(frames/holdFrames)-1,Math.floor((Math.max(0,age)+1e-8)*60/holdFrames));
  const progress=Math.min(1,tick/Math.max(1,Math.min(5,Math.ceil(frames/holdFrames)-1)));
  const index=tick%surgeLevels.length;
  const decay=tick<5?1:.65;
  return {seconds:tick*holdFrames/60,progress,surge:surgeLevels[index]*decay,deflection:directions[index]*decay};
}

function surfaceMesh(source,material){
  if(!source.isInstancedMesh){
    const mesh=new THREE.Mesh(source.geometry,material);
    mesh.position.copy(source.position);
    mesh.quaternion.copy(source.quaternion);
    return mesh;
  }
  const mesh=new THREE.InstancedMesh(source.geometry,material,source.count);
  mesh.instanceMatrix=source.instanceMatrix;
  mesh.boundingSphere=source.boundingSphere;
  return mesh;
}

// The V35 air branches use the scene's camera and opaque depth buffer.
export function createCityInkRays(){
  const vertices=new Float32Array(branchFloats);
  const geometry=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(vertices,3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  const rays=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({
    color:'#07ff0b',toneMapped:false,depthWrite:false,fog:false,
  }));
  rays.frustumCulled=false;
  function update(ink,stepped,origin,radius,floorY,seedRadius=radius){
    rays.visible=!!origin;
    if(!origin)return;
    const offset=writeBranches(vertices,ink,stepped,origin,radius,floorY,seedRadius);
    geometry.setDrawRange(0,offset/3);
    positions.needsUpdate=true;
  }
  return {rays,update};
}

export function createCityInkWrap(scene,ground,architecture) {
  const uniforms={
    source:{value:new THREE.Vector2()},sweep:{value:0},
    progress:{value:0},seconds:{value:0},
    surge:{value:0},deflection:{value:0},
  };
  const material=new THREE.ShaderMaterial({
    uniforms, vertexShader:vertex, fragmentShader:fragment,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3,
  });
  const floor=surfaceMesh(ground,material);
  const walls=surfaceMesh(architecture,material);
  const {rays,update}=createCityInkRays();
  const group=new THREE.Group();
  group.name='City ink wrap';
  group.add(floor,walls,rays);
  group.visible=false;
  scene.add(group);

  const ndc=new THREE.Vector3();
  return (ink,camera,star,radius)=>{
    group.visible=!!ink;
    if(!ink)return;

    const stepped=ink.stepped
      ? cityInkPulseAt(ink.age,ink.duration)
      : {seconds:ink.age,progress:Math.max(0,Math.min(1,ink.age/Math.max(.10,ink.duration-.025))),surge:0,deflection:0};
    const {seconds,progress,surge,deflection}=stepped;
    const hasStar=star.visible!==false&&ndc.copy(star.position).project(camera).z<1&&
      ndc.z>-1&&Math.abs(ndc.x)<1.16&&Math.abs(ndc.y)<1.13;
    const origin=hasStar?star.position:null;
    const x=origin?.x??0;
    const z=origin?.z??ground.position.z+45;
    uniforms.source.value.set(x,z);
    uniforms.sweep.value=(hasStar?40+115*progress:22+74*progress)+surge*6;
    uniforms.progress.value=progress;
    uniforms.seconds.value=seconds;
    uniforms.surge.value=surge;
    uniforms.deflection.value=deflection;
    update(ink,stepped,origin,radius,ground.position.y+.12);
  };
}

// V35 contour path in world units. Multiple renderers can share the path without sharing state.
export const branchFloats=(rayCount*rayLegs+Math.ceil(rayCount/2)*3)*6;
export function writeBranches(vertices,ink,{progress,surge,deflection},origin,radius,floorY,seedRadius=radius){
    const {x,z}=origin;
    const reach=ink.fromCore?.025+.975*Math.sqrt(progress):ink.stepped?.25+.75*Math.sqrt(progress):.31+.69*Math.min(1,progress*2.5);
    let offset=0;
    function reveal(points,amount){
      const limit=Math.max(0,Math.min(1,amount))*(points.length-1);
      for(let leg=0;leg<limit;leg++){
        const from=points[leg],to=points[leg+1],part=Math.min(1,limit-leg);
        vertices[offset++]=from[0];
        vertices[offset++]=from[1];
        vertices[offset++]=from[2];
        vertices[offset++]=mix(from[0],to[0],part);
        vertices[offset++]=mix(from[1],to[1],part);
        vertices[offset++]=mix(from[2],to[2],part);
      }
    }
    for(let i=0;i<rayCount;i++){
      const spread=(i/(rayCount-1)-.5)*2;
      // V35 holds radius per shot. A breathing star must not reseed its path every frame.
      const seed=i*19.3+seedRadius*2.1;
      const rayReach=ink.stepped?reach-(i%3)*.10*(1-progress):reach;
      const tx=x+spread*(27+(i%4)*12+surge*9)+signedNoise(seed)*16;
      const tz=z+40+(i%5)*8+Math.abs(spread)*10+surge*5;
      const sx=x+spread*radius*.71;
      const sy=origin.y-radius*(.23+.22*(1-Math.abs(spread)));
      const sz=z+radius*.68;

      const points=[[sx,sy,sz]];
      for(let leg=1;leg<rayLegs;leg++){
        const t=leg/rayLegs, kink=leg%2===0?-1:1;
        points.push([
          mix(sx,tx,t)+(kink*(3.2+t*6.1)+signedNoise(seed+leg)*3.5)+deflection*t*(i%2===0?6:-5),
          Math.max(floorY,mix(sy,floorY,t)+signedNoise(seed+leg*4.7)*(3.8+t*4.4)+surge*t*(leg%2===0?1.4:-1.1)),
          mix(sz,tz,t)+signedNoise(seed+leg*3.1)*4,
        ]);
      }
      points.push([tx,i%4===0?3.2:floorY,tz]);
      reveal(points,rayReach);
      if(i%2===0&&rayReach>.42){
        const [fx,fy,fz]=points[3], side=i%4===0?-1:1;
        reveal([[fx,fy,fz],[fx+side*(9+surge*3),fy+2.7,fz+5],[fx+side*6,fy+5.8+surge*2,fz+12],
          [fx+side*(17+signedNoise(seed+3)*6+deflection*4),fy+4,fz+19]],(rayReach-.42)/.58);
      }
    }
    return offset;
}
