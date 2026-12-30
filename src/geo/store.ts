import { create } from 'zustand';
import type { GeoLabel, GeoRoad } from './data';

export type Mode = 'orbit' | 'walk';
export interface Picked { road?: GeoRoad; bridge?: string; x: number; y: number; z: number; soil?: number }
interface State {
  progress: number; ready: boolean; error: string | null; mode: Mode; labels: boolean; boundary: boolean; picked: Picked | null; view: string; menu: boolean;
  here: { place: GeoLabel | null; road: string; x: number; z: number; height: number; heading: number };
  set: (p: Partial<State>) => void;
}
export const useGeo = create<State>((set) => ({
  progress: 0, ready: false, error: null, mode: 'orbit', labels: true, boundary: true, picked: null, view: 'overview', menu: false,
  here: { place: null, road: '', x: 0, z: 0, height: 0, heading: 0 }, set: (p) => set(p),
}));
