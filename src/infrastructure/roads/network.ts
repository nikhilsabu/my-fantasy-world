import { ARTERIALS, DISTRICTS, ROUNDABOUTS, type NamedRoad, type Rect } from '../../config/masterplan';
import { HIGHWAY, ROADS, type RoadClass } from '../../config/roadClasses';
import { WORLD } from '../../config/world';
import { distToLine, lengths, pointAt, resample, smoothLine, type V2 } from '../../utils/spline';
import { Rng } from '../../utils/rng';

/** A sampled point on a road. `e` is height above the natural ground line. */
export interface RoadSample { x: number; z: number; y: number; e: number; deck: boolean }
export interface RoadEdge { id: number; a: number; b: number; cls: RoadClass; name: string; pts: RoadSample[]; len: number; trimA: number; trimB: number; level: boolean;
  /** Stretches under or over other traffic where no pier may stand. */
  over?: { s: number; half: number }[];
  /** Openings in the kerb or barrier, by side (+1 is right of the direction of the line). */
  gaps?: { side: 1 | -1; s0: number; s1: number }[];
}
export interface RoadNode {
  id: number; x: number; z: number; y: number; edges: number[]; roundabout: number; signal: boolean;
  /** Turning circle radius where a road ends on purpose. */
  bulb: number;
  /** A service road that ends by merging into the highway. */
  merge?: boolean;
}
/** A paved connection between the highway and its service road. */
export interface Slip { hw: number; hs: number; svc: number; ss: number; side: 1 | -1; kind: 'gap' | 'taper'; len: number; /** direction of travel along the highway line */ dir: 1 | -1; exit: boolean }
export interface RoadGraph { nodes: RoadNode[]; edges: RoadEdge[]; slips: Slip[] }

interface Road { id: string; name: string; cls: RoadClass; line: V2[]; s: Float64Array; e: Float64Array; level: boolean; nodes: { s: number; node: number }[];
  spans: { s0: number; s1: number }[]; fills: { s0: number; s1: number }[]; over: { s: number; half: number }[]; gaps: { side: 1 | -1; s0: number; s1: number }[];
  /** For service roads: which side of the highway, and which ends merge into it. */
  svc?: 1 | -1; mergeA?: boolean; mergeB?: boolean; underpass?: boolean }
interface Crossing { road: Road; s: number; other: Road; so: number; angle: number }

export interface NetworkContext {
  smooth(x: number, z: number): number;
  river(x: number, z: number): number;
  rail: V2[];
  /** Land where no ordinary street may run. */
  blocked(x: number, z: number): boolean;
}

const RAIL_CLEAR = 8.6, DECK_MIN = 8.6;
const GRADE: Record<RoadClass, number> = { nh: 0.045, main: 0.062, service: 0.066, city: 0.066, street: 0.08, village: 0.08 };

function crossings(a: Road, b: Road): Crossing[] {
  const out: Crossing[] = [];
  const box = (l: V2[]) => l.reduce((r, p) => [Math.min(r[0]!, p.x), Math.min(r[1]!, p.z), Math.max(r[2]!, p.x), Math.max(r[3]!, p.z)], [1e9, 1e9, -1e9, -1e9]);
  const A = box(a.line), B = box(b.line);
  if (A[0]! > B[2]! || B[0]! > A[2]! || A[1]! > B[3]! || B[1]! > A[3]!) return out;
  for (let i = 0; i < a.line.length - 1; i++) {
    const p = a.line[i]!, q = a.line[i + 1]!;
    if (Math.max(p.x, q.x) < B[0]! || Math.min(p.x, q.x) > B[2]! || Math.max(p.z, q.z) < B[1]! || Math.min(p.z, q.z) > B[3]!) continue;
    for (let j = 0; j < b.line.length - 1; j++) {
      const r = b.line[j]!, t = b.line[j + 1]!;
      const d = (q.x - p.x) * (t.z - r.z) - (q.z - p.z) * (t.x - r.x);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((r.x - p.x) * (t.z - r.z) - (r.z - p.z) * (t.x - r.x)) / d;
      const v = ((r.x - p.x) * (q.z - p.z) - (r.z - p.z) * (q.x - p.x)) / d;
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      const la = a.s[i + 1]! - a.s[i]!, lb = b.s[j + 1]! - b.s[j]!;
      out.push({ road: a, s: a.s[i]! + u * la, other: b, so: b.s[j]! + v * lb, angle: Math.asin(Math.min(1, Math.abs(d) / (la * lb))) });
    }
  }
  return out;
}

const makeRoad = (id: string, name: string, cls: RoadClass, line: V2[], level = false): Road =>
  ({ id, name, cls, line, s: lengths(line), e: new Float64Array(line.length), level, nodes: [], spans: [], fills: [], over: [], gaps: [] });

const elevAt = (r: Road, s: number) => { const p = pointAt(r.line, r.s, s); return r.e[p.i]! + (r.e[p.i + 1]! - r.e[p.i]!) * p.t; };

