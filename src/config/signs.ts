import type { ShopKind } from './buildings';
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
  bakery: s('Muvattupuzha Bakery & Cool Bar', 'മൂവാറ്റുപുഴ ബേക്കറി', '#f2c230', '#7a1512'),
  hotel: s('Hotel Aryabhavan  Veg', 'ഹോട്ടൽ ആര്യഭവൻ', '#1f6b3a'),
  textiles: s('Kasavu Textiles', 'കസവ് ടെക്സ്റ്റൈൽസ്', '#5b1a4a', '#ffd86b'),
  jewel: s('Ponnu Jewellers', 'പൊന്ന് ജ്വല്ലറി', '#3a0d12', '#ffcf5a'),
  mobile: s('Smart Mobiles', 'സ്മാർട്ട് മൊബൈൽസ്', '#0e4c92'),
  medical: s('Arogya Medicals', 'ആരോഗ്യ മെഡിക്കൽസ്', '#ffffff', '#0d7a3f'),
  super: s('Theeram Supermarket', 'തീരം സൂപ്പർ മാർക്കറ്റ്', '#d9461f'),
  veg: s('Fresh Vegetables', 'പച്ചക്കറി കട', '#2f7a2a', '#fff7c9'),
  fruit: s('Fruits & Juice', 'പഴക്കട', '#e7912a', '#40210a'),
  bank: s('Bank of Muvattupuzha', 'ബാങ്ക് ഓഫ് മൂവാറ്റുപുഴ', '#12386b'),
  books: s('Vayana Book House', 'വായന ബുക്ക് ഹൗസ്', '#e9e2cf', '#4a2412'),
  hardware: s('Perumal Hardware', 'പെരുമാൾ ഹാർഡ്‌വെയർ', '#1d2b36', '#f5d13b'),
  studio: s('Chithram Studio', 'ചിത്രം സ്റ്റുഡിയോ', '#161616', '#f4f4f4'),
  footwear: s('Paadam Footwear', 'പാദം ഫുട്‌വെയർ', '#b3202a'),
  tailor: s('New Look Tailors', 'ന്യൂ ലുക്ക് ടൈലേഴ്സ്', '#d8ecf2', '#123a5a'),
  biriyani: s('Kayal Biriyani House', 'കായൽ ബിരിയാണി', '#7a2f0d', '#ffe6bd'),
  electric: s('Minnal Electricals', 'മിന്നൽ ഇലക്ട്രിക്കൽസ്', '#ffd400', '#1a1a1a'),
  optic: s('Kaazhcha Opticals', 'കാഴ്ച ഒപ്റ്റിക്കൽസ്', '#0b6e78'),
  lodge: s('Muvattupuzha Residency', 'മൂവാറ്റുപുഴ റെസിഡൻസി', '#26262c', '#f0c987'),
  // Civic and transport
  central: s('MUVATTUPUZHA CENTRAL', 'മൂവാറ്റുപുഴ സെൻട്രൽ', '#f6c945', '#151515', 'मूवाट्टुपुझा सेंट्रल'),
  north: s('VADAKKARA PURAM', 'വടക്കരപ്പുറം', '#f6c945', '#151515', 'वडक्करप्पुरम'),
  south: s('THENPUZHA', 'തെൻപുഴ', '#f6c945', '#151515', 'तेनपुषा'),
  busstand: s('MUVATTUPUZHA CENTRAL BUS STAND', 'മൂവാറ്റുപുഴ സെൻട്രൽ ബസ് സ്റ്റാൻഡ്', '#8e1b1b'),
  ticket: s('TICKET COUNTER', 'ടിക്കറ്റ് കൗണ്ടർ', '#12386b', '#ffffff', 'टिकट घर'),
  waiting: s('WAITING HALL', 'കാത്തിരിപ്പ് മുറി', '#12386b', '#ffffff', 'प्रतीक्षालय'),
  toilet: s('TOILETS', 'ശുചിമുറി', '#0b6e78'),
  busstop: s('BUS STOP', 'ബസ് സ്റ്റോപ്പ്', '#0e4c92'),
  airport: s('MUVATTUPUZHA INTERNATIONAL AIRPORT', 'മൂവാറ്റുപുഴ അന്താരാഷ്ട്ര വിമാനത്താവളം', '#eef2f4', '#17324a'),
  hospital: s('MUVATTUPUZHA MEDICAL COLLEGE HOSPITAL', 'മൂവാറ്റുപുഴ മെഡിക്കൽ കോളേജ് ആശുപത്രി', '#ffffff', '#b01e24'),
  police: s('POLICE STATION', 'പോലീസ് സ്റ്റേഷൻ', '#b01e24'),
  fire: s('FIRE & RESCUE', 'അഗ്നിരക്ഷാ നിലയം', '#c8230f', '#ffe08a'),
  post: s('POST OFFICE', 'പോസ്റ്റ് ഓഫീസ്', '#c4161c', '#ffd94a', 'डाक घर'),
  library: s('PUBLIC LIBRARY', 'പൊതു വായനശാല', '#e9e2cf', '#4a2412'),
  school: s('GOVT HIGHER SECONDARY SCHOOL', 'ഗവ. ഹയർ സെക്കൻഡറി സ്കൂൾ', '#f3e3a8', '#30407a'),
  university: s('MUVATTUPUZHA UNIVERSITY', 'മൂവാറ്റുപുഴ സർവകലാശാല', '#5a1f2a', '#f4dfae'),
  mall: s('MUVATTUPUZHA MALL', 'മൂവാറ്റുപുഴ മാൾ', '#1a1d24', '#ff8f5a'),
  cinema: s('MUVATTUPUZHA TALKIES', 'മൂവാറ്റുപുഴ ടാക്കീസ്', '#3b0a45', '#ffd23e'),
  stadium: s('MUVATTUPUZHA STADIUM', 'മൂവാറ്റുപുഴ സ്റ്റേഡിയം', '#14502e'),
  park: s('CENTRAL PARK', 'സെൻട്രൽ പാർക്ക്', '#1d4a28', '#f2e7b6'),
  harbour: s('MUVATTUPUZHA HARBOUR', 'മൂവാറ്റുപുഴ തുറമുഖം', '#0c3350'),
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
  ad3: s('Muvattupuzha Tea. Strong start.', 'മൂവാറ്റുപുഴ ചായ', '#1f5a34', '#ffe9a8'),
  poster1: s('Our city, our voice', 'നമ്മുടെ നഗരം, നമ്മുടെ ശബ്ദം', '#e06a1b', '#ffffff'),
  poster2: s('A vote for change', 'മാറ്റത്തിന് ഒരു വോട്ട്', '#1f7a4c', '#ffffff'),
  led: s('12076  EXPRESS   PF 1   ON TIME', '', '#0a0d0a', '#ff9d2e'),
  led2: s('MUVATTUPUZHA CENTRAL  മൂവാറ്റുപുഴ സെൻട്രൽ', '', '#0a0d0a', '#ff9d2e'),
  pf1: s('PLATFORM 1', 'പ്ലാറ്റ്‌ഫോം', '#12386b'), pf2: s('PLATFORM 2 / 3', 'പ്ലാറ്റ്‌ഫോം', '#12386b'), pf4: s('PLATFORM 4 / 5', 'പ്ലാറ്റ്‌ഫോം', '#12386b'),
  bay: s('BAY', 'ബേ', '#8e1b1b'),
  // Phase 2 shops
  tea2: s('Chayakkada', 'ചായക്കട', '#f1e2bd', '#7c1f1a'), tea3: s('Puzhayoram Tea Shop', 'പുഴയോരം ചായക്കട', '#1f5a34', '#ffe9a8'),
  bakery2: s('Madhuram Bakery', 'മധുരം ബേക്കറി', '#8e1b3a', '#ffe1c2'), bakery3: s('Palaharam Snacks', 'പലഹാരക്കട', '#f7ecd2', '#a33b12'),
  malabar: s('Malabar Hotel', 'മലബാർ ഹോട്ടൽ', '#12325a', '#ffd86b'), ruchi: s('Ruchi Restaurant', 'രുചി റെസ്റ്റോറന്റ്', '#b8321e', '#fff1d0'), thattu: s('Thattukada', 'തട്ടുകട', '#1b1c1e', '#ffcf3e'),
  super2: s('Muvattupuzha Supermarket', 'മൂവാറ്റുപുഴ സൂപ്പർമാർക്കറ്റ്', '#14643a', '#fff6c8'), super3: s('Nanma Stores', 'നന്മ സ്റ്റോഴ്സ്', '#f2efe4', '#1c4f8a'),
  medical2: s('Medical Store', 'മെഡിക്കൽ സ്റ്റോർ', '#0d7a3f', '#ffffff'), medical3: s('Jeevan Medicals', 'ജീവൻ മെഡിക്കൽസ്', '#eaf5f4', '#b01e24'),
  textiles2: s('Pattu Silks', 'പട്ട് സിൽക്സ്', '#f3e8d2', '#7a1550'), textiles3: s('Onam Textiles', 'ഓണം ടെക്സ്റ്റൈൽസ്', '#c4531a', '#fff0c4'),
  jewel2: s('Swarnam Jewellery', 'സ്വർണം ജ്വല്ലറി', '#0f3d38', '#f4cf6a'), jewel3: s('Muthu Gold', 'മുത്ത് ഗോൾഡ്', '#6b0f2a', '#ffe0a0'),
  mobile2: s('Phone Point', 'ഫോൺ പോയിന്റ്', '#e8481c', '#ffffff'),
  barber: s('Style Salon', 'സ്റ്റൈൽ സലൂൺ', '#1b2430', '#e9eef2'), barber2: s('Barber Shop', 'ബാർബർ ഷോപ്പ്', '#eef2f4', '#a11f2a'),
  hardware2: s('Muvattupuzha Paints & Tools', 'മൂവാറ്റുപുഴ പെയിന്റ്സ്', '#f0b41e', '#1c2f6b'),
  veg2: s('Fruits & Vegetables', 'പഴം പച്ചക്കറി', '#dfeccb', '#2a6320'),
  fish: s('Fresh Fish', 'പച്ച മീൻ', '#0c5478', '#ffffff'), fish2: s('Kadal Fish Stall', 'കടൽ മത്സ്യക്കട', '#e6f1f4', '#0c4a6e'),
  bank2: s('Muvattupuzha Co-operative Bank', 'മൂവാറ്റുപുഴ സഹകരണ ബാങ്ക്', '#f1ead6', '#7a1a1a'), books2: s('Akshara Books', 'അക്ഷര ബുക്സ്', '#274b3f', '#f6e7b8'),
  footwear2: s('Chuvadu Footwear', 'ചുവട് ഫുട്‌വെയർ', '#efe3cd', '#5a2a18'), tailor2: s('Thayyalkada', 'തയ്യൽക്കട', '#5a3a7a', '#f7ecff'), electric2: s('Velicham Lights', 'വെളിച്ചം ലൈറ്റ്സ്', '#17243c', '#ffe45c'),
  stationery: s('Vidya Stationery', 'വിദ്യ സ്റ്റേഷനറി', '#d3e6ef', '#20406e'), stationery2: s('Thoolika Stationery', 'തൂലിക സ്റ്റേഷനറി', '#a8243a', '#fff3e0'),
  lottery: s('Bhagyam Lottery', 'ഭാഗ്യം ലോട്ടറി', '#ffd21f', '#8a0f2c'), atm: s('ATM  24 HOURS', 'എ.ടി.എം', '#12386b', '#ffffff'),
  // Larger businesses
  petrol: s('MUVATTUPUZHA FUELS', 'മൂവാറ്റുപുഴ ഫ്യൂവൽസ്', '#0f5c3c', '#ffe45c'), workshop: s('Shakthi Motor Works', 'ശക്തി മോട്ടോർ വർക്സ്', '#233044', '#ffb52e'), fishmarket: s('FISH MARKET', 'മത്സ്യ മാർക്കറ്റ്', '#0c4a6e', '#ffffff'), parking: s('PARKING', 'പാർക്കിംഗ്', '#12386b', '#ffffff'),
  kayalgrand: s('KAYAL GRAND', 'കായൽ ഗ്രാൻഡ്', '#14181f', '#e8c98a'), neelagiri: s('HOTEL NEELAGIRI', 'ഹോട്ടൽ നീലഗിരി', '#20344f', '#f4ead2'), plaza: s('CITY PLAZA', 'സിറ്റി പ്ലാസ', '#f2f0ea', '#b3202a'), arcade: s('MALAYORAM ARCADE', 'മലയോരം ആർക്കേഡ്', '#2a2f36', '#ffffff'),
  mazha: s('MAZHA SOFTWARE', 'മഴ സോഫ്റ്റ്‌വെയർ', '#0f2438', '#8fd6e8'), megham: s('MEGHAM CLOUD', 'മേഘം ക്ലൗഡ്', '#f3f5f6', '#1f5fa8'), heights: s('MUVATTUPUZHA HEIGHTS', 'മൂവാറ്റുപുഴ ഹൈറ്റ്സ്', '#efe9dc', '#3a2a1c'), roof: s('ROOFTOP CAFE', 'റൂഫ്‌ടോപ്പ് കഫേ', '#1b1c1e', '#ffcf6a'),
  // Landmarks
  clinic: s('SANTHWANAM HOSPITAL', 'സാന്ത്വനം ആശുപത്രി', '#ffffff', '#0d6e78'), casualty: s('EMERGENCY', 'അത്യാഹിത വിഭാഗം', '#c8141e', '#ffffff'), college: s('MUVATTUPUZHA COLLEGE OF ENGINEERING', 'മൂവാറ്റുപുഴ എൻജിനീയറിംഗ് കോളേജ്', '#1c2f4a', '#f4dfae'), vidyalaya: s('MUVATTUPUZHA VIDYALAYA', 'മൂവാറ്റുപുഴ വിദ്യാലയ', '#f7f3e6', '#8a2a1c'),
  civil: s('CIVIL STATION', 'സിവിൽ സ്റ്റേഷൻ', '#efe6d2', '#40210a'), hall: s('COMMUNITY HALL', 'കമ്മ്യൂണിറ്റി ഹാൾ', '#7a2f0d', '#ffe9c4'), convention: s('MUVATTUPUZHA CONVENTION CENTRE', 'മൂവാറ്റുപുഴ കൺവെൻഷൻ സെന്റർ', '#10202c', '#f0f4f6'), garden: s('MUNICIPAL GARDEN', 'മുനിസിപ്പൽ ഉദ്യാനം', '#1d4a28', '#f2e7b6'),
  temple: s('KOVILAKAM TEMPLE', 'കോവിലകം ക്ഷേത്രം', '#f3e3b8', '#7a1a12'), church: s('HOLY CROSS CHURCH', 'ഹോളി ക്രോസ് പള്ളി', '#f4f1e8', '#23406b'), mosque: s('JUMA MASJID', 'ജുമാ മസ്ജിദ്', '#0f5c3c', '#f4f1e0'), promenade: s('MUVATTUPUZHA PROMENADE', 'മൂവാറ്റുപുഴ തീരം', '#12394a', '#f4ead2'),
  // Roads
  dHospital: s('Hospital', 'ആശുപത്രി', '#0b5b38'), dHarbour: s('Harbour', 'തുറമുഖം', '#0b5b38'), dSouth: s('Thenpuzha', 'തെൻപുഴ', '#0b5b38'), slow: s('GO SLOW', 'പതുക്കെ പോകുക', '#f0c420', '#151515'), height: s('HEIGHT LIMIT 5.5 m', 'ഉയര പരിധി 5.5 m', '#f0c420', '#151515'),
  sAngadi: s('Angadi Road', 'അങ്ങാടി റോഡ്', '#0f4a7a'), sDepot: s('Depot Road', 'ഡിപ്പോ റോഡ്', '#0f4a7a'), sTerminal: s('Terminal Road', 'ടെർമിനൽ റോഡ്', '#0f4a7a'), sNila: s('Muvattupuzha Avenue', 'മൂവാറ്റുപുഴ അവന്യൂ', '#0f4a7a'), sStation: s('Railway Station Road', 'റെയിൽവേ സ്റ്റേഷൻ റോഡ്', '#0f4a7a'), sMahakavi: s('Mahakavi Road', 'മഹാകവി റോഡ്', '#0f4a7a'), sKayal: s('Kayal Road', 'കായൽ റോഡ്', '#0f4a7a'), sTharakan: s('Tharakan Street', 'തരകൻ സ്ട്രീറ്റ്', '#0f4a7a'), sVeliyil: s('Veliyil Lane', 'വെളിയിൽ ലെയ്ൻ', '#0f4a7a'), sTheeram: s('Theeram Road', 'തീരം റോഡ്', '#0f4a7a'), sHarbour: s('Harbour Road', 'ഹാർബർ റോഡ്', '#0f4a7a'),
  plate1: s('12 / 408', '', '#f4efe2', '#1c2f4a'), plate2: s('MUVATTUPUZHA 27', '', '#23211f', '#e8c98a'), plate3: s('KRISHNA 9', '', '#0f4a7a', '#ffffff'),
} as const satisfies Record<string, Sign>;

