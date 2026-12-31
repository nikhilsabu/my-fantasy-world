# Muvattupuzha City

A browser-based 3D open world: a fictional Kerala city of 4 km by 4 km that you can walk, fly and drone through. The city, from the river to the shop signs, is generated in code from one seed. Its surfaces use CC0 photographs from Poly Haven and ambientCG.

Phases 1 and 2 of 12 are built: the explorable city, and its roads and architecture. See [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) for what works and what does not yet.

## The real Muvattupuzha

The project is moving to a real place: Muvattupuzha, the city of three rivers, as it could be in 2050. Milestones 1 and 2 are on their own page, `/geography.html`: real terrain, rivers, roads and bridges, then the existing buildings, 33 landmarks and the vegetation. The data comes from OpenStreetMap and Copernicus. What the map does not know is estimated and marked as such. See [PROJECT_STATUS.md](PROJECT_STATUS.md) and [GEOGRAPHY.md](GEOGRAPHY.md).

![Muvattupuzha from the air](docs/screenshots/milestone-2/01-town.jpg)

## Run it

Needs Node 22 or newer and a browser with WebGL 2.

```bash
npm install
npm run dev        # development server
npm run build      # type check and production build
npm run preview    # serve the production build
```

## Controls

| Key | Action |
| --- | --- |
| W A S D, mouse | Move and look |
| Shift | Run, then sprint if held, or fly faster |
| Space / Q | Jump, or rise and descend when flying |
| C | First person, third person, drone |
| E | Sit on a bench or get into a parked auto, and get up again |
| 1 / 2 / 3 | Look around / talk / use the phone |
| Scroll / X | Camera distance / other shoulder |
| F | Free camera |
| V | Cinematic camera: slow and smooth, scroll changes the lens |
| H | Hide or show the display, for screenshots |
| M | City map: click a road or district to travel |
| G | Go to a district or landmark |
| T / R | Change time / weather |
| P | Show or hide the performance panel |
| Esc | Pause and graphics settings: Low, Medium, High, Cinematic |

In the development server only, B shows the debug view and 1 to 5 switch its layers: road boundaries, building footprints, collision boxes, district boundaries and traffic lanes.

## Check it

```bash
npm test                     # city plan, geometry budgets, repeatable generation
npm run build
npm run verify               # plays the built game in Chromium (needs Playwright)
npm run verify:geo           # uses the Muvattupuzha page in Chromium
npm run preview              # leave running, then in another terminal:
HEADED=1 npm run measure -- low   # real frame rate on your graphics card: low, medium, high or cinematic
```

## Documents

- [MASTER_PLAN.md](MASTER_PLAN.md): the long-term specification, Muvattupuzha 2050
- [PROJECT_STATUS.md](PROJECT_STATUS.md): milestones, checks and known limits
- [GEOGRAPHY.md](GEOGRAPHY.md): how the real town is modelled, and what is estimated
- [ARCHITECTURE.md](ARCHITECTURE.md): how the city game is built, and its original 12 phases
- [WORLD_DESIGN.md](WORLD_DESIGN.md): districts, terrain, buildings and visual direction
- [ROAD_NETWORK.md](ROAD_NETWORK.md): roads, bridges, rail and metro corridors
- [ASSET_MANIFEST.md](ASSET_MANIFEST.md): every asset, its source and licence
- [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md): status, test results and measurements

## Screenshots

![Commercial street](docs/screenshots/01-commercial-street.jpg)
![Residential street](docs/screenshots/02-residential-street.jpg)
![Railway station entrance](docs/screenshots/06-station-entrance.jpg)
![Riverfront promenade and footbridge](docs/screenshots/09-riverfront.jpg)

The full set is in [docs/screenshots](docs/screenshots).
