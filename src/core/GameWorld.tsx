import { PerformanceMonitor } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { PlayerRig, player, teleport } from '../cameras/PlayerRig';
import { type Explorer, loadExplorer } from '../characters/Explorer';
import { QUALITY } from '../config/world';
import { PostEffects } from '../lighting/PostEffects';
import { installShaderChunks } from '../lighting/shaderChunks';
import { makeAir, updateAir, WEATHER } from '../lighting/atmosphere';
import { createLibrary, type Library, shared } from '../materials/library';
import { isAirView, useGame } from '../stores/game';
import { Rain } from '../weather/rain';
import { ChunkManager } from '../world/chunks/ChunkManager';
import { buildHorizon } from '../world/environment/horizon';
import { Sky } from '../world/environment/sky';
import { Water } from '../world/environment/water';
import { districtAt } from '../world/generation/plan';
import type { DebugOverlay } from '../debug/DebugOverlay';
import { attachInput } from './input';
import { nearestRoad, type Session } from './session';

installShaderChunks();

interface Runtime { post: PostEffects | null; shadowAt: THREE.Vector4; shadowUnits: number; debug?: DebugOverlay; lib: Library; chunks: ChunkManager; rig: PlayerRig; walker: Explorer; sky: Sky; water: Water; rain: Rain; horizon: ReturnType<typeof buildHorizon>; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; envScene: THREE.Scene; envSky: Sky; pmrem: THREE.PMREMGenerator; env: THREE.WebGLRenderTarget | null; envKey: string }

