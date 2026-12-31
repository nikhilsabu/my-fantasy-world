import * as THREE from 'three';
import { Rng } from './random';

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
