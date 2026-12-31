import * as THREE from 'three';
import { construct, type Sign } from './architecture';
import { Builder } from './mesh';
import { matte } from './shading';
import type { Ground } from './ground';
import type { Building, Town } from './town';

const CELL = 150, N = 6000 / CELL, FONT = '"Anek Malayalam", sans-serif';

/** Paint, tiles, shutters and glass, drawn from the material number that every corner carries. */
function townMaterial(far: boolean): THREE.MeshLambertMaterial {
  const m = matte({
    vertexHead: 'attribute vec4 tone; varying vec4 vTone; varying vec2 vSpot; varying vec3 vFace;', vertex: 'vTone = tone; vSpot = uv; vFace = normal;', head: `varying vec4 vTone; varying vec2 vSpot; varying vec3 vFace;
      float bar(float x, float w) { float f = abs(fract(x) - .5), a = fwidth(x); return 1.0 - smoothstep(.5 - w - a, .5 - w + a, f) * 1.0; }
      float box2(vec2 p, vec2 lo, vec2 hi, vec2 a) { vec2 s = smoothstep(lo - a, lo + a, p) * (1.0 - smoothstep(hi - a, hi + a, p)); return s.x * s.y; }`,
    colour: `c = pow(vTone.rgb, vec3(2.2)); int k = int(vTone.a * 255.0 / 20.0 + .5); vec2 q = vSpot; float px = length(fwidth(q)), n = fbm(site.xz * .7 + site.y * .55 + 3.0), detail = 1.0 - smoothstep(.05, .35, px); vec3 look = normalize(site - cameraPosition);
      vec3 sky = mix(vec3(.17, .23, .26), vec3(.42, .55, .62), clamp(reflect(look, normalize(vFace)).y * .9 + .3, 0.0, 1.0));
      if (k == 0) { float streak = fbm(vec2(q.x * 3.1, q.y * .16) + site.xz * .02); c *= .86 + n * .24; c *= 1.0 - .30 * smoothstep(.52, .82, streak) * (.4 + .6 * n); c = mix(c, c * vec3(.62, .66, .55), (1.0 - smoothstep(.0, .75, q.y + (n - .5) * .7)) * .5 * step(0.0, q.y)); }
      else if (k == 1) { float row = q.y / .30, col = q.x / .24 + floor(row) * .5, id = hash21(vec2(floor(col), floor(row))); float e = smoothstep(.0, .22, fract(row)) * (.86 + .14 * smoothstep(.0, .25, abs(fract(col) - .5))); c *= mix(.86, e * (.8 + id * .36), detail); c = mix(c, c * vec3(.5, .52, .46), smoothstep(.5, .85, fbm(site.xz * .8 + 11.0)) * .55); }
      else if (k == 2) { c *= .78 + n * .4; c = mix(c, c * vec3(.55, .58, .53), smoothstep(.55, .85, fbm(site.xz * 1.7 + site.y)) * .5); }
      else if (k == 3) { float f = pow(1.0 - abs(dot(look, normalize(vFace))), 3.0); c = mix(c * .8, sky, .22 + .55 * f); }
      else if (k == 4) { c *= .86 + .2 * mix(.5, .5 + .5 * sin(q.x * 26.0), 1.0 - smoothstep(.03, .12, px)); c = mix(c, vec3(.17, .08, .04), smoothstep(.66, .9, fbm(site.xz * .6 + 4.0)) * .45); c *= 1.0 - .2 * step(.96, fract(q.y / 2.4)) * detail; }
      else if (k == 5) { c *= .8 + .35 * vnoise(vec2(q.x * 22.0, q.y * 1.6)); c *= 1.0 - .35 * detail * step(.93, fract(q.x * 3.2)); }
      else if (k == 6) { c *= mix(.86, .66 + .42 * abs(sin(q.y * 31.0)), 1.0 - smoothstep(.02, .09, px)); c = mix(c, c * .6, smoothstep(.55, .9, n) * .5); }
      else if (k == 7) { vec2 g = vec2(q.x / .42, q.y / .24); g.x += floor(g.y) * .5; float id = hash21(floor(g)); vec2 e = abs(fract(g) - .5); c *= mix(.92, (.78 + id * .34) * (1.0 - .35 * smoothstep(.42, .48, max(e.x, e.y))), detail) * (.8 + n * .35); }
      else if (k == 8) { vec2 p = fract(q), a = clamp(fwidth(q), .004, .5); float w = box2(p, vec2(.26, .30), vec2(.74, .72), a), shadow = box2(p, vec2(.2, .72), vec2(.8, .80), a), sill = box2(p, vec2(.22, .26), vec2(.78, .295), a), id = hash21(floor(q) + floor(site.xz * .02));
        float blur = smoothstep(.25, .8, max(a.x, a.y)); c *= .84 + n * .26; vec3 g = mix(vec3(.025, .045, .055), sky, .25 + id * .2); vec3 d = mix(c, c * .52, shadow); d = mix(d, g, w); d *= 1.0 + sill * .25; c = mix(d, mix(c, vec3(.05, .07, .08), .24), blur); }
      else if (k == 9) { vec2 p = fract(q), a = clamp(fwidth(q), .004, .5); float id = hash21(vec2(floor(q.x), floor(site.x * .05) + floor(site.z * .05))), hole = box2(p, vec2(.06, .0), vec2(.94, .72), a), sign = box2(p, vec2(.03, .76), vec2(.97, .98), a); vec3 board = mix(c, vec3(.55, .52, .44), step(.66, id)), in_ = id < .36 ? vec3(.10, .16, .20) : id < .62 ? vec3(.05, .07, .08) : vec3(.12, .09, .06); c = mix(vec3(.62, .58, .48) * (.85 + n * .2), in_ * (.75 + .3 * p.y), hole); c = mix(c, board, sign); }`,
  }, { side: THREE.DoubleSide });
  m.name = far ? 'town-far' : 'town-near'; return m;
}

