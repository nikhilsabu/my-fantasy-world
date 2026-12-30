import { signUv, type SignId } from '../config/signs';
import { MeshBuilder, S } from '../world/generation/MeshBuilder';
import type { Rng } from '../utils/rng';

export interface BuildCtx { b: MeshBuilder; rng: Rng; /** 0 street detail, 1 middle distance, 2 far */ lod: 0 | 1 | 2 }

export const PAINT = [0xf1e6cf, 0xe9d3a6, 0xdfe6d2, 0xf3efe6, 0xe8c9b4, 0xd6e2e6, 0xf0dfc0, 0xe6b98e, 0xc9d8c0, 0xefe2d8, 0xd9c7a8, 0xf5f1e8];
export const VIVID = [0xd98a5b, 0x7fa7a0, 0xe0b04a, 0xb86a5a, 0x86a86b, 0x8a9fc0, 0xd7a3a0, 0xcfc08a];
export const TILE = [0xa4492c, 0x9a4128, 0xb1553a, 0x8d3b26, 0xa95a40];
export const CONCRETE = 0xb9b4a8, DARK = 0x33363a, LATERITE = 0x9c4f35, WOOD = 0x5d3a24, STEEL = 0x8b9196;

export const foundation = (b: MeshBuilder, w: number, d: number, color: number = CONCRETE, h = 2.4) => b.box(0, -h, 0, w, h + 0.02, d, color, S.paint, { faces: 'fbrl' });

/** 4:1 sign board facing local +z. */
export function sign(b: MeshBuilder, id: SignId, x: number, y: number, z: number, w: number, h = w / 4, back = true): void {
  if (back) b.box(x, y, z - 0.08, w + 0.1, h + 0.1, 0.12, 0x2a2a2a, S.paint, { faces: 'brltu' });
  b.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], 0xffffff, S.sign, signUv(id));
}

export function waterTank(b: MeshBuilder, x: number, y: number, z: number): void {
  b.box(x, y, z, 1.5, 0.5, 1.5, CONCRETE, S.paint, { faces: 'fbrl' });
  b.cyl(x, y + 0.5, z, 0.62, 0.62, 1.05, 0x1c1e20, S.paint, 8);
  b.cyl(x, y + 1.55, z, 0.62, 0.22, 0.22, 0x1c1e20, S.paint, 8);
}

export function roofClutter({ b, rng, lod }: BuildCtx, w: number, d: number, y: number): void {
  if (lod === 2) return;
  waterTank(b, rng.range(-w / 3, w / 3), y, rng.range(-d / 3, 0));
  if (lod) return;
  if (rng.chance(0.4)) waterTank(b, rng.range(-w / 3, w / 3), y, rng.range(0, d / 3));
  if (rng.chance(0.35)) for (let i = 0; i < 3; i++) {
    const x = -w / 4 + i * 1.9;
    b.quad([x, y + 0.35, d / 6 + 0.9], [x + 1.7, y + 0.35, d / 6 + 0.9], [x + 1.7, y + 1, d / 6 - 0.9], [x, y + 1, d / 6 - 0.9], 0x18243c, S.glass);
  }
  if (rng.chance(0.5)) b.box(rng.range(-w / 4, w / 4), y, -d / 4, 2.6, 2.4, 3.2, 0xd8d2c4);
}

export const acUnit = (b: MeshBuilder, x: number, y: number, z: number) => { b.box(x, y, z + 0.18, 0.85, 0.6, 0.34, 0xe4e4e0); b.box(x, y + 0.1, z + 0.36, 0.42, 0.42, 0.02, 0x4a4a4a, S.paint, { faces: 'f' }); };

/** Flat slab running round a building at a floor line, the Kerala sunshade. */
export const slab = (b: MeshBuilder, y: number, w: number, d: number, out: number, color: number, t = 0.14) => b.box(0, y, 0, w + out * 2, t, d + out * 2, color, S.paint, { faces: 'fbrltu' });

export function parapet(b: MeshBuilder, y: number, w: number, d: number, color: number, h = 0.9): void {
  const t = 0.16;
  b.box(0, y, d / 2 - t / 2, w, h, t, color); b.box(0, y, -d / 2 + t / 2, w, h, t, color);
  b.box(w / 2 - t / 2, y, 0, t, h, d - t * 2, color, S.paint, { faces: 'rlt' }); b.box(-w / 2 + t / 2, y, 0, t, h, d - t * 2, color, S.paint, { faces: 'rlt' });
}

/** Compound wall with an opening for the gate on the street side. */
export function compound({ b, rng, lod }: BuildCtx, w: number, d: number, color: number, h = 1.35): void {
  if (lod === 2) return;
  const t = 0.2, gx = rng.range(-w * 0.22, w * 0.22), g = 3.4, z = d / 2 - 0.15, base = -1.4, H = h - base;
  const seg = (x0: number, x1: number) => { if (x1 - x0 > 0.3) b.wall((x0 + x1) / 2, base, z, x1 - x0, H, t, color); };
  seg(-w / 2, gx - g / 2); seg(gx + g / 2, w / 2);
  b.wall(-w / 2 + t, base, 0, t, H, d - 0.4, color, S.paint, { faces: 'rlt' }); b.wall(w / 2 - t, base, 0, t, H, d - 0.4, color, S.paint, { faces: 'rlt' });
  b.wall(0, base, -d / 2 + 0.2, w - 0.4, H, t, color, S.paint, { faces: 'fbt' });
  if (lod) return;
  for (const s of [-1, 1]) { b.box(gx + (s * g) / 2, base, z, 0.42, H + 0.45, 0.42, color); b.box(gx + (s * g) / 2, h + 0.45, z, 0.54, 0.1, 0.54, 0xd9d2c2); }
  // Gate stands half open.
  b.push(gx - g / 2 + 0.2, 0, z, -1.1).box(0.8, 0.1, 0, 1.6, 1.3, 0.05, 0x2f3a3a, S.stripe, { faces: 'fb' }).pop();
}

export { MeshBuilder, S };
