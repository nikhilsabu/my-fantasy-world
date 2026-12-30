import { signUv, type SignId } from '../config/signs';
import { put } from '../infrastructure/props';
import type { Plant } from '../nature/trees';
import { MeshBuilder, S } from '../world/generation/MeshBuilder';
import type { Rng } from '../utils/rng';

/**
 * Building modules. Archetypes are put together from these parts, so every
 * floor height, opening, slab and railing keeps believable dimensions.
 */
export interface BuildCtx {
  b: MeshBuilder; rng: Rng; /** 0 street detail, 1 middle distance, 2 far */ lod: 0 | 1 | 2;
  /** Local x of the gate, distance from the plot front to the kerb, footpath width, and kerb height above the plot. */
  gate: number; set: number; fp: number; rise: number;
  /** Archetype or trade. */ arch: string;
  plant(kind: Plant, x: number, z: number, scale: number): void;
}

export const PAINT = [0xf1e6cf, 0xe9d3a6, 0xdfe6d2, 0xf3efe6, 0xe8c9b4, 0xd6e2e6, 0xf0dfc0, 0xe6b98e, 0xc9d8c0, 0xefe2d8, 0xd9c7a8, 0xf5f1e8];
export const VIVID = [0xd98a5b, 0x7fa7a0, 0xe0b04a, 0xb86a5a, 0x86a86b, 0x8a9fc0, 0xd7a3a0, 0xcfc08a];
export const TILE = [0xa4492c, 0x9a4128, 0xb1553a, 0x8d3b26, 0xa95a40];
export const CONCRETE = 0xb9b4a8, DARK = 0x33363a, LATERITE = 0x9c4f35, WOOD = 0x5d3a24, STEEL = 0x8b9196, OXIDE = 0x8a3226;
/** Gate position along the plot front, shared by the plan, the compound wall and the parked cars outside. */
export const gateX = (seed: number, w: number) => (((seed >>> 5) % 97) / 96 - 0.5) * w * 0.44;

export const foundation = (b: MeshBuilder, w: number, d: number, color: number = CONCRETE, h = 2.4) => b.box(0, -h, 0, w, h + 0.02, d, color, S.concrete, { faces: 'fbrl' });

/** 4:1 sign board facing local +z. */
export function sign(b: MeshBuilder, id: SignId, x: number, y: number, z: number, w: number, h = w / 4, back = true): void {
  if (back) b.box(x, y - 0.04, z - 0.1, w + 0.12, h + 0.08, 0.16, 0x2a2a2a, S.paint, { faces: 'brltu' });
  b.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], 0xffffff, S.sign, signUv(id));
}

/** Window opening inside a bay, as fractions. Must match the city shader. */
const OPEN = [[0.24, 0.3, 0.76, 0.76], [0.2, 0.28, 0.8, 0.74], [0.29, 0.27, 0.71, 0.78]] as const;
export interface Block { x?: number; z?: number; y?: number; w: number; d: number; floors: number; fh: number; wall: number; bay?: number; /** Sides that get projecting sunshades and sills at street detail. */ dress?: string; faces?: string; shade?: number; top?: number; solid?: boolean }
/** A storeyed volume with windows on every side. Street detail adds real sunshades and sills. */
export function block({ b, lod }: BuildCtx, o: Block): void {
  const { x = 0, z = 0, y = 0, w, d, floors, fh, wall, bay = 3, dress = 'f', shade = 0xf0ece0 } = o, H = floors * fh;
  b.box(x, y, z, w, H, d, wall, S.windows, { faces: o.faces ?? 'fbrl', bay: [bay, fh] });
  if (o.top !== undefined) b.quad([x - w / 2, y + H, z + d / 2], [x + w / 2, y + H, z + d / 2], [x + w / 2, y + H, z - d / 2], [x - w / 2, y + H, z - d / 2], o.top, S.concrete);
  if (o.solid !== false) b.solid(x, y, z, w, H, d);
  if (lod) return;
  const [lx, ly, hx, hy] = OPEN[b.seed % 3]!;
  for (const f of dress) {
    const side = f === 'r' || f === 'l', len = side ? d : w, n = Math.max(1, Math.round(len / bay)), bw = len / n;
    b.push(x + (f === 'r' ? w / 2 : f === 'l' ? -w / 2 : 0), y, z + (f === 'f' ? d / 2 : f === 'b' ? -d / 2 : 0), f === 'f' ? 0 : f === 'b' ? Math.PI : f === 'r' ? Math.PI / 2 : -Math.PI / 2);
    for (let i = 0; i < n; i++) for (let k = 0; k < floors; k++) { const cx = -len / 2 + (i + (lx + hx) / 2) * bw, ww = (hx - lx) * bw; b.box(cx, (k + hy + 0.045) * fh, 0.27, ww + 0.5, 0.08, 0.54, shade, S.paint, { faces: 'frltu' }).box(cx, (k + ly - 0.045) * fh, 0.05, ww + 0.16, 0.07, 0.16, shade, S.paint, { faces: 'frlt' }); }
    b.pop();
  }
}

