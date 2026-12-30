# Project status

Updated 30 December 2026. The specification is [MASTER_PLAN.md](MASTER_PLAN.md): Nila City, Muvattupuzha 2050.

| Milestone | State |
| --- | --- |
| 1. Terrain, rivers, roads, junctions, bridges | Done. Approved on 30 December 2026 |
| 2. Existing buildings, landmarks, vegetation | Built and tested. Waiting for Nikhil's visual check |
| 3. Futuristic districts | Not started |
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

## Milestone 2: what exists

- 5,960 buildings: 2,618 on outlines from the map, 428 at places the map knows only as a point or as grounds, and 2,914 **estimated** homes along streets where the map has no buildings yet.
- 33 real landmarks, each with a description, Explore (stand in front of it) and Navigate (the way along the roads from Nehru Circle). Malayalam names are shown only where the map has them.
- Houses, shops, flats, schools, hospitals, offices, churches, temples, mosques, bus stands and markets, with recessed windows, sunshades, shutters, shop names from the map, compound walls and gates.
- About 144,500 trees and shrubs: coconut and areca palms, mango, jackfruit, banyan, rubber, bamboo, banana, bushes and flowers. Paddy, pineapple and grass grow around the viewer.
- A switch that hides the estimated homes, a card on every building that says what is mapped and what is estimated, and four detail levels: Low, Medium, High and Ultra. Automatic detail follows the frame rate.
- Walls stop the walker. The Old Muvattupuzha Bridge now stands on three arches.

## Checks on 30 December 2026

| Check | Result |
| --- | --- |
| Unit tests | 32 of 32 passed, 7 of them for the town: no building on a road or in water, all buildings grounded, estimates flagged, no names on private houses, no plants on roads, buildings or water, a way to every landmark |
| Page in Chromium (`npm run verify:geo`) | All passed: views, cards, landmarks, Explore, Navigate, hiding the estimated homes, detail levels, six bridges walked end to end, walls tested at 151 buildings. Tested at 1280, 820 and 390 px wide. No console errors |
| The city game (`npm run verify`) | 53 of 53 passed, but not on the first run. See Known limits |
| Development server | Both pages open without console errors |
| Production build | Passes |

Milestone 1 measured the roads and rivers against the raw map: 11,629 mapped road points within 8 cm, and 98.3% of mapped water is water in the model. The roads and rivers have not changed since, and that comparison was not repeated.

Drawing load at High in the pictures below: 98 to 510 draw calls and 0.7 to 1.4 million triangles.

## Known limits

- **Frame rate is not measured on real graphics.** The test machine draws in software, at 1 to 3 frames per second. The Intel UHD 630 target of 30 FPS on Low is unproven.
- **The buildings are not likenesses.** Position and outline come from the map where the card says so. Walls, colours, roofs, domes and towers are our own design.
- **Half the buildings are estimated homes.** They stand where a street has no mapped buildings, and are not real houses.
- Only 130 buildings have a mapped number of floors. The other heights are estimates by type and size.
- Only 6 fields have a mapped crop. Paddy on level fields, pineapple on slopes and the 259 hectares of rubber are estimates.
- 129 outlines were trimmed because they overlapped a road. 15 outlines that covered whole grounds were replaced by a building of ordinary size. 284 buildings stand on steep ground, on tall foundations.
- Navigate follows one-way streets, as a car would, so a short walk can show a longer way.
- One check of the city game, arriving on foot in the Traditional Kerala Village, failed once when two groups of checks ran side by side, and passed when run again alone. This milestone does not change the city game. The cause is not known.
- Road widths, bridge heights and most bridge designs are estimates. The arches of the old bridge are documented in number, not in shape.
- The height model has one value per 30 m, so small cuttings, walls and embankments are missing. One mapped residential street climbs at 26%, which is probably an error in the heights.
- 1.9 of the 13.8 km of river in the square has no mapped banks. Its width is assumed, 24 m.
- Murikkallu Bridge and one small bridge end in open ground, because the map has no road beyond them.
- There are no people, vehicles, electric poles or cables on this page yet.
- Malayalam names come from OpenStreetMap and have not been proofread.

## Next

1. Nikhil checks the town and names any building or landmark that looks wrong.
2. Measure the frame rate on Low on the target laptop.
3. Milestone 3: futuristic districts.
