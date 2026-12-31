# Road network

165 km of road, in 818 junctions and 1,258 segments, all in one connected network. Traffic keeps left.

| Class | Lanes | Lane width | Median | Footpath | Length |
| --- | --- | --- | --- | --- | --- |
| National highway | 3 + 3 | 3.6 m | 4 m | 1.5 m | 4.2 km |
| Main road | 2 + 2 | 3.5 m | 2.6 m | 2.8 m | 17.0 km |
| Highway service road | 1 | 3 m | none | 1.4 m | 8.0 km |
| City road | 1 + 1 | 3.5 m | none | 2 m | 39.8 km |
| Residential street | 1 + 1 | 2.9 m | none | none, soil verge and open drain | 61.3 km |
| Village road | 1 + 1 | 2.3 m | none | none, soil verge | 34.5 km |

## Main routes

- **NH 966N**: the north to south highway on the east side.
- **Muvattupuzha Avenue**: the city's spine, from Airport Road through the centre, over the river and into the village.
- **Mahakavi Road** and **Kayal Road**: the northern and southern east to west routes around the centre.
- **Railway Station Road**, **Terminal Road** and **Angadi Road**: the station and bus stand district.
- **Airport Road**, **Harbour Road**, **Theeram Road**, **Malayoram Road**, **Thenpuzha Road**, **Arogya Road** and **Medical College Road**.

Smaller streets take invented house and tree names.

## Rules the generator follows

- Roads cross the river only on bridges, with the deck at least 7.5 m above the water.
- Roads cross the railway on overbridges, except at one marked level crossing.
- Ramps never exceed 11% grade, and roads meet at the same height at every junction.
- NH 966N has no junctions at grade. Eighteen slip roads join it to the service roads on each side, and it passes over Mahakavi Road and Thenpuzha Road with more than 7 m of clearance.
- Corners are rounded to suit the class of road, and zebra crossings, stop lines and lane arrows follow from the junction.
- Two roundabouts, on Mahakavi Road at Muvattupuzha Avenue and at Harbour Road.
- Direction signs only name places that lie ahead.

`tests/plan.test.ts` checks the connections, clearances, gradients, and that every lane leads somewhere.

## Traffic lanes

`src/infrastructure/roads/laneGraph.ts` turns the network into 2,790 directed lanes and 6,419 connectors (straight, left, right, U-turn, merge and diverge). Each lane knows its road, speed and what follows it. Nothing drives on it yet: Phase 8 traffic will.

## Other corridors

- **Railway**: runs north to south with three stations: Muvattupuzha Central, Vadakkarappuram and Thenpuzha. Only Muvattupuzha Central is modelled in detail.
- **Metro**: a viaduct above the Muvattupuzha Avenue median, turning past the bus stand and the railway station to the waterfront. Six stations are planned and shown on the map, but not built.

## Not built yet

Ramped multi-level interchanges, on-road cycle lanes, vehicles that obey the signals, and canals. The promenade has a separate cycle track.
