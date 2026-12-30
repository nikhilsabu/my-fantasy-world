import { CONCRETE, S, sign } from '../../buildings/kit';
import { entrance } from '../../buildings/public/layout';
import type { SiteCtx } from '../../buildings/public/sites';
import type { MeshBuilder } from '../../world/generation/MeshBuilder';

/** Airfield layout on level ground. Runway 09/27 is 2,560 m, with 45 m width and a parallel taxiway. */
export const AIRFIELD = { runway: { x0: -1920, x1: 640, z: -1840, w: 45 }, taxi: { z: -1680, w: 23 }, apron: { x0: -900, x1: -300, z0: -1610, z1: -1486 }, terminal: { x: -600, z: -1450, w: 300, d: 52 } };

export function airport({ b, lod, ground, plants, rng, glow }: SiteCtx): void {
  const g = ground(-600, -1600), R = AIRFIELD.runway, A = AIRFIELD.apron, T = AIRFIELD.terminal;
  b.push(0, g, 0);
  const flat = (x0: number, z0: number, x1: number, z1: number, col: number, t: number = S.tarmac, y = 0.06) => { const n = Math.max(1, Math.ceil(Math.max(x1 - x0, z1 - z0) / 260)), h = x1 - x0 > z1 - z0; for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n; const X0 = h ? x0 + (x1 - x0) * a : x0, X1 = h ? x0 + (x1 - x0) * c : x1, Z0 = h ? z0 : z0 + (z1 - z0) * a, Z1 = h ? z1 : z0 + (z1 - z0) * c; b.quad([X0, y, Z1], [X1, y, Z1], [X1, y, Z0], [X0, y, Z0], col, t); } };
  flat(R.x0 - 60, R.z - 30, R.x1 + 60, R.z + 30, 0x4a4b4d); flat(R.x0, R.z - R.w / 2, R.x1, R.z + R.w / 2, 0x3a3b3d, S.tarmac, 0.1);
  flat(R.x0 + 20, AIRFIELD.taxi.z - 11.5, R.x1 - 20, AIRFIELD.taxi.z + 11.5, 0x4a4b4d); flat(A.x0, A.z0, A.x1, A.z1, 0x8d8b84, S.paving);
  for (const x of [R.x0 + 40, -1300, -700, -100, R.x1 - 40]) flat(x - 12, R.z + 20, x + 12, AIRFIELD.taxi.z, 0x4a4b4d, S.tarmac, 0.08);
  for (const x of [-840, -600, -360]) flat(x - 12, AIRFIELD.taxi.z, x + 12, A.z0 + 2, 0x4a4b4d, S.tarmac, 0.08);
  // Markings: centreline, threshold bars, aiming points, taxi lines.
  const W = 0xf0efe8, Y = 0xe0b32c, line = (x0: number, z0: number, x1: number, z1: number, c: number) => flat(x0, z0, x1, z1, c, S.paint, 0.14);
  for (let x = R.x0 + 120; x < R.x1 - 120; x += 50) line(x, R.z - 0.45, x + 30, R.z + 0.45, W);
  for (const s of [-1, 1]) line(R.x0, R.z + s * 21.8 - 0.45, R.x1, R.z + s * 21.8 + 0.45, W);
  for (const [x, d] of [[R.x0 + 10, 1], [R.x1 - 10, -1]] as const) { for (let i = 0; i < 12; i++) { const z = R.z - 18.6 + i * 3.4 - (i < 6 ? 0.9 : -0.9); line(Math.min(x, x + d * 32), z, Math.max(x, x + d * 32), z + 1.8, W); } for (const s of [-1, 1]) line(Math.min(x + d * 390, x + d * 440), R.z + s * 9 - 3.5, Math.max(x + d * 390, x + d * 440), R.z + s * 9 + 3.5, W); }
  line(R.x0 + 20, AIRFIELD.taxi.z - 0.2, R.x1 - 20, AIRFIELD.taxi.z + 0.2, Y); for (const x of [-840, -600, -360]) line(x - 0.2, AIRFIELD.taxi.z, x + 0.2, A.z0 + 60, Y);
  if (lod < 2) for (let x = R.x0; x <= R.x1; x += 60) for (const s of [-1, 1]) { b.box(x, 0.06, R.z + s * 25, 0.4, 0.4, 0.4, 0xffe9c0, S.led, { faces: 'fbrlt' }); if (x % 240 === 0) glow.push(x, g + 0.16, R.z + s * 25, 5); }

  // Terminal: sweeping tiled-roof homage, glazed on both sides.
  b.push(T.x, 0, T.z);
  b.wall(0, -1, 0, T.w, 13, T.d, 0x54707f, S.curtain, { faces: 'fbrl', bay: [3, 4.3] });
  for (let i = 0; i < 5; i++) { const x = -T.w / 2 + 30 + i * 60; b.hip(x, 12, 0, 60, T.d + 14, i === 2 ? 12 : 8, 2.5, 0xa4492c, S.tile, 0.25); if (lod < 2) for (const q of [-28, 28]) b.wall(x + q, 0, T.d / 2 + 6, 1.1, 11.6, 1.1, 0xf0e8d6); }
  if (lod < 2) {
    b.wall(0, -0.8, T.d / 2 + 11, T.w, 1.1, 16, 0xb7a894, S.paving); sign(b, 'airport', 0, 9.2, T.d / 2 + 9.8, 46, 5);
    for (const x of [-90, -30, 30, 90]) { entrance({ b, lod }, x, T.d / 2, 0.32, 7); b.quad([x - 4, 0.02, T.d / 2 + 21.6], [x + 4, 0.02, T.d / 2 + 21.6], [x + 4, 0.3, T.d / 2 + 19], [x - 4, 0.3, T.d / 2 + 19], 0xb0aaa0, S.concrete); }
    for (let i = 0; i < 7; i++) { const x = -126 + i * 42; b.box(x, 4.4, -T.d / 2 - 14, 3.4, 3.2, 28, 0xd7dad8, S.stripe, { faces: 'fbrltu' }).cyl(x, 0, -T.d / 2 - 24, 1.1, 1.1, 4.4, 0x9aa0a4, S.paint, 8).solid(x, 4.4, -T.d / 2 - 14, 3.4, 3.2, 28); }
  }
  b.pop();
  for (let i = 0; i < 5; i++) { b.push(-600 - 120 + i * 60, 0.1, -1536, 0); if (i !== 3) aircraft(b, [0xb3261e, 0x23456b, 0x2f8a5a, 0xd0861f, 0x5b1a4a][i]!); b.pop(); }
  // Control tower and hangars.
  b.push(-380, 0, -1430).cyl(0, -1, 0, 4.6, 3.6, 38, 0xe9e5da, S.paint, 12, false).cyl(0, 37, 0, 5, 8, 3, 0xe9e5da, S.paint, 12).cyl(0, 40, 0, 7.6, 8.6, 4.2, 0x2a4a55, S.glass, 12).cyl(0, 44.2, 0, 9.2, 8, 1, 0xa4492c, S.metal, 12).cyl(0, 45.2, 0, 0.3, 0.1, 9, 0xc8230f).solid(0, 0, 0, 8, 40, 8).pop();
  for (let i = 0; i < 3; i++) { b.push(-1250 + i * 92, 0, -1560, Math.PI).wall(0, -1, 0, 80, 17, 62, 0xb9c4c6, S.metal, { faces: 'brl' }).box(0, 0, 30, 70, 14, 0.6, 0x5f7f95, S.metal, { faces: 'f' }).box(0, 13, 31, 80, 4, 0.8, 0xe9e5da); b.hip(0, 16, 0, 80, 62, 7, 1, 0x8d9ba0, S.metal, 1); b.pop(); }
  // Car park, approach loop, perimeter fence.
  flat(-760, -1408, -640, -1362, 0x55565a); flat(-560, -1408, -440, -1362, 0x55565a); flat(-760, -1418, -440, -1408, 0x55565a, S.tarmac, 0.09);
  for (const x of [-640, -560]) flat(x - 5, -1410, x + 5, -1336, 0x55565a, S.tarmac, 0.09);
  if (lod < 2) { for (let x = -2020; x < 770; x += 40) if (Math.abs(x + 600) > 170) b.box(x + 20, 0, -1356, 40, 2.4, 0.06, 0x9aa0a4, S.stripe, { faces: 'fb' }).solid(x + 20, 0, -1356, 40, 3, 0.2); for (let i = 0; i < 26; i++) plants.palm.push(-760 + i * 12.6, g, -1358, rng.range(0, 6), 0.95, rng.next()); }
  b.box(0, 0, 0, 0.01, 0.01, 0.01, CONCRETE); b.pop();
}

