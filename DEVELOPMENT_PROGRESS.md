# Development progress

## Phase 1: explorable city (30 December 2026)

### Works

- 4 km by 4 km city with 18 districts, 158 km of connected road and 5,718 plots, repeatable from one seed
- Terrain, the Nila with bridges, railway corridor and metro viaduct
- Detailed station and bus stand district with walkable halls, stairs and footbridges
- 19 landmark sites, including the airport, hospital, university, stadium, mall, temple, church, mosque and harbour
- Streaming in three detail levels, with old areas freed from memory
- First-person, third-person, free-flying and drone cameras, plus the city map
- Collision with ground, buildings, walls, stairs and parked vehicles
- Minimap, compass, place, time and weather display, travel menu, pause menu, frame rate counter
- Low, Medium and High graphics settings, with resolution that adapts to the frame rate
- Basic time of day and five weather states

### Not built, or only partly

- Trains, buses, cars and aircraft stand still. There is no traffic and there are no pedestrians.
- The metro is a viaduct only, without stations or trains.
- Only the station hall and the bus concourse can be entered.
- Traffic signals do not change.
- There are no canals, highway interchanges or river boats in service.
- Water shows sky colour and glints, not true reflections.
- There is no sound, and no touch or gamepad control.
- No GLB models are used yet.

### Checks run on the final build

| Check | Result |
| --- | --- |
| Type check and production build | Pass |
| `npm test`: plan rules, geometry budgets, repeatability | 11 of 11 |
| `npm run verify`: Chromium, Low setting | 39 of 39 |

`verify` covers arriving on foot in all 18 districts, every key, jumping and sprinting, walking from the road through the station and over the footbridge, crossing the Nila Avenue bridge, running into eight shop fronts, freeing memory when the graphics setting changes, and an empty error console.

More than 30 views were also checked by eye for floating or overlapping objects. That is a sample, not the whole city.

### Performance

**The frame rate targets are not verified.** The test machine has no graphics card and draws in software, at 1 to 7 frames per second. That says nothing about an Intel UHD 630. To measure on a real machine, run `npm run build`, `npm run preview`, and then `HEADED=1 npm run measure -- low`.

Drawing cost does not depend on the machine:

| Setting | Place | Draw calls | Triangles |
| --- | --- | --- | --- |
| Low | Station Road | 97 | 399,000 |
| Low | City centre | 110 | 421,000 |
| Low | Village | 104 | 534,000 |
| Low | Flying at 120 m | 87 | 281,000 |
| Medium | Station Road | 258 | 1,219,000 |
| Medium | City centre | 272 | 958,000 |
| Medium | Village | 231 | 1,562,000 |
| Medium | Flying at 120 m | 155 | 518,000 |
| High | Station Road | at least 236 | at least 1,334,000 |
| High | Village | at least 191 | at least 2,415,000 |

High had not finished loading its outer areas when measured, so its real numbers are larger. City geometry takes 26 MB on Low and 34 MB on Medium. JavaScript memory was 48 to 54 MB.

### Known issues

- The download is 5.6 MB (2.0 MB compressed), mostly the physics engine and Three.js.
- The first load took 13 to 19 seconds on the software renderer, about 5 of them building the city plan.
- The village is the heaviest place because of its coconut groves.
- The Malayalam texts need a check by a fluent reader.

## Next: Phase 2, roads and architecture

Highway interchanges and slip roads, footpaths and drains on smaller streets, more building types, and lighter palms for the village.
