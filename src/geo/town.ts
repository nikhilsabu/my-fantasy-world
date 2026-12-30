import { GEO_BASE, unpack } from './data';
import type { Ground } from './ground';

/** One building as tools/geo/town.py writes it. Lengths in centimetres. */
export interface RawBuilding { o: string; k: number; f: number; e: 0 | 1 | 2; v: 0 | 1; h: number; y: number; b: number; d: number; r: 0 | 1; c: number; w?: [number, number]; p: number[]; s: number[] }
export interface Landmark { name: string; ml: string | null; kind: 'worship' | 'transport' | 'civic' | 'care' | 'learning' | 'trade' | 'open'; text: string; x: number; y: number; z: number; osm: string; b?: number; source?: string }
export interface TownFile { kinds: Kind[]; fh: number[]; text: [string, string][]; landmarks: Landmark[]; plants: string[]; cells: number[]; land: number; report: Record<string, unknown>; buildings: RawBuilding[] }
export type Kind = 'house' | 'shops' | 'flats' | 'hotel' | 'hospital' | 'school' | 'civic' | 'hall' | 'shed' | 'station' | 'market' | 'church' | 'temple' | 'mosque' | 'monument';
export interface Building {
  id: number; osm: string; kind: Kind; floors: number; fh: number;
  /** 0 mapped outline, 1 place on the map but outline estimated, 2 estimated home */
  sure: 0 | 1 | 2; floorsKnown: boolean; seed: number; y: number; bottom: number; front: number; square: boolean;
  /** free ground in front, metres */
  clear: number; plot?: [front: number, side: number]; ring: [number, number][]; signs: [string, string][]; top: number; x: number; z: number; box: [number, number, number, number];
}
export const LAND = { farmland: 1, orchard: 2, wood: 3, scrub: 4, wetland: 5, grass: 6, sport: 7, park: 8, quarry: 9, industrial: 10, residential: 11, commercial: 12, worship: 13, paddy: 21, pineapple: 22, rubber: 23, banana: 24, yard: 30, paved: 31 } as const;
const SIZE = 6000, CELL = 50, N = SIZE / CELL;

export class Town {
  buildings: Building[]; landmarks: Landmark[]; private grid: Building[][] = Array.from({ length: N * N }, () => []);
  /** One byte per 2 m: what grows or stands there */
  constructor(public file: TownFile, public land: Uint8Array, public plants: { n: number; x: Uint16Array; z: Uint16Array; kind: Uint8Array; scale: Uint8Array }) {
    this.landmarks = file.landmarks;
    this.buildings = file.buildings.map((r, id) => {
      const ring: [number, number][] = []; for (let i = 0; i < r.p.length; i += 2) ring.push([r.p[i] / 100, r.p[i + 1] / 100]); const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]), kind = file.kinds[r.k], fh = file.fh[r.k];
      const b: Building = { id, osm: r.o, kind, floors: r.f, fh, sure: r.e, floorsKnown: !!r.v, seed: r.h, y: r.y / 100, bottom: r.b / 100, front: r.d, square: !!r.r, clear: r.c / 10, plot: r.w && [r.w[0] / 10, r.w[1] / 10], ring, signs: r.s.map((i) => file.text[i]), top: r.y / 100 + r.f * fh, x: xs.reduce((a, v) => a + v, 0) / xs.length, z: zs.reduce((a, v) => a + v, 0) / zs.length, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
      this.cells(b.box, (c) => this.grid[c].push(b)); return b;
    });
  }
  private cells([x0, z0, x1, z1]: number[], f: (c: number) => void) { const q = (v: number) => Math.min(N - 1, Math.max(0, Math.floor((v + SIZE / 2) / CELL))); for (let r = q(z0); r <= q(z1); r++) for (let c = q(x0); c <= q(x1); c++) f(r * N + c); }
  /** The building at a point, or within `margin` of it. */
  at(x: number, z: number, margin = 0): Building | null {
    let hit: Building | null = null; this.cells([x, z, x, z], (c) => { for (const b of this.grid[c]) { const [x0, z0, x1, z1] = b.box; if (x < x0 - margin || x > x1 + margin || z < z0 - margin || z > z1 + margin) continue; if (inside(b.ring, x, z) || (margin && edge(b.ring, x, z) < margin)) { hit = b; return; } } }); return hit;
  }
  near(x: number, z: number, r: number): Building[] { const s = new Set<Building>(); this.cells([x - r, z - r, x + r, z + r], (c) => this.grid[c].forEach((b) => s.add(b))); return [...s]; }
  landAt(x: number, z: number): number { const n = this.file.land, c = Math.floor((x + SIZE / 2) / SIZE * n), r = Math.floor((z + SIZE / 2) / SIZE * n); return c < 0 || r < 0 || c >= n || r >= n ? 0 : this.land[r * n + c]; }
  /** First building that a ray meets, with the distance to it. */
  ray(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, reach: number): { b: Building; t: number } | null {
    let best: { b: Building; t: number } | null = null;
    for (const b of this.buildings) {
      const [x0, z0, x1, z1] = b.box, top = b.top + 1.2; let a = 0, e = best?.t ?? reach;
      for (const [p, q, lo, hi] of [[o.x, d.x, x0, x1], [o.y, d.y, b.bottom, top], [o.z, d.z, z0, z1]]) { if (Math.abs(q) < 1e-9) { if (p < lo || p > hi) { e = -1; break; } continue; } const u = (lo - p) / q, v = (hi - p) / q; a = Math.max(a, Math.min(u, v)); e = Math.min(e, Math.max(u, v)); }
      if (a >= e) continue;
      for (let t = a; t <= e; t += .25) if (inside(b.ring, o.x + d.x * t, o.z + d.z * t)) { best = { b, t }; break; }
    }
    return best;
  }
}
export function inside(ring: [number, number][], x: number, z: number): boolean { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [p, q] = ring[j]; if ((b > z) !== (q > z) && x < (p - a) * (z - b) / (q - b) + a) c = !c; } return c; }
export function edge(ring: [number, number][], x: number, z: number): number { let d = Infinity; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[j], u = ring[i][0] - a, v = ring[i][1] - b, t = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(x - a - u * t, z - b - v * t)); } return d; }

