// V61 · 熔断. The eclipse keeps its existing opaque disc and orbiting matter.
// This atmosphere is optically thin. Its image-space extent is derived from
// the same stellar radius as the photosphere, never from a screen-space mask.
import * as THREE from 'three';

const vertex = /* glsl */ `
 varying vec2 limb;
 void main(){
   limb=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }
`;

const atmosphere = /* glsl */ `
 varying vec2 limb;
 uniform float time, heat, pulse, power;

 // Longitude is periodic, altitude is open. Wrap lattice *addresses*, not
 // coordinates, so the last column joins the first without a moving seam.
 float hash(vec2 q){
   vec3 a=fract(q.xyx*vec3(.1031,.11369,.13787));
   a+=dot(a,a.yzx+19.19);
   return fract((a.x+a.y)*a.z);
 }
 float turbulence(vec2 q,float count,float pitch){
   vec2 uv=q*vec2(count,pitch), f=fract(uv);
   float y=floor(uv.y);
   float x=mod(floor(uv.x),count), z=mod(x+1.,count);
   f=f*f*(3.-2.*f);
   return mix(mix(hash(vec2(x,y)),hash(vec2(z,y)),f.x),
              mix(hash(vec2(x,y+1.)),hash(vec2(z,y+1.)),f.x),f.y);
 }
 void main(){
   float radius=length(limb), d=radius-1., h=max(d,0.);
   float pixel=max(.0001,fwidth(radius)*.72);
   float a=atan(limb.y,limb.x)/6.28318530718+.5;
   float u=a-time*.007;
   // Active belts turn slowly. Within each belt the plasma moves outwards
   // and folds back on itself. Timing is continuous even on the held cels.
   float quiet=turbulence(vec2(u,h*.45-time*.035),9.,2.3);
   float eddy=turbulence(vec2(u,h-time*.083),17.,5.);
   float cell=turbulence(vec2(u+eddy*.018,h-time*.134),47.,13.);
   float activeRegion=smoothstep(.27,.83,.62*quiet+.38*eddy);
   float reach=.63+.51*heat+.08*pulse;
   float curl=(eddy-.5)*.034+(cell-.5)*.009;
   float jet=u+curl*(.4+1.8*h)+h*(quiet-.44)*.12;
   vec2 q=vec2(jet,h-.23*time);
   float field=.45*turbulence(q,43.,5.1)+.29*turbulence(q,89.,10.7)
              +.17*turbulence(q,183.,21.5)+.09*turbulence(q,337.,46.);
   float rise=h/(.20+.49*activeRegion)/reach;
   float envelope=(1.-smoothstep(.48,1.13,h))*exp(-rise*2.18);
   float border=field+.075*cell-h*(.39+.21*(1.-activeRegion));
   // Very fine striations are attenuated before they become sub-pixel.
   float thread=turbulence(vec2(jet+.006*field,h-time*.32),511.,31.);
   float ribs=mix(.5,thread,1.-smoothstep(.004,.022,pixel));
   float ridge=border+.065*(ribs-.5)-.545;
   float aa=min(.16,.42*fwidth(ridge));
   float vein=(1.-smoothstep(.007,.046+aa,abs(ridge)))*.046/(.046+aa);
   float filament=vein*vein+.6*smoothstep(.56,.85,ribs)*field;
   float flame=smoothstep(.39,.72,border)*(.64+1.8*activeRegion);
   float faint=(.046+.33*activeRegion)*(.28+eddy)*envelope;
   float strength=(flame*(.53+filament)+filament*.55)*envelope*reach;
   float curtain=turbulence(vec2(u+.03*field-.04*eddy,h-.19*time),71.,9.);
   float ash=(.19+.81*activeRegion)*(.36+.64*curtain)
             *smoothstep(.015,.073,h)*(1.-smoothstep(.11,.51,h+.29*(field-.5)));
   // A razor edge and a ruptured, slightly offset granulation front.
   float width=.004+.007*field+.007*activeRegion;
   float edge=1.-smoothstep(width-pixel,width+pixel,abs(d-.002));
   float tooth=abs(h-.004-.03*field-.009*ribs);
   float granule=exp(-tooth*58.)*(.12+field);
   float white=(1.-smoothstep(.002,.004+pixel,tooth))*smoothstep(.28,.71,cell);
   float glare=exp(-h*(20.-7.*activeRegion))*(.16+.75*field);
   float inner=smoothstep(-.002-pixel,.001+pixel,d);
   float rim=(.21+.88*field+.31*activeRegion)*(.83+.32*heat+.15*pulse);
   vec3 c=vec3(.59,.009,.0015)*faint;
   c+=vec3(1.12,.038,.003)*strength;
   c+=vec3(1.18,.159,.006)*(granule+glare)*rim;
   c+=vec3(1.26,.92,.50)*(edge+.8*white)*rim;
   c+=vec3(.68,.51,.083)*max(strength-.43,0.)*1.37;
   // Premultiplication keeps the hot edge distinct even against a pale sky.
   float opacity=min(.97,.8*edge+.29*glare+.38*granule+.63*strength+.45*faint+.75*ash);
   gl_FragColor=vec4(c,opacity)*(power*inner);
 }
`;

