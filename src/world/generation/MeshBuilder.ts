/**
 * Surface types understood by the city shader. Windows, tiles, paving and
 * corrugation are drawn in the shader, which keeps triangle counts low.
 */
export const S = {
  paint: 0, windows: 1, curtain: 2, tile: 3, metal: 4, glass: 5, lamp: 6, paving: 7, shop: 8, led: 9, tarmac: 10, ballast: 11, thatch: 12, wood: 13, leaf: 14, car: 15, sign: 16, stripe: 17,
  brick: 18, concrete: 19, soil: 20, slab: 21, plaster: 22, stone: 23, rust: 24, kerb: 25, hazard: 26, signal: 27, laterite: 28, grass: 29, floor: 30,
} as const;

export interface MeshData { position: Float32Array; normal: Int8Array; uv: Float32Array; tint: Uint8Array; surf: Uint8Array; index: Uint32Array }
export type V3 = readonly [number, number, number];

/** Oriented box for physics: centre, half extents, yaw. */
export type SolidList = number[];

/** Growable, transform-aware mesh writer. Has no Three.js dependency, so it runs in the worker. */
export class MeshBuilder {
  pos = new Float32Array(3 * 1024); nor = new Int8Array(4 * 1024); uvs = new Float32Array(2 * 1024);
  tin = new Uint8Array(4 * 1024); sur = new Uint8Array(4 * 1024); idx = new Uint32Array(6 * 1024);
  nv = 0; ni = 0;
  /** Physics boxes gathered while building. */
  solids: SolidList = [];
  /** Per-building random byte, used to vary windows and weathering. */
  seed = 0;
  /** World height of the ground under the current object. Drives splash marks, damp and contact shading. */
  ground = -1e9;
  /** 1 marks surfaces that take the colour given to a prop. `over` is that colour when a prop is baked in. */
  mark = 0; over = -1;
  /** Repeated objects: kind, x, y, z, yaw, colour. Drawn as instances where there are enough of them. */
  props: number[] = [];
  private tx = 0; private ty = 0; private tz = 0; private c = 1; private s = 0; private yaw = 0;
  private stack: number[] = [];

  constructor(private ox = 0, private oz = 0) {}

  push(x: number, y: number, z: number, yaw = 0): this {
    this.stack.push(this.tx, this.ty, this.tz, this.yaw);
    const wx = this.tx + x * this.c + z * this.s, wz = this.tz - x * this.s + z * this.c;
    this.tx = wx; this.ty += y; this.tz = wz; this.yaw += yaw; this.c = Math.cos(this.yaw); this.s = Math.sin(this.yaw);
    return this;
  }
  pop(): this {
    this.yaw = this.stack.pop()!; this.tz = this.stack.pop()!; this.ty = this.stack.pop()!; this.tx = this.stack.pop()!;
    this.c = Math.cos(this.yaw); this.s = Math.sin(this.yaw);
    return this;
  }

