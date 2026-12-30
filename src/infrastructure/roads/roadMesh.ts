import { HIGHWAY, ROAD_ORDER, ROADS } from '../../config/roadClasses';
import { MeshBuilder, S, type V3 } from '../../world/generation/MeshBuilder';
import { lengths, pointAt } from '../../utils/spline';
import { turnsAt } from './laneGraph';
import { edgeDir, trimmed, type RoadEdge, type RoadGraph, type RoadNode, type RoadSample } from './network';

/** Carriageway mesh. Lane markings are drawn by the road shader from these attributes. */
export interface RoadMeshData { position: Float32Array; uv: Float32Array; road: Float32Array; index: Uint32Array }

export class RoadBuilder {
  p: number[] = []; uv: number[] = []; r: number[] = []; i: number[] = [];
  constructor(private ox: number, private oz: number) {}
  /** `code` packs the road class (or -1 for plain asphalt) with junction flags; see `edgeCode`. */
  v(x: number, y: number, z: number, u: number, w: number, half: number, code: number, len: number, turns = 0): number {
    this.p.push(x - this.ox, y, z - this.oz); this.uv.push(u, w); this.r.push(half, code, len, turns);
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
export const roadLine = (e: RoadEdge) => { let c = cache.get(e.id); if (!c) { const pts = trimmed(e); c = { pts, s: lengths(pts) }; cache.set(e.id, c); } return c; };
export const clearRoadCache = () => cache.clear();

function walkQuad(w: number[], a: V3, b: V3, c: V3, d: V3): void { w.push(...a, ...b, ...c, ...a, ...c, ...d); }
/** Per-sample frames, averaged so ribbons do not crack at bends. */
function frames(pts: RoadSample[]): { rx: number; rz: number }[] {
  return pts.map((_, i) => {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { rx: -(b.z - a.z) / l, rz: (b.x - a.x) / l };
  });
}
const crossable = (g: RoadGraph, n: RoadNode, e: RoadEdge) => n.edges.length > 2 && ROADS[e.cls].half > 3.3 && n.edges.some((i) => ROADS[g.edges[i]!.cls].half > 4);
/** class + 8 × (junction at a, at b, zebra at a, at b, signal at a, at b). */
function edgeCode(g: RoadGraph, e: RoadEdge): number {
  const a = g.nodes[e.a]!, b = g.nodes[e.b]!, f = (v: boolean, k: number) => (v ? k : 0);
  return ROAD_ORDER.indexOf(e.cls) + 8 * (f(a.edges.length > 2, 1) + f(b.edges.length > 2, 2) + f(crossable(g, a, e), 4) + f(crossable(g, b, e), 8) + f(a.signal, 16) + f(b.signal, 32));
}
/** Speed breakers on quieter roads, measured along the trimmed edge. */
export function humps(e: RoadEdge, total: number): number[] {
  if (e.cls === 'street' || e.cls === 'service') return total > 120 ? [total * (0.36 + (e.id % 5) * 0.05)] : [];
  return e.cls === 'city' && total > 110 && e.id % 3 === 0 ? [total * 0.5] : [];
}
const inGap = (e: RoadEdge, side: number, d: number) => !!e.gaps?.some((q) => q.side === side && d > q.s0 && d < q.s1);

export function buildEdge(c: RoadCtx, e: RoadEdge): void {
  const { pts, s } = roadLine(e), spec = ROADS[e.cls], fr = frames(pts), total = s[s.length - 1]!, h = spec.half, fp = spec.footpath, W = h + fp, nh = e.cls === 'nh', code = edgeCode(c.g, e), turns = turnsAt(c.g, e.a, e.id) + 8 * turnsAt(c.g, e.b, e.id);
  const at = (i: number, off: number, up = LIFT): V3 => [pts[i]!.x + fr[i]!.rx * off, pts[i]!.y + up, pts[i]!.z + fr[i]!.rz * off];
  const { b, rb, walk, lod } = c, G = nh ? HIGHWAY.deck : 1.35, deckAt = (i: number) => i >= 0 && i < pts.length - 1 && pts[i]!.deck && pts[i + 1]!.deck;
  const kerbed = fp > 0 && !nh;
  let last = -1, lastI = -1;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i]!, q = pts[i + 1]!, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    if (!c.inChunk(mx, mz)) continue;
    const mid = (s[i]! + s[i + 1]!) / 2 + e.trimA;
    const put = (k: number) => {
      const d = s[k]!, a = rb.v(...at(k, -h), -h, d, h, code, total, turns);
      rb.v(...at(k, 0), 0, d, h, code, total, turns); rb.v(...at(k, h), h, d, h, code, total, turns);
      return a;
    };
    const a = lastI === i ? last : put(i), n = put(i + 1);
    rb.tri(a, a + 1, n); rb.tri(a + 1, n + 1, n); rb.tri(a + 1, a + 2, n + 1); rb.tri(a + 2, n + 2, n + 1);
    last = n; lastI = i + 1;
    if (lod === 0) walkQuad(walk, at(i, -W), at(i, W), at(i + 1, W), at(i + 1, -W));

    const elev = Math.max(p.e, q.e), deck = deckAt(i), wall = !deck && elev > 0.35, yaw = Math.atan2(q.x - p.x, q.z - p.z), len = Math.hypot(q.x - p.x, q.z - p.z);
    b.ground = c.lod === 0 ? Math.min(p.y, q.y) - 0.25 : -1e9;
    for (const sd of [-1, 1] as const) {
      const F = (k: number, off: number, up: number) => at(k, sd * off, up), gap = inGap(e, sd, mid);
      const quad = (A: V3, B: V3, C: V3, D: V3, col: number, t: number) => (sd > 0 ? b.quad(A, B, C, D, col, t) : b.quad(B, A, D, C, col, t));
      const flat = (o0: number, u0: number, o1: number, u1: number, col: number, t: number) => quad(F(i, o0, u0), F(i, o1, u1), F(i + 1, o1, u1), F(i + 1, o0, u0), col, t);
      if (kerbed && lod < 2 && !gap) {
        // Kerb face, paved walkway, and covered drain slabs along the back.
        const dr = spec.drain === 'covered' && lod === 0 ? 0.62 : 0;
        quad(F(i + 1, h, LIFT - 0.02), F(i, h, LIFT - 0.02), F(i, h, LIFT + KERB), F(i + 1, h, LIFT + KERB), 0xc9c4b8, e.cls === 'main' ? S.kerb : S.concrete);
        if (lod === 0) flat(h, LIFT + KERB, h + 0.16, LIFT + KERB, 0xbdb8ac, S.concrete);
        flat(h + (lod ? 0 : 0.16), LIFT + KERB, W - dr, LIFT + KERB, e.cls === 'main' ? 0xb58f78 : 0xb7a894, S.paving);
        if (dr) flat(W - dr, LIFT + KERB, W, LIFT + KERB, 0xaaa598, S.slab);
        if (lod === 0) { const A = F(i, h, LIFT + KERB), B = F(i, W, LIFT + KERB), C = F(i + 1, W, LIFT + KERB), D = F(i + 1, h, LIFT + KERB); if (sd > 0) walkQuad(walk, A, B, C, D); else walkQuad(walk, B, A, D, C); }
      }
      if (nh && lod < 2 && !gap) flat(h, LIFT, W, LIFT, 0xa9a498, S.slab);
      const up = kerbed && lod < 2 && !gap ? LIFT + KERB : LIFT;
      if (!deck && !wall && !gap) {
        const v = lod === 0 ? spec.verge : 0;
        if (v) {
          // Red soil shoulder that falls away from the asphalt, beside an open channel on streets.
          const ch = spec.drain === 'channel' ? 0.34 : 0;
          if (ch) { flat(h, LIFT - 0.01, h + ch * 0.5, LIFT - 0.07, 0x9a958a, S.concrete); flat(h + ch * 0.5, LIFT - 0.07, h + ch, LIFT - 0.005, 0x9a958a, S.concrete); }
          flat(h + ch, LIFT - 0.015, h + ch + v, -0.2, 0xa8643f, S.soil); quad(F(i, h + ch + v, -0.9), F(i + 1, h + ch + v, -0.9), F(i + 1, h + ch + v, -0.2), F(i, h + ch + v, -0.2), 0x96583a, S.soil);
        } else quad(F(i, W, -0.7), F(i + 1, W, -0.7), F(i + 1, W, up), F(i, W, up), 0x8d8475, S.concrete);
      }
      if (wall) {
        const g0 = c.ground(...xz(F(i, W, 0))) - 0.6, g1 = c.ground(...xz(F(i + 1, W, 0))) - 0.6, A = F(i, W, up), B = F(i + 1, W, up);
        b.ground = Math.min(g0, g1) + 0.6;
        quad([A[0], g0, A[2]], [B[0], g1, B[2]], B, A, 0xb1aca0, S.slab);
        if (lod === 0 && elev > 0.7) { b.push((A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2, yaw); b.solid(0, Math.min(g0, g1), 0, 0.4, Math.min(A[1], B[1]) - Math.min(g0, g1), len); b.pop(); }
      }
      if (deck) {
        quad(F(i, W, up - 0.45), F(i + 1, W, up - 0.45), F(i + 1, W, up), F(i, W, up), 0xb8b2a5, S.concrete);
        quad(F(i, W - 1.1, up - G), F(i + 1, W - 1.1, up - G), F(i + 1, W, up - 0.45), F(i, W, up - 0.45), 0xa39e92, S.concrete);
        if (sd > 0) b.quad(at(i, W - 1.1, up - G), at(i, -W + 1.1, up - G), at(i + 1, -W + 1.1, up - G), at(i + 1, W - 1.1, up - G), 0x8d887d, S.concrete);
        // Rainwater spouts through the deck edge.
        if (lod === 0 && i % 2 === 0) { const o = F(i, W - 0.25, up - 0.95); b.push(o[0], o[1], o[2], yaw).box(0, 0, 0, 0.13, 0.62, 0.13, 0x5d625f, S.rust, { faces: 'fbrlu' }).pop(); }
      }
      if (deck || wall) {
        // Concrete crash barrier, solid to the player.
        const o = W - 0.22, A = F(i, o, up), B = F(i + 1, o, up), A2 = F(i, W, up), B2 = F(i + 1, W, up), H = nh ? 0.95 : 1.05, U = (v: V3): V3 => [v[0], v[1] + H, v[2]], col = 0xcfcabd;
        quad(B, A, U(A), U(B), col, S.concrete); quad(A2, B2, U(B2), U(A2), 0xc4bfb2, S.concrete); quad(U(A), U(A2), U(B2), U(B), nh ? 0xd8d4c8 : 0xd9b23a, S.paint);
        if (lod === 0) segSolid(b, A, B, H);
      } else if (nh && lod < 2 && !gap) {
        // Galvanised W-beam on posts.
        const A = F(i, h + 0.5, LIFT + 0.36), B = F(i + 1, h + 0.5, LIFT + 0.36), up2 = (v: V3, k: number): V3 => [v[0], v[1] + k, v[2]];
        for (const [u, v] of [[A, B], [B, A]] as const) b.quad(u, v, up2(v, 0.36), up2(u, 0.36), 0xb9bec0, S.metal);
        if (lod === 0) { for (const k of [0.25, 0.75]) b.push(A[0] + (B[0] - A[0]) * k, A[1] - 0.36, A[2] + (B[2] - A[2]) * k, yaw).box(-sd * -0.09, 0, 0, 0.1, 0.72, 0.14, 0x8d9396, S.paint, { faces: 'fbrl' }).pop(); b.push(A[0], A[1] + 0.12, A[2], yaw).box(-sd * 0.05, 0, 0, 0.03, 0.1, 0.1, 0xffb020, S.led, { faces: 'fbrl' }).pop(); segSolid(b, A, B, 0.4); }
      }
    }
    // Abutment walls close the ends of every open span.
    for (const [on, k, f] of [[deck && !deckAt(i - 1), i, 1], [deck && !deckAt(i + 1), i + 1, -1]] as const) if (on && pts[k]!.e > 1 && k > 0 && k < pts.length - 1) {
      const L = at(k, -W * f, LIFT), R = at(k, W * f, LIFT), gy = Math.min(c.ground(L[0], L[2]), c.ground(R[0], R[2])) - 1.5;
      b.ground = gy + 1.5;
      b.quad([R[0], gy, R[2]], [L[0], gy, L[2]], L, R, 0xaaa598, S.slab);
      if (lod === 0) { b.push(pts[k]!.x, 0, pts[k]!.z, yaw).solid(0, gy, 0, W * 2, L[1] - gy - 1.2, 0.5); for (const q of [-1, 1]) b.box(q * (W + 0.02), gy + 1.4, f * -0.4, 0.3, 1.5, 0.6, 0xe9c02c, S.hazard, { faces: 'fbrl' }); b.pop(); }
    }
    // Piers, clear of the tracks and of the roads below. Joints in the deck sit over each one.
    if (deck && Math.floor(s[i + 1]! / 25) !== Math.floor(s[i]! / 25)) {
      const free = (o: number) => !e.over?.some((v) => Math.abs(o + e.trimA - v.s) < v.half + 1.6);
      let k = i; if (!free(s[i]!)) { const v = e.over!.find((v) => Math.abs(s[i]! + e.trimA - v.s) < v.half + 1.6)!, want = v.s - e.trimA + Math.sign(s[i]! + e.trimA - v.s || 1) * (v.half + 2.4); k = pts.findIndex((_, j) => s[j]! >= want); }
      const u = pts[Math.max(0, k)]!;
      if (c.railDist(u.x, u.z) > 9) {
        const w = c.river(u.x, u.z), gy = c.ground(u.x, u.z), bottom = w < 4 ? -5.5 : gy - 1, top = u.y + LIFT - G;
        b.ground = w < 4 ? 0 : gy;
        b.push(u.x, 0, u.z, yaw);
        // Tapered cross beam with bearings under the girders.
        b.box(0, top - 0.75, 0, W * 1.78, 0.62, 1.9, 0xb4aea1, S.concrete, { faces: 'fbrltu' }).box(0, top - 1.35, 0, W * 1.25, 0.6, 1.8, 0xaaa598, S.concrete, { faces: 'fbrlu' });
        if (lod === 0) for (let o = -W * 0.75; o <= W * 0.76; o += W * 0.375) b.box(o, top - 0.13, 0, 0.7, 0.14, 0.6, 0x2a2c2e, S.paint, { faces: 'fbrl' });
        for (const o of W > 9 ? [-0.5, 0.5] : [0]) { b.cyl(o * W, bottom, 0, 0.95, 0.85, top - 1.3 - bottom, 0xaea99c, S.concrete, lod ? 8 : 14, false).solid(o * W, bottom, 0, 1.6, top - bottom, 1.6); if (lod === 0 && w > 4) b.cyl(o * W, gy, 0, 0.98, 0.97, 1.3, 0xe9c02c, S.hazard, 14, false); if (w < 4) b.cyl(o * W, -5.5, 0, 1.7, 1.7, 6.3, 0x9a9588, S.concrete, 10); }
        b.pop();
      }
      if (lod === 0) { b.push(p.x, p.y + LIFT + 0.012, p.z, yaw); for (const o of spec.median ? [-1, 1] : [0]) { const m = spec.median / 2, w = spec.median ? h - m : 2 * h, x = o ? o * (m + w / 2) : 0; b.quad([x - w / 2, 0, 0.16], [x + w / 2, 0, 0.16], [x + w / 2, 0, -0.16], [x - w / 2, 0, -0.16], 0x2c2e30, S.rust); } b.pop(); }
    }
    if (spec.median && lod < 2) {
      const m = spec.median / 2, y = LIFT + 0.24, A = at(i, -m, y), B = at(i, m, y), C = at(i + 1, m, y), D = at(i + 1, -m, y), hard = elev > 2 || p.deck;
      b.ground = Math.min(p.y, q.y) - 0.1;
      b.quad(A, B, C, D, hard ? 0xa9a294 : 0x72803f, hard ? S.concrete : S.grass);
      b.quad(at(i, m, 0), at(i + 1, m, 0), C, B, 0xd9d5c9, S.kerb); b.quad(at(i + 1, -m, 0), at(i, -m, 0), A, D, 0xd9d5c9, S.kerb);
      if (lod === 0) segSolid(b, at(i, 0, LIFT), at(i + 1, 0, LIFT), 0.24, spec.median);
    }
  }
  b.ground = -1e9;
  if (lod === 0) for (const d of humps(e, total)) {
    // Rounded speed breaker with thermoplastic stripes.
    const p = pointAt(pts, s, d); if (!c.inChunk(p.x, p.z)) continue;
    const a = pts[p.i]!, y = a.y + (pts[p.i + 1]!.y - a.y) * p.t + LIFT;
    b.push(p.x, y, p.z, Math.atan2(p.dx, p.dz));
    const n = Math.round((h * 2) / 0.62);
    for (let k = 0; k < n; k++) { const x0 = -h + (k * 2 * h) / n, x1 = x0 + (2 * h) / n, col = k % 2 ? 0x2a2b2c : 0xe2b52a; b.quad([x0, 0.004, 0.62], [x1, 0.004, 0.62], [x1, 0.085, 0.16], [x0, 0.085, 0.16], col).quad([x0, 0.085, 0.16], [x1, 0.085, 0.16], [x1, 0.085, -0.16], [x0, 0.085, -0.16], col).quad([x0, 0.085, -0.16], [x1, 0.085, -0.16], [x1, 0.004, -0.62], [x0, 0.004, -0.62], col); }
    b.solid(0, -0.1, 0, 2 * h, 0.17, 0.5).pop();
  }
}
const xz = (v: V3): [number, number] => [v[0], v[2]];
function segSolid(b: MeshBuilder, A: V3, B: V3, H: number, w = 0.25): void {
  b.push((A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2, Math.atan2(B[0] - A[0], B[2] - A[2]));
  b.solid(0, Math.min(A[1], B[1]), 0, w, H + Math.abs(A[1] - B[1]), Math.hypot(B[0] - A[0], B[2] - A[2]));
  b.pop();
}

/** Asphalt between the highway and its service road where one opens into the other. */
export function buildSlips(c: RoadCtx): void {
  const { rb, b, lod, walk } = c, C = -1, h = ROADS.nh.half, inner = HIGHWAY.service - ROADS.service.half, outer = HIGHWAY.service + ROADS.service.half;
  for (const q of c.g.slips) {
    const e = c.g.edges[q.hw]!, { pts, s } = roadLine(e), s0 = q.hs - e.trimA - q.len / 2, n = 8, start = c.g.nodes[c.g.edges[q.svc]!.a]!, taper = q.kind === 'taper';
    // A taper narrows away from the end of its service road.
    const near = pointAt(pts, s, s0), far = pointAt(pts, s, s0 + q.len), node = q.ss < 1 ? start : c.g.nodes[c.g.edges[q.svc]!.b]!, flip = taper && Math.hypot(near.x - node.x, near.z - node.z) > Math.hypot(far.x - node.x, far.z - node.z);
    const P = (k: number, off: number, up = LIFT - 0.012): V3 => { const p = pointAt(pts, s, s0 + (q.len * k) / n), a = pts[p.i]!; return [p.x - p.dz * off * q.side, a.y + (pts[p.i + 1]!.y - a.y) * p.t + up, p.z + p.dx * off * q.side]; };
    const out = (k: number) => (taper ? outer - (outer - h) * (flip ? 1 - k / n : k / n) : inner + 0.05);
    for (let k = 0; k < n; k++) {
      const A = P(k, h - 0.05), B = P(k, out(k)), D = P(k + 1, h - 0.05), E = P(k + 1, out(k + 1));
      if (!c.inChunk((A[0] + E[0]) / 2, (A[2] + E[2]) / 2)) continue;
      const v = [A, B, E, D].map((p) => rb.v(...p, 0, 0, 0, C, 0)) as [number, number, number, number], r = q.side > 0;
      if (r) { rb.tri(v[0], v[1], v[2]); rb.tri(v[0], v[2], v[3]); } else { rb.tri(v[0], v[2], v[1]); rb.tri(v[0], v[3], v[2]); }
      if (lod === 0) { if (r) walkQuad(walk, A, B, E, D); else walkQuad(walk, B, A, D, E); }
      if (lod < 2) {
        // White edge line across the opening, and a barrier along the outside of a taper.
        const l0 = P(k, h + 0.05, LIFT + 0.006), l1 = P(k, h + 0.2, LIFT + 0.006), l2 = P(k + 1, h + 0.2, LIFT + 0.006), l3 = P(k + 1, h + 0.05, LIFT + 0.006);
        if (k % 2 === 0) { if (r) b.quad(l0, l1, l2, l3, 0xe4e1d6); else b.quad(l1, l0, l3, l2, 0xe4e1d6); }
        if (taper) { const X = P(k, out(k) + 0.1, LIFT), Y = P(k + 1, out(k + 1) + 0.1, LIFT), U = (z: V3, m: number): V3 => [z[0], z[1] + m, z[2]]; for (const [i, j] of [[X, Y], [Y, X]] as const) b.quad(U(i, 0.36), U(j, 0.36), U(j, 0.72), U(i, 0.72), 0xb9bec0, S.metal).quad(U(i, -0.6), U(j, -0.6), U(j, 0.02), U(i, 0.02), 0x8d8475, S.concrete); if (lod === 0) segSolid(b, X, Y, 0.75); }
      }
    }
  }
}

/** Points along a kerb return between two arms, rounded where the kerb lines meet. */
function kerbReturn(A: V3, u: { x: number; z: number }, D: V3, v: { x: number; z: number }, n: number): V3[] {
  const cr = u.x * v.z - u.z * v.x, gap = Math.hypot(D[0] - A[0], D[2] - A[2]);
  let C: [number, number] = [(A[0] + D[0]) / 2, (A[2] + D[2]) / 2];
  if (Math.abs(cr) > 0.2) { const t = ((D[0] - A[0]) * v.z - (D[2] - A[2]) * v.x) / cr, p: [number, number] = [A[0] + u.x * t, A[2] + u.z * t]; if (Math.hypot(p[0] - C[0], p[1] - C[1]) < gap) C = p; }
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; return [a * A[0] + b * C[0] + c * D[0], A[1] + (D[1] - A[1]) * t, a * A[2] + b * C[1] + c * D[2]]; });
}

