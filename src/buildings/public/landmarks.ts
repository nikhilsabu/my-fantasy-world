import type { SiteKind } from '../../config/masterplan';
import { put } from '../../infrastructure/props';
import { bus } from '../../vehicles/buses/models';
import { CONCRETE, LATERITE, parapet, S, sign } from '../kit';
import { entrance, flag, gateway, parking, place, wallRing, yard, type Local } from './layout';

const TEAL = 0x1f8f95, WHITE = 0xf4f3ee;
/** Flat roof with a parapet and cooling plant. */
function plantRoof(l: Local, y: number, w: number, d: number, color: number, n = 3): void {
  parapet(l.b, y, w, d, color, 1.1); if (l.lod === 2) return;
  for (let i = 0; i < n; i++) put(l.b, 'chiller', -w * 0.3 + i * 5.2, y, -d * 0.2);
  put(l.b, 'tank', w * 0.32, y, -d * 0.25, 0, 0x2f5f8f); put(l.b, 'mast', w * 0.4, y, d * 0.2); l.b.box(w * 0.18, y, -d * 0.15, 5, 3, 5, color, S.paint, { top: CONCRETE, topType: S.concrete });
}
/** Slim horizontal sunshades across a facade. */
const shades = (l: Local, x: number, z: number, w: number, y: number, fh: number, n: number, out: number, color: number) => { if (l.lod < 2) for (let i = 1; i <= n; i++) l.b.box(x, y + i * fh - 0.55, z + out / 2, w, 0.12, out, color, S.paint, { faces: 'frltu' }); };

