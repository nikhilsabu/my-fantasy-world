import * as THREE from 'three';
import { Rng } from './random';

export type Plant = 'palm' | 'areca' | 'mango' | 'jack' | 'banyan' | 'rubber' | 'bamboo' | 'banana' | 'bush' | 'flower' | 'grass' | 'paddy';

/** Plants are built from textured cards. Cells match the foliage atlas. */
const Q = { frond: [0, 0.5], cluster: [0.25, 0.5], banana: [0.5, 0.5], solid: [0.75, 0.5], fine: [0, 0], dense: [0.25, 0], bloom: [0.5, 0], blade: [0.75, 0] } as const;
type V = [number, number, number];

class Leaves {
  p: number[] = []; n: number[] = []; uv: number[] = []; c: number[] = []; i: number[] = [];
  quad(a: V, b: V, c: V, d: V, q: keyof typeof Q, col: V, nor: V[], u0 = 0.01, u1 = 0.99, v0 = 0.01, v1 = 0.99): void {
    const k = this.p.length / 3, [ox, oy] = Q[q], U = (u: number, v: number) => this.uv.push(ox + u * 0.25, oy + v * 0.5);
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

/** Rounded crown of outward-facing leaf cards around a centre. */
function crown(L: Leaves, r: Rng, C: V, R: V, N: number, size: [number, number], q: 'cluster' | 'dense' | 'fine' | 'bloom', tone: V, low = 1.75, lump = 0.3): void {
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * low, k = Math.sqrt(Math.max(0, 1 - Math.min(1, y * y))), a = i * 2.39996, u = 1 - lump * 0.6 + lump * r.next(), d: V = [Math.cos(a) * k, y, Math.sin(a) * k], c: V = [C[0] + d[0] * R[0] * u, C[1] + d[1] * R[1] * u, C[2] + d[2] * R[2] * u], s = r.range(...size);
    const f = norm([d[0] + r.range(-0.5, 0.5), d[1] + 0.35 + r.range(-0.3, 0.3), d[2] + r.range(-0.5, 0.5)]), up: V = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const X = norm([up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]]), Y: V = [f[1] * X[2] - f[2] * X[1], f[2] * X[0] - f[0] * X[2], f[0] * X[1] - f[1] * X[0]];
    const P = (m: number, v: number): V => [c[0] + (X[0] * m + Y[0] * v) * s, c[1] + (X[1] * m + Y[1] * v) * s, c[2] + (X[2] * m + Y[2] * v) * s], pts: V[] = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], sh = 0.6 + 0.44 * (d[1] * 0.5 + 0.5);
    L.quad(pts[0]!, pts[1]!, pts[2]!, pts[3]!, q, [tone[0] * sh, tone[1] * sh, tone[2] * sh], pts.map((p) => norm([p[0] - C[0], p[1] - C[1] + 1, p[2] - C[2]])));
  }
}
/** Crossed upright cards for grass, paddy and low plants. */
function tuft(L: Leaves, n: number, w: number, h: number, q: 'blade' | 'fine' | 'bloom', tone: V, lean = 0.2): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * 3.1416 + 0.3, x = Math.cos(a) * w, z = Math.sin(a) * w, lx = -Math.sin(a) * lean * h * (i % 2 ? 1 : -1), lz = Math.cos(a) * lean * h * (i % 2 ? 1 : -1); L.quad([-x, 0, -z], [x, 0, z], [x + lx, h, z + lz], [-x + lx, h, -z + lz], q, tone, [[0, 1, 0]]); }
}
type Tree = { H: number; bend: number; r: number; C: V; R: V; q: 'cluster' | 'dense' | 'fine'; n: number; size: [number, number]; tone: V; bark: V; limbs: number };
const TREES: Partial<Record<Plant, Tree>> = {
  mango: { H: 3.4, bend: 0.15, r: 0.34, C: [0, 5.7, 0], R: [3.1, 2.4, 3.1], q: 'dense', n: 46, size: [1.2, 1.8], tone: [1.05, 1.08, 0.95], bark: [0.4, 0.33, 0.27], limbs: 5 },
  jack: { H: 4.4, bend: 0.1, r: 0.36, C: [0, 7.4, 0], R: [2.5, 3.1, 2.5], q: 'dense', n: 44, size: [1.15, 1.7], tone: [0.95, 1.1, 0.85], bark: [0.46, 0.38, 0.3], limbs: 4 },
  banyan: { H: 4, bend: 0.2, r: 0.95, C: [0, 7.6, 0], R: [6.6, 3.2, 6.6], q: 'cluster', n: 96, size: [1.7, 2.5], tone: [0.86, 0.95, 0.8], bark: [0.47, 0.42, 0.36], limbs: 8 },
  rubber: { H: 7.4, bend: 0.25, r: 0.17, C: [0.2, 9.4, 0], R: [2, 2.9, 2], q: 'cluster', n: 30, size: [1.05, 1.5], tone: [0.95, 1.06, 0.8], bark: [0.6, 0.55, 0.47], limbs: 3 },
};

