import * as THREE from 'three';
import { GEO_BASE, type Geo } from './data';
import { COUNTRY, matte } from './shading';

const CHUNK = 75;                       // cells along one side of a chunk: 300 m
const STEPS = [1, 3, 5];                // every detail level divides 75

function chunkIndex(step: number): THREE.BufferAttribute {
  const n = CHUNK / step + 1, idx: number[] = [], skirt = n * n;
  for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const a = r * n + c; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const ring = [...Array(n).keys()].map((i) => i), edges = [ring.map((i) => i), ring.map((i) => i * n + n - 1), ring.map((i) => n * n - 1 - i), ring.map((i) => (n - 1 - i) * n)];
  edges.forEach((e, k) => { for (let i = 0; i < n - 1; i++) { const a = e[i], b = e[i + 1], c = skirt + k * n + i; idx.push(a, b, c, b, c + 1, c); } });
  return new THREE.BufferAttribute(new Uint16Array(idx), 1);
}

export class Terrain {
  group = new THREE.Group();
  heightMap: THREE.DataTexture;
  ready: Promise<unknown>;
  private index = STEPS.map(chunkIndex);
  private chunks: { mesh: THREE.Mesh; x: number; z: number; r: number; c: number; lod: number; geo: (THREE.BufferGeometry | null)[] }[] = [];
  constructor(private geo: Geo, anisotropy: number) {
    const { map, heights } = geo, half = map.size / 2, n = map.grid;
    const tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropy; tex.flipY = false;
    this.ready = new THREE.ImageLoader().loadAsync(GEO_BASE + 'ground.webp').then((i) => { tex.image = i; tex.needsUpdate = true; });
    const half16 = new Uint16Array(heights.length); for (let i = 0; i < half16.length; i++) half16[i] = THREE.DataUtils.toHalfFloat(heights[i]);
    this.heightMap = new THREE.DataTexture(half16, n, n, THREE.RedFormat, THREE.HalfFloatType); this.heightMap.magFilter = this.heightMap.minFilter = THREE.LinearFilter; this.heightMap.needsUpdate = true;
    const detail = `float a = fbm(site.xz * .9), b = fbm(site.xz * .11 + 9.0), near = 1.0 - smoothstep(40.0, 420.0, far), grain = length(fwidth(site.xz));
      c *= 1.0 + (b - .5) * .34; float blades = mix(.5, vnoise(site.xz * 9.0), 1.0 - smoothstep(.03, .14, grain)) * .5 + mix(.5, vnoise(site.xz * 27.0), 1.0 - smoothstep(.01, .05, grain)) * .5; blades = mix(blades, vnoise(site.xz * vec2(90.0, 74.0)), .5 * (1.0 - smoothstep(.003, .014, grain)));
      c = mix(c, c * (.66 + a * .7) * (.8 + blades * .42), near);`;
    const material = matte({ colour: `c = texture2D(painted, (site.xz / ${map.size.toFixed(1)}) + .5).rgb;
 c = mix(c, country(site.xz), smoothstep(${(half - 420).toFixed(1)}, ${half.toFixed(1)}, max(abs(site.x), abs(site.z)) + (vnoise(site.xz * .012) - .5) * 260.0));` + detail, head: `uniform sampler2D painted; ${COUNTRY}`, uniforms: { painted: { value: tex } } });
    for (let r = 0; r < (n - 1) / CHUNK; r++) for (let c = 0; c < (n - 1) / CHUNK; c++) {
      const mesh = new THREE.Mesh(undefined, material); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      const s = CHUNK * map.cell; this.chunks.push({ mesh, r, c, x: -half + (c + .5) * s, z: -half + (r + .5) * s, lod: -1, geo: STEPS.map(() => null) }); this.group.add(mesh);
    }
    const outer = matte({ head: COUNTRY, colour: `c = country(site.xz); c *= 1.0 + (fbm(site.xz * .11 + 9.0) - .5) * .34 * (1.0 - smoothstep(800.0, 4000.0, far)); c = mix(c, vec3(.075, .105, .095), smoothstep(150.0, 600.0, site.y));` });
    for (const { ring, n, h } of geo.rings) {
      const g = new THREE.BufferGeometry(), p = new Float32Array(n * n * 3), idx: number[] = [];
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) p.set([c * ring.cell - ring.half, h[r * n + c], r * ring.cell - ring.half], (r * n + c) * 3);
      for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) {
        const x = (c + .5) * ring.cell - ring.half, z = (r + .5) * ring.cell - ring.half; if (Math.max(Math.abs(x), Math.abs(z)) < ring.hole) continue;
        const a = r * n + c; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); this.group.add(new THREE.Mesh(g, outer));
    }
  }
  private build(r0: number, c0: number, lod: number): THREE.BufferGeometry {
    const step = STEPS[lod], { map, heights: H } = this.geo, N = map.grid, half = map.size / 2, n = CHUNK / step + 1, total = n * n + 4 * n, p = new Float32Array(total * 3), q = new Float32Array(total * 3);
    const put = (k: number, r: number, c: number, drop: number) => {
      const h = (a: number, b: number) => H[Math.min(Math.max(a, 0), N - 1) * N + Math.min(Math.max(b, 0), N - 1)];
      const s = Math.max(1, step >> 1), nx = (h(r, c - s) - h(r, c + s)) / (2 * s * map.cell), nz = (h(r - s, c) - h(r + s, c)) / (2 * s * map.cell), l = Math.hypot(nx, 1, nz);
      p.set([c * map.cell - half, H[r * N + c] - drop, r * map.cell - half], k * 3); q.set([nx / l, 1 / l, nz / l], k * 3);
    };
    const rb = r0 * CHUNK, cb = c0 * CHUNK;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) put(i * n + j, rb + i * step, cb + j * step, 0);
    for (let i = 0; i < n; i++) { const o = n * n, d = 1 + step * .9, e = CHUNK - i * step; put(o + i, rb, cb + i * step, d); put(o + n + i, rb + i * step, cb + CHUNK, d); put(o + 2 * n + i, rb + CHUNK, cb + e, d); put(o + 3 * n + i, rb + e, cb, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setIndex(this.index[lod]); g.computeBoundingSphere(); return g;
  }
  /** Picks a detail level per chunk. A few are built per frame, nearest first, so the camera never stalls. */
  update(cam: THREE.Vector3, reach: number): boolean {
    const todo: { d: number; k: number; lod: number }[] = [];
    this.chunks.forEach((c, k) => {
      const d = Math.hypot(Math.max(Math.abs(c.x - cam.x) - 150, 0), cam.y * .8, Math.max(Math.abs(c.z - cam.z) - 150, 0)), want = d < reach ? 0 : d < reach * 2.6 ? 1 : 2;
      if (want !== c.lod && !(c.lod >= 0 && want > c.lod && d < reach * [1, 2.6][want - 1] * 1.12)) { if (c.geo[want]) { c.mesh.geometry = c.geo[want]!; c.lod = want; } else todo.push({ d, k, lod: want }); }
    });
    todo.sort((a, b) => a.d - b.d);
    const end = performance.now() + 7; let done = 0;
    for (const t of todo) { if (done && performance.now() > end) break; done++; const c = this.chunks[t.k]; if (c.geo[0] && t.lod > 0) { c.geo[0].dispose(); c.geo[0] = null; } c.mesh.geometry = c.geo[t.lod] = this.build(c.r, c.c, t.lod); c.lod = t.lod; }
    return done < todo.length;
  }
}
