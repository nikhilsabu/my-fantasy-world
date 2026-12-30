import * as THREE from 'three';
import { SITES } from '../../config/masterplan';
import { PROMENADE_RECT } from '../../infrastructure/waterways/promenade';
import { type QualityPreset, WORLD } from '../../config/world';
import type { Library } from '../../materials/library';
import { plantGeometry } from '../../nature/geometry';
import { PLANT_STRIDE, PLANTS, type Plant } from '../../nature/trees';
import type { PhysicsWorld } from '../../physics/PhysicsWorld';
import type { UnitData } from '../generation/chunk';
import { cityGeometry, InstancePool, plantColor } from './InstancePool';

type Lod = 0 | 1 | 2;
/** Shared across managers, so late replies to a replaced manager are ignored. */
let nextJob = 1;
interface Unit { key: string; x0: number; z0: number; x1: number; z1: number; lod: Lod | -1; want: Lod | -1; pending: Lod | -1; group: THREE.Group | null; reach: number }

const FAR: Partial<Record<Plant, number>> = { areca: 0.72, jack: 1.15, rubber: 0.95, bamboo: 0.85 };

/**
 * Streams 256 m chunks and landmark sites around the camera. The worker builds
 * geometry; this class uploads at most one unit per frame and frees what falls
 * out of range.
 */
export class ChunkManager {
  readonly root = new THREE.Group();
  private units: Unit[] = [];
  private byKey = new Map<string, Unit>();
  private inbox: UnitData[] = [];
  private jobs = new Map<number, string>();
  private plants: Record<Plant, THREE.BufferGeometry>;
  readonly pool: InstancePool;
  private disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private clock = 1;
  buildMs = 0; built = 0;

  constructor(private worker: Worker, private lib: Library, private physics: PhysicsWorld, private q: QualityPreset) {
    this.plants = Object.fromEntries(PLANTS.map((p) => [p, plantGeometry(p, 2)])) as typeof this.plants;
    this.pool = new InstancePool(lib, q); this.root.add(this.pool.root);
    const n = WORLD.size / WORLD.chunk, add = (key: string, x0: number, z0: number, x1: number, z1: number, reach = 1) => { const u: Unit = { key, x0, z0, x1, z1, lod: -1, want: -1, pending: -1, group: null, reach }; this.units.push(u); this.byKey.set(key, u); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * WORLD.chunk - WORLD.half, z = j * WORLD.chunk - WORLD.half; add(`${i},${j}`, x, z, x + WORLD.chunk, z + WORLD.chunk); }
    add('site:promenade', ...PROMENADE_RECT);
    for (const s of SITES) add(`site:${s.id}`, s.rect[0], s.id === 'station' ? -290 : s.rect[1], s.id === 'station' ? 95 : s.rect[2], s.id === 'station' ? 290 : s.rect[3]);
  }

  onMessage(m: { type: string; id: number; unit?: UnitData; ms?: number; message?: string }): void {
    const key = this.jobs.get(m.id);
    if (key === undefined) return;
    this.jobs.delete(m.id);
    if (m.type === 'unit' && m.unit) { this.inbox.push(m.unit); this.buildMs += m.ms ?? 0; this.built++; }
    else { const u = this.byKey.get(key); if (u) u.pending = -1; console.error('World generation failed', key, m.message); }
  }

  private distance(u: Unit, p: THREE.Vector3): number { return Math.hypot(Math.max(u.x0 - p.x, 0, p.x - u.x1), Math.max(u.z0 - p.z, 0, p.z - u.z1), Math.max(0, p.y - 40) * 0.9); }

  update(view: THREE.PerspectiveCamera, focus: THREE.Vector3, dt: number): void {
    const cam = view.position;
    if (this.inbox.length) this.install(this.inbox.shift()!);
    this.pool.update(view);
    if ((this.clock += dt) < 0.2) return;
    this.clock = 0;
    const q = this.q, near: { u: Unit; d: number }[] = [];
    for (const u of this.units) {
      const d = Math.min(this.distance(u, cam), this.distance(u, focus) + 1), slack = (l: Lod) => (u.lod !== -1 && u.lod <= l ? 1.14 : 1);
      u.want = d < q.detailDistance * slack(0) ? 0 : d < q.midDistance * slack(1) ? 1 : d < q.drawDistance * slack(2) ? 2 : -1;
      if (u.want === -1) { if (u.group) this.drop(u); } else if (u.want !== u.lod && u.pending === -1) near.push({ u, d: d + (u.lod === -1 ? 0 : 60) });
    }
    if (this.jobs.size >= 3) return;
    near.sort((a, b) => a.d - b.d);
    for (const { u } of near.slice(0, 3 - this.jobs.size)) { const id = nextJob++; u.pending = u.want; this.jobs.set(id, u.key); this.worker.postMessage({ type: 'build', key: u.key, lod: u.want, id }); }
  }