/** Raises a road over the railway and the river with graded approaches. */
function profile(road: Road, ctx: NetworkContext, railRoad: Road, extra: { s: number; half: number; y: number }[] = []): void {
  const need = [...extra];
  if (!road.level) for (const c of crossings(road, railRoad)) {
    const p = pointAt(road.line, road.s, c.s);
    const wide = Math.abs(p.z) < 470 && Math.abs(p.x - 64) < 60 ? 32 : 13;
    need.push({ s: c.s, half: wide / Math.max(0.4, Math.sin(c.angle)), y: ctx.smooth(p.x, p.z) + RAIL_CLEAR });
  }
  road.line.forEach((p, i) => { if (ctx.river(p.x, p.z) < 8) need.push({ s: road.s[i]!, half: 6, y: DECK_MIN }); });
  if (!need.length) return;
  const g = GRADE[road.cls];
  const raw = road.line.map((p, i) => {
    let y = 0;
    for (const n of need) y = Math.max(y, n.y - g * Math.max(0, Math.abs(road.s[i]! - n.s) - n.half) - ctx.smooth(p.x, p.z));
    return y;
  });
  // Round the crest and the toe of each ramp.
  const w = 3;
  road.e = Float64Array.from(raw, (_, i) => {
    let t = 0, c = 0;
    for (let k = -w; k <= w; k++) { const v = raw[i + k]; if (v !== undefined) { t += v; c++; } }
    return Math.max(0, t / c - 0.02);
  });
}

/** Two-way service roads either side of the highway, broken where it climbs to the river bridge. */
function serviceRoads(nh: Road): Road[] {
  const out: Road[] = [], total = nh.s[nh.s.length - 1]!;
  const cuts: [number, number][] = [];
  nh.e.forEach((e, i) => { if (e > 0.1) { const s = nh.s[i]!, l = cuts[cuts.length - 1]; if (l && s - l[1] < 20) l[1] = s; else cuts.push([s, s]); } });
  for (const side of [-1, 1] as const) {
    let from = 0;
    for (const [a, b] of [...cuts, [total, total] as [number, number]]) {
      const s0 = from, s1 = a === total ? total : a - HIGHWAY.taper - 6;
      if (s1 - s0 > 150) {
        const n = Math.round((s1 - s0) / 8), line: V2[] = [];
        for (let i = 0; i <= n; i++) { const p = pointAt(nh.line, nh.s, s0 + ((s1 - s0) * i) / n), k = Math.min(p.i + 1, nh.line.length - 1), q = nh.line[k]!, o = nh.line[Math.max(0, k - 2)]!, l = Math.hypot(q.x - o.x, q.z - o.z); line.push({ x: p.x - ((q.z - o.z) / l) * side * HIGHWAY.service, z: p.z + ((q.x - o.x) / l) * side * HIGHWAY.service }); }
        const r = makeRoad(`service${side}${out.length}`, `${nh.name} Service Road`, 'service', line);
        r.svc = side; r.mergeA = s0 > 0; r.mergeB = s1 < total; out.push(r);
      }
      from = b + HIGHWAY.taper + 6;
    }
  }
  return out;
}

/**
 * Streets are cut from district grids, so many first stop at a district border.
 * Each loose end is carried on with a curve to the nearest road or loose end it
 * can reach; short stubs that reach nothing are removed.
 */
