import { chromium } from 'playwright';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { startServer } from '../serve.mjs';
const service = await startServer();
const browser = await chromium.launch({
  executablePath: [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync),
  args: ['--enable-gpu', '--force-high-performance-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan'],
});
try {
  const page = await browser.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text());
  });
  await page.goto(service.url + '/?v=44&export=1&upgrade=0&width=960&height=540');
  await page.waitForFunction(() => window.MV_READY, null, { timeout: 90000 });
  const { data, ...report } = await page.evaluate(async () => {
    const T = await import('three');
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
    const { drawV43SpaceFactory } = await import('/src/v43_space.mjs');
    const { scene: model } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync('/assets/models/machinery/turbine.glb');
    let meshes = 0,
      ao = 0;
    model.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        if (o.material.aoMap && o.geometry.attributes.uv1) ao++;
      }
    });
    const scene = new T.Scene();
    const key = new T.DirectionalLight(0xffedd3, 4),
      rim = new T.DirectionalLight(0x65deff, 6);
    key.position.set(-4, 6, 3);
    rim.position.set(4, 5, -4);
    scene.background = new T.Color(0x192537);
    scene.add(model, key, rim, new T.HemisphereLight(0xdcf3ff, 0x557090, 2));
    const draw = drawV43SpaceFactory({
      test:
        () =>
        ({ camera }) => {
          camera.position.set(2.5, 1.28, 5.35);
          camera.lookAt(0, 0, 0);
          return scene;
        },
    });
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 1080;
    const c = canvas.getContext('2d');
    function render() {
      draw(c, 'test', 0, {}, {});
      return canvas.toDataURL('image/png');
    }
    const data = render(),
      repeat = render() === data;
    return { data, repeat, meshes, ao, three: T.REVISION };
  });
  console.log(report, errors);
  mkdirSync('export/v45', { recursive: true });
  writeFileSync('export/v45/test.png', Buffer.from(data.split(',')[1], 'base64'));
  if (errors.length || !report.repeat || !report.ao || report.meshes < 6)
    throw Error('Mechanical acceptance failed');
} finally {
  await browser.close();
  service.server.close();
}
