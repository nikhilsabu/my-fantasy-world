import { type BuildCtx, compound, CONCRETE, foundation, PAINT, parapet, roofClutter, S, TILE } from '../kit';
import { truck } from '../../vehicles/cars/models';

export function warehouse(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx, W = w * 0.8, D = d * 0.68, h = rng.range(7, 11), col = rng.pick([0xb9c4c6, 0x9fb0b4, 0xd0c8b4, 0x8fa3a8, 0xc2b39a]);
  foundation(b, w, d);
  b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0x8d877c, S.paving);
  b.push(0, 0, -d * 0.1).wall(0, 0, 0, W, h, D, col, S.metal, { faces: 'fbrl' });
  const saw = rng.chance(0.3);
  if (saw) { const n = Math.max(2, Math.round(W / 11)); for (let i = 0; i < n; i++) { const x0 = -W / 2 + (i * W) / n, x1 = x0 + W / n; b.quad([x0, h + 3, D / 2], [x1, h, D / 2], [x1, h, -D / 2], [x0, h + 3, -D / 2], 0x7d8a8d, S.metal).quad([x0, h, -D / 2], [x0, h, D / 2], [x0, h + 3, D / 2], [x0, h + 3, -D / 2], 0x9fc0c8, S.glass).tri([x0, h, D / 2], [x1, h, D / 2], [x0, h + 3, D / 2], col, S.metal).tri([x1, h, -D / 2], [x0, h, -D / 2], [x0, h + 3, -D / 2], col, S.metal); } }
  else b.hip(0, h, 0, W, D, Math.min(W, D) * 0.15, 0.6, rng.pick([0x7d8a8d, 0x8a4a38, 0x5f7f8f]), S.metal, 1);
  if (lod < 2) {
    for (let i = 0; i < 3; i++) b.box(-W / 3 + (i * W) / 3, 0, D / 2 + 0.06, 5, 4.6, 0.12, rng.pick([0x2f5f8f, 0x6f7780, 0x8d2a1f]), S.metal, { faces: 'frlt' }).box(-W / 3 + (i * W) / 3, 4.9, D / 2 + 1, 6.4, 0.15, 2, 0x55605f, S.metal, { faces: 'frltu' });
    b.box(W / 2 - 5, 0, D / 2 + 3, 9, 6.4, 6, 0xefe9dc, S.windows, { bay: [3, 3.2], top: CONCRETE });
    if (rng.chance(0.25)) b.cyl(-W / 2 - 3, 0, -D / 4, 1.5, 1, 30, 0xb0533a, S.stripe, 12).solid(-W / 2 - 3, 0, -D / 4, 2.6, 30, 2.6);
    if (rng.chance(0.25)) for (const z of [-6, 2]) b.cyl(W / 2 + 3.6, 0, z, 2.8, 2.8, 10, 0xd5d8d6, S.metal, 12).cyl(W / 2 + 3.6, 10, z, 2.8, 0.3, 1.6, 0xd5d8d6, S.metal, 12).solid(W / 2 + 3.6, 0, z, 5, 10, 5);
  }
  if (lod === 0 && rng.chance(0.6)) { b.push(-W / 3, 0.03, D / 2 + 6, Math.PI); truck(b, rng); b.pop(); }
  b.pop();
  compound(ctx, w, d, 0xc9bfa8, 2);
}

/** Government-style block: long veranda corridors under a tiled roof, or a flat concrete annexe. */
export function institution(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx, W = w * 0.84, D = d * 0.46, fl = rng.int(2, 4), fh = 3.6, H = 0.4 + fl * fh, wall = rng.pick(PAINT), tiled = fl < 4 && rng.chance(0.7);
  foundation(b, w, d);
  b.push(0, 0, -d * 0.1).solid(0, 0, 0, W, H, D);
  b.box(0, 0, 0, W + 0.8, 0.4, D + 0.8, 0x8f4a38).box(0, 0.4, 0, W, H - 0.4, D, wall, S.windows, { faces: 'fbrl', bay: [3, fh] });
  if (tiled) b.hip(0, H, 0, W, D + 3, 4, 1, rng.pick(TILE), S.tile, 0.25); else { b.quad([-W / 2, H, D / 2], [W / 2, H, D / 2], [W / 2, H, -D / 2], [-W / 2, H, -D / 2], CONCRETE); if (lod < 2) parapet(b, H, W, D, wall); roofClutter(ctx, W, D, H); }
  if (lod < 2) {
    for (let f = 1; f <= fl; f++) b.box(0, 0.4 + f * fh - 0.2, D / 2 + 1, W, 0.18, 2, 0xf2ecdc, S.paint, { faces: 'frltu' });
    const n = Math.round(W / 4);
    for (let i = 0; i <= n; i++) b.box(-W / 2 + 0.2 + (i * (W - 0.4)) / n, 0, D / 2 + 1.85, 0.32, H - 0.2, 0.32, 0xf2ecdc, S.paint, { faces: 'fbrl' });
    if (lod === 0) for (let f = 1; f < fl; f++) b.box(0, 0.4 + f * fh, D / 2 + 1.9, W, 0.9, 0.06, 0x6a4030, S.stripe, { faces: 'fb' });
  }
  b.pop();
  compound(ctx, w, d, rng.pick([0xf0e2c0, 0xe4dccb, 0xd9a98a]), 1.6);
}
