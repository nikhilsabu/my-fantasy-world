import { smoothstep } from '../../utils/noise';
import { lengths, pointAt, type V2 } from '../../utils/spline';
import { MeshBuilder, S, type V3 } from '../../world/generation/MeshBuilder';

/** Heights above the ground line. */
export const RAIL = { bed: 0.55, top: 0.78, platform: 1.62, wire: 6.3 };
export interface TrackCtx { b: MeshBuilder; lod: 0 | 1 | 2; smooth(x: number, z: number): number; river(x: number, z: number): number; inChunk(x: number, z: number): boolean }

/** Track centres beside the platforms of Muvattupuzha Central. The two main lines run at 61.5 and 66.5. */
export const STATION = { loops: [{ x: 42.6, join: 61.5 }, { x: 47.4, join: 61.5 }, { x: 80.7, join: 66.5 }, { x: 86.2, join: 66.5 }], straight: 292, ends: 415 };

let tracks: V2[][] | null = null;
export function allTracks(rail: V2[]): V2[][] {
  if (tracks) return tracks;
  const off = (o: number) => rail.map((p, i) => {
    const a = rail[Math.max(0, i - 1)]!, b = rail[Math.min(rail.length - 1, i + 1)]!, l = Math.hypot(b.x - a.x, b.z - a.z);
    // Heading south, so the left-hand (east) line is +o.
    return { x: p.x + ((b.z - a.z) / l) * o, z: p.z - ((b.x - a.x) / l) * o };
  });
  const loops = STATION.loops.map((L) => {
    const out: V2[] = [];
    for (let z = -STATION.ends; z <= STATION.ends; z += 6) { const t = smoothstep(STATION.straight, STATION.ends, Math.abs(z)); out.push({ x: L.x + (L.join - L.x) * t, z }); }
    return out;
  });
  tracks = [off(-2.5), off(2.5), ...loops];
  return tracks;
}

