import type { HomeKind } from '../../config/buildings';
import { parkedCar, twoWheeler } from '../../infrastructure/props';
import { approach, block, type BuildCtx, compound, CONCRETE, door, flatRoof, foundation, LATERITE, OXIDE, PAINT, parapet, pitched, put, railing, roofClutter, S, sign, steps, TILE, VIVID, waterTank, well, WOOD } from '../kit';

type Build = (c: BuildCtx, w: number, d: number) => void;
const LIME = [0xf7f3e8, 0xf2ead6, 0xf6ecd0, 0xe9efe2, 0xf0d9c2, 0xe3ecec, 0xf3e2b4], MODERN = [0xf5f2ea, 0xefe9dc, 0xe7e3da, 0xf0e2cd, 0xe9e6e0];
const gravel = (b: BuildCtx['b'], w: number, d: number, col: number, type: number) => b.quad([-w / 2 + 0.3, 0.025, d / 2 - 0.25], [w / 2 - 0.3, 0.025, d / 2 - 0.25], [w / 2 - 0.3, 0.025, -d / 2 + 0.3], [-w / 2 + 0.3, 0.025, -d / 2 + 0.3], col, type);

/** Path or drive from the gate to a point in front of the house. */
function drive({ b, gate, lod }: BuildCtx, d: number, x: number, z: number, w: number, color: number, type: number): void {
  if (lod === 2) return;
  const z0 = d / 2 - 0.2, m = (z0 + z) / 2, y = 0.045, h = w / 2;
  b.quad([gate - h, y, z0], [gate + h, y, z0], [gate + h, y, m], [gate - h, y, m], color, type); if (Math.abs(x - gate) > 0.4) b.quad([Math.min(x, gate) - h, y + 0.004, m + h * 0.5], [Math.max(x, gate) + h, y + 0.004, m + h * 0.5], [Math.max(x, gate) + h, y + 0.004, m - h * 0.5], [Math.min(x, gate) - h, y + 0.004, m - h * 0.5], color, type); b.quad([x - h, y, m], [x + h, y, m], [x + h, y, z], [x - h, y, z], color, type);
}
/** Lower tiled roof over a pillared veranda along the front. */
function veranda({ b, lod }: BuildCtx, x: number, z: number, w: number, deep: number, y: number, tile: number, post: 'wood' | 'round' | 'square', open = 0, px = 0): void {
  if (lod === 2) return;
  const z1 = z + deep, e = y - 0.5, o = 0.45;
  b.quad([x - w / 2 - o, e, z1 + o], [x + w / 2 + o, e, z1 + o], [x + w / 2 + 0.2, y + 0.55, z], [x - w / 2 - 0.2, y + 0.55, z], tile, S.tile).quad([x + w / 2 + o, e - 0.05, z1 + o], [x - w / 2 - o, e - 0.05, z1 + o], [x - w / 2 - 0.2, y + 0.5, z], [x + w / 2 + 0.2, y + 0.5, z], WOOD, S.wood);
  for (const s of [-1, 1]) b.tri([x + (s * w) / 2 + s * 0.3, e, s > 0 ? z1 + o : z], [x + (s * w) / 2 + s * 0.3, s > 0 ? e : e, s > 0 ? z : z1 + o], [x + (s * w) / 2 + s * 0.2, y + 0.5, z], WOOD, S.wood);
  if (lod) return;
  b.box(x, e - 0.12, z1 + o, w + o * 2, 0.14, 0.05, WOOD, S.wood, { faces: 'fbu' }).box(x, e + 0.02, z1 + 0.05, w, 0.16, 0.14, WOOD, S.wood, { faces: 'fbu' });
  const n = Math.max(2, Math.round(w / 2.3));
  for (let i = 0; i <= n; i++) {
    const X = x - w / 2 + 0.15 + (i * (w - 0.3)) / n; if (open && Math.abs(X - px) < open / 2) continue;
    if (post === 'wood') b.box(X, 0, z1, 0.32, 0.4, 0.32, OXIDE, S.floor).cyl(X, 0.4, z1, 0.08, 0.065, e - 0.36, WOOD, S.wood, 8, false).cyl(X, e - 0.18, z1, 0.08, 0.15, 0.2, WOOD, S.wood, 8, false);
    else if (post === 'round') b.box(X, 0, z1, 0.38, 0.28, 0.38, OXIDE, S.floor).cyl(X, 0.28, z1, 0.15, 0.12, e - 0.3, 0xf4eee0, S.paint, 10, false).box(X, e - 0.14, z1, 0.36, 0.14, 0.36, 0xf4eee0);
    else b.box(X, 0, z1, 0.3, e, 0.3, 0xf4eee0, S.paint, { faces: 'fbrl' });
  }
}
/** Gabled porch with carved boarding, standing in front of a veranda. */
function porch({ b, lod }: BuildCtx, x: number, z0: number, z1: number, w: number, y: number, tile: number): void {
  if (lod === 2) return; const t = y + w * 0.42, e = y - 0.25, h = w / 2 + 0.35;
  b.quad([x + h, e, z1], [x + h, e, z0], [x, t, z0], [x, t, z1], tile, S.tile).quad([x - h, e, z0], [x - h, e, z1], [x, t, z1], [x, t, z0], tile, S.tile).quad([x + h, e - 0.05, z0], [x + h, e - 0.05, z1], [x, t - 0.05, z1], [x, t - 0.05, z0], WOOD, S.wood).quad([x - h, e - 0.05, z1], [x - h, e - 0.05, z0], [x, t - 0.05, z0], [x, t - 0.05, z1], WOOD, S.wood);
  b.tri([x - h + 0.2, e, z1 - 0.2], [x + h - 0.2, e, z1 - 0.2], [x, t - 0.08, z1 - 0.2], 0x6f452b, S.wood);
  if (lod) return;
  b.beam([x - h, e, z1], [x, t + 0.03, z1], 0.14, 0x4a2c18, S.wood).beam([x + h, e, z1], [x, t + 0.03, z1], 0.14, 0x4a2c18, S.wood).box(x, t - 0.3, z1 + 0.02, 0.1, 0.7, 0.06, 0xb8862e, S.car);
  for (const s of [-1, 1]) b.box(x + (s * w) / 2, -0.45, z1 - 0.35, 0.44, 0.7, 0.44, OXIDE, S.floor).cyl(x + (s * w) / 2, 0.25, z1 - 0.35, 0.17, 0.13, e - 0.2, 0xf4eee0, S.paint, 12, false).solid(x + (s * w) / 2, 0, z1 - 0.35, 0.36, 2.4, 0.36);
}
function carPorch(c: BuildCtx, x: number, z: number, w: number, d: number, y: number, color: number, post: number, type: number = S.paint): void {
  const { b, rng, lod } = c; if (lod === 2) return;
  b.box(x, y, z, w, 0.22, d, color, S.paint, { faces: 'fbrltu' }); if (lod) return;
  for (const s of [-1, 1]) b.wall(x + s * (w / 2 - 0.25), 0, z + d / 2 - 0.35, 0.36, y, 0.36, post, type, { faces: 'fbrl' });
  b.quad([x - w / 2, 0.05, z + d / 2], [x + w / 2, 0.05, z + d / 2], [x + w / 2, 0.05, z - d / 2], [x - w / 2, 0.05, z - d / 2], 0xa8a294, S.floor);
  if (rng.chance(0.62)) { b.push(x, 0.05, z - 0.1, rng.chance(0.7) ? 0 : Math.PI); parkedCar(b, rng); b.pop(); } else { b.push(x + 0.8, 0.05, z, 0.2); twoWheeler(b, rng); b.pop(); }
}
/** Garden: shade trees behind, palms at the boundary, flowers and pots near the door. */
function garden(c: BuildCtx, w: number, d: number, kind: 'village' | 'neat' | 'small' | 'farm'): void {
  const { b, rng, plant, lod, gate } = c, x = w / 2 - 1.3, z = d / 2 - 1.3, s = gate > 0 ? -1 : 1;
  if (kind === 'small') { plant(rng.pick(['bush', 'flower', 'areca'] as const), s * x, z, rng.range(0.6, 0.9)); if (rng.chance(0.5)) plant('palm', -x + 0.2, -z + 0.2, rng.range(0.8, 1)); }
  else if (kind === 'neat') { plant('areca', s * x, z - 0.4, rng.range(0.7, 0.95)); plant('areca', s * (x - 1.5), z - 0.2, rng.range(0.55, 0.75)); if (rng.chance(0.7)) plant('palm', -x, -z, rng.range(0.85, 1.05)); if (rng.chance(0.45)) plant('mango', x - 0.6, -z + 1, rng.range(0.4, 0.55)); for (let i = 0; i < 5; i++) plant(i % 2 ? 'flower' : 'bush', s * (x - i * 0.9), z, rng.range(0.4, 0.7)); }
  else { plant('palm', -x, -z, rng.range(0.85, 1.15)); plant('palm', x, -z + 0.6, rng.range(0.8, 1.1)); if (rng.chance(0.6)) plant(rng.pick(['mango', 'jack'] as const), rng.chance(0.5) ? x - 0.8 : -x + 0.8, -z + 2.4, rng.range(0.5, 0.75)); if (rng.chance(0.65)) { plant('banana', x - 0.3, -z + 4.5, rng.range(0.8, 1.1)); plant('banana', x - 1.3, -z + 3.6, rng.range(0.7, 1)); } if (kind === 'farm' || rng.chance(0.4)) plant('areca', -x, 0, rng.range(0.9, 1.2)); for (let i = 0; i < 5; i++) plant(rng.pick(['bush', 'flower', 'flower'] as const), s * rng.range(1, x), z, rng.range(0.45, 0.8)); }
  if (lod === 0) for (let i = 0; i < 3; i++) if (rng.chance(0.6)) put(b, rng.pick(['potA', 'potB'] as const), s * (x - 0.4 - i * 0.7), 0.03, z - 1.2);
}
/** Tulsi platform in the front yard. */
const tulsi = (b: BuildCtx['b'], x: number, z: number) => { b.box(x, 0, z, 0.9, 0.3, 0.9, OXIDE, S.floor).box(x, 0.3, z, 0.6, 0.55, 0.6, 0xf0e6d0).box(x, 0.85, z, 0.72, 0.1, 0.72, OXIDE, S.floor).cyl(x, 0.95, z, 0.14, 0.22, 0.4, 0x4f7a35, S.leaf, 6); };