function joinLooseEnds(roads: Road[], fixed: number, ctx: NetworkContext, addNode: (x: number, z: number) => number): void {
  type End = { r: Road; end: 0 | 1; x: number; z: number; dx: number; dz: number };
  const loose = (r: Road): End[] => ([0, 1] as const).flatMap((end) => {
    const L = r.s[r.s.length - 1]!, at = end ? L : 0;
    if (r.nodes.some((n) => Math.abs(n.s - at) < 12)) return [];
    const p = r.line[end ? r.line.length - 1 : 0]!, q = r.line[end ? Math.max(0, r.line.length - 4) : Math.min(3, r.line.length - 1)]!, l = Math.hypot(p.x - q.x, p.z - q.z) || 1;
    return Math.max(Math.abs(p.x), Math.abs(p.z)) > WORLD.half - 40 ? [] : [{ r, end, x: p.x, z: p.z, dx: (p.x - q.x) / l, dz: (p.z - q.z) / l }];
  });
  const curve = (a: End, bx: number, bz: number, tx: number, tz: number): V2[] => {
    const d = Math.hypot(bx - a.x, bz - a.z), k = d * 0.9, n = Math.max(3, Math.round(d / 7));
    return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = 3 * t2 - 2 * t3, h3 = t3 - t2; return { x: h0 * a.x + h1 * a.dx * k + h2 * bx + h3 * tx * k, z: h0 * a.z + h1 * a.dz * k + h2 * bz + h3 * tz * k }; });
  };
  const free = (line: V2[], skip: Road[], tail: number) => {
    const s = lengths(line), L = s[s.length - 1]!;
    if (L > 260) return false;
    for (let i = 1; i < line.length; i++) {
      const p = line[i]!, a = line[i - 1]!, c = line[i + 1];
      if (c) { const u = Math.atan2(p.z - a.z, p.x - a.x), v = Math.atan2(c.z - p.z, c.x - p.x); if (Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) > 0.5) return false; }
      if (L - s[i]! < tail) continue;
      if (ctx.blocked(p.x, p.z) || ctx.river(p.x, p.z) < 30) return false;
      for (const o of roads) { if (skip.includes(o) && s[i]! < 30) continue; const f = o.line[0]!, e = o.line[o.line.length - 1]!; if (p.x < Math.min(f.x, e.x) - 260 || p.x > Math.max(f.x, e.x) + 260 || p.z < Math.min(f.z, e.z) - 260 || p.z > Math.max(f.z, e.z) + 260) continue; if (distToLine(o.line, p.x, p.z).d < ROADS[o.cls].half + 15) return false; }
    }
    return true;
  };
  const extend = (r: Road, end: 0 | 1, line: V2[]) => {
    const add = line.slice(1), old = r.s[r.s.length - 1]!;
    if (end) r.line.push(...add); else r.line.unshift(...add.reverse());
    r.s = lengths(r.line); r.e = new Float64Array(r.line.length);
    if (!end) { const by = r.s[r.s.length - 1]! - old; for (const n of r.nodes) n.s += by; }
  };
  for (const a of roads.slice(fixed).flatMap(loose)) {
    if (!loose(a.r).some((q) => q.end === a.end)) continue;
    const options: { cost: number; line: V2[]; done: () => void }[] = [];
    for (const o of roads) {
      if (o === a.r || o.cls === 'nh') continue;
      // Another loose end, met head on.
      if (roads.indexOf(o) >= fixed) for (const b of loose(o)) {
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d > 230 || d < 10) continue;
        const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
        if (ux * a.dx + uz * a.dz < 0.35 || ux * b.dx + uz * b.dz > -0.35) continue;
        const line = curve(a, b.x, b.z, -b.dx, -b.dz);
        options.push({ cost: d * 0.8, line, done: () => { extend(a.r, a.end, line); const id = addNode(b.x, b.z); a.r.nodes.push({ s: a.end ? a.r.s[a.r.s.length - 1]! : 0, node: id }); o.nodes.push({ s: b.end ? o.s[o.s.length - 1]! : 0, node: id }); } });
      }
      const f = o.line[0]!, e = o.line[o.line.length - 1]!, total = o.s[o.s.length - 1]!;
      if (a.x < Math.min(f.x, e.x) - 460 || a.x > Math.max(f.x, e.x) + 460 || a.z < Math.min(f.z, e.z) - 460 || a.z > Math.max(f.z, e.z) + 460) continue;
      for (let so = 32; so < total - 32; so += 13) {
        const p = pointAt(o.line, o.s, so), d = Math.hypot(p.x - a.x, p.z - a.z);
        if (d > 200 || d < 18) continue;
        const ux = (p.x - a.x) / d, uz = (p.z - a.z) / d, side = Math.sign(-p.dz * (a.x - p.x) + p.dx * (a.z - p.z)) || 1;
        // Arrive square to the road being joined.
        const tx = p.dz * side, tz = -p.dx * side;
        if (ux * a.dx + uz * a.dz < 0.3 || ux * tx + uz * tz < 0.4 || o.nodes.some((n) => Math.abs(n.s - so) < 42) || elevAt(o, so) > 0.6 || o.gaps.some((g) => so > g.s0 - 16 && so < g.s1 + 16)) continue;
        const line = curve(a, p.x, p.z, tx, tz);
        options.push({ cost: d * (1.6 - 0.6 * (ux * a.dx + uz * a.dz)), line, done: () => { extend(a.r, a.end, line); const id = addNode(p.x, p.z); a.r.nodes.push({ s: a.end ? a.r.s[a.r.s.length - 1]! : 0, node: id }); o.nodes.push({ s: so, node: id }); } });
      }
    }
    options.sort((p, q) => p.cost - q.cost);
    for (const o of options.slice(0, 14)) if (free(o.line, [a.r], 26)) { o.done(); break; }
  }
  // Trim or drop what still leads nowhere.
  for (let i = roads.length - 1; i >= fixed; i--) {
    const r = roads[i]!;
    for (const q of loose(r)) {
      const L = r.s[r.s.length - 1]!, last = q.end ? Math.max(0, ...r.nodes.map((n) => n.s)) : Math.min(L, ...r.nodes.map((n) => n.s));
      if ((q.end ? L - last : last) < 95 && r.nodes.length > 1) {
        const k = r.s.findIndex((s) => s >= last - 0.01);
        if (q.end) { r.line = r.line.slice(0, k + 1); r.e = r.e.slice(0, k + 1); r.s = lengths(r.line); }
        else { r.line = r.line.slice(k); r.e = r.e.slice(k); const by = r.s[k]!; r.s = lengths(r.line); for (const n of r.nodes) n.s -= by; }
      }
    }
    if (r.nodes.length < 2 && r.s[r.s.length - 1]! < 95) roads.splice(i, 1);
  }
}

const inRects = (rects: Rect[], x: number, z: number, m = 0) => rects.some((r) => x >= r[0] - m && z >= r[1] - m && x <= r[2] + m && z <= r[3] + m);

