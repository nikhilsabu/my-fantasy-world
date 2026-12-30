import * as THREE from 'three';
import type { QualityPreset } from '../../config/world';
import { farProp, PROP_IDS, PROP_RANGE, propMesh } from '../../infrastructure/props';
import type { Library } from '../../materials/library';
import { plantGeometry } from '../../nature/geometry';
import { PLANT_STRIDE, PLANTS, type Plant } from '../../nature/trees';
import type { UnitData } from '../generation/chunk';
import type { MeshBuilder, MeshData } from '../generation/MeshBuilder';

export function cityGeometry(m: MeshData): THREE.BufferGeometry {
  const c = new THREE.BufferGeometry(), B = THREE.BufferAttribute;
  c.setAttribute('position', new B(m.position, 3)); c.setAttribute('normal', new B(m.normal, 4, true)); c.setAttribute('uv', new B(m.uv, 2)); c.setAttribute('tint', new B(m.tint, 4, true)); c.setAttribute('surf', new B(m.surf, 4)); c.setIndex(new B(m.index, 1)); c.computeBoundingSphere();
  return c;
}
export const BLOOM = [0xf02a6a, 0xe8402a, 0xffc21a, 0xffffff, 0xff7ab0, 0xc040c8, 0xff8a1e];
const SMALL = new Set<Plant>(['bush', 'flower', 'grass', 'paddy']);
/** Metres at which small plants fade out, before the quality factor. */
const PLANT_RANGE: Partial<Record<Plant, number>> = { grass: 62, paddy: 78, bush: 130, flower: 110, banana: 240 };
export const plantColor = (kind: Plant, t: number, c: THREE.Color) => (kind === 'flower' ? c.setHex(BLOOM[Math.floor(t * BLOOM.length) % BLOOM.length]!, THREE.SRGBColorSpace) : c.setRGB(0.82 + t * 0.3, 0.86 + ((t * 7) % 1) * 0.22, 0.72 + ((t * 13) % 1) * 0.3));

/** x, y, z, cos*s, sin*s, height scale, r, g, b */
const STRIDE = 9;
interface Kind { range: number; /** Up to this distance the detailed model is drawn. */ near: number; plant: boolean; full: MeshLike; far: MeshLike | null; meshes: [THREE.InstancedMesh | null, THREE.InstancedMesh | null]; count: [number, number]; radius: number }
type MeshLike = () => THREE.BufferGeometry;
interface Source { x0: number; z0: number; x1: number; z1: number; lists: [number, Float32Array][] }

/**
 * One instanced mesh per object and detail level for the whole world. The
 * visible instances are gathered from nearby units on the processor, so draw
 * calls stay constant however dense a street is, and detail falls off by the
 * distance of each object rather than of its whole chunk.
 */
export class InstancePool {
  readonly root = new THREE.Group();
  private kinds: Kind[];
  private sources = new Map<string, Source>();
  private dirty = true; private lx = 1e9; private ly = 0; private lz = 0; private dx = 0; private dz = 0; private dy = 0;
  private fwd = new THREE.Vector3(); private geometries: THREE.BufferGeometry[] = [];
  /** Instances drawn after the last gather. */
  active = 0;

  constructor(private lib: Library, private q: QualityPreset) {
    const k = q.detailDistance / 170, once = (f: () => THREE.BufferGeometry): MeshLike => { let g: THREE.BufferGeometry | null = null; return () => { if (!g) { g = f(); this.geometries.push(g); } return g; }; }, city = (f: () => MeshBuilder) => once(() => cityGeometry(f().data()!));
    this.kinds = [
      ...PLANTS.map((p): Kind => ({ range: SMALL.has(p) || p === 'banana' ? PLANT_RANGE[p]! * (0.4 + 0.6 * k) : 1e9, near: SMALL.has(p) ? 26 * k : 62 * k, plant: true, full: once(() => plantGeometry(p, 0)), far: once(() => plantGeometry(p, 1)), meshes: [null, null], count: [0, 0], radius: 5 })),
      ...PROP_IDS.map((id, i): Kind => { const simple = farProp(i); return { range: PROP_RANGE[id] * (0.45 + 0.55 * k), near: simple ? 42 * (0.5 + 0.5 * k) : 1e9, plant: false, full: city(() => propMesh(i)), far: simple ? city(simple) : null, meshes: [null, null], count: [0, 0], radius: 3 }; }),
    ];
    this.root.matrixAutoUpdate = false;
  }

