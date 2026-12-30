import { FOOTBRIDGES, SHOWCASE } from '../../config/masterplan';
import { HIGHWAY, ROADS } from '../../config/roadClasses';
import { STREET_SIGNS, type SignId } from '../../config/signs';
import { sign } from '../../buildings/kit';
import { bus } from '../../vehicles/buses/models';
import { S, type V3 } from '../../world/generation/MeshBuilder';
import { distToLine, lengths, pointAt } from '../../utils/spline';
import { hash2, Rng } from '../../utils/rng';
import { auto, parkedCar, put, stall, truck, twoWheeler, van } from '../props';
import { signalGroup } from './laneGraph';
import type { RoadEdge, RoadNode } from './network';
import { humps, KERB, LIFT, roadLine, type RoadCtx } from './roadMesh';

export interface StreetCtx extends RoadCtx {
  /** True where a gate, shop door or landmark drive meets the road. */
  entrance(x: number, z: number, r: number): boolean;
  /** What stands behind the footpath here. */
  use(x: number, z: number): 'shops' | 'homes' | 'open';
  /** True where players arrive in a district. Nothing parks there. */
  arrival(x: number, z: number): boolean;
}

/** Everything that stands along one road. Spacing follows the road class; doors and gates are kept clear. */
export function furnish(c: StreetCtx, e: RoadEdge): void {
  const { pts, s } = roadLine(e), total = s[s.length - 1]!, spec = ROADS[e.cls], { b, lod } = c, h = spec.half, fp = spec.footpath, base = LIFT + (fp ? KERB : 0), nh = e.cls === 'nh';
  const at = (d: number) => { const p = pointAt(pts, s, d), a = pts[p.i]!, q = pts[p.i + 1]!; return { ...p, y: a.y + (q.y - a.y) * p.t, e: a.e + (q.e - a.e) * p.t, deck: a.deck || q.deck }; };
  const spot = (d: number, side: number, off: number) => { const p = at(d); return { x: p.x - p.dz * side * off, z: p.z + p.dx * side * off, y: p.y, p }; };
  const place = (d: number, side: number, off: number, face: 'road' | 'along' | 'against', up: number, fn: () => void) => {
    const q = spot(d, side, off);
    if (!c.inChunk(q.x, q.z)) return;
    b.push(q.x, q.y + up, q.z, face === 'road' ? Math.atan2(q.p.dz * side, -q.p.dx * side) : Math.atan2(q.p.dx, q.p.dz) + (face === 'against' ? Math.PI : 0)); fn(); b.pop();
  };
  const metro = spec.median > 0 && c.metroDist(pts[pts.length >> 1]!.x, pts[pts.length >> 1]!.z) < 6;
  const open = (d: number) => { const p = at(d); return p.e < 0.3 && !p.deck; };
  const gap = (side: number, d: number, m = 0) => !!e.gaps?.some((q) => q.side === side && d + e.trimA > q.s0 - m && d + e.trimA < q.s1 + m);
  const free = (d: number, side: number, r: number) => { const q = spot(d, side, h + fp); return !c.entrance(q.x, q.z, r) && !gap(side, d, 3); };
  /** Slides an object along until it clears doors and gates. */
  const clear = (d: number, side: number, r: number) => { for (const k of [0, 3, -3, 6, -6, 9]) if (d + k > 3 && d + k < total - 3 && free(d + k, side, r)) return d + k; return -1; };

  // Lighting, by road class. Median masts light both carriageways.
  for (let d = spec.lampSpacing / 2, k = 0; d < total - 4; d += spec.lampSpacing, k++) {
    const p = at(d);
    if (spec.median && !metro) { place(d, 1, 0, 'road', LIFT + 0.2, () => put(b, nh ? 'lampHigh' : 'lampTwin', 0, 0, 0)); if (nh) place(d, 1, 0, 'road', LIFT + 0.2, () => put(b, 'lampHigh', 0, 0, 0, Math.PI)); if (c.inChunk(p.x, p.z)) c.glow.push(p.x, p.y + LIFT + 0.05, p.z, nh ? 19 : 15); }
    else { const side = spec.median ? (k % 2 ? 1 : -1) : -1, q = clear(d, side, 1.2); if (q < 0) continue; const o = h + (fp ? 0.35 : 0.55), g = spot(q, side, o - 2); place(q, side, o, 'road', base, () => put(b, 'lamp', 0, 0, 0)); if (c.inChunk(g.x, g.z)) c.glow.push(g.x, g.y + LIFT + 0.05, g.z, e.cls === 'village' ? 8 : 12); }
  }
  // Electricity poles with sagging conductors, on the side opposite the lamps.
  const poles: { d: number; heads: V3[] }[] = [];
  if (!nh && e.cls !== 'service') {
    const off = h + (fp ? fp - 0.28 : 0.75), span = e.cls === 'main' ? 34 : 37, n = Math.floor((total - 8) / span);
    let prev: V3[] | null = null;
    for (let k = 0; k <= n; k++) {
      const d = clear(5 + k * span, 1, 1.1);
      if (d < 0 || !open(d)) { prev = null; continue; }
      const q = spot(d, 1, off), rx = -q.p.dz, rz = q.p.dx, y = q.y + base, heads = [-0.75, 0, 0.75].map((v): V3 => [q.x + rx * v, y + 8.3, q.z + rz * v]);
      place(d, 1, off, 'road', base, () => { put(b, k % 6 === 3 ? 'transformer' : 'pole', 0, 0, k % 6 === 3 ? -0.55 : 0); if (lod === 0 && k % 4 === 1) b.cyl(0, 6.4, 0, 0.3, 0.3, 0.12, 0x1a1a1a, S.paint, 8); });
      if (prev && lod === 0 && c.inChunk((q.x + prev[1]![0]) / 2, (q.z + prev[1]![2]) / 2)) for (let w = 0; w < 4; w++) {
        const A = w < 3 ? prev[w]! : ([prev[1]![0], prev[1]![1] - 2, prev[1]![2]] as V3), B = w < 3 ? heads[w]! : ([heads[1]![0], heads[1]![1] - 2, heads[1]![2]] as V3), sag = w < 3 ? 0.55 : 1;
        cable(c, A, B, sag, w < 3 ? 0.03 : 0.06);
      }
      prev = heads; poles.push({ d, heads });
    }
  }
  if (nh) highway(c, e, place, at, total);
  if (e.cls === 'main') for (const side of [-1, 1]) if (total > 120) {
    // Bus stop with a shelter, and sometimes a bus standing at it.
    const d = clear(total * (side < 0 ? 0.35 : 0.62), side, 4.2);
    if (d < 0 || !open(d)) continue;
    place(d, side, h + fp - 0.95, 'road', base, () => { put(b, 'shelter', 0, 0, 0); if (lod === 0) sign(b, 'busstop', 0, 2.95, 0.9, 2.6, 0.65); });
    if (lod === 0 && hash2(e.id, side, 5) < 0.5) { const r = new Rng(e.id * 31 + side); place(d + side * -9, side, h - 1.45, side < 0 ? 'along' : 'against', LIFT, () => bus(b, r.pick(['government', 'private', 'private', 'electric'] as const), r.int(0, 9))); }
  }
  if (lod) return;

  const rng = new Rng(e.id * 7919 + 13), mid = pts[pts.length >> 1]!, show = mid.x > SHOWCASE[0] && mid.x < SHOWCASE[2] && mid.z > SHOWCASE[1] && mid.z < SHOWCASE[3], city = e.cls === 'city' || e.cls === 'main';
  // Parked and waiting vehicles, facing with the flow, never across a gate.
  if (!nh) for (const side of [-1, 1]) {
    let d = rng.range(10, 24);
    while (d < total - 12) {
      const q = spot(d, side, h + fp + 6), shops = c.use(q.x, q.z) === 'shops', gate = !free(d, side, 2.8), k = rng.next(), kerbside = h - 0.92;
      if (open(d) && (!gate || shops) && !(spec.half < 3 && rng.chance(0.4)) && !c.arrival(q.x, q.z)) place(d, side, shops ? kerbside + 0.05 : kerbside, side < 0 ? 'along' : 'against', LIFT, () => {
        if (k < (shops ? 0.42 : 0.2)) for (let i = 0; i < (shops ? 4 : 2); i++) { b.push(0.02, 0, i * 0.86 - 1.2, -0.95 + rng.range(-0.12, 0.12)); twoWheeler(b, rng); b.pop(); }
        else if (gate) return; else if (k < 0.58) auto(b); else if (k < 0.9 || spec.half < 3.5) parkedCar(b, rng); else if (k < 0.96) van(b, rng); else if (e.cls === 'main') truck(b, rng); else van(b, rng);
      });
      d += (shops ? rng.range(show ? 1 : 3, show ? 9 : 16) : rng.range(...(city ? [14, 40] : [38, 110]) as [number, number])) + 5;
    }
  }
  if (fp) for (const side of [-1, 1]) for (let d = 9 + rng.range(0, 6); d < total - 9; d += rng.range(show ? 9 : 16, show ? 17 : 34)) {
    const q = clear(d, side, 1.5), a = spot(d, side, h + fp + 6), use = c.use(a.x, a.z), k = rng.next();
    if (q < 0 || !open(q)) continue;
    const back = h + fp - 0.85;
    if (use === 'shops') place(q, side, k < 0.36 ? back - 0.15 : back, 'road', base, () => { if (k < 0.36) stall(b, rng); else if (k < 0.5) put(b, 'bin', 0, 0, 0.3); else if (k < 0.62) put(b, 'bench', 0, 0, 0); else if (k < 0.72) put(b, 'cabinet', 0, 0, -0.1); else if (k < 0.8) put(b, 'cctv', 0, 0, 0.8); else if (k < 0.88) put(b, 'coconutHeap', 0, 0, 0); else board(c, rng); });
    else if (use === 'homes' || e.cls === 'main') place(q, side, back, 'road', base, () => { if (k < 0.3) put(b, 'bench', 0, 0, 0); else if (k < 0.55) put(b, 'bin', 0, 0, 0.2); else if (k < 0.75) put(b, 'cabinet', 0, 0, 0); });
  }
  if (e.cls === 'main') for (let d = 7; d < total - 7; d += 1.9) if ((d < 15 || d > total - 15) && open(d)) for (const side of [-1, 1]) if (free(d, side, 2.4)) place(d, side, h + 0.32, 'road', base, () => put(b, 'bollard', 0, 0, 0));
  // Roadworks: a coned-off patch on a few city roads.
  if (city && total > 110 && hash2(e.id, 3, 9) < (show ? 0.5 : 0.09)) { const d0 = total * 0.72; if (open(d0)) { for (let i = 0; i < 6; i++) place(d0 + i * 1.7, -1, h - (i === 0 || i === 5 ? 0.9 : 2), 'road', LIFT, () => put(b, 'cone', 0, 0, 0)); place(d0 - 2, -1, h - 1.1, 'against', LIFT, () => put(b, 'barricade', 0, 0, 0)); place(d0 + 4, -1, h - 0.9, 'along', LIFT, () => { b.box(0, 0.006, 0, 1.4, 0.01, 4.4, 0x6a4a34, S.soil, { faces: 't' }); }); } }
  // Regulatory and warning signs face oncoming traffic.
  if (city && total > 60) place(24, -1, h + 0.4, 'against', base, () => put(b, hash2(e.id, 1, 2) < 0.5 ? 'noParking' : 'speedSign', 0, 0, 0));
  for (const q of humps(e, total)) for (const side of [-1, 1]) place(q + side * 9, side, h + (fp ? 0.4 : 0.6), side < 0 ? 'against' : 'along', base, () => put(b, 'warnSign', 0, 0, 0));
  if (e.cls === 'village' || (e.cls === 'street' && e.id % 3 === 0)) for (let d = 60; d < total; d += 200) if (open(d) && free(d, -1, 2)) place(d, -1, h + 0.9, 'road', 0, () => put(b, 'milk', 0, 0, 0));
  if (e.cls === 'main') {
    const id = total > 90 ? ahead(at(total - 34)) : null;
    if (id && open(total - 34)) place(total - 34, -1, h + 0.5, 'against', base, () => { for (const x of [0, -2.3]) b.cyl(x, 0, 0, 0.07, 0.07, 4.1, 0x8b9196, S.paint, 7); sign(b, id[0]!, -1.15, 3.2, 0.1, 3, 0.75); sign(b, id[1]!, -1.15, 2.4, 0.1, 3, 0.75); });
  }
  const name = STREET_SIGNS[e.name];
  if (name && total > 70) for (const [d, face] of [[7, 'along'], [total - 7, 'against']] as const) place(d, 1, h + 0.5, face, base, () => { for (const x of [-0.75, 0.75]) b.cyl(x, 0, 0, 0.03, 0.03, 1.5, 0x3a3f41, S.paint, 6); sign(b, name, 0, 1.05, 0.06, 1.8, 0.45); });
  // Culverts carry field drains under village roads.
  if (e.cls === 'village' && total > 90) { const d = total * 0.5; if (open(d)) for (const side of [-1, 1]) place(d, side, h + 0.55, 'road', 0, () => { b.wall(0, -1.4, 0, 3.4, 2, 0.3, 0xc9c4b6, S.concrete); for (const x of [-1.8, 1.8]) b.wall(x, -1.4, 0, 0.34, 2.15, 0.4, 0xe9e5da, S.hazard); b.quad([0.55, -1.2, -0.16], [-0.55, -1.2, -0.16], [-0.55, -0.4, -0.16], [0.55, -0.4, -0.16], 0x0c0d0c); }); }
}

