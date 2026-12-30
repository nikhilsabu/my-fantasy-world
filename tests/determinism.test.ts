import { expect, it } from 'vitest';
import { WORLD } from '../src/config/world';
import { buildPlan } from '../src/world/generation/plan';

it('builds the same world for a seed and a different one for another seed', () => {
  const a = buildPlan(WORLD.seed).plan, b = buildPlan(WORLD.seed).plan, c = buildPlan('other').plan;
  expect(b.lots).toEqual(a.lots);
  expect(Buffer.compare(Buffer.from(b.heights.buffer), Buffer.from(a.heights.buffer))).toBe(0);
  expect(c.lots.length).not.toBe(a.lots.length);
}, 60000);