  add(d: UnitData, x0: number, z0: number, x1: number, z1: number): void {
    const lists: [number, Float32Array][] = [], c = new THREE.Color(), dens = this.q.treeDensity;
    PLANTS.forEach((p, k) => {
      const a = d.plants[p], n = a.length / PLANT_STRIDE, keep = SMALL.has(p) ? dens * dens : dens, o: number[] = [];
      if (d.lod && SMALL.has(p)) return;
      for (let i = 0; i < n; i++) { if ((i * 0.61803) % 1 >= keep) continue; const q = i * PLANT_STRIDE, s = a[q + 4]!, t = a[q + 5]!; plantColor(p, t, c); o.push(a[q]!, a[q + 1]!, a[q + 2]!, Math.cos(a[q + 3]!) * s, Math.sin(a[q + 3]!) * s, s * (0.9 + t * 0.25), c.r, c.g, c.b); }
      if (o.length) lists.push([k, Float32Array.from(o)]);
    });
    for (const p of d.props) {
      const n = p.data.length / 4, o = new Float32Array(n * STRIDE);
      for (let i = 0; i < n; i++) { const w = p.data[i * 4 + 3]!; o.set([p.data[i * 4]!, p.data[i * 4 + 1]!, p.data[i * 4 + 2]!, Math.cos(w), Math.sin(w), 1, p.color[i * 3]! / 255, p.color[i * 3 + 1]! / 255, p.color[i * 3 + 2]! / 255], i * STRIDE); }
      lists.push([PLANTS.length + p.kind, o]);
    }
    this.sources.set(d.key, { x0, z0, x1, z1, lists }); this.dirty = true;
  }
  remove(key: string): void { if (this.sources.delete(key)) this.dirty = true; }

  private room(k: Kind, level: 0 | 1, n: number): THREE.InstancedMesh {
    let m = k.meshes[level];
    if (m && m.instanceMatrix.count >= n) return m;
    const size = Math.max(16, Math.ceil(n * 1.5)), g = (level ? k.far! : k.full)(), old = m;
    m = new THREE.InstancedMesh(g, k.plant ? this.lib.leaf : this.lib.city, size); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3);
    if (old) { (m.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array); (m.instanceColor.array as Float32Array).set(old.instanceColor!.array); this.root.remove(old); old.dispose(); }
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = !k.plant && this.q.shadows > 0;
    m.castShadow = this.q.shadows > 0 && level === 0 && k.range > 65 * (0.4 + (0.6 * this.q.detailDistance) / 170); if (k.plant) m.customDepthMaterial = this.lib.leafDepth;
    k.meshes[level] = m; this.root.add(m); return m;
  }

  update(cam: THREE.PerspectiveCamera): void {
    cam.getWorldDirection(this.fwd); const f = this.fwd, p = cam.position;
    if (!this.dirty && Math.abs(p.x - this.lx) + Math.abs(p.y - this.ly) + Math.abs(p.z - this.lz) < 2.5 && f.x * this.dx + f.y * this.dy + f.z * this.dz > 0.992) return;
    this.dirty = false; this.lx = p.x; this.ly = p.y; this.lz = p.z; this.dx = f.x; this.dy = f.y; this.dz = f.z;
    for (const k of this.kinds) k.count[0] = k.count[1] = 0;
    // Horizontal view cone with a margin, so that turning never shows a gap before the next gather.
    const hl = Math.hypot(f.x, f.z), wide = hl < 0.8, hx = f.x / (hl || 1), hz = f.z / (hl || 1), half = Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.3, cos = half > 1.5 ? -1 : Math.cos(half);
    this.active = 0;
    for (const s of this.sources.values()) {
      const ux = Math.max(s.x0 - p.x, 0, p.x - s.x1), uz = Math.max(s.z0 - p.z, 0, p.z - s.z1), ud = Math.hypot(ux, uz);
      for (const [ki, a] of s.lists) {
        const k = this.kinds[ki]!, R = k.range;
        if (ud > R) continue;
        const R2 = R * R, N2 = k.near * k.near, fade = R < 200 ? R * 0.78 : 1e9;
        for (let i = 0; i < a.length; i += STRIDE) {
          const x = a[i]!, y = a[i + 1]!, z = a[i + 2]!, ex = x - p.x, ey = y - p.y, ez = z - p.z, h2 = ex * ex + ez * ez, d2 = h2 + ey * ey;
          if (d2 > R2) continue;
          if (!wide && h2 > 1600 && ex * hx + ez * hz < cos * Math.sqrt(h2)) continue;
          const level = k.far && d2 > N2 ? 1 : 0, n = k.count[level]!, m = this.room(k, level, n + 1), M = m.instanceMatrix.array as Float32Array, C = m.instanceColor!.array as Float32Array, o = n * 16;
          const g = d2 > fade * fade ? Math.max(0.05, (R - Math.sqrt(d2)) / (R - fade)) : 1, c = a[i + 3]! * g, q = a[i + 4]! * g;
          M[o] = c; M[o + 1] = 0; M[o + 2] = -q; M[o + 3] = 0; M[o + 4] = 0; M[o + 5] = a[i + 5]! * g; M[o + 6] = 0; M[o + 7] = 0; M[o + 8] = q; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
          C[n * 3] = a[i + 6]!; C[n * 3 + 1] = a[i + 7]!; C[n * 3 + 2] = a[i + 8]!; k.count[level] = n + 1;
        }
      }
    }
    for (const k of this.kinds) for (const l of [0, 1] as const) {
      const m = k.meshes[l], n = k.count[l]; if (!m) continue;
      m.count = n; m.visible = n > 0; this.active += n; if (!n) continue;
      m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor!.clearUpdateRanges(); m.instanceColor!.addUpdateRange(0, n * 3); m.instanceColor!.needsUpdate = true;
    }
  }
  dispose(): void { for (const k of this.kinds) for (const m of k.meshes) m?.dispose(); for (const g of this.geometries) g.dispose(); this.root.clear(); this.sources.clear(); }
}
