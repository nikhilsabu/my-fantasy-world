import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import modelUrl from '../assets/character.glb?url';

export const CLIPS = ['idle', 'look', 'walk', 'run', 'sprint', 'turnL', 'turnR', 'jump', 'fall', 'land', 'sitDown', 'sit', 'talk', 'phone', 'enter', 'drive', 'exit'] as const;
export type Clip = (typeof CLIPS)[number];
/** Ground speed in m/s at which each gait was made. Feet stay planted because the cycle always runs at distance / stride. */
const GAIT = { walk: 1.7, run: 4.4, sprint: 7.6 };
/** Height of the toe joint above the ground when the foot is flat. */
const SOLE = 0.029;
const UPPER = /^(spine_0[123]|neck_01|head|clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/;

export interface Motion {
  x: number; y: number; z: number; yaw: number; yawRate: number; speed: number; grounded: boolean; vy: number;
  /** A scripted movement, such as sitting down, played at an exact time instead of walking. */
  play: { clip: Clip; t: number } | null;
  /** Something done with the upper body while standing or walking. */
  gesture: 'talk' | 'phone' | null;
  look: boolean;
  /** Where the head should turn, relative to the world, or null to face ahead. */
  gaze: { yaw: number; pitch: number } | null;
  /** Height of the floor for each foot; null leaves the feet where the movement puts them. */
  floor: ((x: number, z: number) => number) | null; feetLift: number; visible: boolean;
}
type Weights = Record<Clip, number>;
const zero = () => Object.fromEntries(CLIPS.map((c) => [c, 0])) as Weights;
const UP = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), vd = new THREE.Vector3(), ve = new THREE.Vector3(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const clamp = THREE.MathUtils.clamp, ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt), step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Turns a bone by a rotation given in world space, and brings its children along. */
function turnWorld(b: THREE.Object3D, q: THREE.Quaternion): void { b.parent!.getWorldQuaternion(qa); b.quaternion.premultiply(qa.clone().invert().multiply(q).multiply(qa)); b.updateWorldMatrix(false, true); }

/** The player's character: a skinned model with blended movement, planted feet and a mundu that swings. Faces +z. */
export class Explorer {
  readonly root = new THREE.Group();
  readonly length: Weights = zero();
  /** Live values, read by the tests. */
  readonly debug = { weights: zero(), footDrop: [0, 0], clips: 0 };
  private mixer: THREE.AnimationMixer; private act = {} as Record<Clip, THREE.AnimationAction>; private upper: Record<'talk' | 'phone', THREE.AnimationAction>;
  private w = zero(); private phase = 0; private time = 0; private rest = 0; private air = 0; private landed = 9; private impact = 0; private share = { talk: 0, phone: 0 }; private lookFor = 0; private lookAt = 9;
  private bones: Record<string, THREE.Bone> = {}; private clean: { b: THREE.Bone; p: THREE.Vector3; q: THREE.Quaternion }[] = []; private legs: { t: THREE.Bone; c: THREE.Bone; f: THREE.Bone; b: THREE.Bone; drop: number }[]; private cloth: { a: THREE.Bone; b: THREE.Bone; n: THREE.Vector3 }[] = [];
  private faces: { m: THREE.Mesh; d: Record<string, number> }[] = []; private phone: THREE.Object3D | null = null; private blob: THREE.Mesh; private materials: THREE.MeshStandardMaterial[] = [];
  private ground = 0; private sink = 0; private headYaw = 0; private headPitch = 0; private blink = 2; private px = 0; private pz = 0; private lean = 0; private vel = new THREE.Vector2(); private tilt = new THREE.Vector2(); private swing = new THREE.Vector2();