/** Invented house and tree names, combined so that no two of the first few hundred streets match. */
const FIRST = ['Mavelil', 'Plavila', 'Ambalam', 'Kizhakke', 'Thekke', 'Vadakke', 'Puthen', 'Chempaka', 'Aalumoodu', 'Kunnel', 'Poovar', 'Mullakkal', 'Karthika', 'Thazhath', 'Vellimana', 'Kadavil', 'Nellikka', 'Panachi', 'Ilanji', 'Kaithavana', 'Ponnani', 'Maruthi', 'Thulasi', 'Kavungal', 'Attukal', 'Cheruvil', 'Manimala', 'Pullikkal', 'Edathil', 'Parijatham', 'Kottaram'];
const streetName = (i: number, cross: boolean): string => `${FIRST[(i * 7) % FIRST.length]!} ${(cross ? ['Lane', 'Cross Road', 'Link Road', 'Nagar Road', 'Temple Road'] : ['Street', 'Road', 'Market Road', 'Garden Road', 'Church Road'])[Math.floor(i / FIRST.length) % 5]!}`;

/** Candidate street lines for each district grid, gently curved. */
function streetLines(seed: string): { name: string; cls: RoadClass; line: V2[]; rects: Rect[] }[] {
  const out: { name: string; cls: RoadClass; line: V2[]; rects: Rect[] }[] = [];
  for (const d of DISTRICTS) {
    if (!d.grid) continue;
    const { sx, sz, cls, wiggle } = d.grid;
    d.rects.forEach((r, ri) => {
      const rng = new Rng(`${seed}:streets:${d.id}:${ri}`);
      const lines = (from: number, to: number, gap: number, lo: number, hi: number, vertical: boolean) => {
        const n = Math.max(1, Math.round((to - from) / gap));
        const g = (to - from) / n;
        for (let i = 0; i < n; i++) {
          const c = from + (i + 0.5) * g + rng.range(-0.07, 0.07) * g;
          const ph = rng.range(0, 6.28), wl = rng.range(150, 260), amp = wiggle * rng.range(0.5, 1);
          const pts: V2[] = [];
          for (let t = lo - 45; t <= hi + 45; t += 8) {
            const o = c + amp * Math.sin(t / wl * 3.2 + ph);
            pts.push(vertical ? { x: o, z: t } : { x: t, z: o });
          }
          out.push({ name: streetName(out.length, vertical), cls, line: pts, rects: [r] });
        }
      };
      lines(r[1], r[3], sz, r[0], r[2], false);
      lines(r[0], r[2], sx, r[1], r[3], true);
    });
  }
  return out;
}

