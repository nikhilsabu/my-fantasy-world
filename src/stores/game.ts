import { create } from 'zustand';
import type { Quality } from '../config/world';

export type ViewMode = 'first' | 'third' | 'fly' | 'drone' | 'cinema';
/** Views that leave the character behind. */
export const isAirView = (v: ViewMode) => v === 'fly' || v === 'drone' || v === 'cinema';
export type WeatherId = 'sunny' | 'cloudy' | 'lightRain' | 'monsoon' | 'mist';
export const VIEW_LABEL: Record<ViewMode, string> = { first: 'First person', third: 'Third person', fly: 'Free camera', drone: 'Drone', cinema: 'Cinematic camera' };
export const TIMES = [
  { h: 6.35, label: 'Sunrise' }, { h: 9.5, label: 'Morning' }, { h: 14.5, label: 'Afternoon' }, { h: 17.35, label: 'Golden hour' }, { h: 18.35, label: 'Sunset' }, { h: 21, label: 'Night' },
] as const;
export const WEATHERS: { id: WeatherId; label: string }[] = [
  { id: 'sunny', label: 'Sunny' }, { id: 'cloudy', label: 'Cloudy' }, { id: 'lightRain', label: 'Light rain' }, { id: 'monsoon', label: 'Monsoon' }, { id: 'mist', label: 'Morning mist' },
];
export interface Stats { fps: number; calls: number; tris: number; units: number; queue: number; geometries: number; textures: number; heapMB: number; buildings: number; instances: number; scale: number }

const saved = (() => { try { return JSON.parse(localStorage.getItem('nila-settings') ?? '{}') as { quality?: Quality; showFps?: boolean; sensitivity?: number; runClock?: boolean; stepMotion?: boolean }; } catch { return {}; } })();

export interface GameState {
  phase: 'loading' | 'ready' | 'playing' | 'error';
  loadLabel: string; loadProgress: number; error: string;
  paused: boolean; mapOpen: boolean; teleportOpen: boolean;
  view: ViewMode; walkView: 'first' | 'third';
  hour: number; weather: WeatherId; runClock: boolean;
  quality: Quality; adaptive: number; showFps: boolean; sensitivity: number;
  /** Slight camera movement with each step. */ stepMotion: boolean; hudHidden: boolean;
  /** What E does here, such as sitting on the bench in front of the player. */ prompt: string;
  district: string; road: string; stats: Stats; toast: string;
  set(p: Partial<GameState>): void;
  toggleCinema(): void; nextTime(): void; nextWeather(): void; cycleView(): void; toggleFly(): void; say(t: string): void;
}
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useGame = create<GameState>((set, get) => ({
  phase: 'loading', loadLabel: 'Opening the master plan', loadProgress: 0, error: '',
  paused: false, mapOpen: false, teleportOpen: false,
  view: 'third', walkView: 'third', hour: 16.2, weather: 'sunny', runClock: saved.runClock ?? true,
  quality: saved.quality ?? 'medium', adaptive: 1, showFps: saved.showFps ?? false, sensitivity: saved.sensitivity ?? 1, stepMotion: saved.stepMotion ?? !matchMedia('(prefers-reduced-motion: reduce)').matches, hudHidden: false, prompt: '',
  district: 'railway', road: '', toast: '',
  stats: { fps: 0, calls: 0, tris: 0, units: 0, queue: 0, geometries: 0, textures: 0, heapMB: 0, buildings: 0, instances: 0, scale: 1 },
  set: (p) => {
    set(p);
    const s = get();
    if ('quality' in p || 'showFps' in p || 'sensitivity' in p || 'runClock' in p || 'stepMotion' in p) try { localStorage.setItem('nila-settings', JSON.stringify({ quality: s.quality, showFps: s.showFps, sensitivity: s.sensitivity, runClock: s.runClock, stepMotion: s.stepMotion })); } catch { /* storage may be unavailable */ }
  },
  say: (toast) => { set({ toast }); clearTimeout(toastTimer); toastTimer = setTimeout(() => set({ toast: '' }), 1800); },
  nextTime: () => { const h = get().hour, n = TIMES.find((t) => t.h > h + 0.2) ?? TIMES[0]; set({ hour: n.h }); get().say(n.label); },
  nextWeather: () => { const i = WEATHERS.findIndex((w) => w.id === get().weather), n = WEATHERS[(i + 1) % WEATHERS.length]!; set({ weather: n.id }); get().say(n.label); },
  cycleView: () => { const v = get().view, n: ViewMode = v === 'first' ? 'third' : v === 'third' ? 'drone' : 'first'; set({ view: n, walkView: n === 'drone' ? get().walkView : n }); get().say(VIEW_LABEL[n]); },
  toggleCinema: () => { const n = get().view === 'cinema' ? get().walkView : 'cinema'; set({ view: n }); get().say(n === 'cinema' ? 'Cinematic camera: scroll changes the lens, V returns' : VIEW_LABEL[n]); },
  toggleFly: () => { const n = get().view === 'fly' ? get().walkView : 'fly'; set({ view: n }); get().say(VIEW_LABEL[n]); },
}));
