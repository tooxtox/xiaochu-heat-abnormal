// Light the existing equipment in its own coordinates. Only the phosphor
// changes; the original meshes, normals, camera clearance and shadows survive.
import * as T from 'three';
import {smooth,sat} from './v48_print.mjs';

const screenVertex=`
 uniform mat4 part;
 varying vec3 shell;
 void main(){
   shell=(part*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }
`;
const screenFragment=`
 varying vec3 shell;
 uniform vec4 drive;
 uniform float console62;
 float trace(float d,float w){
   return 1.-smoothstep(.0,max(w,fwidth(d)*1.17),abs(d));
 }
 void main(){
  // GPU-dequantised vertices of the case and inset chart strips share
  // the same screen coordinates, even in the two-panel console model.
  bool twin=console62>.5,right=twin&&shell.x>.33;
  vec2 centre=twin?(right?vec2(.860,1.948):vec2(-.520,1.780)):vec2(0.,1.970);
  vec2 size=twin?(right?vec2(.879,1.240):vec2(1.476,.904)):vec2(2.578,1.140);
  vec2 q=(shell.xy-centre)/size;
  if(shell.z>-.16||shell.y<1.28){
   gl_FragColor=vec4(.082,.26,.31,1.);return;
  }
  float t=drive.x,alarm=drive.y,beat=drive.z,strike=drive.w;
  float x=q.x+.5,y=q.y+.5;
  vec2 p=q*vec2(size.x/size.y,1.);
  float screen=max(abs(q.x),abs(q.y));
  vec3 live=mix(vec3(.30,.77,.96),vec3(1.,.13,.019),alarm);
  vec3 light=mix(vec3(.70,.90,1.),vec3(1.,.55,.17),alarm);
  vec3 col=vec3(.004,.009,.022)+live*.044;
  float g=max(trace(fract(x*20.)-.5,.032),trace(fract(y*10.)-.5,.037));
  col+=.037*live*g;
  // A moving scan under the grid, with separate decay for the trace.
  float scan=fract(.81*t-x);
  col+=.11*live*exp(-scan*13.);
  float r=length(p),a=atan(p.y,p.x);
  float radius=(right?.096:.144)+.022*beat+.225*strike;
  float edge=r-radius;
  if(!right){
   float s=.044*sin((x-.17*t)*29.)+.032*sin(45.*x-t*7.5);
   float band=fract((x-.20*t)*9.8);
   s+=sin(band*6.28)*(.04+.17*beat)*exp(-25.*(band-.5)*(band-.5));
   float path=q.y-s*(1.-.86*strike);
   col+=live*trace(path,.018)*(.59+.66*exp(-scan*6.));
   col+=light*exp(-abs(path)*28.)*.24;
   float tick=step(.42,fract(x*31.));
   float bars=step(y,.095+.079*sin(floor(31.*x)*71.4+t*5.)+.06*beat);
   col+=live*(tick*bars*step(.06,y))*.52;
  }
  float strand=edge+.014*sin(15.*a+t*3.)+.009*cos(34.*a-7.*t);
  col*=.09+.91*smoothstep(-.019,0.,edge);
  col+=live*(.6*trace(edge,.016)+.18*trace(strand,.026)+.22*exp(-max(edge,.0)*21.)*step(0.,edge));
  col+=light*(.8*trace(edge+.003,.011)+.16*trace(edge-.061,.004)*(1.-step(4.7,mod(a+4.*t,6.283))));
  col*=1.-smoothstep(.45,.52,screen)*.84;
  col*=.92+.08*sin(gl_FragCoord.y*2.82);
  gl_FragColor=vec4(col,1.);
 }`;