export function buildRoadNetwork(seed: string, ctx: NetworkContext): RoadGraph {
  const nodes: { x: number; z: number }[] = [];
  const roads: Road[] = [];
  const railRoad = makeRoad('rail', '', 'nh', ctx.rail);

  const addNode = (x: number, z: number) => nodes.push({ x, z }) - 1;
  const nearNode = (r: Road, s: number, tol: number) => r.nodes.find((n) => Math.abs(n.s - s) < tol);

  // 1. Named corridors. Every crossing at grade becomes a junction, except on the highway.
  for (const a of ARTERIALS as NamedRoad[]) { const r = makeRoad(a.id, a.name, a.cls, smoothLine(a.pts, 8), a.level); r.underpass = a.underpass; roads.push(r); }
  const nh = roads.find((r) => r.cls === 'nh')!;
  profile(nh, ctx, railRoad);
  roads.push(...serviceRoads(nh));
  for (const r of roads) if (r !== nh && !r.svc) for (const end of [0, 1] as const) {
    const p = r.line[end ? r.line.length - 1 : 0]!;
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) > WORLD.half - 20) continue;
    let best: { o: Road; d: number; s: number } | null = null;
    const from = r.line[end ? r.line.length - 8 : 7]!;
    for (const o of roads) if (o !== r && o !== nh) {
      const q = distToLine(o.line, p.x, p.z);
      // Of the two service roads, take the one on this road's own side of the highway.
      if (o.svc && distToLine(o.line, from.x, from.z).d > distToLine(nh.line, from.x, from.z).d) continue;
      if (q.d < 45 && (!best || q.d < best.d)) best = { o, d: q.d, s: o.s[q.i]! + q.t * (o.s[q.i + 1]! - o.s[q.i]!) };
    }
    if (!best) continue;
    const q = pointAt(best.o.line, best.o.s, best.s);
    // Slide the last few samples across so the road meets the other centreline.
    const dx = q.x - p.x, dz = q.z - p.z, m = Math.min(6, r.line.length - 1);
    for (let k = 0; k < m; k++) { const i = end ? r.line.length - 1 - k : k, f = 1 - k / m; r.line[i] = { x: r.line[i]!.x + dx * f, z: r.line[i]!.z + dz * f }; }
    r.s = lengths(r.line);
    const s = end ? r.s[r.s.length - 1]! : 0;
    const ex = nearNode(best.o, best.s, 14);
    const id = ex ? ex.node : addNode(q.x, q.z);
    if (!ex) best.o.nodes.push({ s: best.s, node: id });
    r.nodes.push({ s, node: id });
  }
  // Grade separation: the highway rises over every road that crosses it.
  const need: { s: number; half: number; y: number }[] = [];
  for (const r of roads) if (r !== nh && !r.svc) for (const c of crossings(nh, r)) {
    const p = pointAt(nh.line, nh.s, c.s), below = ROADS[r.cls].half + ROADS[r.cls].footpath, half = (below + 1.5) / Math.max(0.5, Math.sin(c.angle)) + ROADS.nh.half / Math.tan(Math.max(0.6, c.angle));
    need.push({ s: c.s, half: half + 4, y: ctx.smooth(p.x, p.z) + HIGHWAY.clearance + HIGHWAY.deck });
    nh.over.push({ s: c.s, half });
    if (r.underpass) { nh.spans.push({ s0: c.s - half, s1: c.s + half }); nh.fills.push({ s0: c.s - 400, s1: c.s + 400 }); }
    else nh.spans.push({ s0: c.s - HIGHWAY.viaduct, s1: c.s + HIGHWAY.viaduct });
  }
  for (const r of roads) if (!r.svc) profile(r, ctx, railRoad, r === nh ? need : []);
  // Slip roads: leave before a crossing, join after it, on both carriageways.
  const slipAt = (at: number, side: 1 | -1, exit: boolean) => {
    const half = HIGHWAY.slip / 2;
    if (at - half < 60 || at + half > nh.s[nh.s.length - 1]! - 60 || elevAt(nh, at - half) > 0.25 || elevAt(nh, at + half) > 0.25) return;
    const p = pointAt(nh.line, nh.s, at), svc = roads.find((r) => r.svc === side && distToLine(r.line, p.x, p.z).d < HIGHWAY.service + 3);
    if (!svc) return;
    const q = distToLine(svc.line, p.x, p.z), ss = svc.s[q.i]! + q.t * (svc.s[q.i + 1]! - svc.s[q.i]!);
    if (ss < 40 || ss > svc.s[svc.s.length - 1]! - 40 || svc.nodes.some((n) => Math.abs(n.s - ss) < half + 22) || nh.gaps.some((g) => g.side === side && Math.abs((g.s0 + g.s1) / 2 - at) < HIGHWAY.slip + 30)) return;
    nh.gaps.push({ side, s0: at - half, s1: at + half }); svc.gaps.push({ side: -side as 1 | -1, s0: ss - half, s1: ss + half });
    // Traffic keeps left: the -1 side runs along the line, the +1 side against it.
    slips.push({ road: nh, s: at, svc, ss, side, kind: 'gap', len: HIGHWAY.slip, exit });
  };
  const slips: { road: Road; s: number; svc: Road; ss: number; side: 1 | -1; kind: 'gap' | 'taper'; len: number; exit: boolean }[] = [];
  for (let i = 0; i < roads.length; i++) for (let j = i + 1; j < roads.length; j++) for (const c of crossings(roads[i]!, roads[j]!)) {
    if (c.road === nh || c.other === nh || Math.abs(elevAt(c.road, c.s) - elevAt(c.other, c.so)) > 5) continue;
    const n1 = nearNode(c.road, c.s, 24), n2 = nearNode(c.other, c.so, 24);
    if (n1 && n2) continue;
    const p = pointAt(c.road.line, c.road.s, c.s);
    const id = n1?.node ?? n2?.node ?? addNode(p.x, p.z);
    if (!n1) c.road.nodes.push({ s: c.s, node: id });
    if (!n2) c.other.nodes.push({ s: c.so, node: id });
  }
  for (const n of need) { const ramp = n.y / GRADE.nh + 45; for (const side of [-1, 1] as const) for (const k of [-1, 1] as const) slipAt(n.s + k * ramp, side, (k < 0) === (side < 0)); }
  for (const r of roads) if (r.svc) for (const n of [...r.nodes]) {
    const p = pointAt(r.line, r.s, n.s), q = distToLine(nh.line, p.x, p.z), at = nh.s[q.i]! + q.t * (nh.s[q.i + 1]! - nh.s[q.i]!);
    for (const k of [-1, 1] as const) slipAt(at + k * 78, r.svc, (k < 0) === (r.svc < 0));
  }
  // Where a service road stops short of the river it narrows into the highway.
  for (const r of roads) if (r.svc) for (const end of [0, 1] as const) if (end ? r.mergeB : r.mergeA) {
    const p = r.line[end ? r.line.length - 1 : 0]!, q = distToLine(nh.line, p.x, p.z), at = nh.s[q.i]! + q.t * (nh.s[q.i + 1]! - nh.s[q.i]!), t = HIGHWAY.taper;
    nh.gaps.push({ side: r.svc, s0: end ? at : at - t, s1: end ? at + t : at });
    slips.push({ road: nh, s: end ? at + t / 2 : at - t / 2, svc: r, ss: end ? r.s[r.s.length - 1]! : 0, side: r.svc, kind: 'taper', len: t, exit: (end === 0) === (r.svc < 0) });
  }
  const arterialCount = roads.length;

  // 2. Streets, added one at a time. Each keeps only the stretches between good junctions.
  // Three rounds, because a street can only join once something it crosses exists.
  let pending = streetLines(seed);
  for (let round = 0; round < 3; round++) pending = pending.filter((st) => {
    const base = makeRoad(st.name, st.name, st.cls, st.line);
    const total = base.s[base.s.length - 1]!;
    const hits = roads.flatMap((o) => crossings(base, o)).sort((a, b) => a.s - b.s);
    const good = (c: Crossing) => {
      // Streets meet the service road, never the highway itself.
      if (c.other.cls === 'nh') return false;
      if (c.other.gaps.some((g) => c.so > g.s0 - 16 && c.so < g.s1 + 16)) return false;
      if (elevAt(c.other, c.so) > 0.9 || c.angle < 0.75) return false;
      const end = c.other.s[c.other.s.length - 1]!;
      if (c.so < 30 || c.so > end - 30) return false;
      return !c.other.nodes.some((n) => Math.abs(n.s - c.so) < 42);
    };
    const under = (c: Crossing) => c.other.cls !== 'nh' && elevAt(c.other, c.so) > 7;
    const stops = [{ s: 0, c: null as Crossing | null }, ...hits.filter((h) => !under(h)).map((c) => ({ s: c.s, c })), { s: total, c: null }];
    const accepted: { s0: number; s1: number; c0: Crossing | null; c1: Crossing | null }[] = [];
    for (let k = 0; k < stops.length - 1; k++) {
      const A = stops[k]!, B = stops[k + 1]!;
      const ga = A.c && good(A.c), gb = B.c && good(B.c);
      if (!ga && !gb) continue;
      let s0 = A.s, s1 = B.s;
      if (s1 - s0 < 46) continue;
      const short = (c: Crossing | null) => 26 / Math.max(0.3, c ? Math.sin(c.angle) : 1);
      if (!ga) s0 += short(A.c);
      if (!gb) s1 -= short(B.c);
      if (s1 - s0 < 40) continue;
      // Walk from the good end until the land runs out.
      const ok = (s: number) => {
        const p = pointAt(base.line, base.s, s);
        if (Math.max(Math.abs(p.x), Math.abs(p.z)) > WORLD.half - 8 || ctx.blocked(p.x, p.z) || !inRects(st.rects, p.x, p.z, 40)) return false;
        const nearA = ga ? s - A.s : 1e9, nearB = gb ? B.s - s : 1e9;
        if (Math.min(nearA, nearB) > 34) for (const o of roads) {
          const o0 = o.line[0]!, on = o.line[o.line.length - 1]!;
          if (p.x < Math.min(o0.x, on.x) - 160 || p.x > Math.max(o0.x, on.x) + 160 || p.z < Math.min(o0.z, on.z) - 160 || p.z > Math.max(o0.z, on.z) + 160) continue;
          if (distToLine(o.line, p.x, p.z).d < 30) return false;
        }
        return true;
      };
      const clear = Math.min(16, (s1 - s0) / 3);
      const walk = (from: number, to: number) => { const dir = Math.sign(to - from); let s = from + dir * clear; while (dir * (to - s) > 0) { if (!ok(s)) return s - dir * 10; s += dir * 7; } return to; };
      if (ga) {
        const e = walk(s0, s1);
        if (e === s1 && gb) { accepted.push({ s0, s1, c0: A.c, c1: B.c }); continue; }
        if (e - s0 > 62) accepted.push({ s0, s1: Math.min(e, s1), c0: A.c, c1: null });
      }
      if (gb) {
        const e = walk(s1, s0);
        if (s1 - e > 62 && !(ga && accepted.length && accepted[accepted.length - 1]!.s1 > e - 24)) accepted.push({ s0: Math.max(e, s0), s1, c0: null, c1: B.c });
      }
    }
    // Rejoin consecutive stretches that share a junction.
    let cur: { road: Road; off: number; last: Crossing | null } | null = null;
    const register = (c: Crossing): number => {
      const ex = nearNode(c.other, c.so, 6);
      if (ex) return ex.node;
      const p = pointAt(c.other.line, c.other.s, c.so);
      const id = addNode(p.x, p.z);
      c.other.nodes.push({ s: c.so, node: id });
      return id;
    };
    for (const seg of accepted) {
      const n = Math.max(2, Math.round((seg.s1 - seg.s0) / 8));
      const line: V2[] = [];
      for (let i = 0; i <= n; i++) { const p = pointAt(base.line, base.s, seg.s0 + ((seg.s1 - seg.s0) * i) / n); line.push({ x: p.x, z: p.z }); }
      if (cur && cur.last && cur.last === seg.c0) {
        const off = cur.road.s[cur.road.s.length - 1]!;
        cur.road.line.push(...line.slice(1));
        cur.road.s = lengths(cur.road.line);
        cur.road.e = new Float64Array(cur.road.line.length);
        if (seg.c1) cur.road.nodes.push({ s: cur.road.s[cur.road.s.length - 1]!, node: register(seg.c1) });
        cur.off = off; cur.last = seg.c1;
      } else {
        const r = makeRoad(st.name, st.name, st.cls, line);
        if (seg.c0) r.nodes.push({ s: 0, node: register(seg.c0) });
        if (seg.c1) r.nodes.push({ s: r.s[r.s.length - 1]!, node: register(seg.c1) });
        roads.push(r);
        cur = { road: r, off: 0, last: seg.c1 };
      }
    }
    return accepted.length === 0;
  });

  joinLooseEnds(roads, arterialCount, ctx, addNode);

  // 3. Split roads into graph edges.
  const fresh = (id: number, p: V2): RoadNode => ({ id, x: p.x, z: p.z, y: ctx.smooth(p.x, p.z), edges: [], roundabout: 0, signal: false, bulb: 0 });
  const graph: RoadGraph = { nodes: nodes.map((p, id) => fresh(id, p)), edges: [], slips: [] };
  const cutLine = (r: Road, s0: number, s1: number): RoadSample[] => {
    const n = Math.max(1, Math.round((s1 - s0) / 8));
    return Array.from({ length: n + 1 }, (_, i) => {
      const p = pointAt(r.line, r.s, s0 + ((s1 - s0) * i) / n);
      const e = r.e[p.i]! + (r.e[p.i + 1]! - r.e[p.i]!) * p.t;
      const at = s0 + ((s1 - s0) * i) / n, inside = (l: { s0: number; s1: number }[]) => l.some((q) => at >= q.s0 - 0.5 && at <= q.s1 + 0.5);
      return { x: p.x, z: p.z, y: ctx.smooth(p.x, p.z) + e, e, deck: ctx.river(p.x, p.z) < 7 || inside(r.spans) || (e > 6.2 && !inside(r.fills)) };
    });
  };
  const placed = new Map<Road, { id: number; s0: number; s1: number }[]>();
  roads.forEach((r, ri) => {
    r.nodes.sort((a, b) => a.s - b.s);
    const total = r.s[r.s.length - 1]!;
    if (!r.nodes.length || r.nodes[0]!.s > 12) { const n = fresh(graph.nodes.length, r.line[0]!); n.merge = r.mergeA; r.nodes.unshift({ s: 0, node: graph.nodes.push(n) - 1 }); }
    if (r.nodes[r.nodes.length - 1]!.s < total - 12) { const n = fresh(graph.nodes.length, r.line[r.line.length - 1]!); n.merge = r.mergeB; r.nodes.push({ s: total, node: graph.nodes.push(n) - 1 }); }
    for (let i = 0; i < r.nodes.length - 1; i++) {
      const A = r.nodes[i]!, B = r.nodes[i + 1]!;
      if (A.node === B.node || B.s - A.s < 4) continue;
      const pts = cutLine(r, A.s, B.s);
      const na = graph.nodes[A.node]!, nb = graph.nodes[B.node]!;
      pts[0] = { ...pts[0]!, x: na.x, z: na.z }; pts[pts.length - 1] = { ...pts[pts.length - 1]!, x: nb.x, z: nb.z };
      na.y = Math.max(na.y, pts[0]!.y); nb.y = Math.max(nb.y, pts[pts.length - 1]!.y);
      const id = graph.edges.length;
      graph.edges.push({ id, a: A.node, b: B.node, cls: r.cls, name: r.name, pts, len: lengths(pts)[pts.length - 1]!, trimA: 0, trimB: 0, level: r.level && ri < arterialCount,
        over: r.over.filter((o) => o.s > A.s - 60 && o.s < B.s + 60).map((o) => ({ s: o.s - A.s, half: o.half })), gaps: r.gaps.filter((g) => g.s1 > A.s && g.s0 < B.s).map((g) => ({ side: g.side, s0: g.s0 - A.s, s1: g.s1 - A.s })) });
      (placed.get(r) ?? placed.set(r, []).get(r)!).push({ id, s0: A.s, s1: B.s });
      na.edges.push(id); nb.edges.push(id);
    }
  });

  for (const q of slips) {
    const h = placed.get(q.road)?.find((e) => q.s >= e.s0 && q.s <= e.s1), v = placed.get(q.svc)?.find((e) => q.ss >= e.s0 && q.ss <= e.s1);
    if (h && v) graph.slips.push({ hw: h.id, hs: q.s - h.s0, svc: v.id, ss: q.ss - v.s0, side: q.side, kind: q.kind, len: q.len, dir: -q.side as 1 | -1, exit: q.exit });
  }
  levelJunctions(graph);
  keepMainComponent(graph);
  for (const rb of ROUNDABOUTS) {
    let best: RoadNode | null = null, bd = 60;
    for (const n of graph.nodes) { const d = Math.hypot(n.x - rb.at[0], n.z - rb.at[1]); if (n.edges.length >= 3 && d < bd) { bd = d; best = n; } }
    if (best) best.roundabout = rb.r;
  }
  // Any road that still ends inside the map gets a turning circle.
  for (const n of graph.nodes) if (n.edges.length === 1 && !n.merge && Math.max(Math.abs(n.x), Math.abs(n.z)) < WORLD.half - 40) { const c = graph.edges[n.edges[0]!]!.cls; n.bulb = c === 'village' ? 6 : c === 'street' ? 7.5 : 10.5; }
  computeTrims(graph);
  return graph;
}

