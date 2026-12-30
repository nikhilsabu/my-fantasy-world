import { Builder, Frame, MAT, type Mat, type Tone } from './mesh';
import type { Building } from './town';
import { Rng } from '../utils/rng';

/**
 * Builds the shape of one building from its footprint. Kerala town architecture: recessed windows under concrete sunshades,
 * tiled hip roofs and flat terraces with water tanks, shop rows with rolling shutters, verandah schools, and separate designs for places of worship.
 * `near` is the full design, otherwise a light version for the distance with the same outline and window grid.
 */
export interface Sign { text: [string, string] | null; tone: Tone; f: Frame; s0: number; s1: number; y0: number; y1: number; o: number }
export interface Out { m: Builder; signs: Sign[]; near: boolean; ground: (x: number, z: number) => number }

const WALL: Tone[] = [0xefeadd, 0xe9e2cf, 0xf1ece4, 0xe4d9b8, 0xddd6c6, 0xe8d3ac, 0xd9dccb, 0xe6cdbb, 0xc9d3c0, 0xd4dbe0, 0xe9c9a0, 0xf0e6c4, 0xcfd9c4, 0xe2b99a, 0xb9cbd0, 0xe7dfd0];
const VIVID: Tone[] = [0xd98c5f, 0x8fae7a, 0x7fa6b5, 0xd9b45b, 0xc77f72, 0xa8b86a];
const TRIM: Tone[] = [0xf4f1e8, 0xb7ab97, 0x8c5a41, 0x9a9a92, 0xcfc4ae, 0x6f7f74];
const TILE: Tone[] = [0xa9563a, 0x9a4a33, 0x8a4532, 0xb2664a, 0x7c4636];
const SHEET: Tone[] = [0x5f7f8c, 0x9ea6a8, 0x3f6f62, 0x8a4a40, 0xb8bdbb, 0x4f6a8c];
const SHUT: Tone[] = [0x5f7f97, 0x8c9296, 0x4f6f5f, 0x7f4f45, 0x9c8a66, 0x48617c];
export const BOARD: Tone[] = [0x9c2f2a, 0x1f5a4a, 0x24476f, 0xd9a13a, 0xf0ece0, 0x5a3560, 0x2f6f86, 0xc25a2c, 0x2b2f36, 0xe8e3d2];
const GLASS = 0x2b3a40, SLAB = 0xc9c4b8, STONE = 0x9c8f7d, WOOD = 0x6b4630, WHITE = 0xf3f0e8, GOLD = 0xd0a03c;

const shade = (t: Tone, k: number): Tone => { const c = (v: number) => Math.min(255, Math.round(v * k)); return (c(t >> 16) << 16) | (c((t >> 8) & 255) << 8) | c(t & 255); };
/** Frame on side i of the footprint, starting at its first corner. */
function side(b: Building, i: number): { f: Frame; L: number } {
  const [x, z] = b.ring[i], [p, q] = b.ring[(i + 1) % b.ring.length], L = Math.hypot(p - x, q - z), rx = (p - x) / L, rz = (q - z) / L; return { f: new Frame(x, b.y, z, rx, rz, rz, -rx), L };
}
/** Rectangle around the footprint, seen from the front side: middle of its front edge, width and depth. */
function around(b: Building, i: number): { f: Frame; w: number; d: number } {
  const { f } = side(b, i); let s0 = 1e9, s1 = -1e9, o0 = 1e9, o1 = -1e9; for (const [x, z] of b.ring) { const s = (x - f.x) * f.rx + (z - f.z) * f.rz, o = (x - f.x) * f.ox + (z - f.z) * f.oz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); o0 = Math.min(o0, o); o1 = Math.max(o1, o); }
  return { f: f.move((s0 + s1) / 2, 0, o1), w: s1 - s0, d: o1 - o0 };
}

/** The tightest of those rectangles, turned so that its front faces the way the front wall faces. */
function block(b: Building): { f: Frame; w: number; d: number } {
  if (b.square) return around(b, b.front); let best = around(b, b.front); for (let i = 0; i < b.ring.length; i++) { const q = around(b, i); if (q.w * q.d < best.w * best.d - .5) best = q; } const F = side(b, b.front).f, c = best.f.move(0, 0, -best.d / 2);
  let k = 0, m = -2; for (let i = 0; i < 4; i++) { const g = c.turn(i), v = g.ox * F.ox + g.oz * F.oz; if (v > m + .01) { m = v; k = i; } } // An outline with corners cut away gets a rectangle of the same area, so that it does not spill over the plot.
  const area = Math.abs(b.ring.reduce((s, [x, z], i) => { const [p, q] = b.ring[(i + 1) % b.ring.length]; return s + (x - c.x) * (q - c.z) - (p - c.x) * (z - c.z); }, 0)) / 2, t = Math.sqrt(Math.min(1, area / (best.w * best.d))), w = (k % 2 ? best.d : best.w) * t, d = (k % 2 ? best.w : best.d) * t; return { f: c.turn(k).move(0, 0, d / 2), w, d };
}

