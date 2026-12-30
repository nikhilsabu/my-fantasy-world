export type RoadClass = 'nh' | 'main' | 'city' | 'street' | 'village';

export interface RoadSpec {
  label: string;
  /** Lanes in each direction. Indian left-hand traffic. */
  lanes: number;
  lane: number;
  median: number;
  shoulder: number;
  footpath: number;
  /** Carriageway half width, metres. */
  half: number;
  lampSpacing: number;
}

const spec = (label: string, lanes: number, lane: number, median: number, shoulder: number, footpath: number, lampSpacing: number): RoadSpec => ({
  label, lanes, lane, median, shoulder, footpath, lampSpacing,
  half: median / 2 + lanes * lane + shoulder,
});

export const ROADS: Record<RoadClass, RoadSpec> = {
  nh: spec('Six-lane national highway', 3, 3.6, 4, 1.6, 1.5, 36),
  main: spec('Four-lane main road', 2, 3.5, 2.6, 0.5, 2.8, 30),
  city: spec('Two-lane city road', 1, 3.5, 0, 0.8, 2, 32),
  street: spec('Residential street', 1, 2.9, 0, 0.3, 0, 40),
  village: spec('Village road', 1, 2.3, 0, 0.2, 0, 55),
};
