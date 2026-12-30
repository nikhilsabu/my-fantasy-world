import { SITES } from '../../config/masterplan';
import { WORLD } from '../../config/world';
import { apartment, kerala, villa, village } from '../../buildings/residential/homes';
import { commercial, market, office } from '../../buildings/commercial/shops';
import { institution, warehouse } from '../../buildings/industrial/sheds';
import { buildSite } from '../../buildings/public/sites';
import type { BuildCtx } from '../../buildings/kit';
import { buildMetro } from '../../infrastructure/metro/metroMesh';
import { buildRail } from '../../infrastructure/railway/railMesh';
import { ROADS } from '../../config/roadClasses';
import { buildEdge, buildNode, clearRoadCache, RoadBuilder, type RoadMeshData } from '../../infrastructure/roads/roadMesh';
import { trimmed } from '../../infrastructure/roads/network';
import { riverDist } from '../../infrastructure/waterways/river';
import { newPlants, type Plant, PLANTS } from '../../nature/trees';
import { hash2, hashString, Rng } from '../../utils/rng';
import { distToLine } from '../../utils/spline';
import type { BaseLand } from '../terrain/base';
import { coverAt, groundColor } from './landcover';
import { MeshBuilder, type MeshData } from './MeshBuilder';
import { OCC, type Occupancy } from './occupancy';
import { heightAt, type Lot, type WorldPlan } from './plan';

export interface TerrainData { position: Float32Array; normal: Int8Array; color: Uint8Array; index: Uint32Array }
/** Everything needed to show and collide with one streaming unit. Coordinates are relative to `origin`. */
export interface UnitData {
  key: string; lod: 0 | 1 | 2; origin: [number, number];
  terrain: TerrainData | null; road: RoadMeshData | null; city: MeshData | null;
  plants: Record<Plant, Float32Array>; glow: Float32Array;
  /** Physics, only at street detail. */
  solids: Float32Array | null; walk: Float32Array | null;
}

export class ChunkFactory {
  private edges = new Map<string, number[]>();
  private nodes = new Map<string, number[]>();
  private lots = new Map<string, Lot[]>();
  private river: (x: number, z: number) => number;
  private ground: (x: number, z: number) => number;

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
    const ctx = { g: plan.roads, rb, b, walk, glow, lod, ground: this.ground, river: this.river, inChunk, railDist: (x: number, z: number) => distToLine(plan.rail, x, z).d, metroDist: (x: number, z: number) => distToLine(plan.metro, x, z).d };
    const edges = this.edges.get(key) ?? [];
    for (const id of edges) buildEdge(ctx, plan.roads.edges[id]!);
    for (const id of this.nodes.get(key) ?? []) buildNode(ctx, plan.roads.nodes[id]!);
    buildRail({ b, lod, smooth, river: this.river, inChunk }, plan.rail);
    buildMetro({ b, lod, smooth, inChunk, lane: (x, z) => this.inLane(x, z) }, plan.metro);
    for (const l of this.lots.get(key) ?? []) {
      const rng = new Rng(l.seed);
      b.seed = l.seed & 255;
      b.push(l.x, l.y + 0.05, l.z, l.yaw);
      BUILDERS[l.style]?.({ b, rng, lod }, l.w, l.d);
      b.pop();
      if (l.style === 'kerala' || l.style === 'village' || l.style === 'villa') this.garden(l, plants);
    }
    this.vegetation(x0, z0, plants);
    return pack(key, lod, [ox, oz], this.terrain(x0, z0, lod), rb.data(), b, plants, glow, walk);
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

  private garden(l: Lot, plants: ReturnType<typeof newPlants>): void {
    const rng = new Rng(l.seed ^ 0x5bd1), c = Math.cos(l.yaw), s = Math.sin(l.yaw);
    const put = (kind: Plant, lx: number, lz: number, k: number) => { const x = l.x + lx * c + lz * s, z = l.z - lx * s + lz * c; plants[kind].push(x, this.ground(x, z) - 0.1, z, rng.range(0, 6.3), k, rng.next()); };
    const w = l.w / 2 - 1.3, d = l.d / 2 - 1.4;
    put('palm', -w, -d, rng.range(0.8, 1.15)); if (rng.chance(0.7)) put(l.style === 'villa' ? 'bush' : 'palm', w, -d, rng.range(0.75, 1.1));
    if (rng.chance(0.6)) put('broad', rng.chance(0.5) ? w - 0.6 : -w + 0.6, -d + 2, rng.range(0.45, 0.7));
    if (rng.chance(0.55)) put('banana', w - 0.4, -d + 4, rng.range(0.8, 1.1)); if (rng.chance(0.4)) put('palm', w - 0.3, d - 1, rng.range(0.8, 1));
    for (let i = 0; i < 4; i++) put('bush', rng.range(-w, w), d - 0.3, rng.range(0.4, 0.75));
  }