// ------------------------------------------------------------------ parts
/** Window in a hole of the wall: reveals, glass, bars and a sunshade. */
function windowAt(m: Builder, f: Frame, s0: number, s1: number, y0: number, y1: number, wall: Tone, trim: Tone, shadeOut = .55): void {
  const D = .2; reveal(m, f, s0, s1, y0, y1, D, wall); m.face(f, s0, s1, y0, y1, -D, GLASS, MAT.glass);
  const c = (s0 + s1) / 2, h = y0 + (y1 - y0) * .72; m.face(f, c - .035, c + .035, y0, y1, -D + .05, trim, MAT.plain); m.face(f, s0, s1, h - .03, h + .03, -D + .05, trim, MAT.plain);
  m.box(f, s0 - .1, s1 + .1, y0 - .1, y0, 0, .09, trim, MAT.concrete, 'be'); if (shadeOut) m.box(f, s0 - .22, s1 + .22, y1 + .06, y1 + .15, 0, shadeOut, trim, MAT.concrete, 'b');
}
function reveal(m: Builder, f: Frame, s0: number, s1: number, y0: number, y1: number, D: number, tone: Tone, floor = true): void {
  for (const s of [s0, s1]) m.quad(f.at(s, y0, -D), f.at(s, y0, 0), f.at(s, y1, 0), f.at(s, y1, -D), f.dir(s === s0 ? 1 : -1, 0, 0), tone, MAT.plaster); m.level(f, s0, s1, y1, -D, 0, false, tone, MAT.plaster); if (floor) m.level(f, s0, s1, y0, -D, 0, true, tone, MAT.concrete);
}
/** Glass with an arched head and a raised moulding around it. */
function arch(m: Builder, f: Frame, s: number, y: number, w: number, h: number, pointed: boolean, trim: Tone, fill: Tone = GLASS, mat: Mat = MAT.glass, thick = .16): void {
  const r = w / 2, sp = h - (pointed ? r * 1.5 : r), pts: [number, number][] = [[-r, 0], [-r, sp]], n = 4; for (let i = 1; i < n; i++) { const a = i / n * Math.PI / 2; pts.push(pointed ? [-r * (1 - (i / n) ** 1.45), sp + r * 1.5 * (i / n) ** .8] : [-r * Math.cos(a), sp + r * Math.sin(a)]); } pts.push([0, h]); for (let i = pts.length - 2; i >= 0; i--) pts.push([-pts[i][0], pts[i][1]]);
  for (let i = 1; i < pts.length - 1; i++) m.tri(f.at(s + pts[0][0], y + pts[0][1], .02), f.at(s + pts[i][0], y + pts[i][1], .02), f.at(s + pts[i + 1][0], y + pts[i + 1][1], .02), f.dir(0, 0, 1), fill, mat);
  const g = (q: [number, number], k: number, o: number) => f.at(s + q[0] * k, y + (q[1] > sp ? sp + (q[1] - sp) * k : q[1]), o), K = 1 + thick * 2.2 / w;
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], q = f.dir((a[0] + b[0]) || 0, Math.max(0, (a[1] + b[1]) / 2 - sp), 0); m.quad(g(a, 1, thick), g(b, 1, thick), g(b, K, thick), g(a, K, thick), f.dir(0, 0, 1), trim, MAT.plaster); m.quad(g(a, K, 0), g(b, K, 0), g(b, K, thick), g(a, K, thick), q, trim, MAT.plaster); m.quad(g(a, 1, .02), g(b, 1, .02), g(b, 1, thick), g(a, 1, thick), [-q[0], -q[1], -q[2]], trim, MAT.plaster); }
}
function tank(m: Builder, f: Frame, s: number, o: number, y: number, tone: Tone): void { m.box(f.move(s, y, o), -.75, .75, 0, .5, -.75, .75, SLAB, MAT.concrete, 'd'); m.lathe(f.move(0, y + .5, 0), s, o, [[.62, 0], [.64, .3], [.6, .34], [.64, .4], [.64, .8], [.6, .84], [.62, 1.05], [.3, 1.28], [.22, 1.36], [0, 1.38]], 10, tone, MAT.plain); }
function steps(o: Out, f: Frame, s0: number, s1: number, reach: number): void {
  const p = f.at((s0 + s1) / 2, 0, .9), h = f.y - o.ground(p[0], p[2]); if (h < .1) return; const n = Math.min(Math.max(1, Math.ceil(h / .17)), Math.max(1, Math.floor(reach / .3)), 12);
  for (let i = 0; i < n; i++) o.m.box(f, s0, s1, -h * 1.0 - .5, -h * i / n - (i ? 0 : .02), i * .3, (i + 1) * .3, STONE, MAT.concrete, 'bd');
}
/** Hip or gable roof over a rectangle: f at the middle of the front edge. */
function pitched(m: Builder, f: Frame, w: number, d: number, y: number, eave: number, pitch: number, hip: boolean, tone: Tone, mat: Mat, near: boolean, wall: Tone): number {
  const long = w >= d, g = long ? f.move(0, 0, -d / 2) : f.move(0, 0, -d / 2).turn(1), a = (long ? w : d) / 2 + eave, b = (long ? d : w) / 2 + eave, H = Math.min(b * pitch, pitch < .3 ? 3.6 : 8), r = hip ? Math.max(a - b, 0) : a, low = y - eave * pitch * .55, slope = Math.hypot(b, H + y - low);
  const top = y + H;
  for (const k of [-1, 1]) m.quad(g.at(-a, low, k * b), g.at(a, low, k * b), g.at(r, top, 0), g.at(-r, top, 0), g.dir(0, .8, k), tone, mat, [-a, 0, a, 0, r, slope, -r, slope]);
  for (const k of [-1, 1]) if (hip) m.tri(g.at(k * a, low, -b), g.at(k * a, low, b), g.at(k * r, top, 0), g.dir(k, .8, 0), tone, mat, [-b, 0, b, 0, 0, slope]); else { const q = a - eave, v = b - eave; m.tri(g.at(k * q, y - .02, -v), g.at(k * q, y - .02, v), g.at(k * q, y + H * (1 - eave / b), 0), g.dir(k, 0, 0), wall, MAT.plaster, [-v, 3, v, 3, 0, 3 + H]); }
  if (near) { m.level(g, -a, a, low - .02, -b, b, false, 0x8a7a68, MAT.wood); for (const k of [-1, 1]) m.box(g.move(0, 0, 0), -a, a, low - .16, low + .03, k > 0 ? b - .04 : -b, k > 0 ? b : -b + .04, 0x6a4a3a, MAT.plain, 'd'); for (const k of [-1, 1]) if (hip) m.quad(g.at(k * a, low - .16, -b), g.at(k * a, low - .16, b), g.at(k * a, low + .03, b), g.at(k * a, low + .03, -b), g.dir(k, 0, 0), 0x6a4a3a, MAT.plain); m.box(g, -r, r, top - .06, top + .1, -.14, .14, shade(tone, .85), MAT.plain, 'd'); }
  return top;
}
/** Metal sheets on posts over a terrace, a common sight on town buildings. */
function sheetRoof(m: Builder, f: Frame, w: number, d: number, y: number, lift: number, tone: Tone, near: boolean): void {
  if (near) for (const s of [-1, 1]) for (let i = 0; i <= Math.max(1, Math.round(d / 4)); i++) m.box(f, s * (w / 2 - .2) - .05, s * (w / 2 - .2) + .05, y, y + lift, -.25 - (d - .5) * i / Math.max(1, Math.round(d / 4)), -.15 - (d - .5) * i / Math.max(1, Math.round(d / 4)), 0x6f7674, MAT.plain, 'dt');
  pitched(m, f, w, d, y + lift, .5, .2, false, tone, MAT.sheet, near, tone); if (near) return; const g = f.move(0, 0, 0); m.level(g, -w / 2, w / 2, y + lift - .06, -d, 0, false, 0x59605e, MAT.plain);
}
function railing(m: Builder, f: Frame, s0: number, s1: number, y: number, o: number, tone: Tone, solid: boolean): void {
  if (solid) { m.box(f, s0, s1, y, y + .9, o - .1, o, tone, MAT.plaster, 'd'); return; } m.box(f, s0, s1, y + .92, y + .98, o - .05, o, 0x4f5552, MAT.plain, ''); const n = Math.max(2, Math.round((s1 - s0) / .45)); for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0 - .03) * i / n; m.box(f, s, s + .03, y, y + .92, o - .04, o - .01, 0x4f5552, MAT.plain, 'dt'); }
}

// ------------------------------------------------------------------ ordinary buildings
const BAY = { house: 3.1, shops: 3.5, flats: 3.4, hotel: 3.2, hospital: 3.3, school: 3.4, civic: 3.4, hall: 4.6, shed: 5.5, station: 4, market: 4, church: 4, temple: 4, mosque: 3.4, monument: 4 };

