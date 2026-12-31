import * as THREE from 'three';
import type { Geo, GeoRoad } from './data';
import type { Ground } from './ground';
import { matte } from './shading';

type V3 = [number, number, number];
/** Collects quads and triangles for one mesh. */
const OLD_BRIDGE = '284833205';
class Mesh3 {
  p: number[] = []; c: number[] = [];
  quad(a: V3, b: V3, c: V3, d: V3, tone = 1) { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) this.c.push(tone, tone, tone); }
  /** An upright box, turned by `yaw` about its middle. */
  box(x: number, z: number, y0: number, y1: number, along: number, across: number, yaw: number, tone = 1) {
    const s = Math.sin(yaw), k = Math.cos(yaw), at = (u: number, v: number, y: number): V3 => [x + s * u + k * v, y, z + k * u - s * v], a = along / 2, b = across / 2;
    const q: [number, number][] = [[-a, -b], [a, -b], [a, b], [-a, b]];
    for (let i = 0; i < 4; i++) { const [u, v] = q[i], [m, n] = q[(i + 1) % 4]; this.quad(at(u, v, y0), at(m, n, y0), at(m, n, y1), at(u, v, y1), tone); }
    this.quad(at(-a, -b, y1), at(a, -b, y1), at(a, b, y1), at(-a, b, y1), tone);
  }
  mesh(material: THREE.Material) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, material); }
}

interface Line { road: GeoRoad; pts: V3[]; side: [number, number][]; run: number[]; gap: number[]; knot: number[] }
/** Cross direction, distance along, and distance to the next junction for each point of a road. */
export function layOut(roads: GeoRoad[]): Line[] {
  const ends = new Map<string, { line: number; dir: [number, number] }[]>();
  const lines = roads.map((road, k): Line => {
    const pts: V3[] = []; for (let i = 0; i < road.p.length; i += 3) pts.push([road.p[i] / 100, road.p[i + 2] / 100, road.p[i + 1] / 100]);
    const dir = (a: V3, b: V3): [number, number] => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; }, n = pts.length;
    for (const [i, j] of [[0, 1], [n - 1, n - 2]]) { const key = `${road.p[i * 3]},${road.p[i * 3 + 1]}`; let l = ends.get(key); if (!l) ends.set(key, l = []); l.push({ line: k, dir: dir(pts[i], pts[j]) }); }
    const run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    const to = (bit: number) => { const d = pts.map(() => 1e3); pts.forEach((_, i) => { if (+road.f[i] & bit) for (let j = 0; j < n; j++) d[j] = Math.min(d[j], Math.abs(run[i] - run[j])); }); return d; }, gap = to(4), knot = to(6);
    return { road, pts, side: [], run, gap, knot };
  });
  lines.forEach((l, k) => {
    const n = l.pts.length;
    for (let i = 0; i < n; i++) {
      const d = (a: number, b: number): [number, number] => { const x = l.pts[b][0] - l.pts[a][0], z = l.pts[b][2] - l.pts[a][2], q = Math.hypot(x, z) || 1; return [x / q, z / q]; };
      let a = d(Math.max(i - 1, 0), Math.max(i, 1)), b = d(Math.min(i, n - 2), Math.min(i + 1, n - 1));
      if (i === 0 || i === n - 1) {      // two ways that meet end to end share one cross direction, so there is no notch between them
        const o = ends.get(`${l.road.p[i * 3]},${l.road.p[i * 3 + 1]}`)!; if (o.length === 2) { const other = o.find((e) => e.line !== k) ?? o[i ? 0 : 1]; if (i === 0) a = [-other.dir[0], -other.dir[1]]; else b = [other.dir[0], other.dir[1]]; }
      }
      let x = a[0] + b[0], z = a[1] + b[1]; const q = Math.hypot(x, z); if (q < .5) [x, z] = i === 0 ? b : a; else { x /= q; z /= q; }
      const w = Math.min(1 / Math.max(x * b[0] + z * b[1], .55), 1.5); l.side.push([-z * w, x * w]);
    }
  });
  return lines;
}