/** Fills the junction between trimmed road ends with rounded kerb returns, or closes a cul-de-sac. */
export function buildNode(c: RoadCtx, n: RoadNode): void {
  if (n.edges.length < 2 && !n.bulb) return;
  const { rb, b, walk, lod } = c;
  const arms = n.edges.map((id) => {
    const e = c.g.edges[id]!, { pts } = roadLine(e), fr = frames(pts), start = e.a === n.id, k = start ? 0 : pts.length - 1, p = pts[k]!, f = fr[k]!, dir = start ? 1 : -1, sp = ROADS[e.cls];
    // Right-hand side as seen leaving the node.
    const rx = f.rx * dir, rz = f.rz * dir, d = edgeDir(c.g, e, n.id);
    const P = (o: number, up = LIFT, out = 0): V3 => [p.x + rx * o + rz * out, p.y + up, p.z + rz * o - rx * out];
    return { a: Math.atan2(d.z, d.x), P, h: sp.half, f: sp.footpath, u: { x: rz, z: -rx }, e, zebra: crossable(c.g, n, e) };
  }).sort((u, v) => u.a - v.a);
  const ny = n.y + LIFT, plain = -1;
  b.ground = lod === 0 ? n.y - 0.2 : -1e9;
  if (n.bulb) return bulb(c, n, arms[0]!);
  const mid = rb.v(n.x, ny, n.z, 0, 0, 0, plain, 0), K = lod === 0 ? 7 : lod === 1 ? 4 : 1;
  const ring: V3[] = [], curves: V3[][] = [];
  if (n.roundabout) {
    const R = n.roundabout;
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; ring.push([n.x + Math.cos(a) * R, ny, n.z + Math.sin(a) * R]); }
  } else arms.forEach((m, i) => { const o = arms[(i + 1) % arms.length]!, k = arms.length > 2 ? kerbReturn(m.P(m.h), m.u, o.P(-o.h), o.u, K) : [m.P(m.h), o.P(-o.h)]; curves.push(k); ring.push(m.P(-m.h), ...k.slice(0, -1)); });
  // Angles grow from +x to +z, so walk the ring backwards to face up.
  const ids = ring.map((p) => rb.v(...p, p[0] - n.x, p[2] - n.z, 0, plain, 0));
  for (let i = 0; i < ids.length; i++) { const j = (i + 1) % ids.length; rb.tri(mid, ids[j]!, ids[i]!); if (lod === 0) walk.push(n.x, ny, n.z, ...ring[j]!, ...ring[i]!); }
  if (lod === 2) return;
  if (n.roundabout) return roundabout(c, n, arms);
  if (n.edges.length < 3) return;
  arms.forEach((m, i) => {
    const o = arms[(i + 1) % arms.length]!, y = LIFT + KERB;
    if (!m.f && !o.f) return;
    const inner = curves[i]!, outer = kerbReturn(m.P(m.h + m.f), m.u, o.P(-o.h - o.f), o.u, K);
    if (Math.hypot(inner[0]![0] - inner[K]![0], inner[0]![2] - inner[K]![2]) > 70) return;
    for (let k = 0; k < K; k++) {
      // Kerbs drop to road level where a road without a footpath joins.
      const w = (q: number) => y - LIFT + (m.f ? 0 : -KERB * Math.max(0, 1 - q / 2)) + (o.f ? 0 : -KERB * Math.max(0, 1 - (K - q) / 2)), up = (p: V3, q: number): V3 => [p[0], p[1] + w(q), p[2]];
      const A = up(inner[k]!, k), D = up(inner[k + 1]!, k + 1), B = up([outer[k]![0], inner[k]![1], outer[k]![2]], k), C = up([outer[k + 1]![0], inner[k + 1]![1], outer[k + 1]![2]], k + 1);
      b.quad(A, D, C, B, 0xb7a894, S.paving); b.quad(inner[k + 1]!, inner[k]!, A, D, 0xc9c4b8, m.e.cls === 'main' || o.e.cls === 'main' ? S.kerb : S.concrete); b.quad([B[0], B[1] - 0.9, B[2]], [C[0], C[1] - 0.9, C[2]], C, B, 0x8d8475, S.concrete);
      if (lod === 0) walkQuad(walk, A, D, C, B);
    }
  });
  if (lod === 0) for (const m of arms) if (m.zebra) for (const sd of [-1, 1]) if (m.f) {
    // Yellow tactile paving at both ends of the crossing.
    const p = m.P(sd * (m.h + 0.75), LIFT + KERB + 0.012, 2.7); b.push(p[0], p[1], p[2], Math.atan2(m.u.x, m.u.z)).quad([-0.45, 0, 1.4], [0.45, 0, 1.4], [0.45, 0, -1.4], [-0.45, 0, -1.4], 0xd0a02c, S.paving).pop();
  }
  b.ground = -1e9;
}