function ordinary(b: Building, o: Out): void {
  const { m, near } = o, r = new Rng(b.seed * 7919 + b.id), x = new Rng(b.seed * 104729 + b.id), k = b.kind, wall = r.chance(k === 'shops' || k === 'house' ? .12 : .04) ? r.pick(VIVID) : r.pick(WALL), trim = r.pick(TRIM), H = b.floors * b.fh, B = block(b), A = B.w * B.d, n = b.ring.length;
  const tiled = b.square && ((k === 'house' && r.chance(b.floors === 1 ? .62 : .42)) || (k === 'school' && r.chance(.45)) || (k === 'civic' && r.chance(.25))), metal = b.square && (k === 'shed' || (k === 'hall' && r.chance(.6)) || (!tiled && (k === 'house' ? r.chance(.2) : k !== 'hotel' && k !== 'flats' && r.chance(.3)))), direct = metal && (k === 'shed' || k === 'hall');
  const flat = !tiled && !direct, par = flat ? (k === 'house' ? .75 : 1) : 0, sunshade = k === 'hall' ? 0 : r.range(.4, .65), board = r.pick(BOARD), shut = r.pick(SHUT), verandah = near && (k === 'school' || (k === 'hospital' && x.chance(.4)) || (k === 'civic' && x.chance(.35))) && side(b, b.front).L > 12 && B.d > 6.5;
  const front = side(b, b.front).f; let said = 0;
  for (let i = 0; i < n; i++) {
    const { f, L } = side(b, i); if (L < .05) continue; const street = i === b.front || (L > 5 && f.ox * front.ox + f.oz * front.oz > .85), bays = L < 1.7 ? 0 : Math.max(1, Math.round(L / BAY[k]));
    if (b.y - b.bottom > .02) m.face(f, 0, L, b.bottom - b.y, 0, k === 'house' ? .06 : .02, STONE, MAT.stone); if (near && k === 'house') m.level(f, 0, L, 0, 0, .06, true, STONE, MAT.concrete);
    const shopfront = street && (k === 'shops' || (k === 'hotel' && r.chance(.4)) || k === 'market'), blind = !street && (k === 'shops' || k === 'shed') && r.chance(.45);
    if (!near) {
      const g0 = shopfront ? b.fh : 0; if (shopfront) m.face(f, 0, L, 0, b.fh, 0, board, MAT.shopfront, [0, 0, bays, 0, bays, 1, 0, 1]);
      if (blind || !bays || k === 'shed') m.face(f, 0, L, g0, H, 0, wall, MAT.plaster); else if (g0 < H) m.face(f, 0, L, g0, H, 0, wall, MAT.facade, [0, 0, bays, 0, bays, b.floors - (g0 ? 1 : 0), 0, b.floors - (g0 ? 1 : 0)]);
      if (par) m.box(f, 0, L, H, H + par, -.18, .04, shade(wall, .96), MAT.plaster, 'de'); continue;
    }
    const corridor = verandah && i === b.front, back = corridor ? -2 : 0;
    for (let q = 0; q < b.floors; q++) {
      const y = q * b.fh, y1 = y + b.fh, g = back ? f.move(0, 0, back) : f;
      if (q === 0 && shopfront) { const w = L / Math.max(1, bays); for (let c = 0; c < bays; c++) { const text = b.signs[said] ?? null; if (w > 2) said++; shopBay(o, f, c * w, (c + 1) * w, y, y1, wall, trim, x.chance(.62) ? shut : x.pick(SHUT), x, w > 2 ? { text, tone: text ? x.pick(BOARD) : board } : null, Math.min(1.1, b.clear - .1)); } if (b.clear > .6 && i === b.front) steps(o, f, .1, L - .1, b.clear); continue; }
      if (!bays || (blind && q === 0) || (blind && x.chance(.5))) { m.face(g, 0, L, y, y1, 0, wall, MAT.plaster); continue; }
      const w = L / bays, big = k === 'shed' || k === 'hall', ww = big ? 1.6 : Math.min(w - .8, k === 'house' ? 1.45 : 1.75), sill = big ? b.fh * .55 : .95, head = Math.min(b.fh - .55, big ? b.fh * .8 : 2.2), door = i === b.front && q === 0 ? Math.floor(bays / 2) : corridor ? -2 : -1;
      if (ww < .6) { m.face(g, 0, L, y, y1, 0, wall, MAT.plaster); continue; }
      m.face(g, 0, L, y + head, y1, 0, wall, MAT.plaster);
      for (let c = 0; c < bays; c++) {
        const s = (c + .5) * w, a = s - ww / 2, e = s + ww / 2; m.face(g, c * w, a, y, y + head, 0, wall, MAT.plaster); m.face(g, e, (c + 1) * w, y, y + head, 0, wall, MAT.plaster);
        if (c === door || (door === -2 && c % 2 === 0)) { const dw = big ? .5 : .52; m.face(g, a, s - dw, y, y + head, 0, wall, MAT.plaster); m.face(g, s + dw, e, y, y + head, 0, wall, MAT.plaster); reveal(m, g, s - dw, s + dw, y, y + head, .16, wall); m.face(g, s - dw, s + dw, y, y + head, -.16, WOOD, MAT.wood); if (!back) m.box(g, s - dw - .3, s + dw + .3, y + head + .06, y + head + .16, 0, .7, trim, MAT.concrete, 'b'); }
        else { m.face(g, a, e, y, y + sill, 0, wall, MAT.plaster); windowAt(m, g, a, e, y + sill, y + head, wall, trim, back ? 0 : sunshade); if (!back && !street && x.chance(k === 'house' ? .05 : .14)) { m.box(g, a - .1, a + .75, y + sill - .75, y + sill - .2, .05, .36, 0xdcdcd6, MAT.plain, 'b'); m.face(g, a + .02, a + .5, y + sill - .7, y + sill - .25, .365, 0x55595a, MAT.plain); } }
        if (k === 'flats' && q > 0 && (c + b.seed) % 2 === 0 && b.clear > 1.5 && street) { m.box(f, a - .3, e + .3, y - .12, y, 0, 1.15, SLAB, MAT.concrete, 'b'); railing(m, f, a - .3, e + .3, y, 1.15, trim, b.seed % 3 === 0); }
      }
      if (corridor) {
        m.level(f, 0, L, y1 - .14, -2, 0, false, SLAB, MAT.concrete); m.face(f, 0, L, y1 - .45, y1, 0, wall, MAT.plaster); m.level(f, 0, L, y + .01, -2, 0, true, 0xa8786a, MAT.concrete); m.face(f, 0, L, y1 - .45, y1 - .12, -.2, wall, MAT.plaster);
        for (const s of [0, L]) m.quad(f.at(s, y, -2), f.at(s, y, 0), f.at(s, y1, 0), f.at(s, y1, -2), f.dir(s ? -1 : 1, 0, 0), wall, MAT.plaster); for (let c = 0; c <= bays; c++) { const s = Math.min(L - .3, Math.max(0, c * w - .15)); m.box(f, s, s + .3, y, y1 - .45, -.3, .001, trim, MAT.plaster, 'dt'); }
        if (q > 0) m.box(f, 0, L, y, y + .95, -.14, -.01, wall, MAT.plaster, 'de'); else steps(o, f, L / 2 - 1.6, L / 2 + 1.6, Math.max(.6, b.clear));
      }
      if (q > 0 && (k === 'shops' || k === 'hotel') && street) m.box(f, 0, L, y - .1, y + .06, 0, .18, trim, MAT.concrete, 'b');
    }
    if (par) { m.box(f, 0, L, H, H + par, -.16, .04, shade(wall, .97), MAT.plaster, 'de'); m.box(f, -.05, L + .05, H + par, H + par + .07, -.22, .1, trim, MAT.concrete, 'd'); } else if (direct) m.face(f, 0, L, H - .01, H, 0, wall, MAT.plaster);
    if (i === b.front && k !== 'shops' && k !== 'market' && k !== 'house' && b.signs[said] && L > 3) { const w = Math.min(L * .7, Math.max(3.5, (b.signs[said][0] || b.signs[said][1]).length * .3)); o.signs.push({ text: b.signs[said], tone: x.pick([0xf0ece0, 0x24476f, 0x1f5a4a]), f, s0: L / 2 - w / 2, s1: L / 2 + w / 2, y0: flat ? H + .1 : b.fh - .5, y1: flat ? H + par - .02 : b.fh + .28, o: flat ? .12 : verandah ? .1 : .3 }); }
    if (i === b.front && k === 'shops' && b.signs.length > said && b.floors > 1) { let y = b.fh + .15; for (const text of b.signs.slice(said, said + (b.floors - 1) * 2)) { if (y > H - 1) break; const w = Math.min(L * .46, 4.4), left = said % 2 === 0; o.signs.push({ text, tone: x.pick(BOARD), f, s0: left ? .15 : L - w - .15, s1: left ? w + .15 : L - .15, y0: y, y1: y + .74, o: .7 }); if (!left) y += b.fh; said++; } }
  }
  // Roof
  const ring = b.ring, topY = b.y + H;
  if (tiled) pitched(m, B.f, B.w, B.d, H, k === 'house' ? .75 : .6, r.range(.46, .62), r.chance(.72), r.pick(TILE), MAT.tile, near, wall);
  else if (direct) { m.plate(ring, topY - .3, true, SLAB, MAT.concrete); pitched(m, B.f, B.w, B.d, H, .5, .28, false, r.pick(SHEET), MAT.sheet, near, wall); }
  else {
    m.plate(ring, topY + .02, true, r.pick([0xa9a59a, 0x9a968c, 0xb7a08c, 0x8f938d]), MAT.concrete);
    if (metal) sheetRoof(m, B.f, B.w, B.d, H + .02, 2.3, r.pick(SHEET), near);
    if (!metal && A > 1100) for (let i = 0; i < Math.min(9, A / 420); i++) { const g = B.f.move(B.w * (((i * .618 + .13) % 1) - .5) * .8, H, -B.d * (.15 + .7 * ((i * .381 + .2) % 1))), p = g.at(0, 0, 0); if (within(ring, p[0], p[2]) && within(ring, ...(([u, , v]) => [u, v] as [number, number])(g.at(3, 0, 2))) && within(ring, ...(([u, , v]) => [u, v] as [number, number])(g.at(-3, 0, -2)))) { if (i % 3 === 0) { m.box(g, -1.8, 1.8, 0, 2.5, -1.7, 1.7, wall, MAT.plaster, 'd'); m.box(g, -2.1, 2.1, 2.5, 2.64, -2, 2, SLAB, MAT.concrete, ''); } else if (i % 3 === 1) { m.box(g, -3, 3, 0, .5, -1.6, 1.6, 0x9ea6a8, MAT.sheet, 'd'); } else if (near) for (const q of [-1, .7]) tank(m, g, q, 0, 0, 0x23272a); } }
    if (!metal && A > 45 && b.floors > 1 && k !== 'shed') { const w = Math.min(3.4, B.w * .35), d = Math.min(3.6, B.d * .4), s = b.seed % 2 ? B.w / 2 - w - .8 : -B.w / 2 + .8, g = B.f.move(s, H, -B.d + d + .7), p = g.at(w / 2, 0, -d / 2); if (within(ring, p[0], p[2])) { m.box(g, 0, w, 0, 2.4, -d, 0, wall, MAT.plaster, 'd'); m.box(g, -.25, w + .25, 2.4, 2.52, -d - .25, .25, SLAB, MAT.concrete, ''); if (near) { m.face(g, w / 2 - .45, w / 2 + .45, 0, 2, .02, 0x4f6a72, MAT.wood); tank(m, g, w / 2, -d / 2, 2.52, r.pick([0x23272a, 0x23272a, 0xe9e6dc, 0x2f5f8c])); } } }
    else if (near && !metal) { const p = B.f.at(B.w * .25, 0, -B.d * .6); if (within(ring, p[0], p[2])) tank(m, B.f, B.w * .25, -B.d * .6, H + .02, 0x23272a); }
    if (near && !metal && A > 90 && r.chance(.16)) for (let i = 0; i < 4; i++) { const g = B.f.move(-B.w * .18 + i * 1.15, H, -B.d * .32), p = g.at(0, 0, 0); if (within(ring, p[0], p[2])) { m.quad(g.at(-.5, .5, .8), g.at(.5, .5, .8), g.at(.5, 1.1, -.8), g.at(-.5, 1.1, -.8), [0, 1, 0], 0x1c2f4c, MAT.glass); m.quad(g.at(-.5, .48, .8), g.at(.5, .48, .8), g.at(.5, 1.08, -.8), g.at(-.5, 1.08, -.8), [0, -1, 0], 0x777777, MAT.plain); m.box(g, -.4, -.34, 0, .95, -.5, -.44, 0x888888, MAT.plain, 'd'); m.box(g, .34, .4, 0, .95, -.5, -.44, 0x888888, MAT.plain, 'd'); } }
  }
  if (k === 'house') home(b, o, r, wall, trim, tiled); else if (near && (k === 'hospital' || k === 'hotel' || k === 'hall' || k === 'civic') && !verandah && b.clear >= 3) { const { f, L } = side(b, b.front), w = Math.min(7, L * .5), d = Math.min(3.4, b.clear - .6), y = Math.min(3.3, b.fh); canopy(o, f.move(L / 2, 0, 0), w, d, y, trim); }
}
const within = (ring: [number, number][], x: number, z: number) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [p, q] = ring[j]; if ((b > z) !== (q > z) && x < (p - a) * (z - b) / (q - b) + a) c = !c; } return c; };
/** Flat porch on two or four pillars that stand on the ground. */
function canopy(o: Out, f: Frame, w: number, d: number, y: number, trim: Tone): void { o.m.box(f, -w / 2, w / 2, y, y + .28, 0, d, trim, MAT.concrete, 'b'); for (const s of w > 5 ? [-1, 0, 1] : [-1, 1]) { const p = f.at(s * (w / 2 - .25), 0, d - .25), g = o.ground(p[0], p[2]) - f.y - .3; o.m.box(f, s * (w / 2 - .25) - .16, s * (w / 2 - .25) + .16, g, y, d - .41, d - .09, trim, MAT.plaster, 'dt'); } steps(o, f, -1.1, 1.1, d); }

