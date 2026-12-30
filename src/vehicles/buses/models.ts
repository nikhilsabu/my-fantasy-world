import { signUv, type SignId } from '../../config/signs';
import { MeshBuilder, S } from '../../world/generation/MeshBuilder';
import { wheels } from '../cars/models';

export type BusKind = 'government' | 'private' | 'coach' | 'electric' | 'mini';
const LIVERY: Record<BusKind, { body: number[]; band: number[]; L: number; H: number }> = {
  government: { body: [0xb3261e], band: [0xf0d9a0], L: 11, H: 2.95 },
  private: { body: [0x1f6fa8, 0x2f8a5a, 0xd0861f, 0x7a3a8f, 0xc4336a], band: [0xf4e04a, 0xf2f2ee, 0xe2562a], L: 10.4, H: 2.9 },
  coach: { body: [0xe9ebec], band: [0x23456b, 0x8d1f1f], L: 12, H: 3.4 },
  electric: { body: [0x3fa36a], band: [0xf2f2ee], L: 11.6, H: 3 },
  mini: { body: [0xf0c63a, 0x5aa0c8], band: [0x8d1f1f, 0xf2f2ee], L: 7.4, H: 2.6 },
};
const BLINDS: SignId[] = ['bKollam', 'bVillage', 'bHarbour'];

/** Original Kerala-inspired liveries. Doors on the left, for left-hand traffic. */
export function bus(b: MeshBuilder, kind: BusKind, k = 0): void {
  const v = LIVERY[kind], body = v.body[k % v.body.length]!, band = v.band[k % v.band.length]!, W = 2.5, L = v.L, y0 = 0.42, H = v.H, open = kind === 'government' || kind === 'private';
  b.solid(0, 0, 0, W, H + 0.3, L);
  b.box(0, y0, 0, W, 0.9, L, body, S.car, { faces: 'fbrlu' });
  b.box(0, y0 + 0.9, 0, W + 0.01, 0.18, L + 0.01, band, S.car, { faces: 'fbrl' });
  const wy = y0 + 1.08, wh = kind === 'coach' ? 1.15 : 0.85, ty = wy + wh;
  b.box(0, wy, 0, W - 0.06, wh, L - 0.06, open ? 0x2a2622 : 0x1c2830, S.glass, { faces: 'fbrl' });
  const n = Math.round(L / 1.25);
  for (let i = 0; i <= n; i++) for (const s of [-1, 1]) b.box(s * (W / 2 - 0.02), wy, -L / 2 + 0.05 + (i * (L - 0.1)) / n, 0.05, wh, 0.1, body, S.car, { faces: 'fbrl' });
  if (open) for (const s of [-1, 1]) for (const q of [0.25, 0.5]) b.box(s * (W / 2), wy + q, 0, 0.03, 0.03, L - 0.5, 0xb8bcc0, S.paint, { faces: 'rlt' });
  b.box(0, ty, 0, W, y0 + H - ty, L, body, S.car, { faces: 'fbrlt', top: 0xe4e2da });
  b.box(0, ty + 0.02, 0, W + 0.01, 0.12, L + 0.01, band, S.car, { faces: 'fbrl' });
  b.box(0, wy - 0.25, L / 2 + 0.02, W - 0.3, wh + 0.2, 0.02, 0x22323a, S.glass, { faces: 'f' });
  b.quad([-1, ty + 0.04, L / 2 + 0.04], [1, ty + 0.04, L / 2 + 0.04], [1, ty + 0.42, L / 2 + 0.04], [-1, ty + 0.42, L / 2 + 0.04], 0xffffff, S.sign, signUv(BLINDS[k % 3]!));
  for (const s of [-1, 1]) {
    b.box(s * 0.92, y0 + 0.3, L / 2 + 0.02, 0.32, 0.24, 0.04, 0xf4f4e8, S.paint, { faces: 'f' });
    b.box(s * 1.05, y0 + 0.35, -L / 2 - 0.02, 0.2, 0.36, 0.04, 0xa81414, S.paint, { faces: 'b' });
    b.box(s * 1.36, wy + 0.2, L / 2 + 0.12, 0.2, 0.4, 0.08, 0x1b1c1e);
  }
  b.box(0, 0.36, 0, W + 0.04, 0.2, L + 0.16, 0x3a3d40, S.paint, { faces: 'fb' });
  // Facing +z (south), the left side is +x.
  for (const z of kind === 'mini' ? [L / 2 - 1.5] : [L / 2 - 1.6, -L / 2 + 2.6]) b.box(W / 2 + 0.01, y0 - 0.05, z, 0.02, 1.95, 0.95, 0x241f1c, S.glass, { faces: 'r' });
  if (kind === 'private') b.box(0, y0 + H, -0.6, W - 0.5, 0.25, L * 0.55, 0x8b9196, S.stripe, { faces: 'fbrl' });
  if (kind === 'coach' || kind === 'electric') b.box(0, y0 + H, -0.5, 1.7, 0.28, 3, 0xd8dadb);
  wheels(b, W / 2 - 0.16, [L / 2 - (kind === 'mini' ? 1.9 : 2.7), -L / 2 + (kind === 'mini' ? 1.8 : 2.2)], 0.48, 0.3);
}
