import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Geo } from './data';
import { Ground } from './ground';
import { Labels } from './labels';
import { Rig } from './Rig';
import { buildRoads } from './roads';
import { HAZE, SUN, shared } from './shading';
import { buildSky } from './sky';
import { useGeo } from './store';
import { Terrain } from './terrain';
import { buildWater } from './water';
import { Buildings } from './buildings';
import { facade } from './architecture';
import { Marks } from './marks';
import { Plants } from './plants';
import { QUALITY, type Quality } from './store';
import { Routes, type Town } from './town';

export interface GeoSession { geo: Geo; town: Town; buildings: Buildings; plants: Plants; marks: Marks; routes: Routes; ground: Ground; rig: Rig; terrain: Terrain; renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; settled: boolean }
export const live: { session: GeoSession | null } = { session: null };

const STEPS: Quality[] = ['low', 'medium', 'high', 'ultra'];
export function World({ geo, town }: { geo: Geo; town: Town }) {
  const { scene, gl, camera, setDpr } = useThree(), quality = useGeo((s) => s.quality);
  const w = useMemo(() => {
    const ground = new Ground(geo), terrain = new Terrain(geo, Math.min(8, gl.capabilities.getMaxAnisotropy()), { data: town.land, n: town.file.land }), roads = buildRoads(geo, ground), water = buildWater(geo, terrain.heightMap), sky = buildSky(), buildings = new Buildings(town, ground), plants = new Plants(town, ground, gl), marks = new Marks(), routes = new Routes(ground);
    const sun = new THREE.DirectionalLight('#ffe9c4', 3.3), fill = new THREE.HemisphereLight('#cfe0ea', '#6f7448', 1.35);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .08; Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 230, bottom: -230, near: 10, far: 1400 });
    const root = new THREE.Group(); root.add(sky, terrain.group, roads.group, roads.boundary, water, sun, sun.target, fill, buildings.group, plants.group, marks.group); return { ground, terrain, roads, sun, root, buildings, plants, marks, routes };
  }, [geo, town, gl]);
  const parts = useMemo(() => ({ rig: null as Rig | null, labels: null as Labels | null, tick: 0, frames: 0, since: 0, moves: 0 }), []);
  useEffect(() => {
    const q = QUALITY[quality]; w.plants.quality(q.trees, q.models, q.lawn); setDpr(Math.min(window.devicePixelRatio, q.dpr));
    if (q.shadow && w.sun.shadow.mapSize.x !== q.shadow) { w.sun.shadow.mapSize.set(q.shadow, q.shadow); w.sun.shadow.map?.dispose(); w.sun.shadow.map = null; } if (live.session) live.session.settled = false;
  }, [quality, w, setDpr]);
  useEffect(() => {
    scene.fog = new THREE.FogExp2(HAZE, .000062); scene.add(w.root);
    const cam = camera as THREE.PerspectiveCamera; cam.far = 45000;
    const rig = parts.rig = new Rig(cam, gl.domElement, w.ground, (x, y) => {
      const p = rig.hit(x, y), box = gl.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2), cam);
      const met = town.ray(ray.ray.origin, ray.ray.direction, p ? p.distanceTo(ray.ray.origin) + .3 : 6000);
      if (met && (met.b.sure !== 2 || useGeo.getState().estimated)) { useGeo.getState().set({ picked: { building: met.b, landmark: town.landmarks.find((l) => l.b === met.b.id), x: met.b.x, y: met.b.y, z: met.b.z } }); return; }
      if (!p) { useGeo.getState().set({ picked: null }); return; }
      const r = w.ground.road(p.x, p.z, Infinity, Math.max(1.5, cam.position.distanceTo(p) * .012)), b = r?.deck ? geo.map.bridges.find((q) => q.way === r.road.id) : undefined;
      useGeo.getState().set({ picked: r ? { road: r.road, bridge: b ? `${b.length} m bridge` : undefined, x: p.x, y: r.y, z: p.z } : { x: p.x, y: p.y, z: p.z, soil: p.y } });
    });
    rig.solid = (x, z, m) => { const b = town.at(x, z, m); return b && (b.sure !== 2 || useGeo.getState().estimated) ? b : null; };
    const off = useGeo.subscribe((s, o) => { if (s.picked !== o.picked) w.marks.select(s.picked?.building ?? null); if (s.estimated !== o.estimated) w.buildings.showEstimated(s.estimated); if (!s.route && o.route) w.marks.route(null); });
    parts.labels = new Labels(document.getElementById('geo-labels')!, geo, w.ground, town.landmarks);
    live.session = { geo, town, buildings: w.buildings, plants: w.plants, marks: w.marks, routes: w.routes, ground: w.ground, rig, terrain: w.terrain, renderer: gl, scene, camera: cam, settled: false }; (window as unknown as { __geo: unknown }).__geo = { live, useGeo, facade };
    w.terrain.ready.then(() => useGeo.getState().set({ ready: true })).catch(() => useGeo.getState().set({ error: 'The ground picture did not load. Reload the page to try again.' }));
    return () => { off(); w.buildings.dispose(); w.plants.dispose(); rig.dispose(); parts.labels?.dispose(); scene.remove(w.root); live.session = null; };
  }, [w, scene, gl, camera, geo, town, parts]);
  useFrame((_, raw) => {
    const { rig, labels } = parts; if (!rig || !live.session) return; const dt = Math.min(raw, .1), cam = live.session.camera, st = useGeo.getState();
    shared.time.value += dt; rig.update(dt);
    const land = !w.terrain.update(cam.position, st.mode === 'walk' ? 340 : 420), built = w.buildings.update(cam.position, QUALITY[st.quality].near); w.plants.update(cam.position); live.session.settled = land && built;
    // Frame rate, and the detail level that this computer can carry
    parts.frames++; parts.since += raw; if (parts.since > 2) { const fps = parts.frames / parts.since; parts.frames = parts.since = 0; const patch: { fps: number; quality?: Quality } = { fps: Math.round(fps) }; if (st.ready && st.auto && !document.hidden) { parts.moves++; const i = STEPS.indexOf(st.quality); if (fps < 26 && i > 0) patch.quality = STEPS[i - 1]; else if (fps > 57 && i < 2 && parts.moves > 2 && parts.moves < 6) patch.quality = STEPS[i + 1]; } st.set(patch); }
    const focus = st.mode === 'walk' ? cam.position : rig.controls.target, close = cam.position.distanceTo(focus) < 1300;
    w.sun.castShadow = close && QUALITY[st.quality].shadow > 0; const g = 460 / 1024 * 8; w.sun.target.position.set(Math.round(focus.x / g) * g, focus.y, Math.round(focus.z / g) * g); w.sun.position.copy(w.sun.target.position).addScaledVector(SUN, 700);
    w.roads.boundary.visible = st.boundary && st.mode === 'orbit';
    labels?.update(cam, st.labels, st.mode);
    if ((parts.tick = (parts.tick + 1) % 8) === 0) {
      const x = focus.x, z = focus.z, r = w.ground.road(x, z, Infinity, 14), d = cam.getWorldDirection(new THREE.Vector3());
      st.set({ here: { place: w.ground.place(x, z), road: r ? r.road.n ?? r.road.m ?? '' : '', x, z, height: st.mode === 'walk' ? rig.walker.y : r?.deck ? r.y : w.ground.water(x, z) ? w.ground.riverLevel(x, z) : w.ground.terrain(x, z), heading: Math.atan2(d.x, -d.z) } });
    }
  });
  return null;
}