/** One thin wire, drawn as a hanging ribbon visible from both sides. */
function cable(c: StreetCtx, A: V3, B: V3, sag: number, t: number): void {
  let a = A; for (let g = 1; g <= 4; g++) { const k = g / 4, m: V3 = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k - sag * 4 * k * (1 - k), A[2] + (B[2] - A[2]) * k], u = (v: V3): V3 => [v[0], v[1] + t, v[2]]; c.b.quad(a, m, u(m), u(a), 0x1b1c1e).quad(m, a, u(a), u(m), 0x1b1c1e); a = m; }
}
function board(c: StreetCtx, rng: Rng): void {
  const { b } = c, id = rng.pick(['ad1', 'ad2', 'ad3', 'poster1', 'poster2', 'slow'] as const);
  for (const x of [-1, 1]) b.cyl(x, 0, -0.3, 0.05, 0.05, 2.6, 0x5f5a52, S.rust, 6); sign(b, id, 0, 1.9, -0.2, 2.8, 1.2);
}
const PLACES: { id: SignId; x: number; z: number }[] = [{ id: 'dStation', x: -60, z: 0 }, { id: 'dBus', x: -165, z: 60 }, { id: 'dAirport', x: -600, z: -1400 }, { id: 'dCity', x: -560, z: -250 }, { id: 'dHospital', x: -350, z: -460 }, { id: 'dHarbour', x: -1720, z: 1100 }, { id: 'dSouth', x: 80, z: 1500 }];
/** The two places that lie most nearly straight on. */
function ahead(p: { x: number; z: number; dx: number; dz: number }): SignId[] | null {
  const l = PLACES.map((q) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); return { id: q.id, d, k: (dx * p.dx + dz * p.dz) / d }; }).filter((q) => q.d > 90 && q.k > 0.5).sort((a, b) => a.d - b.d);
  return l.length > 1 ? [l[0]!.id, l[1]!.id] : null;
}

