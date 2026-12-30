import { ARTERIALS, DISTRICTS, ROUNDABOUTS, type NamedRoad, type Rect } from '../../config/masterplan';
import { ROADS, type RoadClass } from '../../config/roadClasses';
import { WORLD } from '../../config/world';
import { distToLine, lengths, pointAt, resample, smoothLine, type V2 } from '../../utils/spline';
import { Rng } from '../../utils/rng';

/** A sampled point on a road. `e` is height above the natural ground line. */
export interface RoadSample { x: number; z: number; y: number; e: number; deck: boolean }
export interface RoadEdge { id: number; a: number; b: number; cls: RoadClass; name: string; pts: RoadSample[]; len: number; trimA: number; trimB: number; level: boolean }
export interface RoadNode { id: number; x: number; z: number; y: number; edges: number[]; roundabout: number; signal: boolean }
export interface RoadGraph { nodes: RoadNode[]; edges: RoadEdge[] }

interface Road { id: string; name: string; cls: RoadClass; line: V2[]; s: Float64Array; e: Float64Array; level: boolean; nodes: { s: number; node: number }[] }
interface Crossing { road: Road; s: number; other: Road; so: number; angle: number }

export interface NetworkContext {
  smooth(x: number, z: number): number;
  river(x: number, z: number): number;
  rail: V2[];
  /** Land where no ordinary street may run. */
  blocked(x: number, z: number): boolean;
}

const RAIL_CLEAR = 8.6, DECK_MIN = 8.6;
const GRADE: Record<RoadClass, number> = { nh: 0.045, main: 0.062, city: 0.066, street: 0.08, village: 0.08 };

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
  ({ id, name, cls, line, s: lengths(line), e: new Float64Array(line.length), level, nodes: [] });

const elevAt = (r: Road, s: number) => { const p = pointAt(r.line, r.s, s); return r.e[p.i]! + (r.e[p.i + 1]! - r.e[p.i]!) * p.t; };

