import * as THREE from 'three';

/** Surfaces of the town. The shader in buildings.ts draws the fine structure of each. */
export const MAT = { plaster: 0, tile: 1, concrete: 2, glass: 3, sheet: 4, wood: 5, shutter: 6, stone: 7, facade: 8, shopfront: 9, plain: 10 } as const;
export type Mat = typeof MAT[keyof typeof MAT];
export type V3 = [number, number, number];
export type Tone = number;                       // 0xrrggbb

/** A local set of axes: s runs along a wall, y up, o out of the wall. */
export class Frame {
  constructor(public x: number, public y: number, public z: number, public rx: number, public rz: number, public ox: number, public oz: number) {}
  at(s: number, y: number, o: number): V3 { return [this.x + this.rx * s + this.ox * o, this.y + y, this.z + this.rz * s + this.oz * o]; }
  dir(s: number, y: number, o: number): V3 { return [this.rx * s + this.ox * o, y, this.rz * s + this.oz * o]; }
  move(s: number, y: number, o: number): Frame { const p = this.at(s, y, o); return new Frame(p[0], p[1], p[2], this.rx, this.rz, this.ox, this.oz); }
  /** The same place, facing a quarter turn on. */
  turn(k: number): Frame { let f: Frame = this; for (let i = 0; i < ((k % 4) + 4) % 4; i++) f = new Frame(f.x, f.y, f.z, f.ox, f.oz, -f.rx, -f.rz); return f; }
}

export class Builder {
  p: number[] = []; n: number[] = []; uv: number[] = []; t: number[] = []; i: number[] = [];
  get empty() { return !this.i.length; }
  vert(p: V3, n: V3, u: number, v: number, tone: Tone, mat: number): number { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(u, v); this.t.push(tone >> 16, (tone >> 8) & 255, tone & 255, mat * 20); return this.p.length / 3 - 1; }
  /** Four corners in order. `out` says roughly which way the face looks. */
  quad(a: V3, b: V3, c: V3, d: V3, out: V3, tone: Tone, mat: Mat, uv: number[] = [0, 0, 1, 0, 1, 1, 0, 1]): void {
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-6) return;
    const flip = nx * out[0] + ny * out[1] + nz * out[2] < 0, k = (flip ? -1 : 1) / l; nx *= k; ny *= k; nz *= k; const n: V3 = [nx, ny, nz];
    const o = this.vert(a, n, uv[0], uv[1], tone, mat); this.vert(b, n, uv[2], uv[3], tone, mat); this.vert(c, n, uv[4], uv[5], tone, mat); this.vert(d, n, uv[6], uv[7], tone, mat);
    if (flip) this.i.push(o, o + 2, o + 1, o, o + 3, o + 2); else this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  tri(a: V3, b: V3, c: V3, out: V3, tone: Tone, mat: Mat, uv: number[] = [0, 0, 1, 0, .5, 1]): void { this.quad(a, b, c, c, out, tone, mat, [...uv, uv[4], uv[5]]); }
  /** Upright face at distance o. Texture runs in metres. */
  face(f: Frame, s0: number, s1: number, y0: number, y1: number, o: number, tone: Tone, mat: Mat, uv?: number[]): void { if (s1 - s0 < .01 || y1 - y0 < .01) return; this.quad(f.at(s0, y0, o), f.at(s1, y0, o), f.at(s1, y1, o), f.at(s0, y1, o), f.dir(0, 0, 1), tone, mat, uv ?? [s0, y0, s1, y0, s1, y1, s0, y1]); }
  /** Level face at height y, looking up or down. */
  level(f: Frame, s0: number, s1: number, y: number, o0: number, o1: number, up: boolean, tone: Tone, mat: Mat): void { this.quad(f.at(s0, y, o0), f.at(s1, y, o0), f.at(s1, y, o1), f.at(s0, y, o1), [0, up ? 1 : -1, 0], tone, mat, [s0, o0, s1, o0, s1, o1, s0, o1]); }
  /** Box. `skip`: b back, d bottom, t top, e ends */
  box(f: Frame, s0: number, s1: number, y0: number, y1: number, o0: number, o1: number, tone: Tone, mat: Mat, skip = 'bd'): void {
    this.face(f, s0, s1, y0, y1, o1, tone, mat); if (!skip.includes('b')) this.quad(f.at(s0, y0, o0), f.at(s1, y0, o0), f.at(s1, y1, o0), f.at(s0, y1, o0), f.dir(0, 0, -1), tone, mat, [s0, y0, s1, y0, s1, y1, s0, y1]);
    if (!skip.includes('t')) this.level(f, s0, s1, y1, o0, o1, true, tone, mat); if (!skip.includes('d')) this.level(f, s0, s1, y0, o0, o1, false, tone, mat);
    if (!skip.includes('e')) for (const s of [s0, s1]) this.quad(f.at(s, y0, o0), f.at(s, y0, o1), f.at(s, y1, o1), f.at(s, y1, o0), f.dir(s === s0 ? -1 : 1, 0, 0), tone, mat, [o0, y0, o1, y0, o1, y1, o0, y1]);
  }
  /** Any level outline. */
  plate(ring: [number, number][], y: number, up: boolean, tone: Tone, mat: Mat): void {
    const o = this.p.length / 3, v = ring.map(([a, b]) => new THREE.Vector2(a, b)); for (const [x, z] of ring) this.vert([x, y, z], [0, up ? 1 : -1, 0], x, z, tone, mat);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(v, [])) { const cross = (v[b].x - v[a].x) * (v[c].y - v[a].y) - (v[b].y - v[a].y) * (v[c].x - v[a].x); if ((cross < 0) === up) this.i.push(o + a, o + b, o + c); else this.i.push(o + a, o + c, o + b); }
  }
  /** Turned shape around an upright axis: pairs of radius and height. */
  lathe(f: Frame, s: number, o: number, prof: [number, number][], sides: number, tone: Tone, mat: Mat, phase = 0): void {
    const w = this.p.length / 3, c = f.at(s, 0, o);
    for (let j = 0; j < prof.length; j++) { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l; for (let k = 0; k <= sides; k++) { const q = k / sides * Math.PI * 2 + phase, x = Math.cos(q), z = Math.sin(q); this.vert([c[0] + x * prof[j][0], c[1] + prof[j][1], c[2] + z * prof[j][0]], [x * nr, ny, z * nr], k / sides * 6, prof[j][1], tone, mat); } }
    for (let j = 0; j < prof.length - 1; j++) for (let k = 0; k < sides; k++) { const a = w + j * (sides + 1) + k, b = a + 1, d = a + sides + 1, e = d + 1; this.i.push(a, d, b, b, d, e); }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.n.map((v) => Math.round(v * 127))), 3, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(this.t), 4, true));
    g.setIndex(new THREE.BufferAttribute(this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
