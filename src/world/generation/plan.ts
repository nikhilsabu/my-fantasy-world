import { DISTRICTS, METRO_LINE, RAIL_MAIN, SITES, type District, type LotStyle } from '../../config/masterplan';
import { ROADS } from '../../config/roadClasses';
import { WORLD } from '../../config/world';
import { buildRiver, riverDist, type RiverField } from '../../infrastructure/waterways/river';
import { buildRoadNetwork, trimmed, type RoadGraph } from '../../infrastructure/roads/network';
import { hash2, hashString, Rng } from '../../utils/rng';
import { clamp, smoothstep } from '../../utils/noise';
import { distToLine, lengths, pointAt, smoothLine, type V2 } from '../../utils/spline';
import { BaseLand } from '../terrain/base';
import { Occupancy, OCC } from './occupancy';

/** A building parcel. Local +z faces the street, x runs along it. */
export interface Lot { x: number; z: number; y: number; yaw: number; w: number; d: number; style: LotStyle; district: string; seed: number; main: boolean }

/** Plain data only, so it crosses the worker boundary. */
export interface WorldPlan {
  seed: string;
  river: RiverField;
  rail: V2[];
  metro: V2[];
  roads: RoadGraph;
  lots: Lot[];
  heightN: number;
  heights: Float32Array;
}

export function districtAt(x: number, z: number): District {
  for (const d of DISTRICTS) for (const r of d.rects) if (x >= r[0] && x < r[2] && z >= r[1] && z < r[3]) return d;
  return DISTRICTS[DISTRICTS.length - 1]!;
}

