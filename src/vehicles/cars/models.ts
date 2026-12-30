import { MeshBuilder, S, type V3 } from '../../world/generation/MeshBuilder';
import type { Rng } from '../../utils/rng';

/** All vehicles are original low-poly designs. They face local +z and stand on y = 0. */
const BODY = [0xf2f2ee, 0xf2f2ee, 0xc9ccce, 0x8d1f1f, 0x23456b, 0x3a3d40, 0x9a8f7a, 0x5b6f5a, 0xb9572a];

export function wheels(b: MeshBuilder, x: number, zs: number[], r: number, w = 0.2): void { for (const z of zs) for (const s of [-1, 1]) b.drum(s * x, r, z, r, w, 0x17181a, 8); }

/** Cabin whose glass leans in on all sides. */
export function cabin(b: MeshBuilder, w: number, y: number, h: number, z0: number, z1: number, inFront: number, inBack: number, roof: number, glass = 0x1e2a30): void {
  const a = w / 2, c = a - 0.14, t = y + h, Z0 = z0 + inBack, Z1 = z1 - inFront;
  const B: V3[] = [[-a, y, z1], [a, y, z1], [a, y, z0], [-a, y, z0]], T: V3[] = [[-c, t, Z1], [c, t, Z1], [c, t, Z0], [-c, t, Z0]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(B[i]!, B[j]!, T[j]!, T[i]!, glass, S.glass); }
  b.quad(T[0]!, T[1]!, T[2]!, T[3]!, roof, S.car);
}

export function parkedCar(b: MeshBuilder, rng: Rng, color?: number): void {
  const c = color ?? rng.pick(BODY), suv = rng.chance(0.4), L = suv ? 4.2 : 3.7, W = 1.7, h = suv ? 0.95 : 0.8;
  b.solid(0, 0, 0, W, 1.4, L);
  b.box(0, 0.24, 0, W, h - 0.24, L, c, S.car, { faces: 'fbrltu' });
  cabin(b, W - 0.08, h, suv ? 0.68 : 0.58, -L / 2 + (suv ? 0.1 : 0.35), L / 2 - (suv ? 1.15 : 0.95), 0.6, 0.35, c);
  wheels(b, W / 2 - 0.08, [-L * 0.32, L * 0.32], 0.31);
  for (const s of [-1, 1]) {
    b.box(s * 0.58, h - 0.32, L / 2 + 0.01, 0.36, 0.16, 0.03, 0xf4f4e8, S.paint, { faces: 'f' });
    b.box(s * 0.65, h - 0.3, -L / 2 - 0.01, 0.26, 0.18, 0.03, 0xa81414, S.paint, { faces: 'b' });
  }
  b.box(0, 0.4, L / 2 + 0.015, 0.5, 0.12, 0.02, 0xe9e9e0, S.paint, { faces: 'f' });
}

/** Kerala auto-rickshaw: black body, yellow band and canopy. */
export function auto(b: MeshBuilder): void {
  b.solid(0, 0, 0, 1.3, 1.7, 2.6);
  b.box(0, 0.28, -0.35, 1.28, 0.62, 1.75, 0x1b1c1e, S.car, { faces: 'fbrltu' });
  b.box(0, 0.78, -0.35, 1.3, 0.12, 1.77, 0xe5b91f, S.car, { faces: 'fbrl' });
  b.quad([-0.62, 0.3, 0.55], [0.62, 0.3, 0.55], [0.34, 0.95, 1.05], [-0.34, 0.95, 1.05], 0x1b1c1e, S.car);
  b.box(0, 0.42, 0.95, 0.6, 0.55, 0.5, 0x1b1c1e, S.car);
  b.quad([-0.5, 0.95, 1.1], [0.5, 0.95, 1.1], [0.55, 1.62, 0.72], [-0.55, 1.62, 0.72], 0x24333a, S.glass);
  b.box(0, 1.6, -0.25, 1.3, 0.12, 1.98, 0xe5b91f, S.car, { faces: 'fbrltu' });
  b.box(0, 0.9, -1.2, 1.24, 0.72, 0.05, 0x1b1c1e, S.car, { faces: 'fb' });
  for (const s of [-1, 1]) { b.box(s * 0.6, 0.9, 0.62, 0.05, 0.72, 0.05, 0x1b1c1e, S.paint, { faces: 'fbrl' }); b.box(s * 0.6, 0.9, -0.55, 0.05, 0.72, 0.35, 0x1b1c1e, S.paint, { faces: 'fbrl' }); }
  b.box(0, 0.6, -0.8, 1.1, 0.16, 0.5, 0x6b2a22);
  for (const [x, z] of [[-0.56, -0.85], [0.56, -0.85], [0, 1.12]] as const) b.drum(x, 0.24, z, 0.24, 0.12, 0x17181a, 8);
  b.cyl(0, 0.72, 1.24, 0.1, 0.1, 0.12, 0xf4f4e8, S.paint, 6);
}

