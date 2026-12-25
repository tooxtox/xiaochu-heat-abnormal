import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { texturePaths, v46Finish } from './v46_materials.mjs';

// Dedicated V46 asset loader: loads the same 47 GLB meshes with flat cel-ready materials
// and swaps in V46's high-contrast Japanese pop-anime industrial signage decals.
export async function loadV46Library(renderer) {
  const manifest = await (await fetch('./assets/model-manifest.json')).json();
  const ktx = new KTX2Loader()
    .setTranscoderPath('./node_modules/three/examples/jsm/libs/basis/')
    .setWorkerLimit(2)
    .detectSupport(renderer);
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  const library = new Map();
  const tiles = new Map();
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
      lock: ['lock', 0, 4.72, 0.581, 1.48],
      exchanger: ['heat', 0, 5.21, 1.846, 0.64],
      breaker: ['panel', 0, 0.43, 0.582, 0.84],
    };
    const labels = new Map();
    await Promise.all(
      Object.entries(transfers).map(async ([name, [file, x, y, z, w]]) => {
        const map = await new T.TextureLoader().loadAsync('./assets/v46/decals/' + file + '.png');
        map.colorSpace = T.SRGBColorSpace;
        const label = new T.Mesh(
          new T.PlaneGeometry(w, w / 4),
          new T.MeshBasicMaterial({ map }),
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
          v46Finish(o.material, tiles);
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