export const railing = (b: MeshBuilder, x: number, y: number, z: number, w: number, d: number, kind: number, color: number): void => {
  // Balcony guards on three sides: solid, steel bars, or glass.
  const h = 0.95, type = kind === 0 ? S.paint : kind === 1 ? S.stripe : S.glass, col = kind === 0 ? color : kind === 1 ? 0x3a4348 : 0x8fb4ba, t = kind === 0 ? 0.1 : 0.04;
  b.box(x, y, z + d / 2 - t / 2, w, h, t, col, type, { faces: 'fb' + (kind ? '' : 't') }); for (const s of [-1, 1]) b.box(x + s * (w / 2 - t / 2), y, z, t, h, d, col, type, { faces: 'rl' + (kind ? '' : 't') });
  if (kind) { b.box(x, y + h, z + d / 2, w + 0.04, 0.05, 0.06, 0x9aa0a2, S.car, { faces: 'fbtu' }); for (const s of [-1, 1]) b.box(x + (s * w) / 2, y + h, z, 0.06, 0.05, d, 0x9aa0a2, S.car, { faces: 'rltu' }); }
};
/** Panelled timber door in a frame, with a threshold step. */
export function door(b: MeshBuilder, x: number, y: number, z: number, w = 1.15, h = 2.2, color = WOOD): void {
  b.box(x, y, z + 0.03, w + 0.24, h + 0.12, 0.1, 0x3f2716, S.wood, { faces: 'frlt' }).box(x, y, z + 0.07, w, h, 0.08, color, S.wood, { faces: 'f' });
  for (const q of [-0.25, 0.25]) for (const [p, k] of [[0.12, 0.3], [0.5, 0.4]] as const) b.box(x + q * w, y + p * h, z + 0.115, w * 0.36, h * k, 0.02, 0x6d4529, S.wood, { faces: 'frltu' });
  b.box(x + w * 0.06, y + h * 0.47, z + 0.13, 0.05, 0.16, 0.04, 0xc8a050, S.car);
}
export const steps = (b: MeshBuilder, x: number, z: number, w: number, rise: number, color: number = OXIDE) => { const n = Math.max(1, Math.round(rise / 0.17)); for (let i = 0; i < n; i++) b.wall(x, 0, z + (n - i - 0.5) * 0.3, w + i * 0.0, ((i + 1) * rise) / n, 0.3, color, S.floor, { faces: 'frlt' }); };
/** Pitched roof with ridge capping, a visible tile edge and boarded gable ends. */
export function pitched({ b, lod }: BuildCtx, x: number, y: number, z: number, w: number, d: number, rise: number, over: number, color: number, gable = 0.45, type: number = S.tile): void {
  b.hip(x, y, z, w, d, rise, over, color, type, gable);
  if (lod === 2) return;
  const along = w >= d, W = w / 2 + over, D = d / 2 + over, run = along ? D : W, r = Math.max(0, along ? W - D : D - W) + run * gable, dark = 0x7d3521, e = y - over * (rise / run) * 0.6;
  if (type === S.tile) { if (along) b.beam([x - r, y + rise + 0.02, z], [x + r, y + rise + 0.02, z], 0.2, dark, S.tile); else b.beam([x, y + rise + 0.02, z - r], [x, y + rise + 0.02, z + r], 0.2, dark, S.tile); }
  if (lod) return;
  b.box(x, e - 0.1, z + D, W * 2, 0.16, 0.05, WOOD, S.wood, { faces: 'fbu' }).box(x, e - 0.1, z - D, W * 2, 0.16, 0.05, WOOD, S.wood, { faces: 'fbu' }).box(x + W, e - 0.1, z, 0.05, 0.16, D * 2, WOOD, S.wood, { faces: 'rlu' }).box(x - W, e - 0.1, z, 0.05, 0.16, D * 2, WOOD, S.wood, { faces: 'rlu' });
}
export function flatRoof(b: MeshBuilder, x: number, y: number, z: number, w: number, d: number): void { b.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], CONCRETE, S.concrete); }
export const slab = (b: MeshBuilder, y: number, w: number, d: number, out: number, color: number, t = 0.14) => b.box(0, y, 0, w + out * 2, t, d + out * 2, color, S.paint, { faces: 'fbrltu' });
export function parapet(b: MeshBuilder, y: number, w: number, d: number, color: number, h = 0.9, x = 0, z = 0): void {
  const t = 0.16;
  b.box(x, y, z + d / 2 - t / 2, w, h, t, color).box(x, y, z - d / 2 + t / 2, w, h, t, color);
  b.box(x + w / 2 - t / 2, y, z, t, h, d - t * 2, color, S.paint, { faces: 'rlt' }).box(x - w / 2 + t / 2, y, z, t, h, d - t * 2, color, S.paint, { faces: 'rlt' });
}
export const waterTank = (b: MeshBuilder, x: number, y: number, z: number, color = 0x1c1e20) => { put(b, 'tank', x, y, z, 0, color); };
export const acUnit = (b: MeshBuilder, x: number, y: number, z: number) => { put(b, 'ac', x, y, z); };

