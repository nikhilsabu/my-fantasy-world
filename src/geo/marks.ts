import * as THREE from 'three';
import { nearer } from './shading';
import type { Building } from './town';

/** Gold outline round the chosen building, and the way to a landmark along the roads. */
export class Marks {
  group = new THREE.Group(); private box: THREE.Group | null = null; private way: THREE.Mesh | null = null;
  private glass = new THREE.MeshBasicMaterial({ color: '#e8b968', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }); private line = new THREE.LineBasicMaterial({ color: '#ffd98c' }); private path = new THREE.MeshBasicMaterial({ color: '#f2b63c', side: THREE.DoubleSide });
  constructor() { this.path.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', nearer(.004)); }; }
  select(b: Building | null) {
    if (this.box) { this.group.remove(this.box); this.box.children.forEach((c) => (c as THREE.Mesh).geometry.dispose()); this.box = null; } if (!b) return;
    const c = [b.ring.reduce((s, p) => s + p[0], 0) / b.ring.length, b.ring.reduce((s, p) => s + p[1], 0) / b.ring.length], r = b.ring.map(([x, z]) => { const l = Math.hypot(x - c[0], z - c[1]) || 1; return [x + (x - c[0]) / l * .5, z + (z - c[1]) / l * .5]; }), y0 = b.bottom, y1 = b.top + (b.kind === 'house' ? 2.6 : 1.4), wall: number[] = [], edge: number[] = [];
    r.forEach(([x, z], i) => { const [p, q] = r[(i + 1) % r.length]; wall.push(x, y0, z, p, y0, q, p, y1, q, x, y0, z, p, y1, q, x, y1, z); edge.push(x, y1, z, p, y1, q, x, y0, z, x, y1, z); }); const g = new THREE.BufferGeometry(), e = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wall, 3)); e.setAttribute('position', new THREE.Float32BufferAttribute(edge, 3));
    this.box = new THREE.Group(); this.box.name = 'chosen'; this.box.add(new THREE.Mesh(g, this.glass), new THREE.LineSegments(e, this.line)); this.group.add(this.box);
  }
  route(points: [number, number, number][] | null) {
    if (this.way) { this.group.remove(this.way); this.way.geometry.dispose(); this.way = null; } if (!points || points.length < 2) return; const p: number[] = [], idx: number[] = [];
    points.forEach((q, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; for (const s of [-1.1, 1.1]) p.push(q[0] - dz / l * s, q[1] + .3, q[2] + dx / l * s); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); this.way = new THREE.Mesh(g, this.path); this.way.name = 'route'; this.group.add(this.way);
  }
}
