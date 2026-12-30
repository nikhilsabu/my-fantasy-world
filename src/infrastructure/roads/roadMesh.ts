import { ROADS } from '../../config/roadClasses';
import { sign } from '../../buildings/kit';
import { MeshBuilder, S, type V3 } from '../../world/generation/MeshBuilder';
import { lengths, pointAt } from '../../utils/spline';
import { hash2, Rng } from '../../utils/rng';
import { auto, parkedCar, truck, twoWheeler, van } from '../../vehicles/cars/models';
import { bus } from '../../vehicles/buses/models';
import { edgeDir, trimmed, type RoadEdge, type RoadGraph, type RoadNode, type RoadSample } from './network';

/** Carriageway mesh. Lane markings are drawn by the road shader from these attributes. */
export interface RoadMeshData { position: Float32Array; uv: Float32Array; road: Float32Array; index: Uint32Array }

export class RoadBuilder {
  p: number[] = []; uv: number[] = []; r: number[] = []; i: number[] = [];
  constructor(private ox: number, private oz: number) {}
  v(x: number, y: number, z: number, u: number, w: number, half: number, lanes: number, median: number, end: number): number {
    this.p.push(x - this.ox, y, z - this.oz); this.uv.push(u, w); this.r.push(half, lanes, median, end);
    return this.p.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): void { this.i.push(a, b, c); }
  data(): RoadMeshData | null { return this.i.length ? { position: new Float32Array(this.p), uv: new Float32Array(this.uv), road: new Float32Array(this.r), index: new Uint32Array(this.i) } : null; }
}

export interface RoadCtx {
  g: RoadGraph; rb: RoadBuilder; b: MeshBuilder;
  /** Triangles for walking on, world space. */
  walk: number[];
  glow: number[];
  lod: 0 | 1 | 2;
  ground(x: number, z: number): number;
  river(x: number, z: number): number;
  railDist(x: number, z: number): number;
  metroDist(x: number, z: number): number;
  inChunk(x: number, z: number): boolean;
}

export const LIFT = 0.07, KERB = 0.17;
const cache = new Map<number, { pts: RoadSample[]; s: Float64Array }>();
const line = (e: RoadEdge) => { let c = cache.get(e.id); if (!c) { const pts = trimmed(e); c = { pts, s: lengths(pts) }; cache.set(e.id, c); } return c; };
export const clearRoadCache = () => cache.clear();

function walkQuad(w: number[], a: V3, b: V3, c: V3, d: V3): void { w.push(...a, ...b, ...c, ...a, ...c, ...d); }
/** Per-sample frames, averaged so ribbons do not crack at bends. */
function frames(pts: RoadSample[]): { rx: number; rz: number }[] {
  return pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { rx: -(b.z - a.z) / l, rz: (b.x - a.x) / l };
  });
}

