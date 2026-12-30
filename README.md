# Nila City

A browser-based 3D open world: a fictional Kerala city of 4 km by 4 km that you can walk, fly and drone through. Everything, from the river to the shop signs, is generated in code from one seed.

This is Phase 1 of 12, the explorable city. See [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md) for what works and what does not yet.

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
| Shift | Sprint, or fly faster |
| Space / Q | Jump, or rise and descend when flying |
| C | First person, third person, drone |
| F | Free camera |
| M | City map: click a road or district to travel |
| G | Go to a district or landmark |
| T / R | Change time / weather |
| Esc | Pause and graphics settings |

## Check it

```bash
npm test                     # city plan, geometry budgets, repeatable generation
npm run build
npm run verify               # plays the built game in Chromium (needs Playwright)
npm run preview              # leave running, then in another terminal:
HEADED=1 npm run measure -- low   # real frame rate on your graphics card: low, medium or high
```

## Documents

- [MASTER_PLAN.md](MASTER_PLAN.md): architecture and the 12 phases
- [WORLD_DESIGN.md](WORLD_DESIGN.md): districts, terrain, buildings and visual direction
- [ROAD_NETWORK.md](ROAD_NETWORK.md): roads, bridges, rail and metro corridors
- [ASSET_MANIFEST.md](ASSET_MANIFEST.md): every asset, its source and licence
- [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md): status, test results and measurements

## Screenshots

![Railway Station Road](docs/screenshots/station-road.jpg)
![The station and bus stand district](docs/screenshots/station-district.jpg)
![The Nila and Nila Avenue bridge](docs/screenshots/river-bridge.jpg)
![The village](docs/screenshots/village.jpg)
