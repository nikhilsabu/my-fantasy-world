import { WORLD } from '../config/world';
import type { Teleport } from '../config/masterplan';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { useGame } from '../stores/game';
import { buildTeleports } from '../world/generation/arrivals';
import { heightAt, type WorldPlan } from '../world/generation/plan';

export { nearestRoad } from '../world/generation/arrivals';

/** Things that live as long as the page: the worker, the plan and the physics world. */
export interface Session { plan: WorldPlan; worker: Worker; physics: PhysicsWorld; teleports: Teleport[] }
let current: Promise<Session> | null = null;

export function startSession(): Promise<Session> {
  return (current ??= new Promise<Session>((resolve, reject) => {
    const worker = new Worker(new URL('../world/generation/worker.ts', import.meta.url), { type: 'module' });
    const physics = PhysicsWorld.create();
    const on = (e: MessageEvent) => {
      const m = e.data;
      if (m.type === 'progress') useGame.getState().set({ loadLabel: m.label, loadProgress: m.f * 0.7 });
      else if (m.type === 'plan') { worker.removeEventListener('message', on); physics.then((p) => resolve({ plan: m.plan, worker, physics: p, teleports: buildTeleports(m.plan) }), reject); }
      else if (m.type === 'error') reject(new Error(m.message));
    };
    worker.addEventListener('message', on);
    worker.onerror = (e) => reject(new Error(e.message || 'The world generator could not start'));
    worker.postMessage({ type: 'init', seed: WORLD.seed });
  }));
}

export const groundAt = (plan: WorldPlan, x: number, z: number) => heightAt(plan, x, z);