/** Owns everything drawn. Remounted when the graphics preset changes. */
export function GameWorld({ session }: { session: Session }) {
  const { gl, scene, camera } = useThree(), quality = useGame((s) => s.quality), rt = useRef<Runtime | null>(null), air = useRef(makeAir()), t = useRef({ time: 0, stat: 0, frames: 0, loc: 0, air: 0 });

  useEffect(() => attachInput(gl.domElement), [gl]);

  useEffect(() => {
    let dead = false, cleanup = () => {};
    const q = QUALITY[quality];
    void Promise.all([createLibrary(gl, !q.envLighting, q.texture), loadExplorer()]).then(([lib, walker]) => {
      if (dead) return lib.dispose();
      const { plan, worker, physics } = session;
      gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = !q.stillShadows; gl.shadowMap.needsUpdate = true; gl.info.autoReset = false;
      const chunks = new ChunkManager(worker, lib, physics, q), sky = new Sky(lib.noise), water = new Water(plan, lib.waterNormal, q.fancyWater), rain = new Rain(quality === 'low' ? 2200 : 5200), horizon = buildHorizon(plan);
      walker.configure({ shadows: !q.stillShadows, envLighting: q.envLighting });
      const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x887766, 1);
      { const c = sun.shadow.camera, r = q.shadowRange; sun.castShadow = true; sun.shadow.mapSize.set(q.shadows, q.shadows); c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 700; sun.shadow.normalBias = 0.12; sun.shadow.bias = -0.0004; }
      scene.fog = new THREE.FogExp2(0xffffff, 0.001);
      const envScene = new THREE.Scene(), envSky = new Sky(lib.noise); envScene.add(envSky.mesh);
      scene.add(chunks.root, walker.root, sky.mesh, water.mesh, rain.mesh, horizon.group, sun, sun.target, hemi);
      const onMsg = (e: MessageEvent) => { if (e.data.type === 'unit' || e.data.type === 'error') chunks.onMessage(e.data); };
      worker.addEventListener('message', onMsg);
      const rig = new PlayerRig(session, chunks, walker), r: Runtime = { post: q.effects === 'none' ? null : new PostEffects(gl, q.effects === 'full'), shadowAt: new THREE.Vector4(1e9), shadowUnits: -1, lib, chunks, rig, walker, sky, water, rain, horizon, sun, hemi, envScene, envSky, pmrem: new THREE.PMREMGenerator(gl), env: null, envKey: '' };
      rt.current = r; (camera as THREE.PerspectiveCamera).near = 0.22; (camera as THREE.PerspectiveCamera).far = 11000; camera.updateProjectionMatrix();
      if (!player.spawned) { const s = session.teleports[0]!; teleport(s.x, s.z, s.look); }
      // The debug view exists in development builds only, and is loaded the first time it can be used.
      if (import.meta.env.DEV || import.meta.env.VITE_DEBUG_VIEW) void import('../debug/DebugOverlay').then(({ DebugOverlay }) => { if (dead) return; const d = new DebugOverlay(session); scene.add(d.root); r.debug = d; });
      Object.assign(window, { __nila: { game: useGame, player, teleport, rig, walker, chunks, session, gl, scene, camera, air: air.current } });
      cleanup = () => {
        worker.removeEventListener('message', onMsg); rt.current = null;
        scene.remove(chunks.root, walker.root, sky.mesh, water.mesh, rain.mesh, horizon.group, sun, sun.target, hemi); scene.environment = null; scene.fog = null;
        if (r.debug) { scene.remove(r.debug.root); r.debug.dispose(); }
        chunks.dispose(); sky.dispose(); envSky.dispose(); water.dispose(); rain.dispose(); horizon.dispose(); sun.dispose(); r.env?.dispose(); r.pmrem.dispose(); r.post?.dispose(); lib.dispose();
      };
    }).catch((e: Error) => useGame.getState().set({ phase: 'error', error: e.message }));
    return () => { dead = true; cleanup(); };
  }, [quality, session, gl, scene, camera]);

  useFrame((_, delta) => {
    const r = rt.current, c = t.current;
    if (!r) return;
    const dt = Math.min(0.06, delta), g = useGame.getState(), q = QUALITY[g.quality], cam = camera as THREE.PerspectiveCamera, halted = g.paused || g.mapOpen;
    if (!halted) c.time += dt;
    if (g.phase === 'playing' && !halted && g.runClock) { c.air += dt; if (c.air > 0.5) { g.set({ hour: (g.hour + c.air / 60) % 24 }); c.air = 0; } }
    session.physics.step(dt);
    r.rig.update(cam, dt);
    r.debug?.update(cam.position);
    r.chunks.update(cam, !isAirView(g.view) ? v.set(player.x, player.y, player.z) : cam.position, dt);

    // Atmosphere.
    const a = air.current; updateAir(a, g.hour, WEATHER[g.weather], c.time < 0.5 ? 10 : dt);
    const fog = (1.75 / q.drawDistance) * a.w.fog * (cam.position.y > 80 ? Math.max(0.45, 1 - (cam.position.y - 80) / 900) : 1);
    shared.uTime.value = c.time; shared.uNight.value = a.night; shared.uWet.value = a.w.wet; shared.uWind.value = a.w.wind; shared.uHor.value.copy(a.horizon); shared.uZen.value.copy(a.zenith);
    r.sky.mesh.position.copy(cam.position); r.sky.update(a, c.time); r.water.mesh.position.set(cam.position.x, 0, cam.position.z); r.water.update(a, c.time, fog); r.rain.update(c.time, a.w.rain, cam.position, 0.35 + 0.65 * (1 - a.night));
    const f = scene.fog as THREE.FogExp2; f.color.copy(a.horizon); f.density = fog;
    const hu = r.horizon.hills.uniforms; (hu.hor!.value as THREE.Color).copy(a.horizon); (hu.zen!.value as THREE.Color).copy(a.zenith); hu.vis!.value = Math.max(0, 1.25 - a.w.fog * 0.45); hu.day!.value = 1 - a.night * 0.9;
    r.chunks.setGlow(a.night > 0.15); r.lib.glow.color.setScalar(a.night * (1 - a.w.rain * 0.3));
    r.sun.color.copy(a.sun); r.sun.intensity = a.sunI; r.hemi.color.copy(a.amb); r.hemi.groundColor.copy(a.gnd); r.hemi.intensity = a.ambI * (q.envLighting ? 1.05 : 2.1);
    gl.toneMappingExposure = a.exposure;
    // Shadow frustum follows the viewer in whole texels, so edges do not crawl.
    const low = cam.position.y - player.y > 60 ? cam.position : v.set(player.x, player.y, player.z), focus = isAirView(g.view) ? cam.position : low, tx = (q.shadowRange * 2) / q.shadows;
    cam.getWorldDirection(w); w.y = 0; w.normalize().multiplyScalar(q.shadowRange * 0.55);
    const sx = focus.x + w.x, sz = focus.z + w.z, S = r.shadowAt, still = q.stillShadows;
    // On Low the shadows of the street are drawn once and kept until something has changed enough to see.
    if (!still || Math.hypot(sx - S.x, sz - S.z) > q.shadowRange * 0.3 || Math.abs(a.dir.x - S.w) > 0.006 || (r.shadowUnits !== r.chunks.built && r.chunks.settled && c.time - S.y > 1.5)) {
      r.sun.target.position.set(Math.round(sx / tx / 8) * tx * 8, 8, Math.round(sz / tx / 8) * tx * 8); r.sun.position.copy(r.sun.target.position).addScaledVector(a.dir, 340); r.sun.target.updateMatrixWorld();
      S.set(sx, c.time, sz, a.dir.x); r.shadowUnits = r.chunks.built; if (still) gl.shadowMap.needsUpdate = true;
    }
    // Image-based light, refreshed when the sky has changed enough to notice.
    if (q.envLighting) { const key = `${Math.round(g.hour * 5)}:${Math.round(a.w.cloud * 12)}:${Math.round(a.w.grey * 12)}`; if (key !== r.envKey) { r.envKey = key; r.envSky.update({ ...a, zenith: a.zenith.clone().lerp(a.horizon, 0.5 * (1 - a.night)), w: { ...a.w, sun: 0 } }, 0); { const k = 0.05 + 0.055 * a.sunI; r.envSky.u.gnd.value.set(a.gnd.r * k * 4, a.gnd.g * k * 4, a.gnd.b * k * 4, 1); } const old = r.env; r.env = r.pmrem.fromScene(r.envScene, 0.02, 0.1, 100); scene.environment = r.env.texture; old?.dispose(); } scene.environmentIntensity = 0.42; }

    gl.info.reset(); if (r.post) r.post.render(scene, cam, fog); else gl.render(scene, cam);

    // Loading, location and statistics.
    if (g.phase === 'loading') { const total = Math.max(1, r.chunks.queue + r.chunks.loaded), p = r.chunks.loaded / total; g.set({ loadLabel: 'Building the streets around you', loadProgress: 0.7 + 0.3 * p }); if (r.chunks.solidAt(player.x, player.z) && r.chunks.loaded > 24) g.set({ phase: 'ready', loadProgress: 1 }); }
    c.frames++; c.stat += delta; c.loc += delta;
    if (c.loc > 0.5) { c.loc = 0; const fl = isAirView(g.view), x = fl ? cam.position.x : player.x, z = fl ? cam.position.z : player.z, d = districtAt(x, z).id, n = nearestRoad(session.plan, x, z), road = n && n.d < 45 ? n.name : ''; if (d !== g.district || road !== g.road) g.set({ district: d, road }); }
    if (c.stat > 0.5) { const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory; g.set({ stats: { fps: Math.round(c.frames / c.stat), calls: gl.info.render.calls, tris: gl.info.render.triangles, units: r.chunks.loaded, queue: r.chunks.queue, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : 0, scale: gl.getPixelRatio(), ...r.chunks.counts(session.plan.lots) } }); c.frames = 0; c.stat = 0; }
  }, 1);

  return <PerformanceMonitor bounds={() => [32, 57]} flipflops={6} onChange={({ factor }) => useGame.getState().set({ adaptive: factor })} />;
}
const v = new THREE.Vector3(), w = new THREE.Vector3();
