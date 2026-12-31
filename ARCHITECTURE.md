# Architecture of the original city game

## Goal

An original Kerala city that can be explored in a browser. 1 unit is 1 metre, +x is east, +z is south, and the water level is 0. The same seed (`nila-2026`) always gives the same city.

## How the world is made

Generation runs in this order, so that later steps can only use land that earlier steps left free:

1. **Terrain**: smooth base land with small-scale relief.
2. **Water**: the river is cut into the land as a distance field.
3. **Transport**: railway, metro corridor and main roads, with ramps wherever they cross water or rail.
4. **Streets**: each district adds its own street pattern and joins it to the main network. Loose ends are joined up or finished with a turning circle, and anything unconnected is removed. The lane graph for future traffic is derived from the result.
5. **Plots**: both sides of every road are walked, and plots are claimed on a 2 m occupancy grid.
6. **Buildings, trees and street furniture**: built per area when needed.

The occupancy grid is what prevents buildings from standing on roads, rails, water or each other. Automated tests check the result.

## Runtime architecture

| Part | Where | Role |
| --- | --- | --- |
| Configuration | `src/config` | World size, quality presets, master plan, road classes, sign texts |
| City plan | `src/world/generation` | Builds the plan and turns any 256 m chunk into geometry |
| Worker | `src/world/generation/worker.ts` | Runs all generation off the main thread |
| Streaming | `src/world/chunks/ChunkManager.ts` | Loads and frees 256 chunks, the landmark sites and the promenade, in three detail levels. `InstancePool.ts` draws all plants and street objects as shared instances |
| Transport geometry | `src/infrastructure` | Roads, bridges, railway, metro viaduct, airport, river |
| Buildings | `src/buildings`, `src/world/districts` | Shops, 13 kinds of home, offices, sheds, landmarks, station and bus stand |
| Materials | `src/materials` | One shared material each for city, road, terrain and leaves, with shader-drawn windows, tiles and lane markings |
| Player and cameras | `src/cameras`, `src/characters`, `src/physics` | Rapier character controller and four camera modes. The map is the fifth view |
| Interface | `src/ui`, `src/stores` | HUD, map, travel menu, pause, settings and performance panel, held in Zustand |
| Debug view | `src/debug` | Overlays for road edges, footprints, collision, districts and traffic lanes. Left out of production builds |

### Decisions worth knowing

- **One material for all buildings.** Surface type is a vertex attribute, so a whole chunk is one draw call. This matters most on integrated graphics.
- **Windows and lane markings are drawn in shaders**, not modelled. They stay sharp up close and cost no triangles.
- **Rapier is used directly**, not through `@react-three/rapier`. Colliders arrive from the worker with each chunk, and creating thousands of React components for them would be slow.
- **Surface relief is made at start-up.** Twelve small tiling surfaces (asphalt, plaster, laterite, wood and so on) are computed once and shared through one texture array, so close-up detail costs no download.
- **No Bootstrap.** The brief fixes the stack, and the interface is a thin layer over a canvas with no page grid to lay out.
- **Generated models instead of GLB files.** The game has no downloads beyond the code and fonts. GLB loading arrives when a model needs it.

### Growing to 10 km by 10 km

`WORLD.size` sets the side of the square. The chunk, streaming and plan code read it, but districts, arterials and the river have fixed coordinates in `masterplan.ts`, so a larger city needs new entries there. The full plan takes about 5 seconds to build for 4 km, so at 10 km it should be cached or built by region.

## Phases

| Phase | Scope | State |
| --- | --- | --- |
| 1 | Explorable city, cameras, map, settings | Built |
| 2 | Road and architecture detail | Built |
| 3 | Railway with moving trains | Next. Station and standing trains only |
| 4 | Bus terminal operations | Terminal and standing buses only |
| 5 | Metro | Viaduct only |
| 6 | Airport operations | Terminal, runway and parked aircraft only |
| 7 | River transport | Harbour only |
| 8 | Traffic and pedestrians | Not started |
| 9 | Building interiors | Station hall and bus concourse only |
| 10 | Weather and day/night simulation | Basic states work |
| 11 | Driving | Not started |
| 12 | Polish and optimisation | Not started |
