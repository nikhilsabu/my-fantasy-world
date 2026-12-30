import { SITES, type Site, type SiteKind } from '../../config/masterplan';
import type { SignId } from '../../config/signs';
import type { MeshBuilder } from '../../world/generation/MeshBuilder';
import type { Rng } from '../../utils/rng';
import type { PlantLists } from '../../nature/trees';
import { CONCRETE, LATERITE, parapet, S, sign, TILE, WOOD } from '../kit';
import { busStand, railwayStation } from '../../world/districts/station';
import { airport } from '../../infrastructure/airport/airport';
import { parkedCar } from '../../infrastructure/props';

export interface SiteCtx { b: MeshBuilder; rng: Rng; lod: 0 | 1 | 2; ground(x: number, z: number): number; plants: PlantLists; glow: number[] }

const YAW = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 } as const;

export function buildSite(s: Site, c: SiteCtx): void {
  if (s.kind === 'railway-station') return railwayStation(c);
  if (s.kind === 'bus-terminal') return busStand(c);
  if (s.kind === 'airport') return airport(c);
  const { b } = c, cx = (s.rect[0] + s.rect[2]) / 2, cz = (s.rect[1] + s.rect[3]) / 2, ew = s.face === 'e' || s.face === 'w';
  const W = ew ? s.rect[3] - s.rect[1] : s.rect[2] - s.rect[0], D = ew ? s.rect[2] - s.rect[0] : s.rect[3] - s.rect[1], yaw = YAW[s.face];
  // Highest ground under a footprint given in site coordinates; everything gets a deep plinth.
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const gy = (x: number, z: number, w = 0, d = 0) => { let h = -1e9; for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0, 0.5]) { const lx = x + u * w, lz = z + v * d; h = Math.max(h, c.ground(cx + lx * cs + lz * sn, cz - lx * sn + lz * cs)); } return h; };
  const at = (x: number, z: number, w: number, d: number, f: () => void) => { const y = gy(x, z, w, d); b.push(x, y, z); b.ground = y; if (w) b.box(0, -4, 0, w, 4.05, d, CONCRETE, S.paint, { faces: 'fbrl' }); f(); b.pop(); b.ground = -1e9; };
  const tree = (kind: keyof PlantLists, x: number, z: number, k: number) => { const X = cx + x * cs + z * sn, Z = cz - x * sn + z * cs; c.plants[kind].push(X, c.ground(X, Z) - 0.1, Z, c.rng.range(0, 6.3), k, c.rng.next()); };
  b.push(cx, 0, cz, yaw);
  BUILD[s.kind]?.({ ...c, W, D, at, tree, gy });
  b.pop();
}

interface Local extends SiteCtx { W: number; D: number; at(x: number, z: number, w: number, d: number, f: () => void): void; tree(k: keyof PlantLists, x: number, z: number, s: number): void; gy(x: number, z: number, w?: number, d?: number): number }

