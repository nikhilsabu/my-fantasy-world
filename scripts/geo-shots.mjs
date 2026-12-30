// Takes pictures of the Muvattupuzha geography from fixed places.
//   npm run build && node scripts/geo-shots.mjs [folder] [view,view...]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? 'docs/screenshots/milestone-1', only = process.argv[3]?.split(','), port = process.env.PORT ?? '4180', scale = +(process.env.SCALE ?? 1); mkdirSync(out, { recursive: true });
// orbit: [target x, z, offset east, up, south]. walk: [x, z, yaw]
export const SHOTS = {
  '01-overview': { view: 'overview' }, '02-three-rivers': { view: 'rivers' }, '03-town-bridges': { view: 'bridges' }, '04-nehru-circle': { view: 'circle' }, '05-chalikkadavu': { view: 'chalikkadavu' },
  '06-hills': { orbit: [900, -1500, -900, 330, 900] }, '07-on-the-bridge': { walk: 'Chalikkadavu Bridge' }, '08-street': { walk: 'nearest', at: [-60, 230] }, '09-from-above': { orbit: [0, 0, 0, 7300, 1] },
};
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', port, '--strictPort'], { stdio: 'ignore' });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: scale }); page.setDefaultTimeout(90000);
  const said = new Set(); page.on('console', (m) => { const t = m.text().replace(/^\[.*?\]/, '').slice(0, 900); if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall/.test(t) && !said.has(t)) { said.add(t); console.log(m.type(), t); } }); page.on('pageerror', (e) => console.log('pageerror', e.message));
  for (let i = 0; ; i++) { try { await page.goto(`http://localhost:${port}/geography.html`); break; } catch (e) { if (i > 40) throw e; await page.waitForTimeout(150); } }
  await page.waitForSelector('.panel');
  for (const [name, s] of Object.entries(SHOTS)) {
    if (only && !only.some((o) => name.includes(o))) continue; const t = Date.now();
    await page.evaluate((s) => {
      const { live, useGeo } = window.__geo, { rig, ground } = live.session, V = rig.cam.position.constructor; rig.leaveWalk(); useGeo.getState().set({ picked: null });
      if (s.view) { const b = [...document.querySelectorAll('.views button')]; rig.calm = true; b[{ overview: 0, rivers: 1, bridges: 2, circle: 3, chalikkadavu: 4 }[s.view]].click(); }
      else if (s.orbit) { const [x, z, a, b, c] = s.orbit; rig.fly(new V(x, ground.terrain(x, z), z), new V(a, b, c), true); useGeo.getState().set({ view: '' }); }
      else if (s.walk.endsWith?.('Bridge')) { const r = ground.roads().find((r) => r.n === s.walk), i = 3 * Math.floor(r.p.length / 12), [a, b] = [r.p[i] / 100, r.p[i + 1] / 100], [c, d] = [r.p[i + 3] / 100, r.p[i + 4] / 100]; rig.startWalk({ x: a, z: b, yaw: Math.atan2(c - a, d - b) }); }
      else if (s.at) { rig.controls.target.set(s.at[0], 0, s.at[1]); rig.startWalk(); } else rig.startWalk({ x: s.walk[0], z: s.walk[1], yaw: s.walk[2] });
      live.session.settled = false;
    }, s);
    await page.waitForTimeout(400); await page.waitForFunction(() => window.__geo.live.session.settled); await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${name}.jpg`, quality: 90, type: 'jpeg' });
    console.log(name, `${((Date.now() - t) / 1000).toFixed(1)}s`, JSON.stringify(await page.evaluate(() => { const i = window.__geo.live.session.renderer.info.render; return { calls: i.calls, triangles: i.triangles }; })));
  }
} finally { await browser.close(); server.kill(); }