/** Where a road meets one that is still climbing, ramp it up to the same height. */
function levelJunctions(g: RoadGraph): void {
  for (const e of g.edges) {
    const s = lengths(e.pts), total = s[s.length - 1]!, grade = GRADE[e.cls];
    const up = g.nodes[e.a]!.y - e.pts[0]!.y, vp = g.nodes[e.b]!.y - e.pts[e.pts.length - 1]!.y;
    if (up < 0.01 && vp < 0.01) continue;
    e.pts = e.pts.map((p, i) => {
      const add = Math.max(0, up - grade * s[i]!, vp - grade * (total - s[i]!));
      return { ...p, y: p.y + add, e: p.e + add };
    });
  }
}

/** Drops anything that cannot be reached from the national highway. */
function keepMainComponent(g: RoadGraph): void {
  const seen = new Uint8Array(g.nodes.length);
  const start = g.edges.find((e) => e.cls === 'nh')!.a;
  const stack = [start]; seen[start] = 1;
  const visit = (e: number) => { for (const m of [g.edges[e]!.a, g.edges[e]!.b]) if (!seen[m]) { seen[m] = 1; stack.push(m); } };
  while (stack.length) for (const e of g.nodes[stack.pop()!]!.edges) { visit(e); for (const q of g.slips) if (q.hw === e) visit(q.svc); else if (q.svc === e) visit(q.hw); }
  const keep = g.edges.filter((e) => seen[e.a]);
  const nmap = new Map<number, number>();
  const nodes: RoadNode[] = [];
  g.nodes.forEach((n) => { if (seen[n.id] && n.edges.length) { nmap.set(n.id, nodes.length); nodes.push({ ...n, id: nodes.length, edges: [] }); } });
  const emap = new Map(keep.map((e, id) => [e.id, id]));
  g.slips = g.slips.filter((q) => emap.has(q.hw) && emap.has(q.svc)).map((q) => ({ ...q, hw: emap.get(q.hw)!, svc: emap.get(q.svc)! }));
  g.edges = keep.map((e, id) => { const a = nmap.get(e.a)!, b = nmap.get(e.b)!; nodes[a]!.edges.push(id); nodes[b]!.edges.push(id); return { ...e, id, a, b }; });
  g.nodes = nodes;
}