  private vegetation(x0: number, z0: number, plants: ReturnType<typeof newPlants>): void {
    const S = WORLD.chunk, seed = hashString(this.plan.seed + ':veg'), step = 8;
    for (let j = 0; j < S / step; j++) for (let i = 0; i < S / step; i++) {
      const gx = x0 + i * step, gz = z0 + j * step, r = (k: number) => hash2(gx, gz, seed + k);
      let x = gx + step / 2, z = gz + step / 2;
      const w = this.river(x, z), slope = Math.abs(this.ground(x + 5, z) - this.ground(x - 5, z)) / 10 + Math.abs(this.ground(x, z + 5) - this.ground(x, z - 5)) / 10, cover = coverAt(x, z, w, slope, this.plan.seed);
      const planted = cover === 'coconut' || cover === 'rubber' || cover === 'banana', jit = planted ? 1.4 : step * 0.9;
      x += (r(1) - 0.5) * jit; z += (r(2) - 0.5) * jit;
      const o = this.occ.get(x, z), k = r(3);
      if (o !== OCC.free && !(o === OCC.water && w > 1.5)) continue;
      // Keep canopies off roads, rails and roofs.
      const clear = (m: number) => { for (const [a, c] of [[m, 0], [-m, 0], [0, m], [0, -m]] as const) { const q = this.occ.get(x + a, z + c); if (q !== 0 && q !== 3) return false; } return true; };
      const y = this.ground(x, z) - 0.12;
      if (y < 0.15) continue;
      const put = (kind: Plant, s: number) => plants[kind].push(x, y, z, r(4) * 6.283, s, r(5));
      if (cover === 'wetland') { if (k < 0.2 && clear(4)) put('palm', 0.8 + r(6) * 0.4); else if (k < 0.5) put('bush', 0.7 + r(6) * 0.9); else if (k < 0.6 && clear(5)) put('broad', 0.6 + r(6) * 0.5); }
      else if (cover === 'coconut') { if (k < 0.72 && clear(3)) put('palm', 0.85 + r(6) * 0.35); else if (k > 0.94) put('banana', 1); }
      else if (cover === 'rubber') { if (k < 0.85 && clear(3)) put('broad', 0.62 + r(6) * 0.22); }
      else if (cover === 'banana') { if (k < 0.9) put('banana', 0.8 + r(6) * 0.45); }
      else if (cover === 'grass') { if (k < 0.12 && clear(4)) put('palm', 0.8 + r(6) * 0.4); else if (k < 0.27 && clear(5)) put('broad', 0.7 + r(6) * 0.6); else if (k < 0.4) put('bush', 0.5 + r(6) * 0.9); else if (k < 0.43) put('banana', 0.9); }
      else if (cover === 'urban') { if (k < 0.07 && clear(4)) put('broad', 0.6 + r(6) * 0.45); else if (k < 0.12 && clear(3)) put('palm', 0.8 + r(6) * 0.3); else if (k < 0.2) put('bush', 0.4 + r(6) * 0.6); }
      else if (cover === 'paddy') { if (k < 0.018 && clear(4)) put('palm', 1); }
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

const BUILDERS: Record<string, (c: BuildCtx, w: number, d: number) => void> = { market, commercial, office, apartment, villa, kerala, village, warehouse, institution };

function pack(key: string, lod: 0 | 1 | 2, origin: [number, number], terrain: TerrainData | null, road: RoadMeshData | null, b: MeshBuilder, plants: ReturnType<typeof newPlants>, glow: number[], walk: number[]): UnitData {
  const P = Object.fromEntries(PLANTS.map((p) => [p, Float32Array.from(plants[p])])) as Record<Plant, Float32Array>;
  return { key, lod, origin, terrain, road, city: b.data(), plants: P, glow: Float32Array.from(glow), solids: lod === 0 ? Float32Array.from(b.solids) : null, walk: lod === 0 ? Float32Array.from(walk) : null };
}

export function transferables(u: UnitData): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  const visit = (v: unknown) => { if (ArrayBuffer.isView(v)) { if (v.byteLength) out.push(v.buffer as ArrayBuffer); } else if (v && typeof v === 'object') Object.values(v).forEach(visit); };
  visit(u);
  return [...new Set(out)];
}
