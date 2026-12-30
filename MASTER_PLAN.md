Act as a senior 3D game developer, urban planner, GIS engineer,
environment artist and Three.js performance specialist.

PROJECT: NILA CITY — MUVATTUPUZHA 2050
Tagline: The City of Three Rivers

Existing project:
https://nila-city.vercel.app/

Real-world geographical reference:
https://maps.app.goo.gl/s79trvgtCpjZDJej8

Visual inspiration:
https://infiastudios.com/city/

OpenStreetMap reference:
https://www.openstreetmap.org/#map=14/9.98942/76.57897

OBJECTIVE

Transform my existing Nila City project into a premium,
interactive, geographically inspired, futuristic 3D version
of Muvattupuzha, Kerala, India, imagined in 2050.

The city must feel alive, professionally designed, detailed,
immersive and suitable for a future open-world simulation game.

Combine authentic Kerala geography with futuristic architecture
and intelligent urban infrastructure.

70% real-world geographical identity.
30% futuristic urban development.

Use the visual reference for understanding miniature city
presentation, camera interaction, composition and detailing.
Create original architecture, assets and visual identity.

==================================================
PHASE 1 — EXISTING PROJECT AUDIT
==================================================

Before making changes:

1. Inspect the complete existing project.
2. Understand the current rendering architecture.
3. Identify reusable components.
4. Check existing dependencies and performance.
5. Preserve working features and controls.
6. Create a backup or Git checkpoint.
7. Prepare an implementation plan.
8. Begin implementation immediately after the audit.

Do not stop after providing suggestions.
Implement the actual working code.

==================================================
PHASE 2 — REAL GEOGRAPHICAL DATA
==================================================

City centre coordinates:

Latitude: 9.9894229
Longitude: 76.5789749

Start with a 6 km × 6 km playable city area.
Support future expansion to 15 km × 15 km.

Research and retrieve publicly available geographical data
using OpenStreetMap, Overpass API and suitable open elevation
datasets.

Extract:

- Municipality boundary
- National highways
- State highways
- Main roads
- Secondary roads
- Residential roads
- Service roads
- Small village roads
- Rivers and riverbanks
- Streams and canals
- Bridges
- Building footprints
- Residential areas
- Commercial areas
- Educational institutions
- Hospitals
- Parks
- Agricultural land
- Forest and vegetation areas
- Religious landmarks
- Bus stations
- Important junctions
- Water bodies

Create a geographical data processing pipeline.

Convert geographical coordinates into local Three.js world
coordinates using an appropriate projected coordinate system.

Use one Three.js world unit as one metre.

Store processed geographical data locally as GeoJSON or
optimised binary assets.

Do not request Overpass API data on every page load.

Respect data licensing and attribution requirements.

Use Google Maps for visual reference only. Do not scrape
restricted Google imagery or proprietary 3D models.

If geographical data is unavailable, clearly identify missing
features and use configurable approximations without claiming
they are geographically exact.

==================================================
PHASE 3 — TERRAIN AND LANDSCAPE
==================================================

Create authentic Kerala midland terrain.

Include:

- Natural elevation differences
- Rolling hills
- Sloping residential plots
- River valleys
- Embankments
- Red laterite soil
- Tropical vegetation
- Agricultural fields
- Rubber plantations
- Coconut plantations
- Banana plantations
- Pineapple farms
- Small streams
- Wetlands
- Natural rock formations
- Distant Western Ghats atmosphere

Use real elevation data where available.

Roads must follow terrain naturally.
Buildings must have properly grounded foundations.
Avoid floating objects and intersecting terrain.

The entire city must feel naturally developed over decades.

Avoid completely flat terrain, repetitive square blocks and
randomly distributed buildings.

==================================================
PHASE 4 — THREE RIVERS AND WATER SYSTEM
==================================================

The river network is the main identity of Muvattupuzha.

Reconstruct the actual geographical paths of:

1. Thodupuzha River
2. Kaliyar River
3. Kothamangalam River
4. Muvattupuzha River

Preserve their natural bends, widths, confluence locations
and surrounding geography using mapped data.

Water rendering requirements:

- Animated flowing water
- Natural green-blue river colour
- Depth-based colour variation
- Animated normal maps
- Subtle reflections
- Fresnel effect
- Shoreline blending
- Rocks and riverbank vegetation
- Small ripples
- Boat wakes
- Seasonal water-level variation
- Monsoon water appearance

Develop a futuristic waterfront around suitable locations.

Include:

