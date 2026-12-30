import * as THREE from 'three';
import { WORLD } from '../../config/world';
import { fbm, noise2, smoothstep } from '../../utils/noise';
import { distToLine } from '../../utils/spline';
import { BaseLand } from '../terrain/base';
import type { WorldPlan } from '../generation/plan';

/** Land beyond the streamed area, and the Western Ghats on the eastern skyline. */
export function buildHorizon(plan: WorldPlan): { group: THREE.Group; hills: THREE.ShaderMaterial; dispose(): void } {
  const land = new BaseLand(plan.seed), group = new THREE.Group(), S = 7600, n = 77, st = (S * 2) / (n - 1);
  const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), idx: number[] = [], h = WORLD.half - 30;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -S + i * st, z = -S + j * st, k = j * n + i, d = distToLine(plan.river.line, x, z).d, inside = Math.abs(x) < h && Math.abs(z) < h;
    let y = land.smooth(x, z) + land.relief(x, z) * 0.8 + 90 * smoothstep(3000, 7000, x) * (0.6 + 0.6 * noise2(x / 900, z / 900, 3));
    y = Math.min(y, -6 + smoothstep(120, 420, d) * 400); if (x < -2300) y = Math.min(y, -smoothstep(-2300, -3000, x) * 14 + 5);
    if (inside) y -= 9;
    pos.set([x, y, z], k * 3); const v = 0.8 + 0.3 * noise2(x / 300, z / 300, 5); col.set([0.105 * v, 0.17 * v, 0.055 * v], k * 3);
    if (i < n - 1 && j < n - 1) idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }); group.add(new THREE.Mesh(g, m));
  // Three ridgelines, each paler with distance.
  const p: number[] = [], t: number[] = [], ix: number[] = [], N = 150;
  for (let r = 0; r < 3; r++) { const R = 8200 - r * 700, H = [620, 420, 250][r]!; for (let i = 0; i <= N; i++) { const a = -1.45 + (2.9 * i) / N, e = Math.cos(a / 1.45 * 1.5708) ** 0.6 || 0, y = H * e * (0.62 + 0.75 * Math.max(-0.6, fbm(i * 0.075 + r * 9, r * 3.3, 21, 4))), k = p.length / 3; p.push(Math.cos(a) * R, -40, Math.sin(a) * R, Math.cos(a) * R, y, Math.sin(a) * R); t.push(r / 2, 0, r / 2, 1); if (i < N) ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); hg.setIndex(ix);
  const hills = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { hor: { value: new THREE.Color() }, zen: { value: new THREE.Color() }, vis: { value: 1 }, day: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform vec3 hor,zen; uniform float vis,day; void main(){ vec3 c=mix(mix(hor,zen,.55),vec3(.07,.13,.13)*day,.2+.22*v.x); c=mix(hor,c,vis*smoothstep(0.,.9,v.y)); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const hm = new THREE.Mesh(hg, hills); hm.frustumCulled = false; group.add(hm);
  return { group, hills, dispose() { g.dispose(); m.dispose(); hg.dispose(); hills.dispose(); } };
}
