import { create } from 'zustand';
import type { GeoLabel, GeoRoad } from './data';
import type { Building, Landmark } from './town';

export type Mode = 'orbit' | 'walk';
export type Quality = 'low' | 'medium' | 'high' | 'ultra';
/** near: metres of full building detail. trees: share that is drawn. models: metres of tree models. lawn: metres of grass. */
export const QUALITY: Record<Quality, { near: number; trees: number; models: number; lawn: number; shadow: number; dpr: number }> = {
  low: { near: 90, trees: .45, models: 55, lawn: 0, shadow: 0, dpr: 1 }, medium: { near: 170, trees: .75, models: 105, lawn: 30, shadow: 1024, dpr: 1.25 },
  high: { near: 260, trees: 1, models: 160, lawn: 42, shadow: 2048, dpr: 1.5 }, ultra: { near: 380, trees: 1, models: 200, lawn: 42, shadow: 4096, dpr: 2 },
};
export interface Picked { road?: GeoRoad; bridge?: string; building?: Building; landmark?: Landmark; x: number; y: number; z: number; soil?: number }
export interface Route { to: string; from: string; length: number }
interface State {
  progress: number; ready: boolean; error: string | null; mode: Mode; labels: boolean; boundary: boolean; estimated: boolean; picked: Picked | null; route: Route | null; view: string; menu: boolean;
  quality: Quality; auto: boolean; fps: number;
  here: { place: GeoLabel | null; road: string; x: number; z: number; height: number; heading: number };
  set: (p: Partial<State>) => void;
}
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('quality'), fixed = asked && asked in QUALITY ? asked as Quality : null;
export const useGeo = create<State>((set) => ({
  progress: 0, ready: false, error: null, mode: 'orbit', labels: true, boundary: true, estimated: true, picked: null, route: null, view: 'overview', menu: false,
  quality: fixed ?? 'medium', auto: !fixed, fps: 0,
  here: { place: null, road: '', x: 0, z: 0, height: 0, heading: 0 }, set: (p) => set(p),
}));
