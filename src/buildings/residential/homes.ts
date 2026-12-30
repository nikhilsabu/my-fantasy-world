import { type BuildCtx, compound, CONCRETE, foundation, LATERITE, PAINT, parapet, roofClutter, S, slab, TILE, VIVID, waterTank, WOOD } from '../kit';
import { parkedCar } from '../../vehicles/cars/models';

export function apartment(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx;
  const floors = rng.int(4, 12), fh = 3.05, gh = 3, H = gh + floors * fh, W = w - 5, D = d - 5, wall = rng.pick(PAINT), accent = rng.pick(VIVID);
  foundation(b, w, d);
  b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0xb7a996, S.paving);
  b.solid(0, 0, 0, W, H, D);
  b.box(0, 0, 0, W - 0.6, gh, D - 0.6, 0x6d6a66, S.paint, { faces: 'fbrl' });
  b.box(0, gh, 0, W, H - gh, D, wall, S.windows, { faces: 'fbrl', bay: [3.1, fh] });
  b.quad([-W / 2, H, D / 2], [W / 2, H, D / 2], [W / 2, H, -D / 2], [-W / 2, H, -D / 2], CONCRETE);
  if (lod === 2) return;
  parapet(b, H, W, D, wall, 1.1);
  const stacks = W > 20 ? 3 : 2;
  for (let i = 0; i < stacks; i++) {
    const x = -W / 2 + ((i + 0.5) * W) / stacks, bw = Math.min(4.4, W / stacks - 1.2);
    for (const s of [1, -1]) {
      if (lod === 1 || s < 0) { for (let f = 0; f < floors; f += lod + 1) b.box(x, gh + f * fh, s * (D / 2 + 0.6), bw, 1.05, 1.2, i % 2 ? accent : 0xf2eee4, S.paint, { faces: 'fbrlt' }); continue; }
      for (let f = 0; f < floors; f++) {
        const y = gh + f * fh, z = s * (D / 2 + 0.65);
        b.box(x, y - 0.08, z, bw, 0.16, 1.3, 0xe9e5db, S.paint, { faces: 'frltu' });
        b.box(x, y + 0.08, z + 0.6, bw, 0.95, 0.06, i % 2 ? accent : 0x4b5359, i % 2 ? S.paint : S.stripe, { faces: 'fb' });
        for (const q of [-1, 1]) b.box(x + (q * bw) / 2, y + 0.08, z, 0.06, 0.95, 1.3, 0xe9e5db, S.paint, { faces: 'rlt' });
      }
    }
  }
  b.box(0, H, 0, 4.5, 3.4, 5, accent);
  if (lod === 0) {
    for (let i = 0; i <= 5; i++) b.box(-W / 2 + (i * W) / 5, 0, D / 2 - 0.1, 0.45, gh, 0.45, 0xe9e5db, S.paint, { faces: 'frl' });
    if (rng.chance(0.7)) { b.push(rng.range(-W / 3, W / 3), 0.03, D / 2 + 1.6, Math.PI / 2); parkedCar(b, rng); b.pop(); }
  }
  roofClutter(ctx, W, D, H);
  compound(ctx, w, d, 0xe4dccb, 1.5);
}

