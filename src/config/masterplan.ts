import type { RoadClass } from './roadClasses';

/**
 * The hand-authored master plan. Everything procedural is derived from this
 * file, in order: terrain, water, rail, metro, arterials, sites, streets, lots.
 */
export type Rect = [x0: number, z0: number, x1: number, z1: number];
export type P2 = [x: number, z: number];

export type LotStyle =
  | 'market' | 'commercial' | 'office' | 'apartment' | 'villa' | 'kerala' | 'village' | 'warehouse' | 'institution' | 'none'
  | 'hq' | 'hotel' | 'complex' | 'parking' | 'petrol' | 'workshop' | 'fishmarket';

export interface District {
  id: string;
  name: string;
  ml: string;
  color: string;
  rects: Rect[];
  /** Weighted building styles along main roads and along side streets. */
  front: Partial<Record<LotStyle, number>>;
  back: Partial<Record<LotStyle, number>>;
  /** Street grid spacing, or null when the district has only its named roads. */
  grid: { sx: number; sz: number; cls: RoadClass; wiggle: number } | null;
  /** Trees per hectare in open ground. */
  trees: number;
  spawn: P2;
}

const d = (
  id: string, name: string, ml: string, color: string, rects: Rect[], spawn: P2,
  front: District['front'], back: District['back'], grid: District['grid'], trees: number,
): District => ({ id, name, ml, color, rects, spawn, front, back, grid, trees });

