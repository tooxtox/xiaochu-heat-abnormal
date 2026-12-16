import { releaseAt } from './v45_release.mjs';
import * as T from 'three';
import { cityInkPulseAt } from './v35_city_ink_wrap.mjs';
import { DIVE_START, IMPACT_BEAT } from './v25_impact.mjs';

const smooth = T.MathUtils.smoothstep;
export function surgeAt(id, t, cue, ink) {
  const age = Math.max(0, t - cue.start);
  // V36 held a new branch drawing for 4 or 6 frames. Keep the camera and exposure continuous.
  const pulse = ink ? cityInkPulseAt(ink.age, ink.duration) : cityInkPulseAt(age, cue.end - cue.start);
  const dive = smooth(t, DIVE_START, IMPACT_BEAT);
  const onset = smooth(age, 0, id === 32 ? 0.22 : 0.52);
  const wave = 0.5 - 0.5 * Math.cos((age * 2 * Math.PI * 181.8) / 120);
  const beat = releaseAt(id, t);
  return {
    ...beat,
    reach: (0.12 + 0.88 * onset) * (1 - 0.37 * beat.charge),
    weight:
      (0.27 + 0.21 * wave + 0.08 * pulse.surge + 0.54 * beat.attack - 0.13 * beat.charge + 0.36 * dive) *
      (0.38 + 0.62 * onset),
    step: pulse.seconds,
    bend: pulse.deflection,
    ink: Boolean(ink),
  };
}

