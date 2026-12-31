# Muvattupuzha 2050

The real town of Muvattupuzha in Kerala, the city of three rivers, as a 3D place you can fly over and walk through in the browser. It is growing towards the town as it could be in 2050.

Milestones 1 and 2 of 8 are built: real terrain, rivers, roads and bridges, then the existing buildings, 33 landmarks and the vegetation, over 6 km by 6 km. The data comes from OpenStreetMap and Copernicus. What the map does not know is estimated and marked as such. See [PROJECT_STATUS.md](PROJECT_STATUS.md) for what works and what does not yet.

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

| From the air | Action |
| --- | --- |
| Drag | Turn |
| Scroll or pinch | Zoom |
| Right-drag | Move |
| Click a building or a road | Show its card |
| Walk here | Go down to the street |

| On foot | Action |
| --- | --- |
| W A S D | Walk |
| Shift | Run |
| Drag | Look around |
| Back to the air | Leave the street |

**Go to…** lists the landmarks, bridges and places. **Detail** sets Low, Medium, High, Ultra or automatic, and shows the frames per second.

## Check it

```bash
npm test             # the map data, buildings, plants and routes
npm run build
npm run verify       # uses the built page in Chromium (needs Playwright, about 7 minutes)
```

## Documents

- [MASTER_PLAN.md](MASTER_PLAN.md): the long-term specification
- [PROJECT_STATUS.md](PROJECT_STATUS.md): milestones, checks and known limits
- [GEOGRAPHY.md](GEOGRAPHY.md): how the town is modelled, and what is estimated
- [ASSET_MANIFEST.md](ASSET_MANIFEST.md): every asset, its source and licence

## The earlier city

Until 31 December 2026 this repository also held a game set in an invented Kerala city, first called Nila City. It was removed when the real town became the main page. All of it, with its walking character and photographed surfaces, is still in the history at commit `4901bb7`. To look at it: `git checkout 4901bb7`.
