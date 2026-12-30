// Measures scene cost per graphics setting in the built game. Usage: npm run measure -- low [first place] [number of places]
// Draw calls, triangles and memory are the same on any machine. Frame rate is only meaningful with a real GPU:
//   HEADED=1 npm run measure -- low      opens a real window and uses the graphics card.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const q = process.argv[2] ?? 'low', headed = !!process.env.HEADED;
const browser = await chromium.launch(headed ? { headless: false } : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript((q) => localStorage.setItem('nila-settings', JSON.stringify({ quality: q, runClock: false })), q);
const t0 = Date.now(); await page.goto(process.env.NILA_URL ?? 'http://localhost:4173/');
await page.waitForFunction(() => window.__nila?.game.getState().phase === 'ready', null, { timeout: 90000 });
const load = Date.now() - t0;
await page.evaluate(() => window.__nila.game.getState().set({ phase: 'playing' }));
const renderer = await page.evaluate(() => { const g = window.__nila.gl.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
const rows = [];
for (const s of [['Station Road, on foot', 'railway'], ['City centre, on foot', 'commercial'], ['Village, on foot', 'village'], ['Flying at 120 m over the centre', null]].slice(+(process.argv[3] ?? 0), +(process.argv[3] ?? 0) + +(process.argv[4] ?? 4))) {
  await page.evaluate((id) => { const n = window.__nila; if (id) { const t = n.session.teleports.find((t) => t.id === id); n.game.getState().set({ view: 'third' }); n.teleport(t.x, t.z, t.look); } else n.rig.pose(-300, 128, -100, 1.2, -0.35); }, s[1]);
  await page.waitForTimeout(400); await page.waitForFunction(() => window.__nila.chunks.queue === 0, null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(headed ? 5000 : 1200);
  rows.push({ place: s[0], ...(await page.evaluate(() => { const { fps, calls, tris, units, geometries, heapMB } = window.__nila.game.getState().stats; return { fps, calls, tris, units, geometries, heapMB }; })) });
}
const bytes = await page.evaluate(() => { let b = 0; const seen = new Set(); window.__nila.scene.traverse((o) => { if (!o.geometry || seen.has(o.geometry)) return; seen.add(o.geometry); for (const a of Object.values(o.geometry.attributes)) b += a.array.byteLength; b += o.geometry.index?.array.byteLength ?? 0; if (o.instanceMatrix) b += o.instanceMatrix.array.byteLength; }); return Math.round(b / 1048576); });
console.log(`${q}: ready in ${(load / 1000).toFixed(1)} s, geometry ${bytes} MB, renderer ${renderer}`); console.table(rows);
await browser.close();
