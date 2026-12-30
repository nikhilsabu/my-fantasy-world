import { ARCH_SIZE, type Arch, BIG_SHOP_MIX, HOME_DISTRICT, HOME_MIX, type HomeKind, LOT_SIZE, SHOP_MIX, type ShopKind } from '../../config/buildings';
import { CLAIMS, DISTRICTS, METRO_LINE, POCKETS, PROMENADE, RAIL_MAIN, SITES, type District, type LotStyle } from '../../config/masterplan';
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
export interface Lot { x: number; z: number; y: number; yaw: number; w: number; d: number; style: LotStyle; district: string; seed: number; main: boolean;
  /** Archetype or trade, chosen so that neighbours differ. */ arch: Arch;
  /** Distance from the plot front to the road edge, and the road's height there. */ set: number; ry: number; /** Footpath width between the plot and the kerb. */ fp: number }
/** Paved approach from a landmark's gate to the road. */
export interface Drive { site: string; x0: number; z0: number; x1: number; z1: number; w: number }

/** Plain data only, so it crosses the worker boundary. */
export interface WorldPlan {
  seed: string;
  river: RiverField;
  rail: V2[];
  metro: V2[];
  roads: RoadGraph;
  lots: Lot[];
  drives: Drive[];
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
      for (const [ox, oz] of [[0, 0], [11, 0], [-11, 0], [0, 11], [0, -11], [8, 8], [-8, 8], [8, -8], [-8, -8]] as const) { const o = occ.get(x + ox, z + oz); if (o !== 0 && o !== 255) return true; }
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
  for (const n of roads.nodes) if (n.bulb) occ.disc(n.x, n.z, n.bulb + 2, OCC.road, true);
  for (const p of metro) occ.disc(p.x, p.z, 6, OCC.metro);
  const drives = buildDrives(roads);
  for (const q of drives) { const l = Math.hypot(q.x1 - q.x0, q.z1 - q.z0), n = Math.ceil(l / 3); for (let i = 0; i <= n; i++) occ.disc(q.x0 + ((q.x1 - q.x0) * i) / n, q.z0 + ((q.z1 - q.z0) * i) / n, q.w / 2 + 1.5, OCC.site); }
  const mid = (x: number) => riverMid(river, x), quay = (x: number, z: number) => x > PROMENADE.x0 && x < PROMENADE.x1 && z < mid(x);
  for (let j = 0; j < occ.n; j++) for (let i = 0; i < occ.n; i++) {
    const x = (i + 0.5) * WORLD.occCell - WORLD.half, z = (j + 0.5) * WORLD.occCell - WORLD.half, k = j * occ.n + i;
    if (x < PROMENADE.x0 - 4 || x > PROMENADE.x1 + 4 || occ.data[k] === OCC.road) continue;
    if ((z < mid(x) && rd(x, z) < 32 && rd(x, z) > -4) || (Math.abs(x - PROMENADE.bridge) < 9 && Math.abs(z - mid(x)) < 130)) occ.data[k] = OCC.site;
  }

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
    // The promenade sits on fill behind a quay wall.
    if (w > 1 && w < 46 && quay(x, z)) h = w < PROMENADE.back + 1 ? Math.min(h, PROMENADE.deck - 0.5) : PROMENADE.deck - 0.12 + (h - PROMENADE.deck + 0.12) * smoothstep(PROMENADE.back + 1, 46, w);
    if (d < 2.6) h -= 0.3;
    heights[k] = h;
  }
  const hp = { heights, heightN: n };

  progress('Dividing land into plots', 0.75);
  const lots = buildLots(seed, roads, occ, rd, (x, z) => heightAt(hp, x, z));
  return { plan: { seed, river, rail, metro, roads, lots, drives, heightN: n, heights }, occ, land };
}

/** River centre as a function of x; the river never doubles back. */
export function riverMid(r: RiverField, x: number): number {
  const l = r.line;
  for (let i = 0; i < l.length - 1; i++) { const a = l[i]!, b = l[i + 1]!; if (x <= a.x && x >= b.x) return a.z + (b.z - a.z) * ((a.x - x) / (a.x - b.x || 1)); }
  return 1e9;
}

