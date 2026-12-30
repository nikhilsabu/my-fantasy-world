import type { ShopKind } from '../../config/buildings';
import { type SignId, TRADE_SIGNS } from '../../config/signs';
import { auto, parkedCar, stall, twoWheeler, van } from '../../infrastructure/props';
import { approach, block, type BuildCtx, CONCRETE, flatRoof, foundation, PAINT, parapet, pitched, put, railing, roofClutter, S, sign, slab, steps, TILE, VIVID } from '../kit';

/** How each trade fronts the street: 0 open counter, 1 glass showroom, 2 rolling shutter, 3 tables inside. */
interface Trade { front: 0 | 1 | 3; tone: number[]; awning: 'cloth' | 'sheet' | 'none'; out: (c: BuildCtx, x: number, z: number) => void }
const CLOTH = [0xb8452e, 0x2f6f8f, 0x3f7f4a, 0xd9a62e, 0x7a2f4a];
const boxes = (cols: number[], h = 0.3) => ({ b, rng }: BuildCtx, x: number, z: number) => { for (let k = 0; k < 4; k++) { const X = x + (k - 1.5) * 0.52; b.box(X, 0, z, 0.48, h + (k % 2) * 0.12, 0.42, 0x8a6a44, S.wood).box(X, h + (k % 2) * 0.12, z, 0.42, 0.1, 0.36, rng.pick(cols), S.leaf); } };
const seats = ({ b, rng }: BuildCtx, x: number, z: number) => { put(b, 'chairs', x, 0, z + 0.1, rng.range(-0.3, 0.3), rng.pick([0xb8281e, 0x2a5f9a, 0xe9e5da])); };
const cartons = ({ b }: BuildCtx, x: number, z: number) => { put(b, 'boxes', x, 0, z); };
const crates = ({ b }: BuildCtx, x: number, z: number) => { put(b, 'crates', x, 0, z); };
const standee = ({ b, rng }: BuildCtx, x: number, z: number) => { const c = rng.pick(CLOTH); b.box(x, 0.05, z, 0.7, 1.5, 0.06, c, S.car).box(x, 0.25, z + 0.035, 0.6, 1.2, 0.01, 0xf4efe2, S.paint, { faces: 'f' }).box(x, 0.9, z + 0.045, 0.44, 0.4, 0.01, c, S.paint, { faces: 'f' }).box(x, 0, z, 0.8, 0.05, 0.4, 0x2a2c2e); };
const rack = ({ b, rng }: BuildCtx, x: number, z: number) => { b.beam([x - 0.8, 1.7, z], [x + 0.8, 1.7, z], 0.04, 0x9aa0a2, S.car); for (const q of [-0.8, 0.8]) b.box(x + q, 0, z, 0.04, 1.7, 0.04, 0x9aa0a2, S.car, { faces: 'fbrl' }); for (let i = 0; i < 7; i++) b.box(x - 0.66 + i * 0.22, 0.65, z, 0.14, 1, 0.32, rng.pick([0xc8364a, 0x2f6fa8, 0xe0b32c, 0x3f8a5a, 0x8a3f7a, 0xf0e6d2]), S.leaf); };
const TRADES: Record<ShopKind, Trade> = {
  tea: { front: 3, tone: [0x2f7f6a, 0xd98a5b, 0xe0b04a], awning: 'sheet', out: (c, x, z) => { const { b } = c; b.box(x, 0, z, 1.7, 0.85, 0.55, 0x7a5436, S.wood).cyl(x - 0.5, 0.85, z, 0.17, 0.17, 0.38, 0xc0a060, S.car, 10).box(x + 0.35, 0.85, z, 0.7, 0.42, 0.34, 0x9fb7bd, S.glass); for (let i = 0; i < 3; i++) b.cyl(x - 0.12 + i * 0.12, 0.85, z + 0.12, 0.04, 0.05, 0.12, 0xb06a34, S.glass, 6); } },
  bakery: { front: 1, tone: [0xf0d9b4, 0xe8c9b4], awning: 'cloth', out: seats }, restaurant: { front: 3, tone: [0xf1e6cf, 0xe0b04a, 0xb86a5a], awning: 'sheet', out: seats },
  super: { front: 1, tone: [0xf3efe6, 0xdfe6d2], awning: 'none', out: cartons }, medical: { front: 0, tone: [0xf3f6f4, 0xdfeee8], awning: 'none', out: standee }, textiles: { front: 1, tone: [0xf0dfc0, 0xefe2d8], awning: 'none', out: rack },
  jewel: { front: 1, tone: [0xe9dcc0, 0x4a2430, 0x23413c], awning: 'none', out: standee }, mobile: { front: 1, tone: [0xe9e5da, 0xd6e2e6], awning: 'none', out: standee }, barber: { front: 1, tone: [0xd6e2e6, 0x8a9fc0], awning: 'cloth', out: ({ b }, x, z) => { b.cyl(x, 0.9, z - 0.3, 0.11, 0.11, 0.8, 0xe9e5da, S.hazard, 10); seatsBench(b, x + 0.9, z); } },
  hardware: { front: 0, tone: [0xe0b04a, 0xc9d8c0], awning: 'sheet', out: ({ b, rng }, x, z) => { for (let i = 0; i < 5; i++) b.cyl(x - 0.8 + i * 0.36, 0, z, 0.15, 0.17, 0.36, rng.pick([0x2f6fa8, 0xb8452e, 0xe9e5da, 0x3f8a4a]), S.car, 9); for (let i = 0; i < 4; i++) b.beam([x + 1.1 + i * 0.07, 0, z], [x + 1.2 + i * 0.07, 2.4, z - 0.35], 0.05, 0xc9ccd0); } },
  veg: { front: 0, tone: [0x86a86b, 0xf0dfc0], awning: 'cloth', out: boxes([0xc8281e, 0x5f8a2c, 0xe8a020, 0x6a2f5a, 0xe07a30, 0x9ab03a]) }, fish: { front: 0, tone: [0x7fa7a0, 0xd6e2e6], awning: 'sheet', out: ({ b }, x, z) => { b.box(x, 0.65, z, 1.9, 0.12, 0.8, 0x9fb7bd, S.floor).box(x, 0, z, 1.7, 0.65, 0.6, 0xc9ccd0, S.floor); for (let i = 0; i < 9; i++) b.box(x - 0.75 + i * 0.19, 0.77, z + (i % 2) * 0.14 - 0.07, 0.09, 0.06, 0.42, i % 3 ? 0xa8b4b8 : 0xb87a6a, S.car); } },
  bank: { front: 1, tone: [0xf1e6cf, 0xe9e6e0], awning: 'none', out: ({ b }, x, z) => { put(b, 'potA', x, 0, z); } }, books: { front: 0, tone: [0xf0dfc0, 0x7fa7a0], awning: 'cloth', out: ({ b, rng }, x, z) => { b.box(x, 0, z, 1.5, 0.75, 0.6, 0x7a5436, S.wood); for (let i = 0; i < 9; i++) b.box(x - 0.62 + i * 0.155, 0.75, z, 0.13, 0.06 + (i % 3) * 0.05, 0.4, rng.pick([0xb8281e, 0x2a5f9a, 0xe0b32c, 0x3f7f4a, 0xf0ead8])); } },
  studio: { front: 1, tone: [0xc9d8c0, 0x59606a], awning: 'none', out: standee }, footwear: { front: 0, tone: [0xe8c9b4, 0xd9c7a8], awning: 'cloth', out: ({ b, rng }, x, z) => { for (let r = 0; r < 3; r++) { b.box(x, 0.3 + r * 0.4, z - r * 0.16, 1.6, 0.04, 0.3, 0x7a5436, S.wood); for (let i = 0; i < 6; i++) b.box(x - 0.65 + i * 0.26, 0.34 + r * 0.4, z - r * 0.16, 0.18, 0.08, 0.24, rng.pick([0x2a2320, 0x7a4a2c, 0xb8281e, 0x2a5f9a])); } } },
  tailor: { front: 0, tone: [0xd7a3a0, 0xe9d3a6], awning: 'cloth', out: rack }, optic: { front: 1, tone: [0xf3efe6, 0xd6e2e6], awning: 'none', out: standee }, electric: { front: 0, tone: [0xe9e5da, 0x8a9fc0], awning: 'none', out: cartons }, stationery: { front: 0, tone: [0xd6e2e6, 0xe9d3a6], awning: 'cloth', out: crates },
  lottery: { front: 0, tone: [0xe0b04a, 0xcfc08a], awning: 'cloth', out: ({ b, rng }, x, z) => { b.box(x, 0, z, 1.2, 0.95, 0.5, 0x2f6fa8, S.car).box(x, 0.95, z - 0.2, 1.2, 0.8, 0.05, 0xf4efe2); for (let i = 0; i < 18; i++) b.box(x - 0.5 + (i % 6) * 0.2, 1 + Math.floor(i / 6) * 0.24, z - 0.17, 0.17, 0.2, 0.01, rng.pick([0xe8a0b0, 0xa0c8e0, 0xf0e080, 0xb0d8a0]), S.paint, { faces: 'f' }); } },
  atm: { front: 1, tone: [0xe9e6e0, 0xd6e2e6], awning: 'none', out: ({ b }, x, z) => { put(b, 'bin', x, 0, z); } },
};
const seatsBench = (b: BuildCtx['b'], x: number, z: number) => { put(b, 'bench', x, 0, z - 0.1); };
const pickSign = ({ b, arch }: BuildCtx, k = 0): SignId => { const l = TRADE_SIGNS[arch as ShopKind] ?? TRADE_SIGNS.super; return l[(b.seed + k) % l.length]!; };