function shopBay(o: Out, f: Frame, a: number, e: number, y: number, y1: number, wall: Tone, trim: Tone, shut: Tone, r: Rng, sign: { text: [string, string] | null; tone: Tone } | null, reach: number): void {
  const { m } = o, w = e - a, p = Math.min(.22, w * .12), s0 = a + p, s1 = e - p, H = y1 - y, head = y + Math.min(2.55, H - .75), D = .32; m.face(f, a, s0, y, y1, 0, wall, MAT.plaster); m.face(f, s1, e, y, y1, 0, wall, MAT.plaster); m.face(f, s0, s1, head, y1, 0, wall, MAT.plaster); reveal(m, f, s0, s1, y, head, D, wall);
  const how = r.next();
  if (how < .34) { m.face(f, s0, s1, y, head, -D, shut, MAT.shutter); m.box(f, s0, s1, head - .22, head, -D, -D + .2, shade(shut, .8), MAT.plain, 'be'); }
  else if (how < .62) { m.face(f, s0, s1, y + .45, head, -D, GLASS, MAT.glass); m.face(f, s0, s1, y, y + .45, -D, shade(wall, .7), MAT.stone); for (const t of [s0 + .02, (s0 * 2 + s1) / 3, (s0 + s1 * 2) / 3, s1 - .08]) m.box(f, t, t + .06, y, head, -D, -D + .07, 0xb9bdbc, MAT.plain, 'bdt'); }
  else { // open shop: a shallow room with counter and shelves
    const B = -Math.min(2.2, 2.2); m.face(f, s0, s1, y, head, B, 0x6d6152, MAT.plaster); for (const s of [s0, s1]) m.quad(f.at(s, y, B), f.at(s, y, -D), f.at(s, head, -D), f.at(s, head, B), f.dir(s === s0 ? 1 : -1, 0, 0), 0x857867, MAT.plaster); m.level(f, s0, s1, y + .01, B, -D, true, 0x8f857a, MAT.concrete); m.level(f, s0, s1, head, B, -D, false, 0x9b9488, MAT.concrete);
    for (let q = 0; q < 3; q++) { m.box(f, s0 + .1, s1 - .1, y + .7 + q * .55, y + .74 + q * .55, B, B + .35, 0xa88a60, MAT.wood, 'be'); for (let t = s0 + .2; t < s1 - .35; t += r.range(.32, .5)) m.box(f, t, t + .24, y + .74 + q * .55, y + .74 + q * .55 + r.range(.18, .4), B + .05, B + .3, r.pick([0xc2573c, 0xd9b45b, 0x4f7f8c, 0xe3dcc8, 0x6f8f55, 0x8c4f6a]), MAT.plain, 'bde'); }
    m.box(f, s0 + .1, s1 - Math.min(1, w * .3), y, y + .95, -1.15, -.7, r.pick([0x8a6a48, 0xb8b2a4, 0x7a8f94]), MAT.wood, 'd');
  }
  if (reach > .5) m.box(f, a, e, head + .06, head + .15, 0, reach, trim, MAT.concrete, 'be'); if (sign) o.signs.push({ ...sign, f, s0: a + .12, s1: e - .12, y0: head + .2, y1: Math.min(y1 - .04, head + .98), o: Math.max(.1, Math.min(.26, reach)) });
}