export function twoWheeler(b: MeshBuilder, rng: Rng): void {
  const c = rng.pick([0x1b1c1e, 0x8d1f1f, 0x23456b, 0xb8bcc0, 0x3f7f4a]);
  b.solid(0, 0, 0, 0.5, 1, 1.7);
  b.drum(0, 0.28, 0.62, 0.28, 0.1, 0x17181a, 8).drum(0, 0.28, -0.6, 0.28, 0.1, 0x17181a, 8);
  if (rng.chance(0.5)) b.box(0, 0.3, 0, 0.3, 0.1, 0.7, c).box(0, 0.3, -0.5, 0.34, 0.45, 0.65, c, S.car).box(0, 0.35, 0.42, 0.36, 0.62, 0.1, c, S.car);
  else b.box(0, 0.35, 0, 0.22, 0.35, 0.6, 0x3a3d40).box(0, 0.68, 0.18, 0.26, 0.22, 0.5, c, S.car);
  b.box(0, 0.76, -0.38, 0.27, 0.1, 0.7, 0x141414).box(0, 0.98, 0.45, 0.66, 0.05, 0.05, 0x2a2a2a).box(0, 0.5, 0.5, 0.06, 0.5, 0.06, 0x55585c).box(0, 0.82, 0.54, 0.16, 0.16, 0.1, 0xf4f4e8);
}

export function van(b: MeshBuilder, rng: Rng): void {
  const c = rng.pick([0xf2f2ee, 0xd9c23a, 0x3f6f9a]);
  b.solid(0, 0, 0, 1.8, 2, 4.4);
  b.box(0, 0.35, 1.45, 1.7, 0.75, 1.3, c, S.car, { faces: 'fbrltu' }); cabin(b, 1.66, 1.1, 0.75, 0.85, 2.05, 0.45, 0.05, c);
  b.box(0, 0.55, -0.7, 1.75, 1.45, 2.9, 0xe9e7e0, S.metal, { faces: 'fbrltu' });
  wheels(b, 0.76, [-1.35, 1.4], 0.33);
}

export function truck(b: MeshBuilder, rng: Rng): void {
  const c = rng.pick([0xc8641e, 0x2f5f8f, 0x8d2a1f, 0x3f6f3a]);
  b.solid(0, 0, 0, 2.4, 3, 8);
  b.box(0, 0.6, 3.05, 2.3, 1.15, 1.7, c, S.car, { faces: 'fbrltu' }); cabin(b, 2.3, 1.75, 0.95, 2.2, 3.9, 0.12, 0, 0xe2b83a);
  b.box(0, 2.7, 3, 2.3, 0.4, 1.5, 0xe2b83a, S.car, { faces: 'fbrlt' });
  b.box(0, 1, -1.1, 2.4, 1.5, 5.8, c, S.metal, { faces: 'fbrl' }).box(0, 1, -1.1, 2.3, 1.1, 5.7, 0x9a7a4f, S.paint, { faces: 't' }).box(0, 0.7, -1, 1.2, 0.3, 6, 0x222222);
  wheels(b, 1.02, [3, -1.9, -3.1], 0.48, 0.3);
}
