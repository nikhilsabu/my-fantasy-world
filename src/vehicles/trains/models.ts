import { MeshBuilder, S } from '../../world/generation/MeshBuilder';

/** Standing passenger train: electric locomotive and separate coaches. Rail top is y = 0. */
export const COACH_PITCH = 23.4;
function bogie(b: MeshBuilder, z: number): void {
  b.box(0, 0.35, z, 2.1, 0.45, 3.4, 0x2a2b2c, S.paint, { faces: 'fbrl' });
  for (const d of [-1.2, 1.2]) for (const s of [-1, 1]) b.drum(s * 0.84, 0.46, z + d, 0.46, 0.14, 0x3a3a3a, 10);
}
export function coach(b: MeshBuilder, sleeper: boolean): void {
  const L = 22.6, W = 3.1, y = 1.12, body = sleeper ? 0x2d4f8f : 0xc9ccd0, band = sleeper ? 0x9db6d6 : 0xa62a22;
  b.solid(0, 0.3, 0, W, 3.9, L);
  b.box(0, y, 0, W, 1, L, body, S.car, { faces: 'fbrlu' }).box(0, y + 1, 0, W, 0.85, L, body, S.windows, { faces: 'rl', bay: [1.55, 0.85] }).box(0, y + 1, 0, W, 0.85, L, body, S.car, { faces: 'fb' });
  b.box(0, y + 1.85, 0, W, 0.5, L, band, S.car, { faces: 'fbrl' });
  b.quad([W / 2, y + 2.35, L / 2], [W / 2, y + 2.35, -L / 2], [0.9, y + 2.85, -L / 2], [0.9, y + 2.85, L / 2], 0x9da2a6, S.metal);
  b.quad([-W / 2, y + 2.35, -L / 2], [-W / 2, y + 2.35, L / 2], [-0.9, y + 2.85, L / 2], [-0.9, y + 2.85, -L / 2], 0x9da2a6, S.metal);
  b.quad([-0.9, y + 2.85, L / 2], [0.9, y + 2.85, L / 2], [0.9, y + 2.85, -L / 2], [-0.9, y + 2.85, -L / 2], 0xa9adb0, S.metal);
  for (const s of [-1, 1]) for (const z of [-L / 2 + 0.75, L / 2 - 0.75]) b.box(s * (W / 2 + 0.005), y, z, 0.03, 2.05, 0.8, 0x2a2622, S.paint, { faces: s > 0 ? 'r' : 'l' });
  for (const s of [-1, 1]) b.box(0, y + 0.1, s * (L / 2 + 0.2), 1.1, 2.1, 0.4, 0x222222);
  b.box(0, 0.5, 0, 1.8, 0.6, 7, 0x35373a);
  bogie(b, -7.4); bogie(b, 7.4);
}
export function loco(b: MeshBuilder): void {
  const L = 19.6, W = 3, y = 1.1, red = 0xa9271f, cream = 0xeadfc4;
  b.solid(0, 0.3, 0, W, 3.9, L);
  b.box(0, y, 0, W, 1.15, L, red, S.car, { faces: 'fbrlu' }).box(0, y + 1.15, 0, W, 0.28, L, cream, S.car, { faces: 'fbrl' }).box(0, y + 1.43, 0, W, 1.15, L - 1, red, S.metal, { faces: 'rl' });
  for (const s of [-1, 1] as const) {
    const z = (s * L) / 2, zi = z - s * 0.55, P = (x: number, yy: number, zz: number) => [x * s, yy, zz] as const;
    b.quad(P(-W / 2, y + 1.43, z), P(W / 2, y + 1.43, z), P(W / 2, y + 2.58, zi), P(-W / 2, y + 2.58, zi), 0x1c2830, S.glass);
    b.box(0, y + 0.5, z + s * 0.02, 0.5, 0.35, 0.04, 0xf4f4e8, S.paint, { faces: 'fb' });
    b.box(0, 0.6, z + s * 0.2, 2.4, 0.4, 0.3, 0xe0b020, S.stripe);
  }
  b.box(0, y + 2.58, 0, W, 0.14, L - 1.1, 0x70757a, S.metal);
  // Pantograph raised to the contact wire.
  b.box(0, y + 2.72, 5.4, 1.4, 0.2, 1.8, 0x55585c).beam([0, y + 2.9, 4.8], [0, y + 3.7, 6], 0.08, 0x8b2a22).beam([0, y + 3.7, 6], [0, y + 4.6, 5], 0.08, 0x8b2a22).box(0, y + 4.55, 5, 1.7, 0.06, 0.3, 0x333333);
  bogie(b, -5.6); bogie(b, 5.6);
}
