# Asset manifest

The player character and the Muvattupuzha map data start from outside sources. Everything else is made in this project.

## Made for this project

| Asset | Source |
| --- | --- |
| Buildings, vehicles, trains, aircraft, trees, street furniture | Generated in code (`src/buildings`, `src/vehicles`, `src/nature`, `src/infrastructure`) |
| Wall, road, ground, water and leaf textures | Generated when the game starts (`src/materials/textures.ts`, `src/materials/surfaces.ts`) |
| Close-up relief for asphalt, concrete, plaster, brick, laterite, stone, wood, grass, soil, rust, terracotta and bark | Computed when the game starts (`src/materials/surfaces.ts`) |
| Shop, station and direction signs | Drawn when the game starts from the texts in `src/config/signs.ts` |
| Sky, clouds, hills and rain | Shaders (`src/world/environment`, `src/weather`) |

Business, street and place names are invented for the game or are general words. Buildings suggest Kerala styles and do not copy particular real buildings. No logos or liveries of real operators are used.

## Player character (`src/assets/character.glb`, 1.6 MB)

An original young Kerala man, built by the scripts in `tools/character` with Blender 5.3. It is not a likeness of a real person.

| Part | Source | Licence |
| --- | --- | --- |
| Body mesh, shape targets, skeleton and weights, base skins, eyes, teeth, brows, lashes | MakeHuman, by Data Collection AB, Joel Palmius and Jonas Hauquier. Read from the packages `anny` 0.6.2 and `ara3d-data` 1.4.0 | CC0 1.0 |
| Hair cards, and the shirt cut taken from a suit | MakeHuman community packs hair01 and suits01 (authors include culturalibre, Margaret Toigo, Elvaerwyn, mindfront) | CC0 1.0 |
| Face shapes for blinking, talking and smiling | MakeHuman face units, by Mika Suominen | CC0 1.0 |
| Face mix, skin tone, beard, shirt cloth, rolled cuffs, mundu and kasavu border, sandals, watch, phone | Made for this project (`tools/character/build.py`) | Project |
| All 17 movements | Made for this project from calculations, no motion capture (`tools/character/animate.py`) | Project |

To rebuild it: `python tools/character/make.py OUT`, then `node tools/character/pack.mjs OUT/raw.glb src/assets/character.glb`. The sources and versions are named at the top of each script.

## Muvattupuzha map data (`public/geo/muvattupuzha`, `tools/geo/source`)

| Data | Source | Licence |
| --- | --- | --- |
| Roads, rivers, bridges, land use, names | © OpenStreetMap contributors | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived files are offered under the same licence |
| Heights | Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA | Free use with attribution |

The page shows both credits. Keep them visible. Full notices: `public/geo/muvattupuzha/SOURCES.txt`.

## Fonts

| Font | Licence | Use |
| --- | --- | --- |
| Anek Malayalam 6.0.0 (`@fontsource/anek-malayalam`) | SIL Open Font License 1.1 | Interface, Malayalam and English signs |
| Anek Devanagari 6.0.0 (`@fontsource/anek-devanagari`) | SIL Open Font License 1.1 | Hindi on station signs |

## Libraries

| Library | Version | Licence |
| --- | --- | --- |
| three | 0.188.0 | MIT |
| react, react-dom | 19.3.1 | MIT |
| @react-three/fiber | 9.8.2 | MIT |
| @react-three/drei | 10.7.9 | MIT |
| zustand | 5.1.1 | MIT |
| @dimforge/rapier3d-compat | 0.21.0 | Apache 2.0 |

## Adding an asset

Add a row here with its name, author, link, licence and any attribution text before committing the file. Do not add assets whose licence forbids commercial use or redistribution.