/** Contemporary two-storey villa: stacked volumes, deep slabs, a car porch. */
export function villa(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx;
  const W = w * 0.62, D = d * 0.5, fh = 3.2, wall = rng.pick([0xf5f2ea, 0xefe9dc, 0xe7e3da, 0xf0e2cd]), accent = rng.pick([0x8a5a3a, 0x59606a, 0xa4553a, 0x6f7f5a]), s = rng.chance(0.5) ? 1 : -1, tiled = rng.chance(0.4);
  b.push(0, 0, -d * 0.1);
  foundation(b, W + 3, D + 3);
  b.solid(0, 0, 0, W, fh * 2, D);
  b.box(0, 0.35, 0, W, fh, D, wall, S.windows, { faces: 'fbrl', bay: [3.2, fh], top: 0xd8d2c4 });
  b.box(s * W * 0.14, fh + 0.35, -0.4, W * 0.72, fh, D * 0.86, wall, S.windows, { faces: 'fbrl', bay: [2.8, fh], top: 0xd8d2c4 });
  if (tiled) b.hip(s * W * 0.14, fh * 2 + 0.35, -0.4, W * 0.72, D * 0.86, 2.3, 0.8, rng.pick(TILE));
  else b.box(s * W * 0.14, fh * 2 + 0.35, -0.2, W * 0.72 + 1.8, 0.28, D * 0.86 + 1.8, 0xf4f1ea, S.paint, { faces: 'fbrltu' });
  if (lod < 2) {
    slab(b, fh + 0.3, W, D, 0.7, 0xf4f1ea, 0.2);
    b.box(-s * (W / 2 - 1), 0.35, D / 2 + 0.2, 1.7, fh * 2 + 0.9, 0.5, accent);
    b.box(-s * W * 0.28, fh + 0.1, D / 2 + 2.4, W * 0.46, 0.24, 4.6, 0xf4f1ea, S.paint, { faces: 'fbrltu' });
  }
  if (lod === 0) {
    for (const q of [-1, 1]) b.wall(-s * W * 0.28 + q * W * 0.2, 0, D / 2 + 4.3, 0.35, fh + 0.1, 0.35, accent, S.paint, { faces: 'fbrl' });
    b.box(s * W * 0.14, fh + 0.5, D * 0.43 + 0.7, W * 0.5, 0.95, 0.05, 0x9ec3c9, S.glass, { faces: 'fb' });
    if (rng.chance(0.75)) { b.push(-s * W * 0.28, 0.05, D / 2 + 2.3, 0); parkedCar(b, rng); b.pop(); }
    b.box(W * 0.05, 0, D / 2 + 0.7, 3, 0.35, 1.2, 0xc9c0ae);
    b.box(s * W * 0.2, 0.36, D / 2 + 0.03, 1.2, 2.2, 0.08, WOOD, S.wood, { faces: 'frlt' });
  }
  if (!tiled) roofClutter(ctx, W * 0.6, D * 0.7, fh * 2 + 0.6);
  b.pop();
  compound(ctx, w, d, rng.pick([0xefe9dc, 0xd8cdb8, 0xb9a58b]), 1.6);
}