export function buildEdge(c: RoadCtx, e: RoadEdge): void {
  const { pts, s } = line(e), spec = ROADS[e.cls], fr = frames(pts), total = s[s.length - 1]!, h = spec.half, fp = spec.footpath, W = h + fp;
  const ja = c.g.nodes[e.a]!.edges.length > 2, jb = c.g.nodes[e.b]!.edges.length > 2;
  const at = (i: number, off: number, up = LIFT): V3 => [pts[i]!.x + fr[i]!.rx * off, pts[i]!.y + up, pts[i]!.z + fr[i]!.rz * off];
  const end = (d: number) => Math.min(ja ? d : 99, jb ? total - d : 99);
  const { b, rb, walk } = c;
  let last = -1, lastI = -1;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i]!, q = pts[i + 1]!, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    if (!c.inChunk(mx, mz)) continue;
    const put = (k: number) => {
      const L = at(k, -h), M = at(k, 0), R = at(k, h), d = s[k]!, x = end(d);
      const a = rb.v(...L, -h, d, h, spec.lanes, spec.median, x); rb.v(...M, 0, d, h, spec.lanes, spec.median, x); rb.v(...R, h, d, h, spec.lanes, spec.median, x);
      return a;
    };
    const a = lastI === i ? last : put(i), n = put(i + 1);
    rb.tri(a, a + 1, n); rb.tri(a + 1, n + 1, n); rb.tri(a + 1, a + 2, n + 1); rb.tri(a + 2, n + 2, n + 1);
    last = n; lastI = i + 1;
    if (c.lod === 0) walkQuad(walk, at(i, -W), at(i, W), at(i + 1, W), at(i + 1, -W));

    const elev = Math.max(p.e, q.e), deck = p.deck || q.deck || elev > 6.2, wall = !deck && elev > 0.35;
    for (const sd of [-1, 1] as const) {
      const F = (k: number, off: number, up: number) => at(k, sd * off, up);
      const quad = (A: V3, B: V3, C: V3, D: V3, col: number, t: number) => (sd > 0 ? b.quad(A, B, C, D, col, t) : b.quad(B, A, D, C, col, t));
      if (fp && c.lod < 2) {
        // Footpath: kerb face, paved top.
        quad(F(i + 1, h, LIFT - 0.02), F(i, h, LIFT - 0.02), F(i, h, LIFT + KERB), F(i + 1, h, LIFT + KERB), Math.floor(s[i]! / 8) % 2 ? 0xd8d4c8 : 0x2f3133, S.paint);
        quad(F(i, h, LIFT + KERB), F(i, W, LIFT + KERB), F(i + 1, W, LIFT + KERB), F(i + 1, h, LIFT + KERB), 0xb7a894, S.paving);
        if (c.lod === 0) { const A = F(i, h, LIFT + KERB), B = F(i, W, LIFT + KERB), C = F(i + 1, W, LIFT + KERB), D = F(i + 1, h, LIFT + KERB); if (sd > 0) walkQuad(walk, A, B, C, D); else walkQuad(walk, B, A, D, C); }
      }
      const up = fp && c.lod < 2 ? LIFT + KERB : LIFT;
      if (!deck && !wall) quad(F(i, W, -0.7), F(i + 1, W, -0.7), F(i + 1, W, up), F(i, W, up), 0x8d8475, S.paint);
      if (wall) {
        const g0 = c.ground(...xz(F(i, W, 0))) - 0.6, g1 = c.ground(...xz(F(i + 1, W, 0))) - 0.6, A = F(i, W, up), B = F(i + 1, W, up);
        quad([A[0], g0, A[2]], [B[0], g1, B[2]], B, A, 0xa9a294, S.stripe);
      }
      if (deck) {
        const g = 1.35;
        quad(F(i, W, up - g), F(i + 1, W, up - g), F(i + 1, W, up), F(i, W, up), 0xb0aa9d, S.paint);
        if (sd > 0) b.quad(at(i, W, up - g), at(i, -W, up - g), at(i + 1, -W, up - g), at(i + 1, W, up - g), 0x8d887d, S.paint);
      }
      if (deck || wall) {
        // Crash barrier, solid to the player.
        const o = W - 0.12, A = F(i, o, up), B = F(i + 1, o, up), A2 = F(i, W, up), B2 = F(i + 1, W, up), H = 0.95, U = (v: V3): V3 => [v[0], v[1] + H, v[2]];
        quad(B, A, U(A), U(B), 0xd9d5c9, S.paint); quad(A2, B2, U(B2), U(A2), 0xc4bfb2, S.paint); quad(U(A), U(A2), U(B2), U(B), 0xe2ded2, S.paint);
        if (c.lod === 0) b.solid((A[0] + B[0]) / 2, Math.min(A[1], B[1]), (A[2] + B[2]) / 2, 0.3, H + 0.3, 0.3), segSolid(b, A, B, H);
      }
    }
    // Piers under open spans, clear of the tracks and of roads below.
    if (deck && Math.floor(s[i + 1]! / 25) !== Math.floor(s[i]! / 25) && c.railDist(mx, mz) > 9) {
      const w = c.river(mx, mz), bottom = w < 4 ? -5.5 : c.ground(mx, mz) - 1, top = p.y + LIFT - 1.35, yaw = Math.atan2(q.x - p.x, q.z - p.z);
      b.push(p.x, 0, p.z, yaw);
      b.box(0, top - 1.1, 0, W * 1.7, 1.1, 1.8, 0xb4aea1, S.paint, { faces: 'fbrlu' });
      for (const k of W > 9 ? [-0.55, 0.55] : [0]) b.cyl(k * W, bottom, 0, 0.95, 0.85, top - 1.1 - bottom, 0xa8a296, S.paint, 10, false).solid(k * W, bottom, 0, 1.6, top - bottom, 1.6);
      b.pop();
    }
    if (spec.median && c.lod < 2) {
      const m = spec.median / 2, y = LIFT + 0.24, A = at(i, -m, y), B = at(i, m, y), C = at(i + 1, m, y), D = at(i + 1, -m, y);
      b.quad(A, B, C, D, elev > 2 || p.deck ? 0xa9a294 : 0x6f8a45, elev > 2 || p.deck ? S.paint : S.leaf);
      b.quad(at(i, m, 0), at(i + 1, m, 0), C, B, 0xd9d5c9, S.paint); b.quad(at(i + 1, -m, 0), at(i, -m, 0), A, D, 0xd9d5c9, S.paint);
      if (c.lod === 0) segSolid(b, at(i, 0, LIFT), at(i + 1, 0, LIFT), 0.24, spec.median);
    }
  }
  if (c.lod < 2) furniture(c, e, pts, s, total);
}
const xz = (v: V3): [number, number] => [v[0], v[2]];
function segSolid(b: MeshBuilder, A: V3, B: V3, H: number, w = 0.25): void {
  b.push((A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2, Math.atan2(B[0] - A[0], B[2] - A[2]));
  b.solid(0, Math.min(A[1], B[1]), 0, w, H + Math.abs(A[1] - B[1]), Math.hypot(B[0] - A[0], B[2] - A[2]));
  b.pop();
}

/** Fills the junction between trimmed road ends, and closes the footpath corners. */
export function buildNode(c: RoadCtx, n: RoadNode): void {
  if (n.edges.length < 2) return;
  const { rb, b, walk } = c;
  const arms = n.edges.map((id) => {
    const e = c.g.edges[id]!, { pts } = line(e), fr = frames(pts), start = e.a === n.id, k = start ? 0 : pts.length - 1, p = pts[k]!, f = fr[k]!, dir = start ? 1 : -1, sp = ROADS[e.cls];
    // Right-hand side as seen leaving the node.
    const rx = f.rx * dir, rz = f.rz * dir, d = edgeDir(c.g, e, n.id);
    const P = (o: number, up = LIFT): V3 => [p.x + rx * o, p.y + up, p.z + rz * o];
    return { a: Math.atan2(d.z, d.x), P, h: sp.half, f: sp.footpath };
  }).sort((u, v) => u.a - v.a);
  const ny = n.y + LIFT, mid = rb.v(n.x, ny, n.z, 0, 0, 0, 0, 0, 99);
  const ring: V3[] = [];
  if (n.roundabout) {
    const R = n.roundabout;
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; ring.push([n.x + Math.cos(a) * R, ny, n.z + Math.sin(a) * R]); }
  } else for (const m of arms) ring.push(m.P(-m.h), m.P(m.h));
  // Angles grow from +x to +z, so walk the ring backwards to face up.
  const ids = ring.map((p) => rb.v(...p, p[0] - n.x, p[2] - n.z, 0, 0, 0, 99));
  for (let i = 0; i < ids.length; i++) { const j = (i + 1) % ids.length; rb.tri(mid, ids[j]!, ids[i]!); if (c.lod === 0) walk.push(n.x, ny, n.z, ...ring[j]!, ...ring[i]!); }
  if (c.lod === 2) return;
  if (n.roundabout) {
    const R = n.roundabout, r = R - 13;
    b.push(n.x, n.y, n.z);
    b.cyl(0, 0, 0, r, r, 0.4, 0xd9d5c9, S.paint, 28).cyl(0, 0.4, 0, r - 0.8, r - 1.6, 0.25, 0x6f8a45, S.leaf, 28);
    b.solid(0, 0, 0, r * 1.4, 0.6, r * 1.4);
    for (let i = 0; i < 10; i++) { const a = i * 0.628; b.cyl(Math.cos(a) * (r - 4), 0.6, Math.sin(a) * (r - 4), 0.8, 0.5, 0.7, [0xc8364a, 0xe0a82e, 0x4f7a35][i % 3]!, S.leaf, 6); }
    // Outer footpath ring between the arms.
    for (let i = 0; i < 40; i++) {
      const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 1) / 40) * Math.PI * 2, am = (a0 + a1) / 2;
      if (arms.some((m) => Math.abs(Math.atan2(Math.sin(m.a - am), Math.cos(m.a - am))) < (m.h + m.f + 1) / R)) continue;
      const y = LIFT + KERB, P = (a: number, q: number, yy = y): V3 => [Math.cos(a) * q, yy, Math.sin(a) * q];
      b.quad(P(a1, R), P(a1, R + 3), P(a0, R + 3), P(a0, R), 0xb7a894, S.paving).quad(P(a0, R, 0), P(a1, R, 0), P(a1, R), P(a0, R), 0xd8d4c8);
    }
    b.pop();
    return;
  }
  if (n.edges.length < 3) return;
  arms.forEach((m, i) => {
    const o = arms[(i + 1) % arms.length]!, f = Math.min(m.f, o.f);
    if (!f) return;
    const y = LIFT + KERB, A = m.P(m.h, y), B = m.P(m.h + m.f, y), C = o.P(-o.h - o.f, y), D = o.P(-o.h, y);
    const gap = Math.hypot(A[0] - D[0], A[2] - D[2]);
    if (gap > 34) return;
    b.quad(A, D, C, B, 0xb7a894, S.paving); b.quad([D[0], D[1] - KERB, D[2]], [A[0], A[1] - KERB, A[2]], A, D, 0xd8d4c8);
    if (c.lod === 0) walkQuad(walk, A, D, C, B);
  });
  if (n.signal && c.lod === 0) for (const m of arms) {
    const p = m.P(-m.h - 0.6, LIFT + KERB), yaw = Math.atan2(Math.cos(m.a), Math.sin(m.a));
    b.push(p[0], p[1], p[2], yaw).cyl(0, 0, 0, 0.09, 0.07, 4.4, 0xd7c23a, S.stripe, 6).box(0, 3.4, 0.14, 0.34, 1, 0.24, 0x15171a).solid(0, 0, 0, 0.2, 4, 0.2);
    [0xd3281e, 0x4a3a12, 0x123a1c].forEach((col, k) => b.box(0, 4.1 - k * 0.31, 0.27, 0.2, 0.2, 0.03, col, k ? S.paint : S.led, { faces: 'f' }));
    b.pop();
  }
}

