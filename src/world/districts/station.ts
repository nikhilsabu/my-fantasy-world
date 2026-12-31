import { sign, S } from '../../buildings/kit';
import type { MeshBuilder } from '../generation/MeshBuilder';
import { RAIL, STATION } from '../../infrastructure/railway/railMesh';
import { stall } from '../../infrastructure/props';
import { auto, parkedCar, twoWheeler } from '../../infrastructure/props';
import { bus } from '../../vehicles/buses/models';
import { COACH_PITCH, coach, loco } from '../../vehicles/trains/models';
import type { SiteCtx } from '../../buildings/public/sites';

const PLAT = [
  { x0: 31.5, x1: 40.6, id: 'pf1' }, { x0: 49.4, x1: 59.5, id: 'pf2' }, { x0: 68.6, x1: 78.7, id: 'pf4' },
] as const;
const LEN = 262, CREAM = 0xf0e2c0, RED = 0x9c3a2a, TEAK = 0x5d3a24, GREY = 0x8f8b84;

/** Muvattupuzha Central: a laterite and lime-plaster terminus with tiled roofs, five platforms and two footbridges. */
export function railwayStation({ b, rng, lod, ground, plants, glow }: SiteCtx): void {
  const g = ground(0, 0);
  const T = RAIL.platform;
  // --- Forecourt -------------------------------------------------------------
  b.push(0, g, 0);
  const paved = (x0: number, z0: number, x1: number, z1: number, col: number, t: number, y = 0.1) => { b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col, t); };
  paved(-62, -80, 10, 104, 0x55565a, S.tarmac, 0.08);
  b.solid(-26, -1, 12, 72, 1.08, 184);
  // Raised pedestrian apron before the porch.
  b.wall(-2, 0, 5, 20, 0.24, 110, 0xb7a894, S.paving);
  if (lod < 2) {
    // Drop-off island with a flag mast, lawn and palms.
    b.wall(-34, 0, 5, 12, 0.3, 60, 0xd9d5c9, S.paint, { top: 0x6f8a45, topType: S.leaf });
    b.cyl(-34, 0.3, 5, 1.5, 1.1, 0.9, 0xd9d0ba, S.paint, 12).cyl(-34, 1.2, 5, 0.09, 0.05, 17, 0xe6e6e2, S.paint, 8);
    b.quad([-33.9, 15.6, 5], [-30.9, 15.7, 5], [-30.9, 17.7, 5], [-33.9, 17.8, 5], 0xe0a52c).quad([-30.9, 15.7, 4.98], [-33.9, 15.6, 4.98], [-33.9, 17.8, 4.98], [-30.9, 17.7, 4.98], 0xe0a52c);
    for (const z of [-18, -8, 18, 28]) plants.palm.push(-34, g + 0.3, z, rng.range(0, 6), rng.range(0.85, 1.05), 0.5);
    for (let z = -20; z <= 32; z += 3.4) plants.bush.push(-34 + rng.range(-4, 4), g + 0.3, z, rng.range(0, 6), rng.range(0.5, 0.8), rng.next());
    // Edge wall and entrance piers along Railway Station Road.
    for (const [z0, z1] of [[-80, -34], [-18, -15.9], [-0.1, 26], [44, 104]] as const) b.wall(-61.5, 0, (z0 + z1) / 2, 0.35, 0.85, z1 - z0, RED).box(-61.5, 0.85, (z0 + z1) / 2, 0.5, 0.12, z1 - z0, CREAM);
    b.push(-60.5, 0, -8, -Math.PI / 2);
    b.wall(-7.4, 0, 0, 1, 6.6, 1, CREAM).wall(7.4, 0, 0, 1, 6.6, 1, CREAM).box(0, 4.5, 0, 13.8, 2.2, 0.5, CREAM); b.hip(0, 6.8, 0, 16.4, 1.2, 1.3, 0.3, 0xa4492c, S.tile, 0.8); sign(b, 'central', 0, 4.62, 0.34, 6.4, 1.6, false); b.pop();
  }
  // Auto-rickshaw and taxi ranks.
  if (lod === 0) {
    for (let i = 0; i < 15; i++) if (rng.chance(0.86)) { b.push(-50, 0.08, -70 + i * 3, rng.range(-0.06, 0.06)); auto(b); b.pop(); }
    for (let i = 0; i < 12; i++) if (rng.chance(0.8)) { b.push(-46.5, 0.08, -70 + i * 3, rng.range(-0.06, 0.06)); auto(b); b.pop(); }
    for (let i = 0; i < 11; i++) if (rng.chance(0.8)) { b.push(-19, 0.08, -76 + i * 2.6, -Math.PI / 2 + rng.range(-0.05, 0.05)); parkedCar(b, rng, i < 7 ? 0xf2f2ee : undefined); b.pop(); }
    for (let i = 0; i < 16; i++) if (rng.chance(0.85)) { b.push(-52, 0.08, 56 + i * 2.7, Math.PI / 2 + rng.range(-0.05, 0.05)); parkedCar(b, rng); b.pop(); }
    for (let i = 0; i < 40; i++) if (rng.chance(0.8)) { b.push(-34, 0.08, 56 + i * 1.05, -Math.PI / 2 + rng.range(-0.1, 0.1)); twoWheeler(b, rng); b.pop(); }
    for (let i = 0; i <= 16; i++) b.quad([-55, 0.1, 54.7 + i * 2.7], [-49, 0.1, 54.7 + i * 2.7], [-49, 0.1, 54.6 + i * 2.7], [-55, 0.1, 54.6 + i * 2.7], 0xe8e6de);
    b.push(-14, 0.24, 70, -Math.PI / 2); sign(b, 'busstop', 0, 2.6, 0.1, 3, 0.7); b.cyl(-1.4, 0, 0, 0.06, 0.06, 3.2, 0x8b9196).cyl(1.4, 0, 0, 0.06, 0.06, 3.2, 0x8b9196).pop();
    for (const z of [-46, 60, 66]) { b.push(-9, 0.24, z, -Math.PI / 2); stall(b, rng); b.pop(); }
    for (let z = -40; z <= 50; z += 15) if (z !== 5) { b.push(-10.5, 0.24, z, -Math.PI / 2).cyl(0, 0, 0, 0.12, 0.07, 4.6, 0x24332c, S.paint, 6, false).box(0, 4.5, 0, 0.5, 0.55, 0.5, 0xffe2b0, S.lamp).solid(0, 0, 0, 0.3, 4, 0.3).pop(); glow.push(-10.5, g + 0.3, z, 8); }
  }

  // --- Main building ---------------------------------------------------------
  const bx = 20, fl = 1.2;
  b.push(bx, 0, 5, -Math.PI / 2); // local +z looks west to the forecourt, +x runs north to south
  const W = 116, D = 20;
  b.wall(0, -1.5, 0, W + 2, fl + 1.5, D + 2, 0x8f4a38, S.paint, { top: 0xb9a68e, topType: S.paving });
  b.push(0, fl, 0);
  const openings = [-46, -30, 0, 30, 46], ow = 4.4, h1 = 4.8;
  // Walls with walk-through halls behind the porch and side doors.
  const cuts = openings.flatMap((x) => [x - (x === 0 ? 9 : ow) / 2, x + (x === 0 ? 9 : ow) / 2]);
  const edges = [-W / 2, ...cuts, W / 2];
  for (const z of [D / 2 - 0.2, -D / 2 + 0.2]) for (let i = 0; i < edges.length; i += 2) {
    const x0 = edges[i]!, x1 = edges[i + 1]!;
    b.box((x0 + x1) / 2, 0, z, x1 - x0, h1, 0.4, CREAM, S.windows, { faces: 'fbrl', bay: [2.7, h1] }).solid((x0 + x1) / 2, 0, z, x1 - x0, h1, 0.4);
  }
  for (const x of openings) for (const z of [D / 2 - 0.2, -D / 2 + 0.2]) b.box(x, 3.5, z, x === 0 ? 9 : ow, h1 - 3.5, 0.44, CREAM, S.paint, { faces: 'fbu' });
  for (const x of [-W / 2, W / 2]) b.wall(x, 0, 0, 0.4, h1, D, CREAM);
  // Interior cross walls form the ticket hall and waiting rooms.
  for (const x of [-22, 22]) { b.wall(x, 0, 5.8, 0.3, h1, 8, 0xe6dcc2).wall(x, 0, -6.6, 0.3, h1, 6.4, 0xe6dcc2); }
  b.box(0, h1, 0, W, 0.25, D, 0xf2ecdc, S.paint, { faces: 'u' });
  // Clerestory floor over the hall, and the tiled roofs.
  b.box(0, h1, 0, 46, 4.2, D - 1, CREAM, S.windows, { faces: 'fbrl', bay: [2.9, 4.2] });
  b.solid(0, h1, 0, W, 0.4, D);
  b.hip(0, h1 + 4.2, 0, 46, D - 1, 6, 1.4, 0xa4492c, S.tile, 0.35);
  for (const s of [-1, 1]) b.hip(s * (W / 4 + 11.5), h1, 0, W / 2 - 23, D, 4.6, 1.3, 0xa4492c, S.tile, 0.2);
  if (lod < 2) {
    // Porch with a gabled mukhappu, clock and trilingual board.
    b.push(0, 0, D / 2 + 5);
    b.wall(0, -fl - 0.5, 0, 24, fl + 0.5, 10, 0x8f4a38, S.paint, { top: 0xb9a68e, topType: S.paving });
    for (const x of [-11, -5.2, 5.2, 11]) for (const z of [4.2]) b.wall(x, 0, z, 0.9, 5.2, 0.9, CREAM).box(x, 0, z, 1.2, 0.6, 1.2, RED).box(x, 4.9, z, 1.3, 0.35, 1.3, RED);
    b.box(0, 5.2, 0, 24.6, 1.3, 10, CREAM, S.paint, { faces: 'fbrlu' });
    b.hip(0, 6.5, 0, 24.6, 10, 3.4, 1.1, 0xa4492c, S.tile, 0.3);
    b.box(0, 6.5, 4.6, 7.4, 3.2, 0.7, CREAM, S.paint, { faces: 'frl' }); b.tri([-4.3, 9.7, 4.98], [4.3, 9.7, 4.98], [0, 12.6, 4.98], TEAK, S.wood);
    b.quad([4.7, 9.4, 5.5], [4.7, 9.4, -1], [0, 12.9, -1], [0, 12.9, 5.5], 0xa4492c, S.tile).quad([-4.7, 9.4, -1], [-4.7, 9.4, 5.5], [0, 12.9, 5.5], [0, 12.9, -1], 0xa4492c, S.tile);
    b.drum(0, 8.6, 5.02, 1.05, 0.12, 0x2a2018, 24, 'z').drum(0, 8.6, 5.1, 0.92, 0.06, 0xfaf6ea, 24, 'z').box(0, 8.55, 5.16, 0.08, 0.7, 0.03, 0x15110d, S.paint, { faces: 'f' }).box(0.24, 8.56, 5.16, 0.5, 0.08, 0.03, 0x15110d, S.paint, { faces: 'f' });
    sign(b, 'central', 0, 5.05, 5.2, 11, 2);
    b.stairs(0, -fl + 0.24, 6.95, 12, fl - 0.24, 2, 0xb0a288, -1);
    // Step-free way in: a railed ramp up the side of the porch.
    const rh = fl - 0.24, rl = rh * 11, x1 = 12 + rl; b.quad([12, 0, 3.6], [x1, -rh, 3.6], [x1, -rh, 1.4], [12, 0, 1.4], 0xb0a288, S.concrete);
    for (const z of [1.4, 3.6]) { const o: [number, number, number][] = [[12, 0, z], [12, -rh, z], [x1, -rh, z]]; b.tri(o[0]!, o[1]!, o[2]!, 0x8f4a38).tri(o[0]!, o[2]!, o[1]!, 0x8f4a38); b.beam([12, 0.95, z], [x1, 0.95 - rh, z], 0.07, 0xd5dadb, S.car).beam([12, 0.55, z], [x1, 0.55 - rh, z], 0.05, 0xd5dadb, S.car); for (let i = 0; i <= 5; i++) b.box(12 + (rl * i) / 5, (-rh * i) / 5, z, 0.07, 0.98, 0.07, 0xd5dadb, S.car, { faces: 'fbrl' }); b.solid(12 + rl / 2, -rh, z, rl, rh * 0.5 + 0.95, 0.08); }
    if (lod === 0) { const n = Math.ceil(rh / 0.12); for (let i = 0; i < n; i++) b.solid(12 + ((i + 0.5) * rl) / n, -rh, 2.5, rl / n, rh * (1 - (i + 0.5) / n), 2.2); }
    b.pop();
    for (const x of [-46, -30, 30, 46]) { b.stairs(x, -fl + 0.24, D / 2 + 1.7, 5, fl - 0.24, 1.6, 0xb0a288, -1); }
    sign(b, 'ticket', -30, 3.75, D / 2 + 0.12, 4.2, 0.95); sign(b, 'waiting', 30, 3.75, D / 2 + 0.12, 4.2, 0.95); sign(b, 'toilet', 46, 3.75, D / 2 + 0.12, 3.8, 0.85); sign(b, 'medical', -46, 3.75, D / 2 + 0.12, 3.8, 0.85);
    // Continuous sunshade on brackets.
    for (const s of [-1, 1]) b.quad([s * 35 - 23, 3.05, D / 2 + 2.2], [s * 35 + 23, 3.05, D / 2 + 2.2], [s * 35 + 23, 3.6, D / 2], [s * 35 - 23, 3.6, D / 2], 0xa4492c, S.tile);
  }
  if (lod === 0) {
    // Ticket hall fittings.
    for (let i = 0; i < 6; i++) { b.box(-19.5 + i * 3.1, 0, -7.6, 2.8, 1.05, 0.7, TEAK, S.wood).box(-19.5 + i * 3.1, 1.05, -7.6, 2.8, 1.5, 0.06, 0x9fb7bd, S.glass, { faces: 'fb' }); }
    b.solid(-11.7, 0, -7.6, 18.6, 2.5, 0.7); sign(b, 'ticket', -11.8, 2.7, -7.2, 6, 1.2); sign(b, 'led', 12, 3.1, -9.4, 7, 1.3);
    for (const sx of [-1, 1]) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) bench(b, sx * (28 + k * 6.6), 0, -5 + r * 3.2);
  }
  b.pop().pop();

  // --- Platforms -------------------------------------------------------------
  for (const [pi, p] of PLAT.entries()) {
    const cx = (p.x0 + p.x1) / 2, w = p.x1 - p.x0;
    b.wall(cx, -0.6, 0, w, T + 0.6, LEN * 2, GREY, S.paint, { top: 0xaea496, topType: S.paving });
    for (const s of pi ? [-1, 1] : [1]) b.box(cx + s * (w / 2 - 0.55), T, 0, 0.35, 0.012, LEN * 2, 0xe8c22e, S.paint, { faces: 't' });
    for (const s of [-1, 1]) b.stairs(cx, 0, s * (LEN + 9), w * 0.5, T, 9, GREY, (-s) as 1 | -1, lod === 0);
    if (lod === 2) { b.box(cx, T + 4.4, 5, w - 1, 0.3, 330, 0x8d5a4a, S.metal, { faces: 'fbrltu' }); continue; }
    // Shelter: steel portals, butterfly roof.
    const z0 = -160, z1 = 170, n = 30;
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n;
      for (const s of pi ? [0] : [-1]) b.box(cx + s * (w / 2 - 1.1), T, z, 0.28, 4.3, 0.28, 0x2f5a50, S.paint, { faces: 'fbrl' }).solid(cx + s * (w / 2 - 1.1), T, z, 0.3, 4, 0.3);
      if (pi) { b.beam([cx, T + 3.9, z], [p.x0 + 0.6, T + 4.75, z], 0.16, 0x2f5a50).beam([cx, T + 3.9, z], [p.x1 - 0.6, T + 4.75, z], 0.16, 0x2f5a50); }
      else b.beam([cx - w / 2 + 1.1, T + 4.1, z], [p.x1 - 0.4, T + 4.75, z], 0.16, 0x2f5a50);
      if (i % 2 === 0) { b.box(cx + (pi ? 1.6 : 1), T + 4.0, z, 0.2, 0.08, 1.3, 0xfff0d0, S.lamp, { faces: 'fbrlu' }); if (lod === 0 && i % 4 === 0) glow.push(cx, g + T + 0.03, z, 6.5); }
    }
    const roof = (xa: number, ya: number, xb: number, yb: number) => {
      b.quad([xa, ya, z1 + 2], [xb, yb, z1 + 2], [xb, yb, z0 - 2], [xa, ya, z0 - 2], 0x8a4636, S.metal).quad([xb, yb - 0.06, z1 + 2], [xa, ya - 0.06, z1 + 2], [xa, ya - 0.06, z0 - 2], [xb, yb - 0.06, z0 - 2], 0xb9b2a4, S.metal);
    };
    if (pi) { roof(p.x0 + 0.1, T + 5, cx, T + 4.25); roof(cx, T + 4.25, p.x1 - 0.1, T + 5); } else roof(p.x0 + 0.1, T + 4.35, p.x1 - 0.1, T + 5);
    // Name boards at both ends, platform numbers, displays, clocks.
    for (const z of [-215, 215]) for (const f of [0, Math.PI]) { b.push(cx, T, z, f); if (!f) for (const q of [-2.6, 2.6]) b.cyl(q, 0, 0, 0.09, 0.09, 3.7, 0x33383a); sign(b, 'central', 0, 1.8, 0.09, 7, 1.9, false); b.pop(); }
    for (const z of [-120, -30, 40, 130]) for (const f of [0, Math.PI]) { b.push(cx + (pi ? 0 : 1), T, z, f); sign(b, p.id, 0, 3.15, 0.1, 2.8, 0.7); b.pop(); }
    for (const z of [-75, 15, 85]) for (const f of [0, Math.PI]) { b.push(cx + (pi ? 0 : 1), T, z, f); sign(b, 'led', 0, 3.05, 0.12, 3.8, 0.85); b.pop(); }
    if (lod) continue;
    for (const z of [-60, 60]) { b.push(cx + 1.5, T + 3.3, z).cyl(0, 0.4, 0, 0.03, 0.03, 0.6, 0x222222).drum(0, 0, 0, 0.42, 0.16, 0x222222, 16, 'z').drum(0, 0, 0, 0.36, 0.2, 0xfaf6ea, 16, 'z').box(0, 0, 0, 0.04, 0.28, 0.22, 0x15110d).pop(); }
    for (let z = -150; z <= 160; z += 13) if (Math.abs(z + 92) > 12 && Math.abs(z - 98) > 12) { if (rng.chance(0.75)) bench(b, cx + (pi ? 0 : -1.4), T, z, Math.PI / 2 * (rng.chance(0.5) ? 1 : -1)); else b.cyl(cx + (pi ? 0.4 : -1), T, z, 0.28, 0.3, 0.85, 0x2a5f9a); }
    // Kiosks: tea, snacks and books, one at each marker.
    for (const [k, z] of [-108, -44, 28, 74, 122].entries()) if (pi || k !== 1) {
      b.push(cx + (pi ? 0 : -1.6), T, z, Math.PI / 2).wall(0, 0, 0, 4.2, 2.5, 2.4, [0x9c3a2a, 0x2f5a50, 0xe0b04a][k % 3]!, S.paint, { faces: 'rlt' }).box(0, 0, 0, 4.2, 2.5, 2.4, 0xffffff, S.shop, { faces: 'fb', bay: [2.1, 2.5] });
      sign(b, (['tea', 'fruit', 'books', 'tea', 'bakery'] as const)[k]!, 0, 2.5, 1.26, 4, 0.8); b.push(0, 0, 0, Math.PI); sign(b, (['tea', 'fruit', 'books', 'tea', 'bakery'] as const)[k]!, 0, 2.5, 1.26, 4, 0.8); b.pop().pop();
    }
  }
  // --- Footbridges with walkable stairs --------------------------------------
  if (lod < 2) for (const z of [-92, 98]) {
    const top = RAIL.top + 7.3, x0 = 32, x1 = 78.6;
    b.wall((x0 + x1) / 2, top - 0.35, z, x1 - x0, 0.35, 3.4, 0x9aa0a4, S.stripe, { faces: 'fbrltu', top: 0xa9a294, topType: S.paving });
    // Parapets, open where the stairs arrive.
    for (const s of [-1, 1]) {
      const gaps = s === (z < 0 ? -1 : 1) ? PLAT.map((p, i) => (i ? (p.x0 + p.x1) / 2 : 34)) : [];
      const cut = [x0, ...gaps.flatMap((x) => [x - 1.3, x + 1.3]), x1];
      for (let i = 0; i < cut.length; i += 2) if (cut[i + 1]! - cut[i]! > 0.1) b.wall((cut[i]! + cut[i + 1]!) / 2, top, z + s * 1.65, cut[i + 1]! - cut[i]!, 1.15, 0.08, 0x2f5a50, S.stripe, { faces: 'fbt' });
    }
    b.box((x0 + x1) / 2, top + 2.6, z, x1 - x0 + 0.6, 0.12, 4.2, 0x8a4636, S.metal, { faces: 'fbrltu' });
    for (let x = x0; x <= x1 + 0.1; x += 5.17) for (const s of [-1, 1]) b.box(x, top, z + s * 1.65, 0.12, 2.6, 0.12, 0x2f5a50, S.paint, { faces: 'fbrl' });
    for (const p of PLAT) {
      const cx = p === PLAT[0] ? 34 : (p.x0 + p.x1) / 2, rise = top - T, dir = z < 0 ? -1 : 1, run = 12;
      b.wall(cx, T, z, 0.7, rise - 0.35, 2.2, 0x9aa0a4, S.stripe, { faces: 'fbrl' });
      b.stairs(cx, T, z + dir * (1.7 + run), 2.6, rise, run, 0xb0a99c, (-dir) as 1 | -1, false);
      for (const s of [-1, 1]) b.beam([cx + s * 1.35, T + 0.9, z + dir * (1.7 + run)], [cx + s * 1.35, top + 0.9, z + dir * 1.7], 0.07, 0x2f5a50);
      // Landing gap in the parapet is bridged by the stair head.
      b.solid(cx, top - 0.35, z + dir * 1.9, 2.6, 0.35, 0.6);
    }
  }
  // --- Electrification portals across the yard --------------------------------
  if (lod < 2) for (let z = -300; z <= 300; z += 50) if (Math.abs(z + 92) > 14 && Math.abs(z - 98) > 14) {
    const h = 8.9;
    for (const x of [44.9, 90.2]) b.box(x, 0, z, 0.32, h, 0.32, 0x9aa0a4, S.stripe, { faces: 'fbrl' }).solid(x, 0, z, 0.4, h, 0.4);
    b.box(67.5, h - 0.5, z, 45.6, 0.5, 0.35, 0x9aa0a4, S.stripe, { faces: 'fbrltu' });
    for (const x of [47.4, 61.5, 66.5, 80.7, 86.2]) b.beam([x, h - 0.5, z], [x, RAIL.wire + 1.2, z], 0.06, 0x7a3a2a);
  }
  // --- Trains standing in the platforms ---------------------------------------
  const train = (x: number, z: number, n: number, sl: (i: number) => boolean) => {
    b.push(x, RAIL.top, z); loco(b); b.pop();
    for (let i = 0; i < n; i++) { b.push(x, RAIL.top, z + 22 + i * COACH_PITCH); coach(b, sl(i)); b.pop(); }
  };
  train(STATION.loops[1]!.x, -210, lod === 2 ? 6 : 15, (i) => i > 3);
  train(STATION.loops[2]!.x, -70, 8, () => false);
  if (lod < 2) for (let i = 0; i < 4; i++) { b.push(STATION.loops[3]!.x, RAIL.top, -240 + i * COACH_PITCH); coach(b, i % 2 === 0); b.pop(); }
  // Signals at the platform ends.
  if (lod < 2) for (const s of [-1, 1]) for (const x of [44.9, 64, 84]) { b.push(x, 0.5, s * 288, s > 0 ? Math.PI : 0).cyl(0, 0, 0, 0.1, 0.08, 5, 0xd7d7d2, S.stripe, 6).box(0, 4.4, 0.12, 0.42, 1.3, 0.2, 0x15171a); [0x2a1010, 0xe89a1c, 0x103a1c].forEach((c, k) => b.box(0, 5.25 - k * 0.38, 0.24, 0.22, 0.22, 0.03, c, k === 1 ? S.led : S.paint, { faces: 'f' })); b.pop(); }
  // Boundary wall on the east side.
  b.wall(94.5, -0.6, 0, 0.3, 2.6, 590, 0xc9b48f);
  b.pop();
}