/** Colour of every road surface. uvw: across in metres, along in metres, kind. info: half width, distance to a junction, lanes and markings. */
const PAINT = /* glsl */`
  float u = lane.x, v = lane.y, hw = lane.z, gap = lane.w; float px = length(vec2(dFdx(u), dFdy(u))) + 1e-4, grain = length(fwidth(site.xz)), fine = 1.0 - smoothstep(.02, .3, grain), sharp = 1.0 - smoothstep(.006, .035, grain);
  bool deck = kind.x > .2 && kind.x < .4;
  float grit = mix(.5, vnoise(site.xz * 34.0), sharp) * .6 + mix(.5, vnoise(site.xz * 8.0), fine) * .4, wear = fbm(site.xz * .23);
  vec3 tar = vec3(.052, .060, .066) * (.82 + wear * .5) * (1.0 + (grit - .5) * .55 * fine);
  float ruts = 1.0 - .13 * smoothstep(.5, .0, abs(abs(abs(u) - hw * .5) - .85)); tar *= mix(1.0, ruts, fine);
  c = tar;
  if (kind.x > 1.5) c = mix(vec3(.24, .125, .062), vec3(.36, .22, .12), wear) * (.85 + grit * .3);               // unsurfaced
  else if (kind.x > .5) c = vec3(.40, .37, .32) * (.88 + wear * .2) * (1.0 - .16 * fine * step(.94, max(fract(site.x * 1.6), fract(site.z * 1.6))));   // paving
  else {
    // dust and soil gather along the edge
    if (hw > 0.0 && !deck && knot > 6.0 && abs(u) > hw - .07 * (vnoise(site.xz * .8) + vnoise(site.xz * 5.0) * .5) * fine) discard;
    float soft = min(.9, hw * .3), edge = smoothstep(hw - soft, hw, abs(u) + (wear - .5) * soft); c = mix(c, vec3(.17, .135, .088), edge * (deck ? .12 : .55) * step(0.0, hw) * smoothstep(3.0, 9.0, knot));
    if (kind.y > .5) {
      float open = smoothstep(9.0, 11.0, gap), aa = max(px, .02), dash = kind.z > 1.5 ? 1.0 : smoothstep(.02, .06, abs(fract(v / 9.0) - .5) - .33 + .02), one = step(.5, kind.w), paint = 0.0;
      float lanes = kind.y, lw = lanes > 2.5 ? (hw * 2.0 - .8) / lanes : 0.0;
      if (lanes < 3.5 || one > .5) { float k = lanes > 2.5 && one > .5 ? abs(fract(u / lw + .5) - .5) * lw : abs(u); paint = (1.0 - smoothstep(.06, .06 + aa, k)) * dash * step(abs(u), hw - .9); }
      else { paint = max(1.0 - smoothstep(.06, .06 + aa, abs(abs(u) - .13)), (1.0 - smoothstep(.06, .06 + aa, abs(abs(u) - hw * .5))) * dash); }
      paint = max(paint * open, (kind.z > .5 ? 1.0 : 0.0) * (1.0 - smoothstep(.06, .06 + aa, abs(abs(u) - hw + 1.25))) * smoothstep(9.0, 11.0, gap));
      paint *= min(1.0, .14 / aa) * (.72 + .28 * grit); c = mix(c, vec3(.74, .73, .69), paint * .86);
    }
  }`;