/** Narrow-body airliner, 39 m long with a 35 m span. Nose toward +z. */
export function aircraft(b: MeshBuilder, tail: number): void {
  const w = 0xf4f5f3, N = 12, sec: [number, number, number][] = [[19.5, 0.1, 3.4], [18.6, 1, 3.5], [16.5, 1.75, 3.75], [13, 1.98, 3.9], [-9, 1.98, 3.9], [-15, 1.3, 4.5], [-19.5, 0.35, 5.3]];
  for (let s = 0; s < sec.length - 1; s++) for (let i = 0; i < N; i++) { const p = ([z, r, y]: [number, number, number], k: number) => { const a = (k / N) * 6.28319; return [Math.cos(a) * r, y + Math.sin(a) * r, z] as const; }; b.quad(p(sec[s]!, i + 1), p(sec[s]!, i), p(sec[s + 1]!, i), p(sec[s + 1]!, i + 1), w, S.car); b.quad(p(sec[s]!, i), p(sec[s]!, i + 1), p(sec[s + 1]!, i + 1), p(sec[s + 1]!, i), w, S.car); }
  for (const s of [-1, 1]) { const f = (a: readonly [number, number, number], c: readonly [number, number, number], d: readonly [number, number, number], e: readonly [number, number, number], col: number) => { b.quad(a, c, d, e, col, S.car); b.quad(e, d, c, a, col, S.car); }; f([s * 1.6, 2.9, 5], [s * 17.5, 4.1, -3.6], [s * 17.5, 4.1, -5.2], [s * 1.6, 2.9, -3], 0xd2d6d6); f([s * 0.6, 5, -14.4], [s * 6.4, 5.6, -18], [s * 6.4, 5.6, -19.2], [s * 0.6, 5, -17.8], 0xd2d6d6); b.cyl(s * 5.6, 1.1, 1.8, 0.02, 0.02, 0.02, w); b.push(s * 5.6, 2, 3.4); for (let i = 0; i < 3; i++) b.drum(0, 0, -i * 1.1, 1 - i * 0.12, 1.1, i ? w : tail, 12, 'z'); b.pop(); b.drum(s * 2.6, 0.55, -1.4, 0.55, 0.5, 0x222222, 10).beam([s * 2.6, 0.5, -1.4], [s * 2.2, 3, -1.4], 0.25, 0x8b9196); b.box(s * 1.98, 4.1, 1.8, 0.03, 0.4, 24, 0x23323a, S.windows, { faces: 'rl', bay: [0.9, 0.4] }); f([0.05 * s, 5.6, -13], [0.05 * s, 11.8, -18.6], [0.05 * s, 11.8, -20.6], [0.05 * s, 5.4, -19], tail); }
  b.drum(0, 0.45, 14, 0.45, 0.5, 0x222222, 10).beam([0, 0.5, 14], [0, 2.4, 14], 0.2, 0x8b9196).box(0, 4.1, 17.2, 2.1, 0.6, 0.6, 0x1c2830, S.glass).solid(0, 0, 0, 4, 6, 38);
}
