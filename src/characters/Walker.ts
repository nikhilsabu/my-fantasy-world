import * as THREE from 'three';
import { MeshBuilder, S } from '../world/generation/MeshBuilder';

function part(material: THREE.Material, build: (b: MeshBuilder) => void): THREE.Mesh {
  const b = new MeshBuilder(); build(b);
  const d = b.data()!, g = new THREE.BufferGeometry(), B = THREE.BufferAttribute;
  g.setAttribute('position', new B(d.position, 3)); g.setAttribute('normal', new B(d.normal, 4, true)); g.setAttribute('uv', new B(d.uv, 2)); g.setAttribute('tint', new B(d.tint, 4, true)); g.setAttribute('surf', new B(d.surf, 4)); g.setIndex(new B(d.index, 1));
  const m = new THREE.Mesh(g, material); m.castShadow = true; return m;
}
const SKIN = 0x8a5a3c, SHIRT = 0x3f6f86, MUNDU = 0xf0e8d6, HAIR = 0x17120f;

/** The explorer: shirt, mundu with a kasavu border, sandals. Faces +z. */
export class Walker {
  readonly root = new THREE.Group();
  private arms: THREE.Mesh[]; private legs: THREE.Mesh[]; private body: THREE.Mesh; private phase = 0;
  constructor(m: THREE.Material) {
    this.body = part(m, (b) => {
      const ring = (list: [number, number, number][], c: number, sides = 14) => { for (let i = 0; i < list.length - 1; i++) { const [y0, r0, z0] = list[i]!, [y1, r1] = list[i + 1]!; b.cyl(0, y0, z0, r0, r1, y1 - y0, c, S.leaf, sides, i === list.length - 2); } };
      // Torso, neck, head and hair, each a stack of rings.
      ring([[0.93, 0.165, 0], [1.1, 0.18, 0], [1.28, 0.205, 0], [1.38, 0.185, 0], [1.44, 0.09, 0]], SHIRT); ring([[1.42, 0.058, 0], [1.54, 0.056, 0]], SKIN);
      ring([[1.51, 0.05, 0.015], [1.545, 0.085, 0.015], [1.61, 0.104, 0.01], [1.67, 0.106, 0.005], [1.72, 0.09, 0.005]], SKIN);
      ring([[1.625, 0.112, -0.016], [1.69, 0.116, -0.01], [1.74, 0.092, -0.006], [1.77, 0.03, -0.006]], HAIR); b.box(0, 1.6, 0.112, 0.03, 0.045, 0.03, SKIN, S.leaf);
      for (const s of [-1, 1]) b.box(s * 0.108, 1.6, 0.005, 0.02, 0.05, 0.035, SKIN, S.leaf);
      ring([[0.24, 0.2, 0], [0.55, 0.205, 0], [0.8, 0.195, 0], [0.95, 0.17, 0]], MUNDU, 16); b.cyl(0, 0.24, 0, 0.204, 0.204, 0.035, 0xc89a3a, S.leaf, 16, false);
    });
    this.arms = [-1, 1].map((s) => { const a = part(m, (b) => b.cyl(0, -0.27, 0, 0.055, 0.062, 0.29, SHIRT, S.leaf, 7).cyl(0, -0.55, 0.015, 0.036, 0.045, 0.29, SKIN, S.leaf, 7).box(0, -0.63, 0.02, 0.05, 0.1, 0.075, SKIN, S.leaf)); a.position.set(s * 0.212, 1.37, 0); a.rotation.z = s * 0.14; return a; });
    this.legs = [-1, 1].map((s) => { const l = part(m, (b) => b.cyl(0, -0.75, 0, 0.05, 0.085, 0.75, SKIN, S.leaf, 8).box(0, -0.8, 0.05, 0.09, 0.05, 0.25, 0x3a2a1c)); l.position.set(s * 0.095, 0.8, 0); return l; });
    this.root.add(this.body, ...this.arms, ...this.legs);
  }
  update(dt: number, speed: number, grounded: boolean): void {
    this.phase += dt * (3.2 + speed * 1.25) * (speed > 0.2 ? 1 : 0);
    const a = Math.min(0.5, speed * 0.12) * (grounded ? 1 : 0.4), s = Math.sin(this.phase), k = Math.min(1, dt * 12);
    const to = (o: THREE.Mesh, v: number) => { o.rotation.x += (v - o.rotation.x) * k; };
    to(this.legs[0]!, s * a); to(this.legs[1]!, -s * a); to(this.arms[0]!, -s * a * 0.8); to(this.arms[1]!, s * a * 0.8);
    this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.03 * Math.min(1, speed / 3); this.body.rotation.x = Math.min(0.12, speed * 0.014);
  }
  dispose(): void { for (const m of [this.body, ...this.arms, ...this.legs]) m.geometry.dispose(); }
}
