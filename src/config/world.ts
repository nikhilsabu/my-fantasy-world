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

export type Quality = 'low' | 'medium' | 'high' | 'cinematic';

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
  shadows: 1024 | 2048 | 4096;
  /** Metres covered to each side of the shadow centre. */
  shadowRange: number;
  /** Redraw shadows only when the player or the sun has moved, instead of every frame. */
  stillShadows: boolean;
  /** Pixels across one photographed surface. */
  texture: 512 | 1024;
  /** Ambient occlusion and light bloom: at half size, or full size with more samples. */
  effects: 'none' | 'half' | 'full';
  treeDensity: number;
  fancyWater: boolean;
  envLighting: boolean;
}

export const QUALITY: Record<Quality, QualityPreset> = {
  low: {
    label: 'Low', maxDpr: 1, minDpr: 0.6, maxHeight: 720, drawDistance: 800, detailDistance: 90, midDistance: 420,
    shadows: 1024, shadowRange: 48, stillShadows: true, texture: 512, effects: 'none', treeDensity: 0.45, fancyWater: false, envLighting: false,
  },
  medium: {
    label: 'Medium', maxDpr: 1.25, minDpr: 0.7, maxHeight: 1080, drawDistance: 1400, detailDistance: 170, midDistance: 700,
    shadows: 2048, shadowRange: 84, stillShadows: false, texture: 1024, effects: 'none', treeDensity: 0.8, fancyWater: true, envLighting: true,
  },
  high: {
    label: 'High', maxDpr: 2, minDpr: 0.9, maxHeight: 2160, drawDistance: 2300, detailDistance: 260, midDistance: 1000,
    shadows: 4096, shadowRange: 130, stillShadows: false, texture: 1024, effects: 'half', treeDensity: 1, fancyWater: true, envLighting: true,
  },
  cinematic: {
    label: 'Cinematic', maxDpr: 2, minDpr: 1, maxHeight: 2160, drawDistance: 3000, detailDistance: 340, midDistance: 1300,
    shadows: 4096, shadowRange: 170, stillShadows: false, texture: 1024, effects: 'full', treeDensity: 1, fancyWater: true, envLighting: true,
  },
};
