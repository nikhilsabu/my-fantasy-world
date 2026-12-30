import { expect, it } from 'vitest';
import { WORLD } from '../src/config/world';
import { buildLaneGraph, turnsAt } from '../src/infrastructure/roads/laneGraph';
import { buildPlan } from '../src/world/generation/plan';

it('paints on the road only the turns that the lanes really lead to', () => {
  const g = buildPlan(WORLD.seed).plan.roads, { lanes, connectors } = buildLaneGraph(g), real = new Map<string, number>(), bad: string[] = [];
  for (const c of connectors) {
    const bit = { left: 1, straight: 2, right: 4, uturn: 0, merge: 0, diverge: 0 }[c.turn], k = `${c.node}:${lanes[c.from]!.edge}`;
    if (c.node >= 0 && g.nodes[c.node]!.edges.length > 2) real.set(k, (real.get(k) ?? 0) | bit);
  }
  for (const [k, m] of real) { const [n, e] = k.split(':').map(Number) as [number, number], t = turnsAt(g, n, e); if (t !== m) bad.push(`${k} painted ${t}, lanes ${m}`); }
  console.log(`checked ${real.size} approaches`);
  expect(real.size).toBeGreaterThan(200);
  expect(bad).toEqual([]);
}, 60000);
