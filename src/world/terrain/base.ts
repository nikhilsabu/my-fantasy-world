import { hashString } from '../../utils/rng';
import { fbm, noise2, smoothstep, lerp } from '../../utils/noise';

/**
 * Broad landform shared by ground, roads, rail and buildings. Its gradient is
 * gentle by design, so anything that follows it stays drivable and anything
 * built on it meets the ground.
 */
export class BaseLand {
  private s1: number; private s2: number; private s3: number;
  constructor(seed: string) { this.s1 = hashString(seed + ':land'); this.s2 = hashString(seed + ':hills'); this.s3 = hashString(seed + ':fine'); }

  smooth(x: number, z: number): number {
    let h = 8.6 + 2.4 * noise2(x / 1100, z / 1100, this.s1);
    h -= 3.4 * smoothstep(-1000, -1900, x) * smoothstep(-300, 700, z);
    h += 26 * smoothstep(1350, 2700, x);
    h += 9 * smoothstep(-900, -2100, x) * smoothstep(-300, -900, z) * smoothstep(-1700, -1200, z);
    // Level ground for the station quarter and the airfield.
    const st = smoothstep(420, 230, Math.abs(x + 20)) * smoothstep(-620, -440, z) * smoothstep(960, 780, z);
    h = lerp(h, 9, st);
    const ap = smoothstep(-1180, -1330, z) * smoothstep(1050, 800, x);
    h = lerp(h, 9.6, ap);
    return Math.max(3.2, h);
  }

  /** Local relief: knolls and hillocks, masked out near anything built. */
  relief(x: number, z: number): number {
    const east = smoothstep(1000, 1900, x);
    const luxury = smoothstep(-1150, -1500, x) * smoothstep(-300, -600, z) * smoothstep(-1400, -1150, z);
    const south = smoothstep(1150, 1500, z);
    const amp = 0.8 + 26 * east + 9 * luxury + 3.5 * south;
    const f = fbm(x / 260, z / 260, this.s2, 3);
    return amp * Math.max(-0.12, f) + 0.35 * noise2(x / 23, z / 23, this.s3);
  }
}