export function edgeDir(g: RoadGraph, e: RoadEdge, node: number): V2 {
  const p = e.a === node ? e.pts : [...e.pts].reverse();
  const q = p[Math.min(2, p.length - 1)]!;
  const l = Math.hypot(q.x - p[0]!.x, q.z - p[0]!.z) || 1;
  void g;
  return { x: (q.x - p[0]!.x) / l, z: (q.z - p[0]!.z) / l };
}

/** How far each carriageway stops short of its junction, so corners do not overlap. */
function computeTrims(g: RoadGraph): void {
  for (const n of g.nodes) {
    const es = n.edges.map((i) => g.edges[i]!);
    if (es.length < 2) { if (n.bulb) { const e = es[0]!; if (e.a === n.id) e.trimA = n.bulb * 0.8; else e.trimB = n.bulb * 0.8; } continue; }
    const dirs = es.map((e) => edgeDir(g, e, n.id));
    es.forEach((e, i) => {
      const R = es.length === 2 ? 0 : Math.min(ROADS[e.cls].corner, Math.max(...es.filter((o) => o !== e).map((o) => ROADS[o.cls].corner)));
      let t = es.length === 2 ? 0.5 : R;
      if (n.roundabout) t = n.roundabout - 2;
      else es.forEach((o, j) => {
        if (i === j) return;
        const dot = dirs[i]!.x * dirs[j]!.x + dirs[i]!.z * dirs[j]!.z, sin = Math.sqrt(Math.max(0, 1 - dot * dot));
        const hi = ROADS[e.cls].half, ho = ROADS[o.cls].half;
        if (sin > 0.25) t = Math.max(t, (ho + hi * Math.max(0, dot)) / sin + R);
        else if (dot > 0) t = Math.max(t, 24);
      });
      t = Math.min(t, e.len * 0.45);
      if (e.a === n.id) e.trimA = Math.max(e.trimA, t); else e.trimB = Math.max(e.trimB, t);
    });
    n.signal = !n.roundabout && es.filter((e) => e.cls === 'main' || e.cls === 'nh').length >= 3;
  }
}

/** The part of an edge that is drawn, with junction ends removed. */
export function trimmed(e: RoadEdge): RoadSample[] {
  const s = lengths(e.pts), total = s[s.length - 1]!;
  const s0 = e.trimA, s1 = total - e.trimB;
  const at = (d: number): RoadSample => {
    const p = pointAt(e.pts, s, d), a = e.pts[p.i]!, b = e.pts[p.i + 1]!;
    return { x: p.x, z: p.z, y: a.y + (b.y - a.y) * p.t, e: a.e + (b.e - a.e) * p.t, deck: p.t < 0.5 ? a.deck : b.deck };
  };
  const out = [at(s0)];
  e.pts.forEach((p, i) => { if (s[i]! > s0 + 1.5 && s[i]! < s1 - 1.5) out.push(p); });
  out.push(at(s1));
  return out;
}

export { resample };