/** Tiled-roof civic block with an arcaded veranda, used by schools, offices and stations. */
function civic(l: Local, w: number, d: number, floors: number, wall: number, id: SignId | null, tiled = true): void {
  const { b, lod } = l, fh = 3.7, H = 0.5 + floors * fh;
  b.box(0, 0, 0, w + 1, 0.5, d + 1, 0x8f4a38).solid(0, 0, 0, w, H, d);
  b.box(0, 0.5, 0, w, H - 0.5, d, wall, S.windows, { faces: 'fbrl', bay: [3.2, fh] });
  if (tiled) b.hip(0, H, 0, w, d, d * 0.3, 1.1, TILE[floors % TILE.length]!, S.tile, 0.25); else { b.quad([-w / 2, H, d / 2], [w / 2, H, d / 2], [w / 2, H, -d / 2], [-w / 2, H, -d / 2], CONCRETE); parapet(b, H, w, d, wall, 1); }
  if (lod === 2) return;
  for (let f = 1; f <= floors; f++) b.box(0, 0.5 + f * fh - 0.25, d / 2 + 1.3, w, 0.22, 2.6, 0xf2ecdc, S.paint, { faces: 'frltu' });
  const n = Math.round(w / 4.2);
  for (let i = 0; i <= n; i++) b.box(-w / 2 + 0.25 + (i * (w - 0.5)) / n, 0, d / 2 + 2.4, 0.42, H - 0.2, 0.42, 0xf2ecdc, S.paint, { faces: 'fbrl' });
  for (let f = 1; f < floors; f++) b.box(0, 0.5 + f * fh, d / 2 + 2.45, w, 0.95, 0.08, 0x7a3a2a, S.stripe, { faces: 'fb' });
  b.wall(-3.4, 0, d / 2 + 6, 0.7, 4.2, 0.7, wall).wall(3.4, 0, d / 2 + 6, 0.7, 4.2, 0.7, wall).box(0, 4.2, d / 2 + 4.4, 8.6, 0.7, 4.4, 0xf2ecdc, S.paint, { faces: 'fbrltu' });
  if (id) sign(b, id, 0, 4.95, d / 2 + 6.4, Math.min(12, w * 0.5), Math.min(2.2, w * 0.1));
}
function wallRing(l: Local, color: number, h = 1.6): void {
  const { b, W, D, lod, gy } = l;
  if (lod === 2) return;
  const run = (x0: number, z0: number, x1: number, z1: number) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 12)); for (let i = 0; i < n; i++) { const x = x0 + ((x1 - x0) * (i + 0.5)) / n, z = z0 + ((z1 - z0) * (i + 0.5)) / n, lx = Math.abs(x1 - x0) / n || 0.25, lz = Math.abs(z1 - z0) / n || 0.25; const y = gy(x, z, lx, lz); b.push(x, y, z).wall(0, -1.5, 0, lx, h + 1.5, lz, color).pop(); } };
  const a = W / 2 - 1, d = D / 2 - 1;
  run(-a, d, -5, d); run(5, d, a, d); run(-a, -d, a, -d); run(-a, -d, -a, d); run(a, -d, a, d);
}
const yard = (l: Local, x: number, z: number, w: number, d: number, col = 0x9a958a, t: number = S.paving) => l.at(x, z, 0, 0, () => { const y = l.gy(x, z, w, d) - l.gy(x, z) + 0.05; l.b.box(0, y - 2, 0, w, 2, d, col, t).solid(0, y - 2, 0, w, 2, d); });