export const CIVIC: Partial<Record<SiteKind, (l: Local) => void>> = {
  /** White and teal tower over a glazed lobby, with a separate casualty wing for ambulances. */
  clinic(l) {
    const { b, at, W, D, lod, tree } = l; wallRing(l, 0xe6ebea, 1.1); gateway(l, 'clinic', 0xf4f6f5); yard(l, 0, D / 2 - 15, W - 6, 27, 0x5a5b5f, S.tarmac);
    at(4, -14, 50, 34, () => {
      const H = 5 + 7 * 3.6;
      b.wall(0, 0, -3, 44, 5, 24, WHITE, S.curtain, { faces: 'fbrlt', bay: [2.4, 5], top: CONCRETE }).wall(0, 5, -4, 42, H - 5, 20, WHITE, S.windows, { bay: [3, 3.6], top: CONCRETE, topType: S.concrete });
      b.box(-14, 5, 6.4, 7, H - 3, 1, TEAL, S.paint, { faces: 'frltu' }).box(12, 5, 6.2, 12, H - 6.5, 0.5, 0x4f8f9a, S.curtain, { faces: 'frltu', bay: [2, 3.6] });
      shades(l, -1, 6, 18, 5, 3.6, 6, 0.9, TEAL); b.push(0, 0, -4); plantRoof(l, H, 42, 20, WHITE, 4); b.pop();
      // Green cross, lit at night, and the name along the roof.
      b.box(-14, H - 5.6, 7, 1.3, 4, 0.2, 0xf8fbfa, S.lamp, { faces: 'frltu' }).box(-14, H - 4.25, 7.01, 4, 1.3, 0.2, 0xf8fbfa, S.lamp, { faces: 'frltu' });
      sign(b, 'clinic', 4, H + 0.3, 6.1, 20, 3.6);
      // Drop-off canopy, clear of ambulances and buses.
      b.box(0, 4.6, 14, 20, 0.5, 10, WHITE, S.paint, { faces: 'fbrltu' }).box(0, 4.5, 14, 18, 0.1, 8, 0xfff2dc, S.lamp, { faces: 'u' }); for (const x of [-9, 9]) b.cyl(x, 0, 18, 0.3, 0.3, 4.6, 0xc9cfd0, S.car, 10, false).solid(x, 0, 18, 0.6, 4.6, 0.6);
      entrance(l, 0, 9, 0.25, 5);
      // Casualty wing.
      b.wall(-27, 0, -2, 11, 4.6, 22, 0xf1ece2, S.windows, { bay: [3.2, 4.6], top: CONCRETE }).box(-27, 3.8, 12, 10, 0.4, 7, 0xc8302a, S.paint, { faces: 'fbrltu' }); for (const x of [-31, -23]) b.wall(x, 0, 15, 0.3, 3.8, 0.3, 0xd5d9da); sign(b, 'casualty', -27, 4.2, 15.62, 7.6, 1.3); entrance(l, -27, 9, 0.12, 3.4);
    });
    if (lod < 2) { for (const [x, z] of [[-24, 17], [-28.5, 18]] as const) at(x, z, 0, 0, () => { b.push(0, l.gy(x, z, 3, 6) - l.gy(x, z) + 0.1, 0, Math.PI); put(b, 'miniTruck', 0, 0, 0, 0, 0xf6f6f4); b.box(0, 1.9, -1, 1, 0.16, 0.3, 0xe0261c, S.lamp).pop(); }); }
    parking(l, 21, D / 2 - 14, 10, 0.75, 2); place(l, 'flowerbed', [[-9, 35], [9, 35], [-14, 35]]); place(l, 'lampPark', [[-8, 30], [8, 30], [-30, 38], [32, 38]]); place(l, 'bench', [[-12, 8, Math.PI], [12, 8, Math.PI]]);
    for (const x of [-32, -22, 14, 24, 33]) tree('mango', x, D / 2 - 4, 0.62); for (const z of [-30, -18, -6]) tree('palm', W / 2 - 4, z, 0.85); for (const x of [-30, -20]) tree('flower', x, 24, 1);
  },
  /** Laid-out garden with crossing walks, a rose court, pergola and lotus pond. */
  garden(l) {
    const { b, at, W, D, lod, tree, rng, gy } = l; gateway(l, 'garden', LATERITE, S.laterite, 0xa4492c);
    if (lod < 2) { // Low stone wall with iron railing.
      const run = (x: number, z: number, w: number, d: number) => { const n = Math.ceil(Math.max(w, d) / 9); for (let i = 0; i < n; i++) { const px = x + (w > d ? ((i + 0.5) / n - 0.5) * w : 0), pz = z + (d > w ? ((i + 0.5) / n - 0.5) * d : 0), pw = w > d ? w / n : w, pd = d > w ? d / n : d; at(px, pz, 0, 0, () => { const y = gy(px, pz, pw, pd) - gy(px, pz); b.wall(0, y - 1.5, 0, pw, 2.1, pd, 0x8a8478, S.stone).box(0, y + 0.6, 0, pw, 1.1, pd * (w > d ? 0.2 : 1), 0x26352f, S.stripe, { faces: w > d ? 'fb' : 'rl' }).solid(0, y + 0.6, 0, pw, 1.1, pd); }); } };
      run(-(W / 4 + 3), D / 2 - 1, W / 2 - 8, 0.3); run(W / 4 + 3, D / 2 - 1, W / 2 - 8, 0.3); run(0, -D / 2 + 1, W - 2, 0.3); run(-W / 2 + 1, 0, 0.3, D - 2); run(W / 2 - 1, 0, 0.3, D - 2);
    }
    const strip = (x0: number, z0: number, x1: number, z1: number, w: number, c = 0xc0a58a) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 4), ux = (-(z1 - z0) / L) * (w / 2), uz = ((x1 - x0) / L) * (w / 2); for (let i = 0; i < n; i++) { const p = (k: number, s: number) => { const x = x0 + ((x1 - x0) * k) / n + ux * s, z = z0 + ((z1 - z0) * k) / n + uz * s; return [x, gy(x, z) + 0.07, z] as const; }; b.quad(p(i, 1), p(i + 1, 1), p(i + 1, -1), p(i, -1), c, S.paving); } };
    strip(0, D / 2 - 1, 0, -D / 2 + 8, 3.6); strip(-W / 2 + 5, 0, W / 2 - 5, 0, 3); for (const s of [-1, 1]) { strip(s * (W / 2 - 6), D / 2 - 8, s * (W / 2 - 6), -D / 2 + 8, 2.2); strip(-W / 2 + 6, s * (D / 2 - 8), W / 2 - 6, s * (D / 2 - 8), 2.2); }
    at(0, 0, 14, 14, () => { b.cyl(0, 0, 0, 7.4, 7.4, 0.12, 0xb7a894, S.paving, 24).cyl(0, 0.1, 0, 4.6, 4.6, 0.55, 0x9a9286, S.stone, 20, false).cyl(0, 0.5, 0, 4.4, 4.4, 0.05, 0x2f6f73, S.glass, 20).cyl(0, 0.3, 0, 0.6, 0.4, 1.7, 0x9a9286, S.stone, 10).cyl(0, 2, 0, 0.3, 1.7, 0.4, 0xb7b0a2, S.stone, 14, false).cyl(0, 2.35, 0, 1.6, 1.6, 0.04, 0x5f9aa0, S.glass, 14).cyl(0, 2.4, 0, 0.1, 0.02, 1.3, 0xd8ecee, S.glass, 6, false).solid(0, 0, 0, 7, 0.7, 7); });
    // Timber pergola along the back walk.
    at(0, -D / 2 + 13, 22, 4, () => { for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) b.wall(-10 + i * 3.33, 0, s * 1.5, 0.22, 2.7, 0.22, 0xefe6d2); for (const s of [-1, 1]) b.box(0, 2.7, s * 1.5, 21.4, 0.2, 0.16, 0x5d3a24, S.wood, { faces: 'fbrltu' }); if (!lod) for (let i = 0; i < 22; i++) b.box(-10.4 + i, 2.9, 0, 0.1, 0.14, 4.2, 0x5d3a24, S.wood, { faces: 'rltfb' }); });
    const spots: [number, number, number?][] = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) spots.push([sx * (5 + i * 4.6), sz * 11]); place(l, 'flowerbed', spots);
    const hedges: [number, number, number?][] = []; for (const sx of [-1, 1]) for (const z of [-34, -30, -26, -22, 18, 22, 26, 30, 34]) hedges.push([sx * 2.8, z, Math.PI / 2]); place(l, 'hedge', hedges);
    place(l, 'lampPark', [[-3, 8], [3, -8], [-3, 40], [3, 40], [-3, -26], [3, -26], [-22, 2], [22, 2]]); place(l, 'stoneBench', [[-9, 0.2, Math.PI / 2], [9, 0.2, -Math.PI / 2], [-3.2, 14, Math.PI / 2], [3.2, 14, -Math.PI / 2]]); place(l, 'bench', [[-6, -34, 0], [6, -34, 0]]);
    for (const [x, z] of [[-18, 30], [17, 28], [-18, -20], [18, -22]] as const) tree(x * z > 0 ? 'mango' : 'jack', x, z, 0.95);
    for (let i = 0; i < 26; i++) { const x = rng.range(5, W / 2 - 9) * (i % 2 ? 1 : -1), z = rng.range(15, D / 2 - 12) * (i % 4 < 2 ? 1 : -1); tree(i % 3 ? 'flower' : 'bush', x, z, rng.range(0.7, 1.2)); }
    for (const x of [-W / 2 + 3.4, W / 2 - 3.4]) for (let i = 0; i < 6; i++) tree('areca', x, -36 + i * 14, 0.9);
  },
  /** Exposed concrete and laterite blocks around a court, with sawtooth workshops behind. */
  college(l) {
    const { b, at, W, D, lod, tree, rng } = l; wallRing(l, LATERITE, 1.4); gateway(l, 'college', 0xb7b0a2, S.concrete); yard(l, 0, D / 2 - 18, 9, 33, 0x5a5b5f, S.tarmac);
    const wing = (w: number, d: number, n: number) => { const H = n * 3.8; b.wall(0, 0, 0, w, H, d, 0xc4bcae, S.windows, { bay: [3.4, 3.8], top: CONCRETE, topType: S.concrete }); for (const s of [-1, 1]) b.box(s * (w / 2 + 0.3), 0, 0, 0.6, H + 1.2, d + 1.4, LATERITE, S.laterite); shades(l, 0, d / 2, w, 0, 3.8, n, 1.2, 0xb0a898); if (!lod) for (let i = 1; i < w / 3.4; i++) b.box(-w / 2 + i * 3.4, 0, d / 2 + 0.6, 0.18, H, 1.1, 0xb0a898, S.concrete, { faces: 'frl' }); parapet(b, H, w, d, 0xc4bcae, 1); };
    at(0, -8, 84, 18, () => { wing(80, 14, 4); b.wall(0, 0, 9, 16, 19, 5, LATERITE, S.laterite, { top: CONCRETE }).box(0, 0, 11.6, 9, 14, 0.3, 0x40606a, S.curtain, { faces: 'f', bay: [1.8, 3.6] }); sign(b, 'college', 0, 15, 11.7, 13, 2.6); entrance(l, 0, 11.8, 0.3, 4.6); b.box(0, 4, 14, 12, 0.4, 5, 0xd9d2c4, S.concrete, { faces: 'fbrltu' }); for (const x of [-5.4, 5.4]) b.wall(x, 0, 16, 0.5, 4, 0.5, 0xc4bcae, S.concrete); if (lod < 2) for (const x of [-20, -14, 14, 20, 26]) put(b, 'solar', x, 15.2, 0); });
    for (const s of [-1, 1]) at(s * 53, 16, 16, 46, () => { b.push(0, 0, 0, -s * Math.PI / 2); wing(42, 13, 3); b.pop(); });
    // Workshops under a north-light roof.
    at(0, -48, 86, 26, () => { b.wall(0, 0, 0, 84, 6, 24, 0xb8b0a2, S.brick, { faces: 'fbrl' }); for (let i = 0; i < 7; i++) { const x = -42 + i * 12; b.quad([x + 12, 6, 12], [x + 12, 6, -12], [x, 9.4, -12], [x, 9.4, 12], 0x9aa6a8, S.metal).quad([x, 6, 12], [x, 9.4, 12], [x, 9.4, -12], [x, 6, -12], 0x5f8a94, S.curtain, [0, 0, 8, 1]).tri([x, 6, 12], [x + 12, 6, 12], [x, 9.4, 12], 0xb8b0a2, S.brick).tri([x + 12, 6, -12], [x, 6, -12], [x, 9.4, -12], 0xb8b0a2, S.brick); if (lod < 2) b.box(x + 6, 0, 12.05, 4, 4, 0.1, 0x3f6f7a, S.metal, { faces: 'f' }); } });
    // Gear sculpture in the court.
    if (lod < 2) at(0, 24, 12, 12, () => { b.cyl(0, 0, 0, 5, 5, 0.5, 0x9a9286, S.stone, 18).wall(0, 0.5, 0, 2.6, 1.1, 1.4, 0x6b6257, S.stone).drum(0, 3.6, 0, 1.9, 0.5, 0xb8752a, 24, 'z').drum(0, 3.6, 0.27, 1.1, 0.1, 0x7a4a1c, 20, 'z'); for (let i = 0; i < 12; i++) { const a = i * 0.5236; b.beam([Math.cos(a) * 1.8, 3.6 + Math.sin(a) * 1.8, 0], [Math.cos(a) * 2.35, 3.6 + Math.sin(a) * 2.35, 0], 0.5, 0xb8752a, S.car); } });
    parking(l, -24, D / 2 - 14, 12, 0.6); if (lod < 2) for (let i = 0; i < 3; i++) at(17 + i * 5, D / 2 - 18, 0, 0, () => { b.push(0, 0.1, 0); bus(b, 'mini', rng.int(0, 5)); b.pop(); }); yard(l, 22, D / 2 - 18, 18, 14, 0x5a5b5f, S.tarmac);
    flag(l, -8, 34); place(l, 'lampPark', [[-6, 12], [6, 12], [-6, 46], [6, 46]]); place(l, 'bench', [[-12, 24, Math.PI / 2], [12, 24, -Math.PI / 2]]);
    for (let i = 0; i < 12; i++) tree(i % 4 ? 'mango' : 'banyan', (i % 2 ? 1 : -1) * rng.range(14, 36), rng.range(14, 40), i % 4 ? rng.range(0.7, 1.1) : 0.6); for (let i = 0; i < 8; i++) tree('palm', -W / 2 + 6 + i * 18, D / 2 - 5, 0.9);
  },
  /** Bright three-storey private school around an assembly court, with yellow buses and a ball court. */
  privateschool(l) {
    const { b, at, D, lod, tree, rng } = l; wallRing(l, 0xf2efe4, 1.7); gateway(l, 'vidyalaya', 0x24508f); yard(l, 0, D / 2 - 14, 8, 26, 0xb7a894); const pal = [0xe8b32e, 0x2f7fb5, 0xd9553a, 0x4f9a5a];
    const wing = (w: number, k: number) => { b.wall(0, 0, 0, w, 11.4, 10, 0xf7f3e8, S.windows, { bay: [3.2, 3.8], top: CONCRETE, topType: S.concrete }); for (let f = 1; f <= 3; f++) b.box(0, f * 3.8 - 0.25, 6.3, w, 0.24, 2.6, 0xe9e4d6, S.paint, { faces: 'frltu' }); if (lod === 2) return; const n = Math.round(w / 6.4); for (let i = 0; i <= n; i++) b.wall(-w / 2 + 0.3 + (i * (w - 0.6)) / n, 0, 7.4, 0.45, 11.2, 0.45, pal[(i + k) % 4]!); for (let f = 1; f < 3; f++) b.box(0, f * 3.8, 7.5, w, 1, 0.06, 0x3a4a5a, S.stripe, { faces: 'fb' }); parapet(b, 11.4, w, 10, 0xf7f3e8, 0.9); };
    at(0, -34, 82, 14, () => { wing(78, 0); b.box(0, 0, 7.9, 12, 14.5, 1.2, 0x24508f).box(0, 0, 8.55, 5, 9, 0.1, 0x40606a, S.curtain, { faces: 'f', bay: [1.6, 3] }); sign(b, 'vidyalaya', 0, 10.4, 8.56, 10.6, 2.4); entrance(l, 0, 8.6, 0.25, 4); if (lod < 2) for (const x of [-26, -18, 18, 26]) put(b, 'solar', x, 11.4, 0); });
    at(-44, 2, 14, 50, () => { b.push(0, 0, 0, Math.PI / 2); wing(46, 1); b.pop(); });
    // Ball court.
    yard(l, 32, 4, 28, 18, 0x3f7a8a, S.paint); if (lod < 2) at(32, 4, 0, 0, () => { const y = l.gy(32, 4, 28, 18) - l.gy(32, 4) + 0.07; const line = (x: number, z: number, w: number, d: number) => b.box(x, y, z, w, 0.01, d, 0xf4f4ee, S.paint, { faces: 't' }); line(0, 8.2, 26, 0.08); line(0, -8.2, 26, 0.08); line(13, 0, 0.08, 16.4); line(-13, 0, 0.08, 16.4); line(0, 0, 0.08, 16.4); for (const s of [-1, 1]) { b.wall(s * 13.6, 0, 0, 0.2, 3.9, 0.2, 0x24508f).beam([s * 13.6, 3.6, 0], [s * 12.5, 3.4, 0], 0.1, 0x24508f).box(s * 12.45, 3, 0, 0.05, 1.05, 1.8, 0xf6f6f2, S.paint).cyl(s * 12.1, 3.05, 0, 0.24, 0.24, 0.04, 0xe0561f, S.car, 12, false); } });
    // Assembly stage and flag.
    at(-10, -14, 12, 6, () => { b.wall(0, 0, 0, 11, 0.8, 5, 0xb8593a, S.floor); for (const x of [-5, 5]) b.wall(x, 0.8, -2, 0.25, 3.2, 0.25, 0x24508f); b.quad([-6, 3.8, 3], [6, 3.8, 3], [6, 4.4, -3], [-6, 4.4, -3], 0xd9553a, S.metal).quad([6, 3.78, 3], [-6, 3.78, 3], [-6, 4.38, -3], [6, 4.38, -3], 0xd8d4c8, S.metal); }); flag(l, 2, -14, 9);
    yard(l, 30, D / 2 - 14, 34, 14, 0x5a5b5f, S.tarmac); if (lod < 2) for (let i = 0; i < 4; i++) at(18 + i * 7.5, D / 2 - 14, 0, 0, () => { b.push(0, l.gy(30, D / 2 - 14, 34, 14) - l.gy(18 + i * 7.5, D / 2 - 14) + 0.07, 0); bus(b, 'mini', rng.int(0, 5)); b.pop(); });
    place(l, 'bench', [[-34, 24, -Math.PI / 2], [-34, 14, -Math.PI / 2]]); for (const [x, z] of [[-24, 28], [-32, 36], [14, -16], [44, -18], [48, 20], [-14, 38]] as const) tree('mango', x, z, 0.85); for (let i = 0; i < 6; i++) tree('flower', -36 + i * 5, D / 2 - 5, 1);
  },
  /** Six-storey government block with deep sunshades and a jali stair tower. */
  office(l) {
    const { b, at, D, lod, tree } = l; wallRing(l, 0xe9dfc8, 1.5); gateway(l, 'civil', 0xefe2c4); yard(l, 0, D / 2 - 15, 70, 27, 0x5a5b5f, S.tarmac);
    at(0, -12, 66, 22, () => { const H = 0.6 + 6 * 3.5; b.wall(0, 0, 0, 62, H, 17, 0xefe2c4, S.windows, { bay: [3.1, 3.5], top: CONCRETE, topType: S.concrete }); shades(l, 0, 8.5, 62, 0.6, 3.5, 6, 1.1, 0xf7f0de); if (!lod) for (let i = 0; i <= 10; i++) b.box(-31 + i * 6.2, 0, 9, 0.35, H, 0.9, 0xd9c79e, S.paint, { faces: 'frl' }); b.wall(-20, 0, 10, 8, H + 3.4, 5, 0xb8593a, S.brick, { top: CONCRETE }); if (lod < 2) for (let i = 0; i < 7; i++) b.box(-20, 1.6 + i * 3.3, 12.55, 4.6, 2.2, 0.06, 0xefe2c4, S.stripe, { faces: 'f' }); parapet(b, H, 62, 17, 0xefe2c4, 1); sign(b, 'civil', 8, H + 0.3, 8.7, 18, 3.2); b.box(6, 4.2, 12.4, 18, 0.45, 8, 0xf7f0de, S.paint, { faces: 'fbrltu' }); for (const x of [-2, 14]) b.wall(x, 0, 15.6, 0.6, 4.2, 0.6, 0xefe2c4); entrance(l, 6, 8.5, 0.6, 4.6); if (lod < 2) { put(b, 'tank', -26, H, 0); put(b, 'tank', -23, H, 0); put(b, 'mast', 26, H, -4); } });
    parking(l, 21, D / 2 - 11, 9, 0.8); parking(l, -22, D / 2 - 11, 9, 0.7); flag(l, -10, 10); place(l, 'bench', [[-26, 8, 0], [-22, 8, 0]]); for (const [x, z] of [[-33, 10], [33, 8], [30, -30], [-30, -30], [0, -30]] as const) tree(z < 0 ? 'jack' : 'mango', x, z, 0.8);
  },
  /** Community hall: a broad tiled auditorium behind a columned porch. */
  hall(l) {
    const { b, at, D, lod, tree } = l; wallRing(l, 0xe6c9a0, 1.4); gateway(l, 'hall', 0xe6c9a0, S.paint, 0xa4492c); yard(l, 0, D / 2 - 14, 56, 25, 0xa89c8a);
    at(0, -10, 34, 46, () => { b.wall(0, 0, 0, 28, 7.6, 36, 0xf3e6cc, S.windows, { faces: 'fbrl', bay: [3.6, 3.8] }); b.hip(0, 7.6, 0, 28, 36, 6.4, 1.4, 0xa4492c, S.tile, 0.6); b.box(0, 0, 21, 30, 0.6, 7, 0x8f4a38, S.floor).solid(0, 0, 21, 30, 0.6, 7); for (let i = 0; i < 6; i++) b.cyl(-13 + i * 5.2, 0.6, 23.4, 0.42, 0.34, 4.9, 0xf7f0de, S.paint, 12, false).box(-13 + i * 5.2, 5.4, 23.4, 1, 0.3, 1, 0xf7f0de).solid(-13 + i * 5.2, 0.6, 23.4, 0.8, 5, 0.8); b.box(0, 5.7, 21, 30, 1.6, 6.2, 0xf3e6cc, S.paint, { faces: 'fbrlu' }); b.hip(0, 7.3, 21, 30, 6.2, 3, 0.9, 0xa4492c, S.tile, 0.9); sign(b, 'hall', 0, 5.75, 24.16, 13, 1.5); b.push(0, 0, 0); entrance(l, 0, 18, 0.65, 5, false); b.pop(); if (!lod) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(b, 'ac', s * 14.2, 3.2, -12 + i * 7, (s * Math.PI) / 2); });
    if (lod < 2) at(20, -24, 8, 14, () => { b.wall(0, 0, 0, 8, 3.4, 14, 0xf3e6cc, S.windows, { faces: 'fbrl', bay: [2.8, 3.4] }); b.hip(0, 3.4, 0, 8, 14, 1.8, 0.7, 0x9a4128, S.tile, 0.5); });
    parking(l, -18, D / 2 - 10, 7, 0.6); parking(l, 18, D / 2 - 10, 7, 0.5); place(l, 'lampPark', [[-7, 18], [7, 18]]); for (const [x, z] of [[-26, -10], [-26, 4], [26, 4], [-26, -26]] as const) tree(z > 0 ? 'mango' : 'palm', x, z, 0.85);
  },
  /** Convention centre: a long curved roof floating over a glass hall and an open plaza. */
  convention(l) {
    const { b, at, W, D, lod, tree } = l; yard(l, 0, D / 2 - 17, W - 6, 32, 0xb7b0a2); gateway(l, 'convention', 0x39454c);
    at(0, -12, 96, 48, () => {
      b.wall(0, 0, -2, 86, 11, 36, 0xd9dcda, S.paint, { faces: 'brl' }).box(0, 0, 16.1, 86, 11, 0.3, 0x3f6878, S.curtain, { faces: 'fb', bay: [2.4, 3.7] }).solid(0, 0, 16, 86, 11, 0.4);
      // Roof: rises to the front in one sweep, thickness visible from below.
      const N = lod === 2 ? 5 : 14, z0 = -23, z1 = 25, h = (t: number) => 11.6 + 7.4 * Math.sin(t * 1.9) ** 2 * t + 1.6 * Math.sin(t * Math.PI), P = (i: number, x: number, k: number) => { const t = i / N; return [x, h(t) - k, z0 + (z1 - z0) * t] as const; }, hw = 47;
      for (let i = 0; i < N; i++) { b.quad(P(i + 1, -hw, 0), P(i + 1, hw, 0), P(i, hw, 0), P(i, -hw, 0), 0xe4e8e8, S.metal).quad(P(i, -hw, 0.9), P(i, hw, 0.9), P(i + 1, hw, 0.9), P(i + 1, -hw, 0.9), 0x9a6a42, S.wood); for (const s of [-1, 1]) b.quad(P(s > 0 ? i + 1 : i, s * hw, 0.9), P(s > 0 ? i : i + 1, s * hw, 0.9), P(s > 0 ? i : i + 1, s * hw, 0), P(s > 0 ? i + 1 : i, s * hw, 0), 0xf4f6f4); }
      b.quad(P(N, -hw, 0.9), P(N, hw, 0.9), P(N, hw, 0), P(N, -hw, 0), 0xf4f6f4).quad(P(0, hw, 0.9), P(0, -hw, 0.9), P(0, -hw, 0), P(0, hw, 0), 0xf4f6f4);
      // Clerestory glazing under the roof line, and raking columns.
      b.quad([-43, 11, 16.2], [43, 11, 16.2], [43, h(0.81) - 0.95, 16.2], [-43, h(0.81) - 0.95, 16.2], 0x4f7a88, S.curtain, [0, 0, 36, 2]); if (lod < 2) for (let i = 0; i < 9; i++) { const x = -40 + i * 10; b.beam([x, 0, 18.4], [x + (i % 2 ? 1.6 : -1.6), h(0.96) - 0.9, 23], 0.55, 0xf4f6f4, S.paint).solid(x, 0, 18.4, 0.9, 3, 0.9); }
      sign(b, 'convention', 0, 7.4, 16.5, 22, 3); entrance(l, 0, 16.3, 0.15, 7); entrance(l, -20, 16.3, 0.15, 4); entrance(l, 20, 16.3, 0.15, 4);
    });
    if (lod < 2) { for (let i = 0; i < 7; i++) at(-24 + i * 8, D / 2 - 6, 0, 0, () => { b.cyl(0, 0, 0, 0.07, 0.05, 9, 0xd7dadb, S.car, 6, false).box(0.55, 5.4, 0, 1, 3.2, 0.03, [0x1f8f95, 0xe0b32c, 0xc8483a][i % 3]!, S.stripe, { faces: 'fb' }); }); at(-32, D / 2 - 19, 14, 14, () => { b.cyl(0, 0, 0, 6, 6, 0.6, 0x8a8478, S.stone, 24, false).cyl(0, 0.45, 0, 5.7, 5.7, 0.05, 0x2f6f73, S.glass, 24).solid(0, 0, 0, 9, 0.6, 9); for (let i = 0; i < 8; i++) b.cyl(Math.cos(i * 0.785) * 3.4, 0.5, Math.sin(i * 0.785) * 3.4, 0.09, 0.02, 1.9, 0xd8ecee, S.glass, 5, false); }); }
    parking(l, 32, D / 2 - 17, 14, 0.7, 2); place(l, 'lampPark', [[-10, 22], [10, 22], [-10, 36], [10, 36]]); place(l, 'stoneBench', [[-22, 28], [-42, 28]]); for (let i = 0; i < 6; i++) tree('palm', -W / 2 + 5 + i * 7, D / 2 - 11, 0.95);
  },
};

