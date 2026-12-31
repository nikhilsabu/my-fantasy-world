# The geography of Muvattupuzha

How the real town becomes a 3D model, what is measured and what is estimated. Open it with `npm run dev` and go to `/geography.html`.

## Place and scale

- Centre 9.9894229 N, 76.5789749 E (Nehru Circle). The detailed square is 6 km by 6 km.
- 1 unit is 1 metre, +x is east, +z is south, y is metres above sea level. Heights are not exaggerated.
- Coordinates are UTM zone 43N relative to the centre, so "north" is grid north, 0.27 degrees off true north. The position shown on the page corrects for this.

## Sources

| Data | Source | Date |
| --- | --- | --- |
| Roads, rivers, bridges, ponds, land use, names, town limits | OpenStreetMap, ODbL 1.0 | newest element 29 December 2026 |
| Heights | Copernicus DEM GLO-30, 30 m | satellite passes 2010 to 2015 |

Full notices are in [SOURCES.txt](public/geo/muvattupuzha/SOURCES.txt). The page credits both. The extract in the repository holds ids, positions and tags, without the names of map editors.

## How it is built

`tools/geo/build.py` runs in about 25 seconds and writes 4 MB to `public/geo/muvattupuzha`:

1. **Ground.** The satellite height model includes roofs and tree tops. Broad relief is kept and narrow bumps are lowered to the ground around them. The result goes on a 4 m grid. Around the square, a 40 m grid reaches 6 km and a 250 m grid reaches 30 km, so the Western Ghats stand on the horizon.
2. **Rivers.** The water level follows the height model and only ever falls downstream. Banks come from the mapped polygons and the bed is cut below them.
3. **Roads.** Every road keeps its mapped line. All road heights are solved together, so roads that share a junction meet at one height, slopes stay gentle and bridges clear the water. The ground is then shaped to the roads.
4. **Junctions and bridges.** Corners are rounded, medians and islands come from the gaps between carriageways, and decks get parapets, beams, piers and abutments.

The page itself is in `src/geo`. It shares no code with the city game.

## Measured, estimated and invented

| | Basis |
| --- | --- |
| Road lines, junctions, one-way streets, names, river banks, bridge positions and lengths, zebra crossings, traffic lights | OpenStreetMap |
| Hills and valleys | Copernicus, accurate to a few metres |
| Road widths | Estimated from lane count and road class, unless tagged |
| Road slopes | Solved from a 30 m height model. Real gradients will differ |
| Bridge deck heights, spans, piers and parapets | Generic concrete design. Positions are real, the look is not |
| River depth | Assumed |
| River width where only a centre line is mapped (1.9 of 13.8 km in the square, and outside it) | Assumed, 24 m, or outside the square the width at its edge |
| Lane markings, kerbs, ground colours | Typical of Kerala roads, not surveyed |

Two bridges end in open ground because OpenStreetMap has no road beyond them: the south-east end of Murikkallu Bridge and way 970825140. The model does not invent the missing roads.

To correct a road or a name, edit it on OpenStreetMap, fetch a new extract and rebuild. Default widths are in one table at the top of the road section in `build.py`.

## Buildings, landmarks and plants

`tools/geo/town.py` runs after `build.py`, in about 12 seconds. It writes `town.json`, `plants.bin` and `land.bin`, and a count of every decision in `tools/geo/town-report.json`.

| | Basis |
| --- | --- |
| Outline and position of 2,618 buildings | OpenStreetMap. Outlines that overlap a road are trimmed |
| 428 buildings at places mapped as a point or as grounds | The place is real, the building is estimated |
| 2,914 homes on streets without mapped buildings | Estimated, and marked so in the data and on the card |
| Floors | Mapped for 130 buildings, otherwise estimated |
| Look of every building | Our own design for its type, not a likeness |
| Shop names | OpenStreetMap. Names on private houses are left out |
| Woods, farmland and rubber areas | Mapped where tagged. Otherwise estimated from land use, slope and distance to water |
| Single trees and crops | Estimated, apart from 6 fields with a mapped crop |

The landmarks are a separate list, `tools/geo/landmarks.json`: map id, type, name, description and, where one was used, the web page the text comes from. To add a landmark, add a line and rebuild.

To change the estimates, edit `ESTIMATED_HOMES`, `TREES` and `BUSHES` at the top of `town.py` and rebuild. To replace an estimated home by the real one, draw the building on OpenStreetMap, fetch a new extract and rebuild.

## Against the map

The model from above, with the raw OpenStreetMap lines drawn over it in red. The method is independent of the build: `tools/geo/check.py` shares no code with it.

![Model from above with the raw map lines on top](docs/screenshots/milestone-1/check-town.jpg)

## Rebuild and check

```bash
pip install numpy scipy shapely pyproj tifffile imagecodecs pillow mapbox_earcut
python tools/geo/fetch.py                 # height tiles; pass a new .osm file to update the map
python tools/geo/build.py
python tools/geo/town.py                  # buildings, landmarks and plants
python tools/geo/check.py                 # compares the model with the raw map
npm test                                  # includes tests/geography.test.ts and tests/town.test.ts
npm run build && npm run verify:geo       # uses the page in Chromium (needs Playwright)
node scripts/geo-shots.mjs                # pictures of the geography
node scripts/town-shots.mjs               # pictures of the town (needs npm run preview -- --port 4173)
```
