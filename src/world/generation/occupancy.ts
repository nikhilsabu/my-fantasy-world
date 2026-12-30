import { WORLD } from '../../config/world';

export const OCC = { free: 0, road: 1, rail: 2, water: 3, site: 4, lot: 5, metro: 6 } as const;

/** Raster of reserved land. Written in master plan order, so later layers yield to earlier ones. */
export class Occupancy {
  readonly n = WORLD.size / WORLD.occCell;
  readonly data = new Uint8Array(this.n * this.n);

  get(x: number, z: number): number {
    const i = Math.floor((x + WORLD.half) / WORLD.occCell), j = Math.floor((z + WORLD.half) / WORLD.occCell);
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? 255 : this.data[j * this.n + i]!;
  }
  disc(x: number, z: number, r: number, v: number, over = false): void {
    const c = WORLD.occCell, i0 = Math.max(0, Math.floor((x - r + WORLD.half) / c)), i1 = Math.min(this.n - 1, Math.floor((x + r + WORLD.half) / c));
    const j0 = Math.max(0, Math.floor((z - r + WORLD.half) / c)), j1 = Math.min(this.n - 1, Math.floor((z + r + WORLD.half) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + 0.5) * c - WORLD.half - x, pz = (j + 0.5) * c - WORLD.half - z;
      const k = j * this.n + i;
      if (px * px + pz * pz <= r * r && (over || this.data[k] === 0)) this.data[k] = v;
    }
  }
  rect(x0: number, z0: number, x1: number, z1: number, v: number): void {
    const c = WORLD.occCell;
    for (let j = Math.max(0, Math.floor((z0 + WORLD.half) / c)); j < Math.min(this.n, Math.ceil((z1 + WORLD.half) / c)); j++)
      for (let i = Math.max(0, Math.floor((x0 + WORLD.half) / c)); i < Math.min(this.n, Math.ceil((x1 + WORLD.half) / c)); i++)
        if (this.data[j * this.n + i] === 0) this.data[j * this.n + i] = v;
  }
  /** Tests (and optionally claims) an oriented footprint. */
  obb(x: number, z: number, yaw: number, w: number, d: number, claim = 0): boolean {
    const c = Math.cos(yaw), s = Math.sin(yaw), nx = Math.ceil(w / 1.8), nz = Math.ceil(d / 1.8);
    for (let a = 0; a <= nx; a++) for (let b = 0; b <= nz; b++) {
      const lx = (a / nx - 0.5) * w, lz = (b / nz - 0.5) * d;
      const px = x + lx * c + lz * s, pz = z - lx * s + lz * c;
      if (claim) {
        const i = Math.floor((px + WORLD.half) / WORLD.occCell), j = Math.floor((pz + WORLD.half) / WORLD.occCell);
        if (i >= 0 && j >= 0 && i < this.n && j < this.n) this.data[j * this.n + i] = claim;
      } else if (this.get(px, pz) !== 0) return false;
    }
    return true;
  }
}