/** The nearest signposted place that really lies ahead in the direction of travel. */
const PLACES = [['dStation', -80, 10], ['dBus', -165, 60], ['dAirport', -560, -1352], ['dCity', -545, -300]] as const;
function destinationAhead(p: { x: number; z: number; dx: number; dz: number }): (typeof PLACES)[number][0] | null {
  let best = null as (typeof PLACES)[number][0] | null, near = 1e9;
  for (const [id, x, z] of PLACES) { const d = Math.hypot(x - p.x, z - p.z); if (d > 120 && d < near && ((x - p.x) * p.dx + (z - p.z) * p.dz) / d > 0.75) { near = d; best = id; } }
  return best;
}

/** Lamps, poles, cables, shelters, stalls and parked vehicles along one road. */
function furniture(c: RoadCtx, e: RoadEdge, pts: RoadSample[], s: Float64Array, total: number): void {
  const spec = ROADS[e.cls], { b, lod } = c, h = spec.half, fp = spec.footpath, base = LIFT + (fp ? KERB : 0);
  const at = (d: number) => { const p = pointAt(pts, s, d), a = pts[p.i]!, q = pts[p.i + 1]!; return { ...p, y: a.y + (q.y - a.y) * p.t, e: a.e + (q.e - a.e) * p.t, deck: a.deck || q.deck }; };
  const place = (d: number, side: number, off: number, face: 'road' | 'along' | 'against', up: number, fn: () => void) => {
    const p = at(d), x = p.x - p.dz * side * off, z = p.z + p.dx * side * off;
    if (!c.inChunk(x, z)) return;
    const yaw = face === 'road' ? Math.atan2(p.dz * side, -p.dx * side) : Math.atan2(p.dx, p.dz) + (face === 'against' ? Math.PI : 0);
    b.push(x, p.y + up, z, yaw); fn(); b.pop();
  };
  const metro = c.metroDist(pts[pts.length >> 1]!.x, pts[pts.length >> 1]!.z) < 6;
  const lamp = (arm: number) => { b.cyl(0, 0, 0, 0.1, 0.06, 8, 0x8b9196, S.paint, 5, false); b.beam([0, 7.9, 0], [0, 8.4, arm], 0.09, 0x8b9196); b.box(0, 8.3, arm + 0.3, 0.26, 0.1, 0.7, 0xffe2b0, S.lamp, { faces: 'fbrltu' }); };
  // Street lighting.
  for (let d = spec.lampSpacing / 2, k = 0; d < total - 4; d += spec.lampSpacing, k++) {
    const p = at(d);
    if (spec.median && !metro) {
      place(d, 1, 0, 'road', LIFT + 0.2, () => { lamp(1.7); b.push(0, 0, 0, Math.PI); b.beam([0, 7.9, 0], [0, 8.4, 1.7], 0.09, 0x8b9196).box(0, 8.3, 2, 0.26, 0.1, 0.7, 0xffe2b0, S.lamp, { faces: 'fbrltu' }).pop(); });
      if (c.inChunk(p.x, p.z)) c.glow.push(p.x, p.y + LIFT + 0.05, p.z, 15);
    } else {
      const side = spec.median ? (k % 2 ? 1 : -1) : -1, o = h + (fp ? 0.4 : 0.5);
      place(d, side, o, 'road', base, () => { lamp(1.4); b.solid(0, 0, 0, 0.25, 4, 0.25); });
      const x = p.x - p.dz * side * (o - 2), z = p.z + p.dx * side * (o - 2);
      if (c.inChunk(x, z)) c.glow.push(x, p.y + LIFT + 0.05, z, e.cls === 'village' ? 8 : 12);
    }
  }
  if (lod) return;
  const rng = new Rng(e.id * 7919 + 13), urban = e.cls === 'city' || e.cls === 'main', open = (d: number) => { const p = at(d); return p.e < 0.3 && !p.deck; };
  // Electricity poles with three sagging conductors on the side opposite the lamps.
  if (e.cls !== 'nh') {
    const off = h + (fp ? fp - 0.3 : 0.7), top = 8.2, span = 38, n = Math.floor((total - 8) / span);
    let prev: V3[] | null = null;
    for (let k = 0; k <= n; k++) {
      const d = 5 + k * span;
      if (!open(d)) { prev = null; continue; }
      const p = at(d), rx = -p.dz, rz = p.dx, x = p.x + rx * off, z = p.z + rz * off, y = p.y + base;
      if (c.inChunk(x, z)) {
        place(d, 1, off, 'road', base, () => {
          b.box(0, 0, 0, 0.2, 8.6, 0.28, 0xaaa598, S.paint, { faces: 'fbrlt' }).box(0, 8, 0, 0.1, 0.1, 1.7, 0x6b6257).solid(0, 0, 0, 0.3, 5, 0.3);
          for (const q of [-0.75, 0, 0.75]) b.cyl(0, 8.1, q, 0.05, 0.05, 0.18, 0xe9e5da, S.paint, 5);
          if (k % 6 === 3) b.box(0, 5.2, 0.6, 1, 1.15, 0.7, 0x7d8a86, S.stripe).box(0, 6.35, 0.6, 0.7, 0.25, 0.4, 0x55605c).box(0, 5, 0.3, 1.4, 0.12, 1.4, 0x6b6257);
          if (k % 3 === 1) b.cyl(0, 6.4, 0, 0.32, 0.32, 0.12, 0x1a1a1a, S.paint, 8);
        });
      }
      const heads = [-0.75, 0, 0.75].map((q): V3 => [x + rx * q, y + top + 0.1, z + rz * q]);
      if (prev && c.inChunk((x + prev[1]![0]) / 2, (z + prev[1]![2]) / 2)) {
        for (let w = 0; w < 4; w++) {
          const A = w < 3 ? prev[w]! : ([prev[1]![0], prev[1]![1] - 1.9, prev[1]![2]] as V3), B = w < 3 ? heads[w]! : ([heads[1]![0], heads[1]![1] - 1.9, heads[1]![2]] as V3), sag = w < 3 ? 0.55 : 1;
          let a = A;
          for (let g = 1; g <= 4; g++) { const t = g / 4, m: V3 = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]; b.beam(a, m, w < 3 ? 0.035 : 0.07, 0x1b1c1e); a = m; }
        }
      }
      prev = heads;
    }
  }
  // Parked and waiting vehicles, facing with the flow on each side.
  if (e.cls !== 'nh') for (const side of [-1, 1]) {
    let d = rng.range(10, 30);
    const density: [number, number] = urban ? [5, 24] : [45, 130];
    while (d < total - 12) {
      const k = rng.next(), off = h - (e.cls === 'main' ? 0.55 : 0.2);
      if (open(d)) place(d, side, off, side < 0 ? 'along' : 'against', LIFT, () => {
        if (k < 0.34) for (let q = 0; q < 3; q++) b.push(0.15, 0, q * 0.95 - 0.95, -Math.PI / 2 + rng.range(-0.1, 0.1)), twoWheeler(b, rng), b.pop();
        else if (k < 0.58) auto(b); else if (k < 0.86) parkedCar(b, rng); else if (k < 0.94) van(b, rng); else if (e.cls === 'main') truck(b, rng); else parkedCar(b, rng);
      });
      d += rng.range(...density) + 5;
    }
  }
  if (e.cls === 'main') {
    for (const side of [-1, 1]) if (total > 130 && open(total * 0.4)) {
      // Bus stop with a shelter, and sometimes a bus standing at it.
      const d = total * (side < 0 ? 0.35 : 0.62);
      place(d, side, h + fp - 0.75, 'road', base, () => {
        b.box(0, 0, -0.55, 6, 2.6, 0.08, 0x9fb7bd, S.glass, { faces: 'fb' }).box(0, 2.55, 0.05, 6.6, 0.14, 1.9, 0xc2352b, S.metal, { faces: 'fbrltu' }).box(0, 0.45, -0.25, 5, 0.08, 0.42, 0x7a5a3a, S.wood);
        for (const q of [-3, 3]) b.box(q, 0, -0.5, 0.1, 2.6, 0.1, 0x55585c);
        sign(b, 'busstop', 0, 2.72, 0.7, 3, 0.6); b.solid(0, 0, -0.55, 6, 2.6, 0.2);
      });
      if (hash2(e.id, side, 5) < 0.45) place(d + (side < 0 ? -9 : 9), side, h - 1.5, side < 0 ? 'along' : 'against', LIFT, () => bus(b, rng.pick(['government', 'private', 'private', 'electric'] as const), rng.int(0, 9)));
    }
    const board = total > 90 ? destinationAhead(at(total - 26)) : null;
    if (board) place(total - 26, -1, h + 0.5, 'against', base, () => {
      b.cyl(0, 0, 0, 0.08, 0.08, 3.4, 0x8b9196, S.paint, 6).cyl(-2.6, 0, 0, 0.08, 0.08, 3.4, 0x8b9196, S.paint, 6);
      sign(b, board, -1.3, 2.5, 0.12, 3.4, 0.85);
    });
  }
  if (urban) for (let d = 14; d < total - 14; d += rng.range(26, 60)) if (open(d) && fp) {
    const k = rng.next(), side = rng.chance(0.5) ? 1 : -1;
    place(d, side, h + fp - 0.7, 'road', base, () => {
      if (k < 0.3) stall(b, rng); else if (k < 0.5) b.cyl(0, 0, 0, 0.26, 0.3, 0.8, rng.chance(0.5) ? 0x2f7a3a : 0x2a5f9a, S.paint, 8); else if (k < 0.66) b.box(0, 0, -0.3, 1.5, 0.45, 0.45, 0x9a958a);
    });
  }
  if (e.cls !== 'street' && e.cls !== 'village' && total > 60) place(24, -1, h + 0.45, 'against', base, () => { b.cyl(0, 0, 0, 0.04, 0.04, 2.3, 0x8b9196, S.paint, 5); b.drum(0, 2.3, 0.05, 0.36, 0.03, 0xc81e1e, 14, 'z').drum(0, 2.3, 0.08, 0.27, 0.03, 0xf4f4ee, 14, 'z'); });
}

