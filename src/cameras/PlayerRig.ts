import * as THREE from 'three';
import { Actions } from '../characters/Actions';
import type { Explorer } from '../characters/Explorer';
import { WORLD } from '../config/world';
import { input } from '../core/input';
import type { Session } from '../core/session';
import { isAirView, useGame, type ViewMode } from '../stores/game';
import type { ChunkManager } from '../world/chunks/ChunkManager';
import { heightAt } from '../world/generation/plan';
import { FOLLOW, FollowCamera } from './FollowCamera';

/** Live player state, read by the HUD without re-rendering React. */
export const player = { x: 0, y: 0, z: 0, yaw: 0, pitch: -0.06, speed: 0, camX: 0, camY: 0, camZ: 0, view: 'third' as ViewMode, spawned: false };
let pendingTeleport: { x: number; z: number; look?: readonly [number, number]; y?: number } | null = null;
export const teleport = (x: number, z: number, look?: readonly [number, number]) => { pendingTeleport = { x, z, look }; };

/** An easy walk, a run on Shift, and a sprint once the run has been held for a moment. */
export const WALK = 2, RUN = 4.8, SPRINT = 8.2;
const G = 18, JUMP = 5.6, clamp = THREE.MathUtils.clamp, ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Movement and the ways of looking at the city (the map is an overlay). */
export class PlayerRig {
  readonly follow: FollowCamera; readonly actions: Actions;
  private vy = 0; private grounded = false; private free = new THREE.Vector3(); private vel = new THREE.Vector3(); private pace = new THREE.Vector3(); private face = 0; private turning = 0; private fov = 60; private last: ViewMode = 'third'; private step = new THREE.Vector3(); private held = 0; private gesture: 'talk' | 'phone' | null = null; private seek = 0;
  private lens = 40; private lensWant = 40; private cy = 0; private cp = 0; private stride = 0;
  private floor = (x: number, z: number) => { const y = player.y + 0.5; return y - this.s.physics.ray({ x, y, z }, { x: 0, y: -1, z: 0 }, 1.1); };
  private land = (x: number, z: number) => heightAt(this.s.plan, x, z);
  constructor(private s: Session, private chunks: ChunkManager, private walker: Explorer) { this.follow = new FollowCamera(s.physics); this.actions = new Actions(s.physics, walker); walker.place(player.x, player.y, player.z); }

  update(cam: THREE.PerspectiveCamera, dt: number): void {
    const g = useGame.getState(), { plan } = this.s, lim = WORLD.half - 6;
    if (pendingTeleport) {
      const t = pendingTeleport; pendingTeleport = null;
      player.x = t.x; player.z = t.z; player.y = heightAt(plan, t.x, t.z) + 0.7; this.vy = 0; this.vel.set(0, 0, 0); this.pace.set(0, 0, 0); this.actions.stop(); this.gesture = null;
      if (t.look) { player.yaw = Math.atan2(t.look[0] - t.x, t.look[1] - t.z); this.face = player.yaw; player.pitch = -0.06; }
      this.free.set(player.x - Math.sin(player.yaw) * 14, player.y + 14, player.z - Math.cos(player.yaw) * 14); this.follow.reset(); this.walker.place(player.x, player.y, player.z);
    }
    const view = g.view, walking = !isAirView(view), active = g.phase === 'playing' && !g.paused && !g.mapOpen && !g.teleportOpen, sens = 0.0021 * g.sensitivity * (view === 'cinema' ? this.lens / 60 : 1);
    if (active) { player.yaw -= input.dx * sens; player.pitch = clamp(player.pitch - input.dy * sens, view === 'third' ? -1.2 : -1.45, view === 'third' ? 1.1 : 1.4); if (view === 'third') this.follow.zoom(input.wheel); else if (view === 'cinema') this.lensWant = clamp(this.lensWant * Math.exp(input.wheel * 0.09), 14, 85); }
    input.dx = input.dy = input.wheel = 0; const taps = input.taps.splice(0);
    const on = (...c: string[]) => active && c.some((k) => input.keys.has(k)), fwd = +on('KeyW', 'ArrowUp') - +on('KeyS', 'ArrowDown'), side = +on('KeyD', 'ArrowRight') - +on('KeyA', 'ArrowLeft'), fast = on('ShiftLeft', 'ShiftRight');
    const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw), sp = Math.sin(player.pitch), cp = Math.cos(player.pitch);
    if (view !== this.last) {
      const was = !isAirView(this.last);
      if (!walking && was) { this.free.copy(cam.position); this.vel.set(0, 0, 0); if (view === 'drone') { this.free.set(player.x - sy * 9, player.y + 11, player.z - cy * 9); player.pitch = -0.4; } }
      if (view === 'cinema') { this.free.copy(cam.position); this.cy = player.yaw; this.cp = player.pitch; this.lens = cam.fov; this.lensWant = 40; this.vel.set(0, 0, 0); }
      if (walking && !was) { this.follow.reset(); }
      this.last = view;
    }
    player.view = view;
    // Facing yaw: +z rotated by yaw. Right-hand side is (-cos, +sin).
    const len = Math.hypot(fwd, side) || 1, mx = (sy * fwd - cy * side) / len, mz = (cy * fwd + sy * side) / len;
    this.body(dt, walking, walking && (fwd || side) ? [mx, mz] : null, fast, walking && on('Space'), taps, lim, view);