function screens(scene,library,drive,bank){
 const parts=new Map();
 for(const key of ['scope','console','rack','breaker','iris','exchanger','shuttle']){
  for(const src of library.get(key)||[]){
   if(src.material.emissive?.getHex())parts.set(src.geometry,{key,src});
  }
 }
 scene.traverse(o=>{
  const item=o.isInstancedMesh&&parts.get(o.geometry);
  if(!item)return;
  const {key,src}=item;
  if(key==='scope'||key==='console'){
   o.material=new T.ShaderMaterial({
     name:'Timebase on '+key,uniforms:{part:{value:src.matrixWorld},console62:{value:+(key==='console')},drive},
     vertexShader:screenVertex,fragmentShader:screenFragment,
   });
   return;
  }
  // The rack lights chase in the z direction. One value is shared with
  // the nearby moving point light, so there is always a visible source.
  const m=o.material.clone();
  const ring=key==='iris'||key==='exchanger',bird=key==='shuttle';
  const main=src.material.name==='lcd';
  m.customProgramCacheKey=()=>['station62',ring,bird,main].join('/');
  m.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{drive,bank});
   s.vertexShader='varying vec3 station;\n'+s.vertexShader.replace('#include <project_vertex>',`
    station=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    #include <project_vertex>`);
   s.fragmentShader='varying vec3 station;uniform vec4 drive,bank;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
    float delta=station.z-bank.x;
    float pulse=exp(-.074*delta*delta);
    float side=step(0.,station.x);
    float code=fract(station.y*1.01+side*.4+drive.x*.37);
    float hot=clamp(drive.y*(.32+.68*pulse)+.86*drive.w,0.,1.);
    vec3 lamp=mix(vec3(.08,.28,.51),vec3(1.,.087,.006),hot);
    ${main?'lamp*=.36;':''}
    ${ring?'pulse=max(.32,bank.z);hot=max(hot,bank.z);lamp=mix(vec3(.26,.51,.65),vec3(1.,.091,.017),hot);':''}
    ${bird?'lamp=vec3(.73,.91,.99);pulse=.97;':''}
    totalEmissiveRadiance=lamp*(.13+(.16+.035*drive.z)*smoothstep(.80,.97,code)+pulse*(.41+1.4*bank.y));
   `);
  };
  o.material=m;
 });
}

export function createStation(scene,library,id){
 const drive={value:new T.Vector4()},bank={value:new T.Vector4()};
 screens(scene,library,drive,bank);
 const cool=new T.Color('#70c6fd'),hot=new T.Color('#ff4c18');
 const lights=[-1,1].map(()=>{
  const k=new T.PointLight('#6db9ef',38,10.9,1.82);scene.add(k);return k;
 });
 return t=>{
  const {heat,pulse,hold}=scene.userData.thermal62;
  let z,x,y=2.6,centre=0,alarm=heat,strike=heat*.25,gain=.3,level=42;
  if(id==='relay'){
   const rise=smooth((t-18.61)/5.17);
   strike=rise;alarm=.07+.92*rise;
   z=-6.42-3.6*(1-rise);x=2.28;centre=6.3;
   gain=.41+.52*rise;level=32;
  }else if(id===21){
   const f=sat((t-138.31)/14.42),fall=smooth((t-144.72)/6.97);
   z=t<152.8?5.9-42.7*(.48*f+.52*f*f):-43.1-9.89*smooth((t-159.4)/4.39);
   x=z< -18?3.26:6.01;y=t<159?2.59+3.41*fall:1.0+4.4*smooth((t-160.18)/3.6);
   alarm=.04+.74*smooth((t-139.1)/3.32)+.22*fall;
   if(t>=159)alarm=1-.70*smooth((t-160)/5.7);
   gain=.53+.46*alarm;level=78;
   strike=t<159?smooth((t-141.18)/2.31)*(1-smooth((t-144.37)/1.32)):.6*(1-smooth((t-159.4)/4.13));
  }else if(id===22){
   const ignition=smooth((t-174.17)/1.48)*(1-smooth((t-175.76)/2.33));
   z=-9.03;x=2.11;centre=-1.12;y=1.63+.76*ignition;
   alarm=.16+.84*ignition;gain=.25+.74*ignition;level=38+53*ignition;
   strike=ignition;
  }else{
   z=-13.5+3.51*Math.cos(2.01*t);x=4.2;alarm=.96;gain=.76;strike=heat*.77;
  }
  const wake=(1-.84*hold)*(.92+.18*pulse);
  drive.value.set(t,alarm,pulse,strike);
  bank.value.set(z,gain*wake,sat((alarm-.56)*1.94)*wake,0);
  for(let j=0;j<lights.length;j++){
   const lamp=lights[j],sign=j?1:-1;
   lamp.position.set(centre+sign*x,y,z+sign*(id===21?1.75:.44));
   lamp.intensity=level*gain*wake*(j===1?.77:1);
   lamp.color.copy(cool).lerp(hot,sat(alarm*(j===1?1.21:1.05)));
  }
 };
}
