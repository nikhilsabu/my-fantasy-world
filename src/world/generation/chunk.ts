import { SITES, type Teleport } from '../../config/masterplan';
import { WORLD } from '../../config/world';
import { HOMES } from '../../buildings/residential/homes';
import { commercial, complex, fishmarket, hotel, hq, market, office, parking, petrol, workshop } from '../../buildings/commercial/shops';
import { institution, warehouse } from '../../buildings/industrial/sheds';
import { promenade, PROMENADE_RECT } from '../../infrastructure/waterways/promenade';
import { buildSite } from '../../buildings/public/sites';
import { type BuildCtx, gateX } from '../../buildings/kit';
import type { HomeKind } from '../../config/buildings';
import { type PropBatch, settleProps } from '../../infrastructure/props';
import { footbridges, furnish, furnishNode, type StreetCtx } from '../../infrastructure/roads/furniture';
import { buildMetro } from '../../infrastructure/metro/metroMesh';
import { buildRail } from '../../infrastructure/railway/railMesh';
import { ROADS } from '../../config/roadClasses';
import { buildEdge, buildNode, buildSlips, clearRoadCache, roadLine, RoadBuilder, type RoadMeshData } from '../../infrastructure/roads/roadMesh';
import { trimmed } from '../../infrastructure/roads/network';
import { riverDist } from '../../infrastructure/waterways/river';
import { newPlants, type Plant, type PlantLists, PLANTS } from '../../nature/trees';
import { hash2, hashString, Rng } from '../../utils/rng';
import { distToLine } from '../../utils/spline';
import type { BaseLand } from '../terrain/base';
import { coverAt, groundColor } from './landcover';
import { MeshBuilder, type MeshData, S as SURF } from './MeshBuilder';
import { OCC, type Occupancy } from './occupancy';
import { buildTeleports } from './arrivals';
import { heightAt, type Lot, type WorldPlan, riverMid } from './plan';

export interface TerrainData { position: Float32Array; normal: Int8Array; color: Uint8Array; index: Uint32Array }
/** Everything needed to show and collide with one streaming unit. Coordinates are relative to `origin`. */
export interface UnitData {
  key: string; lod: 0 | 1 | 2; origin: [number, number];
  terrain: TerrainData | null; road: RoadMeshData | null; city: MeshData | null;
  plants: Record<Plant, Float32Array>; props: PropBatch[]; glow: Float32Array;
  /** Physics, only at street detail. */
  solids: Float32Array | null; walk: Float32Array | null;
}

export class ChunkFactory {
  private edges = new Map<string, number[]>();
  private nodes = new Map<string, number[]>();
  private lots = new Map<string, Lot[]>();
  private river: (x: number, z: number) => number;
  private ground: (x: number, z: number) => number;

  private arrivals: Teleport[] | null = null;
  constructor(private plan: WorldPlan, private occ: Occupancy, private land: BaseLand) {
    clearRoadCache();
    this.river = (x, z) => riverDist(plan.river, x, z);
    this.ground = (x, z) => heightAt(plan, x, z);
    const key = (x: number, z: number) => { const h = WORLD.half - 0.01; return `${Math.floor((Math.max(-h, Math.min(h, x)) + WORLD.half) / WORLD.chunk)},${Math.floor((Math.max(-h, Math.min(h, z)) + WORLD.half) / WORLD.chunk)}`; };
    const add = <T>(m: Map<string, T[]>, k: string, v: T) => { const l = m.get(k); if (!l) m.set(k, [v]); else if (l[l.length - 1] !== v) l.push(v); };
    for (const e of plan.roads.edges) { const w = ROADS[e.cls].half + 6; for (const p of trimmed(e)) for (const [a, b] of [[0, 0], [w, 0], [-w, 0], [0, w], [0, -w]] as const) { const k = key(p.x + a, p.z + b), l = this.edges.get(k); if (!l) this.edges.set(k, [e.id]); else if (!l.includes(e.id)) l.push(e.id); } }
    for (const n of plan.roads.nodes) add(this.nodes, key(n.x, n.z), n.id);
    for (const l of plan.lots) add(this.lots, key(l.x, l.z), l);
  }