/** What collects on a flat roof: tanks, solar panels, dishes, a stair head, washing. */
export function roofClutter({ b, rng, lod }: BuildCtx, w: number, d: number, y: number, x = 0, z = 0, home = false): void {
  if (lod === 2) return;
  waterTank(b, x + rng.range(-w / 3, w / 3), y, z + rng.range(-d / 3, 0), rng.pick([0x1c1e20, 0x1c1e20, 0x2f5f8f, 0xd8d4c8]));
  if (rng.chance(0.45)) b.box(x + rng.range(-w / 4, w / 4), y, z - d / 4, 2.6, 2.4, 3.2, 0xd8d2c4, S.paint, { top: CONCRETE, topType: S.concrete });
  if (lod) return;
  if (rng.chance(0.4)) waterTank(b, x + rng.range(-w / 3, w / 3), y, z + rng.range(0, d / 3));
  if (rng.chance(0.35) && w > 6.5) put(b, home && rng.chance(0.5) ? 'heater' : 'solar', x, y, z + d * 0.2);
  if (rng.chance(0.5)) put(b, 'dish', x + rng.range(-w / 3, w / 3), y, z + d * 0.36, rng.range(-0.5, 0.5));
  if (rng.chance(home ? 0.4 : 0.25) && w > 6) put(b, 'washing', x + rng.range(-1, 1), y, z - d * 0.05, rng.range(-0.2, 0.2));
}

/** Paved or gravel path from the gate to the road, over the drain. */
export function approach({ b, set, fp, rise, gate, lod }: BuildCtx, d: number, w: number, color = 0xa9a294, type: number = S.concrete, x = gate): void {
  if (lod === 2) return;
  const z0 = d / 2 - 0.3, z1 = d / 2 + set - fp + (fp ? 0.04 : 0.12), y1 = rise + (fp ? 0.232 : 0.06), y0 = 0.03;
  if (z1 - z0 < 0.2) return;
  b.quad([x - w / 2, y1, z1], [x + w / 2, y1, z1], [x + w / 2, y0, z0], [x - w / 2, y0, z0], color, type);
  for (const s of [-1, 1]) b.quad([x + (s * w) / 2, y1 - 0.8, s > 0 ? z1 : z0], [x + (s * w) / 2, y0 - 0.8, s > 0 ? z0 : z1], [x + (s * w) / 2, s > 0 ? y0 : y1, s > 0 ? z0 : z1], [x + (s * w) / 2, s > 0 ? y1 : y0, s > 0 ? z1 : z0], color, S.concrete);
  if (lod) return;
  const n = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 0.3), Math.ceil((z1 - z0) / 2.5)); for (let i = 0; i < n; i++) b.solid(x, y0 + ((y1 - y0) * (i + 0.5)) / n - 0.6, z0 + ((z1 - z0) * (i + 0.5)) / n, w, 0.6, (z1 - z0) / n + 0.05);
}