export function heightAt(p: Pick<WorldPlan, 'heights' | 'heightN'>, x: number, z: number): number {
  const fx = clamp((x + WORLD.half) / WORLD.cell, 0, p.heightN - 1.001), fz = clamp((z + WORLD.half) / WORLD.cell, 0, p.heightN - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * p.heightN + i, h = p.heights;
  return (h[a]! * (1 - u) + h[a + 1]! * u) * (1 - v) + (h[a + p.heightN]! * (1 - u) + h[a + p.heightN + 1]! * u) * v;
}

export const STATION_TRACK_ZONE = { x0: 30, x1: 98, z0: -430, z1: 430 };

export function buildPlan(seed: string, progress: (label: string, f: number) => void = () => {}): { plan: WorldPlan; occ: Occupancy; land: BaseLand } {
  const land = new BaseLand(seed);
  const occ = new Occupancy();

  progress('Filling the river', 0.05);
  const river = buildRiver();
  const rd = (x: number, z: number) => riverDist(river, x, z);
  for (let j = 0; j < occ.n; j++) for (let i = 0; i < occ.n; i++) {
    const x = (i + 0.5) * WORLD.occCell - WORLD.half, z = (j + 0.5) * WORLD.occCell - WORLD.half;
    if (rd(x, z) < 16) occ.data[j * occ.n + i] = OCC.water;
  }

  progress('Laying the railway', 0.2);
  const rail = smoothLine(RAIL_MAIN, 8);
  const metro = smoothLine(METRO_LINE, 8);
  for (const p of rail) occ.disc(p.x, p.z, 11, OCC.rail);
  const T = STATION_TRACK_ZONE;
  occ.rect(T.x0, T.z0, T.x1, T.z1, OCC.rail);
  for (const s of SITES) occ.rect(...s.rect, OCC.site);

  progress('Drawing roads', 0.28);
  const roads = buildRoadNetwork(seed, {
    smooth: (x, z) => land.smooth(x, z),
    river: rd,
    rail,
    blocked: (x, z) => {
      for (const [ox, oz] of [[0, 0], [11, 0], [-11, 0], [0, 11], [0, -11]] as const) { const o = occ.get(x + ox, z + oz); if (o !== 0 && o !== 255) return true; }
      return false;
    },
  });
  // Seat the metro on road medians, easing off where it turns away from them.
  for (const p of metro) {
    let best = 1e9, bx = 0, bz = 0;
    for (const e of roads.edges) if (e.cls === 'main') { const q = distToLine(e.pts, p.x, p.z); if (q.d < best) { const a = e.pts[q.i]!, b = e.pts[q.i + 1]!; best = q.d; bx = a.x + (b.x - a.x) * q.t; bz = a.z + (b.z - a.z) * q.t; } }
    const w = smoothstep(16, 6, best); p.x += (bx - p.x) * w; p.z += (bz - p.z) * w;
  }
  for (const e of roads.edges) {
    const r = ROADS[e.cls].half + ROADS[e.cls].footpath + 0.6;
    const s = lengths(e.pts), total = s[s.length - 1]!;
    for (let d = 0; d <= total; d += 3) { const p = pointAt(e.pts, s, d); occ.disc(p.x, p.z, r, OCC.road, true); }
  }
  for (const n of roads.nodes) if (n.roundabout) occ.disc(n.x, n.z, n.roundabout + 5, OCC.road, true);
  for (const p of metro) occ.disc(p.x, p.z, 6, OCC.metro);

  progress('Shaping the land', 0.5);
  const n = WORLD.size / WORLD.cell + 1;
  const near = new Float32Array(n * n).fill(80);
  const stamp = (x: number, z: number, half: number) => {
    const R = 64 + half, c = WORLD.cell;
    const i0 = Math.max(0, Math.ceil((x - R + WORLD.half) / c)), i1 = Math.min(n - 1, Math.floor((x + R + WORLD.half) / c));
    const j0 = Math.max(0, Math.ceil((z - R + WORLD.half) / c)), j1 = Math.min(n - 1, Math.floor((z + R + WORLD.half) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(i * c - WORLD.half - x, j * c - WORLD.half - z) - half;
      const k = j * n + i;
      if (d < near[k]!) near[k] = d;
    }
  };
  for (const e of roads.edges) for (const p of e.pts) if (!p.deck && p.e < 1) stamp(p.x, p.z, ROADS[e.cls].half + ROADS[e.cls].footpath);
  for (const p of rail) if (rd(p.x, p.z) > 8) stamp(p.x, p.z, 8);
  const flat = [...SITES.map((s) => s.rect), [T.x0, T.z0, T.x1, T.z1] as const];
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i * WORLD.cell - WORLD.half, z = j * WORLD.cell - WORLD.half, k = j * n + i;
    let d = near[k]!;
    for (const r of flat) d = Math.min(d, Math.max(r[0] - x, x - r[2], r[1] - z, z - r[3]));
    const base = land.smooth(x, z);
    let h = base + (d < 78 ? land.relief(x, z) * smoothstep(6, 74, d) : land.relief(x, z));
    const w = rd(x, z);
    if (w < 26) {
      // Muddy shelf at the water line, then a deeper channel.
      const bank = w > 0 ? 0.35 + (h - 0.35) * smoothstep(0, 26, w) ** 0.8 : -0.4 - 4.6 * smoothstep(0, -30, w) + 0.75 * smoothstep(-6, 0, w);
      const keep = w > 0 ? smoothstep(7, 0, d) : 0;
      h = bank + (h - bank) * keep;
    }
    if (d < 2.6) h -= 0.3;
    heights[k] = h;
  }
  const hp = { heights, heightN: n };

  progress('Dividing land into plots', 0.75);
  const lots = buildLots(seed, roads, occ, land, (x, z) => heightAt(hp, x, z));
  return { plan: { seed, river, rail, metro, roads, lots, heightN: n, heights }, occ, land };
}

const SIZE: Record<LotStyle, { w: [number, number]; d: [number, number]; gap: [number, number]; set: [number, number] }> = {
  market: { w: [7, 14], d: [11, 16], gap: [0, 0.4], set: [1.5, 2] },
  commercial: { w: [16, 26], d: [15, 22], gap: [1.5, 5], set: [2.5, 4] },
  office: { w: [26, 42], d: [22, 32], gap: [8, 20], set: [8, 13] },
  apartment: { w: [20, 32], d: [15, 20], gap: [5, 12], set: [5, 9] },
  villa: { w: [16, 22], d: [18, 24], gap: [1, 6], set: [1, 2] },
  kerala: { w: [18, 26], d: [20, 28], gap: [2, 14], set: [1, 3] },
  village: { w: [14, 20], d: [16, 22], gap: [5, 36], set: [1.5, 6] },
  warehouse: { w: [38, 64], d: [34, 52], gap: [8, 20], set: [7, 12] },
  institution: { w: [36, 54], d: [22, 30], gap: [8, 22], set: [7, 12] },
  none: { w: [10, 10], d: [10, 10], gap: [30, 60], set: [2, 2] },
};

/** Walks both sides of every road and claims plots that front onto it. */
function buildLots(seed: string, g: RoadGraph, occ: Occupancy, land: BaseLand, ground: (x: number, z: number) => number): Lot[] {
  const lots: Lot[] = [];
  const rank = { nh: 0, main: 1, city: 2, street: 3, village: 4 } as const;
  const order = [...g.edges].sort((a, b) => rank[a.cls] - rank[b.cls] || a.id - b.id);
  const sd = hashString(seed + ':lots');
  for (const e of order) {
    const spec = ROADS[e.cls], pts = trimmed(e), s = lengths(pts), total = s[s.length - 1]!;
    for (const side of [-1, 1] as const) {
      const rng = new Rng((sd ^ Math.imul(e.id * 2 + (side > 0 ? 1 : 0) + 1, 2654435761)) >>> 0);
      let at = 3 + rng.range(0, 4), retry = true, force: LotStyle | null = null;
      while (at < total - 6) {
        const p0 = pointAt(pts, s, at);
        const dist = districtAt(p0.x - p0.dz * side * 20, p0.z + p0.dx * side * 20);
        const main = e.cls === 'main' || e.cls === 'nh' || (e.cls === 'city' && dist.id !== 'village');
        let style = force ?? rng.weighted(main ? dist.front : dist.back);
        force = null;
        const S = SIZE[style];
        const w = rng.range(...S.w), d = rng.range(...S.d), gap = rng.range(...S.gap);
        if (style === 'none') { at += w + gap; continue; }
        if (at + w > total + 4) { if (w > 20 && total - at > 9 && main) style = 'market'; else break; }
        const ww = style === 'market' && w > 14 ? Math.min(12, total - at) : w;
        const p = pointAt(pts, s, Math.min(total, at + ww / 2));
        const a = pts[p.i]!, elev = a.e + (pts[p.i + 1]!.e - a.e) * p.t;
        const nx = -p.dz * side, nz = p.dx * side;
        // Next to a ramp, stay clear of the retaining wall and leave a service strip.
        const off = spec.half + spec.footpath + rng.range(...S.set) + d / 2 + (elev > 0.6 ? 7 : 0) + (e.cls === 'nh' ? 5 : 0);
        const x = p.x + nx * off, z = p.z + nz * off, yaw = Math.atan2(-nx, -nz);
        if (!a.deck && Math.abs(x) < WORLD.half - 30 && Math.abs(z) < WORLD.half - 30 && occ.obb(x, z, yaw, ww + (style === 'market' ? 0 : 0.6), d + 0.2)) {
          const cs = Math.cos(yaw), sn = Math.sin(yaw);
          let lo = 1e9, hi = -1e9;
          for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) { const h = ground(x + u * ww * cs + v * d * sn, z - u * ww * sn + v * d * cs); lo = Math.min(lo, h); hi = Math.max(hi, h); }
          if (hi - lo < 1.6 && lo > 1.2) {
            occ.obb(x, z, yaw, ww, d, OCC.lot);
            lots.push({ x, z, y: hi, yaw, w: ww, d, style, district: dist.id, seed: Math.floor(hash2(Math.round(x * 10), Math.round(z * 10), sd) * 2 ** 31), main });
            at += ww + gap;
            continue;
          }
        }
        // A large plot that does not fit leaves room for a smaller one on busy streets.
        if (retry && (style === 'commercial' || style === 'office' || style === 'apartment')) { retry = false; force = main || dist.id === 'commercial' ? 'market' : 'kerala'; continue; }
        retry = true; at += 3.5;
      }
    }
  }
  void land;
  return clearOfRoads(lots, g);
}

/** The occupancy grid has 2 m cells, so a plot corner can still graze a curve. This check is exact. */
function clearOfRoads(lots: Lot[], g: RoadGraph): Lot[] {
  const cell = (v: number) => Math.floor(v / 64), hash = new Map<string, Lot[]>(), hit = new Set<Lot>();
  for (const l of lots) { const k = `${cell(l.x)},${cell(l.z)}`; (hash.get(k) ?? hash.set(k, []).get(k)!).push(l); }
  for (const e of g.edges) {
    const clear = ROADS[e.cls].half + ROADS[e.cls].footpath * 0.8;
    for (const p of e.pts) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const l of hash.get(`${cell(p.x) + a},${cell(p.z) + b}`) ?? []) {
      const dx = p.x - l.x, dz = p.z - l.z, c = Math.cos(l.yaw), s = Math.sin(l.yaw);
      if (Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - l.w / 2), Math.max(0, Math.abs(dx * s + dz * c) - l.d / 2)) < clear) hit.add(l);
    }
  }
  return lots.filter((l) => !hit.has(l));
}
