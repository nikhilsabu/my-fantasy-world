import type { SignId } from '../../config/signs';
import { parkedCar, put } from '../../infrastructure/props';
import type { PlantLists } from '../../nature/trees';
import type { Rng } from '../../utils/rng';
import type { MeshBuilder } from '../../world/generation/MeshBuilder';
import { CONCRETE, parapet, S, sign, TILE } from '../kit';

export interface SiteCtx { b: MeshBuilder; rng: Rng; lod: 0 | 1 | 2; ground(x: number, z: number): number; plants: PlantLists; glow: number[] }

export interface Local extends SiteCtx { W: number; D: number; at(x: number, z: number, w: number, d: number, f: () => void): void; tree(k: keyof PlantLists, x: number, z: number, s: number): void; gy(x: number, z: number, w?: number, d?: number): number }

/** Tiled-roof civic block with an arcaded veranda, used by schools, offices and stations. */
export function civic(l: Local, w: number, d: number, floors: number, wall: number, id: SignId | null, tiled = true): void {
  const { b, lod } = l, fh = 3.7, H = 0.5 + floors * fh;
  b.box(0, 0, 0, w + 1, 0.5, d + 1, 0x8f4a38).solid(0, 0, 0, w, H, d);
  b.box(0, 0.5, 0, w, H - 0.5, d, wall, S.windows, { faces: 'fbrl', bay: [3.2, fh] });
  if (tiled) b.hip(0, H, 0, w, d, d * 0.3, 1.1, TILE[floors % TILE.length]!, S.tile, 0.25); else { b.quad([-w / 2, H, d / 2], [w / 2, H, d / 2], [w / 2, H, -d / 2], [-w / 2, H, -d / 2], CONCRETE); parapet(b, H, w, d, wall, 1); }
  if (lod === 2) return;
  for (let f = 1; f <= floors; f++) b.box(0, 0.5 + f * fh - 0.25, d / 2 + 1.3, w, 0.22, 2.6, 0xf2ecdc, S.paint, { faces: 'frltu' });
  const n = Math.round(w / 4.2);
  // The middle bay stays open for the entrance and its ramp.
  for (let i = 0; i <= n; i++) { const x = -w / 2 + 0.25 + (i * (w - 0.5)) / n, open = id && Math.abs(x) < 2.8; b.box(x, open ? 4.4 : 0, d / 2 + 2.4, 0.42, H - 0.2 - (open ? 4.4 : 0), 0.42, 0xf2ecdc, S.paint, { faces: 'fbrl' }); }
  if (id) entrance(l, 0, d / 2, 0.5, 3.6, false);
  for (let f = 1; f < floors; f++) b.box(0, 0.5 + f * fh, d / 2 + 2.45, w, 0.95, 0.08, 0x7a3a2a, S.stripe, { faces: 'fb' });
  b.wall(-3.4, 0, d / 2 + 6, 0.7, 4.2, 0.7, wall).wall(3.4, 0, d / 2 + 6, 0.7, 4.2, 0.7, wall).box(0, 4.2, d / 2 + 4.4, 8.6, 0.7, 4.4, 0xf2ecdc, S.paint, { faces: 'fbrltu' });
  if (id) sign(b, id, 0, 4.95, d / 2 + 6.4, Math.min(12, w * 0.5), Math.min(2.2, w * 0.1));
}
export function wallRing(l: Local, color: number, h = 1.6): void {
  const { b, W, D, lod, gy } = l;
  if (lod === 2) return;
  const run = (x0: number, z0: number, x1: number, z1: number) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 12)); for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / n, z = z0 + ((z1 - z0) * (i + 0.5)) / n, lx = Math.abs(x1 - x0) / n || 0.25, lz = Math.abs(z1 - z0) / n || 0.25; const y = gy(x, z, lx, lz); b.push(x, y, z).wall(0, -1.5, 0, lx, h + 1.5, lz, color).pop(); } };
  const a = W / 2 - 1, d = D / 2 - 1;
  run(-a, d, -5, d); run(5, d, a, d); run(-a, -d, a, -d); run(-a, -d, -a, d); run(a, -d, a, d);
}
export const yard = (l: Local, x: number, z: number, w: number, d: number, col = 0x9a958a, t: number = S.paving) => l.at(x, z, 0, 0, () => { const y = l.gy(x, z, w, d) - l.gy(x, z) + 0.05; l.b.box(0, y - 2, 0, w, 2, d, col, t).solid(0, y - 2, 0, w, 2, d); });


