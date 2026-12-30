import * as THREE from 'three';
import type { Plant } from './trees';
import { Rng } from '../utils/rng';

/** Plants are built from textured cards. UV quadrants match the foliage atlas. */
const Q = { frond: [0, 0.5], cluster: [0.5, 0.5], banana: [0, 0], solid: [0.5, 0] } as const;
type V = [number, number, number];

class Leaves {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; i: number[] = [];
  quad(a: V, b: V, c: V, d: V, q: keyof typeof Q, col: V, nor: V[], u0 = 0.01, u1 = 0.99, v0 = 0.01, v1 = 0.99): void {
    const k = this.p.length / 3, [ox, oy] = Q[q], U = (u: number, v: number) => this.uv.push(ox + u * 0.5, oy + v * 0.5);
    this.p.push(...a, ...b, ...c, ...d); for (const m of nor.length === 4 ? nor : [nor[0]!, nor[0]!, nor[0]!, nor[0]!]) this.n.push(...m);
    U(u0, v0); U(u1, v0); U(u1, v1); U(u0, v1); for (let j = 0; j < 4; j++) this.c.push(...col); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  trunk(path: V[], r: number[], sides: number, col: V): void {
    for (let s = 0; s < path.length - 1; s++) for (let i = 0; i < sides; i++) {
      const P = (k: number, j: number): V => { const a = (j / sides) * 6.28319; return [path[k]![0] + Math.cos(a) * r[k]!, path[k]![1], path[k]![2] + Math.sin(a) * r[k]!]; }, N = (j: number): V => { const a = (j / sides) * 6.28319; return [Math.cos(a), 0.1, Math.sin(a)]; };
      const sh = 0.82 + (s % 2) * 0.18; this.quad(P(s, i + 1), P(s, i), P(s + 1, i), P(s + 1, i + 1), 'solid', [col[0] * sh, col[1] * sh, col[2] * sh], [N(i + 1), N(i), N(i), N(i + 1)], 0.4, 0.6, 0.4, 0.6);
    }
  }
  geo(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
const norm = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

function frond(L: Leaves, o: V, yaw: number, up: number, len: number, w: number, segs: number, droop: number, q: 'frond' | 'banana', col: V): void {
  const cx = Math.cos(yaw), cz = Math.sin(yaw); let p = o, a = up;
  for (let s = 0; s < segs; s++) {
    const d = len / segs, nx: V = [p[0] + cx * Math.cos(a) * d, p[1] + Math.sin(a) * d, p[2] + cz * Math.cos(a) * d], n = norm([-cx * Math.sin(a) + cx * 0.35, Math.cos(a) + 0.35, -cz * Math.sin(a) + cz * 0.35]);
    // V-shaped cross section, so fronds catch light on both halves.
    const sag = q === 'frond' ? 0.32 : 0.12;
    for (const h of [-1, 1]) { const E = (r: V): V => [r[0] - cz * w * h, r[1] - w * sag, r[2] + cx * w * h]; if (h > 0) L.quad(p, nx, E(nx), E(p), q, col, [n], s / segs, (s + 1) / segs, 0.5, 0.99); else L.quad(p, nx, E(nx), E(p), q, col, [n], s / segs, (s + 1) / segs, 0.5, 0.01); }
    p = nx; a -= droop / segs;
  }
}

export function plantGeometry(kind: Plant, near: boolean): THREE.BufferGeometry {
  const L = new Leaves(), r = new Rng(kind.length * 991 + (near ? 1 : 2));
  if (kind === 'palm') {
    const H = 10.5, n = near ? 7 : 3, bend = 1.3, path: V[] = [], rad: number[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n; path.push([bend * t * t, H * t, 0.3 * Math.sin(t * 3)]); rad.push(0.24 - 0.11 * t + (i === 0 ? 0.1 : 0)); }
    L.trunk(path, rad, near ? 7 : 3, [0.5, 0.42, 0.33]);
    const top = path[n]!, N = near ? 19 : 8;
    for (let i = 0; i < N; i++) { const t = i / N, k = near ? 0.75 + 0.25 * r.next() : 1; frond(L, top, i * 2.39996, 1.05 - t * 1.25, near ? 4.6 * (0.85 + 0.2 * r.next()) : 4.9, near ? 1.15 : 1.7, near ? 4 : 2, 1.35 + t * 0.4, 'frond', i > N * 0.88 ? [1.05 * k, 0.82 * k, 0.5 * k] : [k, k, k]); }
    if (near) for (let i = 0; i < 6; i++) { const a = i * 1.05, c: V = [top[0] + Math.cos(a) * 0.3, top[1] - 0.28, top[2] + Math.sin(a) * 0.3]; L.trunk([[c[0], c[1] - 0.17, c[2]], [c[0], c[1], c[2]], [c[0], c[1] + 0.15, c[2]]], [0.05, 0.16, 0.05], 5, i % 2 ? [0.42, 0.46, 0.16] : [0.6, 0.44, 0.18]); }
  } else if (kind === 'broad') {
    L.trunk([[0, 0, 0], [0.15, 1.6, 0], [0.05, 3.4, 0.1]], [0.36, 0.26, 0.2], near ? 7 : 3, [0.4, 0.33, 0.27]);
    const C: V = [0, 5.9, 0], N = near ? 40 : 9;
    if (near) for (let i = 0; i < 5; i++) { const a = i * 1.256; L.trunk([[0.05, 3.1, 0.1], [Math.cos(a) * 1.7, 4.9 + (i % 2) * 0.7, Math.sin(a) * 1.7]], [0.15, 0.05], 4, [0.38, 0.31, 0.25]); }
    for (let i = 0; i < N; i++) {
      const y = 1 - (i + 0.5) / N * 1.75, q = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))), a = i * 2.39996, lump = 0.82 + 0.3 * r.next(), d: V = [Math.cos(a) * q, y, Math.sin(a) * q], c: V = [C[0] + d[0] * 2.7 * lump, C[1] + d[1] * 2.2 * lump, C[2] + d[2] * 2.7 * lump], s = near ? r.range(1.25, 1.85) : 2.7;
      // Cards tilt outward from the crown, with a random spin.
      const f = norm([d[0] + r.range(-0.5, 0.5), d[1] + 0.35 + r.range(-0.3, 0.3), d[2] + r.range(-0.5, 0.5)]), up: V = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const X = norm([up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]]), Y: V = [f[1] * X[2] - f[2] * X[1], f[2] * X[0] - f[0] * X[2], f[0] * X[1] - f[1] * X[0]];
      const P = (u: number, v: number): V => [c[0] + (X[0] * u + Y[0] * v) * s, c[1] + (X[1] * u + Y[1] * v) * s, c[2] + (X[2] * u + Y[2] * v) * s], pts: V[] = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], sh = 0.62 + 0.42 * (d[1] * 0.5 + 0.5);
      L.quad(pts[0]!, pts[1]!, pts[2]!, pts[3]!, 'cluster', [sh, sh, sh * 0.95], pts.map((p) => norm([p[0] - C[0], p[1] - C[1] + 1, p[2] - C[2]])));
    }
  } else if (kind === 'banana') {
    L.trunk([[0, 0, 0], [0.05, 1.9, 0]], [0.17, 0.1], near ? 6 : 3, [0.55, 0.62, 0.34]);
    const N = near ? 9 : 5; for (let i = 0; i < N; i++) frond(L, [0.05, 1.8, 0], i * 2.39996, 1.25 - (i / N) * 0.75, 2.2 + 0.4 * r.next(), 0.46, near ? 4 : 2, 1.5, 'banana', i > N * 0.8 ? [1.1, 0.95, 0.6] : [1, 1, 1]);
  } else {
    const N = near ? 9 : 3; for (let i = 0; i < N; i++) { const a = i * 2.39996, s = 0.75, R = near ? 0.35 : 0.05, c: V = [Math.cos(a) * R, 0.55 + 0.12 * (i % 3), Math.sin(a) * R], x = Math.cos(a + 1.3) * s, z = Math.sin(a + 1.3) * s, t = 0.25; L.quad([c[0] - x, c[1] - s, c[2] - z], [c[0] + x, c[1] - s, c[2] + z], [c[0] + x + z * t, c[1] + s * 0.85, c[2] + z - x * t], [c[0] - x + z * t, c[1] + s * 0.85, c[2] - z - x * t], 'cluster', [0.9, 0.95, 0.85], [[0, 1, 0]]); }
  }
  return L.geo();
}
