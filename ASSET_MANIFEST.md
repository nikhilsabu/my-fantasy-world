# Asset manifest

Nothing in Phases 1 and 2 was downloaded from a model, texture or sound library.

## Made for this project

| Asset | Source |
| --- | --- |
| Buildings, vehicles, trains, aircraft, trees, people, street furniture | Generated in code (`src/buildings`, `src/vehicles`, `src/nature`, `src/characters`, `src/infrastructure`) |
| Wall, road, ground, water and leaf textures | Generated when the game starts (`src/materials/textures.ts`, `src/materials/surfaces.ts`) |
| Close-up relief for asphalt, concrete, plaster, brick, laterite, stone, wood, grass, soil, rust, terracotta and bark | Computed when the game starts (`src/materials/surfaces.ts`) |
| Shop, station and direction signs | Drawn when the game starts from the texts in `src/config/signs.ts` |
| Sky, clouds, hills and rain | Shaders (`src/world/environment`, `src/weather`) |

Business, street and place names are invented for the game or are general words. Buildings suggest Kerala styles and do not copy particular real buildings. No logos or liveries of real operators are used.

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
