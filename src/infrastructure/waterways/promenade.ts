import { PROMENADE as P } from '../../config/masterplan';
import type { SignId } from '../../config/signs';
import { S, sign } from '../../buildings/kit';
import type { SiteCtx } from '../../buildings/public/layout';
import { put } from '../props';

/** Streaming bounds of the riverside walk, in world metres. */
export const PROMENADE_RECT = [P.x0 - 6, 838, P.x1 + 6, 1040] as const;
interface Station { x: number; z: number; /** Unit vector pointing inland. */ nx: number; nz: number; s: number }

/**
 * Riverside walk on the north bank. It follows the water's edge, so everything
 * is placed by distance along the bank and distance inland from it.
 */
export function promenade(c: SiteCtx, river: (x: number, z: number) => number, mid: (x: number) => number): void {
  const { b, lod, rng, plants, ground } = c, Y = P.deck, W = P.back - P.front, step = 4;
  const line: Station[] = [];
  for (let x: number = P.x0; x <= P.x1; x += step) {
    let z = mid(x); while (river(x, z) < P.front) z -= 0.5;
    line.push({ x, z, nx: 0, nz: -1, s: 0 });
  }
  // Smooth the edge, then take inland directions from it.
  for (let k = 0; k < 6; k++) { const o = line.map((p) => p.z); for (let i = 1; i < line.length - 1; i++) line[i]!.z = (o[i - 1]! + o[i]! * 2 + o[i + 1]!) / 4; }
  line.forEach((p, i) => { const a = line[Math.max(0, i - 1)]!, q = line[Math.min(line.length - 1, i + 1)]!, l = Math.hypot(q.x - a.x, q.z - a.z); p.nx = (q.z - a.z) / l; p.nz = -(q.x - a.x) / l; if (i) p.s = line[i - 1]!.s + Math.hypot(p.x - line[i - 1]!.x, p.z - line[i - 1]!.z); });
  const total = line[line.length - 1]!.s;
  /** World point `s` metres along and `d` metres inland, with its heading. */
  const at = (s: number, d: number) => { let i = 0; while (i < line.length - 2 && line[i + 1]!.s < s) i++; const p = line[i]!, q = line[i + 1]!, t = (s - p.s) / (q.s - p.s), nx = p.nx + (q.nx - p.nx) * t, nz = p.nz + (q.nz - p.nz) * t; return { x: p.x + (q.x - p.x) * t + nx * d, z: p.z + (q.z - p.z) * t + nz * d, /** Local +z faces the river. */ yaw: Math.atan2(-nx, -nz) }; };
  const on = (s: number, d: number, f: () => void, y = Y) => { const p = at(s, d); b.push(p.x, y, p.z, p.yaw); f(); b.pop(); };
  const strip = (d0: number, d1: number, y: number, color: number, type: number) => { for (let i = 0; i < line.length - 1; i++) { const p = line[i]!, q = line[i + 1]!, v = (o: Station, d: number) => [o.x + o.nx * d, y, o.z + o.nz * d] as const; b.quad(v(p, d0), v(q, d0), v(q, d1), v(p, d1), color, type, [p.s, d0, q.s, d1]); } };
  b.ground = Y - 0.2;

  // Paving bands: granite edge, stone walk, cycle track, planted strip and a back path.
  strip(0, 0.9, Y, 0x8d877c, S.stone); strip(0.9, 9.2, Y, 0xc9b79a, S.paving); strip(9.2, 9.5, Y, 0xe9e4d6, S.concrete); strip(9.5, 12.3, Y, 0x8f4436, S.floor); strip(12.3, 12.6, Y, 0xe9e4d6, S.concrete); strip(12.6, 16.2, Y - 0.02, 0x5f7d3c, S.grass); strip(16.2, W, Y, 0xb9a98f, S.paving);
  for (let i = 0; i < line.length - 1; i++) {
    const p = line[i]!, q = line[i + 1]!, L = q.s - p.s;
    b.quad([p.x, -4, p.z], [q.x, -4, q.z], [q.x, Y, q.z], [p.x, Y, p.z], 0x857c6e, S.stone);
    const bp = [p.x + p.nx * W, p.z + p.nz * W] as const, bq = [q.x + q.nx * W, q.z + q.nz * W] as const; b.quad([bq[0], Y - 1.5, bq[1]], [bp[0], Y - 1.5, bp[1]], [bp[0], Y, bp[1]], [bq[0], Y, bq[1]], 0x9a9286, S.stone);
    if (!lod) on(p.s + L / 2, W / 2, () => b.solid(0, -3, 0, L + 0.3, 3, W));
  }
  for (const [s, k] of [[0, -1], [total, 1]] as const) on(s, W / 2, () => b.box(k * 0.05, -4, 0, 0.1, 4, W, 0x857c6e, S.stone, { faces: 'rl' }));

  // Places where the railing opens.
  const sAt = (x: number) => { const i = Math.max(1, line.findIndex((p) => p.x >= x)), p = line[i - 1]!, q = line[i]!; return p.s + ((q.s - p.s) * (x - p.x)) / (q.x - p.x); }, bridge = sAt(P.bridge), decks = [total * 0.16, total * 0.45, total * 0.72], jetty = total * 0.3;
  const gaps: [number, number][] = [...decks.map((s): [number, number] => [s - 6, s + 6]), [jetty - 2, jetty + 2], [bridge - 2.1, bridge + 2.1]];
  const guard = (x0: number, z0: number, x1: number, z1: number) => { // Railing in the current frame.
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2)); b.push((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0));
    b.box(0, 1.05, 0, L, 0.07, 0.1, 0x5d3a24, S.wood, { faces: 'fbtu' }).box(0, 0.1, 0, L, 0.92, 0.04, 0x26433f, S.stripe, { faces: 'fb' }).solid(0, 0, 0, L, 1.15, 0.12); if (!lod) for (let i = 0; i <= n; i++) b.box(-L / 2 + (i * L) / n, 0, 0, 0.09, 1.06, 0.09, 0x26433f, S.car, { faces: 'fbrl' }); b.pop();
  };
  if (lod < 2) for (let s = 0; s < total - 0.5;) { const g = gaps.find(([a, z]) => s < z && s >= a - 0.01), next = g ? g[1] : Math.min(total, s + 8, ...gaps.filter(([a]) => a > s + 0.01).map(([a]) => a)); if (!g) { const L = next - s; on((s + next) / 2, 0.35, () => guard(-L / 2, 0, L / 2, 0)); } s = next; }

  // Timber viewing decks over the water.
  for (const s of decks) on(s, 0, () => {
    b.wall(0, -0.3, 4.4, 12, 0.32, 9.6, 0x8a6242, S.wood, { faces: 'fbrltu' }); for (const x of [-5, 0, 5]) for (const z of [3, 8]) b.cyl(x, -9, z, 0.32, 0.32, 8.7, 0x9a958a, S.concrete, 8, false);
    if (lod === 2) return;
    guard(-6, 9, 6, 9); guard(-5.95, 0, -5.95, 9); guard(5.95, 9, 5.95, 0); for (const x of [-3.4, 3.4]) put(b, 'bench', x, 0.02, 6.4, 0);
    for (const x of [-5.6, 5.6]) put(b, 'lampPark', x, 0.02, 8.6); b.box(0, 0.02, 8.4, 0.3, 1, 0.3, 0x26433f, S.car).box(0, 1, 8.4, 0.9, 0.06, 0.6, 0xb7bcbc, S.metal);
  });
  // Foundations and first pontoon of the boat jetty. Boats arrive in a later phase.
  on(jetty, 0, () => {
    for (let i = 0; i < 10; i++) b.wall(0, -0.32 - i * 0.2, 0.6 + i * 1.2, 3.2, 0.3, 1.25, 0xa49c8e, S.concrete);
    b.wall(0, -2.3, 17, 13, 0.4, 10, 0xa49c8e, S.concrete, { faces: 'fbrltu' }); for (const x of [-5.6, 5.6]) for (const z of [13, 17, 21]) b.cyl(x, -9, z, 0.42, 0.42, 9.6, 0x8d877c, S.concrete, 10).solid(x, -2, z, 0.8, 2.6, 0.8);
    if (lod === 2) return;
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { b.beam([s * 1.55, 1.02 - i * 0.6, i * 3.1], [s * 1.55, 1.02 - (i + 1) * 0.6, (i + 1) * 3.1], 0.07, 0x26433f, S.car); b.box(s * 1.55, -0.5 - i * 0.6, i * 3.1 + 0.2, 0.07, 1.5, 0.07, 0x26433f, S.car); }
    for (const x of [-4, 0, 4]) b.cyl(x, -1.9, 21.4, 0.16, 0.2, 0.55, 0xe0b32c, S.car, 8); b.push(0, -1.9, 0); for (const [x, z] of [[-6.4, 15], [6.4, 15]] as const) guard(x, z - 2.6, x, z + 5); b.pop();
  });

  if (lod < 2) {
    for (let s = 7, i = 0; s < total - 4; s += 7, i++) {
      if (gaps.some(([a, z]) => s > a - 1 && s < z + 1)) continue;
      if (i % 2) on(s, 1.3, () => put(b, 'lampPark', 0, 0, 0)); else on(s, 3, () => put(b, i % 4 ? 'stoneBench' : 'bench', 0, 0, 0));
      if (i % 5 === 2) on(s + 2, 8.6, () => put(b, 'bin', 0, 0, 0, Math.PI));
      if (i % 3 === 0) on(s + 3, 12.9, () => put(b, 'bollardLight', 0, 0, 0));
      on(s, 14.4, () => put(b, i % 3 ? 'flowerbed' : 'hedge', 0, 0, 0));
    }
    // Food kiosks open towards the walk.
    const boards: SignId[] = ['tea2', 'fruit', 'tea', 'bakery'];
    [0.08, 0.36, 0.6, 0.9].forEach((k, i) => on(total * k, 15.2, () => {
      const col = [0xc8641e, 0x2f7f86, 0xb8392e, 0xd9a62e][i]!; b.wall(0, 0, -0.6, 4.6, 1.05, 2.6, 0x8a5a34, S.wood).box(0, 1.05, -1.8, 4.6, 1.6, 0.12, 0x8a5a34, S.wood); for (const x of [-2.2, 2.2]) b.box(x, 1.05, -0.6, 0.12, 1.6, 2.5, 0x8a5a34, S.wood);
      b.box(0, 1.05, 0.55, 4.7, 0.08, 0.7, 0xd8cdb8, S.stone).hip(0, 2.65, -0.4, 4.8, 3.2, 1.1, 0.7, 0xa4492c, S.tile, 0.4).quad([-2.4, 2.1, 2.5], [2.4, 2.1, 2.5], [2.4, 2.65, 0.8], [-2.4, 2.65, 0.8], col, S.stripe).quad([2.4, 2.08, 2.5], [-2.4, 2.08, 2.5], [-2.4, 2.63, 0.8], [2.4, 2.63, 0.8], col, S.stripe);
      sign(b, boards[i]!, 0, 2.62, 1.05, 3.4, 0.75); put(b, 'crates', -1.2, 1.12, -0.7); b.box(0, 2.5, -0.5, 1.6, 0.06, 0.12, 0xfff0d0, S.lamp, { faces: 'fbrlu' }); for (const x of [-3.6, 3.6]) put(b, 'chairs', x, 0, 4.2, rng.range(0, 3)); put(b, 'chairs', 0, 0, 5, rng.range(0, 3)); }));
    // Entrance arches where paths come down from the road.
    for (const k of [0.23, 0.53, 0.8]) on(total * k, W - 0.6, () => { for (const x of [-2.6, 2.6]) b.wall(x, -0.6, 0, 0.6, 4.4, 0.6, 0xb9a98f, S.stone); b.box(0, 3.4, 0, 6.6, 1, 0.5, 0x12394a, S.paint, { faces: 'fbrltu' }).push(0, 0, 0, Math.PI); sign(b, 'promenade', 0, 3.45, 0.32, 4.6, 0.9, false); b.pop(); });
    for (const k of [0.23, 0.53, 0.8]) { // Paved ramps up the grass bank.
      const n = 16, P2 = (i: number, o: number) => { const p = at(total * k, W + i * 2), t = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) }, x = p.x + t.x * o, z = p.z + t.z * o; return [x, Math.max(i ? 0 : Y, ground(x, z)) + 0.07, z] as const; };
      for (let i = 0; i < n; i++) { const a = P2(i, -1.8); if (river(a[0], a[2]) > 34) break; b.quad(a, P2(i, 1.8), P2(i + 1, 1.8), P2(i + 1, -1.8), 0xb9a98f, S.paving); }
    }
  }
  // Palms and shade trees in the planted strip.
  for (let s = 5, i = 0; s < total - 3; s += 9.5, i++) { if (Math.abs(s - bridge) < 6 || [0.08, 0.36, 0.6, 0.9, 0.23, 0.53, 0.8].some((k) => Math.abs(s - total * k) < 5)) continue; const p = at(s, i % 3 === 1 ? 17.6 : 14.4); plants[i % 3 === 1 ? 'mango' : 'palm'].push(p.x, Y - 0.05, p.z, rng.range(0, 6), i % 3 === 1 ? 0.62 : rng.range(0.8, 1.05), rng.next()); }

  footbridge(c, mid(P.bridge), (z) => river(P.bridge, z));
}

