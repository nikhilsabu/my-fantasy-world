# Development progress

## Phase 2: roads and architecture (30 December 2026)

### Audit of Phase 1, and what was fixed

| Found | Now |
| --- | --- |
| Streets that stopped dead or ran beside each other | Joined, removed, or finished with a turning circle |
| The highway met side roads at grade | Service roads and 18 slip roads, no junctions at grade |
| Junctions were overlapping rectangles | Rounded corners, crossings, stop lines and arrows |
| Homes and shops repeated a few boxes | 13 kinds of home, 22 shop trades, larger commerce and civic buildings |
| Trees and street objects were part of each area's mesh | Shared instances with their own detail levels |
| Cars, autos and scooters had body panels facing inwards | Fixed |

### Works

- **Roads**: six road classes, 165 km, footpaths, drains, kerbs, medians, markings, signals that change, two roundabouts and turning circles
- **Traffic lanes**: 2,790 connected lanes with speeds and turns, ready for traffic in Phase 8
- **Bridges**: highway flyovers, road bridges over railway and river, an underpass, and a walkable arched footbridge
- **Buildings**: 6,078 plots with entrances, boundaries, planting and parking
- **Landmarks**: private hospital, public garden, college, second school, civil station, community hall and convention centre added. All landmark buildings have a sign, a road connection and a step-free entrance
- **Street furniture**: lamps, poles and wires, transformers, bus shelters, bins, benches, signs, stalls and parked vehicles, placed by rules that keep gates and crossings clear
- **Planting**: 12 kinds with wind and detail levels
- **Central Park** and the **riverfront promenade**, both walkable
- **Materials**: twelve surfaces with close-up relief, weathering and wet-road response
- **Performance panel**: press P. Hidden by default
- **Debug view** in the development server: keys B and 1 to 5

### Not built, or only partly

- Nothing drives or walks yet. Signals change, but no traffic obeys them.
- Buildings cannot be entered, apart from the station hall and the bus concourse. The landmark entrances are ready for Phase 9.
- The boat jetty has no boats. There are no canals, multi-level interchanges or on-road cycle lanes.
- Street lamps glow at night but do not light the road strongly. That belongs to Phase 10.
- The metro is still a viaduct without stations.
- All models are generated in code. No GLB models are used yet.
- There is no sound, and no touch or gamepad control.

### Checks

| Check | Result |
| --- | --- |
| Type check and production build | Pass |
| `npm test` | 17 of 17 |
| `npm run verify`: Chromium, Low setting | 41 of 41 |

`npm test` checks that every road joins one network, plots never overlap roads, rail, water or each other, flyovers and rail bridges have clearance, every lane leads somewhere and keeps left, neighbouring homes differ, and that sampled areas have no plants on roads or rails and no street objects in the lanes.

`npm run verify` covers arriving on foot in all 18 districts, every key, the station walk, the station's step-free ramp, the Nila Avenue bridge, the promenade and its footbridge, running at shop fronts, freeing memory when the setting changes, and an empty error console. These runs also found, and led to fixing, a railing that blocked the footbridge and a car parked on an arrival point.

More than 60 views were checked by eye. That is a sample, not the whole city. The ten required pictures are in `docs/screenshots`.

### Performance

**The frame rate targets are not verified.** The test machine has no graphics card and draws in software, at 2 to 7 frames per second. That says nothing about an Intel UHD 630. To measure on a real machine, press P in the game, or run `npm run build`, `npm run preview`, and then `HEADED=1 npm run measure -- low`.

Drawing cost does not depend on the machine:

| Setting | Place | Draw calls | Triangles | Phase 1 triangles |
| --- | --- | --- | --- | --- |
| Low | Station Road | 118 | 394,000 | 399,000 |
| Low | City centre | 150 | 428,000 | 421,000 |
| Low | Village | 108 | 384,000 | 534,000 |
| Low | Flying at 120 m | 92 | 299,000 | 281,000 |
| Medium | Station Road | 249 | 1,138,000 | 1,219,000 |
| Medium | City centre | 332 | 1,066,000 | 958,000 |
| Medium | Village | 244 | 927,000 | 1,562,000 |
| Medium | Flying at 120 m | 167 | 856,000 | 518,000 |

The city now has far more in it for about the same cost on Low. Geometry takes 25 MB on Low and 56 MB on Medium. JavaScript memory was 43 to 61 MB. High was not measured in this phase.

### Known issues

- The download is 5.9 MB (2.1 MB compressed), mostly the physics engine and Three.js.
- The first load took 16 to 22 seconds on the software renderer with other work running.
- The Malayalam texts need a check by a fluent reader. The letters join and display correctly, but the wording has not been confirmed.

## Phase 1: explorable city (30 December 2026)

Terrain, river, 18 districts, streaming, five views, collision, map and settings. Merged in pull request 1. Everything from Phase 1 still works, with the same controls.

## Next: Phase 3, railway

Moving trains, platform operation and the two smaller stations.