export function buildRail(c: TrackCtx, rail: V2[]): void {
  const { b, lod } = c;
  const side = (p: V2, q: V2) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return { rx: -(q.z - p.z) / l, rz: (q.x - p.x) / l, l }; };
  // Ballast bed for the double line.
  for (let i = 0; i < rail.length - 1; i++) {
    const p = rail[i]!, q = rail[i + 1]!, mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    if (!c.inChunk(mx, mz)) continue;
    const n0 = side(rail[Math.max(0, i - 1)]!, q), n1 = side(p, rail[Math.min(rail.length - 1, i + 2)]!), y0 = c.smooth(p.x, p.z), y1 = c.smooth(q.x, q.z), wet = c.river(mx, mz) < 9;
    const P = (o: number, u: number): V3 => [p.x + n0.rx * o, y0 + u, p.z + n0.rz * o], Q = (o: number, u: number): V3 => [q.x + n1.rx * o, y1 + u, q.z + n1.rz * o];
    b.quad(P(-4.8, RAIL.bed), P(4.8, RAIL.bed), Q(4.8, RAIL.bed), Q(-4.8, RAIL.bed), 0x8a8178, S.ballast);
    if (wet) {
      // Plate-girder bridge.
      for (const s of [-1, 1]) {
        const A = P(s * 5, -1.7), B = Q(s * 5, -1.7), C = Q(s * 5, 1.5), D = P(s * 5, 1.5);
        b.quad(A, B, C, D, 0x7b3a2e, S.stripe).quad(B, A, D, C, 0x7b3a2e, S.stripe);
        if (lod === 0) { b.push((A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2, Math.atan2(q.x - p.x, q.z - p.z)).solid(0, y0, 0, 0.3, 1.8, n0.l).pop(); }
      }
      b.quad(P(5, -1.2), P(-5, -1.2), Q(-5, -1.2), Q(5, -1.2), 0x55433a);
      if (i % 4 === 0) b.push(p.x, 0, p.z, Math.atan2(q.x - p.x, q.z - p.z)).box(0, -5.5, 0, 10.5, y0 + 3.8, 2.6, 0x9a7f66, S.stripe, { faces: 'fbrlt' }).pop();
    } else for (const s of [-1, 1]) {
      const A = P(s * 7, -0.6), B = Q(s * 7, -0.6), C = Q(s * 4.8, RAIL.bed), D = P(s * 4.8, RAIL.bed);
      if (s > 0) b.quad(A, B, C, D, 0x857b70, S.ballast); else b.quad(B, A, D, C, 0x857b70, S.ballast);
    }
    if (lod === 0) b.push(mx, 0, mz, Math.atan2(q.x - p.x, q.z - p.z)).solid(0, Math.min(y0, y1) - 1, 0, 9.6, 1 + RAIL.bed + Math.abs(y1 - y0) / 2, n0.l + 0.2).pop();
  }
  if (c.lod === 2) return;
  for (const [ti, t] of allTracks(rail).entries()) {
    const s = lengths(t), total = s[s.length - 1]!;
    for (let i = 0; i < t.length - 1; i++) {
      const p = t[i]!, q = t[i + 1]!;
      if (!c.inChunk((p.x + q.x) / 2, (p.z + q.z) / 2)) continue;
      const n0 = side(t[Math.max(0, i - 1)]!, q), n1 = side(p, t[Math.min(t.length - 1, i + 2)]!), y0 = c.smooth(p.x, p.z), y1 = c.smooth(q.x, q.z);
      for (const g of [-0.84, 0.84]) {
        const A: V3 = [p.x + n0.rx * g, y0 + RAIL.top - 0.07, p.z + n0.rz * g], B: V3 = [q.x + n1.rx * g, y1 + RAIL.top - 0.07, q.z + n1.rz * g];
        b.beam(A, B, 0.14, 0x8d7a68, S.car);
      }
      if (ti > 1 && lod < 2) b.quad([p.x + n0.rx * -1.9, y0 + RAIL.bed - 0.02, p.z + n0.rz * -1.9], [p.x + n0.rx * 1.9, y0 + RAIL.bed - 0.02, p.z + n0.rz * 1.9], [q.x + n1.rx * 1.9, y1 + RAIL.bed - 0.02, q.z + n1.rz * 1.9], [q.x + n1.rx * -1.9, y1 + RAIL.bed - 0.02, q.z + n1.rz * -1.9], 0x8a8178, S.ballast);
    }
    if (lod === 0) for (let d = 0; d < total; d += 0.75) {
      const p = pointAt(t, s, d);
      if (!c.inChunk(p.x, p.z)) continue;
      b.push(p.x, c.smooth(p.x, p.z) + RAIL.bed, p.z, Math.atan2(p.dx, p.dz)).box(0, 0, 0, 2.7, 0.1, 0.25, 0xa7a196, S.paint, { faces: 'fbt' }).pop();
    }
    // Overhead line equipment: masts on the open line, contact and catenary wires everywhere.
    const main = ti < 2, sg = ti === 0 ? 1 : -1;
    for (let d = 20; d < total - 50; d += 48) {
      const p = pointAt(t, s, d), q = pointAt(t, s, d + 48), y = c.smooth(p.x, p.z), y2 = c.smooth(q.x, q.z);
      if (!c.inChunk(p.x, p.z)) continue;
      const rx = -p.dz * sg, rz = p.dx * sg;
      if (main && Math.abs(p.z) > 330) {
        b.push(p.x + rx * 2.9, y - 0.4, p.z + rz * 2.9, Math.atan2(-rx, -rz));
        b.box(0, 0, 0, 0.26, 8.6, 0.3, 0x9aa0a4, S.stripe, { faces: 'fbrlt' }).solid(0, 0, 0, 0.4, 5, 0.4).beam([0, 7.9, 0], [0, 8.1, 3], 0.07, 0x7a8084).beam([0, 6.9, 0], [0, 8.1, 2.6], 0.06, 0x7a8084).box(0, 7.8, 0.35, 0.16, 0.24, 0.4, 0x7a3a2a);
        b.pop();
      }
      const w = y + RAIL.wire, w2 = y2 + RAIL.wire;
      b.beam([p.x, w, p.z], [q.x, w2, q.z], 0.035, 0x2a2420);
      let a: V3 = [p.x, w + 1.3, p.z];
      for (let g = 1; g <= 4; g++) { const f = g / 4, m: V3 = [p.x + (q.x - p.x) * f, w + (w2 - w) * f + 1.3 - 3.2 * f * (1 - f), p.z + (q.z - p.z) * f]; b.beam(a, m, 0.035, 0x2a2420); if (lod === 0 && g < 4) b.beam([m[0], m[1], m[2]], [m[0], w + (w2 - w) * f, m[2] + 0.02], 0.02, 0x2a2420); a = m; }
    }
  }
}
