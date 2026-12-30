/** World-wide constants. 1 unit = 1 metre. +x is east, +z is south. */
export const WORLD = {
  seed: 'nila-2026',
  /** Side of the square world. Raise to 10240 for the 10 km expansion. */
  size: 4096,
  half: 2048,
  chunk: 256,
  /** Terrain height grid spacing. */
  cell: 4,
  /** Resolution of the land-occupancy raster used to keep things from overlapping. */
  occCell: 2,
  waterLevel: 0,
} as const;

export type Quality = 'low' | 'medium' | 'high';

export interface QualityPreset {
  label: string;
  /** Upper bound for device pixel ratio; the adaptive scaler moves below it. */
  maxDpr: number;
  minDpr: number;
  /** Render height cap in pixels, so Low really is a 720p target. */
  maxHeight: number;
  /** Distance at which chunks stop being drawn. */
  drawDistance: number;
  /** Chunks closer than this get full street detail. */
  detailDistance: number;
  midDistance: number;
  shadows: 0 | 1024 | 2048;
  shadowRange: number;
  treeDensity: number;
  fancyWater: boolean;
  envLighting: boolean;
}

export const QUALITY: Record<Quality, QualityPreset> = {
  low: {
    label: 'Low', maxDpr: 1, minDpr: 0.6, maxHeight: 720, drawDistance: 800, detailDistance: 90, midDistance: 420,
    shadows: 0, shadowRange: 0, treeDensity: 0.45, fancyWater: false, envLighting: false,
  },
  medium: {
    label: 'Medium', maxDpr: 1.25, minDpr: 0.7, maxHeight: 1080, drawDistance: 1400, detailDistance: 170, midDistance: 700,
    shadows: 1024, shadowRange: 90, treeDensity: 0.8, fancyWater: true, envLighting: true,
  },
  high: {
    label: 'High', maxDpr: 2, minDpr: 0.9, maxHeight: 2160, drawDistance: 2300, detailDistance: 260, midDistance: 1000,
    shadows: 2048, shadowRange: 150, treeDensity: 1, fancyWater: true, envLighting: true,
  },
};