  /** `cx,cz` for terrain chunks, or `site:<id>` for landmark sites that stream on their own. */
  build(key: string, lod: 0 | 1 | 2): UnitData { return key.startsWith('site:') ? this.site(key, lod) : this.chunk(key, lod); }

  private site(key: string, lod: 0 | 1 | 2): UnitData {
    if (key === 'site:promenade') {
      const [x0, z0, x1, z1] = PROMENADE_RECT, ox = (x0 + x1) / 2, oz = (z0 + z1) / 2, b = new MeshBuilder(ox, oz), plants = newPlants();
      promenade({ b, rng: new Rng(`${this.plan.seed}:promenade`), lod, ground: this.ground, plants, glow: [] }, this.river, (x) => riverMid(this.plan.river, x));
      return pack(key, lod, [ox, oz], null, null, b, plants, [], []);
    }
    const s = SITES.find((q) => q.id === key.slice(5))!, ox = (s.rect[0] + s.rect[2]) / 2, oz = (s.rect[1] + s.rect[3]) / 2;
    const b = new MeshBuilder(ox, oz), plants = newPlants(), glow: number[] = [];
    b.seed = hashString(s.id) & 255;
    buildSite(s, { b, rng: new Rng(`${this.plan.seed}:${s.id}`), lod, ground: this.ground, plants, glow });
    return pack(key, lod, [ox, oz], null, null, b, plants, glow, []);
  }

