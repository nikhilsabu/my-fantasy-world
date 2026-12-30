export interface V2 { x: number; z: number }

/** Centripetal-ish Catmull-Rom through the points, resampled at an even spacing. */
export function smoothLine(pts: readonly (readonly [number, number])[], step: number): V2[] {
  const raw: V2[] = [];
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const l0 = Math.max(1, Math.hypot(p1[0] - p0[0], p1[1] - p0[1])), l2 = Math.max(1, Math.hypot(p3[0] - p2[0], p3[1] - p2[1]));
    // Tangents scaled to the segment, so uneven control points do not overshoot.
    const m = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], la: number, lb: number, k: 0 | 1) =>
      len * (((b[k] - a[k]) / la) * lb + ((c[k] - b[k]) / lb) * la) / (la + lb);
    const m1 = i === 0 ? [p2[0] - p1[0], p2[1] - p1[1]] : [m(p0, p1, p2, l0, len, 0), m(p0, p1, p2, l0, len, 1)];
    const m2 = i === pts.length - 2 ? [p2[0] - p1[0], p2[1] - p1[1]] : [m(p1, p2, p3, len, l2, 0), m(p1, p2, p3, len, l2, 1)];
    const n = Math.max(2, Math.ceil(len / 2));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      const a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, e = t3 - t2;
      raw.push({ x: a * p1[0] + b * m1[0]! + c * p2[0] + e * m2[0]!, z: a * p1[1] + b * m1[1]! + c * p2[1] + e * m2[1]! });
    }
  }
  const last = at(pts.length - 1);
  raw.push({ x: last[0], z: last[1] });
  return resample(raw, step);
}

export function lengths(line: readonly V2[]): Float64Array {
  const s = new Float64Array(line.length);
  for (let i = 1; i < line.length; i++) s[i] = s[i - 1]! + Math.hypot(line[i]!.x - line[i - 1]!.x, line[i]!.z - line[i - 1]!.z);
  return s;
}

export function pointAt(line: readonly V2[], s: Float64Array, d: number): V2 & { dx: number; dz: number; i: number; t: number } {
  let lo = 0, hi = line.length - 2;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (s[m]! <= d) lo = m; else hi = m - 1; }
  const a = line[lo]!, b = line[lo + 1]!, len = s[lo + 1]! - s[lo]! || 1;
  const t = Math.max(0, Math.min(1, (d - s[lo]!) / len));
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, i: lo, t };
}

export function resample(line: readonly V2[], step: number): V2[] {
  const s = lengths(line), total = s[s.length - 1]!;
  const n = Math.max(1, Math.round(total / step));
  const out: V2[] = [];
  for (let i = 0; i <= n; i++) { const p = pointAt(line, s, (total * i) / n); out.push({ x: p.x, z: p.z }); }
  return out;
}

export function distToLine(line: readonly V2[], x: number, z: number): { d: number; i: number; t: number } {
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i]!, b = line[i + 1]!, ex = b.x - a.x, ez = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez || 1)));
    const d = Math.hypot(x - a.x - ex * t, z - a.z - ez * t);
    if (d < best) { best = d; bi = i; bt = t; }
  }
  return { d: best, i: bi, t: bt };
}