- Riverfront promenade
- Riverside restaurants
- Waterfront apartments
- Public gardens
- Walking tracks
- Cycling tracks
- Seating areas
- River taxi terminals
- Pedestrian bridges
- Floating cafés
- Observation decks
- Decorative lighting
- Triveni Central Park

Create a visually stunning river confluence that becomes
the signature aerial view of the city.

==================================================
PHASE 5 — REAL ROAD NETWORK
==================================================

Reconstruct the existing road topology using geographical data.

Important corridors:

- NH 85
- MC Road / SH 1
- Muvattupuzha–Thodupuzha Road
- Muvattupuzha–Kothamangalam Road
- Muvattupuzha–Perumbavoor Road
- Muvattupuzha–Kolenchery Road
- Muvattupuzha–Piravom Road
- Muvattupuzha–Arakuzha Road
- Muvattupuzha–Randar Road
- Muvattupuzha–Pattimattom Road

Verify road names and classifications against available
geographical data.

Preserve real road curves, intersections and connectivity.

Road detailing:

- Asphalt PBR textures
- White and yellow lane markings
- Zebra crossings
- Stop lines
- Traffic signals
- Reflective road studs
- Direction boards
- Malayalam and English signage
- Footpaths
- Kerbstones
- Underground drainage covers
- Open roadside drains where appropriate
- Bus bays
- Parking spaces
- Street lights
- Electric poles
- Overhead electrical cables
- Roadside vegetation
- Guardrails
- Speed breakers
- Concrete medians
- Roundabouts
- Realistic junction geometry

Implement Indian left-hand traffic.

Road intersections must be properly connected.

Avoid overlapping road meshes, flickering surfaces,
disconnected lanes and unrealistic 90-degree turns.

==================================================
PHASE 6 — IMPORTANT REAL LOCATIONS
==================================================

Research, locate and recreate the following areas using
available map data and original 3D models.

1. Velloorkunnam Junction
2. Vazhappilly
3. Nehru Park
4. Kacherithazham
5. Kavumkara Market
6. P.O. Junction
7. 130 Junction
8. KSRTC Bus Stand
9. Private Bus Stand
10. TB Junction
11. East Kadathy
12. Puthuppady
13. Nirmala College
14. Muvattupuzha Old Bridge
15. Chalikadavu Bridge
16. Randar
17. Peringuzha
18. Arakuzha Road
19. Hospital districts
20. Major shopping and commercial areas

Each location must have its own recognisable visual identity.

Create detailed landmark models for important buildings.

Use actual geographical positions wherever verified.

Maintain a separate dataset for real landmarks and fictional
future developments.

==================================================
PHASE 7 — FUTURISTIC CITY MASTER PLAN
==================================================

Imagine Muvattupuzha in the year 2050.

Preserve the original city and expand it intelligently.

Create the following districts.

DISTRICT 01 — CENTRAL BUSINESS DISTRICT

- Premium glass skyscrapers
- Corporate headquarters
- Shopping malls
- Business hotels
- Sky gardens
- Rooftop restaurants
- Pedestrian plazas
- Underground parking entrances
- Digital advertising screens
- Landscaped boulevards

DISTRICT 02 — HERITAGE KERALA

- Traditional Kerala architecture
- Sloping terracotta roofs
- Historic bridges
- Old commercial buildings
- Traditional markets
- Tea shops
- Bakeries
- Churches
- Temples
- Mosques
- Small roadside businesses
- Historic trading streets

DISTRICT 03 — RIVERFRONT CITY

- Luxury waterfront apartments
- Public promenades
- River taxi stations
- Waterfront shopping
- Amphitheatre
- Food streets
- Parks and gardens
- Landmark pedestrian bridge

DISTRICT 04 — TECHNOLOGY CITY

- IT parks
- Research campuses
- Startup buildings
- Data centres
- Solar-powered buildings
- Innovation museum
- Modern green architecture
- Skywalks
- Electric shuttle services

DISTRICT 05 — TRANSPORTATION HUB

- Central railway station
- Elevated metro interchange
- Modern KSRTC terminal
- Private bus terminal
- Taxi pickup zones
- Auto-rickshaw stands
- Multilevel parking
- Pedestrian skywalks
- Integrated ticketing centre

DISTRICT 06 — AIRPORT CITY

Create a fictional future regional airport outside the
dense existing city, within the expanded world.

Include:

- Realistically scaled runway
- Taxiways
- Passenger terminal
- Aircraft parking stands
- Air traffic control tower
- Hangars
- Cargo terminal
- Airport expressway
- Airport metro station
- Airport hotels
- Fuel and service vehicles
- Animated aircraft