function awning({ b, rng, lod }: BuildCtx, x: number, y: number, z: number, w: number, kind: 'cloth' | 'sheet'): void {
  const out = kind === 'cloth' ? 1.35 : 1.9, dy = kind === 'cloth' ? 0.6 : 0.42, c = kind === 'cloth' ? rng.pick(CLOTH) : rng.pick([0x8d9494, 0x5e7f8f, 0x9c4a38]), t = kind === 'cloth' ? S.stripe : S.metal;
  b.quad([x - w / 2, y - dy, z + out], [x + w / 2, y - dy, z + out], [x + w / 2, y, z], [x - w / 2, y, z], c, t).quad([x + w / 2, y - dy - 0.01, z + out], [x - w / 2, y - dy - 0.01, z + out], [x - w / 2, y - 0.01, z], [x + w / 2, y - 0.01, z], c, t);
  if (lod) return;
  if (kind === 'cloth') b.box(x, y - dy - 0.2, z + out, w, 0.2, 0.02, c, S.stripe, { faces: 'fb' }); for (const s of [-1, 1]) b.beam([x + s * (w / 2 - 0.05), y - dy - 0.4, z], [x + s * (w / 2 - 0.05), y - dy, z + out], 0.04, 0x5f5a52);
}

/** One shop-house: a trade on the street, rooms or stores above, no two neighbours alike. */
export function market(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod, rise } = ctx, t = TRADES[ctx.arch as ShopKind] ?? TRADES.super, tiny = ctx.arch === 'atm' || ctx.arch === 'lottery', old = rng.chance(0.24), F = tiny ? rng.int(1, 2) : old ? 2 : Number(rng.weighted({ '1': 2, '2': 4, '3': 3, '4': 1 })), fh = old ? 2.8 : 3.1, gh = old ? 3.2 : 3.7;
  const wall = rng.pick(rng.chance(0.45) ? t.tone : rng.chance(0.4) ? VIVID : PAINT), trim = rng.pick([0xf4efe4, 0xc9c0ae, 0x8f5a42, 0x59606a]), H = gh + (F - 1) * fh, bays = Math.max(1, Math.round(w / 3.4)), bw = w / bays, D = d - 1.4, fz = D / 2, up = Math.max(0.12, Math.min(0.45, rise + 0.3));
  foundation(b, w, d); b.push(0, 0, -0.7); b.solid(0, 0, 0, w, H, D);
  // Raised step along the shop front.
  b.wall(0, -0.4, fz + 0.65, w, up + 0.4, 1.3, 0x9a9488, S.floor, { faces: 'frlt' }); b.push(0, up, 0);
  b.box(0, 0, 0, w, gh, D, wall, S.paint, { faces: 'brl' });
  for (let i = 0; i < bays; i++) { const shut = !tiny && rng.chance(0.09), seed = b.seed; b.seed = (seed + i * 29) & 255; b.quad([-w / 2 + i * bw, 0, fz], [-w / 2 + (i + 1) * bw, 0, fz], [-w / 2 + (i + 1) * bw, gh, fz], [-w / 2 + i * bw, gh, fz], wall, S.shop, [0, 0, 0.999, 1], shut ? 2 : t.front); b.seed = seed; }
  if (F > 1) block(ctx, { y: gh, w, d: D, floors: F - 1, fh, wall, bay: 2.6, dress: 'f', solid: false, shade: trim });
  const sheet = old || rng.chance(0.2);
  if (sheet) pitched(ctx, 0, H, 0, w - (old ? 0 : 0.3), D, old ? 2.4 : 1.4, 0.3, old ? rng.pick(TILE) : rng.pick([0x5e7f8f, 0x9c4a38, 0x8d9494]), 0.95, old ? S.tile : S.metal); else { flatRoof(b, 0, H, 0, w, D); if (lod < 2) { parapet(b, H, w, D, wall); roofClutter(ctx, w, D, H); } }
  if (lod < 2) {
    const id = pickSign(ctx), W = Math.min(w - 0.5, 5.2), h = Math.min(1, W / 4.6); b.box(0, gh - 1.0, fz + 0.12, w, 1.18, 0.24, trim, S.paint, { faces: 'frltu' }); sign(b, id, w > 9.5 ? -w * 0.18 : 0, gh - 0.07 - h, fz + 0.36, W, h);
    if (w > 9.5) sign(b, rng.pick(['ad1', 'ad2', 'poster1', 'poster2'] as const), w * 0.36, gh - 0.95, fz + 0.36, w * 0.22, 0.9);
    if (t.awning !== 'none' && rng.chance(0.75)) awning(ctx, 0, gh - 1.02, fz + 0.24, w - 0.15, t.awning); else b.box(0, gh - 1.12, fz + 0.6, w, 0.12, 1.2, trim, S.paint, { faces: 'frltu' });
  }
  if (lod === 0) {
    for (let i = 0; i <= bays; i++) b.box(-w / 2 + Math.max(0.13, Math.min(w - 0.13, i * bw)), 0, fz + 0.1, 0.26, gh - 1, 0.22, trim, S.paint, { faces: 'frl' });
    for (let i = 0; i < bays; i++) { const x = -w / 2 + (i + (i % 2 ? 0.72 : 0.28)) * bw; if (rng.chance(0.72)) t.out(ctx, Math.max(-w / 2 + 1, Math.min(w / 2 - 1, x)), fz + 0.7); }
    if (t.awning === 'none' || rng.chance(0.4)) for (let i = 0; i < bays * 2; i++) b.beam([-w / 2 + (i + 0.5) * (bw / 2), gh - 1.1, fz + 0.9], [-w / 2 + (i + 0.5) * (bw / 2), gh - 1.35, fz + 0.9], 0.02, 0x1b1c1e).cyl(-w / 2 + (i + 0.5) * (bw / 2), gh - 1.5, fz + 0.9, 0.03, 0.07, 0.16, 0xffe2b0, S.lamp, 6);
    if (F > 1) { const col = rng.int(0, 2); if (col < 2 && w > 7) { b.box(0, gh - 0.04, fz + 0.55, w, 0.14, 1.1, trim, S.paint, { faces: 'frltu' }); railing(b, 0, gh + 0.1, fz + 0.55, w - 0.1, 1.05, col, trim); } for (let i = 0; i < F; i++) if (rng.chance(0.6)) put(b, 'ac', rng.range(-w / 2 + 1, w / 2 - 1), gh + rng.int(0, F - 2) * fh + 0.35, fz); if (rng.chance(0.4)) { b.push(w / 2 - 0.35, gh + 0.4, fz + 0.75, Math.PI / 2); b.box(0, -0.05, 0, 1.5, 2.1, 0.14, 0x2a2c2e); sign(b, id2(ctx), 0, 0.1, 0.08, 1.4, 0.35, false); sign(b, 'ad2', 0, 0.55, 0.08, 1.4, 1.3, false); b.push(0, 0, 0, Math.PI); sign(b, id2(ctx), 0, 0.1, 0.08, 1.4, 0.35, false); sign(b, 'ad1', 0, 0.55, 0.08, 1.4, 1.3, false); b.pop(); b.pop(); } }
    b.box(-w / 2 + 0.18, 0, fz + 0.06, 0.09, H, 0.09, 0x6f7780, S.rust, { faces: 'frl' }); if (rng.chance(0.3)) b.box(w / 2 - 0.35, 1.2, fz + 0.08, 0.36, 0.5, 0.16, 0x8a9396, S.rust);
  }
  b.pop(); b.pop();
}
const id2 = (c: BuildCtx) => pickSign(c, 1);