const H: Record<Exclude<HomeKind, 'flats' | 'tower'>, Build> = {
  /** Tiled roof house: raised plinth, veranda, gabled porch, well and tulsi platform. */
  traditional(c, w, d) {
    const { b, rng, lod } = c, W = w * rng.range(0.58, 0.68), D = d * 0.36, h = 3, two = rng.chance(0.3), tile = rng.pick(TILE), wall = rng.pick(LIME), s = c.gate > 0 ? 1 : -1, px = s * W * 0.17;
    gravel(b, w, d, 0xa9714e, S.soil); drive(c, d, px, D / 2 + 3.6 - d * 0.09, 1.6, 0xb0a48c, S.stone);
    b.push(0, 0, -d * 0.09); b.box(0, -2, 1, W + 1, 2.45, D + 3.2, 0x7d3a2a, S.laterite, { top: OXIDE, topType: S.floor }).solid(0, -2, 1, W + 1, 2.45, D + 3.2);
    b.push(0, 0.45, 0); block(c, { z: -0.2, w: W, d: D, floors: 1, fh: h, wall, dress: 'rlb' });
    if (two) { block(c, { y: h + 0.25, z: -0.5, w: W * 0.66, d: D * 0.72, floors: 1, fh: 2.7, wall, dress: 'f' }); pitched(c, 0, h, -0.2, W, D, D * 0.24, 0.9, tile, 0.1); pitched(c, 0, h + 2.95, -0.5, W * 0.66, D * 0.72, D * 0.32, 0.8, rng.pick(TILE), 0.6); }
    else pitched(c, 0, h, -0.2, W, D, D * 0.42, 0.9, tile, 0.5);
    veranda(c, 0, D / 2 - 0.2, W, 2.3, h - 0.3, tile, rng.chance(0.5) ? 'wood' : 'round', 3.4, px); porch(c, px, D / 2, D / 2 + 3.7, 3.4, h - 0.3, tile);
    if (!lod) { door(b, px, 0, D / 2 - 0.2); for (const q of [-1, 1]) b.box(px + q * 1.05, 0.02, D / 2 + 1.7, 0.3, 0.45, 1.6, OXIDE, S.floor); b.box(-px, 0, D / 2 + 0.2, 1.6, 0.44, 0.5, WOOD, S.wood); }
    b.pop(); if (!lod) steps(b, px, D / 2 + 2.6, 2.6, 0.45); b.pop();
    if (!lod) { well(b, -s * w * 0.34, -d * 0.34); tulsi(b, -s * w * 0.16, d * 0.33); if (rng.chance(0.4)) put(b, 'washing', s * w * 0.3, 0, -d * 0.36); }
    garden(c, w, d, 'village'); compound(c, w, d, rng.chance(0.6) ? LATERITE : 0xe4dcc6, 1.2, rng.chance(0.6) ? 'laterite' : 'plaster'); approach(c, d, 3.2);
  },
  /** Single-storey concrete house with a projecting sit-out and flat roof. */
  middle(c, w, d) {
    const { b, rng, lod } = c, W = w * 0.62, D = d * 0.42, h = 3.05, wall = rng.pick([...PAINT, ...VIVID]), trim = rng.pick([0xf6f2e8, 0x8a4a34, 0x5f7f8f]), s = c.gate > 0 ? 1 : -1, cx = c.gate;
    gravel(b, w, d, 0xa58a6c, S.soil); b.push(0, 0, -d * 0.08); foundation(b, W + 0.8, D + 0.8, 0x8d7f70);
    b.box(0, 0, 0, W + 0.6, 0.4, D + 0.6, 0x7a4a3a, S.floor).solid(0, 0, 0, W + 0.6, 0.4, D + 0.6);
    block(c, { y: 0.4, w: W, d: D, floors: 1, fh: h, wall, dress: 'frl', shade: trim }); block(c, { x: -s * W * 0.3, y: 0.4, z: D / 2 + 1, w: W * 0.4, d: 2, floors: 1, fh: h, wall, dress: 'f', shade: trim });
    const y = 0.4 + h; b.box(0, y, 0, W + 1.2, 0.14, D + 1.2, trim, S.paint, { faces: 'fbrltu', top: CONCRETE }).box(s * W * 0.2, y - 0.05, D / 2 + 1.4, W * 0.62, 0.16, 2.9, trim, S.paint, { faces: 'fbrltu' });
    if (lod < 2) { parapet(b, y + 0.14, W, D, wall, 0.75); if (rng.chance(0.4)) pitched(c, 0, y + 1, -D * 0.1, W * 0.96, D * 0.7, 1.3, 0.3, 0x7f8f96, 1, S.metal); else roofClutter(c, W, D, y + 0.14, 0, 0, true); }
    if (!lod) { for (const q of [0.02, 0.44]) b.wall(s * W * q, 0.4, D / 2 + 2.6, 0.26, h - 0.05, 0.26, trim, S.paint, { faces: 'fbrl' }); door(b, s * W * 0.12, 0.4, D / 2); b.box(s * W * 0.2, 0, D / 2 + 1.4, W * 0.62, 0.4, 2.8, 0x7a4a3a, S.floor, { faces: 'frlt' }).solid(s * W * 0.2, 0, D / 2 + 1.4, W * 0.62, 0.4, 2.8); steps(b, s * W * 0.2, D / 2 + 2.8, 1.8, 0.4, 0x7a4a3a); railing(b, s * W * 0.34, 0.4, D / 2 + 1.6, W * 0.26, 2.2, 1, wall); if (rng.chance(0.5)) { b.push(cx, 0.03, D / 2 + 4.4, 0.1); twoWheeler(b, rng); b.pop(); } }
    b.pop(); if (!lod && rng.chance(0.5)) well(b, -s * w * 0.36, -d * 0.36);
    garden(c, w, d, 'neat'); compound(c, w, d, rng.pick([0xefe9dc, 0xd8cdb8, 0xe6c9a0]), 1.3, rng.chance(0.25) ? 'steel' : 'plaster'); approach(c, d, 3.2);
  },
  /** Two-storey concrete house: stacked volumes, deep slabs, a car porch and balcony. */
  modern(c, w, d) {
    const { b, rng, lod } = c, W = w * 0.66, D = d * 0.44, fh = 3.1, wall = rng.pick(MODERN), accent = rng.pick([0x8a5a3a, 0x59606a, 0xa4553a, 0x6f7f5a]), s = c.gate > 0 ? 1 : -1, clad = rng.pick([S.stone, S.wood, S.brick, S.paint]), white = 0xf6f3ec, uw = W * 0.7, ux = -s * W * 0.15, tiled = rng.chance(0.35), y1 = 0.35 + fh, y2 = y1 + fh;
    gravel(b, w, d, 0xb0a696, S.paving); b.push(0, 0, -d * 0.12); foundation(b, W + 1, D + 1);
    b.wall(0, 0, 0, W + 0.4, 0.35, D + 0.4, 0x6d6a66, S.stone); block(c, { y: 0.35, w: W, d: D, floors: 1, fh, wall, dress: 'rl' }); b.box(0, y1 - 0.02, 0, W + 1.1, 0.24, D + 1.1, white, S.paint, { faces: 'fbrltu', top: CONCRETE });
    block(c, { x: ux, y: y1 + 0.2, z: -0.3, w: uw, d: D * 0.88, floors: 1, fh, wall, dress: 'frl', shade: white });
    if (tiled) pitched(c, ux, y2 + 0.2, -0.3, uw, D * 0.88, 2.1, 0.75, rng.pick(TILE), 0.35); else { b.box(ux, y2 + 0.2, -0.2, uw + 1.5, 0.26, D * 0.88 + 1.5, white, S.paint, { faces: 'fbrltu', top: CONCRETE }); if (lod < 2) roofClutter(c, uw * 0.8, D * 0.7, y2 + 0.46, ux, 0, true); }
    if (lod < 2) { b.box(-s * (W / 2 - 0.7), 0.35, D / 2 + 0.12, 1.4, fh * 2 + 1.1, 0.4, accent, clad); carPorch(c, s * W * 0.27, D / 2 + 2.7, W * 0.44, 5, y1 - 0.02, white, accent, clad); }
    if (!lod) { door(b, -s * W * 0.02, 0.35, D / 2, 1.3, 2.35, rng.pick([WOOD, 0x7a4a28])); steps(b, -s * W * 0.02, D / 2 + 0.1, 2.2, 0.35, 0x8d877c); railing(b, s * W * 0.27, y1 + 0.2, D / 2 + 2, W * 0.42, 3.4, rng.int(0, 2), wall); b.box(ux, y1 + 1, D * 0.44 - 0.27, uw * 0.42, 1.7, 0.1, 0x1b2428, S.curtain, { faces: 'f', bay: [0.9, 1.7] }); for (let i = 0; i < 5; i++) b.box(ux + uw * 0.28 + i * 0.22, y1 + 0.3, D * 0.44 - 0.22, 0.08, fh - 0.2, 0.2, accent, S.wood, { faces: 'frl' }); }
    b.pop(); garden(c, w, d, 'neat'); compound(c, w, d, rng.pick([0xefe9dc, 0xd8cdb8, 0xc9c2b4]), 1.5, rng.pick(['plaster', 'stone', 'steel'])); approach(c, d, 3.4, 0xa9a294, S.paving);
  },
  /** Large contemporary villa with a long cantilevered roof, double-height glass and a lawn. */
  luxury(c, w, d) {
    const { b, rng, lod } = c, W = w * 0.66, D = d * 0.4, fh = 3.4, wall = rng.pick(MODERN), s = c.gate > 0 ? 1 : -1, white = 0xf7f4ee, stone = rng.pick([0x8f8574, 0x6f6a62, 0xa8937a]), y1 = 0.5 + fh, y2 = y1 + fh;
    gravel(b, w, d, 0x5f8a3c, S.grass); drive(c, d, c.gate, D / 2 - d * 0.1 + 0.6, 3.6, 0xa39a8a, S.paving); b.push(0, 0, -d * 0.13); foundation(b, W + 2, D + 2);
    b.wall(0, 0, 0.6, W + 1.6, 0.5, D + 2.4, 0x7a746a, S.stone, { top: 0xc9c2b2, topType: S.floor }); block(c, { x: -s * W * 0.1, y: 0.5, w: W * 0.8, d: D, floors: 1, fh, wall, dress: 'rl' }); block(c, { x: s * W * 0.3, y: 0.5, z: -D * 0.12, w: W * 0.4, d: D * 0.76, floors: 2, fh, wall, dress: 'fr', shade: white });
    b.wall(-s * W * 0.02, 0.5, D / 2 - 0.1, W * 0.1, fh * 2 + 1.6, 0.8, stone, S.stone); block(c, { x: -s * W * 0.24, y: y1 + 0.3, z: 0.7, w: W * 0.5, d: D * 0.92, floors: 1, fh, wall, dress: 'l', shade: white });
    b.box(-s * W * 0.12, y1, 0.8, W * 0.92, 0.3, D + 2.4, white, S.paint, { faces: 'fbrltu', top: CONCRETE }).box(-s * W * 0.02, y2 + 0.3, 0.5, W * 1.08, 0.32, D + 2, white, S.paint, { faces: 'fbrltu', top: CONCRETE });
    if (lod < 2) { b.box(-s * W * 0.24, y1 + 0.3, D * 0.46 + 0.74, W * 0.42, fh - 0.3, 0.08, 0x3d5a62, S.curtain, { faces: 'f', bay: [1.3, fh - 0.3] }).box(s * W * 0.27, 0.7, D * 0.26 + 0.05, W * 0.3, fh * 1.7, 0.08, 0x3d5a62, S.curtain, { faces: 'f', bay: [1.2, 1.9] }); carPorch(c, -s * W * 0.3 * (c.gate * s > w * 0.12 ? -1 : 1), D / 2 + 3.6, W * 0.38, 5.6, y1, white, stone, S.stone); roofClutter(c, W * 0.5, D * 0.6, y2 + 0.62, 0, 0, true); }
    if (!lod) { railing(b, -s * W * 0.24, y1 + 0.3, D / 2 + 1.35, W * 0.5, 1.5, 2, wall); door(b, s * W * 0.07, 0.5, D / 2, 1.5, 2.6, 0x6b3f22); steps(b, s * W * 0.07, D / 2 + 1.75, 3, 0.5, 0xb0a896); for (const q of [-1, 1]) put(b, 'potA', s * W * 0.07 + q * 1.2, 0.5, D / 2 + 1.2); b.wall(-s * w * 0.36, -0.1, d * 0.4, 3, 0.35, 2, 0xc9c2b2, S.stone).box(-s * w * 0.36, 0.25, d * 0.4, 2.6, 0.02, 1.6, 0x2f7f8a, S.glass); }
    b.pop(); garden(c, w, d, 'neat'); if (!lod) for (let i = 0; i < 4; i++) put(b, 'hedge', -s * (w / 2 - 1.8 - i * 2), 0, d / 2 - 0.75); compound(c, w, d, rng.pick([0xe9e4d8, 0xc9c2b4]), 1.8, 'stone', 4); approach(c, d, 4, 0xa39a8a, S.paving);
  },
  /** Small house right on the road, often with a petty shop in the front room. */
  roadside(c, w, d) {
    const { b, rng, lod } = c, W = w * 0.8, D = d * 0.62, h = 2.8, wall = rng.pick(VIVID), sheet = rng.chance(0.4), shop = rng.chance(0.5), s = c.gate > 0 ? 1 : -1;
    gravel(b, w, d, 0xa9714e, S.soil); b.push(0, 0, -d * 0.12); b.wall(0, -2, 0.4, W + 0.5, 2.25, D + 1.2, 0x7d5a48, S.concrete, { top: OXIDE, topType: S.floor }); block(c, { y: 0.25, w: W, d: D, floors: 1, fh: h, wall, bay: 2.6, dress: 'frl' });
    pitched(c, 0, h + 0.25, 0.5, W, D + 1.2, sheet ? 1.2 : 1.9, 0.5, sheet ? 0x8a9396 : rng.pick(TILE), 1, sheet ? S.metal : S.tile);
    if (!lod) { if (shop) { b.box(-s * W * 0.22, 0.25, D / 2 + 0.03, W * 0.42, 2.4, 0.1, 0xe0d8c4, S.shop, { faces: 'f', bay: [W * 0.42, 2.9] }).quad([-s * W * 0.22 - W * 0.25, 2, D / 2 + 1.7], [-s * W * 0.22 + W * 0.25, 2, D / 2 + 1.7], [-s * W * 0.22 + W * 0.25, 2.6, D / 2 + 0.1], [-s * W * 0.22 - W * 0.25, 2.6, D / 2 + 0.1], 0x2f6f9a, S.stripe); sign(b, rng.pick(['tea3', 'super3', 'stationery'] as const), -s * W * 0.22, 2.55, D / 2 + 0.2, 2.6, 0.62); for (let i = 0; i < 3; i++) b.box(-s * W * 0.22 - 0.8 + i * 0.7, 0.25, D / 2 + 0.7, 0.5, 0.5 + 0.1 * i, 0.4, [0xc8481f, 0x3a6ea5, 0xd9b13a][i]!, S.car); } door(b, s * W * 0.24, 0.25, D / 2, 1, 2.05, rng.pick([0x2f5f7a, 0x5a7a4a, WOOD])); for (const q of [-1, 1]) b.box(q * W * 0.47, 0, D / 2 + 0.9, 0.16, h, 0.16, WOOD, S.wood, { faces: 'fbrl' }); }
    b.pop(); garden(c, w, d, 'small'); if (!lod) { waterTank(b, -s * w * 0.4, 0, -d * 0.4, 0x2f5f8f); if (rng.chance(0.6)) { b.push(s * w * 0.4, 0.03, d * 0.34, 1.2); twoWheeler(b, rng); b.pop(); } if (rng.chance(0.6)) put(b, 'washing', 0, 0, -d * 0.44); } approach(c, d, w * 0.7, 0xa9714e, S.soil, 0);
  },
  /** Old village house: laterite walls, low thatch or tile, cow shed and hayrick. */
  village(c, w, d) {
    const { b, rng, lod } = c, W = w * 0.52, D = d * 0.3, h = 2.6, thatch = rng.chance(0.35), wall = rng.chance(0.5) ? LATERITE : rng.pick([0xf0e8d4, 0xa9c4b8, 0xe2c79c]), s = c.gate > 0 ? 1 : -1, raw = wall === LATERITE;
    gravel(b, w, d, 0xa5684a, S.soil); b.push(0, 0, -d * 0.1); b.wall(0, -2, 0.8, W + 1, 2.4, D + 2.6, 0x8f4a35, S.laterite, { top: 0x7a3a2c, topType: S.floor });
    b.push(0, 0.4, 0); if (raw) { b.wall(0, 0, 0, W, h, D, wall, S.laterite, { faces: 'fbrl' }); if (!lod) for (const q of [-0.32, 0.05, 0.34]) b.box(s * W * q, 0.85, D / 2 + 0.03, 0.9, 1.1, 0.08, 0x3f2716, S.wood).box(s * W * q, 0.92, D / 2 + 0.06, 0.74, 0.96, 0.06, 0x17120e, S.stripe, { faces: 'f' }); } else block(c, { w: W, d: D, floors: 1, fh: h, wall, bay: 2.8, dress: '' });
    pitched(c, 0, h, 0.7, W, D + 1.8, (D + 1.8) * 0.42, 0.85, thatch ? 0x8b7348 : rng.pick(TILE), thatch ? 0.15 : 0.7, thatch ? S.thatch : S.tile);
    if (!lod) { door(b, -s * W * 0.14, 0, D / 2, 0.95, 1.95); const n = 5; for (let i = 0; i <= n; i++) b.cyl(-W / 2 + 0.2 + (i * (W - 0.4)) / n, 0, D / 2 + 1.7, 0.08, 0.07, h - 0.15, WOOD, S.wood, 7, false); b.box(s * W * 0.3, 0, D / 2 + 0.7, 1.7, 0.42, 0.6, OXIDE, S.floor); steps(b, -s * W * 0.14, D / 2 + 2, 1.6, 0.0001); }
    b.pop(); if (!lod) steps(b, -s * W * 0.14, D / 2 + 2.1, 1.6, 0.4, 0x8f4a35); b.pop();
    if (lod < 2) { b.push(s * w * 0.32, 0, -d * 0.36); for (const [x, z] of [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.1], [1.6, 1.1]] as const) b.box(x, 0, z, 0.14, 1.9, 0.14, WOOD, S.wood, { faces: 'fbrl' }); b.hip(0, 1.9, 0, 3.4, 2.4, 0.9, 0.3, 0x8b7348, S.thatch, 0.6).pop(); if (rng.chance(0.5)) b.cyl(-s * w * 0.36, 0, -d * 0.2, 1.3, 1.5, 1.5, 0xb09a5a, S.thatch, 10, false).cyl(-s * w * 0.36, 1.5, -d * 0.2, 1.5, 0.1, 1.7, 0xb09a5a, S.thatch, 10, false).solid(-s * w * 0.36, 0, -d * 0.2, 2.2, 2.5, 2.2); }
    if (!lod) { well(b, -s * w * 0.34, d * 0.1); if (rng.chance(0.5)) put(b, 'coconutHeap', s * w * 0.25, 0.02, d * 0.2); }
    garden(c, w, d, 'village'); if (rng.chance(0.65)) compound(c, w, d, LATERITE, 0.9, 'laterite', 2.6); approach(c, d, 2.4, 0xa5684a, S.soil);
  },
  /** Several villas behind one gate, sharing an internal lane. */
  gated(c, w, d) {
    const { b, rng, lod, plant } = c, wall = rng.pick(MODERN), accent = rng.pick([0x8a5a3a, 0xa4553a, 0x59606a]), tile = rng.pick(TILE), lane = 6;
    gravel(b, w, d, 0x5f8a3c, S.grass); b.quad([c.gate - 3, 0.05, d / 2], [c.gate + 3, 0.05, d / 2], [c.gate + 3, 0.05, 0], [c.gate - 3, 0.05, 0], 0x8f8a80, S.paving).quad([-w / 2 + 3, 0.055, lane / 2], [w / 2 - 3, 0.055, lane / 2], [w / 2 - 3, 0.055, -lane / 2], [-w / 2 + 3, 0.055, -lane / 2], 0x8f8a80, S.paving);
    const N = 4, pw = (w - 6) / N;
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
      const x = -w / 2 + 3 + (i + 0.5) * pw; if (s > 0 && Math.abs(x - c.gate) < pw / 2 + 2.6) continue;
      const seed = b.seed; b.seed = (seed + i * 41 + (s > 0 ? 90 : 0)) & 255; b.push(x, 0, s * (lane / 2 + 9), s > 0 ? Math.PI : 0);
      const W = pw - 3.2, D = 8.4, v = (i + (s > 0 ? 1 : 0)) % 2; foundation(b, W, D); block(c, { y: 0.2, w: W, d: D, floors: 1, fh: 3, wall, dress: 'f' }); block(c, { x: v ? W * 0.1 : -W * 0.1, y: 3.35, z: -0.3, w: W * 0.8, d: D * 0.86, floors: 1, fh: 3, wall, dress: 'f' }); b.box(0, 3.2, 0.5, W + 0.8, 0.18, D + 1.6, 0xf6f3ec, S.paint, { faces: 'fbrltu' });
      if (v) pitched(c, W * 0.1, 6.35, -0.3, W * 0.8, D * 0.86, 1.9, 0.6, tile, 0.5); else { b.box(-W * 0.1, 6.35, -0.2, W * 0.8 + 1, 0.22, D * 0.86 + 1, 0xf6f3ec, S.paint, { faces: 'fbrltu', top: CONCRETE }); if (lod < 2) waterTank(b, 0, 6.57, -1.5); }
      if (!lod) { b.box(v ? W * 0.34 : -W * 0.34, 0.2, D / 2 + 0.1, 1.1, 6.4, 0.3, accent, S.brick); door(b, 0, 0.2, D / 2); if (rng.chance(0.7)) { b.push(v ? -W * 0.24 : W * 0.24, 0.05, D / 2 + 2.6); parkedCar(b, rng); b.pop(); } } b.pop(); b.seed = seed;
      plant('areca', x + pw / 2 - 0.6, s * (lane / 2 + 1.4), 0.8); plant('flower', x - pw / 2 + 0.9, s * (lane / 2 + 1.1), 0.6);
    }
    if (lod < 2) { b.wall(c.gate - 3.9, 0, d / 2 - 1.4, 2.2, 2.7, 2.4, wall, S.windows, { bay: [2.2, 2.7] }).box(c.gate, 4.4, d / 2 - 0.7, 11, 0.9, 1.2, accent, S.brick, { faces: 'fbrltu' }); for (const s of [-1, 1]) b.wall(c.gate + s * 5, 0, d / 2 - 0.7, 0.9, 4.4, 1.1, accent, S.brick); sign(b, 'heights', c.gate, 4.45, d / 2 - 0.05, 3.2, 0.8); }
    for (let i = 0; i < 5; i++) plant('palm', -w / 2 + 2 + (i * (w - 4)) / 4, -d / 2 + 1.6, 1); compound(c, w, d, 0xe4dccb, 1.8, 'plaster', 6.4); approach(c, d, 6, 0x8f8a80, S.paving);
  },
  /** Nalukettu: four wings around an open court with a pool. */
  courtyard(c, w, d) {
    const { b, rng, lod, plant } = c, W = w * 0.72, D = d * 0.56, t = 4.2, h = 3.1, tile = rng.pick(TILE), wall = rng.pick(LIME), z0 = -d * 0.08, two = rng.chance(0.4);
    gravel(b, w, d, 0xa9714e, S.soil); b.push(0, 0, z0); b.box(0, -2, 0.8, W + 1.2, 2.5, D + 2.8, 0x7d3a2a, S.laterite, { top: OXIDE, topType: S.floor }).solid(0, -2, 0.8, W + 1.2, 2.5, D + 2.8);
    b.push(0, 0.5, 0); const wing = (x: number, z: number, ww: number, dd: number) => { block(c, { x, z, w: ww, d: dd, floors: 1, fh: h, wall, dress: '' }); };
    wing(0, D / 2 - t / 2, W, t); wing(0, -D / 2 + t / 2, W, t); wing(-W / 2 + t / 2, 0, t, D - t * 2); wing(W / 2 - t / 2, 0, t, D - t * 2);
    const ring = (y: number, rise: number) => { const o = 0.9, X = W / 2, Z = D / 2, e = y - 0.4, r = y + rise, m = t / 2, P = (sx: number, sz: number, k: number, yy: number): [number, number, number] => [sx * (X - k), yy, sz * (Z - k)]; for (const [a, q] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]] as const) { b.quad(P(a[0], a[1], -o, e), P(q[0], q[1], -o, e), P(q[0], q[1], m, r), P(a[0], a[1], m, r), tile, S.tile).quad(P(q[0], q[1], t + 0.6, e), P(a[0], a[1], t + 0.6, e), P(a[0], a[1], m, r), P(q[0], q[1], m, r), tile, S.tile).quad(P(q[0], q[1], -o, e - 0.04), P(a[0], a[1], -o, e - 0.04), P(a[0], a[1], t + 0.6, e - 0.04), P(q[0], q[1], t + 0.6, e - 0.04), WOOD, S.wood); if (lod < 2) b.beam(P(a[0], a[1], m, r + 0.03), P(q[0], q[1], m, r + 0.03), 0.2, 0x7d3521, S.tile); } };
    ring(h, 1.9); if (two) { block(c, { y: h + 1, z: -D / 2 + t / 2, w: W * 0.6, d: t * 0.9, floors: 1, fh: 2.6, wall, dress: 'f' }); pitched(c, 0, h + 3.6, -D / 2 + t / 2, W * 0.6, t * 0.9, 1.8, 0.8, tile, 0.6); }
    b.box(0, -0.3, 0, W - t * 2, 0.32, D - t * 2, 0x9a917f, S.stone, { faces: 't' }).box(0, 0.03, 0, 3, 0.12, 3, 0x8a7f70, S.stone).box(0, 0.12, 0, 2.6, 0.04, 2.6, 0x2f6f73, S.glass);
    veranda(c, 0, D / 2, W, 2.2, h - 0.35, tile, 'wood', 3.6, 0); porch(c, 0, D / 2, D / 2 + 3.6, 3.6, h - 0.35, tile); if (!lod) door(b, 0, 0, D / 2, 1.5, 2.3); b.pop(); if (!lod) steps(b, 0, D / 2 + 2.2, 3, 0.5); b.pop();
    if (!lod) { tulsi(b, w * 0.22, d * 0.36); well(b, -w * 0.38, -d * 0.4); } plant('jack', w * 0.4, -d * 0.42, 0.8); garden(c, w, d, 'village'); compound(c, w, d, LATERITE, 1.4, 'laterite'); approach(c, d, 3.2);
  },
  /** Riverside house raised on columns with a deep timber deck. */
  riverside(c, w, d) {
    const { b, rng, lod, plant } = c, W = w * 0.62, D = d * 0.36, up = 1.5, h = 3, tile = rng.pick(TILE), wall = rng.pick([0xf2ead6, 0xdfe9ea, 0xe9efe2, 0xefe2d8]), s = c.gate > 0 ? 1 : -1;
    gravel(b, w, d, 0x7c8f46, S.grass); b.push(0, 0, -d * 0.06); for (let i = 0; i < 4; i++) for (const z of [-D / 2 + 0.4, 0, D / 2 + 1.9]) b.wall(-W / 2 + 0.4 + (i * (W - 0.8)) / 3, -2, z, 0.4, up + 2, 0.4, 0xb4aea1, S.concrete, { faces: 'fbrl' });
    b.box(0, up - 0.2, 0.9, W + 1.6, 0.22, D + 4, 0x7a5436, S.wood, { faces: 'fbrltu' }).solid(0, up - 0.3, 0.9, W + 1.6, 0.32, D + 4); b.push(0, up, 0); block(c, { z: -0.2, w: W, d: D, floors: 1, fh: h, wall, dress: 'b' }); pitched(c, 0, h, 0.6, W, D + 2.6, (D + 2.6) * 0.38, 0.9, tile, 0.8);
    if (lod < 2) { b.box(s * W * 0.18, 0.1, D / 2 - 0.16, W * 0.42, 2.4, 0.1, 0x3d5a62, S.curtain, { faces: 'f', bay: [1.1, 2.4] }); railing(b, -s * 1.3, 0.02, D / 2 + 1.4, W + 1.6 - 2.6, 3, 1, wall); } if (!lod) for (let i = 0; i < 4; i++) b.box(-W / 2 + 0.1 + (i * (W - 0.2)) / 3, 0, D / 2 + 2.6, 0.16, h - 0.1, 0.16, WOOD, S.wood, { faces: 'fbrl' }); b.pop();
    if (!lod) b.stairs(s * (W / 2 - 0.6), 0, D / 2 + 2.9 + 2.7, 1.8, up, 2.7, 0x7a5436, -1); b.pop();
    if (!lod) { b.push(-s * w * 0.3, 0.1, d * 0.34, 0.4); for (const q of [-1, 1]) b.quad([q * 0.05, 0.05, -2.2], [q * 0.5, 0.42, -1.2], [q * 0.5, 0.42, 1.2], [q * 0.05, 0.05, 2.2], 0x4a3524, S.wood).quad([q * 0.05, 0.05, 2.2], [q * 0.5, 0.42, 1.2], [q * 0.5, 0.42, -1.2], [q * 0.05, 0.05, -2.2], 0x4a3524, S.wood); b.pop(); }
    plant('palm', -w * 0.42, d * 0.36, 1.1); plant('palm', w * 0.42, -d * 0.4, 1.05); garden(c, w, d, 'neat'); compound(c, w, d, 0x7a5436, 1, 'steel'); approach(c, d, 3);
  },
  /** Planter's bungalow: wide tiled roof, veranda on three sides, drying yard. */
  plantation(c, w, d) {
    const { b, rng, lod, plant } = c, W = w * 0.58, D = d * 0.34, h = 3.4, tile = rng.pick(TILE), wall = rng.pick([0xf7f3e8, 0xf2ead6]), s = c.gate > 0 ? 1 : -1;
    gravel(b, w, d, 0x6f8a3e, S.grass); drive(c, d, 0, D / 2 + 3, 3, 0xa5684a, S.soil); b.push(0, 0, -d * 0.08); b.wall(0, -2, 0.6, W + 5.4, 2.7, D + 5.2, 0x8a7f70, S.stone, { top: OXIDE, topType: S.floor });
    b.push(0, 0.7, 0); block(c, { w: W, d: D, floors: 1, fh: h, wall, dress: '' }); pitched(c, 0, h + 0.5, 0, W, D, D * 0.44, 0.5, tile, 0.35);
    if (lod < 2) { const o = 2.6, e = h - 0.55, y = h + 0.6; for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) b.quad([ax * (W / 2 + o), e, az * (D / 2 + o)], [bx * (W / 2 + o), e, bz * (D / 2 + o)], [(bx * W) / 2, y, (bz * D) / 2], [(ax * W) / 2, y, (az * D) / 2], tile, S.tile).quad([bx * (W / 2 + o), e - 0.05, bz * (D / 2 + o)], [ax * (W / 2 + o), e - 0.05, az * (D / 2 + o)], [(ax * W) / 2, y - 0.05, (az * D) / 2], [(bx * W) / 2, y - 0.05, (bz * D) / 2], WOOD, S.wood); }
    if (!lod) { const n = 7; for (let i = 0; i <= n; i++) { const x = -W / 2 - 2.2 + (i * (W + 4.4)) / n; if (Math.abs(x) > 1.2) b.cyl(x, 0, D / 2 + 2.2, 0.17, 0.14, h - 0.6, 0xf4eee0, S.paint, 10, false); } for (const q of [-1, 1]) for (let i = 0; i < 3; i++) b.cyl(q * (W / 2 + 2.2), 0, -D / 2 + i * (D / 2), 0.17, 0.14, h - 0.6, 0xf4eee0, S.paint, 10, false); door(b, 0, 0, D / 2, 1.5, 2.4); for (const x of [-3, 3]) b.box(x, 0, D / 2 + 1, 0.8, 0.42, 0.7, 0x7a5436, S.wood).box(x, 0.42, D / 2 + 0.7, 0.8, 0.6, 0.08, 0x7a5436, S.wood); }
    b.pop(); if (!lod) steps(b, 0, D / 2 + 3.2, 3.4, 0.7, 0x8a7f70); b.pop();
    if (lod < 2) { b.push(s * w * 0.36, 0, -d * 0.36); b.wall(0, 0, 0, 5, 2.6, 4, 0x8f9a96, S.metal, { faces: 'fbrl' }).hip(0, 2.6, 0, 5, 4, 1, 0.4, 0x8a4a38, S.metal, 1).pop(); b.quad([-s * w * 0.3 - 3, 0.05, d * 0.3 + 2.4], [-s * w * 0.3 + 3, 0.05, d * 0.3 + 2.4], [-s * w * 0.3 + 3, 0.05, d * 0.3 - 2.4], [-s * w * 0.3 - 3, 0.05, d * 0.3 - 2.4], 0xb7a894, S.concrete); }
    if (!lod) for (let i = 0; i < 6; i++) b.box(-s * w * 0.3 - 2.2 + i * 0.85, 0.06, d * 0.3 + (i % 2) * 0.8 - 0.6, 0.6, 0.02, 1.2, i % 3 ? 0x8a5a2f : 0xd8cdb0); for (const x of [-0.44, -0.3, 0.3, 0.44]) plant('rubber', x * w, -d * 0.44, 0.7); plant('jack', -s * w * 0.42, d * 0.1, 0.8); garden(c, w, d, 'farm'); if (rng.chance(0.6)) compound(c, w, d, LATERITE, 1.1, 'laterite'); approach(c, d, 3, 0xa5684a, S.soil);
  },
  /** Narrow three-storey town house that uses the whole plot. */
  urban(c, w, d) {
    const { b, rng, lod } = c, W = w - 1.6, D = d * 0.66, fh = 3, fl = rng.int(2, 3), wall = rng.pick(VIVID), white = 0xf6f2e8, s = c.gate > 0 ? 1 : -1, y0 = 0.25;
    gravel(b, w, d, 0xa39a8a, S.paving); b.push(0, 0, -d * 0.13); foundation(b, W, D); b.wall(0, 0, 0, W, y0, D, 0x6d6a66, S.concrete); block(c, { y: y0, w: W, d: D, floors: fl, fh, wall, bay: 2.5, dress: fl > 2 ? 'f' : 'fr', shade: white }); const y = y0 + fl * fh; flatRoof(b, 0, y, 0, W, D);
    if (lod < 2) { parapet(b, y, W, D, wall, 0.85); for (let f = 1; f < fl; f++) { b.box(-s * W * 0.12, y0 + f * fh - 0.08, D / 2 + 0.75, W * 0.72, 0.16, 1.5, white, S.paint, { faces: 'frltu' }); if (!lod) railing(b, -s * W * 0.12, y0 + f * fh + 0.08, D / 2 + 0.75, W * 0.7, 1.4, (f + b.seed) % 3, white); } b.box(s * W * 0.38, y0, D / 2 + 0.1, W * 0.18, fl * fh + 1.3, 0.35, rng.pick([0x8a4a34, 0x59606a, 0xf0e2c0]), rng.pick([S.brick, S.stone, S.paint])); roofClutter(c, W, D, y, 0, 0, true); }
    if (!lod) { door(b, s * W * 0.12, y0, D / 2, 1.05, 2.15, rng.pick([WOOD, 0x23456b])); steps(b, s * W * 0.12, D / 2, 1.5, y0, 0x8d877c); b.box(-s * W * 0.24, y0, D / 2 + 0.02, W * 0.38, 2.4, 0.06, 0x6f7780, S.metal, { faces: 'f' }); acAt(c, W, D, y0 + fh); if (rng.chance(0.6)) { b.push(-s * W * 0.2, 0.03, D / 2 + 2.6, Math.PI / 2 * (rng.chance(0.3) ? 1 : 0)); if (rng.chance(0.5)) parkedCar(b, rng); else twoWheeler(b, rng); b.pop(); } }
    b.pop(); garden(c, w, d, 'small'); compound(c, w, d, wall, 1.5, 'plaster', 3); approach(c, d, 3, 0xa39a8a, S.concrete);
  },
};
const acAt = ({ b, rng }: BuildCtx, W: number, D: number, y: number) => { b.push(W / 2, y, rng.range(-D / 4, D / 4), Math.PI / 2); put(b, 'ac', 0, 0.4, 0); b.pop(); };

