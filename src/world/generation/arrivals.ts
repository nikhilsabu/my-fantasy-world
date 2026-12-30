import { DISTRICTS, SITES, type Teleport } from '../../config/masterplan';
import { ROADS } from '../../config/roadClasses';
import { distToLine, lengths, pointAt } from '../../utils/spline';
import type { WorldPlan } from './plan';

/** Nearest road position to a point, with the road's direction and name. */
export function nearestRoad(plan: WorldPlan, x: number, z: number, atGrade = false): { x: number; z: number; dx: number; dz: number; d: number; name: string; half: number } | null {
  let best = null as ReturnType<typeof nearestRoad>;
  for (const e of plan.roads.edges) {
    const a = e.pts[0]!, b = e.pts[e.pts.length - 1]!, r = (best?.d ?? 400) + e.len / 2;
    if (Math.abs((a.x + b.x) / 2 - x) > r || Math.abs((a.z + b.z) / 2 - z) > r) continue;
    const q = distToLine(e.pts, x, z);
    if (q.d >= (best?.d ?? 400)) continue;
    if (atGrade && e.len < 44) continue;
    // Arrivals keep clear of junctions, so nobody lands in the middle of a crossing.
    const s = lengths(e.pts), at = s[q.i]! + (s[q.i + 1]! - s[q.i]!) * q.t;
    const p = pointAt(e.pts, s, atGrade ? Math.min(e.len - 20, Math.max(20, at)) : at), k = e.pts[p.i]!;
    if (atGrade && (k.e > 0.3 || k.deck)) continue;
    best = { x: p.x, z: p.z, dx: p.dx, dz: p.dz, d: q.d, name: e.name, half: ROADS[e.cls].half + ROADS[e.cls].footpath * 0.6 };
  }
  return best;
}

/** Where the player arrives in each district. */
export function buildTeleports(plan: WorldPlan): Teleport[] {
  return DISTRICTS.map((d) => {
    // The bus stand arrival is inside the forecourt.
    if (d.id === 'bus') return { id: d.id, name: d.name, ml: d.ml, x: d.spawn[0], z: d.spawn[1], look: [-165, 140] };
    const r = nearestRoad(plan, d.spawn[0], d.spawn[1], true)!, side = r.half - (r.half < 5 ? 0.6 : 0);
    // Stand on the left-hand verge and look down the road, or at the district's landmark.
    let look: [number, number] = [r.x + r.dx * 60, r.z + r.dz * 60];
    const site = SITES.filter((s) => s.landmark).map((s) => ({ s, d: Math.hypot((s.rect[0] + s.rect[2]) / 2 - r.x, (s.rect[1] + s.rect[3]) / 2 - r.z) })).sort((a, b) => a.d - b.d)[0]!;
    if (site.d < 190) look = [(site.s.rect[0] + site.s.rect[2]) / 2, (site.s.rect[1] + site.s.rect[3]) / 2];
    const s = Math.sign((look[0] - r.x) * -r.dz + (look[1] - r.z) * r.dx) || 1;
    return { id: d.id, name: d.name, ml: d.ml, x: r.x - r.dz * side * -s, z: r.z + r.dx * side * -s, look };
  });
}
