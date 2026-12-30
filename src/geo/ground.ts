import type { Geo, GeoRoad } from './data';

/** Answers "what is under this point": soil, road or bridge deck, and river level. */
export class Ground {
  private half: number; private n: number; private cell: number; private h: Float32Array;
  private buckets = new Map<number, number[]>();
  private seg: { x0: number; z0: number; y0: number; x1: number; z1: number; y1: number; w: number; road: GeoRoad; deck: boolean }[] = [];
  constructor(private geo: Geo) {
    this.half = geo.map.size / 2; this.n = geo.map.grid; this.cell = geo.map.cell; this.h = geo.heights;
    for (const road of geo.map.roads) {
      if (road.tunnel) continue;
      for (let i = 0; i + 5 < road.p.length; i += 3) {
        const [x0, z0, y0, x1, z1, y1] = road.p.slice(i, i + 6).map((v) => v / 100), w = road.w / 2, id = this.seg.length;
        this.seg.push({ x0, z0, y0, x1, z1, y1, w, road, deck: ((+road.f[i / 3] & 1) && (+road.f[i / 3 + 1] & 1)) === 1 });
        for (let a = Math.floor((Math.min(x0, x1) - w) / 32); a <= Math.floor((Math.max(x0, x1) + w) / 32); a++)
          for (let b = Math.floor((Math.min(z0, z1) - w) / 32); b <= Math.floor((Math.max(z0, z1) + w) / 32); b++) { const k = a * 4096 + b; let l = this.buckets.get(k); if (!l) this.buckets.set(k, l = []); l.push(id); }
      }
    }
  }
  roads() { return this.geo.map.roads; }
  terrain(x: number, z: number): number {
    const u = Math.min(Math.max((x + this.half) / this.cell, 0), this.n - 1.001), v = Math.min(Math.max((z + this.half) / this.cell, 0), this.n - 1.001);
    const c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r, h = this.h, n = this.n;
    // The same two triangles that the mesh draws
    const p = h[r * n + c], q = h[r * n + c + 1], s = h[(r + 1) * n + c], t = h[(r + 1) * n + c + 1];
    return a + b <= 1 ? p + (q - p) * a + (s - p) * b : t + (s - t) * (1 - a) + (q - t) * (1 - b);
  }
  riverLevel(x: number, z: number): number {
    const { cell, values } = this.geo.map.level, n = Math.sqrt(values.length), u = Math.min(Math.max((x + this.half) / cell, 0), n - 1.001), v = Math.min(Math.max((z + this.half) / cell, 0), n - 1.001);
    const c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r, g = (i: number, j: number) => values[j * n + i];
    return (g(c, r) * (1 - a) + g(c + 1, r) * a) * (1 - b) + (g(c, r + 1) * (1 - a) + g(c + 1, r + 1) * a) * b;
  }
  /** The road under a point, with the height of its surface. Of several, the highest one not above `below`. */
  road(x: number, z: number, below = Infinity, margin = 0) {
    let best: { road: GeoRoad; y: number; deck: boolean; dist: number } | null = null;
    for (const id of this.buckets.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32)) ?? []) {
      const s = this.seg[id], dx = s.x1 - s.x0, dz = s.z1 - s.z0, t = Math.min(Math.max(((x - s.x0) * dx + (z - s.z0) * dz) / (dx * dx + dz * dz || 1), 0), 1);
      const dist = Math.hypot(x - s.x0 - dx * t, z - s.z0 - dz * t) - s.w, y = s.y0 + (s.y1 - s.y0) * t;
      if (dist < margin && y <= below && (!best || (margin ? dist < best.dist : y > best.y + 0.02 || (y > best.y - 0.02 && s.road.k > best.road.k)))) best = { road: s.road, y, deck: s.deck, dist };
    }
    return best;
  }
  /** Where feet stand when the walker is at height y. */
  floor(x: number, z: number, y: number): { y: number; deck: boolean } {
    const g = this.terrain(x, z), r = this.road(x, z, y + 1.2);
    return r && (r.deck || r.y > g - 0.5) ? { y: Math.max(r.y, r.deck ? r.y : g), deck: r.deck } : { y: g, deck: false };
  }
  water(x: number, z: number): boolean { const l = this.riverLevel(x, z); return this.terrain(x, z) < l - 0.35; }
  /** Name of the closest labelled place. */
  place(x: number, z: number) {
    let b = this.geo.map.labels[0], d = Infinity;
    for (const l of this.geo.map.labels) if (l.kind === 'place') { const e = Math.hypot(l.x - x, l.z - z); if (e < d) { d = e; b = l; } }
    return b;
  }
}
/** Metres back to degrees, with the fit that tools/geo/build.py stores. */
export function toLonLat(map: Geo['map'], x: number, z: number): [number, number] {
  const [lon, lat] = map.lonlat.map(([a, b, c, d, e, f]) => a + b * x + c * z + d * x * z + e * x * x + f * z * z); return [lon, lat];
}