export function readPlants(buf: ArrayBuffer) { const n = buf.byteLength / 6; return { n, x: new Uint16Array(buf, 0, n), z: new Uint16Array(buf, n * 2, n), kind: new Uint8Array(buf, n * 4, n), scale: new Uint8Array(buf, n * 5, n) }; }
export async function loadTown(tick: () => void): Promise<Town> {
  const t = <T,>(p: Promise<T>) => p.then((v) => { tick(); return v; });
  const [file, land, plants] = await Promise.all([t(fetch(GEO_BASE + 'town.json').then((r) => { if (!r.ok) throw new Error(`town.json: ${r.status}`); return r.json() as Promise<TownFile>; })), t(unpack(GEO_BASE + 'land.bin')), t(unpack(GEO_BASE + 'plants.bin'))]);
  return new Town(file, new Uint8Array(land), readPlants(plants));
}

/** Shortest way along the mapped roads. Points that roads share are the junctions. */
export class Routes {
  private at = new Map<string, number>(); private pos: [number, number, number][] = []; private next: [number, number, number][][] = [];
  constructor(ground: Ground) {
    const node = (p: number[], i: number) => { const k = `${p[i]},${p[i + 1]}`; let n = this.at.get(k); if (n === undefined) { this.at.set(k, n = this.pos.length); this.pos.push([p[i] / 100, p[i + 2] / 100, p[i + 1] / 100]); this.next.push([]); } return n; };
    for (const r of ground.roads()) { if (r.tunnel || r.k < 0) continue; for (let i = 0; i + 5 < r.p.length; i += 3) { const a = node(r.p, i), b = node(r.p, i + 3), [p, q] = [this.pos[a], this.pos[b]], l = Math.hypot(p[0] - q[0], p[2] - q[2]), cost = l * (r.k < 1 ? 1.6 : r.k < 2 ? 1.2 : 1); this.next[a].push([b, l, cost]); if (!(r.oneway && r.k >= 3)) this.next[b].push([a, l, cost]); } }
  }
  private nearest(x: number, z: number) { let b = 0, d = Infinity; this.pos.forEach((p, i) => { const e = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (e < d && this.next[i].length) { d = e; b = i; } }); return b; }
  find(from: [number, number], to: [number, number]): { points: [number, number, number][]; length: number } | null {
    const a = this.nearest(...from), z = this.nearest(...to), dist = new Float64Array(this.pos.length).fill(Infinity), prev = new Int32Array(this.pos.length).fill(-1), len = new Float64Array(this.pos.length), heap: [number, number][] = [[0, a]]; dist[a] = 0;
    const push = (v: [number, number]) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return t; };
    while (heap.length) { const [d, n] = pop(); if (n === z) break; if (d > dist[n]) continue; for (const [m, l, c] of this.next[n]) if (d + c < dist[m]) { dist[m] = d + c; prev[m] = n; len[m] = len[n] + l; push([d + c, m]); } }
    if (dist[z] === Infinity) return null; const points: [number, number, number][] = []; for (let n = z; n >= 0; n = prev[n]) points.push(this.pos[n]); return { points: points.reverse(), length: len[z] };
  }
}
