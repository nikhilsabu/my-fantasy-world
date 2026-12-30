import { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { facade } from './architecture';
import { loadGeo, type Geo, type GeoLabel } from './data';
import { toLonLat } from './ground';
import { VIEWS } from './Rig';
import { QUALITY, useGeo, type Quality } from './store';
import { loadTown, type Building, type Kind, type Landmark, type Town } from './town';
import { live, World } from './World';

const CLASS: Record<string, string> = {
  trunk: 'National highway', trunk_link: 'Highway slip road', primary: 'State highway', primary_link: 'Slip road', secondary: 'Main district road', tertiary: 'Town road', unclassified: 'Local road',
  residential: 'Residential street', living_street: 'Narrow lane', service: 'Service road', footway: 'Footpath', path: 'Path', steps: 'Steps', track: 'Track', busway: 'Bus lane',
};
const TOUCH = matchMedia('(pointer: coarse)').matches;
const KINDS: [GeoLabel['kind'], string][] = [['river', 'Rivers'], ['bridge', 'Bridges'], ['junction', 'Junctions'], ['place', 'Places']];

export function App() {
  const [data, setData] = useState<{ geo: Geo; town: Town } | null>(null), st = useGeo();
  useEffect(() => { let n = 0; const tick = () => st.set({ progress: ++n / 7 }); Promise.all([loadGeo(tick), loadTown(tick)]).then(([geo, town]) => setData({ geo, town })).catch((e: Error) => { console.error(e); st.set({ error: 'The map data did not load. Check your connection and reload the page.' }); }); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (/^(INPUT|SELECT)$/.test((e.target as HTMLElement).tagName)) return; const s = useGeo.getState(), rig = live.session?.rig; if (!rig) return;
      if (e.code === 'KeyF') s.mode === 'walk' ? rig.leaveWalk() : rig.startWalk(); if (e.code === 'KeyL') s.set({ labels: !s.labels }); if (e.code === 'Escape') s.menu ? s.set({ menu: false }) : s.picked ? s.set({ picked: null }) : rig.leaveWalk(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  return <>
    {data && <Canvas dpr={1} shadows="percentage" gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.02 }} camera={{ fov: 48, near: 1, far: 45000 }}><World {...data} /></Canvas>}
    <div id="geo-labels" aria-hidden="true" />
    {data && st.ready && <Panel {...data} />}
    {(!st.ready || st.error) && <div className="loading" role="status"><h1>Nila City</h1><p>{st.error ?? 'Laying out Muvattupuzha'}</p>{!st.error && <i style={{ transform: `scaleX(${.05 + st.progress * .95})` }} />}</div>}
  </>;
}

const KIND: Record<Kind, string> = { house: 'House', shops: 'Shops', flats: 'Flats', hotel: 'Hotel or hostel', hospital: 'Hospital or clinic', school: 'School or college', civic: 'Public building or office', hall: 'Hall or theatre', shed: 'Workshop or store', station: 'Bus station', market: 'Market', church: 'Church', temple: 'Temple', mosque: 'Mosque', monument: 'Monument' };
const GROUPS: [Landmark['kind'], string][] = [['worship', 'Places of worship'], ['transport', 'Bus stands'], ['civic', 'Public buildings'], ['care', 'Hospitals'], ['learning', 'Schools and colleges'], ['trade', 'Shopping and cinema'], ['open', 'Parks and stadium']];
const osmLink = (id: string) => { const m = /^([gwn])(\d+)$/.exec(id); return m ? `https://www.openstreetmap.org/${m[1] === 'n' ? 'node' : 'way'}/${m[2]}` : null; };
/** Stands in front of the landmark, or shows the way there from where the visitor is. */
function visit(l: Landmark, town: Town) { live.session!.rig.explore(l, l.b === undefined ? undefined : facade(town.buildings[l.b])); }
function navigate(l: Landmark) {
  const s = live.session!, st = useGeo.getState(), walk = st.mode === 'walk', from: [number, number] = walk ? [s.rig.walker.x, s.rig.walker.z] : [-4, -7], r = s.routes.find(from, [l.x, l.z]); if (!r) return;
  s.marks.route(r.points); st.set({ route: { to: l.name, from: walk ? 'where you stand' : 'Nehru Circle', length: r.length } }); if (!walk) s.rig.visit((from[0] + l.x) / 2, (from[1] + l.z) / 2, Math.max(260, Math.hypot(from[0] - l.x, from[1] - l.z) * .95));
}
function BuildingCard({ b, l, town }: { b?: Building; l?: Landmark; town: Town }) {
  const names = b?.signs ?? [], first = names[0], link = osmLink(l?.osm ?? b?.osm ?? ''), rest = names.filter((n) => n !== first || (l && n[0] !== l.name)).filter((n) => !l || n !== first).slice(0, 8), title = l?.name ?? (first ? first[0] || first[1] : b!.sure === 2 ? 'Estimated home' : KIND[b!.kind]), ml = l ? l.ml : first?.[0] ? first[1] : '';
  return <><h2>{title}</h2>{ml && <p lang="ml">{ml}</p>}{l && <p className="about">{l.text}</p>}
    {b && <dl><div><dt>Type</dt><dd>{KIND[b.kind]}</dd></div><div><dt>Outline</dt><dd>{b.sure === 0 ? 'from the map' : b.sure === 1 ? 'estimated, the place is on the map' : 'estimated, not on the map'}</dd></div>{!['church', 'temple', 'mosque', 'monument'].includes(b.kind) && <div><dt>Floors</dt><dd>{b.floors}, {b.floorsKnown ? 'from the map' : 'estimated'}</dd></div>}</dl>}
    {!l && rest.length > 0 && <><h3>Also here</h3><ul className="also">{rest.map((n, i) => <li key={i}>{n[0] || <span lang="ml">{n[1]}</span>}</li>)}</ul></>}
    <p className="note">{b ? 'The look of the building is our own design, not a copy of the real one.' : 'The map marks this place without a building.'}</p>
    {l && <div className="acts"><button onClick={() => visit(l, town)}>Explore</button><button onClick={() => navigate(l)}>Navigate</button></div>}
    {link && <a href={link} target="_blank" rel="noreferrer">See it on OpenStreetMap</a>}{l?.source && <a href={l.source} target="_blank" rel="noreferrer">Where this text comes from</a>}</>;
}

function Panel({ geo, town }: { geo: Geo; town: Town }) {
  const st = useGeo(), rig = () => live.session!.rig, walk = st.mode === 'walk', { here, picked } = st, [lon, lat] = toLonLat(geo.map, here.x, here.z);
  const go = (l: GeoLabel) => { st.set({ menu: false, picked: null }); rig().visit(l.x, l.z, l.big ? 1500 : l.kind === 'river' ? 520 : l.kind === 'bridge' ? 190 : 330); };
  const show = (l: Landmark) => { const b = l.b === undefined ? undefined : town.buildings[l.b], wide = b ? Math.max(48, Math.hypot(b.box[2] - b.box[0], b.box[3] - b.box[1]) * 2.1) : 110; st.set({ menu: false }); rig().visit(l.x, l.z, wide, b && facade(b)); st.set({ picked: { building: b, landmark: l, x: l.x, y: l.y, z: l.z } }); };
  const names = (k: GeoLabel['kind']) => { const s = new Set<string>(); return geo.map.labels.filter((l) => l.kind === k && !s.has(l.name) && s.add(l.name)).sort((a, b) => a.name.localeCompare(b.name)); };
  const r = picked?.road, osm = r && `https://www.openstreetmap.org/way/${r.id}`;
  return <div className="panel">
    <header className="title"><h1>Nila City</h1><p>Muvattupuzha 2050 <span>The city of three rivers</span></p></header>
    <nav className="views" aria-label="Views">
      {VIEWS.map((v) => <button key={v.id} aria-pressed={st.view === v.id} onClick={() => rig().go(v)}>{v.label}</button>)}
      <button aria-expanded={st.menu} onClick={() => st.set({ menu: !st.menu })}>Go to…</button>
    </nav>
    {st.menu && <section className="goto" aria-label="Go to a place"><div className="wide"><h2>Landmarks</h2><div>{GROUPS.map(([k, t]) => <div key={k}><h3>{t}</h3><ul>{town.landmarks.filter((l) => l.kind === k).map((l) => <li key={l.name}><button onClick={() => show(l)}>{l.name}</button></li>)}</ul></div>)}</div></div>{KINDS.map(([k, t]) => <div key={k}><h2>{t}</h2><ul>{names(k).map((l) => <li key={l.name}><button onClick={() => go(l)}>{l.name}{l.ml && <span lang="ml">{l.ml}</span>}</button></li>)}</ul></div>)}</section>}
    <div className="side">
      <button className="compass" aria-label="Turn to north" title="Turn to north" onClick={() => rig().north()}><svg viewBox="0 0 40 40" style={{ transform: `rotate(${-here.heading}rad)` }}><path d="M20 4 26 20H14Z" fill="#e8b968" /><path d="M20 36 26 20H14Z" fill="#f1f0eb" opacity=".45" /></svg><b>N</b></button>
      {!walk && <><button aria-label="Zoom in" title="Zoom in" onClick={() => rig().zoom(.6)}>+</button><button aria-label="Zoom out" title="Zoom out" onClick={() => rig().zoom(1.6)}>−</button></>}
    </div>
    {picked && <aside className="card" aria-live="polite"><button className="close" aria-label="Close" onClick={() => st.set({ picked: null })}>×</button>
      {picked.building || picked.landmark ? <BuildingCard b={picked.building} l={picked.landmark} town={town} /> : r ? <><h2>{r.n ?? r.m ?? `Unnamed ${CLASS[r.c]?.toLowerCase() ?? 'road'}`}</h2>{r.m && r.n && <p lang="ml">{r.m}</p>}
        <dl><div><dt>Type</dt><dd>{CLASS[r.c] ?? r.c}{r.r && r.r !== 'MDR' ? `, ${r.r}` : ''}</dd></div>{picked.bridge && <div><dt>Structure</dt><dd>{picked.bridge}</dd></div>}<div><dt>Lanes</dt><dd>{r.l}{r.oneway ? ', one way' : ''}</dd></div><div><dt>Width</dt><dd>{r.w.toFixed(1)} m, estimated</dd></div><div><dt>Road level</dt><dd>{picked.y.toFixed(1)} m</dd></div></dl><a href={osm} target="_blank" rel="noreferrer">See it on OpenStreetMap</a></>
        : <><h2>{live.session!.ground.water(picked.x, picked.z) ? 'River' : 'Open ground'}</h2><dl><div><dt>{live.session!.ground.water(picked.x, picked.z) ? 'Water level' : 'Height'}</dt><dd>{(live.session!.ground.water(picked.x, picked.z) ? live.session!.ground.riverLevel(picked.x, picked.z) : picked.y).toFixed(1)} m above sea level</dd></div></dl></>}
    </aside>}
    {st.route && <div className="way" role="status"><p>{st.route.length < 1000 ? `${Math.round(st.route.length / 10) * 10} m` : `${(st.route.length / 1000).toFixed(1)} km`} along the roads to <b>{st.route.to}</b> from {st.route.from}</p><button onClick={() => st.set({ route: null })}>Clear route</button></div>}
    <footer>
      <div className="here"><b>{here.place?.name}{here.place?.ml && <span lang="ml">{here.place.ml}</span>}</b><p>{here.road ? `${here.road}, ` : ''}{here.height.toFixed(0)} m above sea level</p><p className="fix">{lat.toFixed(5)}° N, {lon.toFixed(5)}° E</p></div>
      <div className="modes">
        <button className="main" onClick={() => walk ? rig().leaveWalk() : rig().startWalk()}>{walk ? 'Back to the air' : 'Walk here'}</button>
        <label><input type="checkbox" checked={st.labels} onChange={(e) => st.set({ labels: e.target.checked })} />Names</label>
        {!walk && <label><input type="checkbox" checked={st.boundary} onChange={(e) => st.set({ boundary: e.target.checked })} />Town limits</label>}
        <label title="Homes along streets where the map has no buildings yet"><input type="checkbox" checked={st.estimated} onChange={(e) => st.set({ estimated: e.target.checked, picked: null })} />Estimated homes</label>
        <label>Detail<select value={st.auto ? 'auto' : st.quality} onChange={(e) => { const v = e.target.value; v === 'auto' ? st.set({ auto: true }) : st.set({ auto: false, quality: v as Quality }); }}><option value="auto">Automatic{st.auto ? `, ${st.quality}` : ''}</option>{(Object.keys(QUALITY) as Quality[]).map((q) => <option key={q} value={q}>{q[0].toUpperCase() + q.slice(1)}</option>)}</select></label><span className="fps">{st.fps} frames per second</span>
        <p className="keys">{TOUCH ? walk ? 'Drag to look, hold two fingers to walk' : 'Drag to turn, pinch to zoom, tap a building or road' : walk ? 'Drag to look, W A S D to walk, Shift to run' : 'Drag to turn, scroll to zoom, right-drag to move, click a building or road'}</p>
      </div>
      <p className="credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> <a href="geo/muvattupuzha/SOURCES.txt" target="_blank">Heights: Copernicus DEM</a></p>
    </footer>
  </div>;
}
