import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { loadGeo, type Geo, type GeoLabel } from './data';
import { toLonLat } from './ground';
import { VIEWS } from './Rig';
import { useGeo } from './store';
import { live, World } from './World';

const CLASS: Record<string, string> = {
  trunk: 'National highway', trunk_link: 'Highway slip road', primary: 'State highway', primary_link: 'Slip road', secondary: 'Main district road', tertiary: 'Town road', unclassified: 'Local road',
  residential: 'Residential street', living_street: 'Narrow lane', service: 'Service road', footway: 'Footpath', path: 'Path', steps: 'Steps', track: 'Track', busway: 'Bus lane',
};
const TOUCH = matchMedia('(pointer: coarse)').matches;
const KINDS: [GeoLabel['kind'], string][] = [['river', 'Rivers'], ['bridge', 'Bridges'], ['junction', 'Junctions'], ['place', 'Places']];

export function App() {
  const [geo, setGeo] = useState<Geo | null>(null), st = useGeo();
  useEffect(() => { loadGeo((progress) => st.set({ progress })).then(setGeo).catch((e: Error) => { console.error(e); st.set({ error: 'The map data did not load. Check your connection and reload the page.' }); }); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (/^(INPUT|SELECT)$/.test((e.target as HTMLElement).tagName)) return; const s = useGeo.getState(), rig = live.session?.rig; if (!rig) return;
      if (e.code === 'KeyF') s.mode === 'walk' ? rig.leaveWalk() : rig.startWalk(); if (e.code === 'KeyL') s.set({ labels: !s.labels }); if (e.code === 'Escape') s.menu ? s.set({ menu: false }) : s.picked ? s.set({ picked: null }) : rig.leaveWalk(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  return <>
    {geo && <Canvas dpr={[1, 1.5]} shadows="percentage" gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.02 }} camera={{ fov: 48, near: 1, far: 45000 }}><World geo={geo} /></Canvas>}
    <div id="geo-labels" aria-hidden="true" />
    {geo && st.ready && <Panel geo={geo} />}
    {(!st.ready || st.error) && <div className="loading" role="status"><h1>Nila City</h1><p>{st.error ?? 'Laying out Muvattupuzha'}</p>{!st.error && <i style={{ transform: `scaleX(${.05 + st.progress * .95})` }} />}</div>}
  </>;
}

function Panel({ geo }: { geo: Geo }) {
  const st = useGeo(), rig = () => live.session!.rig, walk = st.mode === 'walk', { here, picked } = st, [lon, lat] = toLonLat(geo.map, here.x, here.z);
  const go = (l: GeoLabel) => { st.set({ menu: false, picked: null }); rig().visit(l.x, l.z, l.big ? 1500 : l.kind === 'river' ? 520 : l.kind === 'bridge' ? 190 : 330); };
  const names = (k: GeoLabel['kind']) => { const s = new Set<string>(); return geo.map.labels.filter((l) => l.kind === k && !s.has(l.name) && s.add(l.name)).sort((a, b) => a.name.localeCompare(b.name)); };
  const r = picked?.road, osm = r && `https://www.openstreetmap.org/way/${r.id}`;
  return <div className="panel">
    <header className="title"><h1>Nila City</h1><p>Muvattupuzha 2050 <span>The city of three rivers</span></p></header>
    <nav className="views" aria-label="Views">
      {VIEWS.map((v) => <button key={v.id} aria-pressed={st.view === v.id} onClick={() => rig().go(v)}>{v.label}</button>)}
      <button aria-expanded={st.menu} onClick={() => st.set({ menu: !st.menu })}>Go to…</button>
    </nav>
    {st.menu && <section className="goto" aria-label="Go to a place">{KINDS.map(([k, t]) => <div key={k}><h2>{t}</h2><ul>{names(k).map((l) => <li key={l.name}><button onClick={() => go(l)}>{l.name}{l.ml && <span lang="ml">{l.ml}</span>}</button></li>)}</ul></div>)}</section>}
    <div className="side">
      <button className="compass" aria-label="Turn to north" title="Turn to north" onClick={() => rig().north()}><svg viewBox="0 0 40 40" style={{ transform: `rotate(${-here.heading}rad)` }}><path d="M20 4 26 20H14Z" fill="#e8b968" /><path d="M20 36 26 20H14Z" fill="#f1f0eb" opacity=".45" /></svg><b>N</b></button>
      {!walk && <><button aria-label="Zoom in" title="Zoom in" onClick={() => rig().zoom(.6)}>+</button><button aria-label="Zoom out" title="Zoom out" onClick={() => rig().zoom(1.6)}>−</button></>}
    </div>
    {picked && <aside className="card" aria-live="polite"><button className="close" aria-label="Close" onClick={() => st.set({ picked: null })}>×</button>
      {r ? <><h2>{r.n ?? r.m ?? `Unnamed ${CLASS[r.c]?.toLowerCase() ?? 'road'}`}</h2>{r.m && r.n && <p lang="ml">{r.m}</p>}
        <dl><div><dt>Type</dt><dd>{CLASS[r.c] ?? r.c}{r.r && r.r !== 'MDR' ? `, ${r.r}` : ''}</dd></div>{picked.bridge && <div><dt>Structure</dt><dd>{picked.bridge}</dd></div>}<div><dt>Lanes</dt><dd>{r.l}{r.oneway ? ', one way' : ''}</dd></div><div><dt>Width</dt><dd>{r.w.toFixed(1)} m, estimated</dd></div><div><dt>Road level</dt><dd>{picked.y.toFixed(1)} m</dd></div></dl><a href={osm} target="_blank" rel="noreferrer">See it on OpenStreetMap</a></>
        : <><h2>{live.session!.ground.water(picked.x, picked.z) ? 'River' : 'Open ground'}</h2><dl><div><dt>{live.session!.ground.water(picked.x, picked.z) ? 'Water level' : 'Height'}</dt><dd>{(live.session!.ground.water(picked.x, picked.z) ? live.session!.ground.riverLevel(picked.x, picked.z) : picked.y).toFixed(1)} m above sea level</dd></div></dl></>}
    </aside>}
    <footer>
      <div className="here"><b>{here.place?.name}{here.place?.ml && <span lang="ml">{here.place.ml}</span>}</b><p>{here.road ? `${here.road}, ` : ''}{here.height.toFixed(0)} m above sea level</p><p className="fix">{lat.toFixed(5)}° N, {lon.toFixed(5)}° E</p></div>
      <div className="modes">
        <button className="main" onClick={() => walk ? rig().leaveWalk() : rig().startWalk()}>{walk ? 'Back to the air' : 'Walk here'}</button>
        <label><input type="checkbox" checked={st.labels} onChange={(e) => st.set({ labels: e.target.checked })} />Names</label>
        {!walk && <label><input type="checkbox" checked={st.boundary} onChange={(e) => st.set({ boundary: e.target.checked })} />Town limits</label>}
        <p className="keys">{TOUCH ? walk ? 'Drag to look, hold two fingers to walk' : 'Drag to turn, pinch to zoom, tap a road' : walk ? 'Drag to look, W A S D to walk, Shift to run' : 'Drag to turn, scroll to zoom, right-drag to move, click a road'}</p>
      </div>
      <p className="credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> <a href="geo/muvattupuzha/SOURCES.txt" target="_blank">Heights: Copernicus DEM</a></p>
    </footer>
  </div>;
}
