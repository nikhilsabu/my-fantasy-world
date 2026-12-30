import * as THREE from 'three';
import { input } from '../core/input';
import type { Session } from '../core/session';
import { WORLD } from '../config/world';
import { useGame, type ViewMode } from '../stores/game';
import type { ChunkManager } from '../world/chunks/ChunkManager';
import { heightAt } from '../world/generation/plan';
import type { Walker } from '../characters/Walker';

/** Live player state, read by the HUD without re-rendering React. */
export const player = { x: 0, y: 0, z: 0, yaw: 0, pitch: -0.06, speed: 0, camX: 0, camY: 0, camZ: 0, view: 'third' as ViewMode, spawned: false };
let pendingTeleport: { x: number; z: number; look?: readonly [number, number]; y?: number } | null = null;
export const teleport = (x: number, z: number, look?: readonly [number, number]) => { pendingTeleport = { x, z, look }; };

const WALK = 3.4, RUN = 8.2, G = 18, JUMP = 5.6;

/** Movement and the five ways of looking at the city (the fifth, the map, is an overlay). */
export class PlayerRig {
  private vy = 0; private grounded = false; private free = new THREE.Vector3(); private vel = new THREE.Vector3(); private boom = 4.2; private want = 4.2; private face = 0; private fov = 62; private last: ViewMode = 'third'; private step = new THREE.Vector3();
  constructor(private s: Session, private chunks: ChunkManager, private walker: Walker) {}

  update(cam: THREE.PerspectiveCamera, dt: number): void {
    const g = useGame.getState(), { plan, physics } = this.s, lim = WORLD.half - 6;
    if (pendingTeleport) {
      const t = pendingTeleport; pendingTeleport = null;
      player.x = t.x; player.z = t.z; player.y = heightAt(plan, t.x, t.z) + 0.7; this.vy = 0; this.vel.set(0, 0, 0);
      if (t.look) { player.yaw = Math.atan2(t.look[0] - t.x, t.look[1] - t.z); this.face = player.yaw; player.pitch = 0.02; }
      this.free.set(player.x - Math.sin(player.yaw) * 14, player.y + 14, player.z - Math.cos(player.yaw) * 14);
    }
    const active = g.phase === 'playing' && !g.paused && !g.mapOpen && !g.teleportOpen, sens = 0.0021 * g.sensitivity;
    if (active) { player.yaw -= input.dx * sens; player.pitch = Math.max(-1.45, Math.min(1.4, player.pitch - input.dy * sens)); this.want = Math.max(1.8, Math.min(9, this.want + input.wheel * 0.5)); }
    input.dx = input.dy = input.wheel = 0;
    const on = (...c: string[]) => active && c.some((k) => input.keys.has(k)), fwd = +on('KeyW', 'ArrowUp') - +on('KeyS', 'ArrowDown'), side = +on('KeyD', 'ArrowRight') - +on('KeyA', 'ArrowLeft'), fast = on('ShiftLeft', 'ShiftRight');
    const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw), sp = Math.sin(player.pitch), cp = Math.cos(player.pitch), view = g.view, walking = view === 'first' || view === 'third';
    if (view !== this.last) {
      if (!walking && (this.last === 'first' || this.last === 'third')) { this.free.copy(cam.position); this.vel.set(0, 0, 0); if (view === 'drone') { this.free.set(player.x - sy * 9, player.y + 11, player.z - cy * 9); player.pitch = -0.4; } }
      this.last = view;
    }
    player.view = view;
    // Facing yaw: +z rotated by yaw. Right-hand side is (-cos, +sin).
    const len = Math.hypot(fwd, side) || 1, mx = (sy * fwd - cy * side) / len, mz = (cy * fwd + sy * side) / len;