/** A plain painted board with the name that the map gives. Colours are generic: nothing here copies a real brand. */
function boards(signs: Sign[], cache: (THREE.CanvasTexture)[]): { geometry: THREE.BufferGeometry; texture: THREE.CanvasTexture } {
  const cols = 2, cw = 512, ch = 80, rows = Math.ceil(signs.length / cols), W = cols * cw, H = 2 ** Math.ceil(Math.log2(rows * ch)), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!, b = new Builder(); g.textAlign = 'center'; g.textBaseline = 'middle';
  // A wall runs right to left when seen from the street, so the picture is turned round.
  signs.forEach((s, i) => {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch, w = s.s1 - s.s0, h = s.y1 - s.y0, k = Math.min(2.4, (w / h) / (cw / ch)), hex = '#' + s.tone.toString(16).padStart(6, '0'), light = ((s.tone >> 16) * 3 + ((s.tone >> 8) & 255) * 6 + (s.tone & 255)) / 10 > 150, ink = light ? '#22303a' : '#f6f1e2'; g.fillStyle = hex; g.fillRect(x, y, cw, ch);
    if (s.text) {
      const [en, ml] = s.text, one = !en || !ml, put = (t: string, cy: number, size: number, weight: number) => { g.save(); g.font = `${weight} ${size}px ${FONT}`; const tw = g.measureText(t).width / k, fit = Math.min(1, (cw - 36) / tw); g.translate(x + cw / 2, y + cy); g.scale(fit / k, Math.max(fit, .62)); g.fillStyle = ink; g.fillText(t, 0, 0); g.restore(); };
      if (one) put(en || ml, ch * .54, 46, 700); else { put(ml, ch * .31, 33, 700); put(en, ch * .74, 25, 500); }
      g.strokeStyle = ink; g.globalAlpha = .4; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, cw - 10, ch - 10); g.globalAlpha = 1;
    } else { g.fillStyle = ink; g.globalAlpha = .18; g.fillRect(x, y + ch * .78, cw, ch * .1); g.globalAlpha = 1; }
    const u0 = (x + 2) / W, u1 = (x + cw - 2) / W, v0 = 1 - (y + ch - 1) / H, v1 = 1 - (y + 1) / H, f = s.f; b.face(f, s.s0, s.s1, s.y0, s.y1, s.o, 0xffffff, 0, [u1, v0, u0, v0, u0, v1, u1, v1]); const e = [u0, v0, u0, v0, u0, v0, u0, v0];
    b.level(f, s.s0, s.s1, s.y1, 0, s.o, true, 0, 0); b.level(f, s.s0, s.s1, s.y0, 0, s.o, false, 0, 0); for (let j = b.uv.length - 16; j < b.uv.length; j += 2) { b.uv[j] = u0; b.uv[j + 1] = v0; }
    for (const q of [s.s0, s.s1]) b.quad(f.at(q, s.y0, 0), f.at(q, s.y0, s.o), f.at(q, s.y1, s.o), f.at(q, s.y1, 0), f.dir(q === s.s0 ? -1 : 1, 0, 0), 0, 0, e);
  });
  const geometry = b.geometry(), texture = new THREE.CanvasTexture(cv); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; cache.push(texture); return { geometry, texture };
}