export const DISTRICTS: District[] = [
  d('railway', 'Central Railway District', 'സെൻട്രൽ റെയിൽവേ', '#b5533c', [[-92, -430, 330, 330]], [-66, -20],
    { market: 5, commercial: 2 }, { market: 4, apartment: 1 }, { sx: 74, sz: 82, cls: 'street', wiggle: 4 }, 14),
  d('bus', 'Central Bus Terminal', 'ബസ് ടെർമിനൽ', '#c8842f', [[-330, 20, -92, 330]], [-150, 64],
    { market: 5, commercial: 2 }, { market: 5, apartment: 1 }, null, 10),
  d('commercial', 'Commercial City Centre', 'നഗര കേന്ദ്രം', '#a8455a', [[-1000, -430, -330, 330], [-330, -430, -92, 20]], [-560, -300],
    { commercial: 4, office: 1.2, market: 4, hotel: 0.5, complex: 0.5, parking: 0.25, hq: 0.5 }, { market: 5, apartment: 1, commercial: 2, parking: 0.15 }, { sx: 115, sz: 105, cls: 'city', wiggle: 6 }, 10),
  d('airport', 'International Airport', 'വിമാനത്താവളം', '#5f7f95', [[-2048, -2048, 800, -1290]], [-600, -1345],
    { none: 1 }, { none: 1 }, null, 3),
  d('metro', 'Metro Corridor', 'മെട്രോ ഇടനാഴി', '#3f8f94', [[-640, -1290, -440, -430]], [-568, -760],
    { office: 2, apartment: 4, commercial: 2, hotel: 0.5, hq: 0.4 }, { apartment: 1 }, null, 14),
  d('industrial', 'Industrial District', 'വ്യവസായ മേഖല', '#7d7468', [[800, -2048, 2048, -1000]], [1400, -1420],
    { warehouse: 5, office: 1 }, { warehouse: 1 }, { sx: 230, sz: 190, cls: 'city', wiggle: 0 }, 12),
  d('luxury', 'Luxury Residential Area', 'മൂവാറ്റുപുഴ ഹിൽസ്', '#6f8f5a', [[-2048, -1290, -1300, -430]], [-1680, -860],
    { villa: 1 }, { villa: 1 }, { sx: 150, sz: 120, cls: 'street', wiggle: 22 }, 55),
  d('it', 'IT and Technology Park', 'ടെക്നോളജി പാർക്ക്', '#4b7fb0', [[-1300, -1290, -640, -900]], [-900, -1090],
    { office: 3, hq: 1, parking: 0.3 }, { office: 4, hq: 1, parking: 0.3 }, { sx: 210, sz: 150, cls: 'city', wiggle: 8 }, 30),
  d('township', 'Residential Township', 'പാർപ്പിട നഗരം', '#8d9a4e', [[-1300, -900, -640, -430], [330, -430, 1150, 330], [-2048, -430, -1500, 700]], [-900, -660],
    { apartment: 3, commercial: 2, market: 1 }, { apartment: 2, villa: 4, kerala: 1 }, { sx: 125, sz: 100, cls: 'street', wiggle: 9 }, 32),
  d('education', 'Educational District', 'വിദ്യാഭ്യാസ മേഖല', '#9a7a3f', [[-440, -1290, 800, -860]], [-190, -990],
    { institution: 3, commercial: 1 }, { institution: 2, kerala: 2, apartment: 1 }, { sx: 210, sz: 140, cls: 'street', wiggle: 10 }, 40),
  d('medical', 'Hospital and Medical District', 'ആരോഗ്യ മേഖല', '#b86b6b', [[-440, -860, 250, -430]], [-244, -580],
    { institution: 2, commercial: 2, market: 1 }, { apartment: 2, kerala: 1, villa: 1 }, { sx: 150, sz: 120, cls: 'street', wiggle: 7 }, 28),
  d('sports', 'Sports and Recreation District', 'കായിക മേഖല', '#5c9460', [[250, -860, 800, -430], [800, -1000, 1150, -430]], [640, -445],
    { apartment: 1, commercial: 2 }, { villa: 2, kerala: 1 }, { sx: 180, sz: 140, cls: 'street', wiggle: 8 }, 40),
  d('government', 'Government and Public Services', 'ഭരണ സിരാകേന്ദ്രം', '#8a6fa0', [[-1500, -430, -1000, 330]], [-1200, -20],
    { institution: 3, office: 1 }, { institution: 2, apartment: 1 }, { sx: 170, sz: 120, cls: 'city', wiggle: 5 }, 34),
  d('shopping', 'Shopping and Entertainment', 'ഷോപ്പിംഗ് മേഖല', '#c0607f', [[-700, 330, 330, 900]], [-509, 560],
    { commercial: 4, market: 3, complex: 0.8, hotel: 0.3 }, { market: 2, apartment: 2, kerala: 1 }, { sx: 130, sz: 110, cls: 'street', wiggle: 8 }, 18),
  d('riverfront', 'Riverfront District', 'മൂവാറ്റുപുഴ തീരം', '#4f93a8', [[-1500, 330, -700, 1290], [-700, 900, 330, 1290], [330, 330, 1150, 700]], [-700, 1190],
    { commercial: 1, apartment: 1, kerala: 2 }, { kerala: 3, villa: 1 }, { sx: 160, sz: 130, cls: 'street', wiggle: 16 }, 45),
  d('harbour', 'Harbour and Water Transport', 'തുറമുഖം', '#3d6f8f', [[-2048, 700, -1500, 2048], [-1500, 1290, -1000, 2048]], [-1705, 1000],
    { warehouse: 3 }, { warehouse: 2, village: 1 }, { sx: 200, sz: 180, cls: 'city', wiggle: 0 }, 14),
  d('village', 'Traditional Kerala Village', 'ഗ്രാമം', '#7c8f3c', [[-1000, 1290, 330, 2048], [330, 700, 1150, 1290]], [-300, 1540],
    { village: 2, kerala: 3, market: 1 }, { village: 2, kerala: 3 }, { sx: 190, sz: 170, cls: 'village', wiggle: 26 }, 85),
  d('agriculture', 'Agricultural and Natural Landscape', 'കൃഷിഭൂമി', '#5f8a3a', [[1150, -1000, 2048, 2048], [330, 1290, 1150, 2048]], [1530, 700],
    { village: 1, kerala: 1, none: 5 }, { village: 1, none: 5 }, { sx: 330, sz: 300, cls: 'village', wiggle: 34 }, 60),
];