  private chunk(key: string, lod: 0 | 1 | 2): UnitData {
    const [cx, cz] = key.split(',').map(Number) as [number, number], S = WORLD.chunk, x0 = cx * S - WORLD.half, z0 = cz * S - WORLD.half, ox = x0 + S / 2, oz = z0 + S / 2;
    const b = new MeshBuilder(ox, oz), rb = new RoadBuilder(ox, oz), walk: number[] = [], glow: number[] = [], plants = newPlants();
    const inChunk = (x: number, z: number) => x >= x0 && x < x0 + S && z >= z0 && z < z0 + S;
    const smooth = (x: number, z: number) => this.land.smooth(x, z), { plan } = this;
    const lots = this.around(cx, cz), gates = this.gates(lots), arrivals = (this.arrivals ??= buildTeleports(plan));
    const ctx: StreetCtx = {
      g: plan.roads, rb, b, walk, glow, lod, ground: this.ground, river: this.river, inChunk, railDist: (x: number, z: number) => distToLine(plan.rail, x, z).d, metroDist: (x: number, z: number) => distToLine(plan.metro, x, z).d,
      entrance: (x, z, r) => gates.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r),
      arrival: (x, z) => arrivals.some((t) => Math.hypot(t.x - x, t.z - z) < 13),
      use: (x, z) => { const l = lots.find((q) => inside(q, x, z, 2)); return !l ? 'open' : SHOPS.has(l.style) ? 'shops' : l.arch ? 'homes' : 'open'; },
    };
    const edges = this.edges.get(key) ?? [], nodes = this.nodes.get(key) ?? [];
    for (const id of edges) buildEdge(ctx, plan.roads.edges[id]!);
    for (const id of nodes) buildNode(ctx, plan.roads.nodes[id]!);
    buildSlips(ctx);
    if (lod < 2) for (const id of edges) furnish(ctx, plan.roads.edges[id]!);
    for (const id of nodes) furnishNode(ctx, plan.roads.nodes[id]!);
    footbridges(ctx);
    buildRail({ b, lod, smooth, river: this.river, inChunk }, plan.rail);
    buildMetro({ b, lod, smooth, inChunk, lane: (x, z) => this.inLane(x, z) }, plan.metro);
    this.drives(b, lod, inChunk);
    for (const l of this.lots.get(key) ?? []) {
      const rng = new Rng(l.seed), y = l.y + 0.05, c = Math.cos(l.yaw), s = Math.sin(l.yaw), tint = new Rng(l.seed ^ 0x5bd1);
      b.seed = l.seed & 255; b.ground = y;
      b.push(l.x, y, l.z, l.yaw);
      const bc: BuildCtx = { b, rng, lod, gate: gateX(l.seed, l.w), set: l.set, fp: l.fp, rise: l.ry - y, arch: l.arch, plant: (kind, lx, lz, k) => { plants[kind].push(l.x + lx * c + lz * s, y - 0.06, l.z - lx * s + lz * c, tint.range(0, 6.3), k, tint.next()); } };
      (l.arch in HOMES ? HOMES[l.arch as HomeKind] : BUILDERS[l.style])?.(bc, l.w, l.d);
      b.pop(); b.ground = -1e9;
    }
    this.vegetation(x0, z0, lod, plants, edges, lots);
    return pack(key, lod, [ox, oz], this.terrain(x0, z0, lod), rb.data(), b, plants, glow, walk);
  }

  /** Plots in this chunk and the eight around it. */
  private around(cx: number, cz: number): Lot[] { const o: Lot[] = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) o.push(...(this.lots.get(`${cx + a},${cz + c}`) ?? [])); return o; }
  /** Where gates and drives meet the road, so nothing is placed in front of them. */
  private gates(lots: Lot[]): { x: number; z: number; r: number }[] {
    const o = lots.filter((l) => l.style !== 'market').map((l) => { const c = Math.cos(l.yaw), s = Math.sin(l.yaw), lx = MID.has(l.style) ? 0 : gateX(l.seed, l.w), lz = l.d / 2 + l.set - l.fp / 2; return { x: l.x + lx * c + lz * s, z: l.z - lx * s + lz * c, r: MID.has(l.style) ? l.w * 0.4 : l.w > 24 ? 3.6 : 2.2 }; });
    for (const d of this.plan.drives) o.push({ x: d.x1, z: d.z1, r: d.w / 2 + 1 });
    return o;
  }
  /** Paved approaches from landmark gates to the road. */
  private drives(b: MeshBuilder, lod: number, inChunk: (x: number, z: number) => boolean): void {
    for (const d of this.plan.drives) {
      if (!inChunk((d.x0 + d.x1) / 2, (d.z0 + d.z1) / 2)) continue;
      const l = Math.hypot(d.x1 - d.x0, d.z1 - d.z0) || 1, dx = (d.x1 - d.x0) / l, dz = (d.z1 - d.z0) / l, n = Math.max(1, Math.ceil((l + 2) / 3)), h = d.w / 2;
      let ry = this.ground(d.x1, d.z1) + 0.3, best = 1e9; for (const e of this.plan.roads.edges) if (e.cls !== 'nh') for (const p of e.pts) { const q = Math.hypot(p.x - d.x1, p.z - d.z1); if (q < best) { best = q; ry = p.y + 0.08; } }
      const P = (i: number, s: number): [number, number, number] => { const t = -2 + ((l + 2) * i) / n, x = d.x0 + dx * t, z = d.z0 + dz * t, k = Math.max(0, 1 - (l - t) / 7); return [x - dz * s * h, Math.max(this.ground(x, z) + 0.12, 0) * (1 - k) + ry * k, z + dx * s * h]; };
      for (let i = 0; i < n; i++) { const a = P(i, 1), c = P(i, -1), e = P(i + 1, -1), f = P(i + 1, 1); b.quad(a, f, e, c, 0x9a958a, SURF.paving); if (lod === 0) b.solid((a[0] + e[0]) / 2, (a[1] + e[1]) / 2 - 0.5, (a[2] + e[2]) / 2, Math.abs(dx) > 0.7 ? (l + 2) / n + 0.05 : d.w, 0.5, Math.abs(dx) > 0.7 ? d.w : (l + 2) / n + 0.05); }
    }
  }

  /** True where a pier would block traffic: on a carriageway but off its median. */
  private inLane(x: number, z: number): boolean {
    for (const n of this.plan.roads.nodes) if (Math.hypot(n.x - x, n.z - z) < (n.roundabout ? 0 : 17) && n.edges.length > 2) return true;
    for (const e of this.plan.roads.edges) {
      const a = e.pts[0]!, c = e.pts[e.pts.length - 1]!;
      if (Math.min(a.x, c.x) - 60 > x || Math.max(a.x, c.x) + 60 < x || Math.min(a.z, c.z) - 60 > z || Math.max(a.z, c.z) + 60 < z) continue;
      const d = distToLine(e.pts, x, z).d, r = ROADS[e.cls];
      if (d < r.half + 1.1 && !(r.median && d < 0.45)) return true;
    }
    return false;
  }

  /**
   * Trees and ground plants by land cover. Every trunk is checked against exact
   * road, rail and plot geometry, so nothing grows through them.
   */
  private vegetation(x0: number, z0: number, lod: 0 | 1 | 2, plants: PlantLists, edgeIds: number[], lots: Lot[]): void {
    const S = WORLD.chunk, seed = hashString(this.plan.seed + ':veg'), step = 8, { plan } = this;
    const roads = edgeIds.map((id) => { const e = plan.roads.edges[id]!, pts = roadLine(e).pts; let ax = 1e9, az = 1e9, bx = -1e9, bz = -1e9; for (const p of pts) { ax = Math.min(ax, p.x); az = Math.min(az, p.z); bx = Math.max(bx, p.x); bz = Math.max(bz, p.z); } return { pts, r: ROADS[e.cls].half + ROADS[e.cls].footpath, box: [ax, az, bx, bz] as const }; });
    const nodes = plan.roads.nodes.filter((n) => n.x > x0 - 40 && n.x < x0 + S + 40 && n.z > z0 - 40 && n.z < z0 + S + 40);
    const free = (x: number, z: number, m: number) => {
      for (const n of nodes) if (Math.hypot(n.x - x, n.z - z) < (n.roundabout || n.bulb || 8) + 3 + m) return false;
      for (const r of roads) { const q = r.r + m + 0.6; if (x > r.box[0] - q && x < r.box[2] + q && z > r.box[1] - q && z < r.box[3] + q && distToLine(r.pts, x, z).d < q) return false; }
      for (const l of lots) if (inside(l, x, z, m)) return false;
      return distToLine(plan.rail, x, z).d > 8 + m;
    };
    for (let j = 0; j < S / step; j++) for (let i = 0; i < S / step; i++) {
      const gx = x0 + i * step, gz = z0 + j * step, r = (k: number) => hash2(gx, gz, seed + k), cx = gx + step / 2, cz = gz + step / 2;
      const w = this.river(cx, cz), slope = Math.abs(this.ground(cx + 5, cz) - this.ground(cx - 5, cz)) / 10 + Math.abs(this.ground(cx, cz + 5) - this.ground(cx, cz - 5)) / 10, cover = coverAt(cx, cz, w, slope, plan.seed), k = r(3), s = r(6);
      const at = (kind: Plant, x: number, z: number, size: number, m: number, q: number) => { const o = this.occ.get(x, z), wet = this.river(x, z); if ((o !== OCC.free && !(o === OCC.water && wet > 1.5) && !(o === OCC.lot)) || !free(x, z, m)) return; const y = this.ground(x, z) - 0.1; if (y > 0.15) plants[kind].push(x, y, z, hash2(x, z, q) * 6.283, size, hash2(z, x, q)); };
      const jit = cover === 'coconut' || cover === 'rubber' || cover === 'banana' ? 1.4 : step * 0.9, x = cx + (r(1) - 0.5) * jit, z = cz + (r(2) - 0.5) * jit, put = (kind: Plant, size: number, m = 1.2) => at(kind, x, z, size, m, seed);
      if (cover === 'wetland') { if (k < 0.2) put('palm', 0.8 + s * 0.4); else if (k < 0.28) put('bamboo', 0.7 + s * 0.4, 2); else if (k < 0.55) put('bush', 0.9 + s * 1.2); else if (k < 0.62) put('mango', 0.6 + s * 0.5, 2.5); }
      else if (cover === 'coconut') { if (k < 0.72) put('palm', 0.85 + s * 0.35); else if (k > 0.94) put('banana', 1); else if (k > 0.86) put('areca', 0.9 + s * 0.3); }
      else if (cover === 'rubber') { if (k < 0.93) put('rubber', 0.86 + s * 0.26); }
      else if (cover === 'banana') { if (k < 0.9) put('banana', 0.8 + s * 0.45); }
      else if (cover === 'grass') { if (k < 0.1) put('palm', 0.8 + s * 0.4); else if (k < 0.18) put('mango', 0.7 + s * 0.5, 2.5); else if (k < 0.235) put('jack', 0.7 + s * 0.4, 2); else if (k < 0.243) put('banyan', 0.8 + s * 0.35, 6); else if (k < 0.27) put('areca', 0.9 + s * 0.3); else if (k < 0.29) put('bamboo', 0.7 + s * 0.4, 2); else if (k < 0.42) put('bush', 0.7 + s * 1.1, 0.8); else if (k < 0.45) put('flower', 0.8 + s * 0.6, 0.8); else if (k < 0.48) put('banana', 0.9); }
      else if (cover === 'urban') { if (k < 0.12) put('mango', 0.55 + s * 0.5, 2.2); else if (k < 0.13) put('banyan', 0.7 + s * 0.2, 5); else if (k < 0.27) put('palm', 0.78 + s * 0.35); else if (k < 0.33) put('jack', 0.6 + s * 0.35, 2); else if (k < 0.37) put('areca', 0.85 + s * 0.3); else if (k < 0.4) put('banana', 0.9); else if (k < 0.58) put('bush', 0.5 + s * 0.9, 0.6); else if (k < 0.65) put('flower', 0.6 + s * 0.6, 0.6); }
      else if (cover === 'paddy') { if (k < 0.016) put('palm', 1); }
      if (lod || cover === 'lawn') continue;
      // Ground cover, only where it can be seen.
      const n = cover === 'paddy' ? 20 : cover === 'urban' ? 7 : cover === 'rubber' ? 3 : 8;
      for (let q = 0; q < n; q++) { const px = gx + r(20 + q) * step, pz = gz + r(40 + q) * step; if (cover === 'paddy') { const fx = (px + 14 * Math.sin(pz / 70)) / 29.5, fz = (pz + 12 * Math.sin(px / 84)) / 24; if (Math.max(Math.abs(fx - Math.floor(fx) - 0.5), Math.abs(fz - Math.floor(fz) - 0.5)) > 0.455) continue; at('paddy', px, pz, 0.8 + r(60 + q) * 0.5, 0.3, seed + q); } else at('grass', px, pz, 0.7 + r(60 + q) * 0.9, 0.15, seed + q); }
    }
  }

  private terrain(x0: number, z0: number, lod: 0 | 1 | 2): TerrainData {
    const st = [1, 2, 8][lod]!, c = WORLD.cell, n = WORLD.chunk / c / st + 1, N = this.plan.heightN, H = this.plan.heights;
    const i0 = Math.round((x0 + WORLD.half) / c), j0 = Math.round((z0 + WORLD.half) / c), half = WORLD.chunk / 2;
    const at = (i: number, j: number) => H[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))]!;
    // Coarser levels keep the lowest nearby height, so distant ground never covers a road.
    const h = (i: number, j: number) => { const a = i0 + i * st, b = j0 + j * st; if (st === 1) return at(a, b); let m = 1e9; for (let q = -st / 2; q <= st / 2; q++) for (let p = -st / 2; p <= st / 2; p++) m = Math.min(m, at(a + p, b + q)); return m - (lod === 1 ? 0.12 : 0.7); };
    const skirt = 4 * n, pos = new Float32Array((n * n + skirt) * 3), nor = new Int8Array((n * n + skirt) * 4), col = new Uint8Array((n * n + skirt) * 4), idx: number[] = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = x0 + i * st * c, z = z0 + j * st * c, y = h(i, j), a = i0 + i * st, b = j0 + j * st, g = Math.max(1, st >> 1);
      pos.set([i * st * c - half, y, j * st * c - half], k * 3);
      const dx = (at(a + g, b) - at(a - g, b)) / (2 * g * c), dz = (at(a, b + g) - at(a, b - g)) / (2 * g * c), l = Math.hypot(dx, 1, dz);
      nor.set([(-dx / l) * 127, 127 / l, (-dz / l) * 127, 0], k * 4);
      const w = this.river(x, z), slope = Math.hypot(dx, dz), cover = coverAt(x, z, w, slope, this.plan.seed), rgb = groundColor(cover, x, z, w, slope, at(a, b));
      col.set([rgb[0], rgb[1], rgb[2], cover === 'paddy' ? 255 : cover === 'urban' ? 90 : 0], k * 4);
      if (i < n - 1 && j < n - 1) { const q = k + n; if ((i + j) & 1) idx.push(k, q, k + 1, k + 1, q, q + 1); else idx.push(k, q, q + 1, k, q + 1, k + 1); }
    }
    let v = n * n;
    const edge = (f: (t: number) => number, flip: boolean) => {
      for (let t = 0; t < n; t++) {
        const k = f(t);
        pos.set([pos[k * 3]!, pos[k * 3 + 1]! - (lod === 2 ? 12 : 4), pos[k * 3 + 2]!], v * 3); nor.set(nor.subarray(k * 4, k * 4 + 4), v * 4); col.set(col.subarray(k * 4, k * 4 + 4), v * 4);
        if (t) { const a = f(t - 1); if (flip) idx.push(a, v - 1, k, k, v - 1, v); else idx.push(a, k, v - 1, k, v, v - 1); }
        v++;
      }
    };
    edge((t) => t, false); edge((t) => (n - 1) * n + t, true); edge((t) => t * n, true); edge((t) => t * n + n - 1, false);
    return { position: pos, normal: nor, color: col, index: new Uint32Array(idx) };
  }
}