    if (view === 'third') {
      const seated = this.actions.phase === 'on' || this.actions.phase === 'in', auto = this.actions.spot?.kind === 'auto' && seated;
      this.follow.update(cam, dt, { x: player.x, y: player.y, z: player.z, speed: player.speed, yaw: player.yaw, pitch: player.pitch, grounded: this.grounded, step: this.stride, height: auto ? 1.95 : seated ? 1.25 : FOLLOW.height, aside: seated ? 0.4 : 1 }, this.land, g.stepMotion); this.fov = this.follow.fov;
    } else if (view === 'first') {
      const a = this.actions, seated = a.phase === 'on' ? 1 : a.phase === 'in' ? clamp(a.t / 1.2, 0, 1) : 0, b = this.walker.bone('head'), bob = g.stepMotion ? Math.cos(this.stride * 4 * Math.PI) * -0.013 * Math.min(1, player.speed / 3) : 0;
      if (a.busy && a.phase !== 'go') cam.position.set(b.x + sy * 0.1, b.y + 0.1, b.z + cy * 0.1); else cam.position.set(player.x, player.y + 1.62 + bob - seated * 0.4, player.z);
      cam.rotation.set(player.pitch, player.yaw + Math.PI, 0, 'YXZ'); this.fov += (70 - this.fov) * ease(6, dt);
    } else this.airborne(cam, dt, view, { fwd, side, up: +on('Space', 'KeyE') - +on('KeyQ', 'ControlLeft'), fast, sy, cy, sp, cp });
    if (Math.abs(cam.fov - this.fov) > 0.02) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    player.camX = cam.position.x; player.camY = cam.position.y; player.camZ = cam.position.z;
  }

  /** Walking, jumping, sitting and the character itself. Runs in every view, so the character stays alive when the camera leaves. */
  private body(dt: number, walking: boolean, want: [number, number] | null, fast: boolean, jump: boolean, taps: string[], lim: number, view: ViewMode): void {
    const { plan, physics } = this.s, a = this.actions, say = useGame.getState(); let look = false;
    if (walking) for (const k of taps) {
      if (k === 'Digit1') { look = true; this.gesture = null; } else if (k === 'Digit2') this.gesture = this.gesture === 'talk' ? null : 'talk'; else if (k === 'Digit3') this.gesture = this.gesture === 'phone' ? null : 'phone'; else if (k === 'KeyX' && view === 'third') this.follow.swap();
      else if (k === 'KeyE') { if (a.busy) a.leave(); else if (this.grounded) { const s = a.find(player, player.yaw); if (s) { a.start(s); this.gesture = null; } } }
    }
    if (a.busy && (want || jump)) a.leave();
    if (!this.chunks.solidAt(player.x, player.z)) { player.speed = 0; this.show(dt, null, look, view); return; }
    let play: Parameters<Explorer['update']>[1]['play'] = null, target: number | null = null, dir = want, max = WALK;
    if (a.busy) { const r = a.update(dt, player, this.face); play = r.play; dir = r.walk; target = r.face; max = 1.5; }
    else { this.held = fast && want ? this.held + dt : 0; max = fast ? RUN + (SPRINT - RUN) * clamp((this.held - 0.7) / 0.9, 0, 1) : WALK; }
    const scripted = a.busy && a.phase !== 'go';
    // Turn toward the direction of travel, quicker when slow. Speed builds as the body comes round, so the feet do not skate.
    if (dir) target = Math.atan2(dir[0], dir[1]); else if (target === null && view === 'first') { const d = wrap(player.yaw - this.face); if (Math.abs(d) > 0.8 || Math.abs(this.turning) > 0.5) target = player.yaw; }
    let off = 0; if (target !== null) { off = wrap(target - this.face); const top = scripted ? 7 : 11 - Math.min(5, player.speed * 0.7), w = clamp(off * 13, -top, top); this.turning += (w - this.turning) * ease(18, dt); if (Math.abs(this.turning * dt) > Math.abs(off)) this.turning = off / dt; } else this.turning *= 1 - ease(16, dt);
    this.face = wrap(this.face + this.turning * dt);
    const go = dir ? max * clamp(0.12 + Math.cos(wrap(target! - this.face)), 0.05, 1) : 0, k = ease(this.grounded ? (dir ? 7 : 11) : 2.2, dt), fx = dir ? dir[0] : 0, fz = dir ? dir[1] : 0;
    this.pace.x += (fx * go - this.pace.x) * k; this.pace.z += (fz * go - this.pace.z) * k;
    if (scripted) { this.pace.set(0, 0, 0); this.vy = 0; this.grounded = true; player.speed += (0 - player.speed) * ease(12, dt); }
    else {
      if (this.grounded && jump) this.vy = JUMP; else this.vy = this.grounded ? -1.5 : Math.max(-40, this.vy - G * dt);
      const r = physics.move(player, this.step.set(this.pace.x * dt, this.vy * dt, this.pace.z * dt)), dx = r.x - player.x, dz = r.z - player.z;
      if (this.vy > 0 && r.y - player.y < this.vy * dt * 0.3) this.vy = 0;
      player.x = clamp(r.x, -lim, lim); player.y = r.y; player.z = clamp(r.z, -lim, lim); this.grounded = r.grounded; player.spawned = true;
      player.speed += (Math.hypot(dx, dz) / Math.max(dt, 1e-3) - player.speed) * ease(18, dt); if (player.speed < 0.02) player.speed = 0;
      // Safety nets: wade rather than sink, and never fall through the land.
      const land = heightAt(plan, player.x, player.z);
      if (player.y < -1.05) { player.y = -1.05; this.vy = 0; this.grounded = true; }
      if (player.y < Math.min(land, -1.05) - 1.5 || (land > 0 && player.y < land - 1.5)) { player.y = land + 0.6; this.vy = 0; }
    }
    this.stride = this.walker.cycle;
    this.seek -= dt; if (this.seek <= 0) { this.seek = 0.2; const p = !walking ? '' : a.phase === 'on' ? (a.spot!.kind === 'auto' ? 'Get out' : 'Stand up') : a.busy || !this.grounded || player.speed > 5 ? '' : (a.find(player, player.yaw)?.label ?? ''); if (p !== say.prompt) say.set({ prompt: p }); }
    this.show(dt, play, look, view);
  }
  private show(dt: number, play: Parameters<Explorer['update']>[1]['play'], look: boolean, view: ViewMode): void {
    const a = this.actions;
    this.walker.update(dt, { x: player.x, y: player.y + a.lift, z: player.z, yaw: this.face, yawRate: this.turning, speed: player.speed, grounded: this.grounded, vy: this.vy, play, gesture: this.gesture, look, gaze: isAirView(view) || a.phase === 'turn' ? null : { yaw: player.yaw, pitch: player.pitch }, floor: this.floor, feetLift: a.feet, visible: view !== 'first' && !(view === 'third' && this.follow.arm < 0.75) });
  }

  private airborne(cam: THREE.PerspectiveCamera, dt: number, view: ViewMode, i: { fwd: number; side: number; up: number; fast: boolean; sy: number; cy: number; sp: number; cp: number }): void {
    const { plan, physics } = this.s, drone = view === 'drone', cine = view === 'cinema', speed = cine ? (i.fast ? 14 : 3.2) : drone ? (i.fast ? 34 : 15) : i.fast ? 170 : 42, k = ease(cine ? 1.5 : drone ? 1.9 : 9, dt), f = drone ? 1 : i.cp;
    const tx = (i.sy * f * i.fwd - i.cy * i.side) * speed, ty = ((drone ? 0 : i.sp * i.fwd) + i.up * (drone || cine ? 0.5 : 1)) * speed, tz = (i.cy * f * i.fwd + i.sy * i.side) * speed;
    this.vel.x += (tx - this.vel.x) * k; this.vel.y += (ty - this.vel.y) * k; this.vel.z += (tz - this.vel.z) * k;
    if (drone || cine) { const v = this.vel.length(); if (v > 0.05) { const reach = v * dt + (cine ? 0.15 : 1), h = physics.sweep(this.free, { x: this.vel.x / v, y: this.vel.y / v, z: this.vel.z / v }, reach); if (h < reach) this.vel.multiplyScalar(cine ? 0 : 0.1); } }
    this.free.addScaledVector(this.vel, dt); const e = WORLD.half + 300; this.free.x = clamp(this.free.x, -e, e); this.free.z = clamp(this.free.z, -e, e); this.free.y = Math.min(drone ? 160 : 1500, Math.max(this.free.y, Math.max(0, heightAt(plan, this.free.x, this.free.z)) + (drone ? 1.6 : cine ? 0.3 : 0.6)));
    cam.position.copy(this.free);
    if (cine) { const q = ease(3.2, dt); this.cy += wrap(player.yaw - this.cy) * q; this.cp += (player.pitch - this.cp) * q; this.lens += (this.lensWant - this.lens) * ease(2.2, dt); this.fov = this.lens; cam.rotation.set(this.cp, this.cy + Math.PI, 0, 'YXZ'); return; }
    cam.rotation.set(player.pitch, player.yaw + Math.PI, drone ? clamp((this.vel.x * i.cy - this.vel.z * i.sy) * 0.005, -0.16, 0.16) : 0, 'YXZ'); this.fov += ((drone ? 72 : 62) - this.fov) * ease(6, dt);
  }
  /** Places the free camera exactly. Used by the test harness. */
  pose(x: number, y: number, z: number, yaw: number, pitch: number): void { useGame.getState().set({ view: 'fly' }); this.last = 'fly'; this.free.set(x, y, z); this.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = pitch; }
}