/** What makes a house a home: porch, balcony, garden wall and gate. */
function home(b: Building, o: Out, r: Rng, wall: Tone, trim: Tone, tiled: boolean): void {
  const { m, near } = o, { f, L } = side(b, b.front), mid = f.move(L / 2, 0, 0), d = Math.min(2.6, b.clear - .8), w = Math.min(4.2, L * .62);
  if (d > 1 && L > 4) {
    const y = b.fh - .35; if (near) canopy(o, mid, w, d, y, trim); else m.box(mid, -w / 2, w / 2, y, y + .28, 0, d, trim, MAT.concrete, 'b');
    if (b.floors > 1) railing(m, mid, -w / 2, w / 2, y + .28, d, trim, !near || r.chance(.4)); else if (tiled && near) { const g = mid.move(0, y + .28, 0); m.quad(g.at(-w / 2 - .3, -.05, d + .35), g.at(w / 2 + .3, -.05, d + .35), g.at(w / 2 + .3, .7, 0), g.at(-w / 2 - .3, .7, 0), g.dir(0, 1, .4), 0x9a4a33, MAT.tile, [0, 0, w, 0, w, d, 0, d]); for (const s of [-1, 1]) m.tri(g.at(s * w / 2, 0, d), g.at(s * w / 2, 0, 0), g.at(s * w / 2, .66, 0), g.dir(s, 0, 0), wall, MAT.plaster); }
  } else if (near) steps(o, mid, -1, 1, Math.max(.6, b.clear));
  if (!near || !b.plot) return; const [F, M] = b.plot; let s0 = 0, s1 = L, back = 0; for (const [x, z] of b.ring) { const s = (x - f.x) * f.rx + (z - f.z) * f.rz, q = (x - f.x) * f.ox + (z - f.z) * f.oz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); back = Math.min(back, q); }
  s0 -= M; s1 += M; back -= M; const tone = r.chance(.3) ? 0x9a6f55 : shade(wall, .92), mat = tone === 0x9a6f55 ? MAT.stone : MAT.plaster, h = r.range(1.1, 1.6), gate = Math.max(s0 + 2.4, Math.min(s1 - 2.4, L * .25)), G = 1.55;
  const run = (a: [number, number], e: [number, number]) => { const l = Math.hypot(e[0] - a[0], e[1] - a[1]), n = Math.max(1, Math.round(l / 5)); for (let i = 0; i < n; i++) { const P = (t: number) => { const p = f.at(a[0] + (e[0] - a[0]) * t, 0, a[1] + (e[1] - a[1]) * t); p[1] = o.ground(p[0], p[2]); return p; }, p = P(i / n), q = P((i + 1) / n), ll = l / n, g = new Frame(p[0], 0, p[2], (q[0] - p[0]) / ll, (q[2] - p[2]) / ll, (q[2] - p[2]) / ll, -(q[0] - p[0]) / ll);
    for (const k of [-1, 1]) m.quad(g.at(0, p[1] - .5, k * .08), g.at(ll, q[1] - .5, k * .08), g.at(ll, q[1] + h, k * .08), g.at(0, p[1] + h, k * .08), g.dir(0, 0, k), tone, mat, [i * ll, 0, i * ll + ll, 0, i * ll + ll, h + .5, i * ll, h + .5]); m.quad(g.at(-.04, p[1] + h, -.12), g.at(ll + .04, q[1] + h, -.12), g.at(ll + .04, q[1] + h, .12), g.at(-.04, p[1] + h, .12), [0, 1, 0], trim, MAT.concrete); } };
  if (s1 - s0 > 5) { run([s0, F], [gate - G, F]); run([gate + G, F], [s1, F]); } run([s1, F], [s1, back]); run([s1, back], [s0, back]); run([s0, back], [s0, F]);
  const p = f.at(gate, 0, F), gy = o.ground(p[0], p[2]) - f.y; for (const s of [-1, 1]) { m.box(f, gate + s * G - .19, gate + s * G + .19, gy - .4, gy + h + .3, F - .19, F + .19, tone, mat, 'd'); m.box(f, gate + s * G - .25, gate + s * G + .25, gy + h + .3, gy + h + .4, F - .25, F + .25, trim, MAT.concrete, ''); }
  for (let i = 0; i < 12; i++) { const s = gate - G + .24 + i * (2 * G - .48) / 11; m.box(f, s - .02, s + .02, gy + .08, gy + h, F - .02, F + .02, 0x3a4144, MAT.plain, 'dt'); } for (const q of [.2, h - .12]) m.box(f, gate - G + .2, gate + G - .2, gy + q, gy + q + .06, F - .03, F + .03, 0x3a4144, MAT.plain, ''); 
}

// ------------------------------------------------------------------ places of worship and public halls
/** Frame at the front of a long building: the short side that is closest to the street. */
function axis(b: Building): { f: Frame; w: number; d: number } {
  const B = block(b); if (B.d >= B.w * .95) return B; const p = B.f, c = [p.move(B.w / 2, 0, -B.d / 2).turn(3), p.move(-B.w / 2, 0, -B.d / 2).turn(1)].map((g) => ({ g, k: g.ox * p.ox + g.oz * p.oz })), q = c[b.seed % 2].g; return { f: q, w: B.d, d: B.w };
}
/** Middle of the entrance side and the way it faces. */
export function facade(b: Building): { x: number; z: number; ox: number; oz: number } { const { f } = b.kind === 'church' ? axis(b) : b.kind === 'temple' || b.kind === 'mosque' || b.square ? block(b) : (({ f, L }) => ({ f: f.move(L / 2, 0, 0) }))(side(b, b.front)); return { x: f.x, z: f.z, ox: f.ox, oz: f.oz }; }
function plinth(o: Out, b: Building, f: Frame, w: number, d: number): void { for (let k = 0; k < 4; k++) { const g = f.move(0, 0, -d / 2).turn(k), a = (k % 2 ? d : w) / 2, c = (k % 2 ? w : d) / 2; o.m.face(g, -a, a, b.bottom - b.y, 0, c, STONE, MAT.stone); } }
/** Four walls of a rectangle. */
function hall(o: Out, f: Frame, w: number, d: number, y0: number, y1: number, tone: Tone, mat: Mat = MAT.plaster): void { for (let k = 0; k < 4; k++) { const g = f.move(0, 0, -d / 2).turn(k), a = (k % 2 ? d : w) / 2, c = (k % 2 ? w : d) / 2; o.m.face(g, -a, a, y0, y1, c, tone, mat); } }
function cross(m: Builder, f: Frame, y: number, h: number): void { m.box(f, -.07, .07, y, y + h, -.07, .07, WHITE, MAT.plain, 'd'); m.box(f, -h * .28, h * .28, y + h * .6, y + h * .6 + .14, -.07, .07, WHITE, MAT.plain, ''); }

