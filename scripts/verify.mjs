// Plays the built game in Chromium and checks that it works.
//   npm run build && npm run verify            all checks
//   npm run verify -- arrivals|walk|controls|character   one group (with NILA_URL set, groups can run side by side)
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
          let t = 0; const limit = Math.hypot(x - p.x, z - p.z) / 2 * 2.4 + 2;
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
      const r = await page.evaluate(() => { const { player: p, session: s } = window.__nila, x = p.x, z = p.z, y = p.y; let free = 0; for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) { p.x = x; p.y = y; p.z = z; window.T.hold([c], 1.3); if (Math.hypot(p.x - x, p.z - z) > 1) free++; } return { free, y, under: s.physics.ray({ x, y: y + 0.5, z }, { x: 0, y: -1, z: 0 }, 5) - 0.5, moved: Math.hypot(x - 0, 0) }; });
      check(`arrive on foot: ${t.name}`, r.free >= 2 && Math.abs(r.under) < 0.12, `free directions ${r.free}/4, gap under feet ${r.under.toFixed(2)} m`);
    }
  }

  if (group('walk')) {
    await arrive(-72, -8, [-60, -8]);
    const s = await page.evaluate(() => window.T.walk([[-46, -8], [-42, -28], [-24, -28], [-21, 5], [-9, 5], [4, 5], [18, 5], [30, 5], [37, 8], [37, 116], [34, 116], [34, 99], [34, 97.8], [54, 97.8]]));
    check('walk from the road, through Muvattupuzha Central, onto platform 1 and up the footbridge', s.reached === s.of, JSON.stringify(s));
    await arrive(-9, 24, [2.5, 30]);
    const up = await page.evaluate(() => window.T.walk([[-4, 30], [2.5, 30], [2.5, 16], [4, 5], [18, 5]]));
    check('step-free ramp leads into the station hall', up.reached === up.of && up.heights[2] - up.heights[1] > 0.8, JSON.stringify(up));
    const road = await page.evaluate(() => {
      const { edges } = window.__nila.session.plan.roads, line = edges.filter((e) => e.name === 'Muvattupuzha Avenue').flatMap((e) => e.pts.map((p, i) => { const q = e.pts[i + 1] ?? p, o = e.pts[i - 1] ?? p, dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1; return [p.x - dz / l * 4.5, p.z + dx / l * 4.5]; })).filter((p) => p[1] > 700 && p[1] < 1020).sort((a, b) => a[1] - b[1]);
      return line.filter((p, i) => i % 3 === 0);
    });
    await arrive(road[0][0], road[0][1], road[1]);
    const r = await page.evaluate((road) => window.T.walk(road.slice(1)), road);
    check('walk across the Muvattupuzha Avenue river bridge', r.reached === r.of && Math.max(...r.heights) > 7, `${r.reached}/${r.of} points, highest ${Math.max(...r.heights)} m, lowest ${Math.min(...r.heights)} m`);
    // From the back path to the river walk, then over the arched footbridge to the south bank.
    await arrive(-660, 838, [-628, 860]); await page.waitForFunction(() => window.__nila.chunks.queue === 0, null, { timeout: 60000 });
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
  if (group('character')) {
    await arrive(-85, -11, [-15, 10]);
    // Feet: a foot that carries the body must stay where it is, and no foot may go below the floor. Walking has a flat phase,
    // so only that is measured; in a run the toe joint rolls over the ball of the foot, which allows a little movement.
    const feet = await page.evaluate(() => {
      const n = window.__nila, p = n.player, key = (t, c) => window.dispatchEvent(new KeyboardEvent(t, { code: c })), out = {};
      const x0 = p.x, z0 = p.z, y0 = p.y;
      for (const [name, codes, settle] of [['walk', ['KeyW'], 1.2], ['run', ['KeyW', 'ShiftLeft'], 0.65], ['sprint', ['KeyW', 'ShiftLeft'], 2.4]]) {
        n.teleport(-85, -11, [-15, 10]); window.T.sim(1); p.yaw = Math.PI; codes.forEach((c) => key('keydown', c)); window.T.sim(settle);
        const slides = []; let low = 9, last = null, speed = 0;
        for (let i = 0; i < 45; i++) {
          window.T.sim(1 / 60); speed = p.speed; const now = ['l', 'r'].map((s) => ({ toe: n.walker.bone(`ball_${s}`), heel: n.walker.bone(`foot_${s}`) }));
          now.forEach((f, k) => { const floor = p.y + 1 - n.session.physics.ray({ x: f.toe.x, y: p.y + 1, z: f.toe.z }, { x: 0, y: -1, z: 0 }, 3), h = f.toe.y - floor; low = Math.min(low, h); const up = f.heel.y - floor; f.flat = h < 0.036 && (name !== 'walk' || up < 0.1); if (last?.[k].flat && f.flat) slides.push(Math.hypot(f.toe.x - last[k].x, f.toe.z - last[k].z) * 60); f.h = h; f.x = f.toe.x; f.z = f.toe.z; }); last = now;
        }
        codes.forEach((c) => key('keyup', c)); slides.sort((a, b) => a - b); out[name] = { speed: +speed.toFixed(2), slide: +(slides[Math.floor(slides.length / 2)] ?? 9).toFixed(2), contacts: slides.length, low: +low.toFixed(3) };
      }
      p.x = x0; p.z = z0; p.y = y0; return out;
    });
    for (const [n, f] of Object.entries(feet)) check(`feet stay planted: ${n}`, f.contacts > 3 && f.slide < f.speed * 0.06 && f.low > -0.005, `${f.speed} m/s, planted foot moves ${f.slide} m/s, lowest toe joint ${f.low} m above the floor`);
    const act = await page.evaluate(async () => {
      const n = window.__nila, p = n.player, a = n.rig.actions, tap = (c) => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: c })); }, top = () => Object.entries(n.walker.debug.weights).sort((x, y) => y[1] - x[1])[0][0], out = {};
      const close = async (test, f, r) => { n.teleport(-85, -11, [-15, 10]); window.T.sim(0.5); const L = []; n.session.physics.eachBox((x, y, z, w, h, d, yaw) => { if (test(w, h, d)) L.push([x, y, z, yaw, Math.hypot(x - p.x, z - p.z), h]); }); L.sort((x, y) => x[4] - y[4]); const b = L[0], S = Math.sin(b[3]), C = Math.cos(b[3]); p.x = b[0] + S * f - C * r; p.z = b[2] + C * f + S * r; p.y = b[1] - b[5] + 0.1; p.yaw = Math.atan2(b[0] - p.x, b[2] - p.z); window.T.sim(0.5); return b; };
      n.teleport(-85, -11, [-15, 10]); window.T.sim(1); tap('Digit1'); window.T.sim(1); out.look = top(); window.T.sim(6); tap('Digit2'); window.T.sim(1); out.talk = n.walker.share.talk; tap('Digit3'); window.T.sim(1.2); out.phone = n.walker.share.phone; tap('Digit3'); window.T.sim(0.5);
      const e = 0.02; let b = await close((w, h, d) => Math.abs(h - 0.25) < e && w > 0.8 && w < 1.1 && d > 0.23 && d < 0.3, 1, 0.2); out.benchPrompt = n.game.getState().prompt; tap('KeyE'); window.T.sim(4.5); out.sit = [a.phase, top()]; const hips = n.walker.bone('pelvis'); out.seat = +(hips.y - (b[1] + b[5])).toFixed(2); out.over = +Math.hypot(hips.x - b[0], hips.z - b[2]).toFixed(2); tap('KeyE'); window.T.sim(2.5); out.stood = a.phase;
      b = await close((w, h, d) => Math.abs(w - 0.65) < e && Math.abs(h - 0.85) < e && Math.abs(d - 1.3) < e, 0.3, 1.3); tap('KeyE'); window.T.sim(5); out.auto = [a.phase, top()]; const s = n.walker.bone('pelvis'); out.inside = +Math.hypot(s.x - b[0], s.z - b[2]).toFixed(2); tap('KeyE'); window.T.sim(1); out.leaving = top(); window.T.sim(2); out.out = a.phase; const x = p.x, z = p.z; window.T.hold(['KeyS'], 1); out.free = Math.hypot(p.x - x, p.z - z) > 1; return out;
    });
    check('1, 2 and 3 look around, talk and use the phone', act.look === 'look' && act.talk > 0.9 && act.phone > 0.9);
    check('E sits on a bench and stands up again', act.benchPrompt === 'Sit down' && act.sit.join() === 'on,sit' && act.stood === null && act.seat > 0.02 && act.seat < 0.2 && act.over < 0.5, JSON.stringify([act.sit, `hips ${act.seat} m above the seat`]));
    check('E gets into an auto and out again', act.auto.join() === 'on,drive' && act.inside < 0.35 && act.leaving === 'exit' && act.out === null && act.free, JSON.stringify([act.auto, `hips ${act.inside} m from its middle`]));
    // The camera, turned all the way round at each place, must never be inside a solid box or a trunk, nor have one between it and the player.
    const cam = await page.evaluate(async () => {
      const n = window.__nila, p = n.player, ph = n.session.physics, R = { frames: 0, inside: 0, blocked: 0, far: [], high: [] };
      for (const t of n.session.teleports.filter((_, i) => i % 3 === 0)) {
        n.teleport(t.x, t.z, t.look); n.rig.update(n.camera, 1 / 60); while (!window.T.solid()) await new Promise((r) => setTimeout(r, 60)); window.T.sim(1);
        const boxes = []; ph.boxesNear({ x: p.x, y: p.y + 1.5, z: p.z }, 12, (b) => boxes.push(b));
        const near = boxes.map((b) => [Math.hypot(b.x - p.x, b.z - p.z), b]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (near) { p.yaw = Math.atan2(p.x - near.x, p.z - near.z) + Math.PI; window.T.hold(['KeyW'], 1.5); }
        for (let i = 0; i < 120; i++) { p.yaw += Math.PI / 60; p.pitch = -0.35 + 0.4 * Math.sin(i / 9); window.T.sim(1 / 60); const c = n.camera.position, h = { x: p.x, y: p.y + 1.62, z: p.z }, d = { x: c.x - h.x, y: c.y - h.y, z: c.z - h.z }, l = Math.hypot(d.x, d.y, d.z); R.frames++; R.far.push(l); R.high.push(c.y - p.y); for (const b of boxes) { const S = Math.sin(b.yaw), C = Math.cos(b.yaw), dx = c.x - b.x, dz = c.z - b.z; if (Math.abs(dx * C - dz * S) < b.w && Math.abs(c.y - b.y) < b.h && Math.abs(dx * S + dz * C) < b.d) { R.inside++; break; } } }
      }
      R.far.sort((a, b) => a - b); R.high.sort((a, b) => a - b); return { frames: R.frames, inside: R.inside, shortest: +R.far[0].toFixed(2), usual: +R.far[R.far.length >> 1].toFixed(2) };
    });
    check('the camera never enters a wall, pillar, tree or vehicle', cam.inside === 0 && cam.usual > 3.5 && cam.usual < 5, JSON.stringify(cam));
    const stay = await page.evaluate(() => { const n = window.__nila, p = n.player, x = p.x, z = p.z; n.game.getState().set({ view: 'fly' }); window.T.hold(['KeyW', 'ShiftLeft'], 1.5); const c = n.camera.position, r = [Math.hypot(p.x - x, p.z - z), Math.hypot(c.x - x, c.z - z)]; n.game.getState().set({ view: 'third' }); window.T.sim(0.5); return r; });
    check('the character stays where it is while the camera flies off', stay[0] < 0.1 && stay[1] > 50, stay.map((v) => v.toFixed(1)).join(' m and ') + ' m');
    const st = (k) => page.evaluate((k) => window.__nila.game.getState()[k], k); await page.keyboard.press('v'); await page.waitForTimeout(400); const cv = await st('view'), hud = await page.locator('.minimap').count(); await page.mouse.wheel(0, -400); await page.evaluate(() => window.T.sim(2)); const lens = await page.evaluate(() => window.__nila.camera.fov); await page.keyboard.press('v');
    check('V opens the cinematic camera, without the display, and scroll changes the lens', cv === 'cinema' && hud === 0 && lens < 40 && (await st('view')) !== 'cinema', `lens ${lens.toFixed(0)}°`);
    await page.keyboard.press('h'); await page.waitForTimeout(100); const hid = await page.locator('.minimap').count(); await page.keyboard.press('h'); await page.waitForTimeout(100); check('H hides and shows the display', hid === 0 && (await page.locator('.minimap').count()) === 1);
  }
  check('no errors in the browser console', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
  mkdirSync('artifacts', { recursive: true }); await page.screenshot({ path: `artifacts/verify-${only ?? 'all'}.png` });
} catch (e) { check('script completed', false, e.message); } finally { await browser.close(); server?.kill(); }
const bad = results.filter((r) => !r).length;
console.log(`${results.length - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
