import { RIVER } from '../../config/masterplan';
import { WORLD } from '../../config/world';
import { clamp } from '../../utils/noise';
import { distToLine, lengths, smoothLine, type V2 } from '../../utils/spline';

export interface RiverField { line: V2[]; half: number[]; n: number; step: number; origin: number; sdf: Float32Array }

/** Signed distance to the river bank on an 8 m grid. Negative is water. */
export function buildRiver(): RiverField {
  const pts = RIVER.map((r) => r.p);
  const line = smoothLine(pts, 24);
  const ctrl = pts.map((p) => distToLine(line, p[0], p[1]));
  const s = lengths(line);
  const cs = ctrl.map((c) => s[c.i]! + c.t * (s[c.i + 1]! - s[c.i]!));
  const half = line.map((_, i) => {
    let k = 0;
    while (k < cs.length - 2 && cs[k + 1]! < s[i]!) k++;
    const t = clamp((s[i]! - cs[k]!) / (cs[k + 1]! - cs[k]!), 0, 1);
    const w = RIVER[k]!.w + (RIVER[k + 1]!.w - RIVER[k]!.w) * t;
    return (w / 2) * (1 + 0.09 * Math.sin(s[i]! / 90) + 0.05 * Math.sin(s[i]! / 37));
  });
  const step = 8, n = WORLD.size / step + 1, origin = -WORLD.half;
  const sdf = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = origin + i * step, z = origin + j * step;
    // Skip the exact distance far from the diagonal band the river occupies.
    const guess = Math.abs(z - (420 - x * 0.55));
    if (guess > 1500) { sdf[j * n + i] = 600; continue; }
    const q = distToLine(line, x, z);
    sdf[j * n + i] = q.d - (half[q.i]! + (half[q.i + 1]! - half[q.i]!) * q.t);
  }
  return { line, half, n, step, origin, sdf };
}

export function riverDist(r: RiverField, x: number, z: number): number {
  const fx = clamp((x - r.origin) / r.step, 0, r.n - 1.001), fz = clamp((z - r.origin) / r.step, 0, r.n - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * r.n + i;
  return (r.sdf[a]! * (1 - u) + r.sdf[a + 1]! * u) * (1 - v) + (r.sdf[a + r.n]! * (1 - u) + r.sdf[a + r.n + 1]! * u) * v;
}