type Place = (d: number, side: number, off: number, face: 'road' | 'along' | 'against', up: number, fn: () => void) => void;
/** Overhead gantries, flyover warning signs and marker posts on the national highway. */
function highway(c: StreetCtx, e: RoadEdge, place: Place, at: (d: number) => { x: number; z: number; dx: number; dz: number; e: number; deck: boolean }, total: number): void {
  const { b, lod } = c, h = ROADS.nh.half;
  for (let d = 260; d < total - 120; d += 700) {
    const p = at(d); if (p.deck) continue;
    for (const side of [-1, 1] as const) {
      const dest = ahead(side < 0 ? p : { ...p, dx: -p.dx, dz: -p.dz });
      place(d, side, h / 2 + 1, side < 0 ? 'against' : 'along', LIFT, () => {
        const w = h + 1.6; for (const x of [-w / 2, w / 2]) b.cyl(x, -0.3, 0, 0.2, 0.17, 7.6, 0x8b9196, S.paint, 8).solid(x, 0, 0, 0.4, 6, 0.4);
        for (const y of [6.3, 7.2]) b.beam([-w / 2, y, 0], [w / 2, y, 0], 0.14, 0x8b9196); if (lod === 0) for (let i = 0; i < 10; i++) b.beam([-w / 2 + (i * w) / 10, i % 2 ? 6.3 : 7.2, 0], [-w / 2 + ((i + 1) * w) / 10, i % 2 ? 7.2 : 6.3, 0], 0.07, 0x8b9196);
        if (dest) dest.forEach((id, i) => sign(b, id, -w * 0.24 + i * w * 0.48, 5.7, 0.2, w * 0.45, w * 0.16)); });
    }
  }
  if (lod) return;
  for (const v of e.over ?? []) for (const side of [-1, 1] as const) for (let k = 0; k < 4; k++) { const d = v.s - e.trimA + side * (HIGHWAY.viaduct + 60 + k * 7); if (d > 5 && d < total - 5) place(d, side < 0 ? -1 : 1, h + 0.9, side < 0 ? 'against' : 'along', LIFT, () => put(b, 'chevron', 0, 0, 0)); }
}

