import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Ground } from './ground';
import { useGeo } from './store';

export interface View { id: string; label: string; target: [number, number]; from: [number, number, number] }
/** `from` is the camera position relative to the target: metres east, up, south. */
export const VIEWS: View[] = [
  { id: 'overview', label: 'Whole town', target: [150, 150], from: [900, 3900, 4700] },
  { id: 'rivers', label: 'Three rivers', target: [520, 330], from: [-330, 420, 900] },
  { id: 'bridges', label: 'Town bridges', target: [-90, 150], from: [-175, 46, 120] },
  { id: 'circle', label: 'Nehru Circle', target: [-4, -7], from: [-95, 88, 118] },
  { id: 'chalikkadavu', label: 'Chalikkadavu', target: [1109, -190], from: [-250, 105, 190] },
];
const FEET = 1.65;
/** Entrance side of a building: a point and the way it faces */
export interface Facing { x: number; z: number; ox: number; oz: number }

/** One camera, two ways to move: around the town, or on foot. */
export class Rig {
  controls: OrbitControls;
  walker = { x: 0, y: 0, z: 0, yaw: 0, pitch: -0.04 };
  private keys = new Set<string>(); private flight: { t: number; s: number; p0: THREE.Vector3; p1: THREE.Vector3; q0: THREE.Vector3; q1: THREE.Vector3 } | null = null;
  private off: (() => void)[] = []; private down: { x: number; y: number; moved: number } | null = null; private touch = 0;
  /** Set by the town: whether a building stands at a point, and how high it is. */
  solid: (x: number, z: number, margin: number) => { top: number } | null = () => null;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(private cam: THREE.PerspectiveCamera, private el: HTMLElement, private ground: Ground, private pick: (x: number, y: number) => void) {
    const c = this.controls = new OrbitControls(cam, el);
    c.enableDamping = !this.calm; c.dampingFactor = .09; c.maxDistance = 9000; c.minDistance = 12; c.maxPolarAngle = 1.53; c.zoomToCursor = true; c.zoomSpeed = .9; c.rotateSpeed = .65;
    c.addEventListener('start', () => { this.flight = null; });
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); };
    const typing = (e: Event) => /^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement)?.tagName ?? '');
    on(window, 'keydown', (e) => { if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code.startsWith('Arrow') && (e.target as HTMLElement).tagName === 'BUTTON') return; this.keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && e.target === document.body) e.preventDefault(); if (/^(Key[WASDQE]|Arrow)/.test(e.code)) this.flight = null; });
    on(window, 'keyup', (e) => this.keys.delete(e.code)); on(window, 'blur', () => this.keys.clear());
    on(el, 'pointerdown', (e) => { this.down = { x: e.clientX, y: e.clientY, moved: 0 }; if (e.pointerType === 'touch') this.touch++; });
    on(window, 'pointermove', (e) => {
      if (!this.down) return; const dx = e.clientX - this.down.x, dy = e.clientY - this.down.y; this.down.x = e.clientX; this.down.y = e.clientY; this.down.moved += Math.abs(dx) + Math.abs(dy);
      if (useGeo.getState().mode === 'walk') { this.walker.yaw += dx * .0042; this.walker.pitch = THREE.MathUtils.clamp(this.walker.pitch + dy * .0036, -1.3, 1.2); }
    });
    on(window, 'pointerup', (e) => { if (e.pointerType === 'touch') this.touch = Math.max(0, this.touch - 1); if (this.down && this.down.moved < 6 && e.target === el && e.button === 0) this.pick(e.clientX, e.clientY); this.down = null; });
    on(window, 'pointercancel', () => { this.touch = 0; this.down = null; });
    on(el, 'dblclick', (e) => { const p = this.hit(e.clientX, e.clientY); if (p && useGeo.getState().mode === 'orbit') { const d = cam.position.clone().sub(c.target).multiplyScalar(.45); this.fly(p, d.lengthSq() < 3600 ? d.setLength(60) : d); } });
    this.go(VIEWS[0], true);
  }
  dispose() { this.off.forEach((f) => f()); this.controls.dispose(); }
  /** Where a ray through a screen point meets the ground. */
  hit(px: number, py: number): THREE.Vector3 | null {
    const b = this.el.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((px - b.left) / b.width * 2 - 1, 1 - (py - b.top) / b.height * 2), this.cam);
    const { origin: o, direction: d } = r.ray, above = (t: number) => { const x = o.x + d.x * t, z = o.z + d.z * t, y = o.y + d.y * t, q = this.ground.road(x, z); return y - Math.max(this.ground.terrain(x, z), q ? q.y : -99); };
    let t = 0; for (let i = 0; i < 700; i++) { const h = above(t); if (h < .05) { let a = Math.max(0, t - Math.max(1, t * .02)), e = t; for (let k = 0; k < 24; k++) { const m = (a + e) / 2; above(m) > 0 ? a = m : e = m; } const p = r.ray.at(e, new THREE.Vector3()); return Math.max(Math.abs(p.x), Math.abs(p.z)) < 3000 ? p : null; } t += Math.max(.4, Math.min(h * .6, 60)); if (t > 14000) return null; }
    return null;
  }
  private surface(x: number, z: number) { return Math.max(this.ground.terrain(x, z), this.ground.road(x, z)?.y ?? -99); }
  fly(target: THREE.Vector3, offset: THREE.Vector3, now = false) {
    const p1 = target.clone().add(offset), low = this.surface(p1.x, p1.z) + 4; if (p1.y < low) p1.y = low;
    if (now || this.calm) { this.flight = null; this.controls.target.copy(target); this.cam.position.copy(p1); this.controls.update(); return; }
    this.flight = { t: 0, s: THREE.MathUtils.clamp(Math.sqrt(p1.distanceTo(this.cam.position)) / 26, .7, 2.6), p0: this.cam.position.clone(), p1, q0: this.controls.target.clone(), q1: target.clone() };
  }
  go(v: View, now = false) {
    this.leaveWalk(); const o = new THREE.Vector3(...v.from); if (this.cam.aspect < .9) o.multiplyScalar(1.5);
    useGeo.getState().set({ view: v.id }); this.fly(new THREE.Vector3(v.target[0], this.surface(...v.target), v.target[1]), o, now);
  }
  visit(x: number, z: number, wide: number, b?: Facing) { this.leaveWalk(); useGeo.getState().set({ view: '' }); const d = this.cam.position.clone().sub(this.controls.target).setY(0); if (b) d.set(b.ox - b.oz * .45, 0, b.oz + b.ox * .45); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.setLength(wide); d.y = wide * .75; this.fly(new THREE.Vector3(x, this.surface(x, z), z), d); }
  north() { if (useGeo.getState().mode === 'walk') { this.walker.yaw = Math.PI; return; } const o = this.cam.position.clone().sub(this.controls.target), r = Math.hypot(o.x, o.z); this.fly(this.controls.target.clone(), new THREE.Vector3(0, o.y, r || .1)); }
  zoom(k: number) { const o = this.cam.position.clone().sub(this.controls.target); this.fly(this.controls.target.clone(), o.setLength(THREE.MathUtils.clamp(o.length() * k, 20, 9000))); }
  /** Steps down to the nearest road and looks along it. */
  startWalk(at?: { x: number; z: number; yaw?: number }) {
    let x = at?.x ?? this.controls.target.x, z = at?.z ?? this.controls.target.z; x = THREE.MathUtils.clamp(x, -2950, 2950); z = THREE.MathUtils.clamp(z, -2950, 2950); let yaw = at?.yaw;
    if (!at) {
      let best = 1e9; for (const r of this.ground.roads()) if (r.k >= 1 && !r.tunnel) for (let i = 0; i + 3 < r.p.length; i += 3) { const a = r.p[i] / 100, b = r.p[i + 1] / 100, d = Math.hypot(a - this.controls.target.x, b - this.controls.target.z); if (d < best) { best = d; const dx = r.p[i + 3] / 100 - a, dz = r.p[i + 4] / 100 - b, l = Math.hypot(dx, dz) || 1, e = r.w / 2 - .9; x = a + dz / l * e; z = b - dx / l * e; yaw = Math.atan2(dx, dz); } }
    }
    this.flight = null; this.controls.enabled = false; this.walker = { x, z, y: this.surface(x, z), yaw: yaw ?? this.walker.yaw, pitch: -.03 }; useGeo.getState().set({ mode: 'walk', view: '', picked: null });
  }
  /** Stands in front of a landmark, far enough back to see it, and looks at it. */
  explore(l: { x: number; z: number }, b?: Facing) {
    let ox = 0, oz = 0, x = l.x, z = l.z; const free = (a: number, c: number) => !this.solid(a, c, .6) && !this.ground.water(a, c) && Math.max(Math.abs(a), Math.abs(c)) < 2980;
    if (b) ({ x, z, ox, oz } = b);
    let best = { d: 0, a: 0 }; for (const a of b ? [0, .5, -.5, .9, -.9, 1.2, -1.2] : [0, 1, 2, 3, 4, 5]) { const u = b ? ox * Math.cos(a) - oz * Math.sin(a) : Math.cos(a), v = b ? ox * Math.sin(a) + oz * Math.cos(a) : Math.sin(a); let d = 1.5; while (d < 30 && free(x + u * (d + 1), z + v * (d + 1))) d++; if (d > best.d + 8 || !best.d) best = { d, a }; if (d >= 22) break; }
    const u = b ? ox * Math.cos(best.a) - oz * Math.sin(best.a) : Math.cos(best.a), v = b ? ox * Math.sin(best.a) + oz * Math.cos(best.a) : Math.sin(best.a), k = Math.max(1.6, best.d - .6); this.startWalk({ x: x + u * k, z: z + v * k, yaw: Math.atan2(-u, -v) }); this.walker.pitch = .1;
  }
  leaveWalk() {
    if (useGeo.getState().mode !== 'walk') return; const w = this.walker; useGeo.getState().set({ mode: 'orbit' }); this.controls.enabled = true;
    const t = new THREE.Vector3(w.x, w.y, w.z), d = new THREE.Vector3(-Math.sin(w.yaw) * 110, 85, -Math.cos(w.yaw) * 110); this.controls.target.copy(t); this.cam.position.copy(t).add(d); this.controls.update();
  }
  walkStep(dt: number, fwd: number, side: number, fast: boolean) {
    const w = this.walker, l = Math.hypot(fwd, side); if (l) {
      const v = (fast ? 9 : 3.4) * dt / Math.max(l, 1), s = Math.sin(w.yaw), k = Math.cos(w.yaw), nx = w.x + (s * fwd - k * side) * v, nz = w.z + (k * fwd + s * side) * v;
      const free = (x: number, z: number) => (this.solid(x, z, .35)?.top ?? -99) < w.y + .3, stuck = !free(w.x, w.z);
      const ok = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < 2990 && (this.ground.floor(x, z, w.y).deck || (!this.ground.water(x, z) && (stuck || free(x, z))));
      const deck = this.ground.floor(w.x, w.z, w.y).deck, keep = (x: number, z: number) => ok(x, z) && (!deck || this.ground.floor(x, z, w.y).y > w.y - 1.1);     // parapets hold you on a bridge
      if (keep(nx, nz)) { w.x = nx; w.z = nz; } else if (keep(nx, w.z)) w.x = nx; else if (keep(w.x, nz)) w.z = nz;
    }
    const f = this.ground.floor(w.x, w.z, w.y).y; w.y += (f - w.y) * Math.min(1, dt * 12);
  }
  update(dt: number) {
    const st = useGeo.getState(), k = this.keys, has = (...c: string[]) => c.some((x) => k.has(x)) ? 1 : 0, fast = !!has('ShiftLeft', 'ShiftRight');
    const fwd = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'), side = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), rise = has('KeyE') - has('KeyQ');
    if (st.mode === 'walk') {
      this.walkStep(dt, fwd || (this.touch >= 2 ? 1 : 0), side, fast); const w = this.walker, c = Math.cos(w.pitch);
      this.cam.position.set(w.x, w.y + FEET, w.z); this.cam.lookAt(w.x + Math.sin(w.yaw) * c, w.y + FEET + Math.sin(w.pitch), w.z + Math.cos(w.yaw) * c); this.lens(.15, 60); return;
    }
    const c = this.controls;
    if (this.flight) {
      const f = this.flight; f.t = Math.min(1, f.t + dt / f.s); const e = f.t < .5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2; this.cam.position.lerpVectors(f.p0, f.p1, e); c.target.lerpVectors(f.q0, f.q1, e); if (f.t === 1) this.flight = null;
    } else if (fwd || side || rise) {
      const o = this.cam.position.clone().sub(c.target), v = o.length() * dt * (fast ? 1.6 : .65), d = new THREE.Vector3(-o.x, 0, -o.z).normalize(), m = new THREE.Vector3(d.x * fwd - d.z * side, 0, d.z * fwd + d.x * side).multiplyScalar(v);
      c.target.add(m); this.cam.position.add(m); this.cam.position.y += rise * v; if (st.view) st.set({ view: '' });
    }
    c.target.x = THREE.MathUtils.clamp(c.target.x, -3000, 3000); c.target.z = THREE.MathUtils.clamp(c.target.z, -3000, 3000); c.update();
    const p = this.cam.position, low = (Math.max(Math.abs(p.x), Math.abs(p.z)) < 3000 ? Math.max(this.surface(p.x, p.z), this.solid(p.x, p.z, .5)?.top ?? -99) : 120) + 2.2; if (p.y < low) p.y = low;
    this.lens(THREE.MathUtils.clamp((p.y - low) * .05, .5, 60), 48);
  }
  private lens(near: number, fov: number) { if (Math.abs(this.cam.near / near - 1) > .15 || this.cam.fov !== fov) { this.cam.near = near; this.cam.fov = fov; this.cam.updateProjectionMatrix(); } }
}
