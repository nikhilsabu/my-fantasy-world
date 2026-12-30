// Plays the built game in Chromium and checks that it works.
//   npm run build && npm run verify            all checks
//   npm run verify -- arrivals|walk|controls   one group (with NILA_URL set, groups can run side by side)
// Movement is simulated at a fixed 60 steps a second, so results do not depend on the frame rate.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.error('This check needs Playwright: npm i --no-save playwright && npx playwright install chromium'); process.exit(2); }

// NILA_URL points at a preview server that is already running. Otherwise the script starts one.
const only = process.argv[2], url = process.env.NILA_URL ?? 'http://localhost:4173/';
const server = process.env.NILA_URL ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4173', '--strictPort'], { stdio: ['ignore', 'ignore', 'inherit'] });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const results = [], errors = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : `  (${detail})`}`); };
const group = (id) => !only || only === id;

try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  page.setDefaultTimeout(8000);
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('nila-settings', JSON.stringify({ quality: 'low', runClock: false })));
  for (let i = 0; ; i++) { try { await page.goto(url); break; } catch (e) { if (i > 40) throw e; await page.waitForTimeout(150); } }
  await page.waitForFunction(() => window.__nila?.game.getState().phase === 'ready', null, { timeout: 60000 });
  await page.getByRole('button', { name: 'Walk into the city' }).click();
  check('loads and starts from the title screen', await page.evaluate(() => window.__nila.game.getState().phase === 'playing'));

  await page.evaluate(() => {
    const n = window.__nila, key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code }));
    window.T = {
      sim(sec) { for (let i = 0; i < sec * 60; i++) { n.session.physics.step(1 / 60); n.rig.update(n.camera, 1 / 60); } },
      hold(codes, sec) { codes.forEach((c) => key('keydown', c)); this.sim(sec); codes.forEach((c) => key('keyup', c)); this.sim(0.3); },
      solid: () => n.chunks.solidAt(n.player.x, n.player.z),
      // Walks through way points as a person would. Returns how many were reached and the height profile.
      async walk(points) {
        const heights = [], p = n.player; let reached = 0;
        key('keydown', 'KeyW');
        for (const [x, z] of points) {
          let t = 0; const limit = Math.hypot(x - p.x, z - p.z) / 3.4 * 1.6 + 2;
          while (Math.hypot(x - p.x, z - p.z) > 0.6 && t < limit) {
            if (!this.solid()) { await new Promise((r) => setTimeout(r, 60)); continue; }
            p.yaw = Math.atan2(x - p.x, z - p.z); this.sim(1 / 60); t += 1 / 60;
          }
          if (t >= limit) break;
          reached++; heights.push(+p.y.toFixed(2));
        }
        key('keyup', 'KeyW'); this.sim(0.2);
        return { reached, of: points.length, heights, at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)) };
      },
    };
  });
  const arrive = async (x, z, look) => { await page.evaluate(([x, z, look]) => { const n = window.__nila; n.game.getState().set({ view: 'third' }); n.teleport(x, z, look); }, [x, z, look]); await page.waitForTimeout(80); await page.waitForFunction(() => window.T.solid(), null, { timeout: 30000 }); await page.evaluate(() => window.T.sim(1.5)); };

  if (group('arrivals')) {
    for (const t of await page.evaluate(() => window.__nila.session.teleports)) {
      await arrive(t.x, t.z, t.look);
      const r = await page.evaluate(() => { const { player: p, session: s } = window.__nila, x = p.x, z = p.z, y = p.y; let free = 0; for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) { p.x = x; p.y = y; p.z = z; window.T.hold([c], 0.7); if (Math.hypot(p.x - x, p.z - z) > 1) free++; } return { free, y, under: s.physics.ray({ x, y: y + 0.5, z }, { x: 0, y: -1, z: 0 }, 5) - 0.5, moved: Math.hypot(x - 0, 0) }; });
      check(`arrive on foot: ${t.name}`, r.free >= 2 && Math.abs(r.under) < 0.12, `free directions ${r.free}/4, gap under feet ${r.under.toFixed(2)} m`);
    }
  }

  if (group('walk')) {
    await arrive(-72, -8, [-60, -8]);
    const s = await page.evaluate(() => window.T.walk([[-46, -8], [-42, -28], [-24, -28], [-21, 5], [-9, 5], [4, 5], [18, 5], [30, 5], [37, 8], [37, 116], [34, 116], [34, 99], [34, 97.8], [54, 97.8]]));
    check('walk from the road, through Nila Central, onto platform 1 and up the footbridge', s.reached === s.of, JSON.stringify(s));
    await arrive(-9, 24, [2.5, 30]);
    const up = await page.evaluate(() => window.T.walk([[-4, 30], [2.5, 30], [2.5, 16], [4, 5], [18, 5]]));
    check('step-free ramp leads into the station hall', up.reached === up.of && up.heights[2] - up.heights[1] > 0.8, JSON.stringify(up));
    const road = await page.evaluate(() => {
      const { edges } = window.__nila.session.plan.roads, line = edges.filter((e) => e.name === 'Nila Avenue').flatMap((e) => e.pts.map((p, i) => { const q = e.pts[i + 1] ?? p, o = e.pts[i - 1] ?? p, dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1; return [p.x - dz / l * 4.5, p.z + dx / l * 4.5]; })).filter((p) => p[1] > 700 && p[1] < 1020).sort((a, b) => a[1] - b[1]);
      return line.filter((p, i) => i % 3 === 0);
    });
    await arrive(road[0][0], road[0][1], road[1]);
    const r = await page.evaluate((road) => window.T.walk(road.slice(1)), road);
    check('walk across the Nila Avenue river bridge', r.reached === r.of && Math.max(...r.heights) > 7, `${r.reached}/${r.of} points, highest ${Math.max(...r.heights)} m, lowest ${Math.min(...r.heights)} m`);
    // From the back path to the river walk, then over the arched footbridge to the south bank.
    await arrive(-660, 838, [-628, 860]);
    const f = await page.evaluate(async () => {
      const n = window.__nila; const deck = []; n.session.physics.eachBox((x, y, z, w, h, d) => { if (Math.abs(x + 628) < 0.01 && Math.abs(w - 1.8) < 0.01) deck.push([z, y + h]); });
      deck.sort((a, b) => a[0] - b[0]); if (deck.length < 10) return { reached: 0, of: 1, heights: [0], boxes: deck.length };
      const z0 = deck[0][0], z1 = deck[deck.length - 1][0], line = [[-628, z0 - 5]]; for (let i = 1; i <= 12; i++) line.push([-628, z0 + ((z1 - z0) * i) / 12]); line.push([-628, z1 + 5]);
      n.teleport(-640, z0 - 6, [-628, z0]); n.rig.update(n.camera, 1 / 60); while (!window.T.solid()) await new Promise((r) => setTimeout(r, 60)); window.T.sim(1);
      return window.T.walk(line);
    });
    check('walk along the promenade and over the footbridge to the far bank', f.reached === f.of && Math.max(...f.heights) > 7.5, JSON.stringify(f));
    const w = await page.evaluate(async () => {
      const n = window.__nila, lots = n.session.plan.lots.filter((l) => l.style === 'market' && l.district === 'commercial').slice(0, 400).filter((_, i) => i % 50 === 0), out = [];
      for (const l of lots) {
        const f = [Math.sin(l.yaw), Math.cos(l.yaw)]; n.teleport(l.x + f[0] * (l.d / 2 + 3), l.z + f[1] * (l.d / 2 + 3), [l.x, l.z]);
        n.rig.update(n.camera, 1 / 60); while (!window.T.solid()) await new Promise((r) => setTimeout(r, 60));
        window.T.hold(['KeyW', 'ShiftLeft'], 2.5); out.push(Math.hypot(n.player.x - l.x, n.player.z - l.z) > l.d / 2 - 3);
      }
      return out;
    });
    check('running at shop fronts does not pass through them', w.every(Boolean), `${w.filter(Boolean).length}/${w.length} held`);
  }

  if (group('controls')) {
    const st = (k) => page.evaluate((k) => window.__nila.game.getState()[k], k), press = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(60); };
    const views = []; for (let i = 0; i < 3; i++) { await press('c'); views.push(await st('view')); }
    check('C cycles first person, third person and drone', new Set(views).size === 3, views.join(', '));
    const walkView = await st('view'); await press('f'); const fly = await st('view'); await press('f');
    check('F toggles the free camera', fly === 'fly' && (await st('view')) !== 'fly', `${walkView} > ${fly} > ${await st('view')}`);
    const h = await st('hour'); await press('t'); check('T changes the time', (await st('hour')) !== h, `${h} > ${await st('hour')}`);
    const w = await st('weather'); await press('r'); check('R changes the weather', (await st('weather')) !== w, `${w} > ${await st('weather')}`);
    await press('m'); check('M opens the map with all 18 districts', (await page.locator('.map-name').count()) === 18); await press('m');
    await press('g'); check('G opens the district list', (await page.locator('.goto li').count()) >= 18);
    await page.getByRole('button', { name: /International Airport/ }).first().click(); await page.waitForTimeout(400);
    check('choosing a district travels there', await page.evaluate(() => window.__nila.player.z < -1200)); 
    await press('Escape'); check('Esc pauses', await page.getByRole('heading', { name: 'Paused' }).isVisible()); await press('Escape'); check('Esc resumes', !(await st('paused')));
    await arrive(-85, -11, [-15, 10]);
    const j = await page.evaluate(() => { const p = window.__nila.player, y = p.y; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); let top = y; for (let i = 0; i < 40; i++) { window.T.sim(1 / 60); top = Math.max(top, p.y); if (i === 4) window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); } window.T.sim(1); return [top - y, p.y - y]; });
    check('Space jumps and lands', j[0] > 0.5 && Math.abs(j[1]) < 0.1, `up ${j[0].toFixed(2)} m`);
    const sp = await page.evaluate(() => { const p = window.__nila.player, run = (c) => { const x = p.x, z = p.z; window.T.hold(c, 1); return Math.hypot(p.x - x, p.z - z); }; p.yaw = Math.PI; const a = run(['KeyW']); p.yaw = 0; return [a, run(['KeyW', 'ShiftLeft'])]; });
    check('Shift sprints', sp[1] > sp[0] * 1.6, `${sp.map((v) => v.toFixed(1)).join(' m, then ')} m`);
    // Switching quality rebuilds the world; the old one must be freed.
    const settle = () => page.waitForFunction(() => window.__nila.chunks.queue === 0 && window.__nila.chunks.loaded > 24, null, { timeout: 60000 }), mem = () => page.evaluate(() => ({ g: window.__nila.gl.info.memory.geometries, t: window.__nila.gl.info.memory.textures, c: window.__nila.session.physics.colliderCount }));
    await settle(); const m0 = await mem();
    for (const q of ['medium', 'low', 'medium', 'low']) { await page.evaluate((q) => window.__nila.game.getState().set({ quality: q }), q); await page.waitForTimeout(700); }
    await settle(); await page.waitForTimeout(600); const m1 = await mem();
    check('changing graphics quality frees the old world', m1.g <= m0.g * 1.1 && m1.t <= m0.t + 2 && m1.c <= m0.c * 1.1, `geometries ${m0.g} > ${m1.g}, textures ${m0.t} > ${m1.t}, colliders ${m0.c} > ${m1.c}`);
  }
  check('no errors in the browser console', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
  mkdirSync('artifacts', { recursive: true }); await page.screenshot({ path: `artifacts/verify-${only ?? 'all'}.png` });
} catch (e) { check('script completed', false, e.message); } finally { await browser.close(); server?.kill(); }
const bad = results.filter((r) => !r).length;
console.log(`${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
