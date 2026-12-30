import * as THREE from 'three';
import type { WeatherId } from '../stores/game';
import { lerp, smoothstep } from '../utils/noise';

/** Sky and light colours through the day at roughly 10 degrees north. */
interface Key { h: number; zen: string; hor: string; sun: string; si: number; amb: string; gnd: string; ai: number; exp: number }
const K: Key[] = [
  { h: 0, zen: '#070d1c', hor: '#141f33', sun: '#8fa8d8', si: 0.6, amb: '#566a96', gnd: '#5a4632', ai: 1.7, exp: 1.4 },
  { h: 5.4, zen: '#0f1c36', hor: '#3b3f58', sun: '#8fa8d8', si: 0.5, amb: '#5a6b95', gnd: '#5a4a3a', ai: 1.5, exp: 1.3 },
  { h: 6.15, zen: '#3a5c8c', hor: '#e8a27a', sun: '#ff9a58', si: 1.1, amb: '#8a9cc0', gnd: '#4d4034', ai: 0.9, exp: 1.1 },
  { h: 7.2, zen: '#3f78b4', hor: '#e5d2b4', sun: '#ffd2a0', si: 3.0, amb: '#b9c3cf', gnd: '#7d6a50', ai: 1.25, exp: 1 },
  { h: 10, zen: '#2f74bd', hor: '#c3d8e2', sun: '#fff0d8', si: 4.4, amb: '#c3d0dc', gnd: '#94815f', ai: 1.4, exp: 0.86 },
  { h: 14.5, zen: '#3b7cbc', hor: '#c9d8dd', sun: '#fff0d6', si: 4.4, amb: '#c3d0dc', gnd: '#94815f', ai: 1.4, exp: 0.86 },
  { h: 16.6, zen: '#4480b8', hor: '#d8d5c8', sun: '#ffd6a0', si: 4.3, amb: '#bfc8d2', gnd: '#8c7a60', ai: 1.4, exp: 0.9 },
  { h: 17.6, zen: '#446fa4', hor: '#efbf8a', sun: '#ffb468', si: 3.2, amb: '#aeb4c4', gnd: '#80624a', ai: 1.25, exp: 0.98 },
  { h: 18.35, zen: '#33487a', hor: '#e8875c', sun: '#ff7c42', si: 1, amb: '#7a86ae', gnd: '#453630', ai: 0.85, exp: 1.12 },
  { h: 19.1, zen: '#111d3c', hor: '#5c4a62', sun: '#8fa8d8', si: 0.45, amb: '#5d6c97', gnd: '#5a4836', ai: 1.5, exp: 1.3 },
  { h: 20, zen: '#070d1c', hor: '#17233a', sun: '#8fa8d8', si: 0.6, amb: '#566a96', gnd: '#5a4632', ai: 1.7, exp: 1.4 },
  { h: 24, zen: '#070d1c', hor: '#141f33', sun: '#8fa8d8', si: 0.6, amb: '#566a96', gnd: '#5a4632', ai: 1.7, exp: 1.4 },
];
export interface WeatherPreset { cloud: number; sun: number; fog: number; rain: number; wet: number; wind: number; grey: number; mist: number }
export const WEATHER: Record<WeatherId, WeatherPreset> = {
  sunny: { cloud: 0.34, sun: 1, fog: 1, rain: 0, wet: 0, wind: 0.35, grey: 0, mist: 0 },
  cloudy: { cloud: 0.8, sun: 0.34, fog: 1.12, rain: 0, wet: 0.08, wind: 0.55, grey: 0.5, mist: 0 },
  lightRain: { cloud: 0.94, sun: 0.16, fog: 1.45, rain: 0.35, wet: 0.72, wind: 0.6, grey: 0.72, mist: 0 },
  monsoon: { cloud: 1, sun: 0.05, fog: 2.4, rain: 1, wet: 1, wind: 1.5, grey: 0.95, mist: 0 },
  mist: { cloud: 0.55, sun: 0.5, fog: 3, rain: 0, wet: 0.35, wind: 0.12, grey: 0.3, mist: 1 },
};
export interface Air { zenith: THREE.Color; horizon: THREE.Color; sun: THREE.Color; sunI: number; amb: THREE.Color; gnd: THREE.Color; ambI: number; exposure: number; night: number; dir: THREE.Vector3; w: WeatherPreset }
export const makeAir = (): Air => ({ zenith: new THREE.Color(), horizon: new THREE.Color(), sun: new THREE.Color(), sunI: 1, amb: new THREE.Color(), gnd: new THREE.Color(), ambI: 1, exposure: 1, night: 0, dir: new THREE.Vector3(0, 1, 0), w: { ...WEATHER.sunny } });

const a = new THREE.Color(), grey = new THREE.Color();
export function updateAir(o: Air, hour: number, target: WeatherPreset, dt: number): void {
  const k = Math.min(1, dt * 0.8);
  for (const p of Object.keys(target) as (keyof WeatherPreset)[]) o.w[p] = lerp(o.w[p], target[p], k);
  const h = ((hour % 24) + 24) % 24; let i = 0; while (i < K.length - 2 && K[i + 1]!.h <= h) i++;
  const A = K[i]!, B = K[i + 1]!, t = (h - A.h) / (B.h - A.h), mix = (c: THREE.Color, p: 'zen' | 'hor' | 'sun' | 'amb' | 'gnd') => c.set(A[p]).lerp(a.set(B[p]), t);
  mix(o.zenith, 'zen'); mix(o.horizon, 'hor'); mix(o.sun, 'sun'); mix(o.amb, 'amb'); mix(o.gnd, 'gnd');
  const day = smoothstep(5.6, 7.2, h) * (1 - smoothstep(17.9, 19.1, h));
  grey.setRGB(0.42, 0.46, 0.5).multiplyScalar(0.06 + 0.94 * day);
  const g = o.w.grey; o.zenith.lerp(grey, g * 0.85); o.horizon.lerp(a.copy(grey).multiplyScalar(1.28), g * 0.85); o.amb.lerp(a.copy(grey).multiplyScalar(1.5), g * 0.6);
  if (o.w.mist > 0) o.horizon.lerp(a.setRGB(0.72, 0.74, 0.72).multiplyScalar(0.1 + 0.9 * day), o.w.mist * 0.6);
  o.sunI = lerp(A.si, B.si, t) * o.w.sun; o.ambI = lerp(A.ai, B.ai, t) * lerp(1, 1.15, g); o.exposure = lerp(A.exp, B.exp, t);
  o.night = Math.max(1 - smoothstep(5.8, 6.7, h) * (1 - smoothstep(17.9, 18.7, h)), o.w.rain * 0.5);
  // Sun by day, a high moon by night.
  const isDay = h > 5.85 && h < 18.75, f = isDay ? (h - 6) / 12.5 : ((h < 12 ? h + 24 : h) - 18.5) / 11.5, ang = Math.PI * Math.max(0.018, Math.min(0.982, f));
  o.dir.set(Math.cos(ang), Math.sin(ang) * (isDay ? 1 : 0.8), 0.34).normalize();
}