/** River centreline, east to west, with full width at each control point. */
export const RIVER: { p: P2; w: number }[] = [
  { p: [2600, -420], w: 70 }, { p: [2200, -300], w: 72 }, { p: [1750, -180], w: 76 }, { p: [1300, 120], w: 84 },
  { p: [900, 420], w: 88 }, { p: [450, 520], w: 92 }, { p: [0, 660], w: 96 }, { p: [-450, 900], w: 104 },
  { p: [-900, 980], w: 118 }, { p: [-1300, 1200], w: 160 }, { p: [-1700, 1500], w: 250 }, { p: [-2150, 1690], w: 420 }, { p: [-2700, 1800], w: 700 },
];

export const RAIL_MAIN: P2[] = [
  [1160, -2300], [1080, -1800], [900, -1400], [650, -1080], [330, -820], [130, -600], [64, -440], [64, -200], [64, 0], [64, 200],
  [64, 440], [58, 640], [44, 950], [80, 1250], [180, 1600], [300, 2050], [340, 2300],
];
export const RAIL_STATIONS = [
  { id: 'central', en: 'MUVATTUPUZHA CENTRAL', ml: 'മൂവാറ്റുപുഴ സെൻട്രൽ', hi: 'मूवाट्टुपुझा सेंट्रल', x: 64, z: 0 },
  { id: 'north', en: 'VADAKKARAPPURAM', ml: 'വടക്കരപ്പുറം', hi: 'वडक्करप्पुरम', x: 1080, z: -1800 },
  { id: 'south', en: 'THENPUZHA', ml: 'തെൻപുഴ', hi: 'तेनपुषा', x: 80, z: 1250 },
];

export const METRO_LINE: P2[] = [
  [-600, -1385], [-555, -1300], [-549, -1150], [-560, -900], [-550, -660], [-540, -430], [-543, -200], [-535, -40], [-480, 20],
  [-330, 20], [-190, 20], [-100, 36], [-75, 100], [-75, 250], [-100, 335], [-160, 425], [-165, 560],
];
export const METRO_STATIONS = [
  { en: 'Airport', x: -575, z: -1350 }, { en: 'IT Park', x: -558, z: -950 }, { en: 'Township', x: -548, z: -600 },
  { en: 'Bus Terminal', x: -300, z: 20 }, { en: 'Railway Station', x: -75, z: 170 }, { en: 'Waterfront', x: -165, z: 540 },
];

export interface NamedRoad { id: string; name: string; cls: RoadClass; pts: P2[]; /** crosses the railway at grade */ level?: boolean; /** passes under the highway through a box opening instead of beneath a flyover */ underpass?: boolean }