export type SignId = keyof typeof SIGNS;
export const SIGN_IDS = Object.keys(SIGNS) as SignId[];
export const ATLAS = { cols: 5, rows: 32, cellW: 512, cellH: 128, width: 2560, height: 4096 };
/** Boards for each trade, so the sign always matches what is sold below it. */
export const TRADE_SIGNS: Record<ShopKind, SignId[]> = {
  tea: ['tea', 'tea2', 'tea3'], bakery: ['bakery', 'bakery2', 'bakery3'], restaurant: ['malabar', 'hotel', 'biriyani', 'ruchi', 'thattu'], super: ['super', 'super2', 'super3'], medical: ['medical', 'medical2', 'medical3'],
  textiles: ['textiles', 'textiles2', 'textiles3'], jewel: ['jewel', 'jewel2', 'jewel3'], mobile: ['mobile', 'mobile2'], barber: ['barber', 'barber2'], hardware: ['hardware', 'hardware2'], veg: ['veg', 'veg2', 'fruit'], fish: ['fish', 'fish2'],
  bank: ['bank', 'bank2'], books: ['books', 'books2'], studio: ['studio'], footwear: ['footwear', 'footwear2'], tailor: ['tailor', 'tailor2'], optic: ['optic'], electric: ['electric', 'electric2'], stationery: ['stationery', 'stationery2'], lottery: ['lottery'], atm: ['atm'],
};
export const STREET_SIGNS: Record<string, SignId> = { 'Angadi Road': 'sAngadi', 'Depot Road': 'sDepot', 'Terminal Road': 'sTerminal', 'Muvattupuzha Avenue': 'sNila', 'Railway Station Road': 'sStation', 'Mahakavi Road': 'sMahakavi', 'Kayal Road': 'sKayal', 'Tharakan Street': 'sTharakan', 'Veliyil Lane': 'sVeliyil', 'Theeram Road': 'sTheeram', 'Harbour Road': 'sHarbour' };

/** UV rectangle [u0, v0, u1, v1] of a sign in the atlas. */
export function signUv(id: SignId): [number, number, number, number] {
  const i = SIGN_IDS.indexOf(id), c = i % ATLAS.cols, r = Math.floor(i / ATLAS.cols), e = 0.0008;
  return [c / ATLAS.cols + e, 1 - (r + 1) / ATLAS.rows + e, (c + 1) / ATLAS.cols - e, 1 - r / ATLAS.rows - e];
}
