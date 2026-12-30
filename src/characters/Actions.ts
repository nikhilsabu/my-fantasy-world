import type { Box, PhysicsWorld } from '../physics/PhysicsWorld';
import type { Clip, Explorer } from './Explorer';

export interface Spot { kind: 'bench' | 'auto'; label: string; x: number; y: number; z: number; yaw: number; /** Seat height above the floor. */ seat: number }
type Phase = 'go' | 'turn' | 'in' | 'on' | 'out';
interface Body { x: number; y: number; z: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), smooth = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, near = (a: number, b: number, e = 0.02) => Math.abs(a - b) < e;
/** Pelvis position in the seated movements, measured from where the character stood. */
const SIT_BACK = 0.33, SIT_SEAT = 0.455, DRIVE = { side: 0.72, back: 0.1, seat: 0.55 };

/** Sitting on benches and getting in and out of parked autos: walk to the place, turn, then play the movement. */
export class Actions {
  phase: Phase | null = null; spot: Spot | null = null; t = 0; clip: Clip = 'sit'; lift = 0; feet = 0;
  private sx = 0; private sz = 0; private patience = 0;
  constructor(private physics: PhysicsWorld, private who: Explorer) {}
  get busy(): boolean { return this.phase !== null; }
  get seated(): boolean { return this.phase === 'on'; }

  /** The nearest thing to sit on or in, found by the size of its solid box, so furniture from every district works. */
  find(p: Body, yaw: number): Spot | null {
    let best: Spot | null = null, score = 2.1;
    this.physics.boxesNear({ x: p.x, y: p.y + 0.6, z: p.z }, 2, (b: Box) => {
      const bench = near(b.h, 0.25) && b.w > 0.8 && b.w < 1.1 && b.d > 0.23 && b.d < 0.3, auto = near(b.w, 0.65) && near(b.h, 0.85) && near(b.d, 1.3); if (!bench && !auto) return;
      const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = p.x - b.x, dz = p.z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c, y = b.y - b.h; if (Math.abs(y - p.y) > 0.5) return;
      let face = b.yaw, x: number, z: number;
      if (bench) { const flat = near(b.d, 0.275, 0.01), back = lz < 0; if (back && !flat) return; if (back) face += Math.PI; const along = Math.max(-b.w + 0.35, Math.min(b.w - 0.35, lx)); x = b.x + along * c; z = b.z - along * s; }
      else { if (lx > 0.3) return; x = b.x; z = b.z; }
      const d = Math.hypot(p.x - x, p.z - z), facing = Math.cos(Math.atan2(x - p.x, z - p.z) - yaw), q = d - facing * 0.4; if (d > 2.1 || q > score) return;
      score = q; best = { kind: bench ? 'bench' : 'auto', label: bench ? 'Sit down' : 'Get into the auto', x, y, z, yaw: face, seat: bench ? (near(b.d, 0.275, 0.01) ? 0.5 : 0.475) : 0.68 };
    });
    return best;
  }
  /** Where the character stands before the movement starts, and where it is anchored once seated. */
  private place(s: Spot, seated: boolean): [number, number] {
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), rx = -fz, rz = fx;
    if (s.kind === 'bench') { const f = seated ? SIT_BACK + 0.03 : 0.6; return [s.x + fx * f, s.z + fz * f]; }
    const r = seated ? DRIVE.side : 1.02, f = 0.12 + DRIVE.back; return [s.x + rx * r + fx * f, s.z + rz * r + fz * f];
  }
  start(s: Spot): void { this.spot = s; this.phase = 'go'; this.t = 0; this.patience = 0; this.lift = this.feet = 0; }
  leave(): void { if (this.phase === 'on') { this.phase = 'out'; this.t = 0; } else if (this.phase === 'go' || this.phase === 'turn') this.stop(); }
  stop(): void { this.phase = null; this.spot = null; this.lift = this.feet = 0; }

  /** Moves the player through the action. Returns the wanted walking direction while going to the spot. */
  update(dt: number, p: Body, face: number): { walk: [number, number] | null; face: number | null; play: { clip: Clip; t: number } | null } {
    const s = this.spot!, L = this.who.length, stand = this.place(s, false), seat = this.place(s, true), bench = s.kind === 'bench'; this.t += dt;
    if (this.phase === 'go') {
      const dx = stand[0] - p.x, dz = stand[1] - p.z, d = Math.hypot(dx, dz); this.patience += dt;
      if (d < 0.14 || (d < 0.45 && this.patience > 2)) { this.phase = 'turn'; this.t = 0; this.sx = p.x; this.sz = p.z; } else if (this.patience > 5) { this.stop(); return { walk: null, face: null, play: null }; } else return { walk: [dx / d, dz / d], face: null, play: null };
    }
    if (this.phase === 'turn') {
      const k = smooth(this.t / 0.45), g = bench ? seat : stand; p.x = this.sx + (g[0] - this.sx) * k; p.z = this.sz + (g[1] - this.sz) * k;
      if (k >= 1 && Math.abs(wrap(s.yaw - face)) < 0.05) { this.phase = 'in'; this.t = 0; } return { walk: null, face: s.yaw, play: null };
    }
    const into: Clip = bench ? 'sitDown' : 'enter', hold: Clip = bench ? 'sit' : 'drive', off = bench ? s.seat - SIT_SEAT : s.seat - DRIVE.seat, back = bench ? L.sitDown : L.exit; let clip: Clip = hold, t = this.t % L[hold], k = 1;
    if (this.phase === 'in') { clip = into; t = this.t; k = smooth((this.t / L[into] - 0.25) / 0.5); if (this.t >= L[into]) { this.phase = 'on'; this.t = 0; clip = hold; t = 0; k = 1; } }
    else if (this.phase === 'out') { clip = bench ? 'sitDown' : 'exit'; t = bench ? back - this.t : this.t; k = 1 - smooth((this.t / back - 0.25) / 0.55); }
    if (!bench) { p.x = stand[0] + (seat[0] - stand[0]) * k; p.z = stand[1] + (seat[1] - stand[1]) * k; }
    this.lift = off * k; this.feet = bench ? -this.lift : 0; if (!bench) this.feet = 0.1 * k;
    if (this.phase === 'out' && this.t >= back) this.stop();
    return { walk: null, face: s.yaw, play: { clip, t } };
  }
}