/** Named corridors, laid out before any street or building. */
export const ARTERIALS: NamedRoad[] = [
  { id: 'nh', name: 'NH 966N', cls: 'nh', pts: [[1480, -2048], [1420, -1500], [1360, -1150], [1080, -650], [960, -300], [880, 300], [820, 700], [780, 1100], [820, 1560], [950, 2048]] },
  { id: 'mg', name: 'Mahakavi Road', cls: 'main', pts: [[-1760, -430], [-1300, -430], [-545, -430], [-170, -430], [64, -430], [400, -430], [1010, -470], [1500, -680], [2040, -760]] },
  { id: 'spine', name: 'Muvattupuzha Avenue', cls: 'main', pts: [[-549, -1330], [-549, -1150], [-560, -900], [-550, -660], [-540, -430], [-545, 20], [-545, 340], [-520, 620], [-500, 900], [-480, 1250], [-470, 1560], [-440, 2040]] },
  { id: 'south-ring', name: 'Kayal Road', cls: 'main', pts: [[-1800, 350], [-1250, 330], [-545, 340], [-175, 428], [64, 440], [400, 405], [660, 335], [780, 215], [900, 150]] },
  { id: 'airport', name: 'Airport Road', cls: 'main', pts: [[-1700, -1330], [-600, -1330], [0, -1330], [600, -1300], [1385, -1280]] },
  { id: 'village-ring', name: 'Thenpuzha Road', cls: 'city', underpass: true, pts: [[-470, 1540], [0, 1520], [180, 1530], [500, 1540], [820, 1560], [1300, 1480], [1600, 1350], [2040, 1300]] },
  { id: 'east', name: 'Malayoram Road', cls: 'city', pts: [[1500, -680], [1520, -250], [1500, 100], [1560, 600], [1540, 1000], [1600, 1350]] },
  { id: 'west', name: 'Harbour Road', cls: 'main', pts: [[-1700, -1330], [-1680, -900], [-1760, -430], [-1750, 0], [-1800, 350], [-1720, 800], [-1690, 1240]] },
  { id: 'riverside', name: 'Theeram Road', cls: 'city', pts: [[780, 1000], [300, 900], [44, 950], [-100, 1010], [-490, 1150], [-900, 1290], [-1150, 1520], [-1200, 1900]] },
  { id: 'level', name: 'Paadam Road', cls: 'village', level: true, pts: [[-455, 1800], [0, 1790], [230, 1790], [520, 1800], [870, 1800]] },
  { id: 'hospital-ns', name: 'Arogya Road', cls: 'city', pts: [[-250, -430], [-243, -560], [-235, -700], [-205, -850], [-190, -1000], [-200, -1130], [-215, -1330]] },
  { id: 'hospital-ew', name: 'Medical College Road', cls: 'city', pts: [[-552, -690], [-400, -700], [-235, -695], [-60, -700], [60, -640]] },
  // Railway station and bus terminal quarter
  { id: 'station-n-s', name: 'Railway Station Road', cls: 'main', pts: [[-170, -430], [-150, -370], [-90, -290], [-77, -220], [-75, -150], [-75, 0], [-75, 250], [-100, 335], [-160, 425]] },
  { id: 'station-e-w', name: 'Terminal Road', cls: 'main', pts: [[-545, 20], [-330, 20], [-75, 20]] },
  { id: 'market', name: 'Angadi Road', cls: 'city', pts: [[-250, -430], [-255, -220], [-250, 20], [-250, 230], [-262, 405]] },
  { id: 'tharakan', name: 'Tharakan Street', cls: 'city', pts: [[-545, -110], [-400, -104], [-250, -108], [-75, -110]] },
  { id: 'kovil', name: 'Kovilakam Street', cls: 'street', pts: [[-250, -205], [-165, -210], [-80, -205]] },
  { id: 'press', name: 'Press Club Lane', cls: 'street', pts: [[-163, -210], [-166, -110], [-163, 20]] },
  { id: 'depot', name: 'Depot Road', cls: 'city', pts: [[-545, 232], [-400, 236], [-250, 232], [-75, 232]] },
  // Residential pocket of the showcase quarter, between the market and the depot
  { id: 'veliyil', name: 'Veliyil Lane', cls: 'street', pts: [[-545, 128], [-470, 122], [-400, 130], [-330, 122], [-250, 128]] },
  { id: 'padinjare', name: 'Padinjare Lane', cls: 'street', pts: [[-452, 20], [-446, 75], [-455, 125], [-448, 180], [-452, 234]] },
  { id: 'thekkumuri', name: 'Thekkumuri Lane', cls: 'street', pts: [[-346, 20], [-352, 75], [-344, 126], [-352, 180], [-346, 234]] },
  // Riverfront
  { id: 'puzhayoram', name: 'Puzhayoram Road', cls: 'city', pts: [[-520, 640], [-575, 668], [-618, 735], [-670, 800], [-780, 832], [-900, 852], [-985, 850], [-1010, 760], [-1000, 600], [-985, 450], [-980, 332]] },
  { id: 'kadavu', name: 'Kadavu Road', cls: 'street', pts: [[-640, 1206], [-634, 1130], [-628, 1052]] },
];

/** Pedestrian bridges over busy roads, placed at the nearest point of the named road. */
export const FOOTBRIDGES: { road: string; at: P2 }[] = [
  { road: 'Railway Station Road', at: [-75, 128] }, { road: 'Mahakavi Road', at: [-350, -430] }, { road: 'Muvattupuzha Avenue', at: [-545, 390] },
  { road: 'Airport Road', at: [-330, -1330] }, { road: 'NH 966N', at: [880, -140] },
];
/** The stone promenade on the north bank, west of the Muvattupuzha Avenue bridge, and its footbridge. */
export const PROMENADE = { x0: -985, x1: -565, deck: 3.1, front: 3, back: 21, bridge: -628 };

