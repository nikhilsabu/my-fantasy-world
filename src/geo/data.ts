/** Loads the files that tools/geo/build.py makes. World space: 1 unit = 1 metre, +x east, +z south. */
export interface GeoRoad {
  /** OpenStreetMap way */
  id: string;
  /** highway class */
  c: string;
  /** rank: 6 national highway to 0 track, -1 for footpaths */
  k: number;
  /** width in metres */
  w: number;
  /** lanes in total */
  l: number;
  /** x, z, height in centimetres */
  p: number[];
  /** one digit per point: 1 bridge, 2 junction, 4 major junction */
  f: string;
  n?: string; m?: string; r?: string;
  oneway?: 1; marks?: 1; tunnel?: 1; loose?: 1; ring?: 1;
}
export interface GeoLabel { kind: 'place' | 'junction' | 'bridge' | 'river'; name: string; ml?: string; x: number; y: number; z: number; big?: boolean; way?: string; length?: number }
export interface GeoBridge { way: string; name: string | null; length: number; overRiver: boolean; clearance: number | null; x: number; y: number; z: number }
interface Ring { half: number; cell: number; hole: number }
export interface GeoMap {
  name: string; centre: [number, number]; lonlat: number[][]; size: number; cell: number; grid: number; osm: string;
  rings: Ring[]; level: { cell: number; values: number[] };
  surfaces: Record<'corners' | 'islands' | 'water', [vertices: number, stride: number, triangles: number]>;
  islandEdges: [number, number, number][][]; piers: number[][]; bridges: GeoBridge[]; aqueducts: number[][][];
  labels: GeoLabel[]; crossings: number[][]; signals: number[][]; boundary: number[][][]; report: Record<string, unknown>; roads: GeoRoad[];
}
export interface Surface { v: Float32Array; stride: number; i: Uint32Array }
export interface Geo { map: GeoMap; heights: Float32Array; rings: { ring: Ring; n: number; h: Float32Array }[]; corners: Surface; islands: Surface; water: Surface }

async function unpack(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2);
  // Some hosts undo the compression on the way, so look at the bytes and not at the name.
  if (h[0] !== 0x1f || h[1] !== 0x8b) return b;
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Rows are stored as differences from the cell to the west. */
export function undelta(src: Int16Array, n: number, scale: number): Float32Array {
  const out = new Float32Array(src.length);
  for (let r = 0; r < n; r++) for (let c = 0, v = 0; c < n; c++) { v = (v + src[r * n + c]) << 16 >> 16; out[r * n + c] = v * scale; }
  return out;
}

export function readSurfaces(map: GeoMap, buf: ArrayBuffer) {
  let at = 0;
  const kinds = ['corners', 'islands', 'water'] as const;
  const v = kinds.map((k) => { const [n, s] = map.surfaces[k], a = new Float32Array(buf, at, n * s); at += a.byteLength; return a; });
  const i = kinds.map((k) => { const a = new Uint32Array(buf, at, map.surfaces[k][2] * 3); at += a.byteLength; return a; });
  return Object.fromEntries(kinds.map((k, j) => [k, { v: v[j], stride: map.surfaces[k][1], i: i[j] }])) as Record<typeof kinds[number], Surface>;
}

export function assemble(map: GeoMap, terrain: ArrayBuffer, hills: ArrayBuffer, surfaces: ArrayBuffer): Geo {
  const heights = undelta(new Int16Array(terrain), map.grid, 0.01);
  let at = 0;
  const rings = map.rings.map((ring) => { const n = 2 * ring.half / ring.cell + 1, h = undelta(new Int16Array(hills, at, n * n), n, 0.1); at += n * n * 2; return { ring, n, h }; });
  return { map, heights, rings, ...readSurfaces(map, surfaces) };
}

export const GEO_BASE = 'geo/muvattupuzha/';
export async function loadGeo(progress: (done: number) => void): Promise<Geo> {
  let n = 0; const tick = <T,>(p: Promise<T>) => p.then((v) => { progress(++n / 4); return v; });
  const [map, terrain, hills, surfaces] = await Promise.all([
    tick(fetch(GEO_BASE + 'map.json').then((r) => { if (!r.ok) throw new Error(`map.json: ${r.status}`); return r.json() as Promise<GeoMap>; })),
    tick(unpack(GEO_BASE + 'terrain.bin')), tick(unpack(GEO_BASE + 'hills.bin')), tick(unpack(GEO_BASE + 'surfaces.bin')),
  ]);
  return assemble(map, terrain, hills, surfaces);
}