// Inclined magnetic loops. Each bundle has two surface roots and its own
// evolution. The emitting knots run along the loops, independent of the
// much slower deformation of the fields carrying them.
const prominenceVertex = /* glsl */ `
 attribute vec4 belt;
 attribute vec3 filament;
 uniform float time, heat, invHeight;
 varying vec4 light;
 void main(){
   float v=position.x, side=position.y, lane=position.z;
   float angle=belt.x+time*.04398;
   float span=belt.y, altitude=belt.z, phase=belt.w;
   float k=time*filament.y+phase;
   float roll=sin(k*.77);
   float drive=.46+.54*sin(.86*k+.2*sin(2.1*k));
   float arch=sin(3.14159265359*v);
   float curl=sin(6.2831853*v-k*.52)*.18;
   float radial=.97+altitude*(.56+.47*drive+.24*lane)*(.54+.49*heat)
                *arch*(1.+curl+.068*sin(v*24.+k*1.1+lane*2.6)+.023*sin(v*48.+k*2.3+filament.x));
   float arc=angle+span*(-cos(v*3.14159265)+arch*(1.23*roll+lane*.41+.71*arch));
   arc+=arch*(.017*sin(v*17.-2.3*k+lane)+.006*sin(v*53.+k*1.7+filament.x));
   vec2 axis=vec2(cos(arc),sin(arc)), tangent=vec2(-axis.y,axis.x);
   vec2 normal=normalize(axis*(span*arch)-tangent*altitude*(cos(v*3.14159265)+.3*curl));
   float width=filament.z*(.73+.27*sin(v*14.-k*3.+lane))*(.7+.3*heat);
   float z=arch*altitude*(sin(1.6*phase)*.36+lane*.22+.12*sin(v*7.+k));
   float pixel=-2.*modelViewMatrix[3].z*invHeight/(projectionMatrix[1][1]*length(modelViewMatrix[1].xyz));
   float band=max(width,1.4*pixel);
   vec2 p=axis*radial+normal*(band*side);
   light=vec4(side*band/width,drive,arch,filament.x+v*15.-k*5.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,z,1.);
 }
`;
const prominenceFragment = /* glsl */ `
 varying vec4 light;
 uniform float heat,power,pulse;
 void main(){
   float x=abs(light.x);
   float knot=pow(max(0.,.5+.5*sin(light.w+.67*sin(light.w*1.63))),4.);
   float aa=.45*fwidth(light.x);
   float core=.094+aa, glow=.56+aa;
   float filament=.098/core*exp(-x/core)+.115/glow*exp(-x*x/(glow*glow));
   float fall=smoothstep(.06,.24,light.z)*(1.-.43*light.z);
   float pump=(.38+.79*heat+.38*pulse)*(.11+.89*light.y);
   vec3 color=mix(vec3(1.,.029,.003),vec3(1.3,.39,.033),knot*.86);
   gl_FragColor=vec4(color*filament*power*pump*fall*(.5+1.7*knot),0.);
 }
`;