/** Four to nine storeys over stilt parking, with stacked balconies. */
function flats(c: BuildCtx, w: number, d: number): void {
  const { b, rng, lod, plant } = c, floors = rng.int(4, 9), fh = 3.05, gh = 3, Hh = gh + floors * fh, W = w - 5, D = d - 6, wall = rng.pick(PAINT), accent = rng.pick(VIVID), white = 0xf2eee4, rail = rng.int(0, 2);
  foundation(b, w, d); gravel(b, w, d, 0xa39a8a, S.paving);
  if (lod) b.box(0, 0, 0, W - 0.6, gh, D - 0.6, 0x4a4844, S.paint, { faces: 'fbrl' });
  else { for (let i = 0; i <= 5; i++) for (const z of [-0.5, -0.02, 0.48]) b.wall(-W / 2 + 0.3 + (i * (W - 0.6)) / 5, 0, z * (D - 0.6), 0.42, gh, 0.6, 0xd8d3c8, S.concrete, { faces: 'fbrl' }); b.wall(0, 0, -1, 5, gh, 5, wall, S.paint, { faces: 'fbrl' }); for (let i = 0; i < 5; i++) if (rng.chance(0.6)) { b.push(-W / 2 + 0.3 + ((i + 0.5) * (W - 0.6)) / 5, 0.04, D / 2 - 2.6, rng.chance(0.5) ? 0 : Math.PI); if (i !== 2) parkedCar(b, rng); b.pop(); } b.quad([-W / 2, gh, -D / 2], [W / 2, gh, -D / 2], [W / 2, gh, D / 2], [-W / 2, gh, D / 2], 0x9a958a, S.concrete); }
  b.solid(0, gh, 0, W, Hh - gh, D); block(c, { y: gh, w: W, d: D, floors, fh, wall, bay: 3.1, dress: floors < 7 ? 'rl' : '', solid: false }); flatRoof(b, 0, Hh, 0, W, D);
  if (lod < 2) {
    parapet(b, Hh, W, D, wall, 1.1); const st = W > 20 ? 3 : 2;
    for (let i = 0; i < st; i++) { const x = -W / 2 + ((i + 0.5) * W) / st, bw = Math.min(4.6, W / st - 1.4); for (const s of [1, -1]) for (let f = 0; f < floors; f += lod ? 1 : 1) { const y = gh + f * fh; if (lod || s < 0) { b.box(x, y, s * (D / 2 + 0.6), bw, 1.05, 1.2, i % 2 ? accent : white, S.paint, { faces: s > 0 ? 'frlt' : 'brlt' }); continue; } b.box(x, y - 0.08, D / 2 + 0.65, bw, 0.16, 1.3, white, S.paint, { faces: 'frltu' }); railing(b, x, y + 0.08, D / 2 + 0.65, bw, 1.3, i % 2 ? rail : 1, accent); b.box(x, y + 0.08, D / 2 + 0.02, bw * 0.62, 2.2, 0.05, 0x24333a, S.curtain, { faces: 'f', bay: [1.1, 2.2] }); if (rng.chance(0.16)) put(b, 'ac', x + bw * 0.3, y + 1.3, D / 2); } b.box(x + bw / 2 + 0.3, gh, D / 2 + 0.3, 0.3, Hh - gh + 1.6, 0.6, accent, S.paint, { faces: 'frlt' }); }
    b.box(0, Hh, -D * 0.1, 4.6, 3.4, 5, accent, S.paint, { top: CONCRETE, topType: S.concrete }); roofClutter(c, W, D, Hh); b.box(0, 2.7, D / 2 + 1.9, 5, 0.2, 3.4, white, S.paint, { faces: 'fbrltu' });
  }
  plant('areca', -w / 2 + 1.6, d / 2 - 1.6, 1); plant('areca', w / 2 - 1.6, d / 2 - 1.6, 1); plant('mango', w / 2 - 1.8, -d / 2 + 1.8, 0.6);
  if (!lod) for (let i = 0; i < 4; i++) { const x = -w / 2 + 2 + i * 2.1; if (Math.abs(x - c.gate) > 3.6) put(b, 'hedge', x, 0, d / 2 - 0.8); }
  compound(c, w, d, 0xe4dccb, 1.5, rng.chance(0.4) ? 'steel' : 'plaster', 5); approach(c, d, 4.6, 0xa39a8a, S.concrete);
}
/** High-rise homes on a podium: two slim blocks around a lift core, topped by a frame. */
function tower(c: BuildCtx, w: number, d: number): void {
  const { b, rng, lod, plant } = c, floors = rng.int(13, 22), fh = 3.05, ph = 7.2, Hh = ph + floors * fh, wall = rng.pick([0xf3efe6, 0xe9e0cf, 0xe3e6e4, 0xefe2d0]), accent = rng.pick([0xa4553a, 0x4f6a78, 0x7a6a55, 0x5a7a62]), white = 0xf6f3ec, W = w * 0.3, D = d * 0.56;
  foundation(b, w, d); gravel(b, w, d, 0x9a958a, S.paving); b.wall(0, 0, -d * 0.05, w - 5, ph, d - 11, 0xd8d3c8, S.stripe, { top: 0x5f8a3c, topType: S.grass }); if (lod < 2) { b.box(0, 0, (d - 11) / 2 - d * 0.05 + 0.1, w * 0.4, 4.2, 0.6, 0x3d5a62, S.curtain, { faces: 'frl', bay: [1.6, 4.2] }).box(0, 4.3, (d - 11) / 2 + 1, w * 0.46, 0.4, 4.6, white, S.paint, { faces: 'fbrltu' }); sign(b, 'heights', 0, 4.9, (d - 11) / 2 - d * 0.05 + 0.75, 7, 1.7); }
  b.push(0, ph, -d * 0.05); b.solid(0, 0, 0, w * 0.76, floors * fh, D);
  for (const s of [-1, 1]) { const x = s * w * 0.21, z = s * d * 0.03, hf = floors - (s > 0 ? 2 : 0); block(c, { x, z, w: W, d: D, floors: hf, fh, wall, bay: 3, dress: '', solid: false, top: CONCRETE }); for (let f = 0; f < hf; f++) for (const q of [1, -1]) { const y = f * fh; if (lod === 2 && f % 3) continue; b.box(x - s * W * 0.18, y - 0.08, z + q * (D / 2 + 0.7), W * 0.5, lod ? 1.05 : 0.18, 1.4, white, S.paint, { faces: 'fbrltu' }); if (!lod) railing(b, x - s * W * 0.18, y + 0.1, z + (q * D) / 2 + q * 0.7, W * 0.5, 1.4, 2, white); } b.box(x + s * W * 0.36, 0, z, W * 0.14, hf * fh + 2.6, D + 0.7, accent, S.paint); if (lod < 2) { parapet(b, hf * fh, W, D, white, 1.2, x, z); put(b, 'tank', x, hf * fh, z); } }
  b.box(0, 0, 0, w * 0.14, floors * fh + 5, D * 0.5, accent, S.windows, { faces: 'fbrl', bay: [2.6, fh] }); flatRoof(b, 0, floors * fh + 5, 0, w * 0.14, D * 0.5); if (lod < 2) { b.box(0, floors * fh + 3.4, 0, w * 0.76, 0.4, D * 0.7, white, S.paint, { faces: 'fbrltu' }); put(b, 'mast', 0, floors * fh + 5, 0); } b.pop();
  for (let i = 0; i < 6; i++) plant(i % 2 ? 'palm' : 'areca', -w / 2 + 2 + (i * (w - 4)) / 5, d / 2 - 2.4, 0.95); if (!lod) for (let i = 0; i < 3; i++) if (rng.chance(0.7)) { b.push(w * 0.2 + i * 2.8, 0.04, d / 2 - 5.4); parkedCar(b, rng); b.pop(); }
  compound(c, w, d, 0xd8d3c8, 1.7, 'steel', 6); approach(c, d, 6, 0x9a958a, S.paving); void Hh;
}
export const HOMES: Record<HomeKind, Build> = { ...H, flats, tower };