interface Cell { list: Building[]; x: number; z: number; low: number; high: number; far: number; near: THREE.Group | null; use: number }
export class Buildings {
  group = new THREE.Group(); private cells: Cell[] = []; private far: THREE.BatchedMesh; private nearMat = townMaterial(false); private farMat = townMaterial(true); private estimated = true; private tick = 0; building = 0;
  constructor(town: Town, private ground: Ground) {
    const by = new Map<number, Building[]>(); for (const b of town.buildings) { const k = Math.floor((b.z + 3000) / CELL) * N + Math.floor((b.x + 3000) / CELL); let l = by.get(k); if (!l) by.set(k, l = []); l.push(b); }
    // Homes that are estimated go into geometries of their own, so that they can be hidden at once.
    const parts: { cell: Cell; g: THREE.BufferGeometry; extra: boolean }[] = []; let v = 0, i = 0;
    for (const [k, list] of by) {
      const cell: Cell = { list, x: (k % N + .5) * CELL - 3000, z: (Math.floor(k / N) + .5) * CELL - 3000, low: Math.min(...list.map((b) => b.y)), high: Math.max(...list.map((b) => b.top)), far: 0, near: null, use: 0 }; this.cells.push(cell);
      for (const extra of [false, true]) { const m = new Builder(), sub = list.filter((b) => (b.sure === 2) === extra); for (const b of sub) construct(b, { m, signs: [], near: false, ground: (x, z) => ground.terrain(x, z) }); if (m.empty) continue; const g = m.geometry(); parts.push({ cell, g, extra }); v += g.attributes.position.count; i += g.index!.count; }
    }
    this.far = new THREE.BatchedMesh(parts.length, v, i, this.farMat); this.far.castShadow = this.far.receiveShadow = true; this.far.name = 'buildings'; this.far.sortObjects = false; const one = new THREE.Matrix4();
    this.slots = parts.map((p) => { const id = this.far.addInstance(this.far.addGeometry(p.g)); this.far.setMatrixAt(id, one); p.g.dispose(); return { id, cell: p.cell, extra: p.extra }; }); this.group.add(this.far);
  }
  private slots: { id: number; cell: Cell; extra: boolean }[];
  /** How many buildings are on view, near or far. */
  shown() { return this.cells.reduce((s, c) => s + c.list.filter((b) => this.estimated || b.sure !== 2).length, 0); }
  triangles() { return { cells: this.cells.length, near: this.cells.filter((c) => c.near).length }; }
  private make(c: Cell): THREE.Group {
    const m = new Builder(), signs: Sign[] = [], g = new THREE.Group(), cache: THREE.CanvasTexture[] = []; for (const b of c.list) if (this.estimated || b.sure !== 2) construct(b, { m, signs, near: true, ground: (x, z) => this.ground.terrain(x, z) });
    if (!m.empty) { const mesh = new THREE.Mesh(m.geometry(), this.nearMat); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; g.add(mesh); }
    if (signs.length) { const { geometry, texture } = boards(signs, cache), mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: texture })); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.name = 'signs'; g.add(mesh); }
    this.group.add(g); return g;
  }
  private drop(c: Cell) { if (!c.near) return; for (const o of c.near.children as THREE.Mesh[]) { o.geometry.dispose(); if (o.name === 'signs') { const m = o.material as THREE.MeshLambertMaterial; m.map?.dispose(); m.dispose(); } } this.group.remove(c.near); c.near = null; }
  showEstimated(on: boolean) { if (on === this.estimated) return; this.estimated = on; for (const c of this.cells) if (c.list.some((b) => b.sure === 2)) this.drop(c); }
  /** Full detail close to the camera, one block per frame. Returns false while blocks are waiting. */
  update(cam: THREE.Vector3, reach: number): boolean {
    this.tick++; const want: { c: Cell; d: number }[] = [];
    for (const c of this.cells) { const d = Math.hypot(Math.max(Math.abs(c.x - cam.x) - CELL / 2, 0), Math.max(cam.y - c.high, 0), Math.max(Math.abs(c.z - cam.z) - CELL / 2, 0)); if (d < reach) { c.use = this.tick; if (!c.near) want.push({ c, d }); } else if (c.near && d > reach * 1.25) this.drop(c); }
    want.sort((a, b) => a.d - b.d); const end = performance.now() + 6; let done = 0; for (const { c } of want) { if (done && performance.now() > end) break; c.near = this.make(c); done++; }
    for (const s of this.slots) this.far.setVisibleAt(s.id, !s.cell.near && (this.estimated || !s.extra)); this.building = want.length - done; return !this.building;
  }
  dispose() { for (const c of this.cells) this.drop(c); this.far.dispose(); this.nearMat.dispose(); this.farMat.dispose(); }
}