function fieldGeometry() {
  const vertex = [], bundle = [], strands = [], indices = [];
  const rand = s => THREE.MathUtils.euclideanModulo(Math.sin(s * 127.1 + 13.57) * 43758.5453, 1);
  const steps = 72;
  for (let i = 0; i < 23; i++) {
    const angle = i * 2.399963 + .37 * rand(i + 111);
    const tall = i === 0 || i === 4 || i === 6 || i === 21;
    const height = (tall ? .30 : .083) + .29 * rand(137 + i) ** 2;
    const span = (.23 + .46 * rand(i * 11)) * height;
    const phase = rand(i + 319) * 27;
    const count = tall ? 9 : 4;
    for (let j = 0; j < count; j++) {
      const id = i * 13 + j;
      const lane = j / (count - 1) - .5;
      const seed = rand(793 + id) * 36;
      const tempo = .76 + .73 * rand(i + 17);
      const width = .015 + .036 * rand(id + 55) ** 2;
      for (let s = 0; s <= steps; s++) {
        const v = vertex.length / 3;
        for (const sign of [-1, 1]) {
          vertex.push(s / steps, sign, lane);
          bundle.push(angle, span, height, phase);
          strands.push(seed, tempo, width);
        }
        if (s) indices.push(v - 2, v - 1, v, v, v - 1, v + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertex, 3));
  g.setAttribute('belt', new THREE.Float32BufferAttribute(bundle, 4));
  g.setAttribute('filament', new THREE.Float32BufferAttribute(strands, 3));
  g.setIndex(indices);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  return g;
}

const unit = x => THREE.MathUtils.clamp(x ?? 0, 0, 1);

export function createCorona(scene) {
  const root = new THREE.Group();
  root.name = 'V61 · corona and magnetic prominences';
  const uniforms = { time: {value: 0}, heat: {value: 0}, pulse: {value: 0}, power: {value: 0}, invHeight: {value: 1/1080} };
  const common = { uniforms, transparent: true, toneMapped: false, premultipliedAlpha: true,
    blending: THREE.NormalBlending, depthTest: true, depthWrite: false };
  const rim = new THREE.Mesh(new THREE.RingGeometry(.962, 2.16, 128), new THREE.ShaderMaterial({
    ...common, vertexShader: vertex, fragmentShader: atmosphere,
  }));
  const loops = new THREE.Mesh(fieldGeometry(), new THREE.ShaderMaterial({
    ...common, vertexShader: prominenceVertex, fragmentShader: prominenceFragment,
    side: THREE.DoubleSide, forceSinglePass: true,
  }));
  loops.onBeforeRender = renderer => {
    uniforms.invHeight.value = 1 / (renderer.getRenderTarget()?.height ?? renderer.domElement.height);
  };
  root.add(rim, loops);
  scene.add(root);
  root.visible = false;
  const eye = new THREE.Vector3();

  return (camera, center, radius, t, thermal) => {
    const power = unit(thermal?.corona);
    root.visible = !!center && radius > 0 && power > .001;
    if (!root.visible) return;
    const sphere = scene.userData.blackStar?.position === center;
    root.position.copy(center);
    if (sphere) {
      // V45 uses a sphere. Its apparent edge is the circle of tangency,
      // not the equator. Keep the shell on that same cone as the lens dives.
      eye.subVectors(camera.position, center);
      const ratio = Math.min(.993, radius / eye.length());
      root.position.addScaledVector(eye, ratio * ratio);
      root.lookAt(camera.position);
      root.scale.setScalar(radius * Math.sqrt(1 - ratio * ratio));
    } else {
      // V49 uses a flattened disc. The subjective cuts use the exact same
      // camera-facing basis for the black core and this luminous skin.
      root.quaternion.copy(camera.quaternion);
      root.scale.setScalar(radius);
    }
    const order = scene.userData.blackStar ? .4 : 3.25;
    rim.renderOrder = order;
    loops.renderOrder = order + .01;
    uniforms.time.value = t;
    uniforms.heat.value = unit(thermal.heat);
    uniforms.pulse.value = unit(thermal.pulse);
    uniforms.power.value = power;
  };
}

