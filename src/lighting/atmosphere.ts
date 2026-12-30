import * as THREE from 'three';
import type { WeatherId } from '../stores/game';
import { lerp, smoothstep } from '../utils/noise';

/** Sky and light colours through the day at roughly 10 degrees north. */
interface Key { h: number; zen: string; hor: string; sun: string; si: number; amb: string; gnd: string; ai: number; exp: number }
const K: Key[] = [
  { h: 0, zen: '#070d1c', hor: '#141f33', sun: '#8fa8d8', si: 0.32, amb: '#33456b', gnd: '#1b1a1c', ai: 0.75, exp: 1.25 },
  { h: 5.4, zen: '#0f1c36', hor: '#3b3f58', sun: '#8fa8d8', si: 0.25, amb: '#43547c', gnd: '#25221f', ai: 0.8, exp: 1.2 },
  { h: 6.15, zen: '#3a5c8c', hor: '#e8a27a', sun: '#ff9a58', si: 1.1, amb: '#8a9cc0', gnd: '#4d4034', ai: 0.9, exp: 1.1 },
  { h: 7.2, zen: '#3f78b4', hor: '#e5d2b4', sun: '#ffd2a0', si: 2.6, amb: '#a4bbd8', gnd: '#6a5a44', ai: 1, exp: 1 },
  { h: 10, zen: '#2f74bd', hor: '#c3d8e2', sun: '#fff0d8', si: 3.6, amb: '#b2cbe4', gnd: '#7c6c52', ai: 1.1, exp: 0.92 },
  { h: 14.5, zen: '#2f72b8', hor: '#c6d6dc', sun: '#fff0d6', si: 3.6, amb: '#b2cbe4', gnd: '#7c6c52', ai: 1.1, exp: 0.92 },
  { h: 16.6, zen: '#3a76b2', hor: '#e2d3b6', sun: '#ffdca8', si: 3.1, amb: '#a9bfd8', gnd: '#74603f', ai: 1.02, exp: 0.98 },
  { h: 17.6, zen: '#446fa4', hor: '#efbf8a', sun: '#ffb468', si: 2.4, amb: '#9aaccb', gnd: '#6a5038', ai: 0.95, exp: 1.04 },
  { h: 18.35, zen: '#33487a', hor: '#e8875c', sun: '#ff7c42', si: 1, amb: '#7a86ae', gnd: '#453630', ai: 0.85, exp: 1.12 },
  { h: 19.1, zen: '#111d3c', hor: '#5c4a62', sun: '#8fa8d8', si: 0.22, amb: '#46557f', gnd: '#29231f', ai: 0.8, exp: 1.2 },
  { h: 20, zen: '#070d1c', hor: '#17233a', sun: '#8fa8d8', si: 0.32, amb: '#33456b', gnd: '#1b1a1c', ai: 0.75, exp: 1.25 },
  { h: 24, zen: '#070d1c', hor: '#141f33', sun: '#8fa8d8', si: 0.32, amb: '#33456b', gnd: '#1b1a1c', ai: 0.75, exp: 1.25 },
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
