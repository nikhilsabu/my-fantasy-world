import * as THREE from 'three';
import { foliageAtlas } from '../materials/textures';
import { plantGeometry } from '../nature/geometry';
import type { Plant } from '../nature/trees';
import { hash2 } from '../utils/rng';
import type { Ground } from './ground';
import { shared } from './shading';
import { LAND, type Town } from './town';

/** Trees come from plants.bin. Close by they are models that move in the wind, further off pictures of the same models. */
const wind = { value: 1 }, focus = { value: new THREE.Vector3() }, reach = { value: 0 };
/** Trunks use the plain corner of the leaf sheet and need a darker tone than leaves. */
const BARK = '#include <map_fragment>\n if (vMapUv.x > .75 && vMapUv.y > .5) diffuseColor.rgb *= vec3(.36, .40, .42);';
/** Kinds whose leaves are nearly black-green on the shared leaf sheet */
const DARK = new Set<Plant>(['mango', 'jack', 'banyan']);
const TILE = 256, CAP = [420, 1100, 3200] as const, STEP = [36, 90] as const;

function leafMaterial(map: THREE.Texture): [THREE.MeshLambertMaterial, THREE.MeshDepthMaterial] {
  const sway = (s: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, { uTime: shared.time, uWind: wind });
    s.vertexShader = `uniform float uTime, uWind;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 float ph = instanceMatrix[3][0] * .13 + instanceMatrix[3][2] * .17, k = position.y * position.y * .0018 * uWind, fl = length(position.xz) * .035 * uWind;
 transformed.x += sin(uTime * 1.1 + ph) * k * 1.5 + sin(uTime * 3.1 + ph + position.x) * fl; transformed.y += sin(uTime * 2.6 + ph + position.z * 1.3) * fl; transformed.z += cos(uTime * .9 + ph) * k;
#endif`);
  };
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true }), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42 });
  m.onBeforeCompile = (s) => { sway(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', BARK).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); }; d.onBeforeCompile = sway; return [m, d];
}

/** Low rosette of stiff leaves. The pineapple of Vazhakulam, a few kilometres away, is the main crop of these hills. */
function pineapple(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], c: number[] = [], uv: number[] = [], i: number[] = []; const N = 11; for (let k = 0; k < N; k++) { const a = k * 2.4, up = .35 + (k / N) * .9, l = .62, x = Math.cos(a), z = Math.sin(a), o = p.length / 3; p.push(-z * .05, 0, x * .05, z * .05, 0, -x * .05, x * Math.cos(up) * l, Math.sin(up) * l, z * Math.cos(up) * l); for (let q = 0; q < 3; q++) { n.push(x * .3, .95, z * .3); uv.push(.87, .75); c.push(...(q < 2 ? [.14, .24, .13] : [.36, .47, .26])); } i.push(o, o + 1, o + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(i); return g;
}

export class Plants {
  group = new THREE.Group(); private kinds: Plant[]; private pools: THREE.InstancedMesh[][]; private lawn: Record<'grass' | 'paddy' | 'pineapple', THREE.InstancedMesh>; private start: number[] = []; private y: Float32Array; private last = new THREE.Vector3(1e9, 0, 0); private lawnAt = new THREE.Vector3(1e9, 0, 0);
  private far: { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; n: number }[] = []; private radius = 0; private density = 1; private lawnR = 0; private atlas: THREE.WebGLRenderTarget; private mats: THREE.Material[]; private leafMap: THREE.Texture; near = 0;
  constructor(private town: Town, private ground: Ground, gl: THREE.WebGLRenderer) {
    wind.value = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1; this.kinds = town.file.plants as Plant[]; this.leafMap = foliageAtlas(); const [leaf, depth] = leafMaterial(this.leafMap), P = town.plants;
    const pool = (g: THREE.BufferGeometry, cap: number, cast: boolean) => { const m = new THREE.InstancedMesh(g, leaf, cap); m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = depth; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); this.group.add(m); return m; };
    this.pools = this.kinds.map((k) => ([0, 1, 2] as const).map((l) => pool(plantGeometry(k, l), CAP[l], l < 2 && k !== 'bush' && k !== 'flower'))); this.lawn = { grass: pool(plantGeometry('grass', 0), 9000, false), paddy: pool(plantGeometry('paddy', 1), 9000, false), pineapple: pool(pineapple(), 5000, false) };
    for (let c = 0, at = 0; c < 400; c++) { this.start.push(at); at += town.file.cells[c]; } this.start.push(P.n); this.y = new Float32Array(P.n); for (let i = 0; i < P.n; i++) this.y[i] = ground.terrain(P.x[i] / 10 - 3000, P.z[i] / 10 - 3000);
    const { target, size } = this.bake(gl); this.atlas = target; const mat = this.billboard(target.texture, size); this.mats = [leaf, depth, mat];
    // Far trees: one draw per 600 m block. Plants inside a cell are shuffled, so the first part of a cell is an even, thinner selection.
    const quad = new THREE.PlaneGeometry(1, 1);
    for (let r = 0; r < 20; r += 2) for (let c = 0; c < 20; c += 2) {
      const ids: number[] = []; const cells = [r * 20 + c, r * 20 + c + 1, r * 20 + c + 20, r * 20 + c + 21], most = Math.max(...cells.map((k) => town.file.cells[k])); for (let i = 0; i < most; i++) for (const k of cells) { const n = town.file.cells[k], j = Math.floor(i * n / most); if (n && (i === 0 || j !== Math.floor((i - 1) * n / most))) ids.push(this.start[k] + j); }
      if (!ids.length) continue; const a = new Float32Array(ids.length * 3), k = new Float32Array(ids.length * 3), box = new THREE.Box3(), v = new THREE.Vector3(); ids.forEach((i, j) => { v.set(P.x[i] / 10 - 3000, this.y[i], P.z[i] / 10 - 3000); v.toArray(a, j * 3); box.expandByPoint(v); k.set([P.kind[i], P.scale[i] / 100, hash2(i, 7)], j * 3); });
      const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('normal', quad.attributes.normal); g.setAttribute('uv', quad.attributes.uv); g.setAttribute('place', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('sort', new THREE.InstancedBufferAttribute(k, 3)); g.instanceCount = ids.length; box.max.y += 16; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingBox = box;
      const mesh = new THREE.Mesh(g, mat); mesh.name = 'trees'; mesh.receiveShadow = false; this.group.add(mesh); this.far.push({ mesh, geo: g, n: ids.length });
    }
  }
  /** Takes a side view and a view from above of every plant. */
  private bake(gl: THREE.WebGLRenderer) {
    const n = this.kinds.length, target = new THREE.WebGLRenderTarget(TILE * n, TILE * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace, samples: 0 }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), mat = new THREE.MeshBasicMaterial({ map: this.leafMap, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true, toneMapped: false }), size: THREE.Vector2[] = [];
    const old = { t: gl.getRenderTarget(), c: gl.getClearColor(new THREE.Color()), a: gl.getClearAlpha(), auto: gl.autoClear, s: gl.shadowMap.enabled }; gl.shadowMap.enabled = false; gl.autoClear = false; gl.setRenderTarget(target); gl.setClearColor(new THREE.Color(.05, .085, .02), 0); gl.clear();
    mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', BARK); };
    this.kinds.forEach((k, i) => {
      const g = plantGeometry(k, 0); g.computeBoundingBox(); const b = g.boundingBox!, w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), h = b.max.y; size.push(new THREE.Vector2(w, h)); const mesh = new THREE.Mesh(g, mat); scene.add(mesh);
      for (const top of [0, 1]) { target.viewport.set(i * TILE, top * TILE, TILE, TILE); target.scissor.set(i * TILE, top * TILE, TILE, TILE); target.scissorTest = true; gl.setRenderTarget(target); Object.assign(cam, top ? { left: -w, right: w, top: w, bottom: -w, near: .1, far: h + 20 } : { left: -w, right: w, top: h, bottom: 0, near: .1, far: 60 }); if (top) { cam.up.set(0, 0, -1); cam.position.set(0, h + 5, 0); cam.lookAt(0, 0, 0); } else { cam.up.set(0, 1, 0); cam.position.set(0, 0, 30); cam.lookAt(0, 0, 0); } cam.updateProjectionMatrix(); gl.render(scene, cam); }
      scene.remove(mesh); g.dispose();
    });
    target.scissorTest = false; target.viewport.set(0, 0, TILE * n, TILE * 2); gl.setRenderTarget(old.t); gl.setClearColor(old.c, old.a); gl.autoClear = old.auto; gl.shadowMap.enabled = old.s; mat.dispose(); return { target, size };
  }
  private billboard(map: THREE.Texture, size: THREE.Vector2[]): THREE.Material {
    const n = this.kinds.length, m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: .3 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uSize: { value: size }, uFocus: focus, uReach: reach });
      s.vertexShader = `attribute vec3 place; attribute vec3 sort; uniform vec2 uSize[${n}]; uniform vec3 uFocus; uniform float uReach; varying float vTint; varying float vUp; varying vec3 vLeaf;\n${s.vertexShader}`
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(toCam.x, .0, toCam.z) * .35 + vec3(position.x * toCam.z, 1.0, -position.x * toCam.x));')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n vec3 toCam = normalize(cameraPosition - place - vec3(0.0, 4.0, 0.0)); bool above = toCam.y > .74; float kk = floor(sort.x + .5); vMapUv = vec2((kk + clamp(uv.x, .01, .99)) / ${n}.0, (clamp(uv.y, .01, .99) + (above ? 1.0 : 0.0)) * .5);`)
        .replace('#include <begin_vertex>', `vec2 sz = uSize[int(sort.x + .5)] * sort.y; vec3 transformed; float turn = sort.z * 6.283;
          if (above) { vec2 q = position.xy * 2.0 * sz.x; transformed = place + vec3(q.x * cos(turn) - q.y * sin(turn), sz.y * .8, q.x * sin(turn) + q.y * cos(turn)); }
          else { vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x)); vec3 up = normalize(vec3(-toCam.x * toCam.y, 1.15 - toCam.y * toCam.y, -toCam.z * toCam.y)); transformed = place + right * position.x * 2.0 * sz.x * (sort.z > .5 ? 1.0 : -1.0) + up * (position.y + .5) * sz.y; }
          if (distance(place.xz, uFocus.xz) < uReach) transformed = vec3(0.0, -9999.0, 0.0); vTint = sort.z; vLeaf = kk > 1.5 && kk < 4.5 ? vec3(1.45, 1.12, 1.0) : vec3(1.0); vUp = above ? 1.0 : position.y + .5;`);
      s.fragmentShader = `varying float vTint; varying float vUp; varying vec3 vLeaf;\n${s.fragmentShader}`.replace('#include <map_fragment>', `vec4 leaf = texture2D(map, vMapUv); leaf.a = min(1.0, leaf.a * (1.0 + clamp(length(fwidth(vMapUv * vec2(${TILE * n}.0, ${TILE * 2}.0))) * .22, 0.0, 1.6))); diffuseColor *= vec4(leaf.rgb * (1.15 + .5 * fract(vTint * 7.3)) * (.62 + .46 * vUp) * mix(vec3(.72, .72, .76), vLeaf, smoothstep(.3, .42, vUp)) * vec3(1.0 + (fract(vTint * 3.7) - .5) * .24, 1.0, .95), leaf.a);`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
    };
    return m;
  }
  quality(density: number, radius: number, lawn: number) { if (density === this.density && radius === this.radius && lawn === this.lawnR) return; this.density = density; this.radius = radius; this.lawnR = lawn; for (const f of this.far) f.geo.instanceCount = Math.ceil(f.n * density); this.last.set(1e9, 0, 0); this.lawnAt.set(1e9, 0, 0); }
  update(cam: THREE.Vector3) {
    const h = cam.y - this.ground.terrain(THREE.MathUtils.clamp(cam.x, -2999, 2999), THREE.MathUtils.clamp(cam.z, -2999, 2999)), R = h > 220 ? 0 : this.radius;
    if (Math.hypot(cam.x - this.last.x, cam.z - this.last.z) > 7 || Math.abs(cam.y - this.last.y) > 25 || reach.value !== R) { this.last.copy(cam); focus.value.copy(cam); reach.value = R; this.fill(cam, R); }
    if (Math.hypot(cam.x - this.lawnAt.x, cam.z - this.lawnAt.z) > 5 || Math.abs(h - this.lawnAt.y) > 8) { this.mow(cam, h < 28 ? this.lawnR : 0); this.lawnAt.set(cam.x, h, cam.z); }
  }
  private fill(cam: THREE.Vector3, R: number) {
    const P = this.town.plants, count = this.pools.map(() => [0, 0, 0]), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(); this.near = 0; let full = false;
    if (R) for (let r = Math.floor((cam.z - R + 3000) / 300); r <= Math.floor((cam.z + R + 3000) / 300); r++) for (let c = Math.floor((cam.x - R + 3000) / 300); c <= Math.floor((cam.x + R + 3000) / 300); c++) {
      if (r < 0 || c < 0 || r > 19 || c > 19) continue; const k = r * 20 + c, end = this.start[k] + Math.ceil(this.town.file.cells[k] * this.density);
      for (let i = this.start[k]; i < end; i++) {
        const x = P.x[i] / 10 - 3000, z = P.z[i] / 10 - 3000, d = Math.hypot(x - cam.x, z - cam.z); if (d >= R) continue; const y = this.y[i], e = Math.hypot(d, Math.max(0, cam.y - y - 8)); let l = e < STEP[0] ? 0 : e < STEP[1] ? 1 : 2; const kind = P.kind[i], n = count[kind]; while (l < 2 && n[l] >= CAP[l]) l++; if (n[l] >= CAP[l]) { full = true; continue; }
        const v = hash2(i, 7), u = hash2(i, 11), w = P.scale[i] / 100; m.compose(at.set(x, y - .06, z), q.setFromAxisAngle(up, v * 6.283), s.set(w, w * (.92 + u * .16), w)); const mesh = this.pools[kind][l], f = 1.2 + .5 * (v * 7.3 % 1); mesh.setMatrixAt(n[l], m); mesh.setColorAt(n[l], col.setRGB(f * (DARK.has(this.kinds[kind]) ? 1.45 : 1) * (1 + (u - .5) * .24), f * (DARK.has(this.kinds[kind]) ? 1.12 : 1), f * .95)); n[l]++; this.near++;
      }
    }
    if (full) reach.value = R; this.pools.forEach((p, k) => p.forEach((mesh, l) => { mesh.count = count[k][l]; mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }));
  }
  /** Grass and crops around the viewer, kept off roads, buildings and water. */
  private mow(cam: THREE.Vector3, R: number) {
    const L = this.lawn, n = { grass: 0, paddy: 0, pineapple: 0 }, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), G = .92;
    if (R) for (let i = Math.floor((cam.x - R) / G); i <= (cam.x + R) / G; i++) for (let j = Math.floor((cam.z - R) / G); j <= (cam.z + R) / G; j++) {
      const a = hash2(i, j, 1), b = hash2(i, j, 2), x = (i + a) * G, z = (j + b) * G, d = Math.hypot(x - cam.x, z - cam.z); if (d > R) continue; const land = this.town.landAt(x, z), k = land === LAND.paddy ? 'paddy' : land === LAND.pineapple ? 'pineapple' : 'grass', c = hash2(i, j, 3);
      if (k === 'grass' && c > (land === LAND.sport ? .12 : land === LAND.paved ? .05 : land === LAND.yard ? .16 : .62) * (1.15 - d / R)) continue; if (n[k] >= L[k].instanceMatrix.count) continue; let px = x, pz = z;
      if (k === 'pineapple') { const r = px * .53 + pz * .85, t = Math.round(r / 1.5) * 1.5 - r; px += .53 * t; pz += .85 * t; }
      if (Math.max(Math.abs(px), Math.abs(pz)) > 2990 || this.ground.road(px, pz, Infinity, k === 'grass' ? .35 : 1) || this.town.at(px, pz, .4) || this.ground.water(px, pz)) continue;
      const f = (1 - (d / R) ** 4) * (.75 + c * .6), t = k === 'grass' ? .8 + a * .35 : .8 + a * .4; m.compose(at.set(px, this.ground.terrain(px, pz) - .04, pz), q.setFromAxisAngle(up, b * 6.283), s.set(k === 'grass' ? f * .62 : f, f * (k === 'grass' ? .4 + a * .5 : 1), k === 'grass' ? f * .62 : f)); L[k].setMatrixAt(n[k], m); L[k].setColorAt(n[k]++, col.setRGB(t * (1 + (b - .5) * .3), t, t * .9));
    }
    for (const k of ['grass', 'paddy', 'pineapple'] as const) { L[k].count = n[k]; L[k].visible = n[k] > 0; L[k].instanceMatrix.needsUpdate = true; L[k].instanceColor!.needsUpdate = true; }
  }
  dispose() { for (const p of [...this.pools.flat(), ...Object.values(this.lawn)]) { p.geometry.dispose(); p.dispose(); } for (const f of this.far) f.geo.dispose(); for (const m of this.mats) m.dispose(); this.atlas.dispose(); this.leafMap.dispose(); }
}