    if (walking) {
      const max = fast ? RUN : WALK, k = 1 - Math.exp(-dt * (this.grounded ? 11 : 3)), moving = fwd || side ? 1 : 0;
      this.vel.x += (mx * max * moving - this.vel.x) * k; this.vel.z += (mz * max * moving - this.vel.z) * k;
      if (this.chunks.solidAt(player.x, player.z)) {
        if (this.grounded && on('Space')) this.vy = JUMP; else this.vy = this.grounded ? -1.5 : Math.max(-40, this.vy - G * dt);
        const r = physics.move(player, this.step.set(this.vel.x * dt, this.vy * dt, this.vel.z * dt)), dx = r.x - player.x, dz = r.z - player.z;
        if (this.vy > 0 && r.y - player.y < this.vy * dt * 0.3) this.vy = 0;
        player.x = Math.max(-lim, Math.min(lim, r.x)); player.y = r.y; player.z = Math.max(-lim, Math.min(lim, r.z)); this.grounded = r.grounded; player.spawned = true;
        player.speed += (Math.hypot(dx, dz) / Math.max(dt, 1e-3) - player.speed) * Math.min(1, dt * 10);
        // Safety nets: wade rather than sink, and never fall through the land.
        const land = heightAt(plan, player.x, player.z);
        if (player.y < -1.05) { player.y = -1.05; this.vy = 0; this.grounded = true; }
        if (player.y < Math.min(land, -1.05) - 1.5 || (land > 0 && player.y < land - 1.5)) { player.y = land + 0.6; this.vy = 0; }
      } else player.speed = 0;
      if (moving) { const t = Math.atan2(mx, mz); let d = t - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face += d * Math.min(1, dt * 12); }
      if (view === 'first') cam.position.set(player.x, player.y + 1.6 + Math.sin(performance.now() * 0.011) * 0.012 * Math.min(1, player.speed / 3), player.z);
      else {
        const px = player.x - cy * 0.42, py = player.y + 1.55, pz = player.z + sy * 0.42, d = { x: -sy * cp, y: -sp, z: -cy * cp };
        const hit = Math.max(0.5, physics.ray({ x: px, y: py, z: pz }, d, this.want + 0.3) - 0.3), b = Math.min(this.want, hit);
        this.boom = b < this.boom ? b : this.boom + (b - this.boom) * Math.min(1, dt * 5);
        cam.position.set(px + d.x * this.boom, Math.max(py + d.y * this.boom, heightAt(plan, px + d.x * this.boom, pz + d.z * this.boom) + 0.25, 0.3), pz + d.z * this.boom);
      }
    } else {
      const drone = view === 'drone', speed = drone ? (fast ? 34 : 15) : fast ? 170 : 42, up = +on('Space', 'KeyE') - +on('KeyQ', 'ControlLeft'), k = 1 - Math.exp(-dt * (drone ? 1.9 : 9)), f = drone ? 1 : cp;
      const tx = (sy * f * fwd - cy * side) * speed, ty = ((drone ? 0 : sp * fwd) + up * (drone ? 0.5 : 1)) * speed, tz = (cy * f * fwd + sy * side) * speed;
      this.vel.x += (tx - this.vel.x) * k; this.vel.y += (ty - this.vel.y) * k; this.vel.z += (tz - this.vel.z) * k;
      if (drone) { const v = this.vel.length(); if (v > 0.5) { const n = { x: this.vel.x / v, y: this.vel.y / v, z: this.vel.z / v }, h = physics.ray(this.free, n, v * dt + 1); if (h < v * dt + 1) this.vel.multiplyScalar(0.1); } }
      this.free.addScaledVector(this.vel, dt); const e = WORLD.half + 300; this.free.x = Math.max(-e, Math.min(e, this.free.x)); this.free.z = Math.max(-e, Math.min(e, this.free.z)); this.free.y = Math.min(drone ? 160 : 1500, Math.max(this.free.y, Math.max(0, heightAt(plan, this.free.x, this.free.z)) + (drone ? 1.6 : 0.6)));
      cam.position.copy(this.free); player.speed = 0;
    }
    cam.rotation.set(player.pitch, player.yaw + Math.PI, view === 'drone' ? Math.max(-0.16, Math.min(0.16, (this.vel.x * cy - this.vel.z * sy) * 0.005)) : 0, 'YXZ');
    const fov = view === 'drone' ? 72 : view === 'first' ? 70 : 62 + (fast && player.speed > 5 ? 5 : 0); this.fov += (fov - this.fov) * Math.min(1, dt * 6); if (Math.abs(cam.fov - this.fov) > 0.05) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
    this.walker.root.position.set(player.x, player.y, player.z); this.walker.root.rotation.y = this.face; this.walker.root.visible = view !== 'first' && !(view === 'third' && this.boom < 0.9); this.walker.update(dt, player.speed, this.grounded);
    player.camX = cam.position.x; player.camY = cam.position.y; player.camZ = cam.position.z;
  }
  /** Places the free camera exactly. Used by the test harness. */
  pose(x: number, y: number, z: number, yaw: number, pitch: number): void { useGame.getState().set({ view: 'fly' }); this.last = 'fly'; this.free.set(x, y, z); this.vel.set(0, 0, 0); player.yaw = yaw; player.pitch = pitch; }
}
