import { MeshBuilder, S, type V3 } from '../../world/generation/MeshBuilder';

/** All vehicles are original low-poly designs. They face local +z and stand on y = 0. Doors for driving on the left. */
export function wheels(b: MeshBuilder, x: number, zs: number[], r: number, w = 0.2): void { for (const z of zs) for (const s of [-1, 1]) b.drum(s * x, r, z, r, w, 0x17181a, 10); }

/** Cabin whose glass leans in on all sides. */
export function cabin(b: MeshBuilder, w: number, y: number, h: number, z0: number, z1: number, inFront: number, inBack: number, roof: number, glass = 0x1e2a30): void {
  const a = w / 2, c = a - 0.14, t = y + h, Z0 = z0 + inBack, Z1 = z1 - inFront;
  const B: V3[] = [[-a, y, z1], [a, y, z1], [a, y, z0], [-a, y, z0]], T: V3[] = [[-c, t, Z1], [c, t, Z1], [c, t, Z0], [-c, t, Z0]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(B[i]!, B[j]!, T[j]!, T[i]!, glass, S.glass); }
  b.quad(T[0]!, T[1]!, T[2]!, T[3]!, roof, S.car);
}
/** Body skinned over cross sections: z, sill height, waist height, half width at the sill, half width at the waist. */
type Section = [z: number, y0: number, y1: number, w0: number, w1: number];
function skin(b: MeshBuilder, s: Section[], color: number, type: number = S.car): void {
  for (let i = 0; i < s.length - 1; i++) {
    const p = s[i]!, q = s[i + 1]!, mid = (v: Section) => v[1] + (v[2] - v[1]) * 0.55, bulge = 0.035;
    for (const k of [-1, 1]) {
      const A: V3 = [k * p[3], p[1], p[0]], B: V3 = [k * q[3], q[1], q[0]], C: V3 = [k * (q[4] + bulge), mid(q), q[0]], D: V3 = [k * (p[4] + bulge), mid(p), p[0]], E: V3 = [k * q[4], q[2], q[0]], F: V3 = [k * p[4], p[2], p[0]];
      if (k > 0) b.quad(A, B, C, D, color, type).quad(D, C, E, F, color, type); else b.quad(B, A, D, C, color, type).quad(C, D, F, E, color, type);
    }
    b.quad([-p[4], p[2], p[0]], [p[4], p[2], p[0]], [q[4], q[2], q[0]], [-q[4], q[2], q[0]], color, type);
  }
  const f = s[0]!, r = s[s.length - 1]!;
  const cap = (v: Section, d: number) => { const m = v[1] + (v[2] - v[1]) * 0.55; if (d > 0) b.quad([-v[3], v[1], v[0]], [v[3], v[1], v[0]], [v[4], m, v[0]], [-v[4], m, v[0]], color, type).quad([-v[4], m, v[0]], [v[4], m, v[0]], [v[4], v[2], v[0]], [-v[4], v[2], v[0]], color, type); else b.quad([v[3], v[1], v[0]], [-v[3], v[1], v[0]], [-v[4], v[2], v[0]], [v[4], v[2], v[0]], color, type); };
  cap(f, 1); cap(r, -1);
}

