import { beforeAll, expect, it } from 'vitest';
import { DISTRICTS, SITES } from '../src/config/masterplan';
import { WORLD } from '../src/config/world';
import { SIGN_IDS, ATLAS } from '../src/config/signs';
import { ChunkFactory, type UnitData } from '../src/world/generation/chunk';
import { buildPlan } from '../src/world/generation/plan';

let f: ChunkFactory;
beforeAll(() => { const p = buildPlan(WORLD.seed); f = new ChunkFactory(p.plan, p.occ, p.land); }, 60000);
const finite = (a?: Float32Array | null) => !a || a.every(Number.isFinite);
const check = (u: UnitData) => {
  expect(finite(u.city?.position) && finite(u.city?.uv) && finite(u.road?.position) && finite(u.terrain?.position) && finite(u.solids) && finite(u.walk), u.key).toBe(true);
  if (u.city) expect(Math.max(...[0, u.city.index.length - 1].map((i) => u.city!.index[i]!))).toBeLessThan(u.city.position.length / 3);
  return { key: u.key, lod: u.lod, tris: Math.round(((u.city?.index.length ?? 0) + (u.road?.index.length ?? 0) + (u.terrain?.index.length ?? 0)) / 3), plants: Object.values(u.plants).reduce((s, a) => s + a.length / 6, 0) };
};
it('builds valid geometry for the chunk at every district spawn, at every level of detail', () => {
  const rows: string[] = [];
  for (const d of DISTRICTS) { const k = `${Math.floor((d.spawn[0] + 2048) / 256)},${Math.floor((d.spawn[1] + 2048) / 256)}`; const r = ([0, 1, 2] as const).map((l) => check(f.build(k, l))); rows.push(`${d.id} ${r.map((q) => q.tris).join('/')} plants ${r[0]!.plants}`); expect(r[2]!.tris).toBeLessThan(r[0]!.tris); }
  console.log(rows.join('\n'));
}, 60000);
it('builds every landmark site', () => { console.log(SITES.map((s) => `${s.id} ${([0, 1, 2] as const).map((l) => check(f.build(`site:${s.id}`, l)).tris).join('/')}`).join('\n')); }, 60000);
it('keeps every sign inside the atlas', () => expect(SIGN_IDS.length).toBeLessThanOrEqual(ATLAS.cols * ATLAS.rows));
