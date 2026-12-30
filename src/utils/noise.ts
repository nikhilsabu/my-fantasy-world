import { hash2 } from './rng';

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Seeded gradient noise in [-1, 1]. */
export function noise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const g = (cx: number, cy: number, dx: number, dy: number) => {
    const a = hash2(cx, cy, seed) * 6.283185307;
    return Math.cos(a) * dx + Math.sin(a) * dy;
  };
  const u = fade(fx), v = fade(fy);
  const a = g(ix, iy, fx, fy), b = g(ix + 1, iy, fx - 1, fy);
  const c = g(ix, iy + 1, fx, fy - 1), e = g(ix + 1, iy + 1, fx - 1, fy - 1);
  return 1.5 * (a + (b - a) * u + (c - a + (a - b - c + e) * u) * v);
}

export function fbm(x: number, y: number, seed: number, octaves: number): number {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < octaves; i++) { s += a * noise2(x * f, y * f, seed + i * 17); a *= 0.5; f *= 2.03; }
  return s;
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