function church(b: Building, o: Out): void {
  const { m, near } = o, r = new Rng(b.seed * 31 + b.id), { f, w, d } = axis(b), big = w > 11, gothic = /Magi/.test(b.signs[0]?.[0] ?? '') || r.chance(.55), wall = gothic ? r.pick([0xf0eee6, 0xe9e3d3, 0xe6dcc4]) : r.pick([0xf1ece4, 0xe3dccb, 0xdfe3e0, 0xeadfc0]), trim = r.pick([0xffffff, 0xcfae72, 0x9db4c4, 0xb98f6f]), H = Math.min(10, Math.max(4.4, w * .62)), nw = big ? w * .64 : w * .92, tw = big ? w * .2 : w * .26, twin = big && (gothic || r.chance(.5)), roof = r.pick(TILE);
  plinth(o, b, f, w, d); const nave = f.move(0, 0, -tw * .5); hall(o, nave, nw, d - tw * .5, 0, H, wall); const top = pitched(m, nave, nw, d - tw * .5, H, .45, .85, false, roof, MAT.tile, near, wall);
  if (big) for (const s of [-1, 1]) { const g = f.move(s * (nw / 2 + (w - nw) / 4), 0, -tw), aw = (w - nw) / 2, ad = d - tw * 1.5; hall(o, g, aw, ad, 0, H * .55, wall); const q = f.move(0, 0, -tw); m.quad(q.at(s * w / 2 + s * .3, H * .52, .1), q.at(s * w / 2 + s * .3, H * .52, -ad - .1), q.at(s * nw / 2, H * .82, -ad - .1), q.at(s * nw / 2, H * .82, .1), [f.rx * s, 1.5, f.rz * s], roof, MAT.tile, [0, 0, ad, 0, ad, aw * 1.2, 0, aw * 1.2]); for (const e of [0, -ad]) m.tri(q.at(s * nw / 2, H * .54, e), q.at(s * w / 2, H * .54, e), q.at(s * nw / 2, H * .82, e), f.dir(0, 0, e ? -1 : 1), wall, MAT.plaster); }
  // West front: a stepped gable wall that stands proud of the nave
  const gw = nw + .4, gt = top + 1.1; m.box(f, -gw / 2, gw / 2, 0, H + .3, -tw * .6, 0, wall, MAT.plaster, 'd'); const L = [f.at(-gw / 2, H + .3, 0), f.at(gw / 2, H + .3, 0), f.at(0, gt, 0)] as const, K = [f.at(-gw / 2, H + .3, -.6), f.at(gw / 2, H + .3, -.6), f.at(0, gt, -.6)] as const; m.tri(L[0], L[1], L[2], f.dir(0, 0, 1), wall, MAT.plaster); m.tri(K[0], K[1], K[2], f.dir(0, 0, -1), wall, MAT.plaster); m.quad(L[0], L[2], K[2], K[0], f.dir(-1, 1, 0), trim, MAT.plaster); m.quad(L[1], L[2], K[2], K[1], f.dir(1, 1, 0), trim, MAT.plaster); cross(m, f.move(0, 0, -.3), gt - .15, 1.7);
  const towers = twin ? [-1, 1] : r.chance(.6) ? [0] : [-1]; for (const s of towers) {
    const c = f.move(s * (w / 2 - tw / 2), 0, twin ? .02 : s ? .02 : .3), th = twin ? H * 1.75 : gt + 1.2, a = tw * (s ? 1 : 1.15); hall(o, c, a, a, twin || s ? 0 : H * .6, th, wall); m.box(c, -a / 2 - .18, a / 2 + .18, th, th + .25, -a - .18, .18, trim, MAT.concrete, 'd');
    const C = c.move(0, th + .25, -a / 2), sh = gothic ? a * 2.3 : a * .95, n = gothic ? 4 : 10; if (gothic) for (let k = 0; k < 4; k++) { const g = C.turn(k); m.tri(g.at(-a / 2, 0, a / 2), g.at(a / 2, 0, a / 2), g.at(0, sh, 0), g.dir(0, .3, 1), near ? 0x8d9aa0 : 0x8d9aa0, MAT.tile, [0, 0, a, 0, a / 2, sh]); } else m.lathe(C, 0, 0, [[a / 2, 0], [a * .5, a * .22], [a * .4, a * .5], [a * .22, a * .76], [0, a * .9]], n, 0xb98f6f, MAT.plain); cross(m, C, sh - .1, 1.5);
    if (near) for (let k = 0; k < 4; k++) { const g = C.move(0, -th - .25, 0).turn(k); arch(m, g.move(0, 0, a / 2), 0, th - a * 1.25, a * .5, a * 1.02, gothic, trim, 0x2a2f33); if (k !== 2) arch(m, g.move(0, 0, a / 2), 0, th * .42, a * .34, a * .8, gothic, trim); for (const y of [.33, .66]) m.box(g, -a / 2 - .08, a / 2 + .08, th * y, th * y + .16, a / 2, a / 2 + .1, trim, MAT.concrete, 'b'); if (gothic) for (const q of [-1, 1]) { const p = g.move(q * a / 2, th + .25, a / 2); if (q < 0) for (let j = 0; j < 4; j++) { const v = p.turn(j); m.tri(v.at(-.18, 0, .18), v.at(.18, 0, .18), v.at(0, 1.3, 0), v.dir(0, .2, 1), trim, MAT.plaster); } } }
  }
  if (!near) { m.face(f, -.9, .9, 0, 2.8, .04, WOOD, MAT.wood); return; }
  const dw = Math.min(2.4, nw * .26); arch(m, f, 0, 0, dw, dw * 1.55, gothic, trim, WOOD, MAT.wood, .3); if (nw > 7) for (const s of [-1, 1]) arch(m, f, s * nw * .3, 0, dw * .62, dw * 1.15, gothic, trim, WOOD, MAT.wood, .2);
  const ry = H * .78 + .4, R = Math.min(1.5, nw * .13); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, e = (i + 1) / 12 * 6.2832, P = (q: number, k: number, z: number) => f.at(Math.cos(q) * R * k, ry + Math.sin(q) * R * k, z); if (!twin && towers[0] === 0) break; m.tri(f.at(0, ry, .03), P(a, 1, .03), P(e, 1, .03), f.dir(0, 0, 1), i % 2 ? 0x35586b : 0x7c3f3a, MAT.glass); m.quad(P(a, 1, .16), P(e, 1, .16), P(e, 1.2, .16), P(a, 1.2, .16), f.dir(0, 0, 1), trim, MAT.plaster); }
  const n = Math.max(2, Math.round((d - tw * 1.5) / 3.6)); for (const s of [1, 3]) { const g = f.move(0, 0, -d / 2).turn(s), len = d - tw * 1.5, off = s === 1 ? 1 : -1, e = big ? w / 2 : nw / 2; for (let i = 0; i < n; i++) { const p = (-len / 2 + (i + .5) * len / n) - off * tw * .5; const wh = (big ? H * .55 : H) * .55; arch(m, g.move(0, 0, e), p, (big ? H * .55 : H) * .24, Math.min(1.2, len / n * .4), wh, gothic, trim, 0x35505c); m.box(g, p + len / n / 2 - .2, p + len / n / 2 + .2, 0, (big ? H * .5 : H * .9), e, e + .45, wall, MAT.plaster, 'bd'); } }
  steps(o, f, -dw * 1.4, dw * 1.4, Math.max(.6, b.clear));
}