/** Roadside tea or fruit cart with a tarpaulin. */
export function stall(b: MeshBuilder, rng: Rng): void {
  const c = rng.pick([0x2a6fb0, 0xc8481f, 0x3f8a4a, 0xe0b030]), fruit = rng.chance(0.5);
  b.box(0, 0.35, 0, 1.9, 0.6, 0.95, rng.pick([0x3f7f9a, 0x9a6b35, 0xb8452e]), S.wood).solid(0, 0, 0, 1.9, 1, 0.95);
  for (const x of [-0.7, 0.7]) b.drum(x, 0.3, 0, 0.3, 0.06, 0x2a2a2a, 8);
  for (const x of [-0.9, 0.9]) for (const z of [-0.45, 0.45]) b.box(x, 0.9, z, 0.05, 1.3, 0.05, 0x6b5a45, S.paint, { faces: 'fbrl' });
  b.quad([-1.2, 2.05, 0.95], [1.2, 2.05, 0.95], [1.1, 2.35, -0.5], [-1.1, 2.35, -0.5], c, S.metal).quad([1.2, 2.04, 0.95], [-1.2, 2.04, 0.95], [-1.1, 2.34, -0.5], [1.1, 2.34, -0.5], c, S.metal);
  if (fruit) for (let i = 0; i < 6; i++) b.box(-0.75 + (i % 3) * 0.75, 0.95, i < 3 ? 0.22 : -0.22, 0.6, 0.14 + (i % 2) * 0.05, 0.38, [0xe8a020, 0xc8281e, 0x6fa030, 0xe0c840, 0xd86a1e, 0x5a2a6a][i]!, S.leaf);
  else { b.cyl(-0.5, 0.95, 0, 0.2, 0.2, 0.42, 0xc0a060, S.car, 8).cyl(0.1, 0.95, 0.1, 0.13, 0.1, 0.24, 0xc9ccd0, S.car, 8); for (let i = 0; i < 4; i++) b.cyl(0.42 + (i % 2) * 0.2, 0.95, i < 2 ? 0.2 : -0.1, 0.09, 0.09, 0.26, [0xe8c070, 0xc88a4a, 0xf0e0b0, 0xa85a2a][i]!, S.glass, 6); }
}
