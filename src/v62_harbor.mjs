// Static quays in the reverse angle, deep pilings and a moving tidal surface.
// The dock in the middle can break, while the port behind it stays anchored.
import * as T from 'three';
import {rnd} from './v48_print.mjs';

export function harbor62(dock,addBoxes){
 const base=[],lamps=[],slate='#514450',rock='#796773',pale='#b09996';
 const b=(...args)=>base.push(args);
 for(const s of [-1,1]){
  b(4.77*s,-1.16,-43,.37,1.31,171,slate);
  for(let k=0;k<23;k++){
   const z=29-k*7.36;
   b(s*4.92,-1.26,z,.5,2.41,.52,slate);
   b(s*4.92,-.54,z,.58,.16,.6,pale);
   b(s*4.99,-1.18,z,.14,.19,7.39,rock);
  }
  // Silhouettes on the far bank, cropped above the waterline by the waves.
  b(s*69,-1,-49,66,3.9,259,rock);
  for(let j=0;j<43;j++){
   const n=j*19+100*s,x=s*(42+20*rnd(n+18)),z=37-j*4.8;
   const h=1.6+9.8*rnd(n+1)**2,w=3+7*rnd(n);
   b(x,h*.5,z,w,h,4.87,j%4?rock:slate);
   for(let m=0;m<Math.floor(h/1.8);m++){
    b(x-s*(w*.5+.05),h-.63-1.8*m,z,.12,.38,3.9,slate);
   }
   if(j%8===1){
    b(x,h+3.8,z,.44,7.64,.44,slate);
    b(x,h+6.41,z,.49,.76,.53,pale);
    lamps.push([x,h+7.61,z,.35,.36,.36,'#f68c46']);
   }
  }
 }
 for(let j=0;j<5;j++){
  const z=8-j*28,sign=j%2?1:-1;
  // The cargo works, their aprons, and the waterline of each ship.
  b(sign*14,-.71,z,7.1,2.31,13.3,slate);
  b(sign*14,.36,z,7.19,.18,13.58,pale);
  b(-sign*18,-1.27,z-8,5.06,1.46,15.21,slate);
  b(-sign*18,-1.15,z-8,5.14,.16,15.32,pale);
  for(let a=-2;a<=2;a++){
   b(sign*10.6,-.56,z+a*2.61,.48,2.46,.36,slate);
   b(sign*10.59,.45,z+a*2.61,.52,.26,.4,pale);
  }
  const x=j%2===0?17:-19,boom=10-29*j;
  b(x,-1,boom,6.8,2.34,7.8,slate);
  b(-x*.65,-.99,boom-6,5.24,2,9.1,rock);
  b(x*.55,17.31,boom-.17,.90*Math.abs(x),.095,.17,rock);
  for(let k=0;k<8;k++){
   b(x,1+k*2.1,boom,1.23,.13,1.28,slate);

   b(x*(.19+k*.102),17.53,boom-.17,.12,.47,.22,slate);
  }
  lamps.push([x,18.1,boom,.31,.41,.32,'#ec4621']);
 }
 addBoxes(dock,base);addBoxes(dock,lamps);

 // The lines lighten in the lee of the pilings. Their direction travels
 // against the dolly until the impact reaches the water below the observer.
 const uniforms={clock62:{value:0},lag62:{value:0},hot62:{value:0}};
 const sea=new T.Mesh(new T.PlaneGeometry(530,530),new T.ShaderMaterial({
  uniforms,vertexShader:`varying vec3 p;
    void main(){
     vec4 wp=modelMatrix*vec4(position,1.);
     p=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;
    }`,
  fragmentShader:`varying vec3 p;uniform float clock62,lag62,hot62;
    float rng(vec2 p){vec3 q=fract(p.xyx*vec3(.1071,.1072,.1021));q+=dot(q.zxy,q+32.71);return fract((q.x+q.y)*q.z);}
    float waves(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(rng(i),rng(i+vec2(1,0)),f.x),mix(rng(i+vec2(0,1)),rng(i+1.),f.x),f.y);
    }
    void main(){
     float age=clock62,dist=length(p-cameraPosition);
     vec2 u=p.xz*vec2(.69,3.47);
     float q=length(p.xz-vec2(0.,-2.))-max(0.,lag62)*26.;
     float front=exp(-abs(q)*.52)*smoothstep(0.,.26,lag62);
     float n=waves(u*.35+vec2(.13,-.66)*age);
     float a=waves(u+vec2(.53,.3)*age+n*2.+front);
     float line=smoothstep(.68,.73,a+.09*n);
     float crest=1.-smoothstep(.0,.08+min(.16,fwidth(a)),abs(a-.64));
     float sun=pow(max(.0,1.-abs((p.x-cameraPosition.x)*.13-(n-.5))),4.);
     float tint=mix(.049,.255,smoothstep(.18,.68,a));
     vec3 c=vec3(.94,.83,.94)*tint;
     c+=vec3(1.,.83,.72)*(.31*line+.17*crest+.26*sun+front*(.23+.45*hot62));
     c*=.72+.28*smoothstep(5.,8.,abs(p.x));
     gl_FragColor=vec4(mix(c,vec3(.84,.73,.68),smoothstep(21.,89.,dist)),1.);
    }`
 }));
 sea.name='Tidal return beneath the pier';sea.rotation.x=-Math.PI*.5;sea.position.set(0,-1.41,-46);dock.add(sea);
 return e=>{
  uniforms.clock62.value=e.t;uniforms.lag62.value=e.hit;uniforms.hot62.value=e.thermal.heat;
 };
}

