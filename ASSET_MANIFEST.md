# Asset manifest

The map data and the font come from outside sources. Everything else is made in this project.

## Made for this project

| Asset | Source |
| --- | --- |
| Buildings, bridges, landmarks | Generated in code (`src/geo/architecture.ts`, `src/geo/roads.ts`) |
| Trees, bushes and crops | Generated in code (`src/geo/flora.ts`), with leaves drawn when the page starts (`src/geo/foliage.ts`) |
| Signs | Drawn when the page starts, from the names in the map data |
| Ground, water, sky and road surfaces | Shaders (`src/geo`) |

The look of the buildings is our own design for each type. It does not copy the real ones.

## Muvattupuzha map data (`public/geo/muvattupuzha`, `tools/geo/source`)

| Data | Source | Licence |
| --- | --- | --- |
| Roads, rivers, bridges, buildings, landmarks, land use, names | © OpenStreetMap contributors | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived files are offered under the same licence |
| Heights | Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA | Free use with attribution |

The page shows both credits. Keep them visible. Full notices: `public/geo/muvattupuzha/SOURCES.txt`.

## Fonts

| Font | Licence | Use |
| --- | --- | --- |
| Anek Malayalam 6.0.0 (`@fontsource/anek-malayalam`) | SIL Open Font License 1.1 | Interface, Malayalam and English signs |

## Libraries

| Library | Version | Licence |
| --- | --- | --- |
| three | 0.188.0 | MIT |
| react, react-dom | 19.3.1 | MIT |
| @react-three/fiber | 9.8.2 | MIT |
| zustand | 5.1.1 | MIT |

## Adding an asset

Add a row here with its name, author, link, licence and any attribution text before committing the file. Do not add assets whose licence forbids commercial use or redistribution.
