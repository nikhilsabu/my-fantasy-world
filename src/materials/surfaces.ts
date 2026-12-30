import * as THREE from 'three';
import { Rng } from '../utils/rng';

/**
 * Surface detail for the shaders: one 256 px layer per material, made at
 * start-up. rg holds the surface normal, b albedo variation, a roughness.
 */
export const LAYERS = ['asphalt', 'concrete', 'plaster', 'brick', 'laterite', 'stone', 'wood', 'grass', 'soil', 'rust', 'terracotta', 'bark'] as const;
export type Layer = (typeof LAYERS)[number];
/** Metres covered by one repeat of each layer. */
export const REPEAT: Record<Layer, number> = { asphalt: 1.3, concrete: 3.6, plaster: 3.2, brick: 1.84, laterite: 2.6, stone: 2.4, wood: 1.4, grass: 1.8, soil: 1.9, rust: 2.2, terracotta: 1.96, bark: 1.2 };
const N = 256;

/** Tiling value noise with a chosen number of cells across the layer. */
function field(rng: Rng, cells: number, cellsY = cells): (x: number, y: number) => number {
  const g = Float32Array.from({ length: cells * cellsY }, () => rng.next());
  return (x, y) => {
    const fx = (x / N) * cells, fy = (y / N) * cellsY, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    const q = (a: number, b: number) => g[(((b % cellsY) + cellsY) % cellsY) * cells + (((a % cells) + cells) % cells)]!;
    return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t;
  };
}
/** Distance to the nearest of a set of wrapped points: gravel, chips and pits. */
function cells(rng: Rng, n: number): (x: number, y: number) => [number, number] {
  const s = N / n, px = Float32Array.from({ length: n * n }, () => rng.next()), py = Float32Array.from({ length: n * n }, () => rng.next());
  return (x, y) => { const i = Math.floor(x / s), j = Math.floor(y / s); let d = 9, id = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = (((j + b) % n + n) % n) * n + (((i + a) % n) + n) % n, e = Math.hypot(i + a + px[k]! - x / s, j + b + py[k]! - y / s); if (e < d) { d = e; id = k; } } return [d, px[id]!]; };
}
/** Courses of blocks: returns mortar distance (0 in the joint) and a per-block value. */
function blocks(rng: Rng, cols: number, rows: number, joint: number, wobble = 0): (x: number, y: number) => [number, number] {
  const v = Float32Array.from({ length: cols * rows }, () => rng.next()), n = field(rng, 24);
  return (x, y) => { const w = (n(x, y) - 0.5) * wobble, r = Math.floor(((y + w + N) % N) / (N / rows)), X = ((x + w + (r % 2 ? N / cols / 2 : 0)) % N + N) % N, c = Math.floor(X / (N / cols)), dx = Math.min(X % (N / cols), N / cols - (X % (N / cols))), ym = ((y + w + N) % N) % (N / rows), dy = Math.min(ym, N / rows - ym); return [Math.min(1, Math.min(dx, dy) / joint), v[r * cols + c]!]; };
}

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type Texel = [height: number, albedo: number, rough: number];

