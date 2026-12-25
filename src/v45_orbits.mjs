import * as T from 'three';

// The star is anchored beyond the skyline. Coordinates are in the same units as the GLBs.
// The cold harbour sees a different, much wider part of the umbra after the last cut.
export const skies = {
  6: [-3, 17, -75, 9],
  7: [-6, 17, -69, 11],
  8: [13, 18, -64, 10],
  9: [-13, 15, -58, 12],
  10: [1, 16, -63, 17.4],
  11: [-4, 17, -65, 17],
  12: [7, 17, -57, 16],
  14: [8, 18, -70, 15],
  16: [-14, 19, -70, 12],
  19: [2, 17, -65, 16],
  20: [4, 17, -74, 18.5],
  23: [-13, 19, -68, 17],
  24: [-7, 24, -93, 22],
  25: [0, 18, -73, 20],
  26: [5, 18, -75, 19],
  27: [5, 20, -82, 23],
  29: [-1, 21, -83, 25],
  30: [-3, 22, -83, 26],
  31: [0, 22, -88, 28],
  32: [0, 23, -87, 32],
  33: [16, 52, -112, 55],
};

// A single indexed strip batch. Broken arcs orbit at different rates in genuinely
// inclined planes. The opaque globe masks the far halves and the nearer buildings occlude both.
export function streamers(root, uniforms) {
  const xyz = [],
    ink = [],
    index = [];
  for (let j = 0; j < 76; j++) {
    const inner = j < 38;
    const band = inner ? 1.066 + 0.007 * j : 1.38 + 0.014 * (j - 38);
    const start = j * 2.39996,
      len = 0.26 + 1.9 * (0.5 + 0.5 * Math.sin(j * 18.71));
    const tilt = inner ? 0.13 + 0.18 * Math.sin(j * 4.2) : 1.18 + 0.055 * Math.cos(j * 9);
    const speed = (inner ? 0.44 : 0.61) / Math.pow(band, 1.5);
    for (let i = 0; i <= 52; i++) {
      const t = i / 52,
        a = start + t * len,
        w = Math.sin(Math.PI * t) * (j % 6 === 0 ? 0.009 : 0.0032);
      const v = xyz.length / 3;
      for (const side of [-1, 1]) {
        xyz.push(a, band + w * side, tilt);
        ink.push(t, speed, j * 1.7);
      }
      if (i) index.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('signal', new T.Float32BufferAttribute(ink, 3));
  geometry.setIndex(index);
  const belt = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexShader: `attribute vec3 signal;
    uniform float clock,force;
    varying vec2 flow;
    void main(){
      float a=position.x+clock*signal.y;
      float r=position.y+.014*cos(a*3.+signal.z-clock*.37);
      float tilt=position.z+.085*sin(.36*clock);
      vec3 p=vec3(cos(a),sin(a)*cos(tilt),sin(a)*sin(tilt))*r;
      p.y+=.047*sin(a+clock*.67+signal.z)*p.z;
      float roll=-.22+.11*sin(clock*.41);
      p.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p.xy;
      flow=vec2(signal.x,clock*.74+signal.z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      fragmentShader: `uniform vec3 ember,white;uniform float force;varying vec2 flow;
    void main(){
      float knot=pow(.5+.5*cos(flow.x*8.-flow.y*3.),15.);
      vec3 col=mix(ember,white,.14+.53*knot)*(.36+.41*knot+.09*force);
      gl_FragColor=vec4(col,sin(flow.x*3.14159));
    }`,
    }),
  );
  belt.name = 'Precessing orbital filaments';
  belt.frustumCulled = false;
  belt.layers.set(1);
  root.add(belt);
}