function bench(b: MeshBuilder, x: number, y: number, z: number, yaw = 0): void {
  b.push(x, y, z, yaw).box(0, 0.42, 0, 2.1, 0.07, 0.5, 0x8a5a34, S.wood).box(0, 0.55, -0.26, 2.1, 0.45, 0.06, 0x8a5a34, S.wood);
  for (const s of [-0.85, 0.85]) b.box(s, 0, 0, 0.09, 0.42, 0.45, 0x3a3f41);
  b.solid(0, 0, 0, 2.1, 0.5, 0.5).pop();
}

/** Muvattupuzha Central Bus Stand: government concourse, private bays, workshop and yard. */
export function busStand({ b, rng, lod, ground, plants, glow }: SiteCtx): void {
  const g = ground(-165, 130), X0 = -236, X1 = -94, Z0 = 50, Z1 = 214;
  b.push(0, g, 0);
  b.quad([X0, 0.08, Z1], [X1, 0.08, Z1], [X1, 0.08, Z0], [X0, 0.08, Z0], 0x5b5c5e, S.tarmac).solid((X0 + X1) / 2, -1, (Z0 + Z1) / 2, X1 - X0, 1.08, Z1 - Z0);
  // Concourse runs east-west; sawtooth bays on both long sides.
  const cx = -165, cz = 128, W = 104, D = 22;
  b.push(cx, 0, cz);
  b.wall(0, -0.5, 0, W + 4, 0.9, D + 7, 0xb7a894, S.paint, { top: 0xb7a894, topType: S.paving });
  b.push(0, 0.4, 0);
  const H = 5.2;
  // Two rows of shops back to back with a covered waiting hall between them.
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    b.push(e * 33, 0, s * 5.5, s > 0 ? 0 : Math.PI);
    b.box(0, 0, 0, 34, 3.3, 6, 0xffffff, S.shop, { faces: 'f', bay: [4.25, 3.3] }).box(0, 0, 0, 34, 3.3, 6, 0xf1e6cf, S.paint, { faces: 'brlt' }).solid(0, 0, 0, 34, 3.3, 6);
    if (lod < 2) for (let i = 0; i < 4; i++) sign(b, (['tea', 'bakery', 'hotel', 'fruit', 'books', 'medical', 'ticket', 'mobile'] as const)[(i + (s > 0 ? 4 : 0) + (e > 0 ? 2 : 0)) % 8]!, -12.8 + i * 8.5, 3.3, 3.05, 7.4, 1.1);
    b.pop();
  }
  for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) b.wall(-W / 2 + (i * W) / 12, 0, s * (D / 2 + 1), 0.5, H, 0.5, 0xc2352b, S.paint, { faces: 'fbrl' });
  b.box(0, H, 0, W + 7, 0.55, D + 8.5, 0xefe6d4, S.paint, { faces: 'fbrltu' });
  b.box(0, H + 0.55, 0, W + 7, 0.5, D + 8.5, 0xc2352b, S.paint, { faces: 'fbrl' });
  // Upper office floor with a tiled roof over the middle.
  b.box(0, H + 0.55, 0, 46, 3.6, 13, 0xf1e6cf, S.windows, { faces: 'fbrl', bay: [3.1, 3.6] }); b.hip(0, H + 4.15, 0, 46, 13, 4, 1.2, 0xa4492c, S.tile, 0.3);
  if (lod < 2) {
    sign(b, 'busstand', 0, H + 1.1, D / 2 + 4.35, 15, 2.6); b.push(0, 0, 0, Math.PI); sign(b, 'busstand', 0, H + 1.1, D / 2 + 4.35, 15, 2.6); b.pop();
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) { b.push(-W / 2 + 4.4 + (i * W) / 12, 0, 0, s > 0 ? 0 : Math.PI); sign(b, i % 3 === 1 ? 'led2' : 'bay', 0, 4, D / 2 + 3, 2.8, 0.7); b.pop(); }
    for (let i = 0; i < 8; i++) { b.box(-44 + i * 12.5, H - 0.12, 9, 1.6, 0.1, 0.3, 0xfff0d0, S.lamp, { faces: 'fbrlu' }).box(-44 + i * 12.5, H - 0.12, -9, 1.6, 0.1, 0.3, 0xfff0d0, S.lamp, { faces: 'fbrlu' }); }
  }
  if (lod === 0) { for (let i = 0; i < 12; i++) for (const s of [-1, 1]) bench(b, -46 + i * 8.3, 0, s * 10.3, s > 0 ? 0 : Math.PI); for (let i = 0; i < 4; i++) for (const r of [-2.2, 0, 2.2]) bench(b, -11 + i * 7.2, 0, r); for (let i = 0; i < 6; i++) glow.push(cx - 44 + i * 17, g + 0.45, cz + (i % 2 ? 9 : -9), 8); }
  b.pop();
  // Buses standing nose-in at the bays.
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
    const x = -W / 2 + 4.4 + (i * W) / 12, z = s * (D / 2 + 11), a = s > 0 ? Math.PI + 0.32 : 0.32;
    if (lod < 2) b.push(x + 4.2, 0.1, z, s > 0 ? 0.32 : 0.32).quad([-0.08, 0, 6], [0.08, 0, 6], [0.08, 0, -6], [-0.08, 0, -6], 0xe8d24a).pop();
    if (rng.chance(s > 0 ? 0.72 : 0.62)) { b.push(x, 0.08, z, a); bus(b, s < 0 ? 'government' : rng.pick(['private', 'private', 'private', 'coach', 'mini'] as const), rng.int(0, 11)); b.pop(); }
  }
  b.pop();
  // Workshop and parking yard at the rear.
  b.push(-203, 0, 197).wall(0, -0.5, 0, 52, 7, 22, 0xc9b98f, S.metal, { faces: 'brl' }); b.hip(0, 6.5, 0, 52, 22, 3, 0.6, 0x7a8a8f, S.metal, 1);
  for (let i = 0; i < 5; i++) b.box(-20 + i * 10, 0, 10.6, 1, 6.5, 0.8, 0xc2352b); b.pop();
  for (let i = 0; i < 9; i++) if (rng.chance(0.85)) { b.push(-168 + i * 4.3, 0.08, 199, rng.chance(0.5) ? 0 : Math.PI); bus(b, rng.pick(['government', 'electric', 'coach', 'government'] as const), i); b.pop(); }
  if (lod < 2) {
    // Toilets, auto stand, front garden and boundary.
    b.push(-108, 0, 196, -Math.PI / 2).wall(0, -0.5, 0, 14, 4, 9, 0xdfe6d2, S.windows, { bay: [3, 4], top: 0xb9b4a8 }); sign(b, 'toilet', 0, 2.6, 4.6, 4.5, 0.9); b.pop();
    for (const [x0, x1] of [[X0, -222], [-206, -124], [-108, X1]] as const) b.wall((x0 + x1) / 2, 0, Z0 + 0.6, x1 - x0, 1, 0.3, 0xc2352b).box((x0 + x1) / 2, 1, Z0 + 0.6, x1 - x0, 0.12, 0.45, 0xefe6d4);
    b.wall(X0 + 0.3, 0, (Z0 + Z1) / 2, 0.3, 1.8, Z1 - Z0, 0xe4dccb).wall((X0 + X1) / 2, 0, Z1 - 0.3, X1 - X0, 1.8, 0.3, 0xe4dccb).wall(X1 - 0.3, 0, (Z0 + 40 + Z1) / 2, 0.3, 1.8, Z1 - Z0 - 40, 0xe4dccb);
    for (const x of [-214, -116]) { b.push(x, 0, Z0 + 1, Math.PI); for (const q of [-7.6, 7.6]) b.wall(q, 0, 0, 0.8, 5.8, 0.8, 0xc2352b); b.box(0, 5, 0, 16, 1.4, 0.5, 0xefe6d4); sign(b, 'busstand', 0, 5.05, 0.34, 5.4, 1.3, false); b.pop(); }
    for (let x = -200; x < -126; x += 9) plants.mango.push(x, g, Z0 + 5, rng.range(0, 6), rng.range(0.45, 0.6), rng.next());
    b.wall(-165, 0, Z0 + 5, 78, 0.3, 5, 0xd9d5c9, S.paint, { top: 0x6f8a45, topType: S.leaf });
    if (lod === 0) for (let i = 0; i < 13; i++) if (rng.chance(0.85)) { b.push(-101, 0.08, 62 + i * 3.1, rng.range(-0.06, 0.06)); auto(b); b.pop(); }
    for (const [x, z] of [[-226, 92], [-104, 104], [-226, 168], [-165, 176], [-198, 84], [-130, 84]] as const) { b.push(x, 0, z).cyl(0, 0, 0, 0.16, 0.1, 11, 0x8b9196, S.paint, 6, false).box(0, 11, 0, 1.9, 0.18, 0.5, 0xffe2b0, S.lamp).solid(0, 0, 0, 0.4, 6, 0.4).pop(); glow.push(x, g + 0.12, z, 18); }
  }
  b.pop();
}