DISTRICT 07 — GREEN RESIDENTIAL CITY

- Kerala villas
- Modern apartments
- Gated communities
- Schools
- Supermarkets
- Playgrounds
- Community parks
- Swimming pools
- Local streets
- Rooftop solar panels

DISTRICT 08 — AGRICULTURAL COUNTRYSIDE

- Pineapple farms
- Coconut trees
- Rubber plantations
- Paddy fields
- Farmhouses
- Narrow winding roads
- Small bridges
- Village shops
- Agricultural vehicles
- Natural ponds

Do not fill every available space with buildings.

Maintain realistic urban density, breathing space,
green corridors and natural landscape transitions.

==================================================
PHASE 8 — RAILWAY SYSTEM
==================================================

Create a fictional operational future version of the
Angamaly–Sabari railway passing through Muvattupuzha.

Research the proposed alignment and distinguish verified
planning information from imagined future infrastructure.

Create Muvattupuzha Central Railway Station.

Include:

- Four detailed railway platforms
- Multiple railway tracks
- Railway sleepers
- Ballast
- Overhead electrification
- Railway signals
- Platform shelters
- Foot overbridges
- Escalators
- Waiting rooms
- Ticket counters
- Digital departure boards
- Malayalam, Hindi and English station signage
- Tea and snack stalls
- Passenger seating
- Luggage areas
- Railway staff

Train simulation:

- Realistic acceleration
- Realistic braking
- Station stopping
- Passenger boarding and exiting
- Opening and closing doors
- Railway crossings
- Train headlights
- Interior lighting
- Coach interiors
- Moving passengers
- Vendors selling tea and snacks
- Driver cabin camera
- Passenger window camera
- External cinematic camera

Trains must follow connected railway splines with correct
wheel alignment and carriage spacing.

==================================================
PHASE 9 — ELEVATED METRO
==================================================

Design a futuristic elevated metro network.

Suggested fictional routes:

Blue Line:
Airport → Technology City → Velloorkunnam →
Central Downtown → Railway Station → Nirmala College

Green Line:
West Residential City → Nehru Park → Riverfront →
Central Downtown → Puthuppady

Include:

- Elevated concrete pillars
- Curved viaducts
- Metro stations
- Glass platform barriers
- Escalators
- Elevators
- Digital information boards
- Automated metro trains
- Passenger simulation
- Metro depot
- Track switching
- Station announcements infrastructure

Metro trains must stop at every operational station.

==================================================
PHASE 10 — VEHICLE AND TRAFFIC SIMULATION
==================================================

Create a functioning traffic system.

Vehicles:

- Kerala KSRTC buses
- Colourful private buses
- Electric city buses
- Auto-rickshaws
- Motorcycles
- Scooters
- Hatchbacks
- Sedans
- SUVs
- Delivery vans
- Lorries
- Container trucks
- Ambulances
- Police vehicles
- Fire engines
- Bicycles
- Electric taxis

Implement:

- Lane-based navigation
- Indian left-hand driving
- Traffic signal compliance
- Vehicle following distances
- Smooth acceleration
- Braking
- Turn indicators
- Brake lights
- Headlights
- Wheel rotation
- Steering animation
- Route selection
- Traffic congestion
- Parking behaviour
- Bus-stop behaviour
- Pedestrian crossings
- Emergency vehicle priority

Vehicles must travel to meaningful destinations.

Avoid random movement, overlapping vehicles and teleportation
within the visible camera area.

==================================================
PHASE 11 — LIVING PEOPLE AND STREET ACTIVITY
==================================================

Make the city feel inhabited.

Include animated people such as:

- Office employees
- College students
- School students
- Families
- Elderly people
- Shopkeepers
- Bus passengers
- Railway passengers
- Street vendors
- Delivery workers
- Traffic police
- Joggers
- Cyclists
- Tourists
- Construction workers

Activities:

- Walking on footpaths
- Crossing roads
- Waiting at bus stops
- Boarding buses
- Buying tea
- Shopping
- Sitting in parks
- Walking along riverbanks
- Entering buildings
- Using umbrellas during rainfall

Use animation blending, pedestrian navigation paths and
distance-based crowd simulation.

==================================================
PHASE 12 — PREMIUM ARCHITECTURAL DETAIL
==================================================

Buildings must have architectural depth.

Every important building should include appropriate details:

