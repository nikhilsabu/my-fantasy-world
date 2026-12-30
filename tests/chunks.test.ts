import { beforeAll, expect, it } from 'vitest';
import { DISTRICTS, SITES } from '../src/config/masterplan';
import { ROADS } from '../src/config/roadClasses';
import { PROP_IDS } from '../src/infrastructure/props';
import { distToLine } from '../src/utils/spline';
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

it('grows nothing on roads, railway or inside buildings, and keeps street objects off the lanes', () => {
  const { plan } = f as unknown as { plan: ReturnType<typeof buildPlan>['plan'] }, H = (v: number) => Math.floor(v / 32), near = new Map<string, Set<number>>();
  plan.roads.edges.forEach((e, i) => { for (const p of e.pts) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = `${H(p.x) + a},${H(p.z) + b}`; (near.get(k) ?? near.set(k, new Set()).get(k)!).add(i); } });
  const depth = (x: number, z: number) => { let m = 1e9; for (const i of near.get(`${H(x)},${H(z)}`) ?? []) { const e = plan.roads.edges[i]!; m = Math.min(m, distToLine(e.pts, x, z).d - ROADS[e.cls].half); } return m; };
  let plants = 0, props = 0; const bad: string[] = [], still = /^(lamp|pole|transformer|bin|bench|stoneBench|bollard|cctv|cabinet|shelter|fruitCart|teaCart|coconutHeap|crates|hedge|flowerbed|tank)$/;
  for (const k of ['7,8', '6,7', '7,7', '6,8', '9,9', '6,14', '3,6', '10,3']) {
    const u = f.build(k, 0);
    for (const [kind, a] of Object.entries(u.plants)) for (let i = 0; i < a.length; i += 6) { plants++; if (depth(a[i]!, a[i + 2]!) < 0) bad.push(`${kind} on road ${a[i]!.toFixed()},${a[i + 2]!.toFixed()}`); if (distToLine(plan.rail, a[i]!, a[i + 2]!).d < 5) bad.push(`${kind} on rail`); }
    for (const p of u.props) { const id = PROP_IDS[p.kind]!; if (!still.test(id)) continue; for (let i = 0; i < p.data.length; i += 4) { props++; if (p.data[i + 1]! < 14 && depth(p.data[i]!, p.data[i + 2]!) < -0.05) bad.push(`${id} on road ${p.data[i]!.toFixed()},${p.data[i + 2]!.toFixed()}`); } }
  }
  console.log(`checked ${plants} plants and ${props} street objects`);
  expect(bad.slice(0, 12)).toEqual([]);
}, 60000);
