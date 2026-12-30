import { hash2, hashString } from '../../utils/rng';
import { clamp, noise2, smoothstep } from '../../utils/noise';
import { SITES } from '../../config/masterplan';
import { districtAt } from './plan';

export type Cover = 'urban' | 'lawn' | 'grass' | 'paddy' | 'coconut' | 'rubber' | 'banana' | 'wetland';
export const PARCEL = { w: 118, d: 96 };

/** What grows or lies on a piece of open ground. Farm land is divided into parcels. */
export function coverAt(x: number, z: number, river: number, slope: number, seed: string): Cover {
  if (river < 26) return 'wetland';
  const s = SITES.find((q) => x > q.rect[0] && x < q.rect[2] && z > q.rect[1] && z < q.rect[3]);
  if (s) return s.kind === 'airport' || s.kind === 'park' || s.kind === 'stadium' || s.kind === 'university' ? 'lawn' : 'urban';
  const d = districtAt(x, z).id;
  if (d === 'agriculture' || d === 'village') {
    const sx = x + 14 * Math.sin(z / 70), sz = z + 12 * Math.sin(x / 84);
    const h = hash2(Math.floor(sx / PARCEL.w), Math.floor(sz / PARCEL.d), hashString(seed + ':farm'));
    if (d === 'village') return h < 0.3 ? 'paddy' : h < 0.72 ? 'coconut' : h < 0.88 ? 'banana' : 'grass';
    if (slope > 0.09) return h < 0.75 ? 'rubber' : 'grass';
    return h < 0.4 ? 'paddy' : h < 0.62 ? 'coconut' : h < 0.78 ? 'rubber' : h < 0.92 ? 'banana' : 'grass';
  }
  if (d === 'railway' || d === 'bus' || d === 'commercial' || d === 'industrial' || d === 'harbour' || d === 'shopping') return 'urban';
  return 'grass';
}

const mix = (a: number[], b: number[], t: number) => [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];
const C: Record<Cover | 'soil' | 'mud' | 'sand' | 'rock' | 'bed', number[]> = {
  urban: [126, 118, 82], lawn: [104, 138, 62], grass: [98, 128, 58], paddy: [122, 162, 58], coconut: [116, 122, 66], rubber: [88, 104, 54], banana: [102, 128, 56], wetland: [92, 116, 58],
  soil: [158, 92, 62], mud: [110, 92, 70], sand: [190, 170, 130], rock: [128, 122, 112], bed: [72, 82, 66],
};

export function groundColor(cover: Cover, x: number, z: number, river: number, slope: number, h: number): [number, number, number] {
  const n = noise2(x / 34, z / 34, 11), m = noise2(x / 9, z / 9, 12);
  let c = C[cover];
  if (cover === 'grass' || cover === 'coconut' || cover === 'urban' || cover === 'rubber') c = mix(c, C.soil, clamp(0.28 + n * 0.75, 0, 0.75));
  if (cover === 'urban') c = mix(c, C.grass, smoothstep(-0.25, 0.35, m + n * 0.4) * 0.85);
  if (cover === 'lawn') c = mix(c, C.grass, 0.5 + 0.5 * n);
  c = mix(c, C.rock, smoothstep(0.32, 0.6, slope));
  if (river < 14) c = mix(n > 0.1 ? C.sand : C.mud, c, smoothstep(2, 14, river));
  if (h < 0) c = mix(c, C.bed, clamp(-h / 1.6, 0, 1));
  const k = 1 + m * 0.09;
  return [clamp(c[0]! * k, 0, 255), clamp(c[1]! * k, 0, 255), clamp(c[2]! * k, 0, 255)];
}
