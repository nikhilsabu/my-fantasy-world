import * as THREE from 'three';
import type { Geo, GeoLabel } from './data';
import type { Ground } from './ground';
import type { Mode } from './store';
import type { Landmark } from './town';

const ORDER = { river: 0, bridge: 2, landmark: 3, junction: 4, place: 1 }, REACH = { river: 9000, place: 5200, bridge: 2600, landmark: 1500, junction: 1200 };
/** Names over the town. The most important one wins where two would overlap. */
export class Labels {
  private items: { l: GeoLabel; el: HTMLElement; w: number }[]; private v = new THREE.Vector3();
  constructor(private host: HTMLElement, geo: Geo, private ground: Ground, marks: Landmark[] = []) {
    const seen = new Set<string>();
    this.items = [...geo.map.labels, ...marks.map((m): GeoLabel => ({ kind: 'landmark', name: m.name, x: m.x, y: m.y, z: m.z }))].sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || +!!b.big - +!!a.big).filter((l) => { const k = `${l.kind}${l.name}`; return !seen.has(k) && !!seen.add(k); }).map((l) => {
      const el = document.createElement('div'); el.className = `tag tag-${l.kind}${l.big ? ' tag-big' : ''}`; const b = document.createElement('b'); b.textContent = l.name; el.append(b);
      if (l.ml && l.kind === 'place') { const m = document.createElement('span'); m.lang = 'ml'; m.textContent = l.ml; el.append(m); }
      host.append(el); return { l, el, w: el.offsetWidth || l.name.length * 8 };
    });
  }
  dispose() { this.host.replaceChildren(); }
  update(cam: THREE.PerspectiveCamera, on: boolean, mode: Mode) {
    this.host.hidden = !on; if (!on) return; const W = this.host.clientWidth, H = this.host.clientHeight, used: number[][] = [];
    for (const { l, el, w } of this.items) {
      const d = cam.position.distanceTo(this.v.set(l.x, l.y + (l.kind === 'bridge' || l.kind === 'landmark' ? 4 : l.kind === 'river' ? 1 : 10), l.z)); let show = d < REACH[l.kind] * (mode === 'walk' ? .25 : 1) && d > 25;
      if (show) {
        const p = this.v.clone().project(cam), x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H, h = l.ml && l.kind === 'place' ? 40 : 24, r = [x - w / 2 - 6, y - h - 12, x + w / 2 + 6, y + 2];
        show = p.z < 1 && x > w / 2 && x < W - w / 2 && y > 60 && y < H - 30 && !used.some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]) && this.clear(cam.position, l);
        if (show) { used.push(r); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
      }
      el.style.visibility = show ? 'visible' : 'hidden';
    }
  }
  private clear(c: THREE.Vector3, l: GeoLabel) { for (let i = 1; i < 14; i++) { const t = i / 14, x = c.x + (l.x - c.x) * t, z = c.z + (l.z - c.z) * t; if (Math.max(Math.abs(x), Math.abs(z)) < 3000 && this.ground.terrain(x, z) > c.y + (l.y + 10 - c.y) * t + 2) return false; } return true; }
}