/** Level 0 is seen close up, 1 across the street, 2 in the distance. */
export function plantGeometry(kind: Plant, level: 0 | 1 | 2): THREE.BufferGeometry {
  const L = new Leaves(), r = new Rng(kind.length * 991 + kind.charCodeAt(0) + (level ? 2 : 1)), near = level === 0, t = TREES[kind];
  if (t) {
    const path: V[] = near ? [[0, 0, 0], [t.bend * 0.5, t.H * 0.45, 0], [t.bend, t.H, 0.1]] : [[0, 0, 0], [t.bend, t.H, 0.1]];
    L.trunk(path, near ? [t.r * 1.35, t.r * 0.85, t.r * 0.66] : [t.r * 1.1, t.r * 0.7], near ? 8 : level === 1 ? 4 : 3, t.bark);
    if (near) for (let i = 0; i < t.limbs; i++) { const a = (i / t.limbs) * 6.283; L.trunk([[t.bend, t.H * 0.9, 0.1], [Math.cos(a) * t.R[0] * 0.62, t.C[1] - t.R[1] * 0.2 + (i % 2) * 0.7, Math.sin(a) * t.R[2] * 0.62]], [t.r * 0.42, 0.05], 4, [t.bark[0] * 0.9, t.bark[1] * 0.9, t.bark[2] * 0.9]); }
    if (kind === 'banyan' && level < 2) for (let i = 0; i < (near ? 13 : 5); i++) { const a = i * 2.4, R = 1.4 + (i % 4) * 1.05; L.trunk([[Math.cos(a) * R, 0, Math.sin(a) * R], [Math.cos(a) * R * 0.92, t.C[1] - 1.4, Math.sin(a) * R * 0.92]], [0.07 + (i % 3) * 0.05, 0.05], near ? 4 : 3, [0.5, 0.44, 0.36]); }
    if (kind === 'jack' && near) for (let i = 0; i < 5; i++) { const a = i * 1.9, y = 1.5 + i * 0.55, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5; L.trunk([[x, y - 0.34, z], [x, y, z], [x, y + 0.3, z]], [0.06, 0.2, 0.06], 6, [0.55, 0.58, 0.22]); }
    const n = near ? t.n : level === 1 ? Math.round(t.n * 0.32) : kind === 'banyan' ? 14 : 8, k = near ? 1 : level === 1 ? 1.5 : 2;
    // Several overlapping boughs of different height give a broken, natural outline instead of a ball.
    const boughs = level === 2 ? 2 : t.limbs, sh = new Rng(kind.length * 77 + 5);
    for (let i = 0; i < boughs; i++) { const a = (i / boughs) * 6.283 + sh.range(-0.35, 0.35), out = i === 0 && level < 2 ? 0.12 : sh.range(0.42, 0.62), y = i === 0 && level < 2 ? 0.42 : sh.range(-0.34, 0.22), m = level === 2 ? 0.8 : sh.range(0.54, 0.72); crown(L, r, [t.C[0] + Math.cos(a) * t.R[0] * out, t.C[1] + y * t.R[1], t.C[2] + Math.sin(a) * t.R[2] * out], [t.R[0] * m, t.R[1] * m * 0.9, t.R[2] * m], Math.max(level === 2 ? 5 : 4, Math.round((n * 1.15) / boughs)), [t.size[0] * k * 0.85, t.size[1] * k * 0.92], t.q, [t.tone[0] * (0.9 + 0.2 * sh.next()), t.tone[1] * (0.9 + 0.18 * sh.next()), t.tone[2]], 1.6, 0.45); }
  } else if (kind === 'palm' || kind === 'areca') {
    const A = kind === 'areca', H = A ? 7.4 : 10.5, n = near ? 7 : level === 1 ? 3 : 2, bend = A ? 0.12 : 1.3, path: V[] = [], rad: number[] = [];
    for (let i = 0; i <= n; i++) { const q = i / n; path.push([bend * q * q, H * q, (A ? 0.05 : 0.3) * Math.sin(q * 3)]); rad.push(A ? 0.085 - 0.02 * q : 0.24 - 0.11 * q + (i === 0 ? 0.1 : 0)); }
    L.trunk(path, rad, near ? 7 : 3, A ? [0.62, 0.62, 0.54] : [0.5, 0.42, 0.33]);
    let top = path[n]!; if (A) { L.trunk([top, [top[0], top[1] + 0.9, top[2]]], [0.1, 0.07], near ? 7 : 3, [0.42, 0.56, 0.24]); top = [top[0], top[1] + 0.85, top[2]]; }
    const N = A ? (near ? 9 : 6) : near ? 19 : level === 1 ? 11 : 7;
    for (let i = 0; i < N; i++) { const q = i / N, k = near ? 0.75 + 0.25 * r.next() : 1; if (A) frond(L, top, i * 2.39996, 1.2 - q * 0.8, 1.9 * (0.9 + 0.2 * r.next()), 0.52, near ? 4 : 2, 1.6, 'frond', [0.95 * k, 1.08 * k, k]); else frond(L, top, i * 2.39996, 1.05 - q * 1.25, near ? 4.6 * (0.85 + 0.2 * r.next()) : 4.9, near ? 1.15 : level === 1 ? 1.5 : 1.8, near ? 4 : 2, 1.35 + q * 0.4, 'frond', i > N * 0.88 ? [1.05 * k, 0.82 * k, 0.5 * k] : [k, k, k]); }
    if (near) for (let i = 0; i < (A ? 8 : 7); i++) { const a = i * 0.95, R = A ? 0.16 : 0.3, c: V = [top[0] + Math.cos(a) * R, top[1] - (A ? 0.95 + (i % 3) * 0.12 : 0.28 + (i % 2) * 0.12), top[2] + Math.sin(a) * R], s = A ? 0.38 : 1; L.trunk([[c[0], c[1] - 0.17 * s, c[2]], [c[0], c[1], c[2]], [c[0], c[1] + 0.15 * s, c[2]]], [0.05 * s, 0.16 * s, 0.05 * s], 5, i % 2 ? [0.42, 0.46, 0.16] : [0.66, 0.42, 0.15]); }
  } else if (kind === 'bamboo') {
    const N = near ? 13 : 5; for (let i = 0; i < N; i++) { const a = i * 2.4, R = 0.2 + (i % 4) * 0.2, H = 6 + r.next() * 3, o = 1.1 + r.next() * 1.4, path: V[] = [0, 0.4, 0.75, 1].slice(0, near ? 4 : 4).map((q): V => [Math.cos(a) * (R + o * q * q), H * q * (1 - q * 0.08), Math.sin(a) * (R + o * q * q)]); L.trunk(near ? path : [path[0]!, path[2]!], near ? [0.05, 0.045, 0.03, 0.012] : [0.06, 0.03], near ? 5 : 3, i % 3 ? [0.52, 0.6, 0.26] : [0.7, 0.64, 0.32]); }
    crown(L, r, [0, 6, 0], [2, 2.6, 2], near ? 34 : 10, near ? [0.8, 1.25] : [1.6, 2.1], 'fine', [0.98, 1.08, 0.8], 1.8, 0.5);
  } else if (kind === 'banana') {
    const stems = near ? 2 : 1; for (let k = 0; k < stems; k++) { const x = k * 0.75, z = k * 0.4, h = 1.9 - k * 0.6; L.trunk([[x, 0, z], [x + 0.05, h, z]], [0.17 - k * 0.04, 0.1], near ? 6 : 3, [0.55, 0.62, 0.34]); const N = (near ? 9 : 5) - k * 3; for (let i = 0; i < N; i++) frond(L, [x + 0.05, h - 0.1, z], i * 2.39996 + k, 1.25 - (i / N) * 0.75, (2.2 + 0.4 * r.next()) * (1 - k * 0.25), 0.46, near ? 4 : 2, 1.5, 'banana', i > N * 0.8 ? [1.1, 0.95, 0.6] : [1, 1, 1]); }
    if (near) L.trunk([[0.4, 1.75, 0.2], [0.62, 1.3, 0.3], [0.62, 0.95, 0.3]], [0.03, 0.17, 0.09], 6, [0.6, 0.66, 0.24]);
  } else if (kind === 'bush' || kind === 'flower') {
    const q = kind === 'flower' ? 'bloom' : 'cluster'; crown(L, r, [0, 0.5, 0], [0.55, 0.5, 0.55], near ? 13 : 5, near ? [0.42, 0.6] : [0.7, 0.9], q, kind === 'flower' ? [1, 1, 1] : [0.95, 1, 0.88], 1.4, 0.4);
  } else if (kind === 'grass') tuft(L, near ? 3 : 2, 0.42, 0.5, 'blade', [0.66, 0.74, 0.52], 0.24);
  else tuft(L, near ? 3 : 2, 0.62, 0.66, 'blade', [0.86, 1, 0.5], 0.1);
  return L.geo();
}
