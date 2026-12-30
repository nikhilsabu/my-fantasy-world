# Project status

Updated 30 December 2026. The specification is [MASTER_PLAN.md](MASTER_PLAN.md): Nila City, Muvattupuzha 2050.

| Milestone | State |
| --- | --- |
| 1. Terrain, rivers, roads, junctions, bridges | Built and tested. Waiting for Nikhil's visual check |
| 2. Existing buildings, landmarks, vegetation | Not started |
| 3. Futuristic districts | Not started. Must not start before Milestone 1 is approved |
| 4. Traffic and people | Not started on the real map |
| 5. Rail, metro, airport, river transport | Not started on the real map |
| 6. Weather and light | Not started on the real map |
| 7. Cinematic cameras and interface | Not started, apart from the views below |
| 8. Performance and deployment | Not started |

The earlier fictional city still runs unchanged at `/`. The real town is a separate page at `/geography.html`. Whether it replaces the fictional city is an open decision.

## Milestone 1: what exists

- 6 km by 6 km of real ground at true scale, with the hills out to 30 km around it.
- The Muvattupuzha, Kaliyar, Thodupuzha and Kothamangalam rivers, meeting at Triveni Sangamam, plus 14.8 km of streams and canals and 96 ponds.
- 255 km of road in its mapped position: 1,107 junctions, 28 medians and islands, 50 zebra crossings and 6 sets of traffic lights.
- 13 bridges, 6 of them over the rivers.
- Five views, a list of places to go to, names in English and Malayalam, a card for every road with a link to OpenStreetMap, the town limits, and walking on foot, including over the bridges.

Method, sources and estimates: [GEOGRAPHY.md](GEOGRAPHY.md).

## Checks on 30 December 2026

| Check | Result |
| --- | --- |
| Position of roads against the raw map | 11,629 mapped points, all within 8 cm. No road missing |
| Curves between those points | Eased by at most 1.9 m |
| Junctions | All 1,322 shared points meet, with no gap or step |
| Rivers against the mapped banks | 98.3% of mapped water is water in the model, 100% away from the banks |
| Clearance under the river bridges | 5.1 m or more |
| Ground showing through roads | 6 of 151,411 samples |
| Unit tests | 24 of 24 passed, 7 of them for the geography |
| Page in Chromium | All views, road card, menu and zoom work. All six river bridges can be walked end to end. Tested at 1280, 820 and 390 px wide. No console errors |
| The city game (`npm run verify`) | 53 of 53 passed |
| Production build | Passes |

Drawing load: 80 to 411 draw calls and 560,000 to 670,000 triangles, depending on the view.

## Known limits

- **Frame rate is not measured on real graphics.** The test machine draws in software. The Intel UHD 630 target of 30 FPS is unproven, and there is no Low setting on this page yet.
- Road widths, bridge heights and bridge design are estimates. The bridges are generic concrete ones, not likenesses.
- The height model has one value per 30 m, so small cuttings, walls and embankments are missing. One mapped residential street climbs at 26%, which is probably an error in the heights.
- 1.9 of the 13.8 km of river in the square has no mapped banks. Its width is assumed, 24 m.
- Murikkallu Bridge and one small bridge end in open ground, because the map has no road beyond them.
- There are no buildings or trees yet, so the town looks bare. That is Milestone 2.
- Malayalam names come from OpenStreetMap and have not been proofread.

## Next

1. Nikhil checks the geography and names anything that does not match the town he knows.
2. Measure the frame rate on the target laptop.
3. Milestone 2: mapped buildings, landmarks and vegetation.
