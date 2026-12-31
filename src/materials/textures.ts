import * as THREE from 'three';
import '@fontsource/anek-malayalam/malayalam-700.css';
import '@fontsource/anek-malayalam/latin-700.css';
import '@fontsource/anek-malayalam/malayalam-500.css';
import '@fontsource/anek-malayalam/latin-500.css';
import '@fontsource/anek-devanagari/devanagari-700.css';
import { ATLAS, SIGN_IDS, SIGNS, type Sign } from '../config/signs';
import { fbm, noise2 } from '../utils/noise';
import { Rng } from '../utils/rng';

/** Signs, noise and leaves, generated at start-up. The photographed surfaces are in surfaces.ts. */
const FONT = '"Anek Malayalam", "Anek Devanagari", sans-serif';

/** Tiling noise. r: soft, g: medium, b: fine grain, a: blotches. */
export function noiseTexture(): THREE.DataTexture {
  const n = 256, d = new Uint8Array(n * n * 4), rng = new Rng(77);
  const tile = (x: number, y: number, f: number, s: number, o: number) => { const u = x / n, v = y / n, g = (a: number, b: number) => fbm((a * f), (b * f), s, o); return (g(u, v) * (1 - u) * (1 - v) + g(u - 1, v) * u * (1 - v) + g(u, v - 1) * (1 - u) * v + g(u - 1, v - 1) * u * v) / Math.sqrt((1 - u) ** 2 + u ** 2) / Math.sqrt((1 - v) ** 2 + v ** 2); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4, c = (v: number) => Math.max(0, Math.min(255, 128 + v * 190));
    d[k] = c(tile(x, y, 4, 1, 4)); d[k + 1] = c(tile(x, y, 13, 2, 3)); d[k + 2] = 90 + rng.next() * 76; d[k + 3] = c(tile(x, y, 7, 5, 2) * 1.4);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export function waterNormals(): THREE.DataTexture {
  const n = 256, h = new Float32Array(n * n), rng = new Rng(9);
  const waves = Array.from({ length: 34 }, () => { const f = rng.int(2, 26), a = rng.range(0, 6.283); return { x: Math.round(Math.cos(a) * f), y: Math.round(Math.sin(a) * f), p: rng.range(0, 6.283), m: 1 / (f + 3) }; });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const w of waves) s += w.m * Math.sin(((x * w.x + y * w.y) / n) * 6.28319 + w.p); h[y * n + x] = s; }
  const d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = h[y * n + ((x + 1) % n)]! - h[y * n + ((x + n - 1) % n)]!, b = h[((y + 1) % n) * n + x]! - h[((y + n - 1) % n) * n + x]!, k = (y * n + x) * 4; d[k] = 128 - a * 420; d[k + 1] = 128 - b * 420; d[k + 2] = 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export async function signAtlas(): Promise<THREE.CanvasTexture> {
  const ml = SIGN_IDS.map((i) => SIGNS[i].ml).join('');
  await Promise.all([document.fonts.load(`700 48px "Anek Malayalam"`, ml), document.fonts.load(`700 48px "Anek Malayalam"`, 'ABCabc'), document.fonts.load(`500 48px "Anek Malayalam"`, ml + 'ABC'), document.fonts.load(`700 48px "Anek Devanagari"`, 'मूवाट्टुपुझा सेंट्रल')]);
  const cv = document.createElement('canvas'); cv.width = ATLAS.width; cv.height = ATLAS.height;
  const g = cv.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t: string, w: number, size: number, weight: number) => { g.font = `${weight} ${size}px ${FONT}`; const m = g.measureText(t).width; if (m > w) g.font = `${weight} ${(size * w) / m}px ${FONT}`; };
  SIGN_IDS.forEach((id, i) => {
    const s: Sign = SIGNS[id], x = (i % ATLAS.cols) * ATLAS.cellW, y = Math.floor(i / ATLAS.cols) * ATLAS.cellH, w = ATLAS.cellW, h = ATLAS.cellH, cx = x + w / 2;
    g.fillStyle = s.bg; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = s.fg; g.strokeStyle = s.fg;
    if (s.hi) { fit(s.ml, w - 40, 40, 700); g.fillText(s.ml, cx, y + 23); fit(s.hi, w - 40, 27, 700); g.fillText(s.hi, cx, y + 61); fit(s.en, w - 40, 34, 700); g.fillText(s.en, cx, y + 107); }
    else if (!s.ml) { fit(s.en, w - 30, 58, 700); g.fillText(s.en, cx, y + h / 2 + 4); if (id.startsWith('led') || id.startsWith('b')) { g.fillStyle = 'rgba(0,0,0,.34)'; for (let k = 0; k < w; k += 5) g.fillRect(x + k, y, 1.4, h); for (let k = 0; k < h; k += 5) g.fillRect(x, y + k, w, 1.4); } }
    else { fit(s.ml, w - 44, 58, 700); g.fillText(s.ml, cx, y + 47); fit(s.en, w - 60, 32, 500); g.fillText(s.en, cx, y + 98); if (!id.startsWith('ad')) { g.globalAlpha = 0.6; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, w - 12, h - 12); } }
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/**
 * Four by two cells. Top: palm frond, soft leaf cluster, banana leaf, plain white for bark.
 * Bottom: narrow leaves, dense glossy crown, blossom, grass blades.
 */
export function foliageAtlas(): THREE.CanvasTexture {
  const q = 512, W = q * 4, H = q * 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!, rng = new Rng(4242), col = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`;
  const cell = (cx: number, cy: number, f: () => void) => { g.save(); g.translate(cx * q, cy * q); g.beginPath(); g.rect(2, 2, q - 4, q - 4); g.clip(); f(); g.restore(); };
  g.lineCap = 'round';
  cell(0, 0, () => {
    // Palm frond along +x, stem at left centre.
    for (let i = 0; i < 74; i++) for (const s of [-1, 1]) { const t = i / 74, x = 14 + t * (q - 60), len = (q * 0.44) * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.78)) ** 0.7, a = 0.95 - t * 0.55 + rng.range(-0.06, 0.06); g.strokeStyle = col(rng.range(68, 92), rng.range(30, 46), rng.range(26, 43)); g.lineWidth = 7 - t * 3; g.beginPath(); g.moveTo(x, q / 2); g.quadraticCurveTo(x + Math.cos(a) * len * 0.6, q / 2 + s * Math.sin(a) * len * 0.62, x + Math.cos(a) * len, q / 2 + s * Math.sin(a) * len); g.stroke(); }
    g.strokeStyle = col(62, 46, 54); g.lineWidth = 8; g.beginPath(); g.moveTo(0, q / 2); g.lineTo(q - 24, q / 2); g.stroke();
  });
  const cluster = (n: number, h: [number, number], sat: [number, number], l0: number, l1: number, a: [number, number], b: [number, number], R = 0.43) => { for (let i = 0; i < n; i++) { const r = Math.sqrt(rng.next()) * q * R, t = rng.range(0, 6.283), x = q / 2 + Math.cos(t) * r, y = q / 2 + Math.sin(t) * r * 0.94; g.save(); g.translate(x, y); g.rotate(rng.range(0, 6.28)); g.fillStyle = col(rng.range(...h), rng.range(...sat), l0 + (1 - r / (q * 0.45)) * 8 + rng.range(0, l1)); g.beginPath(); g.ellipse(0, 0, rng.range(...a), rng.range(...b), 0, 0, 6.3); g.fill(); g.restore(); } };
  cell(1, 0, () => cluster(620, [76, 106], [26, 44], 20, 24, [13, 23], [6, 10]));
  cell(2, 0, () => {
    g.fillStyle = col(88, 52, 44); g.beginPath(); g.moveTo(8, q / 2); g.bezierCurveTo(q * 0.25, q * 0.2, q * 0.75, q * 0.22, q - 14, q / 2); g.bezierCurveTo(q * 0.75, q * 0.78, q * 0.25, q * 0.8, 8, q / 2); g.fill();
    g.lineWidth = 1.5; for (let i = 0; i < 60; i++) for (const s of [-1, 1]) { const x = 20 + (i / 60) * (q - 50); g.strokeStyle = col(88, 48, rng.range(34, 56)); g.beginPath(); g.moveTo(x, q / 2); g.lineTo(x + 26, q / 2 + s * q * 0.34); g.stroke(); }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 13; i++) { const x = rng.range(60, q - 60), s = rng.chance(0.5) ? 1 : -1; g.beginPath(); g.moveTo(x, q / 2 + s * 26); g.lineTo(x + 34, q / 2 + s * q * 0.4); g.lineTo(x + 44, q / 2 + s * q * 0.4); g.fill(); }
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = col(72, 55, 62); g.lineWidth = 9; g.beginPath(); g.moveTo(0, q / 2); g.lineTo(q - 20, q / 2); g.stroke();
  });
  g.fillStyle = '#fff'; g.fillRect(q * 3, 0, q, q);
  cell(0, 1, () => { for (let i = 0; i < 560; i++) { const x = rng.range(30, q - 30), y = rng.range(30, q - 60), a = rng.range(0.5, 2.6), l = rng.range(34, 70); if (Math.hypot(x - q / 2, (y - q / 2) * 0.9) > q * 0.44) continue; g.strokeStyle = col(rng.range(66, 96), rng.range(34, 52), rng.range(28, 52)); g.lineWidth = rng.range(5, 9); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.4, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } });
  cell(1, 1, () => cluster(560, [92, 118], [30, 46], 13, 21, [17, 28], [8, 13], 0.44));
  cell(2, 1, () => { cluster(330, [82, 106], [28, 42], 24, 20, [11, 19], [6, 9], 0.42); for (let i = 0; i < 95; i++) { const r = Math.sqrt(rng.next()) * q * 0.4, t = rng.range(0, 6.283), x = q / 2 + Math.cos(t) * r, y = q / 2 + Math.sin(t) * r; for (let k = 0; k < 5; k++) { g.fillStyle = `hsl(0 0% ${rng.range(86, 100)}%)`; g.beginPath(); g.ellipse(x + Math.cos(k * 1.257) * 9, y + Math.sin(k * 1.257) * 9, 10, 7, k * 1.257, 0, 6.3); g.fill(); } } });
  cell(3, 1, () => { for (let i = 0; i < 150; i++) { const x = rng.range(q * 0.2, q * 0.8), h = rng.range(q * 0.4, q * 0.94), b = (x - q / 2) * 0.55 + rng.range(-50, 50); g.strokeStyle = col(rng.range(66, 92), rng.range(34, 54), rng.range(30, 50)); g.lineWidth = rng.range(5, 9); g.beginPath(); g.moveTo(x, q); g.quadraticCurveTo(x + b * 0.2, q - h * 0.6, x + b, q - h); g.stroke(); } });
  // Bleed leaf colour into transparent texels so mipmaps do not darken at the edges.
  const im = g.getImageData(0, 0, W, H), p = im.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3]! < 8) { p[i] = 86; p[i + 1] = 112; p[i + 2] = 48; p[i + 3] = 1; } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function glowTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,214,150,.62)'); r.addColorStop(0.35, 'rgba(255,196,120,.26)'); r.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
export { noise2 };
