/** Plant instances: x, y, z, yaw, scale, tint. Grouped by kind. */
export const PLANTS = ['palm', 'areca', 'mango', 'jack', 'banyan', 'rubber', 'bamboo', 'banana', 'bush', 'flower', 'grass', 'paddy'] as const;
export type Plant = (typeof PLANTS)[number];
export const PLANT_STRIDE = 6;
export type PlantLists = Record<Plant, number[]>;
export const newPlants = (): PlantLists => Object.fromEntries(PLANTS.map((p) => [p, [] as number[]])) as PlantLists;