const BUILD: Partial<Record<SiteKind, (l: Local) => void>> = {
  park(l) {
    const { b, rng, W, D, lod, at, tree, gy } = l;
    // Curved walking and cycling loops draped on the ground.
    const loop = (rx: number, rz: number, w: number, col: number) => { const n = 72; for (let i = 0; i < n; i++) { const p = (k: number, o: number) => { const a = (k / n) * 6.28319, r = 1 + 0.07 * Math.sin(a * 3), x = Math.cos(a) * (rx + o) * r, z = Math.sin(a) * (rz + o) * r; return [x, gy(x, z) + 0.09, z] as const; }; b.quad(p(i + 1, 0), p(i + 1, w), p(i, w), p(i, 0), col, S.paving); } };
    loop(W * 0.43, D * 0.41, 4, 0x9a5a48); loop(W * 0.43 - 6, D * 0.41 - 6, 3, 0xb7a894); loop(W * 0.2, D * 0.18, 3, 0xb7a894);
    for (let k = 0; k < 4; k++) { const n = 22; for (let i = 0; i < n; i++) { const p = (j: number, o: number) => { const t = j / n, r = 0.18 + t * 0.24, a = k * 1.5708 + 0.78 + Math.sin(t * 3) * 0.25, x = Math.cos(a) * r * W + Math.sin(a) * o, z = Math.sin(a) * r * D - Math.cos(a) * o; return [x, gy(x, z) + 0.1, z] as const; }; b.quad(p(i, -1.3), p(i, 1.3), p(i + 1, 1.3), p(i + 1, -1.3), 0xb7a894, S.paving); b.quad(p(i, 1.3), p(i, -1.3), p(i + 1, -1.3), p(i + 1, 1.3), 0xb7a894, S.paving); } }
    // Lake with a stone edge, and a tiered fountain.
    at(0, 0, 0, 0, () => { const N = 40, R = (a: number) => 1 + 0.12 * Math.sin(a * 2 + 1) + 0.08 * Math.sin(a * 3), pt = (i: number, k: number, y: number) => { const a = (i / N) * 6.28319; return [Math.cos(a) * W * 0.155 * R(a) * k, y, Math.sin(a) * D * 0.135 * R(a) * k] as const; }; for (let i = 0; i < N; i++) { b.tri([0, 0.42, 0], pt(i + 1, 1, 0.42), pt(i, 1, 0.42), 0x2f6f73, S.glass); b.quad(pt(i + 1, 1, 0.6), pt(i + 1, 1.05, 0.6), pt(i, 1.05, 0.6), pt(i, 1, 0.6), 0xb0a894); b.quad(pt(i + 1, 1.05, -1.6), pt(i, 1.05, -1.6), pt(i, 1.05, 0.6), pt(i + 1, 1.05, 0.6), 0x9a937f); } b.solid(0, 0, 0, W * 0.24, 0.8, D * 0.2); b.cyl(0, 0.4, 0, 5, 5, 0.5, 0xd9d0ba, S.paint, 20).cyl(0, 0.9, 0, 0.8, 0.5, 2.2, 0xd9d0ba).cyl(0, 3.1, 0, 0.6, 2.6, 0.4, 0xd9d0ba, S.paint, 16).cyl(0, 3.4, 0, 0.35, 0.12, 2.8, 0xe8f4f6, S.glass, 8); });
    for (const [x, z] of [[-W * 0.3, D * 0.22], [W * 0.31, -D * 0.2], [W * 0.27, D * 0.27]] as const) at(x, z, 9, 9, () => { b.cyl(0, 0, 0, 5, 5, 0.6, 0xb0a894, S.paint, 8); for (let i = 0; i < 8; i++) { const a = i * 0.7854; b.cyl(Math.cos(a) * 4, 0.6, Math.sin(a) * 4, 0.16, 0.14, 3, 0xefe6d2, S.paint, 6, false); } b.cyl(0, 3.6, 0, 5.4, 0.2, 2.6, 0xa4492c, S.tile, 8, false); });
    if (lod < 2) {
      // Playground, outdoor gym, benches, lamps, flower beds.
      const px = -W * 0.28, pz = -D * 0.24; yard(l, px, pz, 34, 24, 0xc9a36a, S.paint);
      at(px, pz, 0, 0, () => { b.push(0, 0.6, 0); for (const x of [-10, -5]) { b.beam([x, 0, -2], [x, 3, 0], 0.12, 0xc8364a).beam([x, 0, 2], [x, 3, 0], 0.12, 0xc8364a); } b.beam([-10, 3, 0], [-5, 3, 0], 0.12, 0xc8364a); for (const x of [-8.6, -6.4]) b.box(x, 0.6, 0, 0.5, 0.06, 0.3, 0x2a2a2a).beam([x, 0.6, 0], [x, 3, 0.02], 0.04, 0x555555); b.box(5, 0, 0, 1.4, 2.1, 1.4, 0x2f6fa8, S.stripe).quad([4.6, 0.2, 4.6], [5.4, 0.2, 4.6], [5.4, 2.1, 0.7], [4.6, 2.1, 0.7], 0xe8b82e).quad([5.4, 0.18, 4.6], [4.6, 0.18, 4.6], [4.6, 2.08, 0.7], [5.4, 2.08, 0.7], 0xe8b82e).cyl(11, 0, 0, 1.6, 1.6, 0.4, 0x3f8a4a, S.paint, 12); b.pop(); });
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, x = Math.cos(a) * W * 0.4, z = Math.sin(a) * D * 0.375; at(x, z, 0, 0, () => { b.cyl(0, 0, 0, 0.09, 0.06, 3.8, 0x24332c, S.paint, 5, false).box(0, 3.7, 0, 0.4, 0.45, 0.4, 0xffe2b0, S.lamp); b.push(1.6, 0, 0, -a).box(0, 0.4, 0, 0.5, 0.07, 1.8, 0x8a5a34, S.wood).box(0, 0, 0.6, 0.4, 0.4, 0.08, 0x3a3f41).box(0, 0, -0.6, 0.4, 0.4, 0.08, 0x3a3f41).pop(); }); }
      for (let i = 0; i < 46; i++) { const a = rng.range(0, 6.28), r = rng.range(0.19, 0.24); at(Math.cos(a) * W * r, Math.sin(a) * D * r, 0, 0, () => b.cyl(0, -0.2, 0, 0.9, 0.6, 0.65, rng.pick([0xd0405a, 0xe8a82e, 0xf0e8e0, 0xa8408a, 0xe86a2e]), S.leaf, 7)); }
      at(0, D / 2 - 6, 0, 0, () => { b.wall(-7, -1, 0, 1.6, 7, 1.6, LATERITE).wall(7, -1, 0, 1.6, 7, 1.6, LATERITE); b.hip(0, 6, 0, 17, 2.4, 1.8, 0.7, 0xa4492c, S.tile, 0.7); sign(b, 'park', 0, 4.3, 0.7, 9, 1.7); });
    }
    for (let i = 0; i < 230; i++) { const x = rng.range(-W / 2 + 6, W / 2 - 6), z = rng.range(-D / 2 + 10, D / 2 - 10), r = Math.hypot(x / (W * 0.43), z / (D * 0.41)); if (r < 0.62 || Math.abs(r - 0.98) < 0.13 || (Math.abs(x + W * 0.28) < 22 && Math.abs(z + D * 0.24) < 17)) continue; tree(rng.chance(0.24) ? 'palm' : 'mango', x, z, rng.range(0.7, 1.25)); }
  },
  secretariat(l) {
    const { b, at, tree, lod } = l; wallRing(l, 0xefe6d2);
    at(0, -14, 124, 30, () => { civic(l, 122, 22, 3, 0xf6f1e4, 'secretariat'); b.push(0, 11.6, 4); b.box(0, 0, 0, 22, 5, 16, 0xf6f1e4, S.windows, { bay: [3, 5] }); b.hip(0, 5, 0, 22, 16, 6, 1.3, 0xa4492c, S.tile, 0.3); b.cyl(0, 10.6, 0, 1.6, 1.6, 3, 0xf6f1e4, S.paint, 10).cyl(0, 13.6, 0, 2, 0.1, 2.6, 0xb8892e, S.car, 10).pop(); });
    yard(l, 0, 24, 26, 34); if (lod < 2) for (let i = -5; i <= 5; i++) if (i) { tree('palm', i * 12, 34, 1); tree('mango', i * 12, 18, 0.8); }
  },
  hospital(l) {
    const { b, rng, at, W, D, lod, tree } = l; wallRing(l, 0xe4e8e6); yard(l, 0, D / 2 - 24, W - 20, 36, 0x55565a, S.tarmac);
    at(0, -14, 92, 26, () => { const H = 28; b.wall(0, 0, 0, 90, H, 24, 0xf4f3ee, S.windows, { bay: [3, 3.5], top: CONCRETE }); b.box(-20, 0, 12.4, 8, H + 4, 1.4, 0x2f8f8a); b.wall(0, 0, 18, 56, 5, 13, 0xdfe9ea, S.curtain, { bay: [2.4, 5], top: CONCRETE }); if (lod < 2) { for (let f = 1; f < 8; f++) b.box(6, f * 3.5, 12.3, 76, 0.4, 0.8, 0x2f8f8a, S.paint, { faces: 'frltu' }); sign(b, 'hospital', 14, H + 0.4, 11.6, 34, 4); b.box(-20, H - 5, 13.2, 1.2, 4.4, 0.3, 0xd0202a, S.led).box(-20, H - 3.4, 13.2, 4.4, 1.2, 0.3, 0xd0202a, S.led); b.box(0, 4.6, 28, 20, 0.5, 8, 0xffffff, S.paint, { faces: 'fbrltu' }); for (const x of [-9, 9]) b.wall(x, 0, 31, 0.6, 4.6, 0.6, 0xe4e4e0); } });
    at(-54, -26, 40, 40, () => b.wall(0, 0, 0, 36, 17.5, 36, 0xefe9dc, S.windows, { bay: [3, 3.5], top: CONCRETE })); at(56, -28, 34, 34, () => b.wall(0, 0, 0, 32, 14, 32, 0xefe9dc, S.windows, { bay: [3, 3.5], top: CONCRETE }));
    if (lod === 0) for (let i = 0; i < 18; i++) if (rng.chance(0.7)) at(-60 + i * 7, D / 2 - 14, 0, 0, () => { b.push(0, 0.6, 0); parkedCar(b, rng); b.pop(); });
    for (let i = 0; i < 9; i++) tree('mango', -72 + i * 18, D / 2 - 5, 0.7);
  },
  university(l) {
    const { at, tree, W, D, rng, b } = l; wallRing(l, LATERITE);
    at(0, -40, 134, 30, () => { civic(l, 130, 20, 3, 0xe9d3a6, 'university'); b.push(0, 11.6, 0).box(0, 0, 0, 12, 13, 12, 0xe9d3a6, S.windows, { bay: [3, 4.3] }); b.hip(0, 13, 0, 12, 12, 7, 1, 0xa4492c); b.drum(0, 9.5, 6.1, 1.7, 0.2, 0xfaf6ea, 20, 'z').pop(); });
    for (const s of [-1, 1]) at(s * 82, 18, 26, 74, () => { b.push(0, 0, 0, -s * Math.PI / 2); civic(l, 70, 18, 2, 0xf0e2c0, null); b.pop(); });
    for (let i = 0; i < 34; i++) tree(rng.chance(0.3) ? 'palm' : 'mango', rng.range(-W * 0.26, W * 0.26), rng.range(-8, D / 2 - 8), rng.range(0.8, 1.3));
  },
  school(l) { wallRing(l, 0xf3e3a8); l.at(0, -26, 88, 18, () => civic(l, 84, 12, 2, 0xf3e3a8, 'school')); l.at(-46, 14, 16, 50, () => { l.b.push(0, 0, 0, Math.PI / 2); civic(l, 46, 11, 2, 0xf3e3a8, null); l.b.pop(); }); for (let i = 0; i < 9; i++) l.tree('mango', 46, -30 + i * 9, 0.9); },
  stadium(l) {
    const { b, at, W, D, lod, tree, glow } = l;
    at(0, 0, 0, 0, () => {
      const N = 56, base = -2, rx = W * 0.27, rz = D * 0.29, P = (i: number, k: number, y: number) => { const a = (i / N) * 6.28319, e = 0.82, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** e * (rx + k), y, Math.sign(s) * Math.abs(s) ** e * (rz + k)] as const; };
      const y0 = 1.2;
      for (let i = 0; i < N; i++) {
        b.tri([0, y0, 0], P(i + 1, -9, y0), P(i, -9, y0), i % 2 ? 0x4f8f3a : 0x5a9a44, S.leaf); b.quad(P(i + 1, -9, y0), P(i + 1, 0, y0), P(i, 0, y0), P(i, -9, y0), 0xb0533a, S.paint);
        for (let t = 0; t < 6; t++) { const k = t * 4, y = y0 + 1 + t * 2.1; b.quad(P(i + 1, k, y), P(i + 1, k + 4, y), P(i, k + 4, y), P(i, k, y), t % 2 ? 0xc9c4b6 : [0x2f7a4a, 0xe0b04a, 0xd9d4c6][i % 3]!, S.stripe); b.quad(P(i, k, y - 2.1), P(i + 1, k, y - 2.1), P(i + 1, k, y), P(i, k, y), 0xa8a296); }
        b.quad(P(i + 1, 24.5, base), P(i, 24.5, base), P(i, 24.5, 15), P(i + 1, 24.5, 15), 0xe4dfd2, S.windows, [i * 2, 0, i * 2 + 2, 4]);
        b.quad(P(i + 1, 12, 20.5), P(i + 1, 27, 17.8), P(i, 27, 17.8), P(i, 12, 20.5), 0xe9ebe8, S.metal); b.quad(P(i, 12, 20.4), P(i, 27, 17.7), P(i + 1, 27, 17.7), P(i + 1, 12, 20.4), 0xc9ccc8, S.metal);
        if (lod < 2 && i % 2 === 0) b.beam(P(i, 24.5, 14), P(i, 12, 20.3), 0.35, 0x8b9196).beam(P(i, 24.5, 14), P(i, 27, 17.7), 0.35, 0x8b9196);
      }
      b.solid(0, 0, rz + 22, rx * 1.4, 15, 6).solid(0, 0, -rz - 22, rx * 1.4, 15, 6).solid(rx + 22, 0, 0, 6, 15, rz * 1.4).solid(-rx - 22, 0, 0, 6, 15, rz * 1.4);
      b.solid(0, -1, 0, rx * 1.8, 2.2, rz * 1.8);
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const x = sx * (rx + 20), z = sz * (rz + 20); b.cyl(x, -2, z, 1, 0.6, 42, 0xd7d9d6, S.paint, 8, false).push(x, 38, z, Math.atan2(-x, -z)).box(0, 0, 0.6, 9, 5, 0.6, 0xf4f0dc, S.lamp).pop(); }
      sign(b, 'stadium', 0, 9, rz + 25.2, 26, 5);
    });
    glow.push(640, l.ground(640, -580) + 1.4, -580, 60);
    for (let i = 0; i < 16; i++) tree('mango', -W / 2 + 8 + i * 15, D / 2 - 8, 0.8);
  },
  mall(l) {
    const { b, at, W, D, lod, tree } = l; yard(l, 0, D / 2 - 18, W - 4, 32);
    at(0, -14, W - 14, D - 44, () => { const w = W - 16, d = D - 46; b.wall(0, 0, 0, w, 20, d, 0xe9e4d8, S.paint, { top: CONCRETE }); b.box(w * 0.12, 1, d / 2 + 0.4, w * 0.5, 17.5, 1, 0x3f6878, S.curtain, { faces: 'frlt', bay: [2, 4.4] }); b.box(-w * 0.32, 0, d / 2 + 1.4, w * 0.26, 23, 3.2, 0xb8452e); b.box(w * 0.43, 4, d / 2 + 0.7, w * 0.1, 13, 1.4, 0x1a1d24); if (lod < 2) { sign(b, 'mall', w * 0.12, 18.2, d / 2 + 1.4, 26, 4.6); for (const k of [0, 1, 2]) sign(b, (['ad1', 'ad2', 'ad3'] as const)[k]!, -w * 0.32, 4 + k * 5.6, d / 2 + 3.2, w * 0.23, 4.6); b.box(w * 0.12, 5, d / 2 + 4, w * 0.5, 0.4, 7, 0xf4f1ea, S.paint, { faces: 'fbrltu' }); b.box(0, 20, -d * 0.1, w * 0.5, 3.4, d * 0.3, 0xc9ccc8, S.metal); } });
    for (let i = 0; i < 9; i++) tree('palm', -W / 2 + 12 + i * 16, D / 2 - 6, 0.9);
  },
  cinema(l) { const { b, at } = l; at(0, -6, 44, 32, () => { b.wall(0, 0, 0, 42, 13, 30, 0xd9a0a0, S.paint, { top: CONCRETE }); b.wall(0, 0, 16.5, 34, 5, 4, 0x6a1f3a, S.shop, { bay: [4.2, 5] }); for (let i = 0; i < 7; i++) b.box(-15 + i * 5, 5, 15.4, 0.8, 11 + (3 - Math.abs(3 - i)) * 1.4, 1, 0xf2c230); sign(b, 'cinema', 0, 9, 16.1, 20, 4); sign(b, 'ad3', -11, 5.6, 16, 8, 2.6); sign(b, 'ad2', 11, 5.6, 16, 8, 2.6); }); },
  temple(l) {
    const { b, at, tree, lod } = l; wallRing(l, LATERITE, 2);
    // Kerala temple: round sreekovil, square nalambalam, gopuram and lamp tower.
    at(0, -8, 54, 40, () => { yardBox(b, 52, 38); for (const s of [-1, 1]) { b.wall(s * 21, 0, 0, 5, 3, 34, 0xefe6d2, S.stripe); b.hip(s * 21, 3, 0, 5, 34, 2.2, 1, 0xa4492c); b.wall(s * 13.5, 0, 14.5, 17, 3, 5, 0xefe6d2, S.stripe); b.hip(s * 13.5, 3, 14.5, 17, 5, 2.2, 1, 0xa4492c); } b.wall(0, 0, -14.5, 42, 3, 5, 0xefe6d2, S.stripe); b.hip(0, 3, -14.5, 42, 5, 2.2, 1, 0xa4492c); b.cyl(0, 0, -1, 6.4, 6.4, 1.4, 0x8a7f70, S.paint, 20).cyl(0, 1.4, -1, 4.8, 4.8, 3.2, 0xf2ead6, S.stripe, 20).cyl(0, 4.2, -1, 7.2, 0.2, 5.8, 0x9a4128, S.tile, 20, false).cyl(0, 9.9, -1, 0.35, 0.1, 1.5, 0xd9a62e, S.car, 8).solid(0, 0, -1, 9, 6, 9); });
    at(0, 26, 14, 8, () => { b.wall(-5, 0, 0, 3.6, 4.6, 6, 0xefe6d2, S.stripe).wall(5, 0, 0, 3.6, 4.6, 6, 0xefe6d2, S.stripe).box(0, 4, 0, 13.6, 2.8, 6, 0xefe6d2, S.windows, { faces: 'fbrlu', bay: [2.6, 2.8] }); b.hip(0, 6.8, 0, 13.6, 6, 3.6, 1.3, 0xa4492c, S.tile, 0.5); });
    if (lod < 2) at(0, 17, 0, 0, () => { b.cyl(0, -0.2, 0, 1.1, 0.8, 0.8, 0x6b6257, S.paint, 10).cyl(0, 0.6, 0, 0.14, 0.12, 11, 0xd9a62e, S.car, 8); for (let i = 0; i < 5; i++) b.cyl(4.6, 0.3 + i * 0.6, 0, 0.8 - i * 0.12, 0.7 - i * 0.12, 0.14, 0x4a443c, S.paint, 10); });
    for (const [x, z] of [[-34, -30], [34, -28], [-34, 20], [36, 24], [30, 40]] as const) tree(x > 0 ? 'mango' : 'palm', x * 0.95, z, 1.35);
  },
  church(l) { const { b, at, tree } = l; wallRing(l, 0xefe6d2, 1.2); at(0, -8, 20, 42, () => { b.wall(0, 0, 0, 16, 9, 36, 0xf7f4ec, S.windows, { bay: [4, 9], faces: 'fbrl' }); b.hip(0, 9, 0, 16, 36, 6, 0.7, 0xa4492c, S.tile, 1); b.wall(0, 0, 18.6, 18, 12, 1.6, 0xf7f4ec); b.tri([-6.5, 12, 19.41], [6.5, 12, 19.41], [0, 18, 19.41], 0xf7f4ec); b.tri([6.5, 12, 17.8], [-6.5, 12, 17.8], [0, 18, 17.8], 0xf7f4ec); for (const s of [-1, 1]) b.wall(s * 8.4, 0, 18.6, 3.4, 17, 3.4, 0xf7f4ec, S.windows, { bay: [3.4, 5.6] }).cyl(s * 8.4, 17, 18.6, 2, 0.1, 5, 0x9a4128, S.tile, 8, false); b.box(0, 18, 18.8, 0.22, 2.6, 0.22, 0x3a2a1c).box(0, 19.5, 18.8, 1.3, 0.22, 0.22, 0x3a2a1c).box(0, 0, 19.45, 3, 4.4, 0.1, WOOD, S.wood, { faces: 'f' }).drum(0, 9.4, 19.45, 1.5, 0.12, 0x2f5f8f, 16, 'z'); }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) tree('palm', s * 19, -25 + i * 15, 1); },
  mosque(l) { const { b, at, tree } = l; wallRing(l, 0xefe6d2, 1.2); at(0, -4, 34, 30, () => { b.wall(0, 0, 0, 30, 8.5, 24, 0xf6f6f0, S.windows, { bay: [3.7, 8.5], top: 0xdfe6da }); parapet(b, 8.5, 30, 24, 0x3f8a5a, 0.8); b.cyl(0, 8.5, 0, 5, 5, 1.8, 0xf6f6f0, S.paint, 18, false).cyl(0, 10.3, 0, 5.1, 4.2, 2.4, 0x3f8a5a, S.car, 18, false).cyl(0, 12.7, 0, 4.2, 2, 1.9, 0x3f8a5a, S.car, 18, false).cyl(0, 14.6, 0, 2, 0.1, 0.9, 0x3f8a5a, S.car, 18, false).cyl(0, 15.4, 0, 0.1, 0.05, 1.6, 0xd9a62e, S.car, 6); for (const s of [-1, 1]) b.cyl(s * 15.6, 0, 12.6, 1.4, 1.1, 20, 0xf6f6f0, S.paint, 10).cyl(s * 15.6, 20, 12.6, 1.9, 1.9, 0.5, 0x3f8a5a, S.paint, 10).cyl(s * 15.6, 20.5, 12.6, 1, 1, 2.6, 0xf6f6f0, S.paint, 10).cyl(s * 15.6, 23.1, 12.6, 1.2, 0.1, 2.2, 0x3f8a5a, S.car, 10, false); b.box(0, 0, 13.4, 16, 5, 3, 0xf6f6f0, S.shop, { bay: [4, 5], topType: S.paint }); }); tree('palm', -20, 18, 1); tree('palm', 20, 18, 1.1); },
  police(l) { wallRing(l, 0xe4dccb); l.at(0, -6, 36, 16, () => civic(l, 32, 12, 2, 0xefe0c4, 'police')); },
  fire(l) { const { b } = l; l.at(0, -5, 44, 18, () => { b.wall(0, 0, 0, 42, 7.5, 15, 0xf0e6d2, S.paint, { top: CONCRETE }); for (let i = 0; i < 4; i++) b.box(-15 + i * 9, 0, 7.6, 6, 5, 0.12, 0xb3261e, S.metal, { faces: 'f' }); sign(b, 'fire', 0, 5.6, 7.7, 9, 1.7); b.wall(18, 0, -2, 5, 17, 5, 0xc8230f, S.windows, { bay: [5, 5.6], top: CONCRETE }); }); },
  post(l) { l.at(0, -3, 26, 16, () => civic(l, 22, 11, 2, 0xf0d9c2, 'post')); },
  library(l) { l.at(0, -8, 46, 22, () => civic(l, 42, 17, 3, 0xe9efe2, 'library')); for (let i = 0; i < 5; i++) l.tree('mango', -20 + i * 10, 22, 0.8); },
  harbour(l) {
    const { b, at, D, W, rng, lod } = l; yard(l, 0, 0, W - 10, D - 8, 0x77746d, S.tarmac);
    const box = (x: number, z: number, n: number) => at(x, z, 0, 0, () => { for (let k = 0; k < n; k++) b.box(0, k * 2.6 + 0.6, 0, 12, 2.55, 2.45, rng.pick([0xa8432c, 0x2f5f8f, 0x3f7a4a, 0xc8a02e, 0x77706a]), S.metal, { faces: 'fbrlt' }); b.solid(0, 0, 0, 12, n * 2.6 + 0.6, 2.45); });
    for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) if (rng.chance(0.82)) box(-W / 2 + 30 + i * 22, -D / 2 + 60 + j * (lod === 2 ? 6 : 3.4), rng.int(1, 4));
    for (const x of [-100, -20, 60]) at(x, -D / 2 + 26, 0, 0, () => { for (const [a, d] of [[-9, -10], [9, -10], [-9, 10], [9, 10]] as const) b.box(a, 0, d, 1.4, 34, 1.4, 0x2f6f9a, S.paint, { faces: 'fbrl' }).solid(a, 0, d, 1.6, 10, 1.6); b.box(0, 34, -10, 3, 3, 78, 0x2f6f9a, S.stripe, { faces: 'fbrltu' }).box(0, 30, 6, 20, 1.6, 1.6, 0xe0b32c, S.stripe).box(0, 34, 9, 7, 6, 8, 0xe4e4e0).beam([0, 50, 0], [0, 37, -46], 0.5, 0x2f6f9a).beam([0, 50, 0], [0, 37, 26], 0.5, 0x2f6f9a).box(0, 34, 0, 1.4, 16, 1.4, 0x2f6f9a, S.paint, { faces: 'fbrl' }); });
    at(100, 30, 70, 40, () => { b.wall(0, 0, 0, 68, 11, 38, 0x9fb0b4, S.metal, { faces: 'fbrl' }); b.hip(0, 11, 0, 68, 38, 5, 0.6, 0x7a8a8f, S.metal, 1); sign(b, 'harbour', 0, 7, 19.3, 18, 3.4); });
  },
};
const yardBox = (b: MeshBuilder, w: number, d: number) => { b.box(0, -1, 0, w, 1.05, d, 0xb7a077, S.paving).solid(0, -1, 0, w, 1.05, d); };
export { SITES };