/** Traffic lights, lamps and corner details at one junction. */
export function furnishNode(c: StreetCtx, n: RoadNode): void {
  if (c.lod || n.edges.length < 3 || n.roundabout) return;
  const { b, g } = c;
  if (n.signal) for (const id of n.edges) {
    const e = g.edges[id]!, { pts } = roadLine(e), start = e.a === n.id, i = start ? 0 : pts.length - 1, p = pts[i]!, q = pts[start ? 2 : pts.length - 3] ?? pts[start ? 1 : 0]!, l = Math.hypot(q.x - p.x, q.z - p.z) || 1, dx = (q.x - p.x) / l, dz = (q.z - p.z) / l, sp = ROADS[e.cls], { group, offset } = signalGroup(g, n.id, id), main = e.cls === 'main';
    // Seen when driving in, the kerb lane is on the left. The mast leans over the lanes.
    const off = sp.half + (sp.footpath ? 0.45 : 0.7), x = p.x + dx * 5 + -dz * off, z = p.z + dz * 5 + dx * off, up = LIFT + (sp.footpath ? KERB : 0);
    b.push(x, p.y + up, z, Math.atan2(dx, dz)); b.seed = offset;
    b.cyl(0, 0, 0, 0.11, 0.08, main ? 6 : 3.4, 0xb8bcbc, S.paint, 8).box(0, 0, 0, 0.5, 0.25, 0.5, 0xb4aea1, S.concrete, { faces: 'fbrlt' }).solid(0, 0, 0, 0.3, 4, 0.3);
    for (let y = 0.3; y < 2; y += 0.5) b.cyl(0, y, 0, 0.115, 0.115, 0.25, 0x17181a, S.paint, 8, false);
    const head = (hx: number, y: number, hz: number) => { b.box(hx, y, hz, 0.34, 1.06, 0.2, 0x17181a, S.car).box(hx, y - 0.08, hz - 0.11, 0.62, 1.24, 0.02, 0x17181a); [[0xff2414, 0], [0xffab14, 1], [0x1cf07a, 2]].forEach(([col, a], k) => { const cy = y + 0.86 - k * 0.32, N = 10; for (let j = 0; j < N; j++) { const a0 = (j / N) * 6.2832, a1 = ((j + 1) / N) * 6.2832, i0 = b.vert([hx, cy, hz + 0.115], 0, 0, 1, 0, 0, col!, S.signal, a! + 3 * group), i1 = b.vert([hx + Math.cos(a0) * 0.12, cy + Math.sin(a0) * 0.12, hz + 0.115], 0, 0, 1, 0, 0, col!, S.signal, a! + 3 * group), i2 = b.vert([hx + Math.cos(a1) * 0.12, cy + Math.sin(a1) * 0.12, hz + 0.115], 0, 0, 1, 0, 0, col!, S.signal, a! + 3 * group); b.face(i0, i1, i2); } b.box(hx, cy + 0.12, hz + 0.18, 0.28, 0.02, 0.16, 0x17181a, S.paint, { faces: 'fbrltu' }); }); };
    head(0, 2.5, 0.12); if (main) { b.beam([0, 5.8, 0], [5.4, 6.2, 0], 0.1, 0xb8bcbc); head(3.2, 5.5, 0.12); head(5.2, 5.6, 0.12); }
    b.seed = 0; b.pop();
  }
  void n;
}