/** 0 hatchback, 1 sedan, 2 compact SUV, 3 people carrier. */
export function car(b: MeshBuilder, kind: 0 | 1 | 2 | 3): void {
  const L = [3.65, 4.25, 4, 4.7][kind]!, W = [1.62, 1.7, 1.78, 1.82][kind]!, belt = [0.88, 0.86, 1.02, 1][kind]!, roof = [1.48, 1.44, 1.66, 1.78][kind]!, lift = kind === 2 ? 0.27 : 0.2, a = W / 2, F = L / 2, bon = [0.95, 1.15, 1.1, 0.95][kind]!, tail = kind === 1 ? 0.85 : 0.08;
  b.mark = 1;
  skin(b, [[F, lift + 0.08, belt - 0.24, a - 0.16, a - 0.13], [F - 0.14, lift, belt - 0.13, a - 0.04, a - 0.05], [F - bon, lift, belt, a, a - 0.02], [0, lift, belt + 0.02, a, a - 0.01], [-F + 0.5, lift, belt + 0.04, a, a - 0.03], [-F, lift + 0.12, belt - 0.02, a - 0.08, a - 0.12]], 0xffffff);
  // Glasshouse and roof.
  const z1 = F - bon + 0.05, z0 = -F + tail + 0.04, rf = z1 - (roof - belt) * 1.05, rb = z0 + (kind === 1 ? 0.55 : kind === 3 ? 0.16 : 0.28), c = a - 0.2, y = belt - 0.01;
  const B: V3[] = [[-a + 0.06, y, z1], [a - 0.06, y, z1], [a - 0.06, y, z0], [-a + 0.06, y, z0]], T: V3[] = [[-c, roof - 0.05, rf], [c, roof - 0.05, rf], [c, roof - 0.05, rb], [-c, roof - 0.05, rb]];
  b.mark = 0; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(B[i]!, B[j]!, T[j]!, T[i]!, 0x141c20, S.glass); } b.mark = 1;
  b.quad([-c, roof - 0.05, rf], [c, roof - 0.05, rf], [c - 0.06, roof, rf - 0.12], [-c + 0.06, roof, rf - 0.12], 0xffffff, S.car).quad([-c + 0.06, roof, rf - 0.12], [c - 0.06, roof, rf - 0.12], [c - 0.06, roof, rb + 0.08], [-c + 0.06, roof, rb + 0.08], 0xffffff, S.car);
  for (const s of [-1, 1]) {
    // Pillars, door shuts and mirrors.
    for (const [zb, zt] of [[z1 - 0.02, rf], [(z0 + z1) / 2, (rf + rb) / 2], [z0 + 0.02, rb]] as const) b.beam([s * (a - 0.055), y, zb], [s * (c + 0.005), roof - 0.04, zt], 0.07, 0xffffff, S.car);
    b.quad([s * (c - 0.06), roof, s > 0 ? rf - 0.12 : rb + 0.08], [s * c, roof - 0.05, s > 0 ? rf - 0.05 : rb], [s * c, roof - 0.05, s > 0 ? rb : rf - 0.05], [s * (c - 0.06), roof, s > 0 ? rb + 0.08 : rf - 0.12], 0xffffff, S.car);
    b.box(s * (a + 0.09), belt + 0.02, z1 - 0.32, 0.16, 0.13, 0.1, 0xffffff, S.car, { faces: 'fbrlt' });
    b.mark = 0;
    for (const z of [(z0 + z1) / 2 + 0.02, z0 + 0.35]) b.box(s * (a + 0.028), lift + 0.12, z, 0.015, belt - lift - 0.16, 0.014, 0x15171a, S.paint, { faces: 'rl' });
    b.box(s * (a + 0.02), lift + 0.02, 0, 0.03, 0.1, L * 0.5, 0x1b1c1e, S.paint, { faces: 'rl' });
    b.box(s * (a - 0.3), belt - 0.4, F - 0.045, 0.36, 0.15, 0.1, 0xe8ecec, S.glass, { faces: 'fr' + 'lt' }).box(s * (a - 0.24), belt - 0.34, -F + 0.05, 0.24, 0.26, 0.12, 0x9c1212, S.glass, { faces: 'brlt' });
    for (const z of [L * 0.31, -L * 0.31]) b.drum(s * (a - 0.08), 0.35, z, 0.36, 0.24, 0x0c0d0e, 14).drum(s * (a - 0.07), 0.3, z, 0.3, 0.26, 0x1d1e20, 14);
    b.mark = 1;
  }
  b.mark = 0;
  b.box(0, lift + 0.07, F - 0.02, W - 0.5, 0.16, 0.08, 0x17191b, S.paint, { faces: 'ft' }).box(0, lift + 0.12, F + 0.03, 0.5, 0.11, 0.015, 0xf0f0e8, S.paint, { faces: 'f' }).box(0, lift + 0.32, -F - 0.01, 0.5, 0.11, 0.015, 0xf0f0e8, S.paint, { faces: 'b' });
}