/** Links each landmark's gate to the nearest road, so nothing is cut off behind other plots. */
function buildDrives(g: RoadGraph): Drive[] {
  const out: Drive[] = [];
  for (const s of SITES) {
    const [x0, z0, x1, z1] = s.rect, gx = s.face === 'e' ? x1 : s.face === 'w' ? x0 : (x0 + x1) / 2, gz = s.face === 's' ? z1 : s.face === 'n' ? z0 : (z0 + z1) / 2;
    if (s.kind === 'railway-station' || s.kind === 'bus-terminal' || s.kind === 'airport') continue;
    let best = 1e9, bx = 0, bz = 0;
    for (const e of g.edges) { if (e.cls === 'nh' || Math.min(Math.hypot(e.pts[0]!.x - gx, e.pts[0]!.z - gz), Math.hypot(e.pts[e.pts.length - 1]!.x - gx, e.pts[e.pts.length - 1]!.z - gz)) > e.len + 80) continue; const q = distToLine(e.pts, gx, gz), a = e.pts[q.i]!, b = e.pts[q.i + 1]!, d = q.d - ROADS[e.cls].half; if (d < best && a.e < 0.5) { best = d; const x = a.x + (b.x - a.x) * q.t, z = a.z + (b.z - a.z) * q.t, l = q.d || 1; bx = x + ((gx - x) / l) * (ROADS[e.cls].half - 0.1); bz = z + ((gz - z) / l) * (ROADS[e.cls].half - 0.1); } }
    if (best < 90) out.push({ site: s.id, x0: gx, z0: gz, x1: bx, z1: bz, w: s.kind === 'park' ? 9 : 7 });
  }
  return out;
}

const pickArch = (rng: Rng, mix: Partial<Record<string, number>>, avoid: Arch[]): Arch => {
  const m = Object.fromEntries(Object.entries(mix).filter(([k]) => !avoid.includes(k as Arch)));
  return rng.weighted(Object.keys(m).length ? m : mix) as Arch;
};

