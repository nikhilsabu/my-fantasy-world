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

export interface GeoSession { geo: Geo; ground: Ground; rig: Rig; terrain: Terrain; renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; settled: boolean }
export const live: { session: GeoSession | null } = { session: null };

export function World({ geo }: { geo: Geo }) {
  const { scene, gl, camera } = useThree();
  const w = useMemo(() => {
    const ground = new Ground(geo), terrain = new Terrain(geo, Math.min(8, gl.capabilities.getMaxAnisotropy())), roads = buildRoads(geo, ground), water = buildWater(geo, terrain.heightMap), sky = buildSky();
    const sun = new THREE.DirectionalLight('#ffe9c4', 3.3), fill = new THREE.HemisphereLight('#cfe0ea', '#6f7448', 1.35);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .08; Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 230, bottom: -230, near: 10, far: 1400 });
    const root = new THREE.Group(); root.add(sky, terrain.group, roads.group, roads.boundary, water, sun, sun.target, fill); return { ground, terrain, roads, sun, root };
  }, [geo, gl]);
  const parts = useMemo(() => ({ rig: null as Rig | null, labels: null as Labels | null, tick: 0 }), []);
  useEffect(() => {
    scene.fog = new THREE.FogExp2(HAZE, .000062); scene.add(w.root);
    const cam = camera as THREE.PerspectiveCamera; cam.far = 45000;
    const rig = parts.rig = new Rig(cam, gl.domElement, w.ground, (x, y) => {
      const p = rig.hit(x, y); if (!p) { useGeo.getState().set({ picked: null }); return; }
      const r = w.ground.road(p.x, p.z, Infinity, Math.max(1.5, cam.position.distanceTo(p) * .012)), b = r?.deck ? geo.map.bridges.find((q) => q.way === r.road.id) : undefined;
      useGeo.getState().set({ picked: r ? { road: r.road, bridge: b ? `${b.length} m bridge` : undefined, x: p.x, y: r.y, z: p.z } : { x: p.x, y: p.y, z: p.z, soil: p.y } });
    });
    parts.labels = new Labels(document.getElementById('geo-labels')!, geo, w.ground);
    live.session = { geo, ground: w.ground, rig, terrain: w.terrain, renderer: gl, scene, camera: cam, settled: false }; (window as unknown as { __geo: unknown }).__geo = { live, useGeo };
    w.terrain.ready.then(() => useGeo.getState().set({ ready: true })).catch(() => useGeo.getState().set({ error: 'The ground picture did not load. Reload the page to try again.' }));
    return () => { rig.dispose(); parts.labels?.dispose(); scene.remove(w.root); live.session = null; };
  }, [w, scene, gl, camera, geo, parts]);
  useFrame((_, raw) => {
    const { rig, labels } = parts; if (!rig || !live.session) return; const dt = Math.min(raw, .1), cam = live.session.camera, st = useGeo.getState();
    shared.time.value += dt; rig.update(dt);
    live.session.settled = !w.terrain.update(cam.position, st.mode === 'walk' ? 340 : 420);
    const focus = st.mode === 'walk' ? cam.position : rig.controls.target, close = cam.position.distanceTo(focus) < 1300;
    w.sun.castShadow = close; const g = 460 / 2048 * 8; w.sun.target.position.set(Math.round(focus.x / g) * g, focus.y, Math.round(focus.z / g) * g); w.sun.position.copy(w.sun.target.position).addScaledVector(SUN, 700);
    w.roads.boundary.visible = st.boundary && st.mode === 'orbit';
    labels?.update(cam, st.labels, st.mode);
    if ((parts.tick = (parts.tick + 1) % 8) === 0) {
      const x = focus.x, z = focus.z, r = w.ground.road(x, z, Infinity, 14), d = cam.getWorldDirection(new THREE.Vector3());
      st.set({ here: { place: w.ground.place(x, z), road: r ? r.road.n ?? r.road.m ?? '' : '', x, z, height: st.mode === 'walk' ? rig.walker.y : r?.deck ? r.y : w.ground.water(x, z) ? w.ground.riverLevel(x, z) : w.ground.terrain(x, z), heading: Math.atan2(d.x, -d.z) } });
    }
  });
  return null;
}
