# Asset manifest

Two things start from outside libraries: the player character and the surface photographs. Everything else is made in this project.
The player character and the Muvattupuzha map data start from outside sources. Everything else is made in this project.

## Made for this project

| Asset | Source |
| --- | --- |
| Buildings, vehicles, trains, aircraft, trees, street furniture | Generated in code (`src/buildings`, `src/vehicles`, `src/nature`, `src/infrastructure`) |
| Signs, noise, water and leaf textures | Generated when the game starts (`src/materials/textures.ts`) |
| Road markings, patches, stains, tyre marks, dust, puddles and weathering | Shaders (`src/materials/library.ts`) |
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

## Surface photographs (`src/assets/textures`, 14 MB)

Packed at 1024 and 512 pixels into compressed texture arrays by `tools/textures/build.py`. They ship with the game; nothing is loaded from the two sites while playing. Neither site requires attribution, but the authors are named here.

| Surface | Asset | Author | Licence |
| --- | --- | --- | --- |
| asphalt | [asphalt_04](https://polyhaven.com/a/asphalt_04) | Poly Haven: Jenelle van Heerden, Sergej Majboroda | CC0 1.0 |
| crazed | [Asphalt026A](https://ambientcg.com/view?id=Asphalt026A) | ambientCG (Lennart Demes) | CC0 1.0 |
| concrete | [concrete_wall_008](https://polyhaven.com/a/concrete_wall_008) | Poly Haven: Dario Barresi, Charlotte Baglioni | CC0 1.0 |
| plaster | [painted_plaster_wall](https://polyhaven.com/a/painted_plaster_wall) | Poly Haven: Amal Kumar | CC0 1.0 |
| mossy | [worn_mossy_plasterwall](https://polyhaven.com/a/worn_mossy_plasterwall) | Poly Haven: Amal Kumar | CC0 1.0 |
| painted | [painted_concrete](https://polyhaven.com/a/painted_concrete) | Poly Haven: Dario Barresi, Dimitrios Savva | CC0 1.0 |
| paver | [brick_pavement_03](https://polyhaven.com/a/brick_pavement_03) | Poly Haven: Charlotte Baglioni | CC0 1.0 |
| laterite | [red_sandstone_wall](https://polyhaven.com/a/red_sandstone_wall) | Poly Haven: Amal Kumar | CC0 1.0 |
| tile | [clay_roof_tiles_03](https://polyhaven.com/a/clay_roof_tiles_03) | Poly Haven: Amal Kumar | CC0 1.0 |
| rust | [rusty_metal_04](https://polyhaven.com/a/rusty_metal_04) | Poly Haven: Amal Kumar | CC0 1.0 |
| shutter | [painted_metal_shutter](https://polyhaven.com/a/painted_metal_shutter) | Poly Haven: Dario Barresi, Rico Cilliers, Charlotte Baglioni | CC0 1.0 |
| corrugated | [corrugated_iron_02](https://polyhaven.com/a/corrugated_iron_02) | Poly Haven: Jenelle van Heerden, Sergej Majboroda | CC0 1.0 |
| aluminium | [Metal009](https://ambientcg.com/view?id=Metal009) | ambientCG (Lennart Demes) | CC0 1.0 |
| wood | [wood_planks](https://polyhaven.com/a/wood_planks) | Poly Haven: Amal Kumar | CC0 1.0 |
| grass | [Grass004](https://ambientcg.com/view?id=Grass004) | ambientCG (Lennart Demes) | CC0 1.0 |
| verge | [Ground003](https://ambientcg.com/view?id=Ground003) | ambientCG (Lennart Demes) | CC0 1.0 |
| soil | [red_laterite_soil_stones](https://polyhaven.com/a/red_laterite_soil_stones) | Poly Haven: Amal Kumar | CC0 1.0 |
| mud | [brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) | Poly Haven: Rob Tuytel | CC0 1.0 |
| sand | [coast_sand_01](https://polyhaven.com/a/coast_sand_01) | Poly Haven: Rob Tuytel | CC0 1.0 |
| bark | [bark_brown_02](https://polyhaven.com/a/bark_brown_02) | Poly Haven: Rob Tuytel | CC0 1.0 |
| brick | [large_red_bricks](https://polyhaven.com/a/large_red_bricks) | Poly Haven: Rob Tuytel | CC0 1.0 |
| stone | [old_sandstone_02](https://polyhaven.com/a/old_sandstone_02) | Poly Haven: Dimitrios Savva | CC0 1.0 |
| manhole | [ManholeCover009](https://ambientcg.com/view?id=ManholeCover009) | ambientCG (Lennart Demes) | CC0 1.0 |
| grate | [Grate001](https://ambientcg.com/view?id=Grate001) | ambientCG (Lennart Demes) | CC0 1.0 |
| pothole | [AsphaltDamage001](https://ambientcg.com/view?id=AsphaltDamage001) | ambientCG (Lennart Demes) | CC0 1.0 |
| leak | [Leaking003](https://ambientcg.com/view?id=Leaking003) | ambientCG (Lennart Demes) | CC0 1.0 |
| leaves | [LeafSet018](https://ambientcg.com/view?id=LeafSet018) | ambientCG (Lennart Demes) | CC0 1.0 |
| leaves | [LeafSet022](https://ambientcg.com/view?id=LeafSet022) | ambientCG (Lennart Demes) | CC0 1.0 |

The colour of paint, plaster and tiles comes from the game. The photograph gives the detail.
## Muvattupuzha map data (`public/geo/muvattupuzha`, `tools/geo/source`)

| Data | Source | Licence |
| --- | --- | --- |
| Roads, rivers, bridges, buildings, landmarks, land use, names | © OpenStreetMap contributors | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived files are offered under the same licence |
| Heights | Copernicus DEM GLO-30, © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA | Free use with attribution |

The models of buildings, trees and crops on this page are generated in code by `src/geo`. They use no outside models or photographs.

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
| Basis Universal transcoder, shipped with three | | Apache 2.0 |
| react, react-dom | 19.3.1 | MIT |
| @react-three/fiber | 9.8.2 | MIT |
| @react-three/drei | 10.7.9 | MIT |
| zustand | 5.1.1 | MIT |
| @dimforge/rapier3d-compat | 0.21.0 | Apache 2.0 |

## Adding an asset

Add a row here with its name, author, link, licence and any attribution text before committing the file. Do not add assets whose licence forbids commercial use or redistribution.