/** Grounds and details added around the older landmarks: gates, parking, flags, forecourts. */
export const DRESS: Partial<Record<SiteKind, (l: Local) => void>> = {
  cinema(l) { l.at(0, -6, 44, 32, () => entrance(l, 0, 18.5, 0.15, 6)); },
  harbour(l) { l.at(100, 30, 70, 40, () => entrance(l, 0, 19.05, 0.15, 5)); },
  police(l) { const { b, D, lod } = l; yard(l, 0, D / 2 - 6, 46, 9, 0x5a5b5f, S.tarmac); l.at(0, -6, 34, 14, () => { for (const [y, c] of [[3.4, 0x23408a], [3.75, 0xc8302a]] as const) b.box(0, y, 0, 32.2, 0.35, 12.2, c, S.paint, { faces: 'brl' }); }); if (lod < 2) { l.at(-8, D / 2 - 7, 0, 0, () => { put(b, 'car3', 0, 0.12, 0, 0.2, 0xf4f4f0); b.box(0, 1.75, 0, 1.1, 0.13, 0.25, 0x2a50d8, S.lamp); put(b, 'car3', -4.4, 0.12, 0, 0.1, 0x23408a); put(b, 'motorbike', 16, 0.12, 0, 0, 0x23408a); put(b, 'motorbike', 17.2, 0.12, 0, 0, 0x23408a); }); l.at(4.6, D / 2 - 2, 0, 0, () => { b.wall(0.9, 0, 0, 0.4, 1.1, 0.4, 0xe0b32c).box(-3.2, 0.95, 0, 8, 0.12, 0.08, 0xf4f4f0, S.hazard); }); } flag(l, 11, 10, 8); place(l, 'barricade', [[-3, 17.6], [16, 17]]); },
  fire(l) { l.at(0, -5, 44, 18, () => entrance(l, 18, 7.6, 0.15, 2.6)); const { b, D, lod } = l; yard(l, 0, D / 2 - 8, 50, 14, 0x9a958a, S.concrete); if (lod < 2) for (const x of [-15, 3]) l.at(x, 9, 0, 0, () => { b.push(0, l.gy(0, D / 2 - 8, 50, 14) - l.gy(x, 9) + 0.06, 0, Math.PI); put(b, 'lorry', 0, 0, 0, 0, 0xc8230f); b.box(0, 2.45, 0.6, 0.8, 0.14, 5.4, 0xc9cfd0, S.stripe).box(0, 2.55, -2.8, 1.5, 0.2, 0.4, 0x2a50d8, S.lamp); b.pop(); }); flag(l, 22, 14, 8); },
  post(l) { const { b, D } = l; l.at(7, D / 2 - 5, 0, 0, () => b.cyl(0, 0, 0, 0.32, 0.32, 1.35, 0xc4161c, S.car, 12, false).cyl(0, 1.35, 0, 0.4, 0.12, 0.25, 0xc4161c, S.car, 12).cyl(0, 0, 0, 0.36, 0.36, 0.25, 0x17181a, S.paint, 12, false).box(0, 1.05, 0.31, 0.3, 0.06, 0.05, 0x17181a).solid(0, 0, 0, 0.6, 1.6, 0.6)); place(l, 'bench', [[-7, D / 2 - 5]]); place(l, 'potA', [[-9, 9], [9, 9]]); },
  school(l) { const { b, D, lod } = l; gateway(l, 'school', 0xe0b84a); yard(l, 6, 12, 62, 30, 0xb98a5a, S.soil); flag(l, 0, -10, 9); if (lod < 2) { l.at(6, 12, 0, 0, () => { const y = l.gy(6, 12, 62, 30) - l.gy(6, 12) + 0.06; for (const s of [-1, 1]) { for (const q of [-3.6, 3.6]) b.wall(s * 27, y, q, 0.12, 2.4, 0.12, 0xf4f4f0); b.box(s * 27, y + 2.4, 0, 0.12, 0.12, 7.3, 0xf4f4f0); } }); l.at(-24, D / 2 - 12, 9, 4, () => { b.wall(0, 0, 0, 8, 3, 3.6, 0xf3e3a8, S.windows, { bay: [2.6, 3] }); b.hip(0, 3, 0, 8, 3.6, 1.4, 0.6, 0x9a4128, S.tile, 0.6); }); } for (const x of [-30, -14, 16, 32]) l.tree('jack', x, D / 2 - 6, 0.7); },
  secretariat(l) { flag(l, 0, 8, 16); parking(l, -36, l.D / 2 - 10, 14, 0.8); parking(l, 36, l.D / 2 - 10, 14, 0.7); place(l, 'flowerbed', [[-16, 6], [-19, 6], [16, 6], [19, 6], [-16, 24], [16, 24]]); place(l, 'lampPark', [[-15, 12], [15, 12], [-15, 34], [15, 34]]); },
  hospital(l) { l.at(0, -14, 92, 26, () => entrance(l, 0, 24.5, 0.15, 6)); const { b, D, lod } = l; if (lod < 2) { for (const x of [58, 63]) l.at(x, D / 2 - 22, 0, 0, () => { put(b, 'miniTruck', 0, 0.55, 0, 0, 0xf6f6f4); b.box(0, 2.4, -1, 1, 0.16, 0.3, 0xe0261c, S.lamp); }); l.at(56, -28, 34, 34, () => { b.box(0, 3.8, 18.6, 14, 0.4, 5, 0xc8302a, S.paint, { faces: 'fbrltu' }); sign(b, 'casualty', 0, 4.2, 21.12, 9, 1.5); }); } place(l, 'lampPark', [[-30, D / 2 - 8], [30, D / 2 - 8], [-60, D / 2 - 8], [60, D / 2 - 8]]); place(l, 'bench', [[-40, 6], [-46, 6], [40, 6]]); },
  university(l) { gateway(l, 'university', LATERITE, S.laterite, 0xa4492c); flag(l, 10, -14, 12); parking(l, 76, l.D / 2 - 10, 16, 0.6); place(l, 'lampPark', [[-6, 10], [6, 10], [-6, 30], [6, 30], [-6, 50], [6, 50]]); place(l, 'stoneBench', [[-9, 20, Math.PI / 2], [9, 20, -Math.PI / 2], [-9, 40, Math.PI / 2], [9, 40, -Math.PI / 2]]); },
  library(l) { place(l, 'stoneBench', [[-9, 12], [9, 12]]); place(l, 'flowerbed', [[-14, 10], [14, 10], [-17, 10], [17, 10]]); place(l, 'lampPark', [[-6, 18], [6, 18]]); parking(l, 0, l.D / 2 - 6.5, 12, 0.5); },
  stadium(l) { for (const x of [-16, 0, 16]) l.at(x, l.D * 0.29 + 26, 8, 4, () => entrance(l, 0, -1.4, 0.15, 6)); const { b, D, lod } = l; for (const x of [-56, 56]) parking(l, x, D / 2 - 6.5, 26, 0.55); if (lod < 2) for (const x of [-14, 14]) l.at(x, D / 2 - 8, 5, 3.4, () => { b.wall(0, 0, 0, 4.6, 2.9, 3, 0xe0b04a, S.shop, { bay: [2.3, 2.9] }).box(0, 2.9, 0.3, 5.4, 0.2, 4.2, 0x2f7a4a, S.metal, { faces: 'fbrltu' }); }); },
  mall(l) { l.at(0, -14, l.W - 14, l.D - 44, () => { for (const k of [-1, 0, 1]) entrance(l, (l.W - 16) * 0.12 + k * 14, (l.D - 46) / 2 + 0.95, 0.15, 7); }); parking(l, 34, l.D / 2 - 12, 20, 0.85); place(l, 'lampPark', [[-20, 60], [-34, 60], [-48, 60]]); place(l, 'stoneBench', [[-27, 60], [-41, 60]]); place(l, 'flowerbed', [[-24, 64], [-30, 64], [-38, 64]]); },
  temple(l) { const { b, D, lod } = l; gateway(l, 'temple', 0xefe6d2, S.stripe, 0xa4492c); if (lod < 2) { for (const s of [-1, 1]) l.at(s * 4.4, D / 2 - 8, 0, 0, () => { b.cyl(0, 0, 0, 0.55, 0.35, 0.5, 0x4a443c, S.stone, 8); for (let i = 0; i < 4; i++) b.cyl(0, 0.5 + i * 0.5, 0, 0.1, 0.1, 0.5, 0x4a443c, S.stone, 6, false).cyl(0, 0.9 + i * 0.5, 0, 0.42 - i * 0.07, 0.3 - i * 0.05, 0.12, 0x4a443c, S.stone, 8); }); } l.tree('banyan', -30, 36, 0.75); },
  church(l) { l.at(0, -8, 20, 42, () => entrance(l, 0, 19.45, 0.3, 3, false)); const { b, D, lod } = l; gateway(l, 'church', 0xf7f4ec); if (lod < 2) l.at(-16, D / 2 - 14, 5, 5, () => { for (let i = 0; i < 4; i++) b.wall(0, i * 0.4, 0, 4.4 - i * 0.9, 0.4, 4.4 - i * 0.9, 0x9a9286, S.stone); b.box(0, 1.6, 0, 0.5, 5.4, 0.5, 0xf7f4ec, S.stone).box(0, 4.9, 0, 2.6, 0.5, 0.5, 0xf7f4ec, S.stone); }); parking(l, 14, D / 2 - 14, 6, 0.6); place(l, 'bench', [[-16, 16], [-12, 16]]); },
  mosque(l) { l.at(0, -4, 34, 30, () => entrance(l, 0, 14.9, 0.3, 4, false)); const { b, lod } = l; gateway(l, 'mosque', 0xf6f6f0); if (lod < 2) l.at(-15.5, 17, 6, 4, () => { b.cyl(0, 0, 0, 2.2, 2.2, 0.6, 0xdfe6da, S.stone, 12, false).cyl(0, 0.45, 0, 2, 2, 0.05, 0x2f6f73, S.glass, 12); for (let i = 0; i < 6; i++) b.box(Math.cos(i * 1.047) * 2.7, 0, Math.sin(i * 1.047) * 2.7, 0.4, 0.4, 0.4, 0xdfe6da, S.stone); }); place(l, 'potA', [[-4, 15], [4, 15]]); },
  park(l) {
    const { D, W } = l; for (const s of [-1, 1]) parking(l, s * 46, D / 2 - 7, 24, 0.55);
    const ring = (n: number, rx: number, rz: number, id: 'flowerbed' | 'lampPark' | 'bench' | 'bollardLight', o = 0) => place(l, id, Array.from({ length: n }, (_, i) => { const a = ((i + o) / n) * 6.283; return [Math.cos(a) * W * rx, Math.sin(a) * D * rz, Math.atan2(-Math.cos(a), -Math.sin(a))] as [number, number, number]; }));
    ring(30, 0.243, 0.222, 'flowerbed'); ring(14, 0.19, 0.172, 'bench', 0.5); ring(14, 0.19, 0.172, 'lampPark'); ring(36, 0.418, 0.396, 'bollardLight');
    const { rng } = l; for (let i = 0; i < 150; i++) { const a = rng.range(0, 6.28), r = rng.range(0.27, 0.33); l.tree(i % 3 ? 'flower' : 'bush', Math.cos(a) * W * r, Math.sin(a) * D * r, rng.range(0.6, 1.2)); } for (const [x, z] of [[-0.44, 0.42], [0.44, 0.42], [0.45, -0.43], [-0.45, -0.43]] as const) l.tree('bamboo', x * W, z * D, 1);
  },
};
