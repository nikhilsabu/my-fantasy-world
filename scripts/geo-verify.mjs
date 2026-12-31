// Uses the Muvattupuzha geography page the way a visitor does, and reports what works.
//   npm run build && node scripts/geo-verify.mjs [folder for pictures]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? 'artifacts/geo', port = process.env.PORT ?? '4181'; mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', port, '--strictPort'], { stdio: 'ignore' });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const check = (name, ok, note = '') => { if (!ok) bad++; console.log(ok ? 'pass' : 'FAIL', name, note); };
const wrong = [];
async function open(options, path = '') {
  const c = await browser.newContext(options), page = await c.newPage(); page.setDefaultTimeout(60000);
  page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); }); page.on('pageerror', (e) => wrong.push(e.message)); page.on('response', (r) => { if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); });
  for (let i = 0; ; i++) { try { await page.goto(`http://localhost:${port}/${path}`); break; } catch (e) { if (i > 60) throw e; await page.waitForTimeout(150); } }
  await page.waitForSelector('.panel'); await page.evaluate(() => { window.S = () => window.__geo.live.session; window.U = () => window.__geo.useGeo.getState(); }); return page;
}
const settle = async (p) => { await p.waitForTimeout(300); await p.waitForFunction(() => !S().rig.flight && S().settled); await p.waitForTimeout(300); };
async function oldLinks() {
  const p = await open({ viewport: { width: 480, height: 320 } }, 'geography.html?quality=low');
  check('old /geography.html link opens the main page and keeps its options', new URL(p.url()).pathname === '/' && new URL(p.url()).search === '?quality=low', p.url()); await p.context().close();
}
async function desktop() {
  const p = await open({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  for (const v of ['Whole town', 'Three rivers', 'Town bridges', 'Nehru Circle', 'Chalikkadavu']) { await p.click(`.views >> text="${v}"`); await settle(p); check(`view: ${v}`, await p.getAttribute(`.views >> text="${v}"`, 'aria-pressed') === 'true'); }
  await p.click('.views >> text="Nehru Circle"'); await settle(p); const at = await p.evaluate(() => { const { rig, ground } = S(), r = ground.roads().find((q) => q.ring), v = rig.cam.position.clone().set(r.p[3] / 100, r.p[5] / 100, r.p[4] / 100).project(rig.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); await p.mouse.click(...at); await p.waitForSelector('.card'); const card = await p.innerText('.card'); check('click on a road shows its card', /OpenStreetMap/.test(card), card.replace(/\n+/g, ' | ').slice(0, 120));
  await p.keyboard.press('Escape'); check('Escape closes the card', !(await p.$('.card')));
  await p.click('text="Go to…"'); await p.click('.goto >> text="Murikkallu Bridge"'); await settle(p); await p.waitForFunction(() => /Murikkallu/.test(U().here.road), null, { timeout: 9000 }).catch(() => {}); check('Go to: Murikkallu Bridge', (await p.innerText('.here')).includes('Murikkallu'), (await p.innerText('.here')).replace(/\n+/g, ' | ')); await p.screenshot({ path: `${out}/murikkallu.jpg`, type: 'jpeg', quality: 85 });
  const before = await p.evaluate(() => S().rig.cam.position.length()); await p.click('[aria-label="Zoom in"]'); await settle(p); check('zoom button moves the camera', Math.abs(await p.evaluate(() => S().rig.cam.position.length()) - before) > 5);
  await p.uncheck('text="Names"'); await p.waitForTimeout(300); check('Names can be hidden', await p.evaluate(() => { const l = document.getElementById('geo-labels'); return l.hidden || [...l.children].every((c) => getComputedStyle(c).visibility === 'hidden'); }));
  // Walk over every river bridge with the W key held. Time is stepped by hand, because this machine draws slowly.
  for (const way of ['154315054', '154317171', '284833205', '284833216', '288154048', '800316564']) {
    const r = await p.evaluate((way) => {
      const { rig, ground, geo } = S(), b = geo.map.bridges.find((q) => q.way === way), road = geo.map.roads.find((q) => q.id === way), pt = (i) => [road.p[i * 3] / 100, road.p[i * 3 + 1] / 100], on = [...road.f].flatMap((f, i) => +f & 1 ? [i] : []), from = on[0], to = on[on.length - 1], a = pt(from), z = pt(to); let next = from + 1, wet = 0, low = 99, fell = 0;
      rig.startWalk({ x: a[0], z: a[1], yaw: 0 }); document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
      for (let t = 0; t < 4000 && Math.hypot(rig.walker.x - z[0], rig.walker.z - z[1]) > 2; t++) { const [x, y] = pt(next); if (Math.hypot(x - rig.walker.x, y - rig.walker.z) < 1.5 && next < to) next++; const q = pt(next), last = rig.walker.y; rig.walker.yaw = Math.atan2(q[0] - rig.walker.x, q[1] - rig.walker.z); rig.update(.05); fell = Math.max(fell, Math.abs(rig.walker.y - last)); if (ground.water(rig.walker.x, rig.walker.z)) { wet++; low = Math.min(low, rig.walker.y - ground.riverLevel(rig.walker.x, rig.walker.z)); } }
      const reached = Math.hypot(rig.walker.x - z[0], rig.walker.z - z[1]) < 2.5, y0 = rig.walker.y;
      // and walk sideways into the parapet from the middle
      const m = pt(Math.floor((from + to) / 2)), n = pt(Math.floor((from + to) / 2) + 1); rig.startWalk({ x: m[0], z: m[1], yaw: Math.atan2(n[0] - m[0], n[1] - m[1]) + Math.PI / 2 }); const h = rig.walker.y; for (let t = 0; t < 200; t++) rig.update(.05); const held = Math.abs(rig.walker.y - h) < 1;
      document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true })); return { name: b.name, reached, wet, low: +low.toFixed(1), step: +fell.toFixed(2), held };
    }, way); check(`walk across ${r.name}`, r.reached && r.wet > 5 && r.step < .3 && r.held, JSON.stringify(r));
  }
  await p.click('text="Back to the air"'); check('back to the air', await p.evaluate(() => U().mode) === 'orbit');
  // The town: cards, landmarks, route, estimated homes, walls that stop the walker, detail levels
  const town = await p.evaluate(() => { const { town } = S(); return { mapped: town.buildings.filter((b) => b.sure === 0).length, all: town.buildings.length, marks: town.landmarks.map((l) => l.name) }; }); check('buildings are loaded', town.mapped > 2500 && town.marks.length > 30, JSON.stringify({ ...town, marks: town.marks.length }));
  for (const name of ['Holy Magi Forane Church', 'Velloorkunnam Mahadeva Temple', 'KSRTC Bus Stand', 'Municipal Stadium']) { await p.click('text="Go to…"'); await p.click(`.goto >> text="${name}"`); await settle(p); check(`landmark card: ${name}`, (await p.innerText('.card h2')) === name && !!(await p.$('.card a[href*="openstreetmap.org"]')) && (name.includes('Stadium') || await p.evaluate(() => !!S().scene.getObjectByName('chosen')))); await p.screenshot({ path: `${out}/${name.replace(/\W+/g, '-').toLowerCase()}.jpg`, type: 'jpeg', quality: 85 }); }
  await p.click('text="Go to…"'); await p.click('.goto >> text="K M George Memorial Municipal Town Hall"'); await settle(p);
  { const at = await p.evaluate(() => { const c = S().camera, { town } = S(), l = town.landmarks.find((q) => /Town Hall/.test(q.name)), b = town.buildings[l.b], v = c.position.clone().set(b.x, b.top, b.z).project(c), r = document.querySelector('canvas').getBoundingClientRect(); return [(v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height]; }); await p.keyboard.press('Escape'); await p.mouse.click(...at); await p.waitForTimeout(600); check('clicking a building opens its card', /Town Hall/.test(await p.innerText('.card h2').catch(() => ''))); }
  await p.click('.card >> text="Navigate"'); await settle(p); check('Navigate draws the way', await p.evaluate(() => !!S().scene.getObjectByName('route')) && /along the roads/.test(await p.innerText('.way'))); await p.screenshot({ path: `${out}/route.jpg`, type: 'jpeg', quality: 85 }); await p.click('text="Clear route"'); await p.waitForTimeout(300); check('the way can be cleared', !(await p.$('.way')) && await p.evaluate(() => !S().scene.getObjectByName('route')));
  await p.click('.card >> text="Explore"'); await p.waitForTimeout(500); check('Explore stands in front, on foot, outside', await p.evaluate(() => { const { rig, town } = S(), w = rig.walker; return U().mode === 'walk' && !town.at(w.x, w.z) && Math.hypot(w.x + 69, w.z - 34) < 90; }));
  { const r = await p.evaluate(() => { const { rig, town } = S(), bad = []; let n = 0; for (const b of town.buildings) { if (b.id % 37 || b.kind === 'monument') continue; const [x0, z0, x1, z1] = b.box, R = Math.hypot(x1 - x0, z1 - z0) / 2 + 2, a = b.id, x = b.x + Math.cos(a) * R, z = b.z + Math.sin(a) * R; if (town.at(x, z, .5) || S().ground.water(x, z)) continue; n++; rig.startWalk({ x, z, yaw: Math.atan2(b.x - x, b.z - z) }); for (let t = 0; t < 160; t++) { rig.walkStep(.05, 1, 0, true); if (town.at(rig.walker.x, rig.walker.z)) { bad.push(b.osm || b.id); break; } } } return { n, bad }; }); check('walls stop the walker', r.n > 80 && !r.bad.length, JSON.stringify(r)); }
  await p.click('text="Back to the air"'); const drawn = () => p.evaluate(() => S().buildings.shown()); const full = await drawn(); await p.uncheck('text="Estimated homes"'); await settle(p); const less = await drawn(); check('Estimated homes can be hidden', less < full - 2000, `${full} to ${less}`); await p.check('text="Estimated homes"'); await settle(p); check('and shown again', await drawn() === full);
  for (const q of ['low', 'medium', 'high', 'ultra', 'auto']) { await p.selectOption('.modes select', q); await settle(p); check(`detail: ${q}`, await p.evaluate((q) => q === 'auto' ? U().auto : U().quality === q && !U().auto, q)); }
  // From straight above, with the camera, so that check.py can draw the raw map over it
  for (const [n, x, z, h] of [['town', 0, 120, 900], ['confluence', 600, 300, 1500]]) {
    await p.evaluate(([x, z, h]) => { const { rig } = S(), V = rig.cam.position.constructor; window.__geo.useGeo.getState().set({ labels: false, boundary: false }); rig.fly(new V(x, 10, z), new V(0, h, 1), true); S().settled = false; }, [x, z, h]); await settle(p); await p.addStyleTag({ content: '.panel{display:none}' });
    writeFileSync(`${out}/${n}.json`, JSON.stringify(await p.evaluate(() => { const c = S().camera; c.updateMatrixWorld(); return { matrix: c.projectionMatrix.clone().multiply(c.matrixWorldInverse).elements, river: 7 }; }))); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90 });
  }
}
async function small(name, options) {
  const p = await open({ ...options, hasTouch: true }); await settle(p); await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 85 });
  const r = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth <= innerWidth, small: [...document.querySelectorAll('.panel button')].filter((b) => b.getBoundingClientRect().height < 32).map((b) => b.textContent) })); check(`${name}: nothing wider than the screen`, r.wide); check(`${name}: buttons are large enough to tap`, !r.small.length, r.small.join());
  await p.tap('text="Go to…"'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}-menu.jpg`, type: 'jpeg', quality: 85 }); await p.tap('.goto >> text="ITR Junction"'); await settle(p); await p.tap('text="Walk here"'); await p.waitForTimeout(500); check(`${name}: walk mode opens`, await p.evaluate(() => U().mode) === 'walk'); await p.screenshot({ path: `${out}/${name}-walk.jpg`, type: 'jpeg', quality: 85 });
}
try {
  // The old link first and alone: drawing in software, four pages at once are too slow to load. LINKS=1 stops after it.
  const done = await Promise.allSettled([oldLinks()]); if (!process.env.LINKS) done.push(...await Promise.allSettled([desktop(), small('phone', { viewport: { width: 390, height: 844 } }), small('tablet', { viewport: { width: 820, height: 1180 } })]));
  for (const d of done) if (d.status === 'rejected') check('finished', false, String(d.reason).slice(0, 400)); check('no console errors', !wrong.length, wrong.slice(0, 3).join(' '));
} finally { await browser.close(); server.kill(); }
process.exit(bad ? 1 : 0);