const BUILDERS: Record<string, (c: BuildCtx, w: number, d: number) => void> = { market, commercial, office, hq, hotel, complex, parking, petrol, workshop, fishmarket, warehouse, institution };
const SHOPS = new Set(['market', 'commercial', 'complex', 'fishmarket', 'workshop']), MID = new Set(['commercial', 'petrol', 'workshop', 'fishmarket']);
const inside = (l: Lot, x: number, z: number, m: number): boolean => { const dx = x - l.x, dz = z - l.z; if (dx * dx + dz * dz > 3600) return false; const c = Math.cos(l.yaw), s = Math.sin(l.yaw); return Math.abs(dx * c - dz * s) < l.w / 2 + m && Math.abs(dx * s + dz * c) < l.d / 2 + m; };

function pack(key: string, lod: 0 | 1 | 2, origin: [number, number], terrain: TerrainData | null, road: RoadMeshData | null, b: MeshBuilder, plants: PlantLists, glow: number[], walk: number[]): UnitData {
  const P = Object.fromEntries(PLANTS.map((p) => [p, Float32Array.from(plants[p])])) as Record<Plant, Float32Array>, props = settleProps(b, lod);
  return { key, lod, origin, terrain, road, city: b.data(), plants: P, props, glow: Float32Array.from(glow), solids: lod === 0 ? Float32Array.from(b.solids) : null, walk: lod === 0 ? Float32Array.from(walk) : null };
}

export function transferables(u: UnitData): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  const visit = (v: unknown) => { if (ArrayBuffer.isView(v)) { if (v.byteLength) out.push(v.buffer as ArrayBuffer); } else if (v && typeof v === 'object') Object.values(v).forEach(visit); };
  visit(u);
  return [...new Set(out)];
}