function layer(kind: Layer, rng: Rng): (x: number, y: number) => Texel {
  const a = field(rng, 4), b = field(rng, 11), c = field(rng, 37), d = field(rng, 90);
  const soft = (x: number, y: number) => a(x, y) * 0.5 + b(x, y) * 0.32 + c(x, y) * 0.18;
  switch (kind) {
    case 'asphalt': { const g = cells(rng, 56), p = cells(rng, 20); return (x, y) => { const [q, id] = g(x, y), chip = smooth(0.75, 0.2, q), pit = smooth(0.22, 0.05, p(x, y)[0]); return [chip * 0.7 - pit * 0.6 + c(x, y) * 0.3, 0.36 + chip * (0.12 + id * 0.28) + soft(x, y) * 0.22 - pit * 0.2, 0.86 - chip * 0.14]; }; }
    case 'concrete': { const p = cells(rng, 18); return (x, y) => { const pit = smooth(0.16, 0.04, p(x, y)[0]), s = soft(x, y); return [s * 0.5 + d(x, y) * 0.14 - pit * 0.12, 0.36 + s * 0.3 - pit * 0.05, 0.8 + d(x, y) * 0.14]; }; }
    case 'plaster': return (x, y) => { const s = soft(x, y), crack = smooth(0.005, 0, Math.abs(a(x, y) * 0.6 + b(x, y) * 0.4 - 0.5)) * smooth(0.45, 0.6, a(y, x)); return [s * 0.45 + d(x, y) * 0.22 - crack * 0.06, 0.42 + s * 0.16 + d(x, y) * 0.05 - crack * 0.07, 0.84 + d(x, y) * 0.1]; };
    case 'brick': { const q = blocks(rng, 8, 24, 1.6, 2); return (x, y) => { const [j, id] = q(x, y), m = smooth(0.3, 1, j); return [m * 0.9 + c(x, y) * 0.25, (0.2 + id * 0.36 + c(x, y) * 0.14) * m + 0.58 * (1 - m), 0.86]; }; }
    case 'laterite': { const q = blocks(rng, 6, 12, 2.6, 4), p = cells(rng, 34); return (x, y) => { const [j, id] = q(x, y), m = smooth(0.2, 1, j), pit = smooth(0.42, 0.12, p(x, y)[0]); return [m * 0.7 - pit * 0.6 * m, (0.3 + id * 0.24 + c(x, y) * 0.2 - pit * 0.22) * m + 0.16 * (1 - m), 0.94]; }; }
    case 'stone': { const q = blocks(rng, 4, 8, 2, 1.4); return (x, y) => { const [j, id] = q(x, y), m = smooth(0.15, 1, j); return [m * 0.7 + c(x, y) * 0.16 + d(x, y) * 0.12, (0.32 + id * 0.26 + b(x, y) * 0.12) * m + 0.16 * (1 - m), 0.72 + d(x, y) * 0.16]; }; }
    case 'wood': { const g = field(rng, 60, 4), k = field(rng, 5, 2); return (x, y) => { const plank = Math.floor(x / 42.7), e = Math.min(x % 42.7, 42.7 - (x % 42.7)), j = smooth(0, 1.6, e), gr = g(x + k(x, y) * 26, y); return [j * 0.7 + gr * 0.3, (0.24 + gr * 0.36 + ((plank * 37) % 7) * 0.025) * j, 0.62 + gr * 0.2]; }; }
    case 'grass': { const g = field(rng, 100, 40), h = field(rng, 64, 128); return (x, y) => { const q = g(x, y) * 0.55 + h(x, y) * 0.45; return [q, 0.2 + q * 0.48 + b(x, y) * 0.16, 0.95]; }; }
    case 'soil': { const g = cells(rng, 30); return (x, y) => { const st = smooth(0.34, 0.1, g(x, y)[0]) * smooth(0.55, 0.75, g(x, y)[1]); return [soft(x, y) * 0.6 + st * 0.7 + d(x, y) * 0.16, 0.32 + soft(x, y) * 0.3 + st * 0.12 + d(x, y) * 0.08, 0.94]; }; }
    case 'rust': return (x, y) => { const s = soft(x, y), r = smooth(0.42, 0.62, s); return [d(x, y) * 0.3 * r + r * 0.3, 0.52 - r * 0.24 + d(x, y) * 0.1, 0.44 + r * 0.44]; };
    case 'terracotta': return (x, y) => { const s = soft(x, y); return [s * 0.4 + d(x, y) * 0.2, 0.34 + s * 0.3 + d(x, y) * 0.08, 0.82]; };
    case 'bark': { const g = field(rng, 40, 8); return (x, y) => { const q = g(x, y); return [q * 0.9 + d(x, y) * 0.2, 0.2 + q * 0.5, 0.93]; }; }
  }
}

export function surfaceArray(): THREE.DataArrayTexture {
  const data = new Uint8Array(N * N * 4 * LAYERS.length), h = new Float32Array(N * N);
  LAYERS.forEach((kind, l) => {
    const f = layer(kind, new Rng(9000 + l * 37)), o = l * N * N * 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = f(x, y), k = y * N + x; h[k] = t[0]; data[o + k * 4 + 2] = Math.max(0, Math.min(255, t[1] * 255)); data[o + k * 4 + 3] = Math.max(0, Math.min(255, t[2] * 255)); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = o + (y * N + x) * 4, X = (h[y * N + ((x + 1) % N)]! - h[y * N + ((x + N - 1) % N)]!), Y = (h[((y + 1) % N) * N + x]! - h[((y + N - 1) % N) * N + x]!); data[k] = Math.max(0, Math.min(255, 128 - X * 200)); data[k + 1] = Math.max(0, Math.min(255, 128 - Y * 200)); }
  });
  const t = new THREE.DataArrayTexture(data, N, N, LAYERS.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