type Arm = { a: number; P(o: number, up?: number, out?: number): V3; h: number; f: number; u: { x: number; z: number }; e: RoadEdge; zebra: boolean };
function bulb(c: RoadCtx, n: RoadNode, m: Arm): void {
  const { rb, b, walk, lod } = c, R = n.bulb, N = lod === 2 ? 10 : 22, y = n.y + LIFT - 0.01, mid = rb.v(n.x, y, n.z, 0, 0, 0, -1, 0);
  const P = (a: number, r: number, up: number): V3 => [n.x + Math.cos(a) * r, y + up, n.z + Math.sin(a) * r], ids = Array.from({ length: N }, (_, i) => rb.v(...P((i / N) * 6.28319, R, 0), 0, 0, 0, -1, 0));
  const open = Math.asin(Math.min(1, (m.h + m.f + 0.1) / R));
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * 6.28319, a1 = ((i + 1) / N) * 6.28319, am = (a0 + a1) / 2;
    rb.tri(mid, ids[(i + 1) % N]!, ids[i]!); if (lod === 0) walk.push(n.x, y, n.z, ...P(a1, R, 0), ...P(a0, R, 0));
    if (lod === 2 || Math.abs(Math.atan2(Math.sin(m.a - am), Math.cos(m.a - am))) < open) continue;
    const f = m.f, k = f ? KERB : 0.12, w = f || 0.3;
    b.quad(P(a1, R, k), P(a1, R + w, k), P(a0, R + w, k), P(a0, R, k), f ? 0xb7a894 : 0xc9c4b8, f ? S.paving : S.concrete).quad(P(a0, R, -0.02), P(a1, R, -0.02), P(a1, R, k), P(a0, R, k), 0xc9c4b8, S.concrete).quad(P(a1, R + w, -0.8), P(a0, R + w, -0.8), P(a0, R + w, k), P(a1, R + w, k), 0x8d8475, S.concrete);
    if (lod === 0) walkQuad(walk, P(a1, R, k), P(a1, R + w, k), P(a0, R + w, k), P(a0, R, k));
  }
  b.ground = -1e9;
}
function roundabout(c: RoadCtx, n: RoadNode, arms: Arm[]): void {
  const { b, lod } = c, R = n.roundabout, r = R - 13;
  b.push(n.x, n.y, n.z);
  b.cyl(0, 0, 0, r, r, 0.4, 0xd9d5c9, S.kerb, 28).cyl(0, 0.4, 0, r - 0.8, r - 1.6, 0.25, 0x72803f, S.grass, 28);
  b.solid(0, 0, 0, r * 1.4, 0.6, r * 1.4);
  // A stone lamp column, the city's emblem, stands on each island.
  b.cyl(0, 0.6, 0, 3, 2.6, 0.7, 0x8f8574, S.stone, 12).cyl(0, 1.3, 0, 1.7, 1.5, 0.9, 0xa89a82, S.stone, 12).cyl(0, 2.2, 0, 0.55, 0.42, 5.6, 0xc3b69c, S.stone, 12, false);
  for (let i = 0; i < 4; i++) b.cyl(0, 3.4 + i * 1.25, 0, 1.5 - i * 0.24, 1.35 - i * 0.24, 0.16, 0x6d5a34, S.car, 14);
  b.cyl(0, 7.8, 0, 0.5, 0.05, 1.2, 0xb8892e, S.car, 10);
  if (lod === 0) for (let i = 0; i < 20; i++) { const a = i * 0.31416; b.cyl(Math.cos(a) * (r - 3), 0.55, Math.sin(a) * (r - 3), 0.8, 0.5, 0.6, [0xb0364a, 0xc8982e, 0x4f6a35][i % 3]!, S.leaf, 6); }
  for (let i = 0; i < 40; i++) {
    const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 1) / 40) * Math.PI * 2, am = (a0 + a1) / 2;
    if (arms.some((m) => Math.abs(Math.atan2(Math.sin(m.a - am), Math.cos(m.a - am))) < (m.h + m.f + 1) / R)) continue;
    const y = LIFT + KERB, P = (a: number, q: number, yy = y): V3 => [Math.cos(a) * q, yy, Math.sin(a) * q];
    b.quad(P(a1, R), P(a1, R + 3), P(a0, R + 3), P(a0, R), 0xb7a894, S.paving).quad(P(a0, R, 0), P(a1, R, 0), P(a1, R), P(a0, R), 0xd8d4c8, S.kerb);
  }
  b.pop(); b.ground = -1e9;
}
