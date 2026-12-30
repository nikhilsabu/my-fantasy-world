import { ROADS } from '../../config/roadClasses';
import { lengths, pointAt, type V2 } from '../../utils/spline';
import { trimmed, type RoadGraph } from './network';

/**
 * Lane-level navigation for the traffic that arrives in Phase 8. India drives
 * on the left. Lane 0 is the kerb lane; higher numbers lie nearer the median.
 */
export interface Lane {
  id: number; edge: number;
  /** +1 runs from node a to node b, -1 runs back. */
  dir: 1 | -1; index: number; speed: number; width: number; length: number;
  pts: { x: number; y: number; z: number }[];
  from: number; to: number; next: number[];
  /** Lane beside this one going the same way, or -1. */
  left: number; right: number;
  /** Metres from the end where vehicles wait, and the signal that controls them. */
  stop: number; signal: { group: 0 | 1; offset: number } | null;
}
export interface Connector { id: number; from: number; to: number; turn: 'left' | 'right' | 'straight' | 'uturn' | 'merge' | 'diverge'; pts: { x: number; y: number; z: number }[]; node: number }
export interface LaneGraph { lanes: Lane[]; connectors: Connector[] }

/** Which signal group an approach belongs to: roads roughly in line share one. */
export function signalGroup(g: RoadGraph, node: number, edge: number): { group: 0 | 1; offset: number } {
  const n = g.nodes[node]!, ang = (id: number) => { const e = g.edges[id]!, p = e.a === node ? e.pts : [...e.pts].reverse(), q = p[Math.min(2, p.length - 1)]!; return Math.atan2(q.z - p[0]!.z, q.x - p[0]!.x); };
  const main = [...n.edges].sort((a, b) => ROADS[g.edges[b]!.cls].half - ROADS[g.edges[a]!.cls].half || a - b)[0]!, d = Math.abs(Math.cos(ang(edge) - ang(main)));
  return { group: d > 0.7 ? 0 : 1, offset: (node * 13) % 44 };
}

/** How a lane that arrives along u leaves along v. */
const turnOf = (u: V2, v: V2, arms: number): 'left' | 'right' | 'straight' => (u.x * v.x + u.z * v.z > 0.75 || arms === 2 ? 'straight' : u.x * v.z - u.z * v.x < 0 ? 'left' : 'right');

/** The ways out for traffic that reaches a junction along one road: 1 left, 2 straight on, 4 right. Drawn on the road as lane arrows. */
export function turnsAt(g: RoadGraph, node: number, edge: number): number {
  const n = g.nodes[node]!; if (n.edges.length < 3) return 0;
  const away = (id: number) => { const e = g.edges[id]!, p = trimmed(e); return e.a === node ? unit(p[0]!, p[1]!) : unit(p[p.length - 1]!, p[p.length - 2]!); }, o = away(edge), u = { x: -o.x, z: -o.z };
  let m = 0; for (const id of n.edges) if (id !== edge) m |= { left: 1, straight: 2, right: 4 }[turnOf(u, away(id), n.edges.length)];
  return m;
}

