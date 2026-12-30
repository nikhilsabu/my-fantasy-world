# Road network

158 km of road, in 905 junctions and 1,220 segments, all in one connected network. Traffic keeps left.

| Class | Lanes | Lane width | Median | Footpath | Length |
| --- | --- | --- | --- | --- | --- |
| National highway | 3 + 3 | 3.6 m | 4 m | 1.5 m | 4.2 km |
| Main road | 2 + 2 | 3.5 m | 2.6 m | 2.8 m | 17.0 km |
| City road | 1 + 1 | 3.5 m | none | 2 m | 40.2 km |
| Residential street | 1 + 1 | 2.9 m | none | none | 62.8 km |
| Village road | 1 + 1 | 2.3 m | none | none | 33.9 km |

## Main routes

- **NH 966N**: the north to south highway on the east side.
- **Nila Avenue**: the city's spine, from Airport Road through the centre, over the river and into the village.
- **Mahakavi Road** and **Kayal Road**: the northern and southern east to west routes around the centre.
- **Railway Station Road**, **Terminal Road** and **Angadi Road**: the station and bus stand district.
- **Airport Road**, **Harbour Road**, **Theeram Road**, **Malayoram Road**, **Thenpuzha Road**, **Arogya Road** and **Medical College Road**.

Smaller streets take invented house and tree names.

## Rules the generator follows

- Roads cross the river only on bridges, with the deck at least 7.5 m above the water.
- Roads cross the railway on overbridges, except at one marked level crossing.
- Ramps never exceed 11% grade, and roads meet at the same height at every junction.
- Two roundabouts, on Mahakavi Road at Nila Avenue and at Harbour Road.
- Direction signs only name places that lie ahead.

`tests/plan.test.ts` checks the first three.

## Other corridors

- **Railway**: runs north to south with three stations: Nila Central, Vadakkarappuram and Thenpuzha. Only Nila Central is modelled in detail.
- **Metro**: a viaduct above the Nila Avenue median, turning past the bus stand and the railway station to the waterfront. Six stations are planned and shown on the map, but not built.

## Not built yet

Highway slip roads and interchanges, working traffic signals, footpaths on residential streets, cycle lanes and canals.