/** Traditional tiled house with a pillared veranda, gabled porch, well and tulsi platform. */
export function kerala(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx;
  const W = w * rng.range(0.56, 0.68), D = d * 0.4, h = 3, storey = rng.chance(0.28), tile = rng.pick(TILE), wall = rng.pick([0xf7f3e8, 0xf2ead6, 0xf6ecd0, 0xe9efe2, 0xf0d9c2]);
  const s = rng.chance(0.5) ? 1 : -1;
  b.push(0, 0, -d * 0.09);
  b.box(0, -2, 0.9, W + 1, 2.45, D + 3.2, 0x8f4a38, S.paint, { top: 0x8a3226 });
  b.solid(0, -2, 0.9, W + 1, 2.45, D + 3.2).solid(0, 0.45, -0.2, W, h, D);
  b.push(0, 0.45, 0);
  const hh = storey ? h * 2 : h;
  b.box(0, 0, -0.2, W, hh, D, wall, S.windows, { faces: 'fbrl', bay: [3, h] });
  b.hip(0, hh, -0.2, W, D, D * 0.36, 0.9, tile, S.tile, 0.45);
  if (lod < 2) {
    // Veranda roof, lower pitch, on turned posts.
    const vy = h - 0.35, z0 = D / 2 - 0.2, z1 = z0 + 2.4;
    b.quad([-W / 2 - 0.5, vy - 0.5, z1 + 0.5], [W / 2 + 0.5, vy - 0.5, z1 + 0.5], [W / 2 + 0.3, vy + 0.55, z0], [-W / 2 - 0.3, vy + 0.55, z0], tile, S.tile);
    b.quad([W / 2 + 0.5, vy - 0.54, z1 + 0.5], [-W / 2 - 0.5, vy - 0.54, z1 + 0.5], [-W / 2 - 0.3, vy + 0.5, z0], [W / 2 + 0.3, vy + 0.5, z0], WOOD, S.wood);
    // Gabled entrance porch.
    const px = s * W * 0.18, pw = 3.6, g0 = z1 + 1.5, pt = vy + 1.7;
    b.quad([px + pw / 2 + 0.3, vy - 0.3, g0], [px + pw / 2 + 0.3, vy - 0.3, z0], [px, pt, z0], [px, pt, g0], tile, S.tile);
    b.quad([px - pw / 2 - 0.3, vy - 0.3, z0], [px - pw / 2 - 0.3, vy - 0.3, g0], [px, pt, g0], [px, pt, z0], tile, S.tile);
    b.tri([px - pw / 2 - 0.2, vy - 0.3, g0 - 0.15], [px + pw / 2 + 0.2, vy - 0.3, g0 - 0.15], [px, pt - 0.1, g0 - 0.15], WOOD, S.wood);
    if (lod === 0) {
      const n = Math.max(4, Math.round(W / 2.4));
      for (let i = 0; i <= n; i++) { const x = -W / 2 + (i * W) / n; if (Math.abs(x - px) > pw / 2 - 0.3) { b.cyl(x, 0, z1 + 0.1, 0.13, 0.1, vy - 0.42, 0xefe6d2, S.paint, 6, false); b.box(x, 0, z1 + 0.1, 0.34, 0.3, 0.34, 0x7a3a2a); } }
      for (const q of [-1, 1]) b.cyl(px + (q * pw) / 2, -0.45, g0 - 0.3, 0.17, 0.13, vy + 0.25, 0xefe6d2, S.paint, 6, false);
      b.box(px, 0.02, D / 2 - 0.16, 1.3, 2.3, 0.1, WOOD, S.wood, { faces: 'frlt' });
      b.box(px, -0.45, z1 + 1.1, 2.6, 0.22, 1.2, 0x9a4a3a);
    }
  }
  b.pop().pop();
  if (lod === 0) {
    const wx = -s * w * 0.33, wz = -d * 0.36;
    b.cyl(wx, -0.5, wz, 1, 1, 1.35, LATERITE, S.paint, 10, false); b.cyl(wx, 0.55, wz, 0.82, 0.82, 0.02, 0x101a1c, S.glass, 10);
    b.solid(wx, 0, wz, 1.7, 0.9, 1.7);
    b.box(wx - 1.1, 0, wz, 0.14, 2.2, 0.14, WOOD).box(wx + 1.1, 0, wz, 0.14, 2.2, 0.14, WOOD).box(wx, 2.1, wz, 2.5, 0.12, 0.12, WOOD);
    b.box(s * w * 0.12, 0, d * 0.34, 0.8, 0.75, 0.8, 0xe8dcc0).box(s * w * 0.12, 0.75, d * 0.34, 0.5, 0.25, 0.5, 0x9a4a3a);
    if (rng.chance(0.4)) waterTank(b, -s * w * 0.36, 0, 0);
  }
  compound(ctx, w, d, rng.chance(0.6) ? LATERITE : 0xe4dcc6, 1.2);
}

export function village(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx;
  const W = w * 0.52, D = d * 0.36, h = 2.7, kind = rng.int(0, 5), color = rng.pick([LATERITE, 0xf0e8d4, 0xa9c4b8, 0xe2c79c, 0xd7dfe4]);
  b.push(0, 0, -d * 0.08);
  b.wall(0, -2, 0, W + 1.6, 2.3, D + 1.6, 0x8f5a44);
  b.push(0, 0.3, 0).solid(0, 0, 0, W, h, D);
  b.box(0, 0, 0, W, h, D, color, S.windows, { faces: 'fbrl', bay: [3, h] });
  const mat = kind === 0 ? S.thatch : kind === 1 ? S.metal : S.tile, rc = kind === 0 ? 0x8b7348 : kind === 1 ? 0x8a9396 : rng.pick(TILE);
  b.hip(0, h, 0, W, D + 2, (D + 2) * 0.33, 0.8, rc, mat, 0.7);
  if (lod === 0) for (let i = 0; i < 4; i++) b.box(-W / 2 + 0.2 + (i * (W - 0.4)) / 3, -0.3, D / 2 + 1.2, 0.18, h - 0.1, 0.18, WOOD, S.wood, { faces: 'fbrl' });
  b.pop().pop();
  if (lod < 2 && rng.chance(0.5)) compound(ctx, w, d, LATERITE, 0.9);
}
