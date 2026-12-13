import * as THREE from '../node_modules/three/build/three.module.js';

// Horizon bounce, reflected strip light, backlight power, environment gain.
// Keys match the actual routed room, including the extra cut inside segment 2.
const looks = {
  'rebuild-1':    [0x7ba7ad, 0xffdbab, .68, 1.02], // rotunda
  corridor:       [0x508b91, 0x9fffe6, .58, .98],
  'relay-gallery':[0x728697, 0xffb177, .63, 1.04],
  'rebuild-3':    [0x976e65, 0xff995e, .78, .98],
  'rebuild-4':    [0x69799e, 0x9fdfff, .72, 1.02],
  'rebuild-5':    [0x718396, 0xf1d9ff, .58, 1.03],
  'rebuild-6':    [0x9a7473, 0xffbc8c, .66, .96],
  'rebuild-7':    [0xd18a64, 0xffb361, .76, .93],
  'rebuild-8':    [0x8297bc, 0xffe4bd, .64, 1.05],
  'rebuild-9':    [0x578e9f, 0x8de6ff, .71, 1.00],
  star:           [0x4b567a, 0xb0bcff, .84, .94],
  'rebuild-11':   [0x8a7180, 0xffb18c, .67, 1.02],
  'rebuild-12':   [0xb99871, 0xffdda4, .51, .98],
  'rebuild-13':   [0x527b95, 0x6cefff, .86, 1.05],
  'rebuild-14':   [0x53638d, 0xe0ddff, .76, 1.03],
  'rebuild-15':   [0xe3bd90, 0xffe5bc, .41, .91],
  'rebuild-16':   [0x83b9c6, 0xd4fffc, .66, .95],
  'rebuild-17':   [0xa78b78, 0xffd498, .57, 1.01],
  'rebuild-18':   [0x63778a, 0x94dfff, .67, 1.06],
  'rebuild-19':   [0x58949c, 0x79ffed, .61, .99],
  'rebuild-20':   [0x4c6383, 0x97cfff, .79, 1.04],
  'rebuild-21':   [0x48708d, 0x79cbff, .82, 1.08],
  'rebuild-22':   [0x788799, 0xffac71, .72, 1.00],
  'rebuild-23':   [0x77a8ae, 0xbffff4, .56, .98],
  'rebuild-24':   [0x78879e, 0xffcfaf, .68, 1.01],
  'rebuild-25':   [0x997f77, 0xffcf8d, .54, 1.00],
  'rebuild-26':   [0x534e77, 0xb4aaff, .86, .93],
  'rebuild-27':   [0x946968, 0xff9e70, .83, .95],
  'rebuild-28':   [0xab534e, 0xff8446, .58, .88],
  'rebuild-29':   [0x81667a, 0xff9a90, .79, .94],
  'rebuild-30':   [0x766e94, 0xc2ccff, .70, 1.00],
  'rebuild-31':   [0x697e8e, 0xffb58c, .83, .96],
  impact:         [0x995451, 0xff8f5e, .63, .90],
  'rebuild-33':   [0x866f79, 0xffc58d, .69, .98],
  'rebuild-34':   [0x4e7478, 0x9de4da, .49, .95],
};

export function lightingFor(room) {
  if (!Object.hasOwn(looks, room)) throw new Error('Missing V46 lighting for ' + room);
  const [bounce, rim, power, gain] = looks[room];
  return { bounce: new THREE.Color(bounce), rim: new THREE.Color(rim), power, gain };
}

// Three.js recreates a null shadow target on the next render. Keep the light,
// its frustum and the animation intact when the user seeks back to this room.
export function releaseShadows(scene) {
  scene.traverse(node => {
    const shadow = node.isLight && node.shadow;
    if (!shadow?.map) return;
    shadow.dispose();
    shadow.map = null;
    shadow.mapPass = null;
    shadow.needsUpdate = true;
  });
}