/** Steel footbridges with stairs at both ends. */
export function footbridges(c: StreetCtx): void {
  const { b, lod } = c;
  for (const f of FOOTBRIDGES) {
    if (!c.inChunk(f.at[0], f.at[1])) continue;
    let best: { e: RoadEdge; d: number; i: number; t: number } | null = null;
    for (const e of c.g.edges) if (e.name === f.road) { const q = distToLine(e.pts, f.at[0], f.at[1]); if (!best || q.d < best.d) best = { e, ...q }; }
    if (!best) continue;
    const { e } = best, s = lengths(e.pts), p = pointAt(e.pts, s, Math.max(e.trimA + 12, Math.min(e.len - e.trimB - 12, s[best.i]! + best.t * (s[best.i + 1]! - s[best.i]!)))), y = e.pts[p.i]!.y, nh = e.cls === 'nh', half = nh ? HIGHWAY.service + ROADS.service.half + 1.6 : ROADS[e.cls].half + ROADS[e.cls].footpath - 1.3, H = 5.9;
    b.push(p.x, y + LIFT, p.z, Math.atan2(p.dx, p.dz)); const W = 2.4, C = 0x2f5f7a, L = half * 2 + W;
    b.box(0, H, 0, L, 0.28, W, 0x9aa0a2, S.metal, { faces: 'fbrltu', top: 0xb7a894, topType: S.concrete }).solid(0, H, 0, L, 0.28, W);
    for (const z of [-1, 1]) { b.box(0, H + 0.28, z * (W / 2), L, 0.12, 0.08, C, S.car).box(0, H + 1.4, z * (W / 2), L, 0.08, 0.08, C, S.car, { faces: 'fbrltu' }).solid(0, H + 0.28, z * (W / 2), L, 1.2, 0.1); if (lod < 2) { const n = Math.round(L / 1.6); for (let i = 0; i < n; i++) b.beam([-L / 2 + (i * L) / n, H + 0.3, z * (W / 2)], [-L / 2 + ((i + 1) * L) / n, H + 1.42, z * (W / 2)], 0.05, C, S.car).box(-L / 2 + (i * L) / n, H + 0.3, z * (W / 2), 0.06, 2.4, 0.06, C, S.car, { faces: 'fbrl' }); } }
    b.box(0, H + 2.7, 0, L + 0.6, 0.1, W + 0.7, 0xb8392e, S.metal, { faces: 'fbrltu' });
    for (const k of [-1, 1]) {
      const x = k * half; b.box(x, 0, 0, 0.7, H, 0.7, 0xb4aea1, S.concrete, { faces: 'fbrl' }).solid(x, 0, 0, 0.7, H, 0.7);
      // Stairs run along the footpath with a landing half way.
      const run = 5.4, n = 17, half2 = H / 2 + 0.14; for (let f2 = 0; f2 < 2; f2++) { const z0 = W / 2 + f2 * (run + 1.4); for (let i = 0; i < n; i++) { const zz = z0 + ((i + 0.5) / n) * run, yy = H + 0.28 - f2 * half2 - ((i + 1) / n) * half2; b.box(x, yy, zz, 1.9, 0.16, run / n + 0.03, 0xa8a498, S.concrete, { faces: 'fbtu' }).solid(x, yy, zz, 1.9, 0.16, run / n + 0.03); }
        for (const q of [-1, 1]) { b.quad([x + q * 0.97, H + 1.3 - f2 * half2, z0], [x + q * 0.97, H + 1.3 - (f2 + 1) * half2, z0 + run], [x + q * 0.97, H + 0.1 - (f2 + 1) * half2, z0 + run], [x + q * 0.97, H + 0.1 - f2 * half2, z0], C, S.stripe).quad([x + q * 0.97, H + 1.3 - (f2 + 1) * half2, z0 + run], [x + q * 0.97, H + 1.3 - f2 * half2, z0], [x + q * 0.97, H + 0.1 - f2 * half2, z0], [x + q * 0.97, H + 0.1 - (f2 + 1) * half2, z0 + run], C, S.stripe); } }
      const zl = W / 2 + run + 0.7, yl = H + 0.28 - half2; b.box(x, yl - 0.18, zl, 1.9, 0.18, 1.5, 0xa8a498, S.concrete, { faces: 'fbrltu' }).solid(x, yl - 0.18, zl, 1.9, 0.18, 1.5); for (const q of [-0.8, 0.8]) b.box(x + q, 0, zl, 0.14, yl - 0.18, 0.14, C, S.car, { faces: 'fbrl' });
    }
    if (lod === 0) sign(b, 'ad3', 0, H + 0.2, W / 2 + 0.12, 7, 1.3), b.push(0, 0, 0, Math.PI), sign(b, 'ad1', 0, H + 0.2, W / 2 + 0.12, 7, 1.3), b.pop();
    b.pop();
  }
}
