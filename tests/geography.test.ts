import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { assemble, undelta, type Geo } from '../src/geo/data';
import { Ground, toLonLat } from '../src/geo/ground';

const file = (n: string) => new URL(`../public/geo/muvattupuzha/${n}`, import.meta.url);
const bytes = (n: string) => { const b = gunzipSync(readFileSync(file(n))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
let geo: Geo, ground: Ground;
beforeAll(() => { geo = assemble(JSON.parse(readFileSync(file('map.json'), 'utf8')), bytes('terrain.bin'), bytes('hills.bin'), bytes('surfaces.bin')); ground = new Ground(geo); });
const points = (p: number[]) => Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3] / 100, p[i * 3 + 1] / 100, p[i * 3 + 2] / 100]);
/** The river bridges, by OpenStreetMap way */
const RIVER_BRIDGES = ['154315054', '154317171', '284833205', '284833216', '288154048', '800316564'];

describe('Muvattupuzha geography', () => {
  it('undoes the height encoding, also where a difference wraps round', () => {
    expect([...undelta(Int16Array.from([100, 5, -30000, 10000 - 32768 - 32768 + 32768]), 2, 1)]).toEqual([100, 105, -30000, 12768]);
  });
  it('puts the centre and the confluence where they are on Earth', () => {
    const [lon, lat] = toLonLat(geo.map, 0, 0); expect(lon).toBeCloseTo(geo.map.centre[0], 6); expect(lat).toBeCloseTo(geo.map.centre[1], 6);
    expect(geo.map.labels.some((l) => l.name === 'Triveni Sangamam' && ground.water(l.x, l.z))).toBe(true);
  });
  it('joins the road network: nearly all of it can be reached from Nehru Circle', () => {
    const parent = new Map<string, string>(), find = (a: string): string => { let r = a; while (parent.get(r) !== r) r = parent.get(r)!; while (parent.get(a) !== r) { const n = parent.get(a)!; parent.set(a, r); a = n; } return r; };
    const km = (p: number[][]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0) / 1000, key = (q: number[]) => `${q[0].toFixed(2)},${q[1].toFixed(2)},${q[2].toFixed(1)}`;
    const roads = geo.map.roads.map((r) => ({ r, p: points(r.p) }));
    for (const { p } of roads) p.forEach((q, i) => { const k = key(q); if (!parent.has(k)) parent.set(k, k); if (i) parent.set(find(k), find(key(p[i - 1]))); });
    const start = roads.filter(({ r }) => r.ring).sort((a, b) => Math.hypot(a.p[0][0], a.p[0][1]) - Math.hypot(b.p[0][0], b.p[0][1]))[0], home = find(key(start.p[0])); let all = 0, joined = 0;
    for (const { p } of roads) { const l = km(p); all += l; if (find(key(p[0])) === home) joined += l; }
    console.log(`reachable from Nehru Circle: ${joined.toFixed(1)} of ${all.toFixed(1)} km`);
    expect(joined / all).toBeGreaterThan(.93);
  });
  it('keeps every major road at a slope a bus can climb', () => {
    let worst = 0; for (const r of geo.map.roads) if (r.k >= 4) { const p = points(r.p); for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d > 3) worst = Math.max(worst, Math.abs(p[i][2] - p[i - 1][2]) / d); } }
    expect(worst).toBeLessThan(.125);
  });
  it('keeps the ground below the roads, across their full width', () => {
    let n = 0, buried = 0, worst = 0;
    for (const r of geo.map.roads) { if (r.tunnel) continue; const p = points(r.p); for (let i = 1; i < p.length; i++) { const [x0, z0, y0] = p[i - 1], [x1, z1, y1] = p[i], l = Math.hypot(x1 - x0, z1 - z0); if (l < .5) continue; for (const u of [-.9, 0, .9]) { const x = (x0 + x1) / 2 - (z1 - z0) / l * u * r.w / 2, z = (z0 + z1) / 2 + (x1 - x0) / l * u * r.w / 2, over = ground.terrain(x, z) - Math.max((y0 + y1) / 2, ground.road(x, z)?.y ?? -99); n++; if (over > 0) { buried++; worst = Math.max(worst, over); } } } }
    console.log(`${buried} of ${n} road samples lie under the ground, worst ${worst.toFixed(2)} m`); expect(buried / n).toBeLessThan(.002);
  });
  it('carries six bridges over the rivers, clear of the water, with ground at both ends', () => {
    expect(geo.map.bridges.filter((b) => b.overRiver).map((b) => b.way).sort()).toEqual([...RIVER_BRIDGES].sort());
    for (const b of geo.map.bridges.filter((q) => q.overRiver)) {
      const r = geo.map.roads.find((q) => q.id === b.way)!, p = points(r.p).filter((_, i) => +r.f[i] & 1), wet = p.filter(([x, z]) => ground.water(x, z));
      expect(wet.length, b.name ?? b.way).toBeGreaterThan(2); for (const [x, z, y] of wet) expect(y - ground.riverLevel(x, z)).toBeGreaterThan(4.5);
      for (const [x, z, y] of [p[0], p[p.length - 1]]) expect(ground.water(x, z)).toBe(false), expect(Math.abs(y - ground.terrain(x, z))).toBeLessThan(3.5);
    }
  });
  it('lets the rivers run downhill to the west', () => {
    const at = (n: string) => { const l = geo.map.labels.find((q) => q.name === n)!; return ground.riverLevel(l.x, l.z); };
    expect(at('Kaliyar River')).toBeGreaterThanOrEqual(at('Triveni Sangamam')); expect(at('Thodupuzha River')).toBeGreaterThanOrEqual(at('Triveni Sangamam')); expect(at('Triveni Sangamam')).toBeGreaterThan(at('Muvattupuzha River'));
  });
});