/** Entrance arch over the gate gap. Tall enough for a bus or a fire engine. */
export function gateway(l: Local, id: SignId, color: number, type: number = S.paint, roof = 0): void {
  if (l.lod === 2) return;
  l.at(0, l.D / 2 - 1, 12, 1, () => {
    const { b } = l;
    for (const s of [-1, 1]) { b.wall(s * 5.9, -1.5, 0, 1.5, 7, 1.2, color, type).box(s * 5.9, 0, 0, 1.8, 0.7, 1.5, 0x6b6257, S.stone); }
    b.box(0, 5.1, 0, 13.3, 1.9, 0.9, color, type, { faces: 'fbrltu' }); sign(b, id, 0, 5.2, 0.56, 9.6, 1.65);
    if (roof) b.hip(0, 7, 0, 13.3, 1.3, 1.1, 0.6, roof, S.tile, 0.6); else b.box(0, 7, 0, 14, 0.25, 1.5, 0xf2ecdc);
    if (!l.lod) for (const s of [-1, 1]) b.box(s * 7.6, -0.5, 0, 1.8, 2.4, 0.22, color, type).box(s * 3.4, 0.15, -0.7, 3.3, 1.8, 0.05, 0x2c3a36, S.stripe, { faces: 'fb' });
  });
}
/** Marked bays on tarmac, one or two rows facing each other, some of them taken. */
export function parking(l: Local, x: number, z: number, bays: number, fill = 0.6, rows: 1 | 2 = 1): void {
  const { b, rng, lod, gy } = l, w = bays * 2.6 + 1.2, d = rows === 2 ? 16.5 : 11;
  l.at(x, z, 0, 0, () => {
    const y = gy(x, z, w, d) - gy(x, z) + 0.06; b.box(0, y - 2, 0, w, 2, d, 0x55565a, S.tarmac).solid(0, y - 2, 0, w, 2, d);
    if (lod) return;
    for (let r = 0; r < rows; r++) {
      const s = r ? 1 : -1, zc = s * (d / 2 - 2.8);
      for (let i = 0; i <= bays; i++) { const q = -w / 2 + 0.6 + i * 2.6; b.box(q, y, zc, 0.1, 0.012, 4.8, 0xe9e9e2, S.paint, { faces: 't' }); }
      for (let i = 0; i < bays; i++) { const q = -w / 2 + 1.9 + i * 2.6; b.box(q, y, s * (d / 2 - 0.45), 1.7, 0.14, 0.16, 0xc9b23a, S.concrete); if (rng.chance(fill)) { b.push(q, y, zc, s < 0 ? 0 : Math.PI); parkedCar(b, rng); b.pop(); } }
    }
  });
}
/** National flag on a stepped plinth. */
export function flag(l: Local, x: number, z: number, h = 11): void {
  if (l.lod === 2) return;
  l.at(x, z, 0, 0, () => { const { b } = l; b.cyl(0, -0.5, 0, 1.5, 1.5, 0.8, 0xb7a894, S.stone, 12).cyl(0, 0.3, 0, 1, 1, 0.3, 0xd9d2c2, S.stone, 12).cyl(0, 0.6, 0, 0.08, 0.05, h, 0xd7dadb, S.car, 7, false).solid(0, 0, 0, 1.6, 1, 1.6); for (const [i, c] of [0x1f8a3a, 0xf6f6f2, 0xf08a2a].entries()) for (const f of [0, 1]) b.quad([f ? 2.7 : 0.05, h - 1.2 + i * 0.6 - (f ? 0.18 : 0), f ? 0.25 : 0], [f ? 0.05 : 2.7, h - 1.2 + i * 0.6 - (f ? 0 : 0.18), f ? 0 : 0.25], [f ? 0.05 : 2.7, h - 0.6 + i * 0.6 - (f ? 0 : 0.18), f ? 0 : 0.25], [f ? 2.7 : 0.05, h - 0.6 + i * 0.6 - (f ? 0.18 : 0), f ? 0.25 : 0], c, S.stripe); });
}
/** Lamps, benches or planting at given spots. */
export const place = (l: Local, id: Parameters<typeof put>[1], spots: readonly (readonly [number, number, number?])[], color?: number): void => { if (l.lod < 2) for (const [x, z, a] of spots) l.at(x, z, 0, 0, () => put(l.b, id, 0, 0, 0, a ?? 0, color)); };
/** Glazed double doors with a step-free ramp. Interiors will open behind these in a later phase. */
export function entrance(l: Pick<Local, 'b' | 'lod'>, x: number, z: number, y: number, w = 3.6, glass = true): void {
  const { b } = l; if (l.lod === 2) return;
  b.box(x, y, z + 0.06, w + 0.4, 2.9, 0.14, 0x3a4348, S.car, { faces: 'frlt' }).box(x, y + 0.05, z + 0.14, w, 2.7, 0.04, glass ? 0x2b4650 : 0x5d3a24, glass ? S.glass : S.wood, { faces: 'f' }); for (const s of [-0.5, 0, 0.5]) b.box(x + s * w, y, z + 0.18, 0.07, 2.75, 0.05, 0xd5dadb, S.car, { faces: 'frl' });
  const run = Math.max(1.2, y * 7); b.quad([x - w / 2 - 0.6, 0.02, z + 2.2 + run], [x + w / 2 + 0.6, 0.02, z + 2.2 + run], [x + w / 2 + 0.6, y, z + 2.2], [x - w / 2 - 0.6, y, z + 2.2], 0xb0aaa0, S.concrete).box(x, 0, z + 1.1, w + 1.2, y, 2.2, 0xb0aaa0, S.floor);
  if (!l.lod) { const n = Math.ceil(y / 0.18); b.solid(x, 0, z + 1.1, w + 1.2, y, 2.2); for (let i = 0; i < n; i++) b.solid(x, 0, z + 2.2 + ((i + 0.5) * run) / n, w + 1.2, y * (1 - (i + 0.5) / n), run / n); }
}
export const yardBox = (b: MeshBuilder, w: number, d: number) => { b.box(0, -1, 0, w, 1.05, d, 0xb7a077, S.paving).solid(0, -1, 0, w, 1.05, d); };
