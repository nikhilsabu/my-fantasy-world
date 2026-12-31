import { Canvas } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { QUALITY } from '../config/world';
import { GameWorld } from '../core/GameWorld';
import { resume } from '../core/input';
import { startSession, type Session } from '../core/session';
import { useGame } from '../stores/game';
import { CityMap, Controls, Hud, PauseMenu, TeleportMenu } from './Hud';
import { drawMap } from './mapCanvas';

export function App() {
  const g = useGame(), [session, setSession] = useState<Session | null>(null), [vh, setVh] = useState(window.innerHeight);
  useEffect(() => {
    if (!document.createElement('canvas').getContext('webgl2')) { g.set({ phase: 'error', error: 'Muvattupuzha City needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload.' }); return; }
    startSession().then(setSession, (e: Error) => useGame.getState().set({ phase: 'error', error: e.message }));
    const r = () => setVh(window.innerHeight); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const map = useMemo(() => (session ? drawMap(session.plan) : null), [session]);
  const q = QUALITY[g.quality], top = Math.min(q.maxDpr, window.devicePixelRatio || 1, q.maxHeight / vh), dpr = Math.max(Math.min(q.minDpr, top), q.minDpr + (top - q.minDpr) * g.adaptive);
  return (
    <>
      {session && <Canvas dpr={Math.round(dpr * 20) / 20} gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.CustomToneMapping }} camera={{ fov: 62, near: 0.22, far: 11000 }} frameloop="always"><GameWorld session={session} /></Canvas>}
      {g.phase === 'playing' && map && session && <>{!g.mapOpen && <Hud map={map} />}{g.paused && <PauseMenu />}{g.mapOpen && <CityMap map={map} session={session} />}{g.teleportOpen && <TeleportMenu session={session} />}</>}
      {(g.phase === 'loading' || g.phase === 'ready') && (
        <main className={`title ${g.phase}`}>
          <h1><span lang="ml">മൂവാറ്റുപുഴ</span> Muvattupuzha City</h1>
          {g.phase === 'loading'
            ? <div className="load"><div className="bar" role="progressbar" aria-valuenow={Math.round(g.loadProgress * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${g.loadProgress * 100}%` }} /></div><p>{g.loadLabel}</p></div>
            : <div className="start"><button className="primary" autoFocus onClick={() => { g.set({ phase: 'playing' }); resume(); }}>Walk into the city</button><Controls /></div>}
        </main>
      )}
      {g.phase === 'error' && <main className="title error"><h1>The city could not load</h1><p>{g.error}</p><button className="primary" onClick={() => location.reload()}>Reload</button></main>}
    </>
  );
}
