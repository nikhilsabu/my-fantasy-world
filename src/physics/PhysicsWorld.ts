import RAPIER from '@dimforge/rapier3d-compat';
import { PLANT_STRIDE, type Plant } from '../nature/trees';
import type { UnitData } from '../world/generation/chunk';

export interface Vec { x: number; y: number; z: number }
/** A box near the player, with its half sizes and heading. */
export interface Box extends Vec { w: number; h: number; d: number; yaw: number }
/** Trunk radius in metres at normal size. Other plants can be walked through. */
const TRUNK: Partial<Record<Plant, number>> = { palm: 0.19, areca: 0.11, mango: 0.36, jack: 0.38, banyan: 0.95, rubber: 0.18 };

/** Static city colliders, streamed with street-detail chunks, plus a kinematic walker. */
export class PhysicsWorld {
  readonly world: RAPIER.World;
  private bodies = new Map<string, RAPIER.RigidBody>();
  private body: RAPIER.RigidBody;
  private capsule: RAPIER.Collider;
  private walker: RAPIER.KinematicCharacterController;
  readonly halfHeight = 0.58; readonly radius = 0.3; private probe = new RAPIER.Ball(0.2); private still = { x: 0, y: 0, z: 0, w: 1 };

  static async create(): Promise<PhysicsWorld> { await RAPIER.init(); return new PhysicsWorld(); }
  private constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.capsule = this.world.createCollider(RAPIER.ColliderDesc.capsule(this.halfHeight, this.radius), this.body);
    const w = this.walker = this.world.createCharacterController(0.03);
    w.enableAutostep(0.46, 0.18, false); w.enableSnapToGround(0.42); w.setMaxSlopeClimbAngle((52 * Math.PI) / 180); w.setMinSlopeSlideAngle((58 * Math.PI) / 180); w.setSlideEnabled(true);
  }
  /** `treeDensity` is the share of trees drawn, so that no trunk is solid without being seen. */
  addUnit(u: UnitData, treeDensity = 1): void {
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
    for (const [p, r] of Object.entries(TRUNK) as [Plant, number][]) {
      const a = u.plants[p];
      for (let i = 0; i < a.length / PLANT_STRIDE; i++) { if ((i * 0.61803) % 1 >= treeDensity) continue; const q = i * PLANT_STRIDE, k = a[q + 4]!; this.world.createCollider(RAPIER.ColliderDesc.cylinder(1.8, r * k).setTranslation(a[q]!, a[q + 1]! + 1.7, a[q + 2]!), b); }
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
  /** How far a ball the size of the camera can travel before it touches something, or `max`. Things around the start are ignored. */
  sweep(o: Vec, d: Vec, max: number): number {
    const inside = new Set<number>(); this.world.intersectionsWithShape(o, this.still, this.probe, (c) => { inside.add(c.handle); return true; }, undefined, undefined, this.capsule);
    return this.world.castShape(o, this.still, d, this.probe, 0, max, true, undefined, undefined, this.capsule, undefined, inside.size ? (c) => !inside.has(c.handle) : undefined)?.time_of_impact ?? max;
  }
  /** Boxes that reach within `r` metres of a point. */
  boxesNear(o: Vec, r: number, f: (b: Box) => void): void {
    this.world.collidersWithAabbIntersectingAabb(o, { x: r, y: 0.6, z: r }, (c) => { if (c.shapeType() === RAPIER.ShapeType.Cuboid) { const t = c.translation(), q = c.rotation(), e = c.halfExtents(); if (e) f({ x: t.x, y: t.y, z: t.z, w: e.x, h: e.y, d: e.z, yaw: 2 * Math.atan2(q.y, q.w) }); } return true; });
  }
  dispose(): void { this.world.free(); }
}
