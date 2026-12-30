/// <reference lib="webworker" />
import { ChunkFactory, transferables } from './chunk';
import { buildPlan } from './plan';

/** World generation runs here, so streaming never blocks the frame loop. */
export type ToWorker = { type: 'init'; seed: string } | { type: 'build'; key: string; lod: 0 | 1 | 2; id: number };
let factory: ChunkFactory | null = null;

self.onmessage = (ev: MessageEvent<ToWorker>) => {
  const m = ev.data;
  try {
    if (m.type === 'init') {
      const { plan, occ, land } = buildPlan(m.seed, (label, f) => postMessage({ type: 'progress', label, f }));
      factory = new ChunkFactory(plan, occ, land);
      postMessage({ type: 'plan', plan });
    } else if (factory) {
      const t = performance.now(), unit = factory.build(m.key, m.lod);
      postMessage({ type: 'unit', id: m.id, unit, ms: performance.now() - t }, { transfer: transferables(unit) });
    }
  } catch (e) { postMessage({ type: 'error', id: m.type === 'build' ? m.id : -1, message: e instanceof Error ? `${e.message}\n${e.stack}` : String(e) }); }
};
