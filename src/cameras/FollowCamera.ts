import * as THREE from 'three';
import type { PhysicsWorld } from '../physics/PhysicsWorld';

const clamp = THREE.MathUtils.clamp, ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const FOLLOW = { distance: 4.6, near: 1.6, far: 9, height: 1.62, shoulder: 0.4 };

export interface Subject { x: number; y: number; z: number; speed: number; yaw: number; pitch: number; grounded: boolean; step: number; /** Eye height, lower when seated. */ height: number; /** 0 to 1: how much of the shoulder offset to use. */ aside: number }

/** The camera behind the player: an eased pivot over one shoulder and an arm that shortens before it touches anything. */
export class FollowCamera {
  want = FOLLOW.distance; arm = FOLLOW.distance; yaw = 0; pitch = 0; fov = 60;
  private side = -1; private sideNow = -1; private pivot = new THREE.Vector3(); private height = FOLLOW.height; private fresh = true; private dir = new THREE.Vector3(); private shoulder = new THREE.Vector3();
  constructor(private physics: PhysicsWorld) {}
  reset(): void { this.fresh = true; }
  swap(): void { this.side *= -1; }
  zoom(steps: number): void { this.want = clamp(this.want + steps * 0.45, FOLLOW.near, FOLLOW.far); }

  update(cam: THREE.PerspectiveCamera, dt: number, s: Subject, floor: (x: number, z: number) => number, stepMotion: boolean): void {
    if (this.fresh) { this.pivot.set(s.x, s.y, s.z); this.yaw = s.yaw; this.pitch = s.pitch; this.arm = this.want; this.height = s.height; this.fresh = false; }
    // The mouse stays direct, with just enough easing to take out its steps. The pivot trails the player, a little more at speed.
    const m = ease(26, dt); this.yaw += Math.atan2(Math.sin(s.yaw - this.yaw), Math.cos(s.yaw - this.yaw)) * m; this.pitch += (s.pitch - this.pitch) * m;
    const f = ease(s.speed > 5 ? 9 : 12, dt); this.pivot.x += (s.x - this.pivot.x) * f; this.pivot.z += (s.z - this.pivot.z) * f; this.pivot.y += (s.y - this.pivot.y) * ease(s.grounded ? 7 : 14, dt);
    this.height += (s.height - this.height) * ease(4, dt); this.sideNow += (this.side * s.aside - this.sideNow) * ease(6, dt);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), bob = stepMotion && s.grounded ? Math.min(1, s.speed / 4) : 0;
    const head = { x: this.pivot.x, y: this.pivot.y + this.height + Math.cos(s.step * 4 * Math.PI) * -0.011 * bob, z: this.pivot.z };
    // First across to the shoulder, then back, each stopped by whatever is in the way.
    const across = this.sideNow * FOLLOW.shoulder, dx = Math.sign(across) || 1, o = Math.min(Math.abs(across), Math.max(0, this.physics.sweep(head, { x: cy * dx, y: 0, z: -sy * dx }, Math.abs(across) + 0.05) - 0.05));
    this.shoulder.set(head.x + cy * dx * o, head.y, head.z - sy * dx * o); this.dir.set(-sy * cp, -sp, -cy * cp);
    const free = Math.max(0.25, this.physics.sweep(this.shoulder, this.dir, this.want + 0.1) - 0.08), b = Math.min(this.want, free);
    this.arm = b < this.arm ? Math.max(b, this.arm + (b - this.arm) * ease(b < this.arm - 0.02 && free < this.want ? 60 : 9, dt)) : this.arm + (b - this.arm) * ease(3.2, dt); if (this.arm > free) this.arm = free;
    cam.position.copy(this.shoulder).addScaledVector(this.dir, this.arm); cam.position.y = Math.max(cam.position.y, floor(cam.position.x, cam.position.z) + 0.25, 0.3);
    cam.rotation.set(this.pitch, this.yaw + Math.PI, stepMotion ? Math.sin(s.step * 2 * Math.PI) * 0.0016 * bob : 0, 'YXZ');
    const fov = 60 + 4 * clamp((s.speed - 2.6) / 2, 0, 1) + 5 * clamp((s.speed - 5) / 3, 0, 1); this.fov += (fov - this.fov) * ease(3.5, dt);
  }
}