  constructor(scene: THREE.Object3D, clips: THREE.AnimationClip[], private maxAnisotropy = 4) {
    this.root.add(scene); this.root.name = 'explorer';
    let hair: THREE.SkinnedMesh | null = null;
    scene.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones[o.name] = o as THREE.Bone;
      const m = o as THREE.SkinnedMesh; if (!m.isMesh) return;
      m.frustumCulled = false; m.receiveShadow = true; const a = m.material as THREE.MeshStandardMaterial; this.materials.push(a);
      for (const t of [a.map, a.normalMap]) if (t) t.anisotropy = this.maxAnisotropy;
      if (a.name === 'Hair') { a.transparent = false; a.alphaTest = 0.6; a.side = THREE.DoubleSide; hair = m; }
      if (m.morphTargetDictionary && m.morphTargetInfluences) this.faces.push({ m, d: m.morphTargetDictionary });
      if (o.name.startsWith('Phone') || o.parent?.name.startsWith('Phone')) this.phone = o;
    });
    // Hair is drawn twice: solid strands first, then their soft edges blended over what is behind them.
    if (hair) { const h = hair as THREE.SkinnedMesh, soft = h.clone(), a = (h.material as THREE.MeshStandardMaterial).clone(); a.transparent = true; a.alphaTest = 0.03; a.depthWrite = false; soft.material = a; soft.bind(h.skeleton, h.bindMatrix); soft.renderOrder = 1; soft.name = 'HairEdges'; soft.frustumCulled = false; h.parent!.add(soft); this.faces.push({ m: soft, d: h.morphTargetDictionary! }); }
    this.clean = Object.values(this.bones).map((b) => ({ b, p: b.position.clone(), q: b.quaternion.clone() }));
    this.mixer = new THREE.AnimationMixer(scene);
    const find = (n: string) => { const c = clips.find((q) => q.name === n); if (!c) throw new Error(`The character file has no "${n}" movement`); return c; };
    for (const n of CLIPS) { const c = find(n), a = (this.act[n] = this.mixer.clipAction(c)); a.timeScale = 0; a.setEffectiveWeight(0); a.play(); this.length[n] = c.duration; }
    const half = (n: 'talk' | 'phone') => { const c = find(n), a = this.mixer.clipAction(new THREE.AnimationClip(`${n}-upper`, c.duration, c.tracks.filter((t) => UPPER.test(t.name)))); a.timeScale = 0; a.setEffectiveWeight(0); a.play(); return a; };
    this.upper = { talk: half('talk'), phone: half('phone') };
    const B = (n: string) => { const b = this.bones[n]; if (!b) throw new Error(`The character file has no "${n}" bone`); return b; };
    this.legs = ['l', 'r'].map((s) => ({ t: B(`thigh_${s}`), c: B(`calf_${s}`), f: B(`foot_${s}`), b: B(`ball_${s}`), drop: 0 }));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; this.cloth.push({ a: B(`mundu_${i}_a`), b: B(`mundu_${i}_b`), n: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)) }); }
    // A soft contact shadow. It keeps the feet on the ground on Low, where there is no shadow map.
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.45, 'rgba(0,0,0,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.blob.renderOrder = 2; this.root.add(this.blob);
  }

  /** Fits the character to a graphics preset. */
  configure(o: { shadows: boolean; envLighting: boolean }): void {
    this.root.traverse((m) => { if ((m as THREE.Mesh).isMesh && m !== this.blob) m.castShadow = o.shadows && m.name !== 'HairEdges'; });
    // Metal is only a reflection, so without reflections the kasavu falls back to a yellow thread colour.
    for (const m of this.materials) if (m.metalnessMap) m.metalness = o.envLighting ? 1 : 0.15;
    (this.blob.material as THREE.MeshBasicMaterial).opacity = o.shadows ? 0.3 : 0.62;
  }

  /** Forgets old speed and height, for a jump to another part of the city. */
  place(x: number, y: number, z: number): void { this.px = x; this.pz = z; this.ground = y; this.vel.set(0, 0); this.tilt.set(0, 0); this.swing.set(0, 0); this.sink = 0; for (const l of this.legs) l.drop = 0; }

  update(dt: number, m: Motion): void {
    if (dt <= 0) return;
    this.time += dt; const t = zero(), L = this.length;
    // --- which movements, and how much of each
    this.air = m.grounded || m.play ? 0 : this.air + dt; this.landed += dt;
    if (!m.grounded) this.impact = Math.min(this.impact, m.vy); else if (this.impact < -2.5 && !m.play) { this.landed = 0; this.impact = 0; } else this.impact = 0;
    const v = m.speed, still = v < 0.12;
    this.rest = still && m.grounded && !m.play && !m.gesture ? this.rest + dt : 0; if (!still || m.play || m.gesture) this.lookFor = 0;
    if (m.look) { this.lookFor = L.look; this.lookAt = 0; }
    if (this.rest > this.lookAt + 9 && !this.lookFor) { this.lookFor = L.look; this.lookAt = this.rest; }
    if (this.rest === 0) this.lookAt = 3 + Math.random() * 5;
    let rate = 9;
    if (m.play) { t[m.play.clip] = 1; rate = 14; }
    else if (this.air > 0.09 || (!m.grounded && m.vy > 1)) { const up = this.air < L.jump ? 1 - step(L.jump - 0.18, L.jump, this.air) : 0, jump = m.vy > 0 || this.air < L.jump ? up : 0; t.jump = jump; t.fall = 1 - jump; rate = 16; }
    else {
      const go = step(0.06, 0.7, v), run = step(2.3, 3.7, v), fast = step(5.2, 7.2, v), turn = still ? step(0.35, 1.4, Math.abs(m.yawRate)) : 0;
      t.walk = go * (1 - run); t.run = go * run * (1 - fast); t.sprint = go * run * fast;
      t[m.yawRate > 0 ? 'turnL' : 'turnR'] = (1 - go) * turn; const calm = (1 - go) * (1 - turn), look = this.lookFor > 0 ? step(0, 0.5, Math.min(this.lookFor, L.look - this.lookFor + 0.3)) : 0; t.look = calm * look; t.idle = calm * (1 - look);
      if (this.landed < L.land) { const k = (1 - step(L.land * 0.55, L.land, this.landed)) * (still ? 1 : 0.35); for (const c of CLIPS) t[c] *= 1 - k; t.land = k; rate = 22; }
    }
    this.lookFor = Math.max(0, this.lookFor - dt);
    let sum = 0; const k = ease(rate, dt); for (const c of CLIPS) { this.w[c] += (t[c] - this.w[c]) * k; if (this.w[c] < 0.002) this.w[c] = 0; sum += this.w[c]; }
    const W = this.w, stride = W.walk * GAIT.walk * L.walk + W.run * GAIT.run * L.run + W.sprint * GAIT.sprint * L.sprint;
    if (stride > 0.02) this.phase += Math.min(v / stride, 2.6) * dt; else if (W.turnL + W.turnR > 0.02) this.phase += (Math.abs(m.yawRate) / (Math.PI / 2)) * dt; this.phase %= 1;
    let n = 0;
    for (const c of CLIPS) {
      const a = this.act[c], w = this.w[c] / (sum || 1); this.debug.weights[c] = w; a.setEffectiveWeight(w); if (!w) continue; n++;
      a.time = m.play?.clip === c ? clamp(m.play.t, 0, L[c] - 1e-3) : c === 'walk' || c === 'run' || c === 'sprint' || c === 'turnL' || c === 'turnR' ? this.phase * L[c] : c === 'jump' ? Math.min(this.air, L.jump - 1e-3) : c === 'land' ? Math.min(this.landed, L.land - 1e-3) : c === 'look' ? clamp(L.look - this.lookFor, 0, L.look - 1e-3) : c === 'idle' || c === 'fall' ? this.time % L[c] : a.time;
    }
    for (const g of ['talk', 'phone'] as const) { const s = (this.share[g] += ((m.gesture === g && (!m.play || m.play.clip === 'sit') ? 1 : 0) - this.share[g]) * ease(6, dt)), a = this.upper[g]; a.setEffectiveWeight(s < 0.01 ? 0 : s / (1.02 - s)); a.time = this.time % L[g]; if (s >= 0.01) n++; }
    // The mixer only writes values that changed, so the corrections of the last frame are taken off first.
    this.debug.clips = n; for (const c of this.clean) { c.b.position.copy(c.p); c.b.quaternion.copy(c.q); } this.mixer.update(dt); for (const c of this.clean) { c.p.copy(c.b.position); c.q.copy(c.b.quaternion); }
    if (this.phone) this.phone.visible = this.share.phone > 0.35;

    // --- place in the world: the body eases over steps instead of jumping up them
    const floor = m.floor && m.grounded && !m.play ? m.floor(m.x, m.z) : m.y, target = Math.abs(floor - m.y) < 0.3 ? floor : m.y;
    if (Math.abs(target - this.ground) > 1.2 || !m.grounded) this.ground = target; else this.ground += (target - this.ground) * ease(m.play ? 30 : 13 + v * 5, dt);
    this.lean += (clamp(-m.yawRate * v * 0.011, -0.2, 0.2) - this.lean) * ease(6, dt);
    this.root.position.set(m.x, this.ground, m.z); this.root.rotation.set(0, m.yaw, this.lean, 'YXZ'); this.root.visible = m.visible; this.root.updateMatrixWorld(true);
    this.gaze(dt, m, v); this.plant(dt, m); this.sway(dt, m); this.face(dt, m);
    this.blob.visible = m.grounded; this.blob.position.y = 0.015 - (this.sink < 0 ? this.sink * 0.2 : 0);
  }

  private gaze(dt: number, m: Motion, v: number): void {
    let y = 0, p = 0;
    if (m.gaze && !m.gesture && this.w.look < 0.2) { const d = wrap(m.gaze.yaw - m.yaw); if (Math.abs(d) < 2.05) { const k = v > 3 ? 0.35 : 0.72; y = clamp(d, -1.05, 1.05) * k; p = clamp(-m.gaze.pitch, -0.45, 0.4) * k * 0.7; } }
    const k = ease(4.5, dt); this.headYaw += (y - this.headYaw) * k; this.headPitch += (p - this.headPitch) * k;
    if (Math.abs(this.headYaw) + Math.abs(this.headPitch) < 0.01) return;
    va.set(1, 0, 0).applyAxisAngle(UP, m.yaw + this.headYaw);
    for (const b of ['neck_01', 'head']) { qb.setFromAxisAngle(UP, this.headYaw / 2); qc.setFromAxisAngle(va, this.headPitch / 2); turnWorld(this.bones[b]!, qc.multiply(qb)); }
  }

  /** Raises or lowers each foot to the floor under it, bends the knees to match and drops the hips when a leg cannot reach. */
  private plant(dt: number, m: Motion): void {
    const k = ease(16 + m.speed * 4, dt); let low = 0;
    this.legs.forEach((l, i) => {
      let want = 0;
      if (m.play) want = m.feetLift; else if (m.floor && m.grounded) { l.f.getWorldPosition(va); const h = m.floor(va.x, va.z) - this.ground; want = Math.abs(h) < 0.45 ? h : 0; }
      l.drop += (want - l.drop) * k;
      // Whatever the blend does, the ball of the foot stops at the floor under it.
      if (!m.play && m.floor && m.grounded) { l.b.getWorldPosition(va); const f = m.floor(va.x, va.z); if (Math.abs(f - this.ground) < 0.45) l.drop = Math.max(l.drop, Math.min(f + SOLE - va.y, 0.3)); }
      this.debug.footDrop[i] = l.drop; low = Math.min(low, l.drop);
    });
    this.sink += (low - this.sink) * k;
    if (Math.abs(this.sink) < 0.003 && this.legs.every((l) => Math.abs(l.drop) < 0.003)) return;
    const hips = this.bones.pelvis!; hips.parent!.getWorldQuaternion(qa).invert(); hips.position.add(vd.set(0, this.sink, 0).applyQuaternion(qa)); hips.updateWorldMatrix(false, true);
    for (const l of this.legs) {
      const a = l.t.getWorldPosition(va), b = l.c.getWorldPosition(vb), c = l.f.getWorldPosition(vc), keep = l.f.getWorldQuaternion(new THREE.Quaternion()); vd.copy(c); vd.y += l.drop - this.sink;
      const A = a.distanceTo(b), B = b.distanceTo(c), d = clamp(a.distanceTo(vd), Math.abs(A - B) + 0.02, (A + B) * 0.9995), u = ve.copy(b).sub(a), w = c.clone().sub(b), n = u.clone().cross(w); if (n.lengthSq() < 1e-8) n.set(1, 0, 0).applyQuaternion(this.root.quaternion); n.normalize();
      const bend = Math.PI - Math.acos(clamp((A * A + B * B - d * d) / (2 * A * B), -1, 1)); turnWorld(l.c, qb.setFromAxisAngle(n, bend - u.angleTo(w)));
      const from = l.f.getWorldPosition(new THREE.Vector3()).sub(a).normalize(), to = vd.clone().sub(a).normalize(); turnWorld(l.t, qb.setFromUnitVectors(from, to));
      l.f.parent!.getWorldQuaternion(qa); l.f.quaternion.copy(qa.invert().multiply(keep)); l.f.updateWorldMatrix(false, true);
    }
  }

  /** The hem lags behind changes of speed and stirs a little in the air. */
  private sway(dt: number, m: Motion): void {
    const vx = (m.x - this.px) / dt, vz = (m.z - this.pz) / dt, jump = Math.hypot(vx, vz) > 25, k = ease(10, dt), ox = this.vel.x, oz = this.vel.y; this.px = m.x; this.pz = m.z;
    if (!jump) { this.vel.x += (vx - this.vel.x) * k; this.vel.y += (vz - this.vel.y) * k; }
    const gust = 0.018 * Math.sin(this.time * 1.3) + 0.012 * Math.sin(this.time * 3.1 + 1), tx = clamp((-(this.vel.x - ox) / dt) * 0.02, -0.22, 0.22) + gust, tz = clamp((-(this.vel.y - oz) / dt) * 0.02, -0.22, 0.22) + gust * 0.5;
    const h = Math.min(dt, 1 / 30); this.swing.x += ((tx - this.tilt.x) * 90 - this.swing.x * 9) * h; this.swing.y += ((tz - this.tilt.y) * 90 - this.swing.y * 9) * h; this.tilt.addScaledVector(this.swing, h);
    this.tilt.set(clamp(this.tilt.x, -0.3, 0.3), clamp(this.tilt.y, -0.3, 0.3)); if (m.play && this.tilt.length() > 0.03) this.tilt.multiplyScalar(0.8);
    for (const c of this.cloth) { const n = va.copy(c.n).applyAxisAngle(UP, m.yaw), out = n.x * this.tilt.x + n.z * this.tilt.y, g = out > 0 ? 1 : 0.15; vb.set(-this.tilt.y, 0, this.tilt.x); const a = vb.length() * g; if (a < 0.002) continue; vb.normalize(); turnWorld(c.a, qb.setFromAxisAngle(vb, a * 0.3)); turnWorld(c.b, qb.setFromAxisAngle(vb, a * 0.7)); }
  }

  private face(dt: number, m: Motion): void {
    this.blink -= dt; if (this.blink < -0.16) this.blink = 1.6 + Math.random() * 3.6;
    const b = this.blink < 0 ? 1 - Math.abs(this.blink + 0.08) / 0.08 : 0, s = this.share.talk, q = this.time, jaw = s * Math.max(0, 0.2 + 0.24 * Math.sin(q * 21) * Math.sin(q * 5.3 + 0.4) + 0.12 * Math.sin(q * 13)) * (Math.sin(q * 1.9 + 0.3) > -0.55 ? 1 : 0.3), smile = 0.12 + s * 0.12, brow = s * 0.3 * Math.max(0, Math.sin(q * 1.1)) + (m.look ? 0.2 : 0);
    for (const f of this.faces) for (const [n, v] of [['blink', b], ['jaw', jaw], ['smile', smile], ['brow', brow]] as const) { const i = f.d[n]; if (i !== undefined) f.m.morphTargetInfluences![i] = v; }
  }
  /** Where the walking cycle is, 0 to 1. */
  get cycle(): number { return this.phase; }
  /** World position of a bone. */
  bone(n: string): THREE.Vector3 { return this.bones[n]!.getWorldPosition(new THREE.Vector3()); }
}

let shared: Promise<Explorer> | null = null;
/** Loaded once and kept for the whole visit, so changing the graphics preset does not fetch it again. */
export function loadExplorer(): Promise<Explorer> {
  return (shared ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(modelUrl).then((g) => new Explorer(g.scene, g.animations)).catch((e: Error) => { shared = null; throw new Error(`The character could not be loaded. ${e.message}`); }));
}