// A fan of calligraphic slivers and forked fractures. Only the star centre is projected.
// Stroke width is in image space, so even the smallest distant eclipse reaches all four edges.
export function radiation(root, uniforms, id) {
  let seed = 5309 + id;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const vertices = [],
    profile = [],
    indices = [];
  function pen(a, path, width, color, group) {
    const first = vertices.length / 3;
    for (let k = 0; k < path.length; k++) {
      const [r, lean, pressure] = path[k];
      for (const side of [-1, 1]) {
        vertices.push(r, lean, side);
        profile.push(a, pressure * width, color, group);
      }
      const j = first + 2 * k;
      if (k) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  }
  // Torn dark wedges and their thin, incandescent leading edges eclipse the sky on the downbeat.
  for (let i = 0; i < 17; i++) {
    const a = ((i + 0.9 * rng()) * Math.PI * 2) / 17,
      group = rng(),
      start = 0.028 + rng() * 0.18;
    const end = 0.93 + 1.2 * rng();
    const breadth = 14 + rng() * 38;
    pen(
      a,
      [
        [start, 0, 0],
        [0.63, 0, 0.63],
        [end, 0, 1],
      ],
      breadth,
      3,
      group,
    );
    pen(
      a + breadth / 1150,
      [
        [start, 0, 0],
        [0.66, 0, 1],
        [end, 0, 0.22],
      ],
      2.3,
      4,
      group,
    );
  }
  const count = 105;
  for (let i = 0; i < count; i++) {
    const a = ((i + rng() * 0.88) * Math.PI * 2) / count,
      seed = rng();
    const end = i % 3 === 0 ? 2.34 : 0.31 + 1.54 * rng() ** 2;
    const l = 0.007 + rng() ** 3 * 0.16;
    const width = i % 6 === 0 ? 3.4 + rng() * 4.1 : 0.7 + 1.55 * rng();
    pen(
      a,
      [
        [l, 0, 0.1],
        [l + 0.05, 0, 1],
        [end * 0.64 + 0.1, 0, 0.46],
        [end, 0, 0],
      ],
      width,
      i % 5 === 0 ? 0 : 1,
      seed,
    );
    if (i % 3 === 0) {
      const off = (rng() - 0.5) * 0.039;
      pen(
        a + off,
        [
          [0.03, 0, 0.2],
          [0.42, 0, 1],
          [1.75, 0, 0.13],
        ],
        0.82 + rng() * 0.65,
        2,
        seed,
      );
      pen(
        a + off * 0.46,
        [
          [0.28, 0, 0.05],
          [0.67, 0, 0.86],
          [2.3, 0, 0],
        ],
        1.3,
        1,
        seed,
      );
    }
  }
  for (let i = 0; i < 25; i++) {
    const a = ((i + 0.86 * rng()) * Math.PI * 2) / 25,
      group = rng(),
      path = [[0, 0, 0.08]];
    let offset = 0;
    for (let k = 1; k <= 15; k++) {
      const r = k ** 1.46 * 0.021;
      offset = offset * 0.52 + (rng() - 0.5) * (0.033 + 0.083 * r);
      path.push([r, offset, 0.45 + rng() * 0.6]);
    }
    pen(a, path, 2.8, 0, group);
    pen(a, path, 1.54, 2, group);
    for (const k of [3, 6, 9]) {
      const [r, x] = path[k],
        side = rng() < 0.5 ? -1 : 1;
      pen(
        a,
        [
          [r, x, 0.73],
          [r + 0.052, x + 0.045 * side, 0.97],
          [r + 0.13, x + 0.039 * side, 0.52],
          [r + 0.34, x + 0.16 * side, 0.03],
        ],
        1.52,
        1,
        group,
      );
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('brush', new T.Float32BufferAttribute(profile, 4));
  geo.setIndex(indices);
  const wave = new T.Vector4(),
    impulse = new T.Vector2();
  const material = new T.ShaderMaterial({
    uniforms: { ...uniforms, impulse: { value: impulse }, wave: { value: wave }, mark: { value: false } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      attribute vec4 brush;
      uniform vec4 wave;uniform vec2 impulse;
      uniform float clock,force;
      varying vec4 stroke;
      void main(){
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        vec4 clip=projectionMatrix*center;
        float radius=.5*projectionMatrix[1][1]*length(modelViewMatrix[0].xyz)/clip.w;
        float seed=brush.w;
        float u=position.x;
        float a=brush.x+.006*sin(seed*32.+clock*2.);
        vec2 axis=vec2(cos(a),sin(a));
        float shift=position.y*(1.+wave.w*.31) + sign(abs(position.y))*.009*sin(wave.z*21.+seed*245.+u*65.);
        float r=radius*1.035+u*wave.x;
        float w=brush.y*(.57+.31*force+.45*impulse.y)/1080.;
        if(brush.z>2.5) w*=.3+.9*impulse.y;
        vec2 p=axis*r + vec2(-axis.y,axis.x)*(shift*wave.x+w*position.z);
        clip.xy+=vec2(1.125,2.)*p*clip.w;
        gl_Position=clip;
        stroke=vec4(position.z,brush.z,seed,u);
      }`,
    fragmentShader: `
      uniform vec4 wave;uniform vec2 impulse;
      uniform vec3 white,ember;
      uniform float clock,force;
      uniform bool mark;
      varying vec4 stroke;
      void main(){
        float p=stroke.w;
        float rush=fract(p*.61-clock*(.71+.54*stroke.z)+stroke.z*15.);
        float flow=.24+.76*pow(1.-rush,2.);
        float release=.45+.55*pow(1.-abs(sin(clock*2.1+stroke.z*51.)),2.);
        float ink=1.-smoothstep(.37,1.,abs(stroke.x));
        float alpha=wave.y*ink*(.25+.58*release+.29*flow)*(.53+.47*force);
        vec3 color=stroke.y<.5 ? vec3(.003,.001,.008) :
                   stroke.y<1.5 ? ember*1.42 : mix(ember,white,.32+flow*.59);
        float edge=abs(p*wave.x-impulse.x*impulse.x*1.44);
        float crest=impulse.y*exp(-edge*9.);
        if(stroke.y>2.5){
          color=stroke.y<3.5?vec3(.0009,.0003,.003):white*1.24;
          alpha=ink*(.19+.44*impulse.y)*(.37+release);
        } else if (stroke.y>.5){
          color=mix(color,white*2.1,crest*.83);
          alpha+=crest*ink*.64;
        }
        if(mark){color=vec3(0.,1.6,0.);alpha*=1.16;}
        gl_FragColor=vec4(color,min(.94,alpha));
      }`,
  });
  const fan = new T.Mesh(geo, material);
  fan.layers.set(1);
  fan.frustumCulled = false;
  fan.renderOrder = 9;
  root.add(fan);
  return (v, ink) => {
    impulse.set(v.phase, v.attack);
    wave.set(v.reach, v.weight, v.step, v.bend);
    material.uniforms.mark.value = Boolean(ink);
  };
}

// World-space contamination on walls, pavement, rails and water. Reconstruct visible
// positions from the existing depth pass rather than drawing all the GLBs a second time.
export const surfaceInk = `
 uniform mat4 unproject;
 uniform vec4 field;
 uniform vec3 epicentre;
 float fracture(vec2 v) {
   vec2 cell=abs(fract(v+.5)-.5);
   vec2 footprint=clamp(fwidth(v),vec2(.001),vec2(.35));
   vec2 lines=(1.-smoothstep(vec2(.003),.009+footprint*1.25,cell))*(1.-smoothstep(.028,.155,footprint));
   return max(lines.x,lines.y*.56);
 }
 vec3 irradiate(vec3 color,vec2 uv,float z){
   vec4 wp=unproject*vec4(uv*2.-1.,z*2.-1.,1.);
   vec3 p=wp.xyz/wp.w-epicentre;
   float radius=length(p);
   vec2 plane=vec2(p.x-.35*p.z,p.z+p.y*.86);
   vec2 warp=abs(fract(plane*.091)-.5)*1.42+.16*abs(fract(plane*.41)-.5);
   float lace=fracture(plane*.158+warp.yx+abs(fract(plane.yx*.017)-.5)*2.4);
   float front=field.x*99.-radius+5.*sin(plane.x*.35);
   float flame=lace*smoothstep(-6.,6.,front)*smoothstep(13.,26.,radius);
   float amount=flame*field.y*(.43+.45*exp(-abs(front)*.09)+.16*cos(radius*.77-field.z*8.));
   vec3 tint=field.w>.5?vec3(0.,1.6,0.):vec3(1.36,.107,.052);
   return color+tint*amount;
 }`;
