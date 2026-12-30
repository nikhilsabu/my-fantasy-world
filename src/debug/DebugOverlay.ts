import * as THREE from 'three';
import { CLAIMS, DISTRICTS, SHOWCASE, SITES } from '../config/masterplan';
import { ROADS } from '../config/roadClasses';
import type { Session } from '../core/session';
import { buildLaneGraph, type LaneGraph } from '../infrastructure/roads/laneGraph';
import { heightAt } from '../world/generation/plan';

export const LAYERS = [
  { id: 'roads', label: 'Road boundaries', key: '1', color: '#ffd23f' },
  { id: 'lots', label: 'Building footprints', key: '2', color: '#4fd8ff' },
  { id: 'solids', label: 'Collision boxes', key: '3', color: '#ff5a4f' },
  { id: 'districts', label: 'District boundaries', key: '4', color: '#ff7af0' },
  { id: 'nav', label: 'Navigation lanes', key: '5', color: '#7dff6a' },
] as const;
export type LayerId = (typeof LAYERS)[number]['id'];
const REACH = 260;

/**
 * Development-only drawing of what the generator and the physics see. It is
 * loaded on demand, so none of it reaches the production bundle.
 */
export class DebugOverlay {
  readonly root = new THREE.Group();
  on = new Set<LayerId>();
  private lanes: LaneGraph | null = null; private at = new THREE.Vector3(1e9, 0, 0); private dirty = true; private count = -1; private panel: HTMLElement;
  private material = new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.85, fog: false, toneMapped: false });

  constructor(private session: Session) {
    this.root.renderOrder = 50; this.panel = document.createElement('div'); this.panel.className = 'debug-panel'; document.body.append(this.panel); this.draw();
    window.addEventListener('keydown', this.key);
  }
  private key = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyB') { if (this.on.size) this.on.clear(); else for (const l of LAYERS) if (l.id !== 'solids') this.on.add(l.id); } else { const l = LAYERS.find((q) => e.code === `Digit${q.key}`); if (!l) return; if (this.on.has(l.id)) this.on.delete(l.id); else this.on.add(l.id); }
    this.dirty = true; this.draw();
  };
  private draw(): void { this.panel.hidden = !this.on.size; this.panel.innerHTML = `<b>Debug view</b>${LAYERS.map((l) => `<span style="opacity:${this.on.has(l.id) ? 1 : 0.45}"><i style="background:${l.color}"></i>${l.key} ${l.label}</span>`).join('')}<em>B hides all</em>`; }

  update(cam: THREE.Vector3): void {
    if (!this.on.size) { if (this.root.children.length) this.clear(); return; }
    const solids = this.session.physics.colliderCount;
    if (!this.dirty && this.at.distanceTo(cam) < 50 && (!this.on.has('solids') || solids === this.count)) return;
    this.dirty = false; this.at.copy(cam); this.count = solids; this.clear();
    const p: number[] = [], c: number[] = [], col = new THREE.Color(), { plan } = this.session;
    const seg = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => { p.push(x0, y0, z0, x1, y1, z1); c.push(col.r, col.g, col.b, col.r, col.g, col.b); };
    const near = (x: number, z: number, r = 0) => Math.hypot(x - cam.x, z - cam.z) < REACH + r, g = (x: number, z: number) => heightAt(plan, x, z);
    const box = (x: number, z: number, w: number, d: number, yaw: number, y0: number, y1: number) => { const s = Math.sin(yaw), k = Math.cos(yaw), q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => [x + (a * w * k) / 2 + (b * d * s) / 2, z - (a * w * s) / 2 + (b * d * k) / 2] as const); for (let i = 0; i < 4; i++) { const a = q[i]!, b = q[(i + 1) % 4]!; seg(a[0], y0, a[1], b[0], y0, b[1]); if (y1 > y0) { seg(a[0], y1, a[1], b[0], y1, b[1]); seg(a[0], y0, a[1], a[0], y1, a[1]); } } };
    if (this.on.has('roads')) for (const e of plan.roads.edges) for (let i = 1; i < e.pts.length; i++) {
      const a = e.pts[i - 1]!, b = e.pts[i]!; if (!near(a.x, a.z, 20)) continue; const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, { half, footpath } = ROADS[e.cls];
      for (const s of [-1, 1]) { col.set('#ffd23f'); seg(a.x + nx * half * s, a.y + 0.2, a.z + nz * half * s, b.x + nx * half * s, b.y + 0.2, b.z + nz * half * s); if (footpath) { const w = (half + footpath) * s; col.set('#ff9a3f'); seg(a.x + nx * w, a.y + 0.4, a.z + nz * w, b.x + nx * w, b.y + 0.4, b.z + nz * w); } }
    }
    if (this.on.has('lots')) { col.set('#4fd8ff'); for (const l of plan.lots) if (near(l.x, l.z, 30)) { box(l.x, l.z, l.w, l.d, l.yaw, l.y + 0.3, l.y + 0.3); const s = Math.sin(l.yaw), k = Math.cos(l.yaw); seg(l.x + (s * l.d) / 2, l.y + 0.3, l.z + (k * l.d) / 2, l.x + s * (l.d / 2 + l.set), l.ry + 0.3, l.z + k * (l.d / 2 + l.set)); } col.set('#ffffff'); for (const s of SITES) { const [x0, z0, x1, z1] = s.rect, x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (near(x, z, 400)) box(x, z, x1 - x0, z1 - z0, 0, g(x, z) + 0.5, g(x, z) + 0.5); } }
    if (this.on.has('solids')) { col.set('#ff5a4f'); this.session.physics.eachBox((x, y, z, w, h, d, yaw) => { if (Math.hypot(x - cam.x, z - cam.z) < 90) box(x, z, w * 2, d * 2, yaw, y - h, y + h); }); }
    if (this.on.has('districts')) { for (const d of DISTRICTS) { col.set(d.color); for (const [x0, z0, x1, z1] of d.rects) for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]] as const) { const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 16)); for (let i = 0; i < n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, u = ax + ((bx - ax) * (i + 1)) / n, v = az + ((bz - az) * (i + 1)) / n; if (!near(x, z, 500)) continue; seg(x, g(x, z) + 1, z, u, g(u, v) + 1, v); seg(x, g(x, z) + 1, z, x, g(x, z) + 9, z); } } } col.set('#ffffff'); const [a, b, q, r] = SHOWCASE; box((a + q) / 2, (b + r) / 2, q - a, r - b, 0, 14, 14); for (const l of CLAIMS) seg(l.at[0], g(...l.at), l.at[1], l.at[0], g(...l.at) + 20, l.at[1]); }
    if (this.on.has('nav')) {
      const L = (this.lanes ??= buildLaneGraph(plan.roads));
      for (const l of L.lanes) for (let i = 1; i < l.pts.length; i++) { const a = l.pts[i - 1]!, b = l.pts[i]!; if (!near(a.x, a.z)) continue; col.set(l.index ? '#7dff6a' : '#2fd0a0'); seg(a.x, a.y + 0.3, a.z, b.x, b.y + 0.3, b.z); if (i % 3 === 0) { const s = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / s, uz = (b.z - a.z) / s; for (const k of [-1, 1]) seg(b.x, b.y + 0.3, b.z, b.x - ux * 1.4 - uz * 0.7 * k, b.y + 0.3, b.z - uz * 1.4 + ux * 0.7 * k); } }
      for (const q of L.connectors) for (let i = 1; i < q.pts.length; i++) { const a = q.pts[i - 1]!, b = q.pts[i]!; if (!near(a.x, a.z)) continue; col.set({ left: '#5aa0ff', right: '#ff9a4f', straight: '#e8ff5a', uturn: '#ffffff', merge: '#ff5af0', diverge: '#ff5af0' }[q.turn]); seg(a.x, a.y + 0.35, a.z, b.x, b.y + 0.35, b.z); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.LineSegments(geo, this.material); m.frustumCulled = false; m.renderOrder = 50; this.root.add(m);
  }
  private clear(): void { for (const o of [...this.root.children]) { this.root.remove(o); (o as THREE.LineSegments).geometry.dispose(); } }
  dispose(): void { window.removeEventListener('keydown', this.key); this.panel.remove(); this.clear(); this.material.dispose(); }
}
