import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { texturePaths, finish } from './v45_materials.mjs';

export async function loadLibrary(renderer) {
  const manifest = await (await fetch('./assets/model-manifest.json')).json();
  const ktx = new KTX2Loader()
    .setTranscoderPath('./node_modules/three/examples/jsm/libs/basis/')
    .setWorkerLimit(2)
    .detectSupport(renderer);
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  const library = new Map(),
    tiles = new Map();
  try {
    await Promise.all(
      texturePaths.map(async (name) => {
        const tex = await ktx.loadAsync('./assets/textures/' + name + '.ktx2');
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.anisotropy = 4;
        tex.colorSpace = T.NoColorSpace;
        tiles.set(name, tex);
      }),
    );
    const transfers = {
      lock: ['lock', 0, 4.72, 0.581, 1.43],
      exchanger: ['heat', 0, 5.21, 1.846, 0.58],
      breaker: ['panel', 0, 0.43, 0.582, 0.78],
    };
    const labels = new Map();
    await Promise.all(
      Object.entries(transfers).map(async ([name, [file, x, y, z, w]]) => {
        const map = await new T.TextureLoader().loadAsync('./assets/textures/decals/' + file + '.png');
        map.colorSpace = T.SRGBColorSpace;
        const label = new T.Mesh(
          new T.PlaneGeometry(w, w / 4),
          new T.MeshStandardMaterial({ map, roughness: 0.52 }),
        );
        label.position.set(x, y, z);
        label.updateMatrixWorld();
        labels.set(name, label);
      }),
    );
    const queue = Object.entries(manifest.models);
    async function next() {
      while (queue.length) {
        const [name, { path }] = queue.shift();
        const { scene } = await gltf.loadAsync('./' + path);
        scene.updateMatrixWorld(true);
        const parts = [];
        scene.traverse((o) => {
          if (!o.isMesh) return;
          if (!o.geometry.attributes.normal || !o.geometry.attributes.uv) throw Error('Invalid mesh ' + path);
          finish(o.material, tiles);
          parts.push(o);
        });
        if (!parts.length) throw Error('Empty asset ' + path);
        if (labels.has(name)) parts.push(labels.get(name));
        library.set(name, parts);
      }
    }
    await Promise.all([next(), next(), next()]);
  } finally {
    ktx.dispose();
  }
  return library;
}

// Keep the GLB node transforms: Meshopt dequantization lives there.
export function batch(scene, library, placements) {
  for (const [name, matrices] of placements) {
    if (!library.has(name)) throw Error('Missing V45 model ' + name);
    for (const src of library.get(name)) {
      const mesh = new T.InstancedMesh(src.geometry, src.material, matrices.length);
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m.clone().multiply(src.matrixWorld)));
      mesh.castShadow = !src.material.transparent && matrices.length < 80;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
    }
  }
}
