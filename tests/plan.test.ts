import { beforeAll, describe, expect, it } from 'vitest';
import { DISTRICTS, SITES } from '../src/config/masterplan';
import { ROADS } from '../src/config/roadClasses';
import { WORLD } from '../src/config/world';
import { buildPlan, heightAt, type WorldPlan } from '../src/world/generation/plan';
import { riverDist } from '../src/infrastructure/waterways/river';
import { trimmed } from '../src/infrastructure/roads/network';
import { distToLine } from '../src/utils/spline';

let plan: WorldPlan;
beforeAll(() => {
  const t = performance.now();
  plan = buildPlan(WORLD.seed).plan;
  console.log(`plan ${(performance.now() - t).toFixed(0)} ms, nodes ${plan.roads.nodes.length}, edges ${plan.roads.edges.length}, km ${(plan.roads.edges.reduce((s, e) => s + e.len, 0) / 1000).toFixed(1)}, lots ${plan.lots.length}`);
  const by: Record<string, number> = {};
  for (const l of plan.lots) by[l.district] = (by[l.district] ?? 0) + 1;
  console.log(JSON.stringify(by));
}, 60000);

describe('master plan', () => {
  it('tiles the whole map with 18 districts and no gaps or overlaps', () => {
    expect(DISTRICTS).toHaveLength(18);
    for (let x = -2040; x < 2048; x += 32) for (let z = -2040; z < 2048; z += 32) {
      const n = DISTRICTS.flatMap((d) => d.rects).filter((r) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3]).length;
      if (n !== 1) throw new Error(`${n} districts at ${x},${z}`);
    }
  });
});

describe('roads', () => {
  it('are one connected network that reaches every district and site', () => {
    const { nodes, edges } = plan.roads;
    const seen = new Set([edges[0]!.a]), stack = [edges[0]!.a];
    while (stack.length) for (const e of nodes[stack.pop()!]!.edges) for (const m of [edges[e]!.a, edges[e]!.b]) if (!seen.has(m)) { seen.add(m); stack.push(m); }
    expect(seen.size).toBe(nodes.length);
    const near = (x: number, z: number) => Math.min(...edges.flatMap((e) => e.pts.map((p) => Math.hypot(p.x - x, p.z - z))));
    expect(DISTRICTS.map((d) => [d.id, Math.round(near(...d.spawn))] as const).filter(([, m]) => m > 45)).toEqual([]);
    for (const s of SITES) {
      const dist = Math.min(...edges.flatMap((e) => e.pts.map((p) => Math.hypot(Math.max(s.rect[0] - p.x, 0, p.x - s.rect[2]), Math.max(s.rect[1] - p.z, 0, p.z - s.rect[3])))));
      expect(dist, s.id).toBeLessThan(45);
    }
  });
  it('meet at matching heights with no steps and drivable grades', () => {
    for (const n of plan.roads.nodes) for (const i of n.edges) {
      const e = plan.roads.edges[i]!, p = e.a === n.id ? e.pts[0]! : e.pts[e.pts.length - 1]!;
      expect(Math.abs(p.y - n.y), `node ${n.id} ${e.name} at ${n.x.toFixed()},${n.z.toFixed()}`).toBeLessThan(0.15);
    }
    for (const e of plan.roads.edges) for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1]!, b = e.pts[i]!;
      expect(Math.abs(b.y - a.y) / Math.max(3, Math.hypot(b.x - a.x, b.z - a.z)), `${e.name} ${a.x.toFixed()},${a.z.toFixed()}`).toBeLessThan(0.11);
    }
  });
  it('cross water only on decks with boat clearance, and the railway only on bridges or the level crossing', () => {
    for (const e of plan.roads.edges) for (const p of e.pts) {
      if (riverDist(plan.river, p.x, p.z) < 0) expect(p.y, `${e.name} ${p.x.toFixed()},${p.z.toFixed()}`).toBeGreaterThan(7.5);
      if (!e.level && distToLine(plan.rail, p.x, p.z).d < 4) expect(p.e, `${e.name} ${p.x.toFixed()},${p.z.toFixed()}`).toBeGreaterThan(7);
    }
  });
  it('sit on the terrain wherever they are at grade', () => {
    for (const e of plan.roads.edges) for (const p of trimmed(e)) if (!p.deck && p.e < 0.5) {
      const gap = p.y - heightAt(plan, p.x, p.z);
      expect(gap, `${e.name} ${p.x.toFixed()},${p.z.toFixed()}`).toBeGreaterThan(0.02);
      expect(gap, `${e.name} ${p.x.toFixed()},${p.z.toFixed()}`).toBeLessThan(0.9);
    }
  });
});

describe('plots', () => {
  it('never overlap roads, water, rail or each other, and never float', () => {
    const cells = new Map<string, number>();
    plan.lots.forEach((l, i) => {
      const c = Math.cos(l.yaw), s = Math.sin(l.yaw);
      for (const u of [-0.45, 0, 0.45]) for (const v of [-0.45, 0, 0.45]) {
        const x = l.x + u * l.w * c + v * l.d * s, z = l.z - u * l.w * s + v * l.d * c;
        expect(riverDist(plan.river, x, z)).toBeGreaterThan(8);
        expect(distToLine(plan.rail, x, z).d).toBeGreaterThan(8);
        expect(l.y - heightAt(plan, x, z)).toBeLessThan(2);
        const k = `${Math.floor(x)},${Math.floor(z)}`;
        expect(cells.get(k) ?? i).toBe(i);
        cells.set(k, i);
      }
    });
  });
  it('leave the carriageway clear', () => {
    const hash = new Map<string, WorldPlan['lots']>();
    for (const l of plan.lots) { const k = `${Math.floor(l.x / 64)},${Math.floor(l.z / 64)}`; (hash.get(k) ?? hash.set(k, []).get(k)!).push(l); }
    let bad = 0;
    for (const e of plan.roads.edges) for (const p of e.pts) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++)
      for (const l of hash.get(`${Math.floor(p.x / 64) + a},${Math.floor(p.z / 64) + b}`) ?? []) {
        const dx = p.x - l.x, dz = p.z - l.z, c = Math.cos(l.yaw), s = Math.sin(l.yaw);
        const lx = Math.abs(dx * c - dz * s), lz = Math.abs(dx * s + dz * c);
        if (Math.hypot(Math.max(0, lx - l.w / 2), Math.max(0, lz - l.d / 2)) < ROADS[e.cls].half) bad++;
      }
    expect(bad).toBe(0);
  });
});
