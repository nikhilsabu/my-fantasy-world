import { S, type MeshBuilder, type V3 } from '../../world/generation/MeshBuilder';
import type { V2 } from '../../utils/spline';

export const METRO_HEIGHT = 10.6;
export interface MetroCtx { b: MeshBuilder; lod: 0 | 1 | 2; smooth(x: number, z: number): number; inChunk(x: number, z: number): boolean; /** true where a pier would stand in a traffic lane */ lane(x: number, z: number): boolean }

/** Elevated guideway for the metro corridor. Stations and trains belong to Phase 5. */
export function buildMetro(c: MetroCtx, line: V2[]): void {
  const { b, lod } = c;
  for (let i = 0; i < line.length - 1; i++) {
    const p = line[i]!, q = line[i + 1]!;
    if (!c.inChunk((p.x + q.x) / 2, (p.z + q.z) / 2)) continue;
    const dir = (a: V2, d: V2) => { const l = Math.hypot(d.x - a.x, d.z - a.z); return { rx: -(d.z - a.z) / l, rz: (d.x - a.x) / l }; };
    const n0 = dir(line[Math.max(0, i - 1)]!, q), n1 = dir(p, line[Math.min(line.length - 1, i + 2)]!), y0 = c.smooth(p.x, p.z) + METRO_HEIGHT, y1 = c.smooth(q.x, q.z) + METRO_HEIGHT;
    const P = (o: number, u: number): V3 => [p.x + n0.rx * o, y0 + u, p.z + n0.rz * o], Q = (o: number, u: number): V3 => [q.x + n1.rx * o, y1 + u, q.z + n1.rz * o];
    const col = 0xc9c5ba, strip = (o0: number, u0: number, o1: number, u1: number, k = col, t: number = S.paint) => b.quad(P(o0, u0), Q(o0, u0), Q(o1, u1), P(o1, u1), k, t);
    // Trough section: deck, slanted web, soffit, parapets.
    b.quad(P(-4.4, 0), P(4.4, 0), Q(4.4, 0), Q(-4.4, 0), 0x9a958a);
    strip(4.6, -0.35, 4.6, 1); strip(2.1, -2, 4.6, -0.35); b.quad(P(2.1, -2), P(-2.1, -2), Q(-2.1, -2), Q(2.1, -2), 0xa29d92);
    b.quad(Q(-4.6, -0.35), P(-4.6, -0.35), P(-4.6, 1), Q(-4.6, 1), col); b.quad(Q(-2.1, -2), P(-2.1, -2), P(-4.6, -0.35), Q(-4.6, -0.35), col);
    if (lod < 2) {
      b.quad(P(4.4, 1), P(4.6, 1), Q(4.6, 1), Q(4.4, 1), 0x2e8f8a); b.quad(P(-4.6, 1), P(-4.4, 1), Q(-4.4, 1), Q(-4.6, 1), 0x2e8f8a);
      b.quad(Q(4.4, 0), P(4.4, 0), P(4.4, 1), Q(4.4, 1), col); b.quad(P(-4.4, 0), Q(-4.4, 0), Q(-4.4, 1), P(-4.4, 1), col);
    }
    if (lod === 0) for (const t of [-2.1, 2.1]) for (const g of [-0.72, 0.72]) b.beam(P(t + g, 0.16), Q(t + g, 0.16), 0.14, 0x8d7a68, S.car);
    if (i % 4 === 1 && !c.lane(p.x, p.z)) {
      const h = METRO_HEIGHT - 2;
      b.push(p.x, y0 - METRO_HEIGHT, p.z, Math.atan2(q.x - p.x, q.z - p.z));
      b.cyl(0, -1.5, 0, 0.92, 0.92, h - 0.2, 0xbdb8ac, S.paint, 12, false).solid(0, 0, 0, 1.7, h, 1.7);
      b.box(0, h - 1.7, 0, 3.2, 0.9, 2, 0xc4bfb3, S.paint, { faces: 'fbrlu' }).box(0, h - 0.8, 0, 4.6, 0.8, 2.1, 0xc4bfb3, S.paint, { faces: 'fbrlu' });
      b.box(0, 0, 0, 1.95, 1, 1.95, 0xe0b32c, S.stripe, { faces: 'fbrlt' });
      b.pop();
    }
  }
}