/** The street-level quality benchmark: denser furniture and closer detail. */
export const SHOWCASE: Rect = [-545, -240, 40, 260];
/** Roundabouts at arterial junctions: nearest junction to the point is used. */
export const ROUNDABOUTS: { at: P2; r: number }[] = [{ at: [-542, -430], r: 30 }, { at: [-1758, -430], r: 26 }];

export type SiteKind =
  | 'railway-station' | 'bus-terminal' | 'airport' | 'park' | 'secretariat' | 'hospital' | 'university' | 'school' | 'stadium'
  | 'privateschool' | 'college' | 'office' | 'hall' | 'clinic' | 'garden' | 'convention'
  | 'mall' | 'cinema' | 'temple' | 'church' | 'mosque' | 'police' | 'fire' | 'post' | 'library' | 'harbour' | 'jetty';

export interface Site { id: string; kind: SiteKind; name: string; rect: Rect; /** direction the front faces */ face: 'n' | 's' | 'e' | 'w'; landmark?: boolean }

/** Land reserved before streets and lots are generated. */
export const SITES: Site[] = [
  { id: 'station', kind: 'railway-station', name: 'Muvattupuzha Central Railway Station', rect: [-62, -80, 32, 104], face: 'w', landmark: true },
  { id: 'busstand', kind: 'bus-terminal', name: 'Muvattupuzha Central Bus Stand', rect: [-236, 50, -94, 214], face: 'n', landmark: true },
  { id: 'airport', kind: 'airport', name: 'Muvattupuzha International Airport', rect: [-2030, -2048, 780, -1352], face: 's', landmark: true },
  { id: 'park', kind: 'park', name: 'Muvattupuzha Central Park', rect: [-1470, -408, -1040, -80], face: 's', landmark: true },
  { id: 'secretariat', kind: 'secretariat', name: 'Muvattupuzha Secretariat', rect: [-1400, 200, -1240, 304], face: 's', landmark: true },
  { id: 'police', kind: 'police', name: 'Police Station', rect: [-1130, 268, -1080, 306], face: 's' },
  { id: 'fire', kind: 'fire', name: 'Fire Station', rect: [-1200, 268, -1145, 306], face: 's' },
  { id: 'post', kind: 'post', name: 'Head Post Office', rect: [-300, -414, -268, -384], face: 'n' },
  { id: 'library', kind: 'library', name: 'Public Library', rect: [-525, 262, -470, 318], face: 'w' },
  { id: 'santhwanam', kind: 'clinic', name: 'Santhwanam Multi-Speciality Hospital', rect: [-438, -84, -362, 5], face: 's', landmark: true },
  { id: 'garden', kind: 'garden', name: 'Municipal Garden', rect: [-238, -94, -176, 5], face: 's' },
  { id: 'college', kind: 'college', name: 'Muvattupuzha College of Engineering', rect: [-430, -1306, -290, -1190], face: 'n', landmark: true },
  { id: 'vidyalaya', kind: 'privateschool', name: 'Muvattupuzha Vidyalaya', rect: [-765, -550, -655, -446], face: 's' },
  { id: 'civil', kind: 'office', name: 'Civil Station', rect: [-628, -345, -557, -268], face: 'e' },
  { id: 'hall', kind: 'hall', name: 'Community Hall', rect: [-636, 250, -561, 314], face: 'e' },
  { id: 'convention', kind: 'convention', name: 'Muvattupuzha Convention Centre', rect: [-856, 712, -742, 806], face: 's', landmark: true },
  { id: 'hospital', kind: 'hospital', name: 'Muvattupuzha Medical College Hospital', rect: [-436, -566, -266, -448], face: 's', landmark: true },
  { id: 'university', kind: 'university', name: 'Muvattupuzha University', rect: [-150, -1308, 80, -1160], face: 'n', landmark: true },
  { id: 'school', kind: 'school', name: 'Government Higher Secondary School', rect: [240, -1290, 360, -1190], face: 'n' },
  { id: 'stadium', kind: 'stadium', name: 'Muvattupuzha Stadium', rect: [520, -690, 760, -470], face: 's', landmark: true },
  { id: 'mall', kind: 'mall', name: 'Muvattupuzha Mall', rect: [-500, 440, -350, 590], face: 'w', landmark: true },
  { id: 'cinema', kind: 'cinema', name: 'Muvattupuzha Talkies', rect: [-610, 440, -560, 500], face: 'e' },
  { id: 'temple', kind: 'temple', name: 'Temple', rect: [-448, 1440, -340, 1522], face: 'w' },
  { id: 'church', kind: 'church', name: 'Church', rect: [-240, 1550, -190, 1625], face: 'n' },
  { id: 'mosque', kind: 'mosque', name: 'Mosque', rect: [-1100, 348, -1050, 400], face: 'n' },
  { id: 'harbour', kind: 'harbour', name: 'Muvattupuzha Harbour', rect: [-1960, 1000, -1730, 1330], face: 'e', landmark: true },
];

