import { DISTRICTS, SITES } from '../config/masterplan';
import { ROADS } from '../config/roadClasses';
import { WORLD } from '../config/world';
import type { WorldPlan } from '../world/generation/plan';

/** Draws the master plan once. The minimap and the full city map both sample this canvas. */
export function drawMap(plan: WorldPlan, size = 2048): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!, k = size / WORLD.size, X = (v: number) => (v + WORLD.half) * k;
  g.fillStyle = '#2b3a2c'; g.fillRect(0, 0, size, size);
  for (const d of DISTRICTS) for (const r of d.rects) { g.globalAlpha = 0.2; g.fillStyle = d.color; g.fillRect(X(r[0]), X(r[1]), (r[2] - r[0]) * k, (r[3] - r[1]) * k); }
  g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round';
  const line = (p: { x: number; z: number }[], w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(X(q.x), X(q.z)) : g.moveTo(X(q.x), X(q.z)))); g.stroke(); };
  g.fillStyle = '#3c7f8c'; plan.river.line.forEach((p, i) => { const n = plan.river.line[i + 1]; if (n) line([p, n], plan.river.half[i]! * 2, '#3c7f8c'); });
  for (const s of SITES) { g.fillStyle = s.kind === 'park' ? '#4f7f45' : s.kind === 'airport' ? '#46564d' : '#8a7a55'; g.fillRect(X(s.rect[0]), X(s.rect[1]), (s.rect[2] - s.rect[0]) * k, (s.rect[3] - s.rect[1]) * k); }
  g.fillStyle = '#8d9190'; g.fillRect(X(-1920), X(-1862), 2560 * k, 45 * k);
  g.fillStyle = '#a99876'; for (const l of plan.lots) { g.save(); g.translate(X(l.x), X(l.z)); g.rotate(-l.yaw); g.fillRect((-l.w * 0.42) * k, (-l.d * 0.42) * k, l.w * 0.84 * k, l.d * 0.84 * k); g.restore(); }
  const order = ['village', 'street', 'city', 'main', 'nh'] as const, col = { village: '#c9bd9c', street: '#d5cbb0', city: '#e6ddc6', main: '#f2e2ad', nh: '#e9a14e' };
  for (const o of order) for (const e of plan.roads.edges) if (e.cls === o) line(e.pts, Math.max(ROADS[o].half * 2, 7), col[o]);
  line(plan.rail, 9, '#241d1a'); g.setLineDash([5, 5]); line(plan.rail, 4, '#e8dcc4'); g.setLineDash([]); line(plan.metro, 7, '#38b0a8');
  return c;
}