  private grow(v: number, i: number): void {
    if ((this.nv + v) * 3 > this.pos.length) {
      const n = Math.max(this.nv + v, (this.pos.length / 3) * 2);
      const g = <T extends Float32Array | Int8Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as new (n: number) => T)(n * k); b.set(a as never); return b; };
      this.pos = g(this.pos, 3) as Float32Array<ArrayBuffer>; this.nor = g(this.nor, 4) as Int8Array<ArrayBuffer>; this.uvs = g(this.uvs, 2) as Float32Array<ArrayBuffer>; this.tin = g(this.tin, 4) as Uint8Array<ArrayBuffer>; this.sur = g(this.sur, 4) as Uint8Array<ArrayBuffer>;
    }
    if (this.ni + i > this.idx.length) { const b = new Uint32Array(Math.max(this.ni + i, this.idx.length * 2)); b.set(this.idx); this.idx = b; }
  }

  vert(p: V3, nx: number, ny: number, nz: number, u: number, v: number, color: number, type: number, extra = 0): number {
    if (this.nv * 3 + 3 > this.pos.length) this.grow(64, 0);
    const k = this.nv++;
    if (this.mark && this.over >= 0) color = this.over;
    this.pos[k * 3] = this.tx + p[0] * this.c + p[2] * this.s - this.ox;
    this.pos[k * 3 + 1] = this.ty + p[1];
    this.pos[k * 3 + 2] = this.tz - p[0] * this.s + p[2] * this.c - this.oz;
    this.nor[k * 4] = (nx * this.c + nz * this.s) * 127; this.nor[k * 4 + 1] = ny * 127; this.nor[k * 4 + 2] = (-nx * this.s + nz * this.c) * 127;
    this.uvs[k * 2] = u; this.uvs[k * 2 + 1] = v;
    this.tin[k * 4] = color >> 16; this.tin[k * 4 + 1] = (color >> 8) & 255; this.tin[k * 4 + 2] = color & 255; this.tin[k * 4 + 3] = Math.max(0, Math.min(255, (this.ty + p[1] - this.ground) * 10));
    this.sur[k * 4] = type; this.sur[k * 4 + 1] = this.seed; this.sur[k * 4 + 2] = extra || (this.over < 0 ? this.mark : 0);
    return k;
  }

  /** Counter-clockwise when seen from the front. `uv` is [u0, v0, u1, v1]. */
  quad(a: V3, b: V3, c: V3, d: V3, color: number, type: number = S.paint, uv?: readonly [number, number, number, number], extra = 0): this {
    this.grow(4, 6);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const [u0, v0, u1, v1] = uv ?? [0, 0, Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)];
    const i = this.vert(a, nx, ny, nz, u0, v0, color, type, extra);
    this.vert(b, nx, ny, nz, u1, v0, color, type, extra); this.vert(c, nx, ny, nz, u1, v1, color, type, extra); this.vert(d, nx, ny, nz, u0, v1, color, type, extra);
    const n = this.ni; this.idx[n] = i; this.idx[n + 1] = i + 1; this.idx[n + 2] = i + 2; this.idx[n + 3] = i; this.idx[n + 4] = i + 2; this.idx[n + 5] = i + 3; this.ni += 6;
    return this;
  }
  /** Joins three vertices written with `vert`. */
  face(a: number, b: number, c: number): this { this.grow(64, 3); const n = this.ni; this.idx[n] = a; this.idx[n + 1] = b; this.idx[n + 2] = c; this.ni += 3; return this; }
  tri(a: V3, b: V3, c: V3, color: number, type: number = S.paint): this {
    this.grow(3, 3);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const uv = (p: V3): [number, number] => (Math.abs(ny) > 0.7 ? [p[0], p[2]] : Math.abs(nz) > Math.abs(nx) ? [p[0], p[1]] : [p[2], p[1]]);
    const i = this.vert(a, nx, ny, nz, ...uv(a), color, type); this.vert(b, nx, ny, nz, ...uv(b), color, type); this.vert(c, nx, ny, nz, ...uv(c), color, type);
    const n = this.ni; this.idx[n] = i; this.idx[n + 1] = i + 1; this.idx[n + 2] = i + 2; this.ni += 3;
    return this;
  }

  /**
   * Box standing on y. `faces` picks sides: f front(+z) b back r right(+x) l left t top u under.
   * `bay` sets window bay width and floor height for facade surfaces.
   */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, type: number = S.paint, o: { faces?: string; bay?: [number, number]; top?: number; topType?: number; extra?: number } = {}): this {
    const ex = o.extra ?? 0, f = o.faces ?? 'fbrlt', x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
    const uv = (len: number): [number, number, number, number] => (o.bay ? [0, 0, Math.max(1, Math.round(len / o.bay[0])), h / o.bay[1]] : [0, 0, len, h]);
    if (f.includes('f')) this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], color, type, uv(w), ex);
    if (f.includes('b')) this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], color, type, uv(w), ex);
    if (f.includes('r')) this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], color, type, uv(d), ex);
    if (f.includes('l')) this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], color, type, uv(d), ex);
    const tt = o.topType ?? (o.bay ? S.paint : type);
    if (f.includes('t')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], o.top ?? color, tt);
    if (f.includes('u')) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], color, tt);
    return this;
  }
  solid(x: number, y: number, z: number, w: number, h: number, d: number): this {
    this.solids.push(this.tx + x * this.c + z * this.s, this.ty + y + h / 2, this.tz - x * this.s + z * this.c, w / 2, h / 2, d / 2, this.yaw);
    return this;
  }
  /** Places a shared object. `solids` are boxes [x, y, z, w, h, d] in the object's own space. */
  prop(kind: number, solids: readonly (readonly number[])[], x: number, y: number, z: number, yaw = 0, color = 0xffffff): this {
    this.push(x, y, z, yaw);
    this.props.push(kind, this.tx, this.ty, this.tz, this.yaw, color);
    for (const q of solids) this.solid(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!);
    return this.pop();
  }
  /** Visible box that also blocks the player. */
  wall(x: number, y: number, z: number, w: number, h: number, d: number, color: number, type: number = S.paint, o = {}): this { return this.box(x, y, z, w, h, d, color, type, o).solid(x, y, z, w, h, d); }

  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, color: number, type: number = S.paint, sides = 8, cap = true): this {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.quad([x + cb * r0, y, z + sb * r0], [x + ca * r0, y, z + sa * r0], [x + ca * r1, y + h, z + sa * r1], [x + cb * r1, y + h, z + sb * r1], color, type);
      if (sides > 4) {
        // Radial normals, so columns and drums shade as round.
        const k = (this.nv - 4) * 4, sl = Math.hypot(h, r0 - r1) || 1, nr = h / sl, ny = (r0 - r1) / sl;
        [[cb, sb], [ca, sa], [ca, sa], [cb, sb]].forEach(([u, v], q) => { this.nor[k + q * 4] = (u! * this.c + v! * this.s) * nr * 127; this.nor[k + q * 4 + 1] = ny * 127; this.nor[k + q * 4 + 2] = (-u! * this.s + v! * this.c) * nr * 127; });
      }
      if (cap && r1 > 0.01) this.tri([x, y + h, z], [x + cb * r1, y + h, z + sb * r1], [x + ca * r1, y + h, z + sa * r1], color, type);
    }
    return this;
  }
  /** Wheel or drum lying on its side, axis along local x (or z). */
  drum(x: number, y: number, z: number, r: number, w: number, color: number, sides = 8, axis: 'x' | 'z' = 'x'): this {
    const P = (a: number, t: number): V3 => (axis === 'x' ? [x + t, y + Math.sin(a) * r, z + Math.cos(a) * r] : [x - Math.cos(a) * r, y + Math.sin(a) * r, z + t]);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, h = w / 2, C = (t: number): V3 => (axis === 'x' ? [x + t, y, z] : [x, y, z + t]);
      this.quad(P(b, h), P(b, -h), P(a, -h), P(a, h), color);
      this.tri(C(h), P(b, h), P(a, h), color); this.tri(C(-h), P(a, -h), P(b, -h), color);
      // Hub cap, a little proud of the tyre wall.
      const H = (ang: number, t: number): V3 => { const p = P(ang, t), c = C(t); return [c[0] + (p[0] - c[0]) * 0.58, c[1] + (p[1] - c[1]) * 0.58, c[2] + (p[2] - c[2]) * 0.58]; };
      this.tri(C(h + 0.012), H(b, h + 0.012), H(a, h + 0.012), 0x9a9da0); this.tri(C(-h - 0.012), H(a, -h - 0.012), H(b, -h - 0.012), 0x9a9da0);
    }
    return this;
  }
  /** Hip roof (ridge along the longer side) with eaves overhang. gable=0..1 pulls the ridge ends outward. */
  hip(x: number, y: number, z: number, w: number, d: number, rise: number, over: number, color: number, type: number = S.tile, gable = 0): this {
    const W = w / 2 + over, D = d / 2 + over, along = w >= d, run = along ? D : W, ridge = Math.max(0, (along ? W - D : D - W)) + run * gable;
    const e = y - over * (rise / run) * 0.6, t = y + rise, th = 0.12;
    const A: V3 = [x - W, e, z + D], B: V3 = [x + W, e, z + D], C: V3 = [x + W, e, z - D], E: V3 = [x - W, e, z - D];
    const R0: V3 = along ? [x - ridge, t, z] : [x, t, z + ridge], R1: V3 = along ? [x + ridge, t, z] : [x, t, z - ridge];
    if (along) { this.quad(A, B, R1, R0, color, type); this.quad(C, E, R0, R1, color, type); this.tri(B, C, R1, color, type); this.tri(E, A, R0, color, type); }
    else { this.quad(B, C, R1, R0, color, type); this.quad(E, A, R0, R1, color, type); this.tri(A, B, R0, color, type); this.tri(C, E, R1, color, type); }
    // Soffit and fascia, so eaves read as solid from the street.
    this.quad(E, C, B, A, 0x6b4a34, S.wood);
    void th;
    return this;
  }
  /** Straight beam between two points. */
  beam(a: V3, b: V3, t: number, color: number, type: number = S.paint): this {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1e-3, sx = (-dz / l) * t / 2, sz = (dx / l) * t / 2, h = t / 2;
    const flat = l > Math.abs(dy) * 0.2, ux = flat ? 0 : t / 2, uy = flat ? h : 0;
    const P = (p: V3, i: number, j: number): V3 => [p[0] + sx * i + ux * j, p[1] + uy * j, p[2] + sz * i];
    this.quad(P(a, 1, -1), P(b, 1, -1), P(b, 1, 1), P(a, 1, 1), color, type); this.quad(P(b, -1, -1), P(a, -1, -1), P(a, -1, 1), P(b, -1, 1), color, type);
    this.quad(P(a, 1, 1), P(b, 1, 1), P(b, -1, 1), P(a, -1, 1), color, type); this.quad(P(a, -1, -1), P(b, -1, -1), P(b, 1, -1), P(a, 1, -1), color, type);
    return this;
  }
  /** Walkable flight of steps rising from z0 to z1 (or the reverse) along local z. */
  stairs(x: number, y: number, z: number, w: number, rise: number, run: number, color: number, dir: 1 | -1 = 1, block = true): this {
    const n = Math.max(1, Math.round(rise / 0.17));
    for (let i = 0; i < n; i++) {
      const h = ((i + 1) / n) * rise, zz = z + dir * ((i + 0.5) / n) * run;
      if (block) this.wall(x, y, zz, w, h, run / n, color, S.paint, { faces: dir > 0 ? 'brlt' : 'frlt' });
      else { this.box(x, y + h - 0.2, zz, w, 0.2, run / n + 0.02, color, S.paint, { faces: 'fbrltu' }); this.solid(x, y + h - 0.2, zz, w, 0.2, run / n + 0.02); }
    }
    return this;
  }
  data(): MeshData | null {
    if (!this.ni) return null;
    return { position: this.pos.slice(0, this.nv * 3), normal: this.nor.slice(0, this.nv * 4), uv: this.uvs.slice(0, this.nv * 2), tint: this.tin.slice(0, this.nv * 4), surf: this.sur.slice(0, this.nv * 4), index: this.idx.slice(0, this.ni) };
  }
}