/** Kerala auto-rickshaw: black body, yellow band and canopy. */
export function autoRickshaw(b: MeshBuilder): void {
  skin(b, [[1.18, 0.36, 0.78, 0.16, 0.2], [0.98, 0.3, 1, 0.34, 0.32], [0.55, 0.26, 0.96, 0.62, 0.6], [0.5, 0.26, 0.5, 0.64, 0.64], [-0.35, 0.26, 0.5, 0.65, 0.65], [-0.4, 0.26, 0.92, 0.65, 0.65], [-1.22, 0.34, 0.92, 0.62, 0.62]], 0x17181a);
  b.box(0, 0.8, -0.81, 1.33, 0.13, 0.85, 0xe5b91f, S.car, { faces: 'brl' });
  b.quad([-0.5, 0.97, 0.96], [0.5, 0.97, 0.96], [0.55, 1.6, 0.66], [-0.55, 1.6, 0.66], 0x24333a, S.glass);
  const R: V3[][] = [0.72, -0.2, -1.25].map((z, i): V3[] => [[-0.64, 1.52, z], [-0.5, 1.7 + (i === 1 ? 0.04 : 0), z], [0.5, 1.7 + (i === 1 ? 0.04 : 0), z], [0.64, 1.52, z]]);
  for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) b.quad(R[i]![k]!, R[i]![k + 1]!, R[i + 1]![k + 1]!, R[i + 1]![k]!, 0xe5b91f, S.car).quad(R[i + 1]![k]!, R[i + 1]![k + 1]!, R[i]![k + 1]!, R[i]![k]!, 0x2a2822);
  b.quad([0.62, 0.9, -1.24], [-0.62, 0.9, -1.24], [-0.6, 1.54, -1.26], [0.6, 1.54, -1.26], 0x1b1c1e, S.car).box(0, 1.2, -1.27, 0.6, 0.22, 0.01, 0x9fb0b4, S.glass, { faces: 'b' });
  for (const s of [-1, 1]) { b.beam([s * 0.6, 0.94, 0.62], [s * 0.6, 1.56, 0.62], 0.05, 0x17181a).beam([s * 0.63, 0.9, -0.45], [s * 0.62, 1.54, -0.45], 0.05, 0x17181a); b.quad([s * 0.63, 0.9, s > 0 ? -0.45 : -1.22], [s * 0.63, 0.9, s > 0 ? -1.22 : -0.45], [s * 0.62, 1.54, s > 0 ? -1.22 : -0.45], [s * 0.62, 1.54, s > 0 ? -0.45 : -1.22], 0x1f2022, S.car); }
  b.box(0, 0.5, -0.78, 1.1, 0.2, 0.5, 0x6b2a22).box(0, 0.7, -1.02, 1.1, 0.45, 0.12, 0x6b2a22).box(0, 0.5, 0.12, 0.5, 0.18, 0.3, 0x1c1c1c).beam([-0.3, 0.98, 0.74], [0.3, 0.98, 0.74], 0.05, 0x2a2a2a);
  for (const [x, z] of [[-0.56, -0.85], [0.56, -0.85], [0, 1.02]] as const) b.drum(x, 0.24, z, 0.24, 0.12, 0x17181a, 10);
  b.cyl(0, 0.74, 1.2, 0.1, 0.1, 0.12, 0xf4f4e8, S.glass, 8).box(0, 0.42, -1.24, 0.4, 0.1, 0.01, 0xe5b91f, S.paint, { faces: 'b' });
}

