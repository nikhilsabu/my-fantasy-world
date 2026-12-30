import type { LotStyle } from './masterplan';

/** Residential archetypes. Each has its own massing, roof, plan depth and garden. */
export const HOME_KINDS = ['traditional', 'middle', 'modern', 'luxury', 'roadside', 'village', 'flats', 'gated', 'courtyard', 'riverside', 'plantation', 'urban', 'tower'] as const;
export type HomeKind = (typeof HOME_KINDS)[number];

/** Shop trades. Each sets the front, the goods, the boards and what stands outside. */
export const SHOP_KINDS = ['tea', 'bakery', 'restaurant', 'super', 'medical', 'textiles', 'jewel', 'mobile', 'barber', 'hardware', 'veg', 'fish', 'bank', 'books', 'studio', 'footwear', 'tailor', 'optic', 'electric', 'stationery', 'lottery', 'atm'] as const;
export type ShopKind = (typeof SHOP_KINDS)[number];
export type Arch = HomeKind | ShopKind | '';

type R = [number, number];
export interface LotSize { w: R; d: R; gap: R; set: R }

/** Plot width, depth, gap to the next plot and setback from the road edge, in metres. */
export const LOT_SIZE: Record<LotStyle, LotSize> = {
  market: { w: [6.5, 13], d: [11, 16], gap: [0, 0.4], set: [1.4, 2] },
  commercial: { w: [15, 25], d: [15, 22], gap: [1.5, 5], set: [2.6, 4] },
  office: { w: [28, 42], d: [24, 32], gap: [8, 20], set: [8, 13] },
  hq: { w: [40, 50], d: [32, 40], gap: [10, 20], set: [10, 14] },
  hotel: { w: [30, 40], d: [26, 34], gap: [6, 14], set: [6, 9] },
  complex: { w: [32, 44], d: [24, 32], gap: [4, 10], set: [5, 8] },
  parking: { w: [30, 38], d: [26, 32], gap: [4, 10], set: [4, 6] },
  petrol: { w: [32, 36], d: [24, 28], gap: [4, 8], set: [0.6, 0.8] },
  workshop: { w: [18, 24], d: [16, 20], gap: [2, 6], set: [2, 3] },
  fishmarket: { w: [22, 28], d: [18, 22], gap: [2, 5], set: [2, 3] },
  apartment: { w: [24, 32], d: [20, 26], gap: [4, 10], set: [3, 6] },
  villa: { w: [15, 21], d: [18, 24], gap: [1, 5], set: [1, 2] },
  kerala: { w: [17, 25], d: [20, 28], gap: [2, 12], set: [1.2, 3] },
  village: { w: [13, 20], d: [16, 22], gap: [5, 32], set: [1.8, 6] },
  warehouse: { w: [38, 64], d: [34, 52], gap: [8, 20], set: [7, 12] },
  institution: { w: [36, 54], d: [24, 32], gap: [8, 22], set: [5, 10] },
  none: { w: [10, 10], d: [10, 10], gap: [30, 60], set: [2, 2] },
};
/** Archetypes that need their own plot size. */
export const ARCH_SIZE: Partial<Record<HomeKind, Partial<LotSize>>> = {
  roadside: { w: [10, 13], d: [12, 15], set: [1.2, 2] }, urban: { w: [9.5, 12], d: [15, 18], gap: [0.6, 2] },
  luxury: { w: [21, 26], d: [24, 29] }, courtyard: { w: [22, 27], d: [26, 31] }, plantation: { w: [26, 32], d: [28, 34], gap: [10, 30] },
  gated: { w: [50, 58], d: [44, 50], gap: [4, 8], set: [2, 3] }, tower: { w: [34, 42], d: [30, 36], gap: [8, 16], set: [6, 9] },
};

/** Which archetypes a district's plot style can become. */
export const HOME_MIX: Partial<Record<LotStyle, Partial<Record<HomeKind, number>>>> = {
  villa: { modern: 4, luxury: 1, middle: 2.4, urban: 2, traditional: 0.8, gated: 0.12 },
  kerala: { traditional: 3, middle: 3, roadside: 1, courtyard: 0.9, modern: 1.6, urban: 0.5 },
  village: { village: 3, roadside: 1.6, traditional: 1.4, middle: 1.4 },
  apartment: { flats: 5, gated: 0.5, urban: 0.6 },
};
export const HOME_DISTRICT: Record<string, Partial<Record<LotStyle, Partial<Record<HomeKind, number>>>>> = {
  luxury: { villa: { luxury: 4, modern: 3, courtyard: 1.4, traditional: 0.8, middle: 0.4 } },
  metro: { apartment: { flats: 2, tower: 3 } }, it: { apartment: { tower: 3, flats: 1 } },
  shopping: { apartment: { flats: 3, tower: 0.6 } },
  agriculture: { village: { plantation: 2.4, village: 2, traditional: 1 }, kerala: { plantation: 2, traditional: 2 } },
  riverfront: { kerala: { traditional: 2, riverside: 3, middle: 2, modern: 1 }, villa: { luxury: 2, modern: 2, riverside: 2 } },
};

export const SHOP_MIX: Partial<Record<ShopKind, number>> = {
  tea: 2.4, bakery: 1.6, restaurant: 1.7, super: 1.2, medical: 1.5, textiles: 1.5, jewel: 0.8, mobile: 1.5, barber: 1.1, hardware: 1.2, veg: 1.6, fish: 0.5, bank: 0.5, books: 0.8, studio: 0.7, footwear: 0.9, tailor: 0.9, optic: 0.6, electric: 1, stationery: 0.9, lottery: 0.6, atm: 0.5,
};
/** Trades large enough to fill a multi-storey commercial building. */
export const BIG_SHOP_MIX: Partial<Record<ShopKind, number>> = { textiles: 2.4, jewel: 2, super: 2, restaurant: 1.6, bank: 1.6, mobile: 1, electric: 1.2, medical: 0.8 };
