import assert from 'node:assert/strict';
import { ShaderLib } from '../node_modules/three/build/three.module.js';
import { previewVersion } from '../src/edition.mjs';
import { M, Builder } from '../src/v43_kit_3d.mjs';

assert.equal(previewVersion(new URLSearchParams('v=44')), '44');
assert.equal(previewVersion(new URLSearchParams('v=45')), '45');
// Only the CPU pixel buffer is needed to exercise the browser texture builder.
globalThis.document = { createElement: () => ({ getContext: () => ({
  createImageData: (w,h) => ({ data: new Uint8ClampedArray(w*h*4) }),
  putImageData() {},
}) }) };
const steel = M.steel();
const shader = { ...ShaderLib.standard, uniforms: {} };
steel.onBeforeCompile(shader);
assert.match(shader.fragmentShader, /v43Tri/);
assert.match(shader.fragmentShader, /bands45/);
assert.doesNotMatch(M.glass().customProgramCacheKey(), /v45-cel/);
assert.doesNotMatch(M.glow('#ffffff').customProgramCacheKey(), /v45-cel/);

function cylinder(radius, options = {}) {
  const b = new Builder();
  b.cyl(steel, 0, 0, 0, radius, 0.12, { segments: 16, ...options });
  return b.buckets.get(steel)[0];
}
const flange = cylinder(0.4);
flange.computeBoundingBox();
assert.ok(flange.attributes.position.count > cylinder(0.4, { radiusTop: 0.3 }).attributes.position.count);
for (const a of Object.values(flange.attributes)) assert.ok(a.array.every(Number.isFinite));
for (const [i, extent] of [0.4, 0.06, 0.4].entries()) {
  assert.ok(Math.abs(flange.boundingBox.min.getComponent(i) + extent) < 1e-6);
  assert.ok(Math.abs(flange.boundingBox.max.getComponent(i) - extent) < 1e-6);
}
assert.equal(cylinder(0.4, { open: true }).attributes.position.count, 16 * 6);
assert.equal(cylinder(0.04).attributes.position.count, 16 * 12);
console.log('V45 material and geometry checks passed');