- Recessed windows
- Balconies
- Sunshades
- Entrance doors
- Staircases
- Rooftop water tanks
- Air-conditioning units
- Solar panels
- Rooftop equipment
- Terrace gardens
- Building signage
- Shop shutters
- Glass storefronts
- Parking areas
- Compound walls
- Gates
- Exterior lighting

Create multiple architectural families.

Use procedural variation for height, colour, façade design,
window arrangement and materials.

Avoid plain coloured cubes with windows painted on them.

Create original detailed landmark models using GLB/GLTF.

==================================================
PHASE 13 — VEGETATION AND ENVIRONMENT
==================================================

Create a lush tropical environment.

Use optimised instancing and level-of-detail systems.

Target full-world vegetation capacity:

- 5,000 coconut palms
- 8,000 tropical trees
- 15,000 bushes
- 50,000 grass clusters
- Banana plants
- Rubber trees
- Bamboo clusters
- Flower gardens
- Roadside plants
- Terrace vegetation

Distribute vegetation according to geographical land use.

Add subtle wind animation, moving leaves, birds, butterflies
and atmospheric particles.

Use performance scaling to control visible density.

==================================================
PHASE 14 — WEATHER AND DAY/NIGHT SYSTEM
==================================================

Implement a complete dynamic environment.

Time modes:

- Early morning
- Sunrise
- Morning
- Afternoon
- Golden hour
- Sunset
- Blue hour
- Night
- Midnight

Weather modes:

- Clear sky
- Partly cloudy
- Overcast
- Morning mist
- Light rain
- Heavy Kerala monsoon
- Post-rain atmosphere

Include:

- Dynamic sun position
- Soft shadows
- Moving clouds
- Atmospheric perspective
- Wet asphalt
- Puddle reflections
- Rain splashes
- River reflections
- Street light activation
- Building interior lights
- Vehicle headlights
- Bridge illumination
- Lightning during storms

The city should look especially beautiful during golden hour
and rainy evenings.

==================================================
PHASE 15 — CAMERA AND INTERACTION
==================================================

Create a premium interactive miniature city experience.

Implement the following camera modes:

1. Cinematic aerial introduction
2. Interactive isometric city
3. Free orbit camera
4. Drone exploration
5. Street-level walking
6. Vehicle follow camera
7. Bus driver camera
8. Train driver camera
9. Metro passenger camera
10. Aircraft follow camera
11. Riverboat camera
12. First-person exploration

Controls:

- Mouse drag to rotate
- Scroll to zoom
- Right-click drag to pan
- WASD movement
- Q/E elevation
- Shift for faster movement
- Touch gestures
- Double-click to focus
- Smooth camera transitions
- Camera collision prevention
- Reset camera button

Opening cinematic:

0–5 seconds:
Start above soft morning clouds overlooking Kerala hills.

5–10 seconds:
Descend towards the three rivers.

10–15 seconds:
Reveal bridges, moving buses and waterfront buildings.

15–20 seconds:
Follow an elevated metro through the futuristic skyline.

20–25 seconds:
Reveal the complete miniature city and smoothly give control
to the player.

Allow users to skip the cinematic.

==================================================
PHASE 16 — VISUAL ART DIRECTION
==================================================

Create a premium semi-realistic miniature architectural
visualisation with cinematic lighting.

Visual qualities:

- Detailed miniature city
- Physically based materials
- Natural colour palette
- Warm sunlight
- Soft ambient occlusion
- Realistic glass
- Subtle reflections
- Atmospheric depth
- Carefully composed skyline
- High-quality shadows
- Subtle tilt-shift effect in aerial mode
- Realistic proportions
- Distinct neighbourhood identities

Suggested palette:

Vegetation: #39734F
River: #287D83
Warm concrete: #D8D4C8
Asphalt: #41464A
Architectural white: #F1F0EB
Glass blue: #729CAA
Accent gold: #E8B968
Night navy: #101D30

Avoid:

- Generic AI-generated city appearance
- Random skyscraper placement
- Excessive neon
- Oversaturated colours
- Repetitive box buildings
- Empty roads
- Floating structures
- Unnecessary bloom
- Excessive glassmorphism
- Cartoon toy-like proportions
- Identical building models everywhere

The futuristic city must retain its Kerala personality.

==================================================
PHASE 17 — USER INTERFACE
==================================================

Design a minimal premium game interface.

Top left:
NILA CITY
Muvattupuzha 2050

Top right:
- Time
- Weather
- Settings
- Fullscreen

Bottom left:
- Interactive minimap
- Compass
- Current location

Bottom centre:
- Explore
- Transport
- Districts
- Camera