/** Arched footbridge from the walk to Kadavu Road. The deck clears the water by over five metres mid-river for boats. */
function footbridge({ b, lod, ground }: SiteCtx, mid: number, river: (z: number) => number): void {
  let z0 = mid; while (river(z0) < P.front + 2.5) z0 -= 0.5; let z1 = mid; while (river(z1) < 30) z1 += 0.5;
  const x = P.bridge, L = z1 - z0, y0 = P.deck, y1 = 7.5, y = (t: number) => y0 + (y1 - y0) * t + 2.6 * 4 * t * (1 - t), N = lod === 2 ? 10 : 40, w = 1.8, C = 0xb8392e, arch = (t: number) => y(t) + 9.5 * Math.max(0, 1 - ((t - 0.44) / 0.3) ** 2);
  const at = (t: number) => z0 + L * t;
  for (let i = 0; i < N; i++) {
    const a = i / N, e = (i + 1) / N, za = at(a), ze = at(e), ya = y(a), ye = y(e), l = Math.hypot(ze - za, ye - ya), u: [number, number, number, number] = [0, za, w * 2, ze];
    b.quad([x - w, ye, ze], [x + w, ye, ze], [x + w, ya, za], [x - w, ya, za], 0x9a7650, S.wood, u).quad([x - w, ya - 0.5, za], [x + w, ya - 0.5, za], [x + w, ye - 0.5, ze], [x - w, ye - 0.5, ze], 0x8b9196, S.metal);
    for (const s of [-1, 1]) b.quad([x + s * w, (s > 0 ? ye : ya) - 0.5, s > 0 ? ze : za], [x + s * w, (s > 0 ? ya : ye) - 0.5, s > 0 ? za : ze], [x + s * w, s > 0 ? ya : ye, s > 0 ? za : ze], [x + s * w, s > 0 ? ye : ya, s > 0 ? ze : za], C, S.car);
    if (!lod) { const n = Math.max(1, Math.ceil(Math.abs(ye - ya) / 0.2)); for (let k = 0; k < n; k++) { const t = a + (e - a) * ((k + 0.5) / n); b.solid(x, y(t) - 0.5, at(t), w * 2, 0.5, (ze - za) / n + 0.1); } for (const s of [-1, 1]) b.solid(x + s * w, Math.min(ya, ye), (za + ze) / 2, 0.12, 1.4, ze - za); }
    if (lod < 2) for (const s of [-1, 1]) { b.beam([x + s * w, ya + 1.1, za], [x + s * w, ye + 1.1, ze], 0.09, 0xd5dadb, S.car).box(x + s * w, ya, za, 0.08, 1.1, 0.08, C, S.car, { faces: 'fbrl' }); for (const q of [1, -1]) { const g = s * w + q * 0.01; b.quad([x + g, (q > 0 ? ye : ya) + 0.12, q > 0 ? ze : za], [x + g, (q > 0 ? ya : ye) + 0.12, q > 0 ? za : ze], [x + g, (q > 0 ? ya : ye) + 0.98, q > 0 ? za : ze], [x + g, (q > 0 ? ye : ya) + 0.98, q > 0 ? ze : za], 0x3a4348, S.stripe, [0, 0, l, 0.9]); } }
    // Twin tied arches and their hangers over the main span.
    for (const s of [-1, 1]) if (arch(a) > ya + 0.05 || arch(e) > ye + 0.05) { b.beam([x + s * (w + 0.35), arch(a), za], [x + s * (w + 0.35), arch(e), ze], 0.42, C, S.car); if (lod < 2 && arch(a) - ya > 1.4 && i % 2 === 0) b.beam([x + s * (w + 0.35), arch(a), za], [x + s * (w + 0.1), ya, za], 0.05, 0xd5dadb, S.car); }
  }
  if (lod < 2) for (const t of [0.34, 0.44, 0.54]) b.box(x, arch(t) - 0.15, at(t), w * 2 + 0.7, 0.24, 0.24, C, S.car, { faces: 'fbrltu' });
  // Piers with cutwaters where the arch springs, a flood mark band, and an abutment at each end.
  for (const t of [0.14, 0.74]) { b.wall(x, -8, at(t), 5, 8 + y(t) - 0.5, 1.6, 0xa49c8e, S.concrete); for (const s of [-1, 1]) b.cyl(x + s * 2.5, -8, at(t), 0.8, 0.8, 9.2, 0x8d877c, S.concrete, 10); b.box(x, 1, at(t), 5.1, 0.4, 1.7, 0xe0b32c, S.hazard, { faces: 'fbrl' }); }
  b.wall(x, -1, z0 + 0.6, 4.4, y0 + 0.6, 1.2, 0x9a9286, S.stone).wall(x, 1, z1 - 0.4, 5, 6.1, 3, 0x9a9286, S.stone);
  if (lod === 2) return;
  for (const s of [-1, 1]) for (const t of [0.02, 0.2, 0.32, 0.56, 0.68, 0.8, 0.98]) put(b, 'lampPark', x + s * (w - 0.1), y(t), at(t));
  // Paved landing to the lane on the south bank.
  for (let z = z1; z < 1050; z += 3) { const g = (q: number) => (q <= z1 ? y1 : Math.max(ground(x, q) + 0.08, q < z1 + 8 ? y1 - (q - z1) * 0.06 : 0)); b.quad([x - w, g(z + 3), z + 3], [x + w, g(z + 3), z + 3], [x + w, g(z), z], [x - w, g(z), z], 0xb9a98f, S.paving); if (!lod) b.solid(x, g(z + 1.5) - 1, z + 1.5, w * 2, 1, 3.1); }
  sign(b, 'promenade', x, y1 + 2.5, z1 + 0.3, 3.4, 0.8); for (const s of [-1, 1]) b.wall(x + s * 2, y1 - 1, z1 + 0.2, 0.3, 4.5, 0.3, 0x12394a, S.car);
}
