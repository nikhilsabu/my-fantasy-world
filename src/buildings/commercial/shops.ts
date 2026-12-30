import { SHOP_SIGNS } from '../../config/signs';
import { acUnit, type BuildCtx, CONCRETE, foundation, PAINT, parapet, roofClutter, S, sign, slab, VIVID } from '../kit';

/** Narrow shop-houses that stand shoulder to shoulder on market streets. */
export function market(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx;
  const floors = rng.int(1, 4), fh = 3.1, gh = 3.6, wall = rng.pick(rng.chance(0.35) ? VIVID : PAINT), trim = rng.pick([0xf4efe4, 0xc9c0ae, 0x8f5a42]);
  const H = gh + (floors - 1) * fh, bays = Math.max(1, Math.round(w / 3.6)), D = d - 1.4, zc = -0.7, zf = D / 2 + zc;
  foundation(b, w, d);
  b.push(0, 0, zc);
  b.solid(0, 0, 0, w, H, D);
  b.box(0, 0, 0, w, gh, D, wall, S.paint, { faces: 'brl' });
  b.box(0, 0, 0, w, gh, D, 0xffffff, S.shop, { faces: 'f', bay: [w / bays, gh] });
  if (floors > 1) b.box(0, gh, 0, w, H - gh, D, wall, S.windows, { faces: 'fbrl', bay: [2.6, fh] });
  const sheet = rng.chance(0.28);
  if (sheet) b.hip(0, H, 0, w, D, 1.5, 0.35, rng.pick([0x5e7f8f, 0x9c4a38, 0x8d9494]), S.metal, 0.9);
  else { b.quad([-w / 2, H, D / 2], [w / 2, H, D / 2], [w / 2, H, -D / 2], [-w / 2, H, -D / 2], CONCRETE); if (lod < 2) parapet(b, H, w, D, wall); }
  if (lod < 2) {
    b.box(0, gh - 0.95, D / 2 + 0.7, w, 0.12, 1.4, trim, S.paint, { faces: 'frltu' });
    const n = Math.max(1, Math.round(w / 7));
    for (let i = 0; i < n; i++) sign(b, rng.pick(SHOP_SIGNS), -w / 2 + ((i + 0.5) * w) / n, gh - 0.8, D / 2 + 0.95, Math.min(w / n - 0.4, 6.4), 1.15);
  }
  if (lod === 0) {
    for (let f = 1; f < floors; f++) b.box(0, gh + (f - 1) * fh - 0.02, D / 2 + 0.3, w, 0.12, 0.6, trim, S.paint, { faces: 'frltu' });
    for (let i = 0; i <= bays; i++) b.box(-w / 2 + (i * w) / bays, 0, D / 2 + 0.1, 0.3, gh - 0.9, 0.24, trim, S.paint, { faces: 'frl' });
    if (rng.chance(0.6)) {
      const c = rng.pick([0x2f6f8f, 0xb8452e, 0x3f7f4a, 0xd9a62e]);
      b.quad([-w / 2, gh - 1.55, D / 2 + 2.1], [w / 2, gh - 1.55, D / 2 + 2.1], [w / 2, gh - 0.95, D / 2 + 0.2], [-w / 2, gh - 0.95, D / 2 + 0.2], c, S.metal);
      b.quad([w / 2, gh - 1.56, D / 2 + 2.1], [-w / 2, gh - 1.56, D / 2 + 2.1], [-w / 2, gh - 0.96, D / 2 + 0.2], [w / 2, gh - 0.96, D / 2 + 0.2], c, S.metal);
    }
    // Goods spilling onto the step.
    for (let i = 0; i < bays; i++) if (rng.chance(0.6)) {
      const x = -w / 2 + ((i + 0.3 + rng.next() * 0.4) * w) / bays;
      for (let k = 0; k < 3; k++) b.box(x + (k - 1) * 0.62, 0, D / 2 + 0.55, 0.56, 0.35 + k * 0.1, 0.45, rng.pick([0x9a6b35, 0xc8481f, 0x4f8a35, 0xd9b13a, 0x3a6ea5]));
    }
    if (floors > 1) for (let i = 0; i < floors; i++) if (rng.chance(0.6)) acUnit(b, rng.range(-w / 2 + 1, w / 2 - 1), gh + rng.int(0, floors - 2) * fh + 0.3, D / 2);
    b.box(-w / 2 + 0.18, 0, zf - zc + 0.06, 0.1, H, 0.1, 0x6f7780, S.paint, { faces: 'frl' });
  }
  if (!sheet) roofClutter(ctx, w, D, H);
  b.pop();
}