/** Short names and positions for the printed city map, placed so that they never collide. */
export const MAP_LABELS: Record<string, [string, number, number]> = {
  railway: ['Central Railway', 150, -230], bus: ['Bus Terminal', -200, 215], commercial: ['City Centre', -650, -170], airport: ['International Airport', -620, -1690], metro: ['Metro Corridor', -545, -870], industrial: ['Industrial', 1420, -1520],
  luxury: ['Muvattupuzha Hills', -1690, -860], it: ['IT Park', -960, -1110], township: ['Township', 740, -60], education: ['Education', 200, -1050], medical: ['Medical', -110, -650], sports: ['Sports', 870, -700],
  government: ['Government', -1240, 130], shopping: ['Shopping', -230, 640], riverfront: ['Riverfront', -1090, 560], harbour: ['Harbour', -1740, 900], village: ['Old Village', -330, 1620], agriculture: ['Paddy and Farmland', 1560, 520],
};

export interface Teleport { id: string; name: string; ml: string; x: number; z: number; look: P2 }

/** Buildings the plan insists on, claimed before ordinary plots are cut. */
export const CLAIMS: { style: LotStyle; road: string; at: P2 }[] = [
  { style: 'petrol', road: 'Terminal Road', at: [-330, 20] }, { style: 'fishmarket', road: 'Angadi Road', at: [-255, -330] }, { style: 'workshop', road: 'Depot Road', at: [-480, 234] },
  { style: 'hotel', road: 'Muvattupuzha Avenue', at: [-545, -60] }, { style: 'parking', road: 'Tharakan Street', at: [-330, -106] }, { style: 'complex', road: 'Muvattupuzha Avenue', at: [-545, 100] },
  { style: 'petrol', road: 'Mahakavi Road', at: [-1000, -430] }, { style: 'petrol', road: 'Mahakavi Road', at: [560, -440] }, { style: 'petrol', road: 'Kayal Road', at: [240, 425] }, { style: 'petrol', road: 'Airport Road', at: [-900, -1330] },
  { style: 'petrol', road: 'NH 966N Service Road', at: [1330, -950] }, { style: 'petrol', road: 'NH 966N Service Road', at: [900, 0] }, { style: 'petrol', road: 'Harbour Road', at: [-1760, 200] }, { style: 'petrol', road: 'Muvattupuzha Avenue', at: [-480, 1330] },
  { style: 'workshop', road: 'NH 966N Service Road', at: [840, 1200] }, { style: 'workshop', road: 'NH 966N Service Road', at: [1200, -760] }, { style: 'workshop', road: 'Kayal Road', at: [-1500, 340] }, { style: 'fishmarket', road: 'Theeram Road', at: [-700, 1210] },
  { style: 'hotel', road: 'Puzhayoram Road', at: [-700, 800] }, { style: 'hotel', road: 'Mahakavi Road', at: [-420, -430] }, { style: 'parking', road: 'Muvattupuzha Avenue', at: [-545, -230] }, { style: 'hq', road: 'Muvattupuzha Avenue', at: [-545, -180] },
];
/** Land use that overrides the district for side streets. */
export const POCKETS: { rect: Rect; back: Partial<Record<LotStyle, number>> }[] = [{ rect: [-535, 36, -262, 222], back: { kerala: 4, villa: 4 } }];
