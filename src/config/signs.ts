/**
 * Every sign in the city comes from this list. Text is set in a real
 * Malayalam font on a texture atlas, so lettering is always shaped correctly.
 * All businesses, parties and people are fictional.
 */
export interface Sign { en: string; ml: string; bg: string; fg: string; hi?: string }
const s = (en: string, ml: string, bg: string, fg = '#ffffff', hi?: string): Sign => ({ en, ml, bg, fg, hi });

export const SIGNS = {
  // Shop boards. Order matters only for the atlas.
  tea: s('MALABAR TEA STALL', 'മലബാർ ചായക്കട', '#7c1f1a', '#ffe9a8'),
  bakery: s('Nila Bakery & Cool Bar', 'നിള ബേക്കറി', '#f2c230', '#7a1512'),
  hotel: s('Hotel Aryabhavan  Veg', 'ഹോട്ടൽ ആര്യഭവൻ', '#1f6b3a'),
  textiles: s('Kasavu Textiles', 'കസവ് ടെക്സ്റ്റൈൽസ്', '#5b1a4a', '#ffd86b'),
  jewel: s('Ponnu Jewellers', 'പൊന്ന് ജ്വല്ലറി', '#3a0d12', '#ffcf5a'),
  mobile: s('Smart Mobiles', 'സ്മാർട്ട് മൊബൈൽസ്', '#0e4c92'),
  medical: s('Arogya Medicals', 'ആരോഗ്യ മെഡിക്കൽസ്', '#ffffff', '#0d7a3f'),
  super: s('Theeram Supermarket', 'തീരം സൂപ്പർ മാർക്കറ്റ്', '#d9461f'),
  veg: s('Fresh Vegetables', 'പച്ചക്കറി കട', '#2f7a2a', '#fff7c9'),
  fruit: s('Fruits & Juice', 'പഴക്കട', '#e7912a', '#40210a'),
  bank: s('Bank of Nila', 'ബാങ്ക് ഓഫ് നിള', '#12386b'),
  books: s('Vayana Book House', 'വായന ബുക്ക് ഹൗസ്', '#e9e2cf', '#4a2412'),
  hardware: s('Perumal Hardware', 'പെരുമാൾ ഹാർഡ്‌വെയർ', '#1d2b36', '#f5d13b'),
  studio: s('Chithram Studio', 'ചിത്രം സ്റ്റുഡിയോ', '#161616', '#f4f4f4'),
  footwear: s('Paadam Footwear', 'പാദം ഫുട്‌വെയർ', '#b3202a'),
  tailor: s('New Look Tailors', 'ന്യൂ ലുക്ക് ടൈലേഴ്സ്', '#d8ecf2', '#123a5a'),
  biriyani: s('Kayal Biriyani House', 'കായൽ ബിരിയാണി', '#7a2f0d', '#ffe6bd'),
  electric: s('Minnal Electricals', 'മിന്നൽ ഇലക്ട്രിക്കൽസ്', '#ffd400', '#1a1a1a'),
  optic: s('Kaazhcha Opticals', 'കാഴ്ച ഒപ്റ്റിക്കൽസ്', '#0b6e78'),
  lodge: s('Nila Residency', 'നിള റെസിഡൻസി', '#26262c', '#f0c987'),
  // Civic and transport
  central: s('NILA CENTRAL', 'നിള സെൻട്രൽ', '#f6c945', '#151515', 'निला सेंट्रल'),
  north: s('VADAKKARA PURAM', 'വടക്കരപ്പുറം', '#f6c945', '#151515', 'वडक्करप्पुरम'),
  south: s('THENPUZHA', 'തെൻപുഴ', '#f6c945', '#151515', 'तेनपुषा'),
  busstand: s('NILA CENTRAL BUS STAND', 'നിള സെൻട്രൽ ബസ് സ്റ്റാൻഡ്', '#8e1b1b'),
  ticket: s('TICKET COUNTER', 'ടിക്കറ്റ് കൗണ്ടർ', '#12386b', '#ffffff', 'टिकट घर'),
  waiting: s('WAITING HALL', 'കാത്തിരിപ്പ് മുറി', '#12386b', '#ffffff', 'प्रतीक्षालय'),
  toilet: s('TOILETS', 'ശുചിമുറി', '#0b6e78'),
  busstop: s('BUS STOP', 'ബസ് സ്റ്റോപ്പ്', '#0e4c92'),
  airport: s('NILA INTERNATIONAL AIRPORT', 'നിള അന്താരാഷ്ട്ര വിമാനത്താവളം', '#eef2f4', '#17324a'),
  hospital: s('NILA MEDICAL COLLEGE HOSPITAL', 'നിള മെഡിക്കൽ കോളേജ് ആശുപത്രി', '#ffffff', '#b01e24'),
  police: s('POLICE STATION', 'പോലീസ് സ്റ്റേഷൻ', '#b01e24'),
  fire: s('FIRE & RESCUE', 'അഗ്നിരക്ഷാ നിലയം', '#c8230f', '#ffe08a'),
  post: s('POST OFFICE', 'പോസ്റ്റ് ഓഫീസ്', '#c4161c', '#ffd94a', 'डाक घर'),
  library: s('PUBLIC LIBRARY', 'പൊതു വായനശാല', '#e9e2cf', '#4a2412'),
  school: s('GOVT HIGHER SECONDARY SCHOOL', 'ഗവ. ഹയർ സെക്കൻഡറി സ്കൂൾ', '#f3e3a8', '#30407a'),
  university: s('NILA UNIVERSITY', 'നിള സർവകലാശാല', '#5a1f2a', '#f4dfae'),
  mall: s('NILA MALL', 'നിള മാൾ', '#1a1d24', '#ff8f5a'),
  cinema: s('SREE NILA TALKIES', 'ശ്രീ നിള ടാക്കീസ്', '#3b0a45', '#ffd23e'),
  stadium: s('NILA STADIUM', 'നിള സ്റ്റേഡിയം', '#14502e'),
  park: s('CENTRAL PARK', 'സെൻട്രൽ പാർക്ക്', '#1d4a28', '#f2e7b6'),
  harbour: s('NILA HARBOUR', 'നിള തുറമുഖം', '#0c3350'),
  secretariat: s('SECRETARIAT', 'സെക്രട്ടേറിയറ്റ്', '#efe6d2', '#40210a'),
  // Direction boards
  dStation: s('Railway Station', 'റെയിൽവേ സ്റ്റേഷൻ', '#0b5b38'),
  dBus: s('Bus Stand', 'ബസ് സ്റ്റാൻഡ്', '#0b5b38'),
  dAirport: s('Airport', 'വിമാനത്താവളം', '#0b5b38'),
  dCity: s('City Centre', 'നഗര കേന്ദ്രം', '#0b5b38'),
  // Bus destination blinds
  bKollam: s('AIRPORT  വിമാനത്താവളം', '', '#17130a', '#ffb52e'),
  bVillage: s('THENPUZHA  തെൻപുഴ', '', '#17130a', '#ffb52e'),
  bHarbour: s('HARBOUR  തുറമുഖം', '', '#17130a', '#ffb52e'),
  // Hoardings and wall posters
  ad1: s('Gold for every beginning', 'പൊന്ന് ജ്വല്ലറി', '#8c1a2b', '#ffdf8f'),
  ad2: s('Kerala cotton, everyday', 'കസവ് ടെക്സ്റ്റൈൽസ്', '#f0e6cf', '#6b1f2a'),
  ad3: s('Nila Tea. Strong start.', 'നിള ചായ', '#1f5a34', '#ffe9a8'),
  poster1: s('VOTE  UMBRELLA', 'നമ്മുടെ നഗരം, നമ്മുടെ ശബ്ദം', '#e06a1b', '#ffffff'),
  poster2: s('VOTE  BICYCLE', 'മാറ്റത്തിന് ഒരു വോട്ട്', '#1f7a4c', '#ffffff'),
  led: s('12076  EXPRESS   PF 1   ON TIME', '', '#0a0d0a', '#ff9d2e'),
  led2: s('NILA CENTRAL  നിള സെൻട്രൽ', '', '#0a0d0a', '#ff9d2e'),
  pf1: s('PLATFORM 1', 'പ്ലാറ്റ്‌ഫോം', '#12386b'), pf2: s('PLATFORM 2 / 3', 'പ്ലാറ്റ്‌ഫോം', '#12386b'), pf4: s('PLATFORM 4 / 5', 'പ്ലാറ്റ്‌ഫോം', '#12386b'),
  bay: s('BAY', 'ബേ', '#8e1b1b'),
} as const satisfies Record<string, Sign>;

export type SignId = keyof typeof SIGNS;
export const SIGN_IDS = Object.keys(SIGNS) as SignId[];
export const ATLAS = { cols: 4, rows: 20, cellW: 512, cellH: 128, width: 2048, height: 2560 };
export const SHOP_SIGNS: SignId[] = SIGN_IDS.slice(0, 20);

/** UV rectangle [u0, v0, u1, v1] of a sign in the atlas. */
export function signUv(id: SignId): [number, number, number, number] {
  const i = SIGN_IDS.indexOf(id), c = i % ATLAS.cols, r = Math.floor(i / ATLAS.cols), e = 0.0008;
  return [c / ATLAS.cols + e, 1 - (r + 1) / ATLAS.rows + e, (c + 1) / ATLAS.cols - e, 1 - r / ATLAS.rows - e];
}