/** Larger showrooms, hotels, banks and small offices. */
export function commercial(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx;
  const floors = rng.int(3, 7), fh = 3.4, gh = 4.4, H = gh + (floors - 1) * fh, wall = rng.pick(PAINT), accent = rng.pick([...VIVID, 0x3d4a55, 0x8f2f2f]);
  const W = w - 1, D = d - 1, style = rng.int(0, 2);
  foundation(b, w, d);
  b.solid(0, 0, 0, W, H, D);
  b.box(0, 0, 0, W, gh, D, 0xe8e4da, S.shop, { faces: 'f', bay: [W / Math.max(2, Math.round(W / 5)), gh] }).box(0, 0, 0, W, gh, D, wall, S.paint, { faces: 'brl' });
  b.box(0, gh, 0, W, H - gh, D, wall, S.windows, { faces: 'brl', bay: [3, fh] });
  b.box(0, gh, 0, W, H - gh, D, style === 0 ? 0x4b6f82 : wall, style === 0 ? S.curtain : S.windows, { faces: 'f', bay: style === 0 ? [1.6, fh] : [2.8, fh] });
  b.quad([-W / 2, H, D / 2], [W / 2, H, D / 2], [W / 2, H, -D / 2], [-W / 2, H, -D / 2], CONCRETE);
  if (lod === 2) return;
  parapet(b, H, W, D, wall, 1.1);
  if (style === 0) b.box(-W / 2 + 1.6, 0, D / 2 + 0.25, 3.2, H + 2.2, 0.5, accent);
  if (style === 1) for (let f = 1; f < floors; f++) b.box(0, gh + (f - 1) * fh - 0.05, D / 2 + 0.55, W, 0.95, 1.1, f % 2 ? accent : wall, S.paint, { faces: 'frltu' });
  if (style === 2) for (let i = 0; i <= Math.round(W / 2.8); i++) b.box(-W / 2 + (i * W) / Math.round(W / 2.8), gh, D / 2 + 0.22, 0.28, H - gh + 1.1, 0.44, accent, S.paint, { faces: 'frlt' });
  b.box(0, gh - 0.9, D / 2 + 1.1, W, 0.2, 2.2, 0xe9e5dc, S.paint, { faces: 'frltu' });
  sign(b, rng.pick(SHOP_SIGNS), W * 0.12, gh - 0.65, D / 2 + 2.25, Math.min(W * 0.62, 9.5));
  if (rng.chance(0.5)) sign(b, rng.pick(SHOP_SIGNS), 0, H + 1.2, D / 2 - 0.4, Math.min(W * 0.7, 11));
  if (lod === 0) for (let i = 0; i < floors; i++) acUnit(b, W / 2 - 1.2 - rng.int(0, 2) * 2.4, gh + rng.int(0, floors - 2) * fh + 0.4, D / 2);
  roofClutter(ctx, W, D, H);
}

/** Glass office towers on a landscaped podium. */
export function office(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx;
  const floors = rng.int(6, 14), fh = 3.7, ph = 5, tw = w * rng.range(0.6, 0.82), td = d * rng.range(0.62, 0.8), H = ph + floors * fh;
  const glass = rng.pick([0x3f6878, 0x54707f, 0x3d5a6c, 0x5e7a70, 0x6b6f80]), shell = rng.pick([0xe6e4de, 0xd4cfc4, 0x9aa0a4]), shift = (rng.next() - 0.5) * (w - tw) * 0.8;
  foundation(b, w, d);
  b.wall(0, 0, 0, w - 2, ph, d - 2, glass, S.curtain, { bay: [2.4, ph], top: 0x7f9a5f, topType: S.paint });
  if (lod < 2) b.box(0, ph - 0.7, 0, w - 0.8, 0.7, d - 0.8, shell, S.paint, { faces: 'fbrltu' });
  b.push(shift, ph, -d * 0.05);
  b.solid(0, 0, 0, tw, H - ph, td);
  const cut = rng.chance(0.5) ? 0.62 : 1;
  b.box(0, 0, 0, tw, (H - ph) * cut, td, glass, S.curtain, { bay: [1.7, fh], top: CONCRETE });
  if (cut < 1) b.box(-tw * 0.09, (H - ph) * cut, 0, tw * 0.82, (H - ph) * (1 - cut), td * 0.86, glass, S.curtain, { bay: [1.7, fh], top: CONCRETE });
  if (lod < 2) {
    b.box(tw / 2 + 0.7, 0, 0, 1.6, (H - ph) * cut + 3, td * 0.5, shell);
    for (let f = 2; f < floors * cut; f += lod ? 4 : 2) slab(b, f * fh, tw, td, 0.35, shell, 0.22);
    b.box(-tw * 0.06, H - ph, 0, tw * 0.4, 3.2, td * 0.4, shell);
  }
  b.pop();
}