/** Car park in front of larger buildings, with bays, a few cars and scooters. */
function forecourt({ b, rng, lod, gate }: BuildCtx, w: number, z0: number, z1: number, n = 0.6): void {
  b.quad([-w / 2, 0.035, z1], [w / 2, 0.035, z1], [w / 2, 0.035, z0], [-w / 2, 0.035, z0], 0xa39a8a, S.paving); if (lod || z1 - z0 < 5) return;
  for (let x = -w / 2 + 2; x < w / 2 - 2; x += 2.7) { b.box(x - 1.35, 0.036, z0 + 2.6, 0.09, 0.006, 4.6, 0xe9e5da, S.paint, { faces: 't' }); if (Math.abs(x - gate) > 3.6 && rng.chance(n)) { b.push(x, 0.04, z0 + 2.7, rng.chance(0.6) ? 0 : Math.PI); if (rng.chance(0.8)) parkedCar(b, rng); else for (const q of [-0.6, 0.2, 1]) { b.push(q, 0, 0); twoWheeler(b, rng); b.pop(); } b.pop(); } }
}

/** Showrooms, banks and small office blocks along the arterial roads. */
export function commercial(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx, t = TRADES[ctx.arch as ShopKind] ?? TRADES.super, floors = rng.int(3, 7), fh = 3.4, gh = 4.4, H = gh + (floors - 1) * fh, wall = rng.pick(PAINT), accent = rng.pick([...VIVID, 0x3d4a55, 0x8f2f2f]), W = w - 1, D = d - 3.4, z = -1.2, fz = D / 2, style = rng.int(0, 3), id = pickSign(ctx);
  foundation(b, w, d); b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0xa39a8a, S.paving); b.push(0, 0, z); b.solid(0, 0, 0, W, H, D);
  const bays = Math.max(2, Math.round(W / 5)); b.box(0, 0, 0, W, gh, D, wall, S.shop, { faces: 'f', bay: [W / bays, gh], extra: t.front === 3 ? 3 : 1 }).box(0, 0, 0, W, gh, D, wall, S.paint, { faces: 'brl' });
  block(ctx, { y: gh, w: W, d: D, floors: floors - 1, fh, wall, bay: 3, dress: style === 1 || lod ? '' : 'r', faces: 'brl', solid: false });
  if (style === 0 || style === 3) b.box(0, gh, 0, W, H - gh, D, rng.pick([0x4b6f82, 0x3d5a6c, 0x5a6a62]), S.curtain, { faces: 'f', bay: [1.6, fh] }); else block(ctx, { y: gh, w: W, d: D, floors: floors - 1, fh, wall, bay: 2.8, faces: 'f', dress: style === 2 ? 'f' : '', solid: false });
  flatRoof(b, 0, H, 0, W, D);
  if (lod < 2) {
    parapet(b, H, W, D, wall, 1.1);
    if (style === 0) b.box(-W / 2 + 1.6, 0, fz + 0.25, 3.2, H + 2.2, 0.5, accent, rng.pick([S.paint, S.stone, S.brick]));
    if (style === 1) for (let f = 1; f < floors; f++) { b.box(0, gh + (f - 1) * fh - 0.1, fz + 0.6, W, 0.16, 1.2, wall, S.paint, { faces: 'frltu' }); if (lod) b.box(0, gh + (f - 1) * fh, fz + 1.15, W, 0.9, 0.1, accent, S.paint, { faces: 'f' }); else railing(b, 0, gh + (f - 1) * fh + 0.06, fz + 0.6, W, 1.2, b.seed % 3, accent); }
    if (style === 2) { const n = Math.round(W / 2.8); for (let i = 0; i <= n; i++) b.box(-W / 2 + (i * W) / n, gh, fz + 0.3, 0.26, H - gh + 1.1, 0.6, accent, S.paint, { faces: 'frlt' }); }
    if (style === 3) { b.box(0, gh, fz + 0.3, W + 0.5, 0.5, 0.6, accent, S.paint, { faces: 'frltu' }).box(0, H - 0.1, fz + 0.3, W + 0.5, 1.2, 0.6, accent, S.paint, { faces: 'fbrltu' }); for (const s of [-1, 1]) b.box((s * W) / 2, gh, fz + 0.3, 0.6, H - gh, 0.6, accent, S.paint, { faces: 'frl' }); }
    b.box(0, gh - 0.9, fz + 1.05, W, 0.2, 2.1, 0xe9e5dc, S.paint, { faces: 'frltu' }); sign(b, id, W * 0.1, gh - 0.62, fz + 2.12, Math.min(W * 0.6, 9)); if (rng.chance(0.5)) sign(b, id, 0, H + 1.3, fz - 0.4, Math.min(W * 0.66, 11));
    if (rng.chance(0.4)) sign(b, rng.pick(['ad1', 'ad2', 'ad3'] as const), W * 0.28, gh + fh * 1.1, fz + (style === 1 ? 1.35 : 0.7), W * 0.32, 3.2);
    roofClutter(ctx, W, D, H);
  }
  if (lod === 0) { for (let i = 0; i < floors; i++) if (style !== 0 && style !== 3) put(b, 'ac', W / 2 - 1.2 - rng.int(0, 2) * 2.4, gh + rng.int(0, floors - 2) * fh + 0.4, fz + (style === 1 ? 0 : 0.1)); for (let i = 0; i < 5; i++) { b.push(-W / 2 + 1.2 + i * 0.85, 0.04, fz + 1.1, rng.range(-0.1, 0.1)); if (rng.chance(0.75)) twoWheeler(b, rng); b.pop(); } t.out(ctx, W * 0.36, fz + 0.9); for (const x of [-0.42, 0.44]) put(b, 'potA', W * x, 0.03, fz + 2.2); }
  b.pop(); approach(ctx, d, w * 0.8, 0xa39a8a, S.paving, 0);
}

