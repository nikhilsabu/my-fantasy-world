// Pictures of the town from fixed places, at the "high" detail level.
//   npm run build && npm run preview -- --port 4173 &   then   node scripts/town-shots.mjs [folder] [name,name...]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? 'docs/screenshots/milestone-2', only = process.argv[3]?.split(','), url = process.env.NILA_URL ?? 'http://localhost:4173', scale = +(process.env.SCALE ?? 1), quality = process.env.QUALITY ?? 'high'; mkdirSync(out, { recursive: true });
// orbit: [target x, z, offset east, up, south]. mark: a landmark, with `card`, `air` (metres) or on foot. at: nearest road.
const SHOTS = {
  '01-town': { orbit: [250, 250, -330, 420, 900] }, '02-nehru-circle': { orbit: [-4, -7, -95, 88, 118] }, '03-holy-magi': { mark: 'Holy Magi Forane Church', card: 1 }, '04-temple': { mark: 'Sree Kumara Bhajana Devaswom Temple', air: 46 },
  '05-mosque': { mark: 'Central Mahal Juma Masjid', air: 60 }, '06-old-bridge': { orbit: [-90, 161, 75, 1, -32] }, '07-shop-street': { at: [30, 40] }, '08-homes': { at: [-600, 1200] }, '09-school': { mark: 'Nirmala Higher Secondary School' },
  '10-river-groves': { orbit: [-1650, 1700, -160, 90, 160] }, '11-homes-and-trees': { orbit: [1300, 900, -120, 60, 120] }, '12-way-to-the-bus-stand': { mark: 'KSRTC Bus Stand', way: 1 }, '13-overview': { orbit: [150, 150, 900, 3900, 4700] }, '14-only-mapped': { orbit: [1300, 900, -120, 60, 120], mapped: 1 },
  '15-paddy': { land: 21 }, '16-pineapple': { land: 22 },
};
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: scale }); page.setDefaultTimeout(180000); page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 500)));
  await page.goto(`${url}/geography.html?quality=${quality}`); await page.waitForSelector('.panel');
  for (const [name, s] of Object.entries(SHOTS)) {
    if (only && !only.some((o) => name.includes(o))) continue;
    await page.evaluate((s) => {
      const { live, useGeo } = window.__geo, { rig, ground, town } = live.session, V = rig.cam.position.constructor; rig.calm = true; rig.leaveWalk(); useGeo.getState().set({ picked: null, route: null, view: '', estimated: !s.mapped, labels: !!s.way || !!s.card });
      const click = (q, t) => [...document.querySelectorAll(q)].find((b) => b.textContent === t).click();
      if (s.orbit) { const [x, z, a, b, c] = s.orbit; rig.fly(new V(x, Math.max(ground.terrain(x, z), 9), z), new V(a, b, c), true); }
      else if (s.at) { rig.controls.target.set(s.at[0], 0, s.at[1]); rig.startWalk(); }
      else if (s.land) { let best = null; for (let x = -2700; x < 2700; x += 25) for (let z = -2700; z < 2700; z += 25) { let n = 0; for (const [a, b] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22], [44, 0], [0, 44], [-44, 0], [0, -44]]) n += town.landAt(x + a, z + b) === s.land; if (!best || n > best.n) best = { n, x, z }; } rig.startWalk({ x: best.x, z: best.z, yaw: 0 }); rig.walker.pitch = -.12; }
      else { const l = town.landmarks.find((q) => q.name === s.mark), b = town.buildings[l.b]; if (s.card || s.way) { click('.views button', 'Go to…'); setTimeout(() => { click('.goto button', s.mark); if (s.way) setTimeout(() => click('.acts button', 'Navigate'), 300); }, 100); } else { const face = window.__geo.facade(b); s.air ? rig.visit(l.x, l.z, s.air, face) : rig.explore(l, face); } }
      live.session.settled = false;
    }, s);
    await page.waitForTimeout(1500); await page.waitForFunction(() => window.__geo.live.session.settled); await page.waitForTimeout(900); await page.screenshot({ path: `${out}/${name}.jpg`, quality: 88, type: 'jpeg' });
    console.log(name, JSON.stringify(await page.evaluate(() => { const i = window.__geo.live.session.renderer.info.render; return { calls: i.calls, triangles: i.triangles }; })));
  }
} finally { await browser.close(); }