function mosque(b: Building, o: Out): void {
  const { m, near } = o, r = new Rng(b.seed * 17 + b.id), B = block(b), { f, w, d } = B, wall = r.pick([0xf4f2ea, 0xe9efe6, 0xf1ead6]), trim = r.pick([0x2f7a5c, 0x3f8f7a, 0xc9a24a, 0x4f9aa0]), H = b.floors * b.fh, dome = r.pick([0x2f7a5c, 0xe9e6da, 0xc9a24a, 0x3f8fa0]); plinth(o, b, f, w, d); hall(o, f, w, d, 0, H, wall);
  const C = f.move(0, 0, -d / 2); m.level(f, -w / 2, w / 2, H + .02, -d, 0, true, 0xb9b6ac, MAT.concrete); for (let k = 0; k < 4; k++) { const g = C.turn(k), a = (k % 2 ? d : w) / 2, c = (k % 2 ? w : d) / 2; m.box(g, -a, a, H, H + .7, c - .15, c + .05, wall, MAT.plaster, 'de'); if (near) { m.box(g, -a - .1, a + .1, H - .2, H, c, c + .22, trim, MAT.concrete, 'b'); const n = Math.max(1, Math.round(a * 2 / 1.1)); for (let i = 0; i < n; i++) { const s = -a + (i + .5) * 2 * a / n; m.box(g, s - .24, s + .24, H + .7, H + 1.05, c - .13, c + .03, trim, MAT.plaster, 'd'); } const v = Math.max(1, Math.round(a * 2 / 3)); for (let q = 0; q < b.floors; q++) for (let i = 0; i < v; i++) { const s = -a + (i + .5) * 2 * a / v; if (k === 0 && q === 0 && Math.abs(s) < 1.6) continue; arch(m, g.move(0, 0, c), s, q * b.fh + .8, 1.25, 2.3, false, trim); } } }
  const R = Math.min(w, d) * .24, drum = H + .02; m.lathe(C.move(0, drum, 0), 0, 0, [[R * 1.02, 0], [R * 1.02, R * .45], [R * 1.1, R * .5], [R * 1.12, R * .85], [R * .98, R * 1.3], [R * .66, R * 1.72], [R * .28, R * 2], [R * .08, R * 2.2], [.05, R * 2.7], [0, R * 2.72]], near ? 20 : 10, dome, MAT.plain);
  for (const s of [-1, 1]) { const t = Math.min(1.1, w * .06), top = H * 1.95 + 2, p = f.move(s * (w / 2 - t * .4), 0, -t * .4); m.lathe(p, 0, 0, [[t, b.bottom - b.y], [t, H * .9], [t * .86, H * .95], [t * .8, top * .72], [t * 1.35, top * .74], [t * 1.35, top * .78], [t * .72, top * .79], [t * .7, top * .92], [t * 1.15, top * .93], [t * 1.1, top * .955], [t * .72, top * .96]], near ? 10 : 6, wall, MAT.plaster); m.lathe(p.move(0, top * .96, 0), 0, 0, [[t * .8, 0], [t * .95, t * .5], [t * .6, t * 1.3], [t * .1, t * 1.8], [.03, t * 2.6], [0, t * 2.6]], near ? 10 : 6, dome, MAT.plain); }
  if (near) { arch(m, f, 0, 0, 2.1, 3, false, trim, WOOD, MAT.wood, .35); if (b.clear > 2.5) canopy(o, f, Math.min(6, w * .5), Math.min(2.6, b.clear - .5), 3.5, wall); else steps(o, f, -1.5, 1.5, Math.max(.6, b.clear)); }
}

/** Kerala temple: an inner shrine with a stepped tile roof, a tiled ring building around it, lamp tower and flag mast. */
function temple(b: Building, o: Out): void {
  const { m, near } = o, r = new Rng(b.seed * 13 + b.id), { f, w, d } = block(b), C = f.move(0, 0, -d / 2), tile = r.pick(TILE), wall = 0xf0ebdf, ring = Math.min(w, d) > 11.5; plinth(o, b, f, w, d); m.level(f, -w / 2, w / 2, 0, -d, 0, true, 0xa89a86, MAT.stone);
  const S = ring ? Math.min(w, d) * .4 : Math.min(w, d) * .8, sq = r.chance(.6) || !ring, lift = .8;
  const cone = (y: number, a: number, h: number) => { if (sq) for (let k = 0; k < 4; k++) { const g = C.turn(k); m.tri(g.at(-a, y, a), g.at(a, y, a), g.at(0, y + h, 0), g.dir(0, .9, 1), tile, MAT.tile, [-a, 0, a, 0, 0, Math.hypot(a, h)]); } else m.lathe(C.move(0, y, 0), 0, 0, [[a, 0], [0, h]], near ? 20 : 10, tile, MAT.tile); if (near) sq ? m.level(C, -a, a, y - .02, -a, a, false, WOOD, MAT.wood) : m.lathe(C.move(0, y - .02, 0), 0, 0, [[0, 0], [a, .01]], 20, WOOD, MAT.wood); };
  const body = (y0: number, y1: number, a: number, t: Tone, mat: Mat) => { if (sq) hall(o, C.move(0, 0, a), a * 2, a * 2, y0, y1, t, mat); else m.lathe(C, 0, 0, [[a, y0], [a, y1]], near ? 20 : 10, t, mat); };
  const a = S / 2; body(0, lift, a * 1.12, STONE, MAT.stone); if (sq) m.level(C, -a * 1.12, a * 1.12, lift, -a * 1.12, a * 1.12, true, STONE, MAT.stone); else m.lathe(C, 0, 0, [[a * 1.12, lift], [0, lift + .01]], 16, STONE, MAT.stone); body(lift, 3.6, a, wall, MAT.plaster); cone(3.3, a * 1.45, a * 1.15); body(3.5 + a * .5, 4.6 + a * .5, a * .62, WOOD, MAT.wood); cone(4.4 + a * .5, a * .98, a * 1.05); m.lathe(C.move(0, 4.35 + a * 1.55, 0), 0, 0, [[.12, 0], [.3, .15], [.34, .32], [.12, .55], [.16, .65], [.03, 1.1], [0, 1.12]], 8, GOLD, MAT.plain);
  if (near && sq) { arch(m, C.move(0, 0, a), 0, lift, 1, 2, false, GOLD, WOOD, MAT.wood, .12); for (let k = 1; k < 4; k++) m.box(C.turn(k), -.5, .5, lift + .2, 2.7, a, a + .08, WOOD, MAT.wood, 'bd'); m.box(C, -.8, .8, 0, .4, a * 1.12, a * 1.12 + .9, STONE, MAT.stone, 'bd'); }
  if (ring) { const T = Math.min(2.9, Math.min(w, d) * .16), h = 2.7; for (let k = 0; k < 4; k++) { const g = C.turn(k), q = (k % 2 ? d : w) / 2 - .4, c = (k % 2 ? w : d) / 2 - .4, door = 1.1; const spans = [[-q, -door], [door, q]]; for (const [s0, s1] of spans) { m.face(g, s0, s1, 0, h, c, wall, MAT.plaster); if (near) { m.quad(g.at(s0, 0, c - T), g.at(s1, 0, c - T), g.at(s1, h, c - T), g.at(s0, h, c - T), g.dir(0, 0, -1), wall, MAT.plaster); m.box(g, s0 + .3, s1 - .3, .9, 2.1, c, c + .06, WOOD, MAT.shutter, 'bd'); } } m.face(g, -door, door, 2.2, h, c, wall, MAT.plaster); if (near) for (const s of [-door, door]) m.quad(g.at(s, 0, c - T), g.at(s, 0, c), g.at(s, h, c), g.at(s, h, c - T), g.dir(s < 0 ? 1 : -1, 0, 0), wall, MAT.plaster);
      const e = .55, mid = T / 2, rise = (mid + e) * .75; m.quad(g.at(-q - e, h - .2, c + e), g.at(q + e, h - .2, c + e), g.at(q - mid, h - .2 + rise, c - mid), g.at(-q + mid, h - .2 + rise, c - mid), g.dir(0, 1, 1), tile, MAT.tile, [-q, 0, q, 0, q - mid, 2, -q + mid, 2]); m.quad(g.at(-q + T + e, h - .2, c - T - e), g.at(q - T - e, h - .2, c - T - e), g.at(q - mid, h - .2 + rise, c - mid), g.at(-q + mid, h - .2 + rise, c - mid), g.dir(0, 1, -1), tile, MAT.tile, [-q, 0, q, 0, q - mid, 2, -q + mid, 2]); if (near) m.level(g, -q, q, h - .22, c - T, c + e, false, WOOD, MAT.wood); } }
  const p = ring ? f : C.move(0, 0, a + 1.2); if (b.clear >= 3 || ring) { const at = (s: number, z: number) => { const q = p.at(s, 0, z), g = p.move(s, 0, z); g.y = o.ground(q[0], q[2]) - .1; return g; }, z = b.clear >= 3 ? Math.min(2.2, b.clear - .8) : -.6;
    if (b.clear >= 3) { m.lathe(at(1.7, z), 0, 0, [[.7, 0], [.7, .4], [.34, .5], ...[0, 1, 2, 3, 4, 5].flatMap((i): [number, number][] => [[.3 - i * .03, .7 + i * .42], [.52 - i * .05, .8 + i * .42], [.3 - i * .03, .9 + i * .42]]), [0, 3.4]], near ? 10 : 5, 0x4a4a46, MAT.stone); m.lathe(at(-1.7, z), 0, 0, [[.6, 0], [.55, .7], [.14, .8], [.1, 10], [.22, 10.1], [.05, 10.9], [0, 10.9]], near ? 8 : 5, GOLD, MAT.plain); } }
}

