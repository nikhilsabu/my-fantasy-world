import * as THREE from 'three';
import '@fontsource/anek-malayalam/malayalam-700.css';
import '@fontsource/anek-malayalam/latin-700.css';
import '@fontsource/anek-malayalam/malayalam-500.css';
import '@fontsource/anek-malayalam/latin-500.css';
import '@fontsource/anek-devanagari/devanagari-700.css';
import { ATLAS, SIGN_IDS, SIGNS, type Sign } from '../config/signs';
import { fbm, noise2 } from '../utils/noise';
import { Rng } from '../utils/rng';

/** All textures are generated at start-up, so there are no image downloads and no licences to track. */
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
  await Promise.all([document.fonts.load(`700 48px "Anek Malayalam"`, ml), document.fonts.load(`700 48px "Anek Malayalam"`, 'ABCabc'), document.fonts.load(`500 48px "Anek Malayalam"`, ml + 'ABC'), document.fonts.load(`700 48px "Anek Devanagari"`, 'निला')]);
  const cv = document.createElement('canvas'); cv.width = ATLAS.width; cv.height = ATLAS.height;
  const g = cv.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fit = (t: string, w: number, size: number, weight: number) => { g.font = `${weight} ${size}px ${FONT}`; const m = g.measureText(t).width; if (m > w) g.font = `${weight} ${(size * w) / m}px ${FONT}`; };
  SIGN_IDS.forEach((id, i) => {
    const s: Sign = SIGNS[id], x = (i % ATLAS.cols) * ATLAS.cellW, y = Math.floor(i / ATLAS.cols) * ATLAS.cellH, w = ATLAS.cellW, h = ATLAS.cellH, cx = x + w / 2;
    g.fillStyle = s.bg; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = s.fg; g.strokeStyle = s.fg;
    if (s.hi) { fit(s.ml, w - 40, 42, 700); g.fillText(s.ml, cx, y + 28); fit(s.hi, w - 40, 36, 700); g.fillText(s.hi, cx, y + 66); fit(s.en, w - 40, 38, 700); g.fillText(s.en, cx, y + 103); }
    else if (!s.ml) { fit(s.en, w - 30, 58, 700); g.fillText(s.en, cx, y + h / 2 + 4); if (id.startsWith('led') || id.startsWith('b')) { g.fillStyle = 'rgba(0,0,0,.34)'; for (let k = 0; k < w; k += 5) g.fillRect(x + k, y, 1.4, h); for (let k = 0; k < h; k += 5) g.fillRect(x, y + k, w, 1.4); } }
    else { fit(s.ml, w - 44, 58, 700); g.fillText(s.ml, cx, y + 47); fit(s.en, w - 60, 32, 500); g.fillText(s.en, cx, y + 98); if (!id.startsWith('ad')) { g.globalAlpha = 0.6; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, w - 12, h - 12); } }
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Quadrants: palm frond, leaf cluster, banana leaf, plain white for bark. */
export function foliageAtlas(): THREE.CanvasTexture {
  const n = 1024, q = n / 2, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d')!, rng = new Rng(4242);
  const col = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`;
  // Palm frond along +x, stem at left centre.
  g.lineCap = 'round';
  for (let i = 0; i < 74; i++) for (const s of [-1, 1]) {
    const t = i / 74, x = 14 + t * (q - 60), len = (q * 0.44) * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.78)) ** 0.7, a = 0.95 - t * 0.55 + rng.range(-0.06, 0.06);
    g.strokeStyle = col(rng.range(68, 92), rng.range(30, 46), rng.range(26, 43)); g.lineWidth = 7 - t * 3;
    g.beginPath(); g.moveTo(x, q / 2); g.quadraticCurveTo(x + Math.cos(a) * len * 0.6, q / 2 + s * Math.sin(a) * len * 0.62, x + Math.cos(a) * len, q / 2 + s * Math.sin(a) * len); g.stroke();
  }
  g.strokeStyle = col(62, 46, 54); g.lineWidth = 8; g.beginPath(); g.moveTo(0, q / 2); g.lineTo(q - 24, q / 2); g.stroke();
  // Leaf cluster.
  for (let i = 0; i < 620; i++) { const r = Math.sqrt(rng.next()) * q * 0.43, a = rng.range(0, 6.283), x = q * 1.5 + Math.cos(a) * r, y = q / 2 + Math.sin(a) * r * 0.94; g.save(); g.translate(x, y); g.rotate(rng.range(0, 6.28)); g.fillStyle = col(rng.range(76, 106), rng.range(26, 44), 20 + (1 - r / (q * 0.45)) * 8 + rng.range(0, 24)); g.beginPath(); g.ellipse(0, 0, rng.range(13, 23), rng.range(6, 10), 0, 0, 6.3); g.fill(); g.restore(); }
  // Banana leaf.
  g.save(); g.translate(0, q); g.fillStyle = col(88, 52, 44); g.beginPath(); g.moveTo(8, q / 2); g.bezierCurveTo(q * 0.25, q * 0.2, q * 0.75, q * 0.22, q - 14, q / 2); g.bezierCurveTo(q * 0.75, q * 0.78, q * 0.25, q * 0.8, 8, q / 2); g.fill();
  g.lineWidth = 1.5; for (let i = 0; i < 60; i++) for (const s of [-1, 1]) { const x = 20 + (i / 60) * (q - 50); g.strokeStyle = col(88, 48, rng.range(34, 56)); g.beginPath(); g.moveTo(x, q / 2); g.lineTo(x + 26, q / 2 + s * q * 0.34); g.stroke(); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 13; i++) { const x = rng.range(60, q - 60), s = rng.chance(0.5) ? 1 : -1; g.beginPath(); g.moveTo(x, q / 2 + s * 26); g.lineTo(x + 34, q / 2 + s * q * 0.4); g.lineTo(x + 44, q / 2 + s * q * 0.4); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.strokeStyle = col(72, 55, 62); g.lineWidth = 9; g.beginPath(); g.moveTo(0, q / 2); g.lineTo(q - 20, q / 2); g.stroke(); g.restore();
  g.fillStyle = '#fff'; g.fillRect(q, q, q, q);
  // Bleed leaf colour into transparent texels so mipmaps do not darken at the edges.
  const im = g.getImageData(0, 0, n, n), p = im.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3]! < 8) { p[i] = 86; p[i + 1] = 112; p[i + 2] = 48; p[i + 3] = 1; } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function glowTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,214,150,.62)'); r.addColorStop(0.35, 'rgba(255,196,120,.26)'); r.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}
export { noise2 };
