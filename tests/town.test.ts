import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { construct, type Sign } from '../src/geo/architecture';
import { assemble, type Geo } from '../src/geo/data';
import { Ground } from '../src/geo/ground';
import { Builder } from '../src/geo/mesh';
import { inside, LAND, readPlants, Routes, Town, type TownFile } from '../src/geo/town';

const file = (n: string) => new URL(`../public/geo/muvattupuzha/${n}`, import.meta.url), json = (n: string) => JSON.parse(readFileSync(file(n), 'utf8'));
const bytes = (n: string) => { const b = gunzipSync(readFileSync(file(n))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
let geo: Geo, ground: Ground, town: Town;
beforeAll(() => { geo = assemble(json('map.json'), bytes('terrain.bin'), bytes('hills.bin'), bytes('surfaces.bin')); ground = new Ground(geo); town = new Town(json('town.json') as TownFile, new Uint8Array(bytes('land.bin')), readPlants(bytes('plants.bin'))); });
/** Points every half metre along the outline */
const outline = (r: [number, number][]) => r.flatMap(([x, z], i) => { const [p, q] = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(p - x, q - z) / .5)); return Array.from({ length: n }, (_, k) => [x + (p - x) * k / n, z + (q - z) * k / n]); });

describe('Muvattupuzha town', () => {
  it('keeps buildings off the roads and out of the rivers', () => {
    const on = town.buildings.filter((b) => outline(b.ring).some(([x, z]) => { const r = ground.road(x, z, Infinity, -.05); return r && r.road.k >= 0; })), wet = town.buildings.filter((b) => ground.water(b.x, b.z));
    console.log(`${town.buildings.length} buildings, on a road: ${on.map((b) => b.osm || b.id)}, in water: ${wet.map((b) => b.osm || b.id)}`); expect(on.length).toBe(0); expect(wet.length).toBe(0);
  });
  it('stands every building on the ground', () => {
    let gap = -99, buried = 0; for (const b of town.buildings) { const h = outline(b.ring).map(([x, z]) => ground.terrain(x, z)); gap = Math.max(gap, b.bottom - Math.min(...h)); if (b.y < Math.max(...h) - 1.2) buried++; }
    console.log(`largest gap under a wall ${gap.toFixed(2)} m, ground above the floor at ${buried} buildings on steep plots`); expect(gap).toBeLessThan(-.3); expect(buried).toBeLessThan(town.buildings.length * .01);
  });
  it('says for every building whether it is mapped, and adds estimated homes only where nothing is mapped', () => {
    const count = [0, 1, 2].map((s) => town.buildings.filter((b) => b.sure === s).length); expect(count[0]).toBeGreaterThan(2500); expect(town.buildings.filter((b) => b.sure === 0).every((b) => /^w\d+$/.test(b.osm))).toBe(true);
    const extra = town.buildings.filter((b) => b.sure === 2); expect(extra.every((b) => !b.osm && !b.signs.length)).toBe(true); expect(extra.filter((b) => { const l = town.landAt(b.x, b.z); return l === LAND.paddy || l === LAND.wetland; }).length).toBe(0);
    const hit = extra.filter((b) => town.near(b.x, b.z, 25).some((o) => o !== b && b.ring.some(([x, z]) => inside(o.ring, x, z)))); expect(hit.length).toBe(0);
  });
  it('shows no name on a private house', () => { expect(town.buildings.filter((b) => b.kind === 'house' && b.signs.length).length).toBe(0); });
  it('plants nothing on roads, in buildings or in the river', () => {
    const P = town.plants; let road = 0, house = 0, water = 0; for (let i = 0; i < P.n; i++) { const x = P.x[i] / 10 - 3000, z = P.z[i] / 10 - 3000; if (ground.road(x, z)) road++; if (town.at(x, z)) house++; if (ground.water(x, z)) water++; }
    const kinds = town.file.plants.map((k, j) => `${k} ${P.kind.reduce((s, v) => s + +(v === j), 0)}`); console.log(`${P.n} plants (${kinds.join(', ')}); on a road ${road}, in a building ${house}, in water ${water}`);
    expect(road).toBe(0); expect(house).toBe(0); expect(water).toBe(0); expect(town.file.cells.reduce((a, b) => a + b, 0)).toBe(P.n);
  });
  it('builds sound shapes close by and far off', () => {
    const stray: string[] = []; let near = 0, far = 0, most = 0; const signs: Sign[] = [];
    for (const b of town.buildings) for (const close of [true, false]) {
      const m = new Builder(); construct(b, { m, signs, near: close, ground: (x, z) => ground.terrain(x, z) }); const t = m.i.length / 3; if (close) { near += t; most = Math.max(most, t); } else far += t; expect(t).toBeGreaterThan(5);
      let low = Infinity, out = 0; for (let i = 0; i < m.p.length; i += 3) { if (!Number.isFinite(m.p[i] + m.p[i + 1] + m.p[i + 2])) throw new Error(`broken point in ${b.osm || b.id} ${b.kind}`); low = Math.min(low, m.p[i + 1]); out = Math.max(out, b.box[0] - m.p[i], m.p[i] - b.box[2], b.box[1] - m.p[i + 2], m.p[i + 2] - b.box[3]); }
      if (close && !b.plot) for (let i = 0; i < m.p.length; i += 3) if (m.p[i + 1] < b.y + 2 && m.p[i + 1] > b.y + .7) { const r = ground.road(m.p[i], m.p[i + 2], Infinity, -.4); if (r && r.road.k >= 1 && !r.deck) { stray.push(`${b.osm || b.id} ${b.kind}`); break; } }
            expect(low, `${b.osm || b.id} ${b.kind} floats`).toBeLessThan(Math.min(...b.ring.map(([x, z]) => ground.terrain(x, z)))); expect(out, `${b.osm || b.id} ${b.kind} reaches too far`).toBeLessThan(b.kind === 'house' ? 16 : 12);
    }
    console.log(`walls of ${stray.length} buildings touch a road: ${stray}`); expect(stray.length).toBe(0);
    console.log(`triangles: ${near} with full detail (at most ${most} in one building), ${far} from afar, ${signs.length} boards`);
  }, 60000);
  it('finds a way from Nehru Circle to every landmark', () => {
    const routes = new Routes(ground); expect(town.landmarks.length).toBeGreaterThan(30);
    for (const l of town.landmarks) { expect(l.osm).toMatch(/^[nw]\d+$/); const r = routes.find([-4, -7], [l.x, l.z]); expect(r, l.name).not.toBeNull(); const end = r!.points[r!.points.length - 1]; expect(Math.hypot(end[0] - l.x, end[2] - l.z), l.name).toBeLessThan(160); expect(r!.length).toBeLessThan(Math.hypot(l.x + 4, l.z + 7) * 2.6 + 600); }
  });
});