export function buildRoads(geo: Geo, ground: Ground) {
  const { map } = geo, group = new THREE.Group(), lines = layOut(map.roads);
  const pos: number[] = [], nor: number[] = [], lane: number[] = [], kind: number[] = [], knots: number[] = [], idx: number[] = [];
  const vert = (x: number, y: number, z: number, l: number[], k: number[], q = 0) => { knots.push(q); pos.push(x, y, z); nor.push(0, 1, 0); lane.push(...l); kind.push(...k); return pos.length / 3 - 1; };
  const concrete = new Mesh3(), marks = new Mesh3(), steel = new Mesh3();
  // Low ranks first: a wider road is drawn over the end of a lane that joins it
  const order = lines.map((_, i) => i).sort((a, b) => lines[a].road.k - lines[b].road.k), lift = (k: number) => .006 * (k + 1);
  for (const o of order) {
    const { road, pts, side, run, gap, knot } = lines[o]; if (road.tunnel) continue;
    const hw = road.w / 2, k = [road.loose ? 2 : road.k < 0 ? 1 : 0, road.marks ? road.l : 0, road.k >= 5 ? 1 : 0, road.oneway ? 1 : 0]; let last = -1;
    const slices = 2;
    for (let i = 0; i < pts.length; i++) {
      const [x, y, z] = pts[i], [sx, sz] = side[i]; let first = -1;
      for (let s = 0; s <= slices; s++) { const u = (s / slices * 2 - 1) * hw; const v = vert(x + sx * u, y + lift(road.k), z + sz * u, [u, run[i], hw, gap[i]], +road.f[i] & 1 && !k[0] ? [.3, k[1], k[2], k[3]] : k, knot[i]); if (s === 0) first = v; }
      if (last >= 0) for (let s = 0; s < slices; s++) { const a = last + s, b = first + s; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      last = first;
    }
    // Bridges: deck edge, girders, parapets and abutments
    for (let i = 0; i < pts.length - 1; i++) {
      if (!(+road.f[i] & 1 && +road.f[i + 1] & 1)) continue;
      const deep = road.k < 0 ? .45 : road.k >= 3 ? 1.35 : .8, over = hw + (road.k < 0 ? .1 : .45), at = (j: number, u: number, d: number): V3 => [pts[j][0] + side[j][0] * u, pts[j][1] + d, pts[j][2] + side[j][1] * u], j = i + 1;
      for (const s of [-1, 1]) {
        const q = (u0: number, d0: number, u1: number, d1: number, t = 1) => { const f: [V3, V3, V3, V3] = [at(i, s * u0, d0), at(j, s * u0, d0), at(j, s * u1, d1), at(i, s * u1, d1)]; s > 0 ? concrete.quad(f[3], f[2], f[1], f[0], t) : concrete.quad(...f, t); };
        const top = road.k < 0 ? 1.05 : .95;
        q(over, -.45, over, .12); q(over, .12, over, top); q(over, top, over - .22, top); q(over - .22, top, over - .22, -.02, .94); q(over - .22, .1, hw - .1, .1, .9);
        q(over, -.45, over * .62, -.5, .62); q(over * .62, -.5, over * .62, -deep, .72); q(over * .62, -deep, 0, -deep, .5);
      }
      for (const [e, inner] of [[i, +road.f[i - 1] & 1], [j, +road.f[j + 1] & 1]] as const) {
        if (inner) continue; const [x, y, z] = pts[e], yaw = Math.atan2(side[e][1], -side[e][0]), g = Math.min(ground.terrain(x + side[e][0] * hw, z + side[e][1] * hw), ground.terrain(x - side[e][0] * hw, z - side[e][1] * hw), y - deep);
        concrete.box(x, z, g - 2.5, y - .06, 1.4, over * 2, yaw, .82);
      }
    }
  }
  // The Old Muvattupuzha Bridge of 1914 rests on three arches. Their number is documented, their exact curve is estimated.
  const old = lines.find((l) => l.road.id === OLD_BRIDGE), arched = old ? old.pts.filter((_, i) => +old.road.f[i] & 1) : []; if (old && arched.length > 1) {
    const len = [0]; for (let i = 1; i < arched.length; i++) len.push(len[i - 1] + Math.hypot(arched[i][0] - arched[i - 1][0], arched[i][2] - arched[i - 1][2])); const total = len[len.length - 1];
    const at = (d: number) => { let i = 1; while (i < len.length - 1 && len[i] < d) i++; const t = (d - len[i - 1]) / (len[i] - len[i - 1] || 1), a = arched[i - 1], b = arched[i]; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, sx: -(b[2] - a[2]) / (len[i] - len[i - 1] || 1), sz: (b[0] - a[0]) / (len[i] - len[i - 1] || 1) }; };
    const river = ground.riverLevel(at(total / 2).x, at(total / 2).z), spring = river + .4, half = old.road.w / 2 + .3, span = total / 3, pier = 1.6, n = 22;
    for (let k = 0; k < 3; k++) { const a = k * span + (k ? pier : .8), e = (k + 1) * span - (k < 2 ? pier : .8), crown = at((a + e) / 2).y - 1.75, low = (t: number) => spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2 * .985)); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, p = at(a + (e - a) * t0), q = at(a + (e - a) * t1), P = (c: typeof p, u: number, y: number): V3 => [c.x + c.sx * u, y, c.z + c.sz * u], b0 = low(t0), b1 = low(t1);
      for (const s of [-1, 1]) { const f: [V3, V3, V3, V3] = [P(p, s * half, b0), P(q, s * half, b1), P(q, s * half, q.y - .4), P(p, s * half, p.y - .4)], ring: [V3, V3, V3, V3] = [P(p, s * (half + .14), b0), P(q, s * (half + .14), b1), P(q, s * (half + .14), b1 + .55), P(p, s * (half + .14), b0 + .55)]; for (const [g, tone] of [[f, .82], [ring, 1]] as const) s > 0 ? concrete.quad(g[3], g[2], g[1], g[0], tone) : concrete.quad(g[0], g[1], g[2], g[3], tone); }
      concrete.quad(P(p, half + .14, b0), P(q, half + .14, b1), P(q, -half - .14, b1), P(p, -half - .14, b0), .6); } }
    for (const k of [1, 2]) { const c = at(k * span), yaw = Math.atan2(c.sz, -c.sx), bed = Math.min(ground.terrain(c.x, c.z), river) - 1; concrete.box(c.x, c.z, bed, c.y - .5, pier * 2, half * 2, yaw, .84); concrete.box(c.x, c.z, bed, spring + .5, pier * 2 + .9, half * 2 + 1.6, yaw, .74); }
  }
  for (const [x, z, top, bed, yaw, w] of map.piers) {
    if (arched.length && ground.road(x, z)?.road.id === OLD_BRIDGE) continue;
    const cap = top - (w > 3 ? 1.35 : .5); concrete.box(x, z, cap - .9, cap, 1.5, Math.max(w * .78, 1.4), yaw, .86);
    if (w > 6) for (const s of [-1, 1]) concrete.box(x + Math.cos(yaw) * s * w * .24, z - Math.sin(yaw) * s * w * .24, bed, cap - .9, 1.1, 1.3, yaw, .8); else concrete.box(x, z, bed, cap - .9, 1, Math.min(w * .5, 1.6), yaw, .8);
    concrete.box(x, z, bed, bed + 1.6, 2.4, Math.max(w * .8, 2), yaw, .7);
  }
  // Irrigation aqueducts: an open concrete trough on columns
  for (const a of map.aqueducts) for (let i = 0; i < a.length - 1; i++) {
    const [x0, z0, y0] = a[i], [x1, z1, y1] = a[i + 1], l = Math.hypot(x1 - x0, z1 - z0) || 1, sx = -(z1 - z0) / l, sz = (x1 - x0) / l, P = (e: number, u: number, d: number): V3 => e ? [x1 + sx * u, y1 + d, z1 + sz * u] : [x0 + sx * u, y0 + d, z0 + sz * u];
    for (const s of [-1, 1]) { concrete.quad(P(0, s * 2.4, -1.1), P(1, s * 2.4, -1.1), P(1, s * 2.4, .7), P(0, s * 2.4, .7)); concrete.quad(P(0, s * 2.4, .7), P(1, s * 2.4, .7), P(1, s * 2.1, .7), P(0, s * 2.1, .7)); concrete.quad(P(0, s * 2.1, .7), P(1, s * 2.1, .7), P(1, s * 2.1, -.8), P(0, s * 2.1, -.8), .8); }
    concrete.quad(P(0, -2.4, -1.1), P(0, 2.4, -1.1), P(1, 2.4, -1.1), P(1, -2.4, -1.1), .6); concrete.quad(P(0, -2.1, .1), P(1, -2.1, .1), P(1, 2.1, .1), P(0, 2.1, .1), .35);
    const g = ground.terrain(x0, z0); if (i % 2 === 0 && i > 0 && y0 - 1.1 - g > 1) concrete.box(x0, z0, g - 1, y0 - 1.1, .9, 2.6, Math.atan2(x1 - x0, z1 - z0), .84);
  }
  // Junction corners
  const { corners, islands } = geo, base = pos.length / 3;
  for (let i = 0; i < corners.v.length; i += 4) vert(corners.v[i], corners.v[i + 1] + lift(corners.v[i + 3]) - .003, corners.v[i + 2], [0, 0, -1, 0], [0, 0, 0, 0]);
  for (const i of corners.i) idx.push(base + i);

  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aLane', new THREE.Float32BufferAttribute(lane, 4)); g.setAttribute('aKnot', new THREE.Float32BufferAttribute(knots, 1)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 4)); g.setIndex(idx);
  const surface = new THREE.Mesh(g, matte({ project: .0022, vertexHead: 'attribute vec4 aLane, aKind; attribute float aKnot; varying float knot; varying vec4 lane; flat varying vec4 kind;', vertex: 'knot = aKnot; lane = aLane; kind = aKind;', head: 'varying float knot; varying vec4 lane; flat varying vec4 kind;', colour: PAINT }, { side: THREE.DoubleSide }));
  surface.receiveShadow = true; surface.name = 'roads'; group.add(surface);

  // Medians and traffic islands: planted tops with a painted kerb
  const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.BufferAttribute(islands.v, 3)); ig.setIndex(new THREE.BufferAttribute(islands.i, 1)); ig.computeVertexNormals();
  const top = new THREE.Mesh(ig, matte({ project: .0026, colour: 'c = mix(vec3(.10, .17, .05), vec3(.17, .24, .08), fbm(site.xz * .7)) * (.75 + vnoise(site.xz * 12.0) * .5);' }, { side: THREE.DoubleSide })); top.receiveShadow = true; group.add(top);
  const kerb = new Mesh3();
  for (const e of map.islandEdges) for (let i = 0; i < e.length - 1; i++) { const [x0, y0, z0] = e[i], [x1, y1, z1] = e[i + 1]; kerb.quad([x0, y0 - .15, z0], [x1, y1 - .15, z1], [x1, y1 + .2, z1], [x0, y0 + .2, z0]); }
  group.add(kerb.mesh(matte({ project: .0027, colour: 'float s = step(.5, fract((site.x + site.z) * .7)); c = mix(vec3(.62, .60, .55), vec3(.05), s * (1.0 - smoothstep(25.0, 90.0, far)) * .6);' }, { side: THREE.DoubleSide })));

  // Zebra crossings, at the places that are mapped
  const painted: [number, number][] = [];
  for (const [x, z, y, yaw, w] of map.crossings) {
    const s = Math.sin(yaw), k = Math.cos(yaw), n = Math.floor((w - .5) / 1);
    for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2), mx = x + k * u, mz = z - s * u; if (painted.some(([a, b]) => Math.hypot(a - mx, b - mz) < .8) || [-1.6, 0, 1.6].some((a) => [-.3, .3].some((e) => !ground.road(mx + s * a + k * e, mz + k * a - s * e, y + 1)))) continue; painted.push([mx, mz]); const P = (a: number, b: number): V3 => { const px = x + s * a + k * b, pz = z + k * a - s * b; return [px, (ground.road(px, pz, y + 1)?.y ?? y) + .055, pz]; }; marks.quad(P(-1.6, u - .25), P(-1.6, u + .25), P(1.6, u + .25), P(1.6, u - .25)); }
  }
  group.add(marks.mesh(matte({ project: .003, colour: 'c = vec3(.72, .71, .67) * (.7 + vnoise(site.xz * 9.0) * .4);' }, { side: THREE.DoubleSide })));
  for (const [x, z, y, yaw, w] of map.signals) {
    const px = x - Math.cos(yaw) * (w / 2 + .9), pz = z + Math.sin(yaw) * (w / 2 + .9), g0 = ground.terrain(px, pz);
    steel.box(px, pz, g0 - .3, y + 5.4, .16, .16, yaw); steel.box(px, pz, y + 3.3, y + 4.5, .3, .38, yaw, .35);
    for (let i = 0; i < 3; i++) steel.box(px, pz, y + 3.42 + i * .36, y + 3.66 + i * .36, .36, .22, yaw, 1.4);
  }
  const stone = concrete.mesh(matte({ colour: 'float s = fbm(site.xz * .8 + site.y * .6); c *= vec3(.74, .71, .65) * (.76 + s * .44); c *= 1.0 - .28 * smoothstep(.52, .8, fbm(vec2(site.x + site.z, site.y * .35) * 1.3));' }, { vertexColors: true, side: THREE.DoubleSide }));
  stone.castShadow = stone.receiveShadow = true; stone.name = 'bridges'; group.add(stone);
  const poles = steel.mesh(new THREE.MeshLambertMaterial({ color: '#77808a', vertexColors: true, side: THREE.DoubleSide })); poles.castShadow = true; group.add(poles);

  const edge = new THREE.Group();
  for (const b of map.boundary) { const q = new THREE.BufferGeometry().setFromPoints(b.map(([x, z, y]) => new THREE.Vector3(x, y + 6, z))); const l = new THREE.Line(q, new THREE.LineDashedMaterial({ color: '#e8b968', dashSize: 34, gapSize: 22 })); l.computeLineDistances(); edge.add(l); }
  return { group, boundary: edge, triangles: idx.length / 3 + concrete.p.length / 9 };
}