/** Rooftop plant: chillers, tanks, lift room, mast. */
function plantRoom({ b, rng, lod }: BuildCtx, x: number, y: number, z: number, w: number, d: number, shell: number): void {
  if (lod === 2) return; b.box(x, y, z - d * 0.18, w * 0.36, 3.4, d * 0.3, shell, S.paint, { top: CONCRETE, topType: S.concrete }).box(x, y, z + d * 0.22, w * 0.78, 1.9, 0.08, 0x9aa0a4, S.stripe, { faces: 'fb' }); for (let i = 0; i < 3; i++) put(b, 'chiller', x - w * 0.26 + i * w * 0.26, y, z + d * 0.08); if (rng.chance(0.5)) put(b, 'mast', x, y + 3.4, z - d * 0.18); put(b, 'tank', x + w * 0.36, y, z - d * 0.3);
}
const GLASS = [0x3f6878, 0x54707f, 0x3d5a6c, 0x5e7a70, 0x6b6f80];
/** Office blocks in the technology park and along the metro: five different shapes. */
export function office(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod, plant } = ctx, floors = rng.int(6, 14), fh = 3.7, ph = 5, glass = rng.pick(GLASS), shell = rng.pick([0xe6e4de, 0xd4cfc4, 0x9aa0a4, 0xc9b9a0]), form = rng.int(0, 4), id = rng.pick(['mazha', 'megham', 'plaza', 'arcade'] as const), H = floors * fh;
  foundation(b, w, d); b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0xb0a896, S.paving);
  const D = d * 0.62, z = -d * 0.16, W = w - 5; b.push(0, 0, z); b.wall(0, 0, 0, W, ph, D, glass, S.curtain, { bay: [2.4, ph], top: 0x6f8f4a, topType: S.grass }); if (lod < 2) { b.box(0, ph - 0.6, 0, W + 1.4, 0.6, D + 1.4, shell, S.paint, { faces: 'fbrltu' }); b.box(0, 4, D / 2 + 2.6, 9, 0.35, 5, shell, S.paint, { faces: 'fbrltu' }); for (const s of [-1, 1]) b.wall(s * 4, 0, D / 2 + 4.6, 0.4, 4, 0.4, shell, S.car); sign(b, id, 0, 4.4, D / 2 + 5, 7, 1.6); }
  b.push(0, ph, 0); const tw = W * 0.8, td = D * 0.82; b.solid(0, 0, 0, tw, H, td);
  if (form === 0) { b.box(0, 0, 0, tw, H * 0.64, td, glass, S.curtain, { bay: [1.7, fh], top: CONCRETE, topType: S.concrete }).box(-tw * 0.1, H * 0.64, 0, tw * 0.78, H * 0.36, td * 0.84, glass, S.curtain, { bay: [1.7, fh], top: CONCRETE, topType: S.concrete }); if (lod < 2) b.box(tw / 2 + 0.6, 0, 0, 1.4, H * 0.64 + 3, td * 0.5, shell); }
  else if (form === 1) { b.box(0, 0, 0, tw, H, td, glass, S.curtain, { bay: [1.7, fh], top: CONCRETE, topType: S.concrete }); if (lod < 2) for (let f = 1; f <= floors; f += lod ? 3 : 1) slab(b, f * fh - 0.2, tw, td, 0.6, shell, 0.3); }
  else if (form === 2) { for (const s of [-1, 1]) b.box(s * tw * 0.27, 0, s * td * 0.06, tw * 0.42, H * (s > 0 ? 1 : 0.8), td * 0.88, s > 0 ? glass : shell, s > 0 ? S.curtain : S.windows, { bay: s > 0 ? [1.6, fh] : [3, fh], top: CONCRETE, topType: S.concrete }); b.box(0, 0, 0, tw * 0.14, H * 0.9, td * 0.6, 0x2c3a40, S.curtain, { bay: [2, fh], top: CONCRETE, topType: S.concrete }); }
  else if (form === 3) { b.box(0, 0, 0, tw, H, td, glass, S.curtain, { bay: [2.2, fh], top: CONCRETE, topType: S.concrete }); if (lod < 2) { const n = Math.round(tw / 2.4); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.box(-tw / 2 + (i * tw) / n, 0, s * (td / 2 + 0.35), 0.22, H + 1.4, 0.7, shell, S.paint, { faces: 'fbrlt' }); } }
  else { const N = lod === 2 ? 10 : 20, P = (i: number, y: number) => { const a = (i / N) * 6.28319, c = Math.cos(a), s = Math.sin(a), e = 0.55; return [Math.sign(c) * Math.abs(c) ** e * (tw / 2), y, Math.sign(s) * Math.abs(s) ** e * (td / 2)] as const; }; for (let i = 0; i < N; i++) { b.quad(P(i + 1, 0), P(i, 0), P(i, H), P(i + 1, H), glass, S.curtain, [i * 2, 0, i * 2 + 2, floors]).tri([0, H, 0], P(i + 1, H), P(i, H), CONCRETE, S.concrete); } }
  plantRoom(ctx, 0, form === 0 ? H : form === 2 ? H * 0.8 : H, 0, tw * 0.7, td * 0.7, shell); if (lod < 2 && rng.chance(0.6)) sign(b, id, 0, H - 2.6, td / 2 + (form === 1 ? 0.8 : 0.75), 9, 2.1, false);
  b.pop(); b.pop(); forecourt(ctx, w - 3, d / 2 - 6.5, d / 2 - 0.6, 0.55); for (let i = 0; i < 5; i++) { const x = -w / 2 + 2 + (i * (w - 4)) / 4; if (Math.abs(x - ctx.gate) > 4) plant(i % 2 ? 'palm' : 'flower', x, d / 2 - 1.2, 0.9); } approach(ctx, d, 6, 0xa39a8a, S.paving);
}
/** Corporate headquarters: the tallest towers, only in the centre, metro and technology districts. */
export function hq(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod, plant } = ctx, floors = rng.int(18, 30), fh = 3.8, H = floors * fh, glass = rng.pick(GLASS), shell = rng.pick([0xe9e7e1, 0xc9ccc8, 0x3a4348]), ph = 9, W = w * 0.56, D = d * 0.56, form = rng.int(0, 2), id = rng.pick(['mazha', 'megham', 'plaza'] as const);
  foundation(b, w, d); b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0xb8b0a0, S.paving); b.push(0, 0, -d * 0.1);
  b.wall(0, 0, 0, w * 0.86, ph, d * 0.68, 0x4b6a74, S.curtain, { bay: [2.6, ph / 2], top: 0x6f8f4a, topType: S.grass }); if (lod < 2) { b.box(0, ph, 0, w * 0.9, 0.7, d * 0.72, shell, S.paint, { faces: 'fbrltu', top: 0x6f8f4a, topType: S.grass }).box(0, 5, d * 0.34 + 3.4, w * 0.4, 0.5, 7, shell, S.paint, { faces: 'fbrltu' }); for (const s of [-1, 1]) b.wall(s * w * 0.17, 0, d * 0.34 + 6, 0.6, 5, 0.6, shell, S.car); sign(b, id, 0, 5.6, d * 0.34 + 6.7, 11, 2.4); }
  b.push(0, ph, 0); b.solid(0, 0, 0, W, H, D); const cap = { bay: [1.8, fh] as [number, number], top: CONCRETE, topType: S.concrete };
  if (form === 0) { b.box(0, 0, 0, W, H * 0.45, D, glass, S.curtain, cap).box(-W * 0.06, H * 0.45, 0, W * 0.88, H * 0.33, D * 0.88, glass, S.curtain, cap).box(-W * 0.12, H * 0.78, 0, W * 0.7, H * 0.22, D * 0.74, glass, S.curtain, cap); if (lod < 2) for (const y of [0.45, 0.78]) slab(b, H * y - 0.3, W * (y < 0.5 ? 1 : 0.88), D * (y < 0.5 ? 1 : 0.88), 0.4, shell, 0.5); }
  else if (form === 1) { const n = lod === 2 ? 6 : 16; for (let i = 0; i < n; i++) { const y0 = (i / n) * H, y1 = ((i + 1) / n) * H, k0 = 1 - 0.32 * (i / n) ** 1.8, k1 = 1 - 0.32 * ((i + 1) / n) ** 1.8; for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]] as const) b.quad([(ax * W * k0) / 2, y0, (az * D * k0) / 2], [(bx * W * k0) / 2, y0, (bz * D * k0) / 2], [(bx * W * k1) / 2, y1, (bz * D * k1) / 2], [(ax * W * k1) / 2, y1, (az * D * k1) / 2], glass, S.curtain, [0, (y0 / fh), Math.round((ax === bx ? D : W) / 1.8), y1 / fh]); } flatRoof(b, 0, H, 0, W * 0.68, D * 0.68); if (lod < 2) for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) b.beam([(sx * W) / 2, 0, (sz * D) / 2], [sx * W * 0.34, H + 6, sz * D * 0.34], 0.7, shell); }
  else { b.box(0, 0, 0, W, H, D, glass, S.curtain, cap); if (lod < 2) { for (const s of [-1, 1]) b.box(s * (W / 2 + 0.5), 0, 0, 1.2, H + 7, D * 0.62, shell); for (let f = 6; f < floors; f += 7) slab(b, f * fh, W, D, 0.5, 0x2c3a40, fh * 0.5); } }
  plantRoom(ctx, 0, H, 0, W * 0.6, D * 0.6, shell); if (lod < 2) sign(b, id, 0, H - 4.2, D / 2 * (form === 1 ? 0.7 : form === 0 ? 0.76 : 1) + 0.7, 12, 3, false); b.pop(); b.pop();
  forecourt(ctx, w - 4, d / 2 - 6.4, d / 2 - 0.6, 0.6); for (let i = 0; i < 8; i++) { const x = -w / 2 + 2 + (i * (w - 4)) / 7; if (Math.abs(x - ctx.gate) > 4) plant(i % 3 ? 'palm' : 'bush', x, d / 2 - 1.2, 0.95); } approach(ctx, d, 6.5, 0xb8b0a0, S.paving);
}
/** Premium hotel: balconied slab over a porte-cochère, with a rooftop restaurant and terrace. */
export function hotel(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod, plant } = ctx, floors = rng.int(7, 13), fh = 3.3, ph = 5.2, W = w * 0.84, D = d * 0.46, wall = rng.pick([0xf0e6d4, 0xe6d9c2, 0xf3efe6, 0xd9c7a8]), accent = rng.pick([0x7a4a2c, 0x2c3a40, 0x8f3b2e]), H = ph + floors * fh, id = b.seed % 2 ? 'kayalgrand' as const : 'neelagiri' as const;
  foundation(b, w, d); b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0xb0a48c, S.paving); b.push(0, 0, -d * 0.2);
  b.wall(0, 0, 0.6, W + 2, ph, D + 3, 0x4a5a5c, S.curtain, { bay: [2.4, ph], top: CONCRETE, topType: S.concrete }); block(ctx, { y: ph, w: W, d: D, floors, fh, wall, bay: 3.6, dress: '', top: CONCRETE });
  if (lod < 2) { b.box(0, ph - 0.5, 0.6, W + 3, 0.7, D + 4, accent, S.paint, { faces: 'fbrltu', top: CONCRETE }); const n = Math.round(W / 3.6); for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { if (lod && i) break; const x = lod ? 0 : -W / 2 + ((i + 0.5) * W) / n, bw = lod ? W : W / n - 0.5; b.box(x, ph + f * fh, D / 2 + 0.55, bw, lod ? 0.95 : 0.15, 1.1, wall, S.paint, { faces: 'frltu' }); if (!lod) railing(b, x, ph + f * fh + 0.15, D / 2 + 0.55, bw, 1.1, 2, wall); } for (const s of [-1, 1]) b.box((s * W) / 2, ph, 0.3, 1.4, H - ph + 2.6, D + 2.2, accent, rng.pick([S.stone, S.wood, S.brick]));
    b.box(0, 5.3, D / 2 + 7, 13, 0.6, 10, accent, S.paint, { faces: 'fbrltu' }); for (const s of [-1, 1]) for (const z of [4, 11]) b.wall(s * 5.6, 0, D / 2 + z, 0.8, 5.3, 0.8, 0xc9b9a0, S.stone); sign(b, id, 0, 5.95, D / 2 + 12.1, 10, 2.2); sign(b, id, 0, H + 0.4, D / 2 + 0.6, 14, 3.4);
    // Rooftop restaurant.
    b.box(0, H, -D * 0.16, W * 0.56, 3.2, D * 0.5, 0x5a7078, S.curtain, { bay: [1.6, 3.2] }).box(0, H + 3.2, -D * 0.1, W * 0.62, 0.3, D * 0.7, accent, S.paint, { faces: 'fbrltu' }); sign(b, 'roof', W * 0.1, H + 3.6, D * 0.2, 6, 1.4); if (!lod) for (let i = 0; i < 5; i++) put(b, 'chairs', -W * 0.36 + i * W * 0.18, H, D * 0.34, i, 0xe9e5da); put(b, 'chiller', -W * 0.4, H, -D * 0.2); put(b, 'tank', W * 0.4, H, -D * 0.2); }
  b.pop(); forecourt(ctx, w - 4, d / 2 - 5.6, d / 2 - 0.5, 0.25); for (let i = 0; i < 6; i++) { const x = -w / 2 + 2 + (i * (w - 4)) / 5; if (Math.abs(x - ctx.gate) > 4) plant('palm', x, d / 2 - 1.6, 0.95); } approach(ctx, d, 7, 0xb0a48c, S.paving);
}
/** Shopping complex: three galleried floors of small shops around an entrance screen. */
export function complex(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx, fl = rng.int(3, 4), fh = 4, W = w - 3, D = d * 0.62, z = -d * 0.16, H = fl * fh, wall = rng.pick([0xf0e6d4, 0xe9e6e0, 0xe0c9a8]), accent = rng.pick([0xb3202a, 0x23456b, 0xd98a2e, 0x3f6f5a]);
  foundation(b, w, d); b.push(0, 0, z); b.solid(0, 0, 0, W, H, D); for (let f = 0; f < fl; f++) { const s = b.seed; b.seed = (s + f * 47) & 255; b.box(0, f * fh, 0, W, fh, D, wall, S.shop, { faces: 'f', bay: [W / Math.round(W / 3.8), fh], extra: f ? 1 : f }); b.seed = s; } block(ctx, { w: W, d: D, floors: fl, fh, wall, faces: 'brl', dress: '', solid: false }); flatRoof(b, 0, H, 0, W, D);
  if (lod < 2) { parapet(b, H, W, D, wall, 1.2); for (let f = 1; f <= fl; f++) { b.box(0, f * fh - 0.3, D / 2 + 1.1, W, 0.3, 2.2, 0xf4f1ea, S.paint, { faces: 'frltu' }); if (f < fl) { b.box(0, f * fh, D / 2 + 2.15, W, 1, 0.06, 0x9fb7bd, S.glass, { faces: 'fb' }); } } const n = Math.round(W / 7.6); for (let i = 0; i <= n; i++) if (Math.abs(-W / 2 + (i * W) / n) > 3) b.box(-W / 2 + 0.25 + (i * (W - 0.5)) / n, 0, D / 2 + 2, 0.5, H, 0.5, accent, S.paint, { faces: 'fbrl' });
    b.box(0, 4.2, D / 2 + 2.4, 8.6, H + 1, 0.7, accent, S.paint, { faces: 'fbrltu' }); sign(b, 'arcade', 0, H + 1.6, D / 2 + 2.85, 8, 1.9); for (let i = 0, n = Math.max(1, Math.floor((H - 4.2) / 2.7)); i < n; i++) sign(b, (['ad3', 'ad2', 'ad1'] as const)[(i + b.seed) % 3]!, 0, 4.9 + (i * (H - 4.2)) / n, D / 2 + 2.85, 7.8, 2.3); const ids: SignId[] = Object.values(TRADE_SIGNS).flat(); for (let f = 1; f < fl; f++) for (let i = 0; i < (lod ? 0 : 6); i++) { const x = -W / 2 + ((i + 0.5) * W) / 6; if (Math.abs(x) > 5) sign(b, ids[(b.seed * 3 + f * 7 + i) % ids.length]!, x, f * fh + 2.95, D / 2 + 0.2, 4, 0.7); }
    roofClutter(ctx, W, D, H); put(b, 'chiller', W * 0.3, H, -D * 0.2); }
  b.pop(); forecourt(ctx, w - 2, d / 2 - 6, d / 2 - 0.4, 0.7); approach(ctx, d, 7, 0xa39a8a, S.paving);
}
/** Multi-storey car park with open decks. */
export function parking(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx, fl = 4, fh = 3.1, W = w - 4, D = d - 9, z = -2.6, c = 0xb4afa2, accent = rng.pick([0xd98a2e, 0x2f7f9a, 0x4f8a5a]); foundation(b, w, d); b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0xa39a8a, S.paving); b.push(0, 0, z); b.solid(0, 0, 0, W, fl * fh, D);
  b.box(0, 0, 0, W - 4, fl * fh - 0.4, D - 4, 0x2f2e2c, S.concrete, { faces: 'fbrl' });
  for (let f = 1; f <= fl; f++) { b.box(0, f * fh - 0.35, 0, W, 0.35, D, c, S.concrete, { faces: 'fbrltu' }).box(0, f * fh, D / 2 - 0.1, W, 0.95, 0.2, c, S.concrete, { faces: 'fbt' }).box(0, f * fh, -D / 2 + 0.1, W, 0.95, 0.2, c, S.concrete, { faces: 'fbt' }).box(W / 2 - 0.1, f * fh, 0, 0.2, 0.95, D, c, S.concrete, { faces: 'rlt' }).box(-W / 2 + 0.1, f * fh, 0, 0.2, 0.95, D, c, S.concrete, { faces: 'rlt' }); if (lod === 0) for (let i = 0; i < 9; i++) if (rng.chance(0.6)) { b.push(-W / 2 + 3 + i * ((W - 6) / 8), f * fh, D / 2 - 2.7, rng.chance(0.7) ? 0 : Math.PI); parkedCar(b, rng); b.pop(); } }
  if (lod < 2) { const n = 6; for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.box(-W / 2 + 0.3 + (i * (W - 0.6)) / n, 0, s * (D / 2 - 0.35), 0.55, fl * fh, 0.55, c, S.concrete, { faces: 'fbrl' }); b.box(-W / 2 + 2.6, 0, D / 2 + 0.6, 5, fl * fh + 3.4, 2.6, accent, S.stripe); sign(b, 'parking', -W / 2 + 2.6, fl * fh + 1, D / 2 + 2, 4.6, 1.4); sign(b, 'parking', W * 0.12, 2.5, D / 2 + 0.2, 7, 1.2); for (let i = 0; i < 16; i++) b.box(-W * 0.2 + i * W * 0.043, fh + 1, D / 2 + 0.12, 0.12, (fl - 1) * fh - 0.6, 0.2, accent, S.paint, { faces: 'frl' }); }
  b.pop(); approach(ctx, d, 8, 0xa39a8a, S.paving);
}
/** Petrol station: canopy, pumps, price totem and a small shop. */
export function petrol(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx; foundation(b, w, d); b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0x9a958a, S.concrete);
  b.push(2, 0, 1.5); b.box(0, 5.2, 0, 21, 0.95, 11, 0xf4f1ea, S.car, { faces: 'fbrltu' }).box(0, 5.35, 0, 21.1, 0.34, 11.1, 0x0f5c3c, S.car).box(0, 5.8, 0, 21.12, 0.1, 11.12, 0xffd23c, S.car); for (const x of [-6.5, 6.5]) b.wall(x, 0, 0, 0.7, 5.2, 0.7, 0xe9e5da, S.car); sign(b, 'petrol', 0, 6.3, 5.4, 9, 1.8);
  if (lod < 2) for (const x of [-6.5, 0, 6.5]) { b.wall(x, 0, 0, 1.5, 0.18, 5, 0xc9c4b6, S.kerb); if (lod === 0) for (const z of [-1.5, 1.5]) { b.wall(x, 0.18, z, 0.7, 1.75, 0.5, 0xf4f1ea, S.car).box(x, 1.25, z, 0.72, 0.4, 0.4, 0x14181f, S.glass, { faces: 'rl' }).box(x, 1.7, z, 0.74, 0.25, 0.52, 0x0f5c3c, S.car); for (const s of [-1, 1]) b.beam([x + s * 0.38, 1.4, z + 0.18], [x + s * 0.5, 0.5, z + 0.2], 0.04, 0x17181a).beam([x + s * 0.5, 0.5, z + 0.2], [x + s * 0.4, 1, z], 0.04, 0x17181a); } } if (lod === 0) { for (let i = 0; i < 6; i++) b.box(-7.5 + i * 3, 5.15, 0, 1.6, 0.06, 0.5, 0xfff0d0, S.lamp, { faces: 'u' }); b.push(-3.4, 0.04, 0.4); parkedCar(b, rng); b.pop(); b.push(3.5, 0.04, -0.6, Math.PI); auto(b); b.pop(); } b.pop();
  b.push(3, 0, -d / 2 + 4); b.wall(0, 0, 0, 17, 3.8, 6, 0xf4f1ea, S.shop, { faces: 'f', bay: [4.25, 3.8], extra: 1 }).box(0, 0, 0, 17, 3.8, 6, 0xf4f1ea, S.paint, { faces: 'brl' }).box(0, 3.8, 0.4, 18, 0.5, 7.4, 0x0f5c3c, S.car, { faces: 'fbrltu', top: CONCRETE }); if (lod < 2) { sign(b, 'super2', -3, 3.05, 3.2, 4.2, 0.7); sign(b, 'atm', 5, 3.05, 3.2, 3, 0.7); roofClutter(ctx, 14, 5, 4.3); } b.pop();
  if (lod < 2) { b.push(-w / 2 + 2, 0, d / 2 - 2); b.wall(0, 0, 0, 2.2, 7.6, 0.5, 0x0f5c3c, S.car); sign(b, 'petrol', 0, 6.6, 0.28, 2.1, 0.7, false); for (let i = 0; i < 3; i++) b.box(0, 5.4 - i * 1.1, 0.27, 1.8, 0.8, 0.04, 0x14181f, S.paint, { faces: 'f' }).box(0.35, 5.55 - i * 1.1, 0.3, 0.9, 0.5, 0.03, 0xff8a2c, S.led, { faces: 'f' }).box(-0.55, 5.6 - i * 1.1, 0.3, 0.4, 0.4, 0.03, [0xe9e5da, 0xffd23c, 0x7ad0a0][i]!, S.paint, { faces: 'f' }); b.pop(); b.wall(0, -0.4, -d / 2 + 0.2, w, 2.4, 0.2, 0xe4dccb); }
  if (lod === 0) { for (const x of [-10, -9]) put(b, 'bin', x, 0.03, -6); b.push(-11, 0.04, -5, 0.3); twoWheeler(b, rng); b.pop(); } approach(ctx, d, w * 0.92, 0x9a958a, S.concrete, 0);
}
/** Roadside garage under a sheet roof, with cars on the apron. */
export function workshop(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx, W = w - 2, D = d * 0.56, h = 4.6, z = -d * 0.18, col = rng.pick([0x5e7f8f, 0x9fb0b4, 0xc2b39a]); foundation(b, w, d); b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0x77706a, S.concrete); b.push(0, 0, z);
  b.wall(0, 0, -D / 2, W, h, 0.25, col, S.metal).wall(-W / 2, 0, 0, 0.25, h, D, col, S.metal).wall(W / 2, 0, 0, 0.25, h, D, col, S.metal); b.quad([-W / 2, 0.05, D / 2], [W / 2, 0.05, D / 2], [W / 2, 0.05, -D / 2], [-W / 2, 0.05, -D / 2], 0x5a5650, S.concrete); pitched(ctx, 0, h, 0.4, W, D + 0.8, 1.6, 0.5, rng.pick([0x8a4a38, 0x7d8a8d]), 1, S.metal);
  if (lod < 2) { for (const x of [-W / 6, W / 6]) b.wall(x, 0, D / 2, 0.24, h, 0.24, 0x3a4348, S.rust); b.box(0, h - 0.9, D / 2 + 0.2, W, 1, 0.1, 0x233044, S.car); sign(b, 'workshop', 0, h - 1.5, D / 2 + 1.05, 5.6, 1.2); }
  if (lod === 0) { b.push(-W / 3, 0.9, 0); parkedCar(b, rng); b.pop(); for (const s of [-1, 1]) b.box(-W / 3 + s * 1.25, 0, 0, 0.3, 2.8, 0.4, 0xe0a82c, S.hazard); b.push(0, 0.06, -0.4, Math.PI); van(b, rng); b.pop(); b.push(W / 3, 0.06, 0.3); auto(b); b.pop(); for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) b.cyl(W / 2 - 1.2 - (i % 2) * 0.7, k * 0.2, D / 2 + 1.4 + Math.floor(i / 2) * 0.7, 0.32, 0.32, 0.18, 0x17181a, S.paint, 10); b.box(0, 0, -D / 2 + 0.6, 5, 0.9, 0.7, 0x7a3a2a, S.rust); for (let i = 0; i < 4; i++) b.cyl(-W / 2 + 1 + i * 0.65, 0, -D / 2 + 0.7, 0.29, 0.29, 0.88, i % 2 ? 0x2a5f9a : 0x3f3f42, S.rust, 10); for (let i = 0; i < 3; i++) { b.push(-W / 4 + i * 0.9, 0.04, D / 2 + 2.8, 0.1); twoWheeler(b, rng); b.pop(); } }
  b.pop(); approach(ctx, d, w * 0.9, 0x77706a, S.concrete, 0);
}
/** Open-sided fish market hall with tiled slabs. */
export function fishmarket(ctx: BuildCtx, w: number, d: number): void {
  const { b, rng, lod } = ctx, W = w - 3, D = d - 5, h = 4.2, z = -1; foundation(b, w, d); b.quad([-w / 2, 0.03, d / 2], [w / 2, 0.03, d / 2], [w / 2, 0.03, -d / 2], [-w / 2, 0.03, -d / 2], 0x8f9a98, S.concrete); b.push(0, 0, z); b.wall(0, -0.3, 0, W, 0.5, D, 0x9fb7bd, S.floor);
  pitched(ctx, 0, h, 0, W, D, 2.4, 1, 0x3f7f9a, 1, S.metal); if (lod < 2) { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.wall(-W / 2 + 0.3 + (i * (W - 0.6)) / 4, 0, s * (D / 2 - 0.3), 0.32, h, 0.32, 0xe9e5da); sign(b, 'fishmarket', 0, h - 0.3, D / 2 + 1.1, 8, 1.6); }
  if (lod === 0) for (const zz of [-D * 0.25, D * 0.22]) for (let i = 0; i < 4; i++) { const x = -W / 2 + 3 + i * ((W - 6) / 3); b.wall(x, 0.2, zz, 3, 0.75, 1, 0xd6e2e6, S.floor); for (let k = 0; k < 12; k++) b.box(x - 1.3 + (k % 12) * 0.23, 0.95, zz + (k % 2) * 0.24 - 0.12, 0.1, 0.07, 0.44, rng.pick([0xa8b4b8, 0xb87a6a, 0x7f98a8]), S.car); b.beam([x, h, zz], [x, 2.7, zz], 0.02, 0x1b1c1e).cyl(x, 2.5, zz, 0.16, 0.05, 0.2, 0xffe2b0, S.lamp, 8); if (rng.chance(0.6)) put(b, 'crates', x + 1.9, 0.2, zz + 0.4); }
  b.pop(); if (lod === 0) { b.push(w / 2 - 2.5, 0.04, d / 2 - 3, 0.05); van(b, rng); b.pop(); b.push(-w / 2 + 2, 0, d / 2 - 1.4); stall(b, rng); b.pop(); steps(b, 0, D / 2 + z, 4, 0.2, 0x8f9a98); } approach(ctx, d, w * 0.8, 0x8f9a98, S.concrete, 0);
}