export type WallStyle = 'plaster' | 'laterite' | 'brick' | 'stone' | 'steel';
/** Compound wall with gate pillars, a sliding gate and a number plate. */
export function compound(ctx: BuildCtx, w: number, d: number, color: number, h = 1.35, style: WallStyle = 'plaster', gateW = 3.4): void {
  const { b, rng, lod, gate: gx } = ctx;
  if (lod === 2) return;
  const t = 0.2, g = gateW, z = d / 2 - 0.15, base = -1.4, H = h - base, type = { plaster: S.paint, laterite: S.laterite, brick: S.brick, stone: S.stone, steel: S.paint }[style], cap = style === 'laterite' ? 0x8a4530 : 0xd9d2c2;
  const seg = (x0: number, x1: number) => {
    if (x1 - x0 < 0.3) return; const x = (x0 + x1) / 2, l = x1 - x0;
    if (style === 'steel') { b.wall(x, base, z, l, 0.6 - base, t, color, S.paint).box(x, 0.6, z, l, h - 0.6, 0.04, 0x2c3431, S.stripe, { faces: 'fb' }).solid(x, 0.6, z, l, h - 0.6, 0.1); return; }
    b.wall(x, base, z, l, H, t, color, type); if (!lod) b.box(x, h, z, l + 0.02, 0.07, t + 0.12, cap, S.concrete, { faces: 'fbrltu' });
  };
  seg(-w / 2, gx - g / 2); seg(gx + g / 2, w / 2);
  b.wall(-w / 2 + t, base, 0, t, H, d - 0.4, color, type, { faces: 'rlt' }).wall(w / 2 - t, base, 0, t, H, d - 0.4, color, type, { faces: 'rlt' }).wall(0, base, -d / 2 + 0.2, w - 0.4, H, t, color, type, { faces: 'fbt' });
  if (lod) return;
  for (const s of [-1, 1]) { const x = gx + s * (g / 2 + 0.1); b.box(x, base, z, 0.42, H + 0.4, 0.42, color, type).box(x, h + 0.4, z, 0.56, 0.1, 0.56, cap, S.concrete, { faces: 'fbrltu' }); if (s > 0) b.box(x, h + 0.5, z, 0.2, 0.24, 0.2, 0xffe2b0, S.lamp); }
  sign(b, rng.pick(['plate1', 'plate2', 'plate3'] as const), gx + g / 2 + 0.1, h * 0.7, z + 0.225, 0.38, 0.14, false);
  // Sliding gate, drawn back behind the wall.
  const room = Math.min(g, w / 2 + gx - g / 2 - 0.4), k = rng.range(0.45, 0.85), gl = g * 0.96, open = Math.min(room, gl * k), gc = rng.pick([0x2f3a3a, 0x5a2f22, 0x23456b, 0x6d6a60]);
  b.box(gx - open, 0.08, z - 0.24, gl, 0.42, 0.05, gc, S.car, { faces: 'fbrlt' }).box(gx - open, 0.5, z - 0.24, gl, h * 0.86 - 0.5, 0.04, gc, S.stripe, { faces: 'fb' }).box(gx - open, h * 0.86, z - 0.24, gl, 0.06, 0.06, gc, S.car, { faces: 'fbrlt' });
}

export function well(b: MeshBuilder, x: number, z: number): void {
  b.cyl(x, -0.5, z, 1, 1, 1.35, LATERITE, S.laterite, 14, false).cyl(x, 0.85, z, 1.08, 1.08, 0.08, CONCRETE, S.concrete, 14).cyl(x, 0.9, z, 0.82, 0.82, 0.04, 0x0b1213, S.paint, 14).solid(x, 0, z, 1.7, 0.95, 1.7);
  for (const s of [-1, 1]) b.box(x + s * 1.1, 0, z, 0.14, 2.2, 0.14, WOOD, S.wood); b.box(x, 2.1, z, 2.6, 0.12, 0.12, WOOD, S.wood).drum(x, 2, z, 0.16, 0.08, 0x3a3f41, 8, 'z').beam([x + 0.14, 2, z], [x + 0.14, 1, z], 0.02, 0xb09a70).cyl(x + 0.14, 0.95, z + 0.5, 0.13, 0.16, 0.26, 0x9aa0a2, S.car, 8);
}
export { MeshBuilder, put, S };
