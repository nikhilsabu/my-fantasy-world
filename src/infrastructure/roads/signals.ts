/** Fixed-time traffic signals. The city shader runs the same cycle, so lamps and future traffic agree. */
export const SIGNAL = { cycle: 44, green: 18, amber: 3, clear: 1 } as const;
export type Aspect = 'red' | 'amber' | 'green';

/** What a signal shows. Group 0 is the main axis of the junction, group 1 the crossing one. */
export function aspect(group: 0 | 1, t: number, offset = 0): Aspect {
  const { cycle, green, amber } = SIGNAL, p = (((t + offset - group * (cycle / 2)) % cycle) + cycle) % cycle;
  return p < green ? 'green' : p < green + amber ? 'amber' : 'red';
}