/** Walks both sides of every road and claims plots that front onto it. */
function buildLots(seed: string, g: RoadGraph, occ: Occupancy, river: (x: number, z: number) => number, ground: (x: number, z: number) => number): Lot[] {
  const lots: Lot[] = [];
  const rank = { nh: 0, main: 1, service: 2, city: 3, street: 4, village: 5 } as const;
  const order = [...g.edges].filter((e) => e.cls !== 'nh').sort((a, b) => rank[a.cls] - rank[b.cls] || a.id - b.id);
  const sd = hashString(seed + ':lots');
  const near = new Map<string, Lot[]>(), cell = (v: number) => Math.floor(v / 40);
  /** Archetypes already used within a short walk, nearest first. */
  const around = (x: number, z: number, r: number): Arch[] => { const o: [number, Arch][] = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const l of near.get(`${cell(x) + a},${cell(z) + b}`) ?? []) { const d = Math.hypot(l.x - x, l.z - z); if (d < r) o.push([d, l.arch]); } return o.sort((p, q) => p[0] - q[0]).slice(0, 3).map((q) => q[1]); };
  /** Claims a plot if the land is free, level and dry. */
  const claim = (e: RoadGraph['edges'][number], pts: ReturnType<typeof trimmed>, s: Float64Array, side: 1 | -1, at: number, w: number, d: number, set: number, style: LotStyle, arch: Arch, main: boolean): boolean => {
    const spec = ROADS[e.cls], p = pointAt(pts, s, at), a = pts[p.i]!, elev = a.e + (pts[p.i + 1]!.e - a.e) * p.t, nx = -p.dz * side, nz = p.dx * side;
    // Next to a ramp, stay clear of the retaining wall and leave a service strip.
    const front = spec.footpath + set + (elev > 0.6 ? 7 : 0), off = spec.half + front + d / 2;
    const x = p.x + nx * off, z = p.z + nz * off, yaw = Math.atan2(-nx, -nz);
    if (a.deck || Math.abs(x) > WORLD.half - 30 || Math.abs(z) > WORLD.half - 30 || !occ.obb(x, z, yaw, w + (style === 'market' ? 0 : 0.6), d + 0.2)) return false;
    const cs = Math.cos(yaw), sn = Math.sin(yaw), ry = a.y + (pts[p.i + 1]!.y - a.y) * p.t;
    let lo = 1e9, hi = -1e9;
    for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) { const h = ground(x + u * w * cs + v * d * sn, z - u * w * sn + v * d * cs); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (hi - lo > 1.6 || lo < 1.2) return false;
    // Plots are filled to road level, as they are in practice, so that rain drains to the street.
    const y = ry > hi && ry - lo < 1.9 && elev < 0.6 ? ry : hi;
    occ.obb(x, z, yaw, w, d, OCC.lot);
    const l: Lot = { x, z, y, yaw, w, d, style, district: districtAt(x, z).id, seed: Math.floor(hash2(Math.round(x * 10), Math.round(z * 10), sd) * 2 ** 31), main, arch, set: front, ry, fp: spec.footpath };
    lots.push(l);
    const k = `${cell(x)},${cell(z)}`; (near.get(k) ?? near.set(k, []).get(k)!).push(l);
    return true;
  };
  for (const c of CLAIMS) {
    const rng = new Rng(hashString(`${seed}:${c.style}:${c.at.join()}`)), S = LOT_SIZE[c.style];
    const tries = order.filter((e) => e.name === c.road).flatMap((e) => { const pts = trimmed(e), s = lengths(pts), out: { e: typeof e; pts: typeof pts; s: Float64Array; at: number; side: 1 | -1; d: number }[] = []; for (let at = 6; at < s[s.length - 1]! - 6; at += 5) { const p = pointAt(pts, s, at); for (const side of [-1, 1] as const) out.push({ e, pts, s, at, side, d: Math.hypot(p.x - c.at[0], p.z - c.at[1]) }); } return out; }).sort((a, b) => a.d - b.d);
    const w = rng.range(...S.w), d = rng.range(...S.d), set = rng.range(...S.set);
    for (const t of tries) { if (t.d > 260) break; const L = t.s[t.s.length - 1]!; if (t.at > w / 2 + 2 && t.at < L - w / 2 - 2 && claim(t.e, t.pts, t.s, t.side, t.at, w, d, set, c.style, '', true)) break; }
  }
  for (const e of order) {
    const pts = trimmed(e), s = lengths(pts), total = s[s.length - 1]!;
    for (const side of [-1, 1] as const) {
      const rng = new Rng((sd ^ Math.imul(e.id * 2 + (side > 0 ? 1 : 0) + 1, 2654435761)) >>> 0);
      let at = 3 + rng.range(0, 4), retry = true, force: LotStyle | null = null;
      while (at < total - 6) {
        const p0 = pointAt(pts, s, at), qx = p0.x - p0.dz * side * 20, qz = p0.z + p0.dx * side * 20;
        const dist = districtAt(qx, qz), pocket = POCKETS.find((q) => qx > q.rect[0] && qx < q.rect[2] && qz > q.rect[1] && qz < q.rect[3]);
        const main = e.cls === 'main' || e.cls === 'service' || (e.cls === 'city' && dist.id !== 'village');
        let style = force ?? rng.weighted(main ? dist.front : (pocket?.back ?? dist.back));
        force = null;
        const mix = HOME_DISTRICT[dist.id]?.[style] ?? HOME_MIX[style], used = around(qx, qz, style === 'market' ? 24 : 36);
        let arch: Arch = mix ? pickArch(rng, mix, used) : style === 'market' ? pickArch(rng, SHOP_MIX as Record<ShopKind, number>, used) : style === 'commercial' ? pickArch(rng, BIG_SHOP_MIX, used) : '';
        const S = { ...LOT_SIZE[style], ...(mix ? ARCH_SIZE[arch as HomeKind] : {}) };
        const w = rng.range(...S.w), d = rng.range(...S.d), gap = rng.range(...S.gap), set = rng.range(...S.set);
        if (style === 'none') { at += w + gap; continue; }
        if (at + w > total + 4) { if (w > 20 && total - at > 9 && main) { style = 'market'; arch = pickArch(rng, SHOP_MIX, used); } else break; }
        const ww = style === 'market' && w > 13 ? Math.min(12, total - at) : w;
        const p = pointAt(pts, s, Math.min(total, at + ww / 2));
        if (mix && arch !== 'gated' && arch !== 'flats' && arch !== 'tower' && river(p.x, p.z) < 110 && rng.chance(0.7) && !used.includes('riverside')) arch = 'riverside';
        if (claim(e, pts, s, side, Math.min(total, at + ww / 2), ww, style === 'market' ? Math.min(d, 16) : d, set, style, arch, main)) { at += ww + gap; continue; }
        // A large plot that does not fit leaves room for a smaller one on busy streets.
        if (retry && (w > 24 || style === 'commercial' || style === 'apartment')) { retry = false; force = main || dist.id === 'commercial' ? 'market' : 'kerala'; continue; }
        retry = true; at += 3.5;
      }
    }
  }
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