Bottom right:
- Zoom controls
- Camera reset
- Day/night toggle

When selecting a landmark:

- Smoothly focus the camera
- Highlight the selected building
- Show landmark name
- Show Malayalam name where verified
- Show a short description
- Provide Explore and Navigate actions

Use refined typography, subtle transitions and original SVG
icons.

Keep the 3D environment as the main visual focus.

==================================================
PHASE 18 — TECHNICAL ARCHITECTURE
==================================================

Use the existing technology stack wherever appropriate.

Recommended technologies:

- Three.js
- TypeScript
- Vite
- GSAP
- GLTFLoader
- DRACOLoader
- KTX2Loader
- Rapier physics
- GeoJSON
- Web Workers
- InstancedMesh
- BatchedMesh
- LOD
- Spatial indexing

Organise the project into modular systems:

src/
  core/
  world/
  geography/
  terrain/
  rivers/
  roads/
  bridges/
  buildings/
  landmarks/
  districts/
  vegetation/
  traffic/
  vehicles/
  railway/
  metro/
  airport/
  pedestrians/
  weather/
  lighting/
  cameras/
  interactions/
  physics/
  ui/
  optimisation/
  utils/

public/
  models/
  textures/
  geojson/
  environment/
  icons/

scripts/
  fetch-geodata/
  process-geodata/
  optimise-assets/

Avoid placing the entire game inside a single JavaScript file.

==================================================
PHASE 19 — PERFORMANCE OPTIMISATION
==================================================

My development computer has:

- Intel UHD 630 integrated graphics
- 16 GB RAM
- Windows
- Chrome browser

The game must be optimised for this hardware.

Create graphics settings:

LOW:
- Integrated GPU friendly
- Reduced shadows
- Simplified reflections
- Limited pedestrians
- Reduced vegetation
- Reduced pixel ratio

MEDIUM:
- Balanced lighting
- Moderate shadows
- Moderate traffic
- Improved materials

HIGH:
- Detailed shadows
- Enhanced reflections
- Dense vegetation
- Larger crowds

ULTRA:
- Maximum visual quality for powerful GPUs

Implement:

- Automatic graphics quality detection
- Dynamic resolution scaling
- Frustum culling
- Distance-based LOD
- World chunk streaming
- Instanced vegetation
- Shared geometry and materials
- Texture atlases
- Compressed textures
- Object pooling
- Lazy loading
- Efficient shadow management
- GPU resource disposal
- Progressive asset loading
- Simplified distant traffic simulation

Target at least 30 FPS on Intel UHD 630 in low mode
and 60 FPS on capable hardware.

Measure actual performance and report results honestly.

Do not load the entire detailed city into GPU memory
simultaneously.

==================================================
PHASE 20 — IMPLEMENTATION AND TESTING
==================================================

Implement in the following order:

Milestone 1:
Real geographical terrain, river network, roads and bridges.

Milestone 2:
Existing Muvattupuzha buildings, landmarks and vegetation.

Milestone 3:
Futuristic districts and premium architecture.

Milestone 4:
Traffic, vehicles and pedestrians.

Milestone 5:
Railway, metro, airport and river transport.

Milestone 6:
Weather, lighting and environmental effects.

Milestone 7:
Cinematic cameras, interactions and UI.

Milestone 8:
Performance optimisation and deployment testing.

After every milestone:

1. Run the development server.
2. Open the project using Playwright where available.
3. Inspect the rendered scene.
4. Capture screenshots from multiple camera angles.
5. Check browser console errors.
6. Check geometry intersections.
7. Check road and railway connectivity.
8. Check rendering performance.
9. Fix identified problems.
10. Run the production build.
11. Document completed and remaining work.

Maintain a PROJECT_STATUS.md file so development can continue
across multiple Claude sessions.

==================================================
FINAL QUALITY REQUIREMENTS
==================================================

All features must have working implementations.

Do not use fake buttons.
Do not use static images pretending to be 3D.
Do not leave placeholder cubes as final buildings.
Do not claim unfinished features are complete.
Do not replace actual geographical data with random generation.
Do not sacrifice the entire visual quality for convenience.

The primary objective is to create a living, believable,
beautiful, explorable future version of Muvattupuzha.

Imagine a person from Muvattupuzha opening this game and
recognising their hometown through its rivers, roads,
bridges, junctions and familiar locations, while experiencing
what their hometown could become in 2050.

Start with the existing project audit and implement
Milestone 1 now.

Continue through subsequent milestones systematically.