/** Open hall on columns: bus stands and market sheds. */
function shelter(b: Building, o: Out): void {
  const { m, near } = o, r = new Rng(b.seed * 11 + b.id), { f, w, d } = block(b), H = b.fh, tone = r.pick(SHEET), office = b.kind === 'station' ? Math.min(4.5, d * .38) : 0, sq = b.square; if (!sq) { ordinary({ ...b, kind: 'civic' }, o); return; }
  plinth(o, b, f, w, d); m.plate(b.ring, b.y + .02, true, 0xa39d92, MAT.concrete);
  if (office) { const g = f.move(0, 0, -d + office), n = Math.max(2, Math.round(w / 3.6)); m.box(f, -w / 2, w / 2, 0, H - .5, -d, -d + office, 0xe9e2cf, MAT.plaster, 'd'); if (near) for (let i = 0; i < n; i++) shopBay(o, g.move(-w / 2, 0, .03), i * w / n, (i + 1) * w / n, 0, 3.4, 0xe9e2cf, 0xcfc4ae, r.pick(SHUT), r, null, .1); }
  const n = Math.max(1, Math.round(w / 5)), rows = office ? [-.6, -(d - office) * .7] : [-.6, -d / 2, -d + .6]; for (const z of rows) for (let i = 0; i <= n; i++) { const s = -w / 2 + .5 + i * (w - 1) / n; m.box(f, s - .17, s + .17, 0, H + .2, z - .17, z + .17, 0xd8d2c4, MAT.plaster, 'dt'); if (near && b.kind === 'station' && i < n && z === rows[0]) { m.box(f, s + .8, s + 3.4, .38, .45, z - .7, z - .3, 0x7a5a42, MAT.wood, ''); for (const q of [1, 3.2]) m.box(f, s + q, s + q + .08, 0, .38, z - .65, z - .35, 0x555a5a, MAT.plain, 'dt'); } }
  if (b.kind === 'market' && near) for (let i = 0; i < n; i++) for (const z of [-d * .3, -d * .7]) { const s = -w / 2 + .5 + i * (w - 1) / n; m.box(f, s + .5, s + (w - 1) / n - .5, 0, .85, z - .6, z + .6, 0xb9b2a2, MAT.concrete, 'd'); for (let t = s + .6; t < s + (w - 1) / n - .9; t += .55) m.box(f, t, t + .42, .85, .85 + r.range(.1, .3), z - .4, z + .4, r.pick([0x6f8f45, 0xc2573c, 0xd9a83b, 0x8c4f5a, 0xb8c46a, 0xd98c4f]), MAT.plain, 'd'); }
  pitched(m, f, w, d, H + .2, .9, .16, false, tone, MAT.sheet, near, tone); if (near && b.signs[0]) { const s = Math.min(w * .8, 9); o.signs.push({ text: b.signs[0], tone: 0x24476f, f, s0: -s / 2, s1: s / 2, y0: H - .75, y1: H + .1, o: .3 }); }
}

/** Nehru Circle: a round stepped island with a railing, planting and a bronze figure on a pedestal. The figure is a plain stand-in, not a likeness. */
function monument(b: Building, o: Out): void {
  const { m, near } = o, R = Math.min(b.box[2] - b.box[0], b.box[3] - b.box[1]) / 2 - .6, y = b.y, low = b.bottom - y, f = new Frame((b.box[0] + b.box[2]) / 2, y, (b.box[1] + b.box[3]) / 2, 1, 0, 0, 1), n = near ? 40 : 16;
  m.lathe(f, 0, 0, [[R, low], [R, .3], [R - .35, .32], [R - .35, .18], [R * .5, .2], [R * .5, .5], [R * .34, .5], [R * .34, .75], [0, .75]], n, 0xb8ad9a, MAT.concrete); m.lathe(f, 0, 0, [[R - .5, .2], [R - 1, .55], [R * .62, .55], [R * .55, .22]], n, 0x4c6b35, MAT.concrete);
  const g = f.move(0, .75, 0); m.lathe(g, 0, 0, [[1.25, 0], [1.25, .35], [.95, .4], [.85, 2.5], [1.05, 2.6], [1.05, 2.85], [0, 2.86]], 8, 0xd9d0bd, MAT.stone, Math.PI / 8); m.lathe(g.move(0, 2.85, 0), 0, 0, [[.42, 0], [.4, .5], [.36, 1.1], [.42, 1.45], [.4, 1.62], [.13, 1.72], [.1, 1.8], [.17, 1.9], [.18, 2.02], [.13, 2.14], [0, 2.18]], near ? 12 : 6, 0x5a4a35, MAT.plain);
  if (near) for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832, c = (i + 1) / 28 * 6.2832, P = (q: number, h: number): [number, number, number] => [f.x + Math.cos(q) * (R - .18), y + h, f.z + Math.sin(q) * (R - .18)]; m.lathe(f, Math.cos(a) * (R - .18), Math.sin(a) * (R - .18), [[.05, .3], [.05, 1.05], [0, 1.1]], 5, 0xe9e6da, MAT.plain); for (const h of [.65, 1]) m.quad(P(a, h), P(c, h), P(c, h + .05), P(a, h + .05), [Math.cos(a), 0, Math.sin(a)], 0xe9e6da, MAT.plain); }
}
export function construct(b: Building, o: Out): void { if (b.kind === 'monument') monument(b, o); else if (b.kind === 'church') church(b, o); else if (b.kind === 'mosque') mosque(b, o); else if (b.kind === 'temple') temple(b, o); else if (b.kind === 'station' || b.kind === 'market') shelter(b, o); else ordinary(b, o); }
