import * as THREE from 'three';
import { SITES } from '../../config/masterplan';
import { type QualityPreset, WORLD } from '../../config/world';
import type { Library } from '../../materials/library';
import { plantGeometry } from '../../nature/geometry';
import { PLANT_STRIDE, PLANTS, type Plant } from '../../nature/trees';
import type { PhysicsWorld } from '../../physics/PhysicsWorld';
import type { UnitData } from '../generation/chunk';

type Lod = 0 | 1 | 2;
/** Shared across managers, so late replies to a replaced manager are ignored. */
let nextJob = 1;
interface Unit { key: string; x0: number; z0: number; x1: number; z1: number; lod: Lod | -1; want: Lod | -1; pending: Lod | -1; group: THREE.Group | null; reach: number }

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
  private plants: Record<Plant, { near: THREE.BufferGeometry; far: THREE.BufferGeometry }>;
  private disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private clock = 1;
  buildMs = 0; built = 0;

  constructor(private worker: Worker, private lib: Library, private physics: PhysicsWorld, private q: QualityPreset) {
    this.plants = Object.fromEntries(PLANTS.map((p) => [p, { near: plantGeometry(p, true), far: plantGeometry(p, false) }])) as typeof this.plants;
    const n = WORLD.size / WORLD.chunk, add = (key: string, x0: number, z0: number, x1: number, z1: number, reach = 1) => { const u: Unit = { key, x0, z0, x1, z1, lod: -1, want: -1, pending: -1, group: null, reach }; this.units.push(u); this.byKey.set(key, u); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * WORLD.chunk - WORLD.half, z = j * WORLD.chunk - WORLD.half; add(`${i},${j}`, x, z, x + WORLD.chunk, z + WORLD.chunk); }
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

  update(cam: THREE.Vector3, focus: THREE.Vector3, dt: number): void {
    if (this.inbox.length) this.install(this.inbox.shift()!);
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

  /** Units still waiting to reach the detail they should have. */
  get queue(): number { return this.units.filter((u) => u.want !== -1 && u.want !== u.lod).length; }
  get loaded(): number { return this.units.filter((u) => u.group).length; }
  /** True once the ground under a point can be walked on. */
  solidAt(x: number, z: number): boolean {
    if (!this.physics.has(`${Math.floor((x + WORLD.half) / WORLD.chunk)},${Math.floor((z + WORLD.half) / WORLD.chunk)}`)) return false;
    for (const s of SITES) if (x > s.rect[0] && x < s.rect[2] && z > s.rect[1] && z < s.rect[3] && !this.physics.has(`site:${s.id}`)) return false;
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
    if (d.city) { const c = new THREE.BufferGeometry(); c.setAttribute('position', new B(d.city.position, 3)); c.setAttribute('normal', new B(d.city.normal, 4, true)); c.setAttribute('uv', new B(d.city.uv, 2)); c.setAttribute('tint', new B(d.city.tint, 4, true)); c.setAttribute('surf', new B(d.city.surf, 4)); c.setIndex(new B(d.city.index, 1)); mesh(c, lib.city, shadow); }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
    for (const kind of PLANTS) {
      const a = d.plants[kind], total = a.length / PLANT_STRIDE;
      if (!total || (kind === 'bush' && d.lod > 0) || (kind === 'banana' && d.lod === 2)) continue;
      const pick: number[] = []; for (let i = 0; i < total; i++) if (((i * 0.61803) % 1) < q.treeDensity * (d.lod === 2 ? 0.75 : 1)) pick.push(i);
      if (!pick.length) continue;
      const im = new THREE.InstancedMesh(near ? this.plants[kind].near : this.plants[kind].far, lib.leaf, pick.length);
      pick.forEach((i, k) => {
        const o = i * PLANT_STRIDE, s = a[o + 4]!, t = a[o + 5]!;
        M.compose(P.set(a[o]! - d.origin[0], a[o + 1]!, a[o + 2]! - d.origin[1]), Q.setFromAxisAngle(Y, a[o + 3]!), S.set(s, s * (0.9 + t * 0.25), s)); im.setMatrixAt(k, M);
        im.setColorAt(k, C.setRGB(0.82 + t * 0.3, 0.86 + ((t * 7) % 1) * 0.22, 0.72 + ((t * 13) % 1) * 0.3));
      });
      im.computeBoundingSphere(); im.castShadow = shadow; im.customDepthMaterial = lib.leafDepth; im.receiveShadow = false; g.add(im);
    }
    if (d.glow.length) {
      const n = d.glow.length / 4, im = new THREE.InstancedMesh(this.disc, lib.glow, n);
      for (let i = 0; i < n; i++) { const r = d.glow[i * 4 + 3]!; im.setMatrixAt(i, M.compose(P.set(d.glow[i * 4]! - d.origin[0], d.glow[i * 4 + 1]! + 0.06, d.glow[i * 4 + 2]! - d.origin[1]), Q.identity(), S.set(r, 1, r))); }
      im.computeBoundingSphere(); im.userData.glow = true; im.renderOrder = 6; g.add(im);
    }
    this.drop(u); u.group = g; u.lod = d.lod; this.root.add(g); g.updateMatrixWorld(true);
    if (d.lod === 0) this.physics.addUnit(d);
  }

  private drop(u: Unit): void {
    if (u.group) {
      this.root.remove(u.group);
      u.group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); else if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      u.group = null;
    }
    u.lod = -1; this.physics.removeUnit(u.key);
  }
  setGlow(on: boolean): void { this.lib.glow.visible = on; }
  dispose(): void { for (const u of this.units) this.drop(u); for (const p of PLANTS) { this.plants[p].near.dispose(); this.plants[p].far.dispose(); } this.disc.dispose(); }
}