  /** True when nothing new is waiting to be shown. */
  get settled(): boolean { return this.inbox.length === 0; }
  /** Units still waiting to reach the detail they should have. */
  get queue(): number { return this.units.filter((u) => u.want !== -1 && u.want !== u.lod).length; }
  get loaded(): number { return this.units.filter((u) => u.group).length; }
  /** Buildings in the loaded chunks, and shared objects and plants drawn now. */
  counts(lots: readonly { x: number; z: number }[]): { buildings: number; instances: number } {
    if (!this.lots) { this.lots = new Map(); for (const l of lots) { const k = `${Math.floor((l.x + WORLD.half) / WORLD.chunk)},${Math.floor((l.z + WORLD.half) / WORLD.chunk)}`; this.lots.set(k, (this.lots.get(k) ?? 0) + 1); } }
    let buildings = 0; for (const u of this.units) if (u.group) buildings += this.lots.get(u.key) ?? (u.key.startsWith('site:') ? 1 : 0);
    return { buildings, instances: this.pool.active };
  }
  private lots: Map<string, number> | null = null;
  /** True once the ground under a point can be walked on. */
  solidAt(x: number, z: number): boolean {
    if (!this.physics.has(`${Math.floor((x + WORLD.half) / WORLD.chunk)},${Math.floor((z + WORLD.half) / WORLD.chunk)}`)) return false;
    for (const s of SITES) if (x > s.rect[0] && x < s.rect[2] && z > s.rect[1] && z < s.rect[3] && !this.physics.has(`site:${s.id}`)) return false;
    const r = PROMENADE_RECT; if (x > r[0] && x < r[2] && z > r[1] && z < r[3] && !this.physics.has('site:promenade')) return false;
    return true;
  }

  private install(d: UnitData): void {
    const u = this.byKey.get(d.key)!;
    u.pending = -1;
    if (u.want === -1) return;
    const { lib, q } = this, g = new THREE.Group(), near = d.lod === 0, shadow = q.shadows > 0 && near;
    g.position.set(d.origin[0], 0, d.origin[1]);
    const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => { geo.computeBoundingSphere(); const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = q.shadows > 0; o.matrixAutoUpdate = false; g.add(o); return o; };
    const B = THREE.BufferAttribute;
    if (d.terrain) { const t = new THREE.BufferGeometry(); t.setAttribute('position', new B(d.terrain.position, 3)); t.setAttribute('normal', new B(d.terrain.normal, 4, true)); t.setAttribute('tcol', new B(d.terrain.color, 4, true)); t.setIndex(new B(d.terrain.index, 1)); mesh(t, lib.terrain, false); }
    if (d.road) { const r = new THREE.BufferGeometry(), n = d.road.position.length / 3, up = new Int8Array(n * 4); for (let i = 0; i < n; i++) up[i * 4 + 1] = 127; r.setAttribute('position', new B(d.road.position, 3)); r.setAttribute('normal', new B(up, 4, true)); r.setAttribute('uv', new B(d.road.uv, 2)); r.setAttribute('road', new B(d.road.road, 4)); r.setIndex(new B(d.road.index, 1)); mesh(r, lib.road, false); }
    if (d.city) mesh(cityGeometry(d.city), lib.city, shadow);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
    if (d.lod < 2) this.pool.add(d, u.x0, u.z0, u.x1, u.z1);
    else {
      // In the distance every crown is drawn as one of three trees, which keeps draw calls down.
      const groups = new Map<Plant, [Plant, number][]>();
      for (const kind of PLANTS) {
        const total = d.plants[kind].length / PLANT_STRIDE;
        if (!total || kind === 'bush' || kind === 'flower' || kind === 'grass' || kind === 'paddy' || kind === 'banana') continue;
        const shown: Plant = kind === 'palm' || kind === 'areca' ? 'palm' : kind === 'banyan' ? 'banyan' : 'mango', l = groups.get(shown) ?? groups.set(shown, []).get(shown)!;
        for (let i = 0; i < total; i++) if ((i * 0.61803) % 1 < q.treeDensity * 0.75) l.push([kind, i]);
      }
      for (const [shown, l] of groups) {
        if (!l.length) continue;
        const im = new THREE.InstancedMesh(this.plants[shown], lib.leaf, l.length);
        l.forEach(([kind, i], n) => { const a = d.plants[kind], o = i * PLANT_STRIDE, t = a[o + 5]!, s = a[o + 4]! * (kind === shown ? 1 : FAR[kind] ?? 1); M.compose(P.set(a[o]! - d.origin[0], a[o + 1]!, a[o + 2]! - d.origin[1]), Q.setFromAxisAngle(Y, a[o + 3]!), S.set(s, s * (0.9 + t * 0.25), s)); im.setMatrixAt(n, M); im.setColorAt(n, plantColor(kind, t, C)); });
        im.computeBoundingSphere(); g.add(im);
      }
    }
    if (d.glow.length) {
      const n = d.glow.length / 4, im = new THREE.InstancedMesh(this.disc, lib.glow, n);
      for (let i = 0; i < n; i++) { const r = d.glow[i * 4 + 3]!; im.setMatrixAt(i, M.compose(P.set(d.glow[i * 4]! - d.origin[0], d.glow[i * 4 + 1]! + 0.06, d.glow[i * 4 + 2]! - d.origin[1]), Q.identity(), S.set(r, 1, r))); }
      im.computeBoundingSphere(); im.userData.glow = true; im.renderOrder = 6; g.add(im);
    }
    const kept = d.lod < 2; this.drop(u, kept); u.group = g; u.lod = d.lod; this.root.add(g); g.updateMatrixWorld(true);
    if (d.lod === 0) this.physics.addUnit(d, this.q.treeDensity);
  }

  private drop(u: Unit, kept = false): void {
    if (!kept) this.pool.remove(u.key);
    if (u.group) {
      this.root.remove(u.group);
      u.group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); else if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      u.group = null;
    }
    u.lod = -1; this.physics.removeUnit(u.key);
  }
  setGlow(on: boolean): void { this.lib.glow.visible = on; }
  dispose(): void { for (const u of this.units) this.drop(u); for (const p of PLANTS) this.plants[p].dispose(); this.pool.dispose(); this.disc.dispose(); }
}