export function buildLaneGraph(g: RoadGraph): LaneGraph {
  const lanes: Lane[] = [], connectors: Connector[] = [], out = new Map<string, Lane[]>(), into = new Map<string, Lane[]>(), byEdge = new Map<string, Lane[]>();
  for (const e of g.edges) {
    const spec = ROADS[e.cls], pts = trimmed(e);
    for (const dir of [1, -1] as const) {
      // The highway is one line in the graph but its carriageways run opposite ways.
      const set: Lane[] = [];
      for (let k = 0; k < spec.lanes; k++) {
        const off = -(spec.median / 2 + (spec.lanes - k - 0.5) * spec.lane), line = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: p.x - ((b.z - a.z) / l) * off * dir, y: p.y + 0.07, z: p.z + ((b.x - a.x) / l) * off * dir }; });
        if (dir < 0) line.reverse();
        const s = lengths(line), from = dir > 0 ? e.a : e.b, to = dir > 0 ? e.b : e.a, n = g.nodes[to]!;
        const lane: Lane = { id: lanes.length, edge: e.id, dir, index: k, speed: spec.speed, width: spec.lane, length: s[s.length - 1]!, pts: line, from, to, next: [], left: -1, right: -1, stop: n.edges.length > 2 ? 5.6 : 0, signal: n.signal ? signalGroup(g, to, e.id) : null };
        lanes.push(lane); set.push(lane);
      }
      set.forEach((l, i) => { l.left = set[i - 1]?.id ?? -1; l.right = set[i + 1]?.id ?? -1; });
      const add = (m: Map<string, Lane[]>, k: string) => m.set(k, [...(m.get(k) ?? []), ...set]);
      add(into, `${set[0]!.to}`); add(out, `${set[0]!.from}`); byEdge.set(`${e.id}:${dir}`, set);
    }
  }
  const join = (a: Lane, b: Lane, turn: Connector['turn'], node: number, A = a.pts[a.pts.length - 1]!, B = b.pts[0]!) => {
    const p = a.pts, q = b.pts, u = unit(p[p.length - 2]!, p[p.length - 1]!), v = unit(q[0]!, q[1]!), d = Math.hypot(B.x - A.x, B.z - A.z), k = d * 0.4, line = Array.from({ length: 7 }, (_, i) => { const t = i / 6, w0 = (1 - t) ** 3, w1 = 3 * t * (1 - t) ** 2, w2 = 3 * t * t * (1 - t), w3 = t ** 3; return { x: w0 * A.x + w1 * (A.x + u.x * k) + w2 * (B.x - v.x * k) + w3 * B.x, y: A.y + (B.y - A.y) * t, z: w0 * A.z + w1 * (A.z + u.z * k) + w2 * (B.z - v.z * k) + w3 * B.z }; });
    a.next.push(b.id); connectors.push({ id: connectors.length, from: a.id, to: b.id, turn, pts: line, node });
  };
  for (const n of g.nodes) {
    const ins = into.get(`${n.id}`) ?? [], outs = out.get(`${n.id}`) ?? [];
    for (const a of ins) {
      const last = n.edges.length < 2, laneCount = ROADS[g.edges[a.edge]!.cls].lanes;
      for (const b of outs) {
        if ((b.edge === a.edge) !== last) continue;
        const u = unit(a.pts[a.pts.length - 2]!, a.pts[a.pts.length - 1]!), v = unit(b.pts[0]!, b.pts[1]!), bl = ROADS[g.edges[b.edge]!.cls].lanes;
        const turn: Connector['turn'] = last ? 'uturn' : turnOf(u, v, n.edges.length);
        // Turn left from the kerb lane and right from the lane beside the median.
        const ok = turn === 'straight' ? b.index === Math.min(a.index, bl - 1) || (a.index === laneCount - 1 && b.index > a.index) : turn === 'left' ? a.index === 0 && b.index === 0 : turn === 'right' ? a.index === laneCount - 1 && b.index === bl - 1 : true;
        if (ok) join(a, b, turn, n.id);
      }
    }
  }
  // Slip roads join the kerb lane of the highway to the near lane of the service road.
  for (const q of g.slips) {
    const dir = q.dir, hw = byEdge.get(`${q.hw}:${dir}`)?.[0], sv = byEdge.get(`${q.svc}:${sameWay(g, q.hw, q.svc, q.hs) ? dir : -dir}`)?.[0];
    if (!hw || !sv) continue;
    const mid = (l: Lane, x: { x: number; z: number }, k: number) => { const s = lengths(l.pts), i = l.pts.reduce((b, p, j) => (Math.hypot(p.x - x.x, p.z - x.z) < Math.hypot(l.pts[b]!.x - x.x, l.pts[b]!.z - x.z) ? j : b), 0), p = pointAt(l.pts, s, Math.max(0, Math.min(l.length, s[i]! + k))), a = l.pts[p.i]!; return { x: p.x, y: a.y, z: p.z }; };
    const e = g.edges[q.hw]!, s = lengths(e.pts), at = pointAt(e.pts, s, q.hs);
    if (q.exit) join(hw, sv, 'diverge', -1, mid(hw, at, -q.len / 2), mid(sv, at, q.len / 2)); else join(sv, hw, 'merge', -1, mid(sv, at, -q.len / 2), mid(hw, at, q.len / 2));
  }
  return { lanes, connectors };
}
const unit = (a: V2, b: V2): V2 => { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
function sameWay(g: RoadGraph, a: number, b: number, s: number): boolean {
  const e = g.edges[a]!, p = pointAt(e.pts, lengths(e.pts), s), q = g.edges[b]!.pts, u = unit(q[0]!, q[q.length - 1]!);
  return p.dx * u.x + p.dz * u.z > 0;
}
