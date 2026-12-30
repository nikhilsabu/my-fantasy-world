import RAPIER from '@dimforge/rapier3d-compat';
import type { UnitData } from '../world/generation/chunk';

/** Static city colliders, streamed with street-detail chunks, plus a kinematic walker. */
export class PhysicsWorld {
  readonly world: RAPIER.World;
  private bodies = new Map<string, RAPIER.RigidBody>();
  private body: RAPIER.RigidBody;
  private capsule: RAPIER.Collider;
  private walker: RAPIER.KinematicCharacterController;
  readonly halfHeight = 0.58; readonly radius = 0.3;

  static async create(): Promise<PhysicsWorld> { await RAPIER.init(); return new PhysicsWorld(); }
  private constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.capsule = this.world.createCollider(RAPIER.ColliderDesc.capsule(this.halfHeight, this.radius), this.body);
    const w = this.walker = this.world.createCharacterController(0.03);
    w.enableAutostep(0.46, 0.18, false); w.enableSnapToGround(0.42); w.setMaxSlopeClimbAngle((52 * Math.PI) / 180); w.setMinSlopeSlideAngle((58 * Math.PI) / 180); w.setSlideEnabled(true);
  }
  addUnit(u: UnitData): void {
    this.removeUnit(u.key);
    if (!u.solids) return;
    const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    if (u.terrain) this.world.createCollider(RAPIER.ColliderDesc.trimesh(u.terrain.position, u.terrain.index).setTranslation(u.origin[0], 0, u.origin[1]), b);
    if (u.walk && u.walk.length) { const n = u.walk.length / 3, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; this.world.createCollider(RAPIER.ColliderDesc.trimesh(u.walk, idx), b); }
    const s = u.solids;
    for (let i = 0; i < s.length; i += 7) {
      if (s[i + 3]! < 0.005 || s[i + 4]! < 0.005 || s[i + 5]! < 0.005) continue;
      const y = s[i + 6]! / 2;
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(s[i + 3]!, s[i + 4]!, s[i + 5]!).setTranslation(s[i]!, s[i + 1]!, s[i + 2]!).setRotation({ x: 0, y: Math.sin(y), z: 0, w: Math.cos(y) }), b);
    }
    this.bodies.set(u.key, b);
  }
  removeUnit(key: string): void { const b = this.bodies.get(key); if (b) { this.world.removeRigidBody(b); this.bodies.delete(key); } }
  /** Centre, half sizes and heading of every loaded box. Used by the debug view. */
  eachBox(f: (x: number, y: number, z: number, w: number, h: number, d: number, yaw: number) => void): void { this.world.colliders.forEach((c) => { if (c.shapeType() !== RAPIER.ShapeType.Cuboid) return; const t = c.translation(), r = c.rotation(), e = c.halfExtents(); if (e) f(t.x, t.y, t.z, e.x, e.y, e.z, 2 * Math.atan2(r.y, r.w)); }); }
  has(key: string): boolean { return this.bodies.has(key); }
  get colliderCount(): number { return this.world.colliders.len(); }
  step(dt: number): void { this.world.timestep = Math.min(0.05, Math.max(0.001, dt)); this.world.step(); }
  /** Feet position in, feet position out. */
  move(feet: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }): { x: number; y: number; z: number; grounded: boolean } {
    const o = this.halfHeight + this.radius + 0.02;
    this.body.setTranslation({ x: feet.x, y: feet.y + o, z: feet.z }, false); this.capsule.setTranslation({ x: feet.x, y: feet.y + o, z: feet.z });
    this.walker.computeColliderMovement(this.capsule, d, undefined, undefined, (c) => c.handle !== this.capsule.handle);
    const m = this.walker.computedMovement();
    return { x: feet.x + m.x, y: feet.y + m.y, z: feet.z + m.z, grounded: this.walker.computedGrounded() };
  }
  /** Distance to the first surface along a ray, or `max`. */
  ray(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, max: number): number { return this.world.castRay(new RAPIER.Ray(o, d), max, true, undefined, undefined, this.capsule)?.timeOfImpact ?? max; }
  dispose(): void { this.world.free(); }
}
