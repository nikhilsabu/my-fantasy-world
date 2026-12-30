/** Plant instances: x, y, z, yaw, scale, tint. Grouped by kind. */
export const PLANTS = ['palm', 'broad', 'banana', 'bush'] as const;
export type Plant = (typeof PLANTS)[number];
export const PLANT_STRIDE = 6;
export type PlantLists = Record<Plant, number[]>;
export const newPlants = (): PlantLists => ({ palm: [], broad: [], banana: [], bush: [] });
