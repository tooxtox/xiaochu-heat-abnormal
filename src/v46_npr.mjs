// V46 Bold Hand-Inked Anime Contour + Graphic Screentone Post-Processing Pass.
// Replaces V45's subtle grey edge with unmistakable G-pen deep-indigo / burgundy anime linework
// that stays sharp across foreground, midground, and distant city skylines.
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { cityInkFilaments } from './v35_city_ink_wrap.mjs';
import { Vector2, Color, Matrix4, Vector3, Vector4 } from 'three';

export function v46InkPass(gtao, w, h) {
  const pass = new ShaderPass({
    uniforms: {
      field: { value: new Vector4() },
      unproject: { value: new Matrix4() },
      epicentre: { value: new Vector3() },
      beam: { value: new Color() },
      inkColor: { value: new Color('#0e1428') },
      hotMode: { value: 0 },
      direction: { value: 1 },
      tDiffuse: { value: null },
      dep: { value: null },
      norm: { value: null },
      px: { value: new Vector2(1 / w, 1 / h) },
    },
    vertexShader:
      'varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 uv0;
   uniform sampler2D tDiffuse,dep,norm;
   uniform vec2 px;uniform vec3 beam,inkColor;uniform float direction,hotMode;
   uniform mat4 unproject;
   uniform vec4 field;
   uniform vec3 epicentre;
   ${cityInkFilaments}
   float depth(vec2 p){return .12/(1.-texture2D(dep,p).r*.99953846);}
   void main(){
    vec3 rgb=texture2D(tDiffuse,uv0).rgb;
    float d=depth(uv0);
    vec3 n=texture2D(norm,uv0).rgb;

    // 8-tap anime G-pen silhouette + crease line extractor (bold outer contour + crisp inner seams)
    float dEdge=0., nEdge=0.;
    for(int i=0;i<8;i++){
     float a=float(i)*0.78539816;
     vec2 dir=vec2(cos(a),sin(a));
     float radius=(i<4)?1.35:1.05;
     vec2 p=uv0+px*dir*radius;
     float dp=depth(p);
     dEdge=max(dEdge,smoothstep(.022,.135,(dp-d)/max(d,.15)));
     nEdge=max(nEdge,smoothstep(.20,.50,length(n-texture2D(norm,p).rgb)));
    }
    // Keep crisp architectural anime outlines visible out into the skyline!
    float distFade=1.-smoothstep(52.,145.,d);
    float brightProtect=1.-smoothstep(1.15,2.2,max(max(rgb.r,rgb.g),rgb.b));
    float edge=max(dEdge*1.05, nEdge*0.72)*distFade*brightProtect;
    edge=smoothstep(0.18,0.62,edge);

    // Graphic slanted pop-anime light shafts (crisp graphic bands rather than blurry fog)
    vec2 ray=(uv0-.5)*vec2(1.45,.82);
    float light=0.;
    float reach=min(32.,d);
    for(int i=0;i<10;i++){
      float z=reach*(float(i)+.5)/10.;
      vec2 p=ray*z;
      float x=p.x-direction*(.5*p.y+.14*z);
      float slit=abs(fract(x*.107+.23)-.5);
      light+=exp(-z*.062)*(1.-smoothstep(.03,.085,slit))*smoothstep(-4.,2.,p.y);
    }

    // Preserve V35/V45 city ink radiation filaments on line-art shots
    if(field.x>0. && d<115.){
     vec4 wp=unproject*vec4(uv0*2.-1.,texture2D(dep,uv0).r*2.-1.,1.);
     vec3 world=wp.xyz/wp.w;
     vec3 face=normalize(cross(dFdx(world),dFdy(world)));
     float signal=cityInkMask(world,face,epicentre.xz,field.x,field.y,field.z,0.,0.);
     if(signal>.13&&distance(world,epicentre)>field.w+1.)rgb=mix(rgb,vec3(.01,1.12,.014),signal*.48);
    }

    // Subtle graphic manga halftone accent in deepest shadow crevices
    float lum=dot(rgb,vec3(.2126,.7152,.0722));
    vec2 sc=gl_FragCoord.xy;
    vec2 rsc=vec2(sc.x*.7071+sc.y*.7071,-sc.x*.7071+sc.y*.7071)/7.5;
    float ht=step(length(fract(rsc)-.5)*1.4142,smoothstep(.16,.02,lum)*.48)*(1.-smoothstep(95.,180.,d));
    rgb=mix(rgb,inkColor*1.25,ht*.24);

    // Bold hand-inked line composite
    vec3 inked=mix(rgb,inkColor,.84*edge);
    gl_FragColor=vec4(inked+beam*light*reach/155.,1.);
   }`,
  });
  pass.uniforms.norm.value = gtao.normalTexture;
  pass.uniforms.dep.value = gtao.depthTexture;
  pass.updateField = (scene, camera) => {
    const u = pass.uniforms;
    const hot = Boolean(scene.userData.hot);
    u.hotMode.value = hot ? 1 : 0;
    u.inkColor.value.set(hot ? '#1e0818' : '#0e1428');
    const star = scene.userData.blackStar;
    u.field.value.x = 0;
    if (!star || !scene.userData.star) return;
    const v = star.weather;
    if (!v.ink) return;
    u.field.value.set(40 + 115 * v.progress, v.progress, v.seconds, star.radius);
    u.epicentre.value.copy(star.position);
    u.unproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  };
  return pass;
}
