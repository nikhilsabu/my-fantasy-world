export type RoadClass = 'nh' | 'main' | 'service' | 'city' | 'street' | 'village';

/** A configurable road profile. Every width is in metres. */
export interface RoadSpec {
  label: string;
  /** Lanes in each direction. Indian left-hand traffic. */
  lanes: number;
  lane: number;
  median: number;
  shoulder: number;
  /** Raised footpath on both sides. On the highway this is the crash barrier strip. */
  footpath: number;
  /** Carriageway half width. */
  half: number;
  lampSpacing: number;
  /** Covered drains run under the footpath edge; open drains are a kerbside channel. */
  drain: 'covered' | 'channel' | 'none';
  /** Red soil or gravel verge beside the asphalt. */
  verge: number;
  /** Kerb radius where the road meets another. */
  corner: number;
  /** Design speed in km/h, carried into the lane data. */
  speed: number;
}

type In = Omit<RoadSpec, 'half'>;
const spec = (s: In): RoadSpec => ({ ...s, half: s.median / 2 + s.lanes * s.lane + s.shoulder });

export const ROADS: Record<RoadClass, RoadSpec> = {
  nh: spec({ label: 'Six-lane national highway', lanes: 3, lane: 3.6, median: 4, shoulder: 1.6, footpath: 1.5, lampSpacing: 36, drain: 'none', verge: 0, corner: 12, speed: 80 }),
  main: spec({ label: 'Four-lane main road', lanes: 2, lane: 3.5, median: 2.6, shoulder: 0.5, footpath: 2.8, lampSpacing: 30, drain: 'covered', verge: 0, corner: 7, speed: 50 }),
  service: spec({ label: 'Highway service road', lanes: 1, lane: 3, median: 0, shoulder: 0.4, footpath: 1.4, lampSpacing: 36, drain: 'covered', verge: 0, corner: 6, speed: 40 }),
  city: spec({ label: 'Two-lane city road', lanes: 1, lane: 3.5, median: 0, shoulder: 0.8, footpath: 2, lampSpacing: 32, drain: 'covered', verge: 0, corner: 6, speed: 40 }),
  street: spec({ label: 'Residential street', lanes: 1, lane: 2.9, median: 0, shoulder: 0.3, footpath: 0, lampSpacing: 40, drain: 'channel', verge: 0.9, corner: 4, speed: 30 }),
  village: spec({ label: 'Village road', lanes: 1, lane: 2.3, median: 0, shoulder: 0.2, footpath: 0, lampSpacing: 55, drain: 'none', verge: 1.3, corner: 3.5, speed: 25 }),
};
/** Order used by the road shader to look up lane layouts. */
export const ROAD_ORDER: RoadClass[] = ['nh', 'main', 'service', 'city', 'street', 'village'];

/** The highway corridor: where service roads run and how it crosses other roads. */
export const HIGHWAY = {
  /** Centre of the service road, measured from the highway centre. */
  service: 21.2,
  /** Half length of the open viaduct either side of a flyover crossing. */
  viaduct: 74,
  /** Clear height above the road below, plus the depth of deck and girders. */
  clearance: 5.6, deck: 1.7,
  slip: 46, taper: 52,
};