/** Raises a road over the railway and the river with graded approaches. */
function profile(road: Road, ctx: NetworkContext, railRoad: Road): void {
  const need: { s: number; half: number; y: number }[] = [];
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

  // 1. Named corridors. Every crossing at grade becomes a junction.
  for (const a of ARTERIALS as NamedRoad[]) {
    const r = makeRoad(a.id, a.name, a.cls, smoothLine(a.pts, 8), a.level);
    profile(r, ctx, railRoad);
    roads.push(r);
  }
  for (const r of roads) for (const end of [0, 1] as const) {
    const p = r.line[end ? r.line.length - 1 : 0]!;
    if (Math.max(Math.abs(p.x), Math.abs(p.z)) > WORLD.half - 20) continue;
    let best: { o: Road; d: number; s: number } | null = null;
    for (const o of roads) if (o !== r) {
      const q = distToLine(o.line, p.x, p.z);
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
  for (let i = 0; i < roads.length; i++) for (let j = i + 1; j < roads.length; j++) for (const c of crossings(roads[i]!, roads[j]!)) {
    if (Math.abs(elevAt(c.road, c.s) - elevAt(c.other, c.so)) > 5) continue;
    const n1 = nearNode(c.road, c.s, 24), n2 = nearNode(c.other, c.so, 24);
    if (n1 && n2) continue;
    const p = pointAt(c.road.line, c.road.s, c.s);
    const id = n1?.node ?? n2?.node ?? addNode(p.x, p.z);
    if (!n1) c.road.nodes.push({ s: c.s, node: id });
    if (!n2) c.other.nodes.push({ s: c.so, node: id });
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
      if (elevAt(c.other, c.so) > 0.9 || c.angle < 0.75) return false;
      const end = c.other.s[c.other.s.length - 1]!;
      if (c.so < 30 || c.so > end - 30) return false;
      return !c.other.nodes.some((n) => Math.abs(n.s - c.so) < 42);
    };
    const under = (c: Crossing) => elevAt(c.other, c.so) > 7;
    const stops = [{ s: 0, c: null as Crossing | null }, ...hits.filter((h) => !under(h)).map((c) => ({ s: c.s, c })), { s: total, c: null }];
    const accepted: { s0: number; s1: number; c0: Crossing | null; c1: Crossing | null }[] = [];
    for (let k = 0; k < stops.length - 1; k++) {
      const A = stops[k]!, B = stops[k + 1]!;
      const ga = A.c && good(A.c), gb = B.c && good(B.c);
      if (!ga && !gb) continue;
      let s0 = A.s, s1 = B.s;
      if (s1 - s0 < 46) continue;
      if (!ga) s0 += 26;
      if (!gb) s1 -= 26;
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

  // 3. Split roads into graph edges.
  const graph: RoadGraph = { nodes: nodes.map((p, id) => ({ id, x: p.x, z: p.z, y: ctx.smooth(p.x, p.z), edges: [], roundabout: 0, signal: false })), edges: [] };
  const cutLine = (r: Road, s0: number, s1: number): RoadSample[] => {
    const n = Math.max(1, Math.round((s1 - s0) / 8));
    return Array.from({ length: n + 1 }, (_, i) => {
      const p = pointAt(r.line, r.s, s0 + ((s1 - s0) * i) / n);
      const e = r.e[p.i]! + (r.e[p.i + 1]! - r.e[p.i]!) * p.t;
      return { x: p.x, z: p.z, y: ctx.smooth(p.x, p.z) + e, e, deck: ctx.river(p.x, p.z) < 7 };
    });
  };
  roads.forEach((r, ri) => {
    r.nodes.sort((a, b) => a.s - b.s);
    const total = r.s[r.s.length - 1]!;
    if (!r.nodes.length || r.nodes[0]!.s > 12) { const p = r.line[0]!; r.nodes.unshift({ s: 0, node: graph.nodes.push({ id: graph.nodes.length, x: p.x, z: p.z, y: ctx.smooth(p.x, p.z), edges: [], roundabout: 0, signal: false }) - 1 }); }
    if (r.nodes[r.nodes.length - 1]!.s < total - 12) { const p = r.line[r.line.length - 1]!; r.nodes.push({ s: total, node: graph.nodes.push({ id: graph.nodes.length, x: p.x, z: p.z, y: ctx.smooth(p.x, p.z), edges: [], roundabout: 0, signal: false }) - 1 }); }
    for (let i = 0; i < r.nodes.length - 1; i++) {
      const A = r.nodes[i]!, B = r.nodes[i + 1]!;
      if (A.node === B.node || B.s - A.s < 4) continue;
      const pts = cutLine(r, A.s, B.s);
      const na = graph.nodes[A.node]!, nb = graph.nodes[B.node]!;
      pts[0] = { ...pts[0]!, x: na.x, z: na.z }; pts[pts.length - 1] = { ...pts[pts.length - 1]!, x: nb.x, z: nb.z };
      na.y = Math.max(na.y, pts[0]!.y); nb.y = Math.max(nb.y, pts[pts.length - 1]!.y);
      const id = graph.edges.length;
      graph.edges.push({ id, a: A.node, b: B.node, cls: r.cls, name: r.name, pts, len: lengths(pts)[pts.length - 1]!, trimA: 0, trimB: 0, level: r.level && ri < arterialCount });
      na.edges.push(id); nb.edges.push(id);
    }
  });

  levelJunctions(graph);
  keepMainComponent(graph);
  for (const rb of ROUNDABOUTS) {
    let best: RoadNode | null = null, bd = 60;
    for (const n of graph.nodes) { const d = Math.hypot(n.x - rb.at[0], n.z - rb.at[1]); if (n.edges.length >= 3 && d < bd) { bd = d; best = n; } }
    if (best) best.roundabout = rb.r;
  }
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
  while (stack.length) { const n = g.nodes[stack.pop()!]!; for (const e of n.edges) for (const m of [g.edges[e]!.a, g.edges[e]!.b]) if (!seen[m]) { seen[m] = 1; stack.push(m); } }
  const keep = g.edges.filter((e) => seen[e.a]);
  const nmap = new Map<number, number>();
  const nodes: RoadNode[] = [];
  g.nodes.forEach((n) => { if (seen[n.id] && n.edges.length) { nmap.set(n.id, nodes.length); nodes.push({ ...n, id: nodes.length, edges: [] }); } });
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
    if (es.length < 2) continue;
    const dirs = es.map((e) => edgeDir(g, e, n.id));
    es.forEach((e, i) => {
      let t = es.length === 2 ? 0.5 : 3;
      if (n.roundabout) t = n.roundabout - 2;
      else es.forEach((o, j) => {
        if (i === j) return;
        const dot = dirs[i]!.x * dirs[j]!.x + dirs[i]!.z * dirs[j]!.z, sin = Math.sqrt(Math.max(0, 1 - dot * dot));
        const hi = ROADS[e.cls].half, ho = ROADS[o.cls].half;
        if (sin > 0.25) t = Math.max(t, (ho + hi * Math.max(0, dot)) / sin + 3.5);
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