/** 0 scooter, 1 motorcycle. Both lean on the side stand. */
export function bike(b: MeshBuilder, kind: 0 | 1): void {
  for (const z of [0.62, -0.6]) b.drum(0, 0.28, z, 0.28, 0.09, 0x17181a, 12);
  b.mark = 1;
  if (kind === 0) { skin(b, [[0.52, 0.42, 1.0, 0.16, 0.2], [0.4, 0.3, 0.98, 0.19, 0.22]], 0xffffff); b.box(0, 0.28, 0.05, 0.3, 0.08, 0.62, 0xffffff, S.car, { faces: 'fbrlt' }); skin(b, [[-0.18, 0.3, 0.74, 0.17, 0.14], [-0.55, 0.34, 0.78, 0.2, 0.15], [-0.88, 0.5, 0.74, 0.1, 0.09]], 0xffffff); b.box(0, 0.42, 0.64, 0.15, 0.16, 0.34, 0xffffff, S.car, { faces: 'fbrlt' }); }
  else { skin(b, [[0.36, 0.62, 0.86, 0.1, 0.09], [0.1, 0.6, 0.92, 0.15, 0.13], [-0.14, 0.62, 0.8, 0.11, 0.09]], 0xffffff); skin(b, [[-0.42, 0.62, 0.76, 0.1, 0.1], [-0.86, 0.7, 0.86, 0.06, 0.08]], 0xffffff); }
  b.mark = 0;
  if (kind) b.box(0, 0.26, 0.04, 0.26, 0.34, 0.42, 0x5a5e62, S.car).beam([0.14, 0.24, 0.1], [0.14, 0.34, -0.8], 0.08, 0x9a9da0, S.car);
  b.box(0, 0.79, -0.42, 0.26, 0.1, 0.72, 0x141414).beam([-0.32, 1.02, 0.4], [0.32, 1.02, 0.4], 0.045, 0x2a2a2a).beam([0, 1, 0.44], [0, 0.3, 0.64], 0.06, 0x55585c).cyl(0, 0.86, 0.54, 0.09, 0.09, 0.14, 0xe8ecec, S.glass, 8).box(0, 0.72, -0.92, 0.12, 0.07, 0.04, 0x9c1212, S.glass);
  for (const s of [-1, 1]) b.beam([s * 0.24, 1.04, 0.42], [s * 0.3, 1.22, 0.36], 0.02, 0x2a2a2a).box(s * 0.31, 1.2, 0.36, 0.11, 0.08, 0.02, 0x8fa0a4, S.glass);
}

export function miniTruck(b: MeshBuilder): void {
  b.mark = 1; skin(b, [[2.05, 0.4, 1.02, 0.72, 0.74], [1.9, 0.34, 1.12, 0.8, 0.8], [0.75, 0.34, 1.14, 0.82, 0.82]], 0xffffff); cabin(b, 1.6, 1.12, 0.72, 0.76, 1.94, 0.42, 0.04, 0xffffff); b.mark = 0;
  b.box(0, 0.52, -0.72, 1.7, 0.1, 2.8, 0x2a2c2e, S.paint, { faces: 'fbrltu' });
  b.mark = 1; for (const s of [-1, 1]) b.box(s * 0.83, 0.62, -0.72, 0.05, 0.46, 2.8, 0xffffff, S.metal); b.box(0, 0.62, -2.1, 1.66, 0.46, 0.05, 0xffffff, S.metal); b.mark = 0;
  for (let i = 0; i < 5; i++) b.box(-0.4 + (i % 2) * 0.8, 0.62, 0.2 - i * 0.5, 0.7, 0.5 + (i % 3) * 0.14, 0.45, [0xa8763f, 0xb98a52, 0x9a6b35][i % 3]!);
  wheels(b, 0.72, [1.3, -1.4], 0.33);
}

/** Painted lorry with a high wooden body, the kind that brings produce to the market. */
export function lorry(b: MeshBuilder): void {
  b.mark = 1; b.box(0, 0.7, 3, 2.3, 1.05, 1.7, 0xffffff, S.car, { faces: 'fbrltu' }); b.mark = 0;
  cabin(b, 2.3, 1.75, 0.95, 2.2, 3.85, 0.12, 0, 0xe2b83a);
  b.box(0, 2.7, 3, 2.3, 0.42, 1.5, 0xe2b83a, S.car, { faces: 'fbrlt' }).box(0, 0.55, 3.88, 2.4, 0.3, 0.16, 0xd8d4c8, S.hazard);
  b.mark = 1; b.box(0, 1, -1.1, 2.4, 0.5, 5.8, 0xffffff, S.stripe, { faces: 'fbrl' }).box(0, 1.5, -1.1, 2.42, 0.95, 5.82, 0xffffff, S.wood, { faces: 'fbrl' }); b.mark = 0;
  b.box(0, 2.2, -1.1, 2.3, 0.1, 5.7, 0x7d6a44, S.thatch, { faces: 't' }).box(0, 0.7, -1, 1.2, 0.3, 6, 0x222222);
  for (const s of [-1, 1]) b.box(s * 0.86, 0.95, 3.87, 0.3, 0.22, 0.04, 0xe8ecec, S.glass).box(s * 1.32, 1.9, 3.7, 0.16, 0.36, 0.06, 0x1b1c1e).box(s * 1, 0.8, -4.02, 0.24, 0.2, 0.04, 0x9c1212, S.glass);
  wheels(b, 1.02, [3, -1.9, -3.1], 0.48, 0.3);
}
