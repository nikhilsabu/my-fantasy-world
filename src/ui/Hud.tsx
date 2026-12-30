import { useEffect, useRef, useState } from 'react';
import { player, teleport } from '../cameras/PlayerRig';
import { MAP_LABELS, DISTRICTS, METRO_STATIONS, RAIL_STATIONS, SITES } from '../config/masterplan';
import { QUALITY, type Quality, WORLD } from '../config/world';
import { resume } from '../core/input';
import { nearestRoad, type Session } from '../core/session';
import { isAirView, useGame, VIEW_LABEL, WEATHERS } from '../stores/game';

const clock = (h: number) => { const m = Math.floor((h % 24) * 60), H = Math.floor(m / 60); return `${((H + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };
const viewer = () => (isAirView(player.view) ? [player.camX, player.camZ] : [player.x, player.z]) as [number, number];

export function Hud({ map }: { map: HTMLCanvasElement }) {
  const g = useGame(), d = DISTRICTS.find((q) => q.id === g.district)!;
  if (g.hudHidden || g.view === 'cinema') return <div className="hud" aria-live="off">{g.toast && <div className="toast" role="status" key={g.toast}>{g.toast}</div>}</div>;
  return (
    <div className="hud" aria-live="off">
      <Compass />
      <div className="place"><p className="place-ml" lang="ml">{d.ml}</p><p className="place-en">{d.name}</p>{g.road && <p className="place-road">{g.road}</p>}</div>
      <div className="sky"><b>{clock(g.hour)}</b><span>{WEATHERS.find((w) => w.id === g.weather)!.label}</span></div>
      <Minimap map={map} />
      {g.showFps && <PerformancePanel />}
      <div className="hint"><span>{VIEW_LABEL[g.view]}</span><span><kbd>C</kbd> camera</span><span><kbd>F</kbd> fly</span><span><kbd>M</kbd> map</span><span><kbd>G</kbd> go to</span><span><kbd>T</kbd> time</span><span><kbd>R</kbd> weather</span><span><kbd>Esc</kbd> pause</span></div>
      {g.prompt && !g.paused && <p className="prompt" role="status"><kbd>E</kbd> {g.prompt}</p>}
      {g.toast && <div className="toast" role="status" key={g.toast}>{g.toast}</div>}
    </div>
  );
}

/** Hidden until P is pressed or it is switched on in the pause menu. */
function PerformancePanel() {
  const { stats: s, quality } = useGame(), n = (v: number) => v.toLocaleString('en-IN');
  const rows: [string, string][] = [['Draw calls', n(s.calls)], ['Visible triangles', n(s.tris)], ['Active chunks', s.queue ? `${s.units}, ${s.queue} loading` : `${s.units}`], ['Loaded buildings', n(s.buildings)], ['Active instances', n(s.instances)], ['Textures', n(s.textures)], ['Resolution scale', `${s.scale.toFixed(2)}x`], ...(s.heapMB ? [['Script memory', `${n(s.heapMB)} MB`] as [string, string]] : [])];
  return <section className="perf" aria-label="Performance"><header><b>{s.fps}</b> FPS <i>{QUALITY[quality].label}</i></header><dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>;
}

function useLoop(fn: () => void, ms: number) { const f = useRef(fn); f.current = fn; useEffect(() => { let id = 0, last = 0; const tick = (t: number) => { if (t - last >= ms) { last = t; f.current(); } id = requestAnimationFrame(tick); }; id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id); }, [ms]); }

function Compass() {
  const strip = useRef<HTMLDivElement>(null), marks = ['N', '', 'NE', '', 'E', '', 'SE', '', 'S', '', 'SW', '', 'W', '', 'NW', ''];
  // Yaw 0 looks south (+z) and grows toward east.
  useLoop(() => { const deg = ((180 - (player.yaw * 180) / Math.PI) % 360 + 360) % 360; if (strip.current) strip.current.style.transform = `translateX(${-(deg + 360) * 2}px)`; }, 33);
  return <div className="compass" aria-hidden="true"><div className="compass-strip" ref={strip}>{[0, 1, 2].flatMap((k) => marks.map((m, i) => <i key={`${k}-${i}`} className={m.length === 1 ? 'major' : m ? 'mid' : ''} style={{ left: (k * 360 + i * 22.5) * 2 }}>{m}</i>))}</div><u /></div>;
}

function Minimap({ map }: { map: HTMLCanvasElement }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLoop(() => {
    const c = ref.current; if (!c) return; const g = c.getContext('2d')!, S = c.width, [x, z] = viewer(), span = player.view === 'fly' ? 1100 : 520, k = map.width / WORLD.size;
    g.fillStyle = '#26352a'; g.fillRect(0, 0, S, S); g.save(); g.translate(S / 2, S / 2); g.rotate(player.yaw - Math.PI); const s = S / span / k; g.scale(s, s); g.drawImage(map, -(x + WORLD.half) * k, -(z + WORLD.half) * k); g.restore();
    g.fillStyle = '#fff8e2'; g.strokeStyle = '#17251c'; g.lineWidth = 3; g.beginPath(); g.moveTo(S / 2, S / 2 - 13); g.lineTo(S / 2 + 9, S / 2 + 10); g.lineTo(S / 2, S / 2 + 5); g.lineTo(S / 2 - 9, S / 2 + 10); g.closePath(); g.stroke(); g.fill();
  }, 50);
  return <div className="minimap"><canvas ref={ref} width={336} height={336} aria-label="Minimap" role="img" /></div>;
}

const go = (s: Session, x: number, z: number, look?: readonly [number, number]) => { void s; const g = useGame.getState(); if (isAirView(g.view)) g.set({ view: g.walkView }); teleport(x, z, look); resume(); };

/** The full city map: the top-down view, and a way to travel. */
export function CityMap({ map, session }: { map: HTMLCanvasElement; session: Session }) {
  const ref = useRef<HTMLCanvasElement>(null), [px, pz] = viewer(), pct = (v: number) => `${((v + WORLD.half) / WORLD.size) * 100}%`;
  useEffect(() => { ref.current!.getContext('2d')!.drawImage(map, 0, 0); }, [map]);
  return (
    <div className="overlay map-overlay" role="dialog" aria-label="City map">
      <div className="map-sheet" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * WORLD.size - WORLD.half, z = ((e.clientY - r.top) / r.height) * WORLD.size - WORLD.half, n = nearestRoad(session.plan, x, z, true); if (n) go(session, n.x - n.dz * n.half, n.z + n.dx * n.half, [n.x + n.dx * 40, n.z + n.dz * 40]); }}>
        <canvas ref={ref} width={map.width} height={map.height} />
        {session.teleports.map((t) => { const [name, x, z] = MAP_LABELS[t.id]!; return <button key={t.id} className="map-name" style={{ left: pct(x), top: pct(z) }} title={t.name} onClick={(e) => { e.stopPropagation(); go(session, t.x, t.z, t.look); }}>{name}</button>; })}
        {RAIL_STATIONS.map((s) => <i key={s.id} className="map-stop rail" title={s.en} style={{ left: pct(s.x), top: pct(s.z) }} />)}{METRO_STATIONS.map((s) => <i key={s.en} className="map-stop metro" title={`${s.en} metro, planned`} style={{ left: pct(s.x), top: pct(s.z) }} />)}
        <i className="map-you" style={{ left: pct(px), top: pct(pz), rotate: `${Math.PI - player.yaw}rad` }} />
      </div>
      <p className="map-key"><span className="k-nh">Highway</span><span className="k-rail">Railway</span><span className="k-metro">Metro corridor</span><span>Click a road or a district to go there. <kbd>M</kbd> closes the map.</span></p>
    </div>
  );
}

export function TeleportMenu({ session }: { session: Session }) {
  const first = useRef<HTMLButtonElement>(null); useEffect(() => first.current?.focus(), []);
  const marks = SITES.filter((s) => s.landmark);
  return (
    <div className="overlay" role="dialog" aria-label="Go to a district">
      <div className="goto"><h2>Go to</h2>
        <ul>{session.teleports.map((t, i) => <li key={t.id}><button ref={i ? undefined : first} onClick={() => go(session, t.x, t.z, t.look)}><span>{t.name}</span><span lang="ml">{t.ml}</span></button></li>)}</ul>
        <h3>Landmarks</h3>
        <ul className="marks">{marks.map((s) => <li key={s.id}><button onClick={() => { const x = (s.rect[0] + s.rect[2]) / 2, z = (s.rect[1] + s.rect[3]) / 2, f = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[s.face]!, n = nearestRoad(session.plan, x + f[0]! * (s.rect[2] - s.rect[0]) * 0.55, z + f[1]! * (s.rect[3] - s.rect[1]) * 0.55, true); if (n) { const q = Math.sign((x - n.x) * -n.dz + (z - n.z) * n.dx) || 1; go(session, n.x - n.dz * n.half * q, n.z + n.dx * n.half * q, [x, z]); } }}>{s.name}</button></li>)}</ul>
      </div>
    </div>
  );
}

export function PauseMenu() {
  const g = useGame(), [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  return (
    <div className="overlay" role="dialog" aria-label="Paused">
      <div className="pause">
        <h2>Paused</h2>
        <button className="primary" autoFocus onClick={resume}>Continue</button>
        <button onClick={() => g.set({ paused: false, teleportOpen: true })}>Go to a district</button>
        <button onClick={() => g.set({ paused: false, mapOpen: true })}>City map</button>
        <fieldset><legend>Graphics</legend><div className="seg">{(Object.keys(QUALITY) as Quality[]).map((q) => <button key={q} aria-pressed={g.quality === q} onClick={() => g.set({ quality: q })}>{QUALITY[q].label}</button>)}</div></fieldset>
        <label className="row"><span>Mouse sensitivity</span><input type="range" min="0.3" max="2.5" step="0.1" value={g.sensitivity} onChange={(e) => g.set({ sensitivity: +e.target.value })} /></label>
        <label className="row"><span>Time passes on its own</span><input type="checkbox" checked={g.runClock} onChange={(e) => g.set({ runClock: e.target.checked })} /></label>
        <label className="row"><span>Camera moves with each step</span><input type="checkbox" checked={g.stepMotion} onChange={(e) => g.set({ stepMotion: e.target.checked })} /></label>
        <label className="row"><span>Show performance panel</span><input type="checkbox" checked={g.showFps} onChange={(e) => g.set({ showFps: e.target.checked })} /></label>
        <label className="row"><span>Full screen</span><input type="checkbox" checked={full} onChange={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => g.say('Full screen is not available here')); }} /></label>
        <Controls />
      </div>
    </div>
  );
}
export function Controls() {
  const rows = [['W A S D', 'Move'], ['Mouse', 'Look'], ['Shift', 'Run, then sprint, or fly faster'], ['Space', 'Jump, or rise when flying'], ['E', 'Sit on a bench, or get into an auto'], ['1 2 3', 'Look around, talk, use the phone'], ['Q', 'Descend when flying'], ['C', 'First person, third person, drone'], ['Scroll', 'Camera distance'], ['X', 'Camera to the other shoulder'], ['F', 'Free camera'], ['V', 'Cinematic camera'], ['H', 'Hide or show the display'], ['M', 'City map'], ['G', 'Go to a district'], ['T', 'Change time'], ['R', 'Change weather'], ['P', 'Performance panel']];
  return <dl className="controls">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
