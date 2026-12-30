"""Buildings, landmarks and vegetation of Muvattupuzha. Run after build.py.

    python tools/geo/town.py

Mapped buildings stand on their OpenStreetMap footprints. What the map does not say is estimated and marked as such: the number of floors,
buildings for shops that are mapped only as a point, and homes along streets where no building is mapped at all. See GEOGRAPHY.md.
Writes public/geo/muvattupuzha/town.json, plants.bin and land.bin."""
import gzip, json, math, re, xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np, pyproj, scipy.ndimage as nd, shapely, tifffile
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union

# ---------------------------------------------------------------- what can be adjusted
ESTIMATED_HOMES = 5200          # most homes to add along streets that have no mapped buildings
TREES = 118000                  # most trees, spread by land use and by the tree cover in the height model
BUSHES = 34000

HERE = Path(__file__).resolve().parent; OUT = HERE.parents[1] / 'public' / 'geo' / 'muvattupuzha'
MAP = json.loads((OUT / 'map.json').read_text()); HALF = MAP['size'] / 2; CELL = MAP['cell']; N = MAP['grid']
T = np.cumsum(np.frombuffer(gzip.open(OUT / 'terrain.bin').read(), '<i2').reshape(N, N), axis=1, dtype=np.int16) * .01
rng = np.random.default_rng(2050); report = {}
utm = pyproj.Transformer.from_crs(4326, 32643, always_xy=True); E0, N0 = utm.transform(*MAP['centre'])
def ground(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); return nd.map_coordinates(T, [(np.atleast_1d(z) + HALF) / CELL, (np.atleast_1d(x) + HALF) / CELL], order=1, mode='nearest').reshape(x.shape)

root = ET.fromstring(gzip.open(HERE / 'source' / 'muvattupuzha.osm.gz').read())
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
ids = [n for n in root.iter('node')]; ex, ny = utm.transform([float(n.get('lon')) for n in ids], [float(n.get('lat')) for n in ids])
nodes = {n.get('id'): (x - E0, N0 - y) for n, x, y in zip(ids, ex, ny)}; node_tags = {n.get('id'): tags(n) for n in ids if n.find('tag') is not None}
ways = {w.get('id'): ([n.get('ref') for n in w.findall('nd') if n.get('ref') in nodes], tags(w)) for w in root.iter('way')}
square = box(-HALF + 15, -HALF + 15, HALF - 15, HALF - 15)
def poly(refs):
    if len(refs) < 4 or refs[0] != refs[-1]: return None
    p = shapely.make_valid(Polygon([nodes[i] for i in refs])); p = max(getattr(p, 'geoms', [p]), key=lambda g: g.area); return p if p.geom_type == 'Polygon' and p.area > 6 else None
is_ml = lambda s: any('\u0d00' <= c <= '\u0d7f' for c in s or '')
def names(t):
    n = t.get('name'); en = t.get('name:en') or (n if n and not is_ml(n) else None); ml = t.get('name:ml') if is_ml(t.get('name:ml')) else (n if is_ml(n) else None); return en, ml

# ---------------------------------------------------------------- roads and water of the finished model
roads = [dict(r, xy=np.array(r['p'], float).reshape(-1, 3)[:, :2] / 100) for r in MAP['roads'] if not r.get('tunnel')]
road_shapes = [LineString(r['xy']) for r in roads]; carriage = [l.buffer(r['w'] / 2) for l, r in zip(road_shapes, roads)]
carriage_tree = shapely.STRtree(carriage); road_tree = shapely.STRtree(road_shapes)
buf = gzip.open(OUT / 'surfaces.bin').read(); at = 0; V = {}; S = MAP['surfaces']
for k in ('corners', 'islands', 'water'): c = S[k][0] * S[k][1]; V[k] = np.frombuffer(buf, '<f4', c, at).reshape(-1, S[k][1]); at += c * 4
for k in ('corners', 'islands', 'water'): c = S[k][2] * 3; V[k + 'i'] = np.frombuffer(buf, '<u4', c, at).reshape(-1, 3); at += c * 4
water_tri = shapely.polygons(V['water'][V['wateri']][:, :, [0, 2]]); water_tree = shapely.STRtree(water_tri)

# Rasters at 2 m: what plants must keep off
R = 3000; K = R / (2 * HALF)
def pix(c): c = np.asarray(c); return [((float(x) + HALF) * K, (float(z) + HALF) * K) for x, z in c[:, :2]]
def raster(shapes, value=1, im=None):
    im = im or Image.new('L', (R, R), 0); d = ImageDraw.Draw(im)
    for s in shapes:
        for g in getattr(s, 'geoms', [s]):
            if g.geom_type == 'Polygon' and not g.is_empty: d.polygon(pix(g.exterior.coords), fill=value)
    return im
wet = np.asarray(raster(list(water_tri))) > 0; wet = nd.binary_dilation(wet, iterations=2)
paved = np.asarray(raster([l.buffer(r['w'] / 2 + 1) for l, r in zip(road_shapes, roads)])) > 0
at_ = lambda a, x, z: a[np.clip(((np.asarray(z) + HALF) * K).astype(int), 0, R - 1), np.clip(((np.asarray(x) + HALF) * K).astype(int), 0, R - 1)]

# ---------------------------------------------------------------- land use
LAND = {'farmland': 1, 'orchard': 2, 'wood': 3, 'forest': 3, 'scrub': 4, 'wetland': 5, 'grassland': 6, 'grass': 6, 'recreation_ground': 7, 'pitch': 7, 'stadium': 7, 'track': 7, 'playground': 7, 'park': 8, 'quarry': 9, 'industrial': 10, 'residential': 11, 'commercial': 12, 'religious': 13, 'cemetery': 13}
areas = []; education = []
def area(t, p):
    k = t.get('leisure') or t.get('landuse') or t.get('natural')
    if k in LAND and p is not None: areas.append((p, LAND[k], t))
    if p is not None and 'building' not in t and t.get('amenity') in ('school', 'college', 'hospital', 'bus_station', 'place_of_worship', 'marketplace'): education.append((p, t))
for i, (refs, t) in ways.items():
    if refs and refs[0] == refs[-1]: area({**t, '_id': i}, poly(refs))
for rel in root.iter('relation'):
    t = tags(rel)
    if (t.get('landuse') or t.get('natural')) in LAND:
        for p in polygonize(unary_union([LineString([nodes[n] for n in ways[m.get('ref')][0]]) for m in rel.findall('member') if m.get('type') == 'way' and m.get('role') != 'inner' and len(ways.get(m.get('ref'), ([],))[0]) > 1])): area(t, p)
im = Image.new('L', (R, R), 0)
for p, k, t in sorted(areas, key=lambda a: -a[0].area): raster([p], k, im)
land = np.asarray(im).copy()
# Fields whose crop is mapped keep it. For the others the level valley floors are taken as paddy and the slopes as pineapple, the two main crops here.
slope_g = np.hypot(*np.gradient(nd.gaussian_filter(T, 3), CELL)); up = lambda a: np.asarray(Image.fromarray(a.astype('f4')).resize((R, R), Image.BILINEAR)); slope = up(slope_g); high = up(T)
crop = Image.new('L', (R, R), 0); mapped_crop = 0
for p, k, t in sorted((a for a in areas if a[1] in (1, 2)), key=lambda a: -a[0].area):
    c = (t.get('crop', '') + t.get('trees', '')).lower(); s = float(np.median(at_(slope, *shapely.get_coordinates(p).T)))
    v = 21 if 'rice' in c or 'paddy' in c else 22 if 'pineapple' in c else 23 if 'rubber' in c else 24 if 'banana' in c else 0; mapped_crop += v > 0; raster([p], v or (21 if s < .035 else 22), crop)
crop = np.asarray(crop); land = np.where(crop > 0, crop, land); report['fields_with_mapped_crop'] = mapped_crop

# ---------------------------------------------------------------- places on the map that are points
SHOPPY = ('shop', 'office', 'craft', 'healthcare'); AMENITY = {'bank', 'restaurant', 'cafe', 'fast_food', 'food_court', 'pharmacy', 'clinic', 'dentist', 'ice_cream', 'bar', 'post_office', 'internet_cafe', 'driving_school', 'library', 'veterinary', 'police', 'courthouse', 'marketplace', 'fuel', 'cinema', 'theatre', 'community_centre', 'events_venue', 'conference_centre', 'hospital', 'atm', 'studio', 'car_wash', 'vehicle_inspection'}
FAITH = {'christian': 'church', 'hindu': 'temple', 'muslim': 'mosque'}
def trade(t):
    name = t.get('name', '')
    if t.get('building') and re.search(r'bishop.?s? house|\bconvent\b|provincial house|parish hall|priest home|designing cent', name, re.I): return 'civic'
    if t.get('building') and re.search(r'\bmill\b|crusher|group of companies', name, re.I): return 'shed'
    if t.get('building') and re.search(r'\bschool\b|സ്കൂൾ', name, re.I): return 'school'
    if t.get('amenity') == 'conference_centre': return 'hall'
    if t.get('amenity') == 'place_of_worship' or t.get('building') in ('church', 'chapel', 'temple', 'mosque'):
        return FAITH.get(t.get('religion')) or {'church': 'church', 'chapel': 'church', 'temple': 'temple', 'mosque': 'mosque'}.get(t.get('building'))
    if t.get('amenity') == 'hospital' or t.get('healthcare') == 'hospital' or t.get('building') == 'hospital': return 'hospital'
    if t.get('amenity') in ('school', 'college', 'university', 'kindergarten') or t.get('building') in ('school', 'college', 'kindergarten'): return 'school'
    if t.get('amenity') == 'bus_station': return 'station'
    if t.get('amenity') in ('cinema', 'theatre', 'events_venue', 'conference_centre') or t.get('leisure') == 'stadium': return 'hall'
    if t.get('amenity') in ('townhall', 'courthouse', 'police', 'fire_station', 'post_office', 'library') or t.get('office') == 'government' or t.get('building') == 'public': return 'civic'
    if t.get('building') in ('industrial', 'warehouse') or t.get('man_made') == 'works': return 'shed'
    if t.get('amenity') == 'marketplace': return 'market'
    if t.get('tourism') in ('hotel', 'hostel', 'guest_house') or t.get('building') in ('hotel',): return 'hotel'
    if t.get('building') == 'apartments': return 'flats'
    if t.get('amenity') in AMENITY or any(k in t for k in SHOPPY) or t.get('building') in ('retail', 'commercial'): return 'shops'
points = []
for i, t in node_tags.items():
    k = trade(t); x, z = nodes[i]
    if k and max(abs(x), abs(z)) < HALF - 20 and not ({'highway', 'railway'} & set(t)): points.append(dict(id='n' + i, k=k, x=x, z=z, t=t))

# ---------------------------------------------------------------- buildings that are mapped
B = []; dropped = Counter()
def straight(p):
    p = p.simplify(.35); return shapely.geometry.polygon.orient(Polygon(p.exterior), 1)
raw = [(i, t, poly(refs)) for i, (refs, t) in ways.items() if t.get('building') and t['building'] not in ('no', 'roof')]
raw = sorted([r for r in raw if r[2] is not None and square.contains(r[2].centroid)], key=lambda r: r[2].area); shapes = [r[2] for r in raw]; st = shapely.STRtree(shapes)
trimmed = 0
for j, (i, t, p) in enumerate(raw):
    if t.get('building:levels') == '0' or t.get('height') == '0': dropped['mapped as open ground'] += 1; continue
    # An outline that contains other buildings is a compound, not a building
    inside = [k for k in st.query(p, predicate='intersects') if k != j and shapes[k].area < p.area and shapes[k].intersection(p).area > .7 * shapes[k].area]
    if inside and p.area > 700 and sum(shapes[k].area for k in inside) > .08 * p.area: dropped['compound with buildings inside'] += 1; continue
    q = p
    for k in inside: q = q.difference(shapes[k].buffer(.4))
    near = [carriage[k] for k in carriage_tree.query(q, predicate='intersects') if roads[k]['k'] >= 0]
    if near:
        cut = q.difference(unary_union(near).buffer(.5)); trimmed += 1
        if cut.area < .45 * q.area: dropped['on a road'] += 1; continue
        q = cut
    if len(k_ := water_tree.query(q, predicate='intersects')) and unary_union(water_tri[k_]).intersection(q).area > .3 * q.area: dropped['in water'] += 1; continue
    q = max(getattr(q, 'geoms', [q]), key=lambda g: g.area)
    if q.area < 9: dropped['too small'] += 1; continue
    B.append(dict(id='w' + i, t=t, p=straight(q), est=0, k=None, signs=[]))
report['footprints_trimmed_to_the_road'] = trimmed

# The faith, school or shop that stands in or beside a building tells what it is
bt = shapely.STRtree([b['p'] for b in B]); loose = []
for q in points:
    pt = Point(q['x'], q['z']); k = int(bt.nearest(pt)); d = B[k]['p'].distance(pt); q['b'] = k if d < (9 if q['k'] == 'shops' else 16) else None
    if q['b'] is None or (q['k'] in ('church', 'temple', 'mosque') and (B[k]['t'].get('building') == 'house' or trade(B[k]['t']) not in (None, q['k']))): loose.append(q); continue
    B[k].setdefault('pts', []).append(q)
rank_near = lambda c, r=26: max([roads[k]['k'] for k in road_tree.query(c.buffer(r), predicate='intersects')] or [-1])
for b in B:
    t, p, A = b['t'], b['p'], b['p'].area; c = p.centroid; k = trade(t); pts = b.get('pts', [])
    if not k and pts: k = next((q['k'] for w in ('church', 'mosque', 'temple', 'hospital', 'school', 'station', 'hall', 'civic', 'hotel', 'market') for q in pts if q['k'] == w and (w not in ('civic',) or A > 150)), 'shops')
    # A home with a shop point close by stays a home
    if not k and t['building'] in ('house', 'detached', 'residential'): k = 'house'
    if t['building'] == 'house' and k in ('shops',) and rank_near(c) < 3: k = 'house'
    if not k: k = 'house' if A < 270 and rank_near(c) < 4 else 'shops' if A < 1500 and rank_near(c, 34) >= 3 else 'house' if A < 330 else 'civic' if A < 1600 else 'shed'
    if k == 'house' and A > 480: k = 'flats' if A < 1400 else 'civic'
    if k == 'shed' and int(t.get('building:levels', '1')) > 2: k = 'civic'
    if b['id'] == 'w801342086': k = 'monument'     # the round island of Nehru Circle with the statue
    b['k'] = k
    b['signs'] = [names(t)] if any(names(t)) and k != 'house' else []
    if k != 'house': b['signs'] += [names(q['t']) for q in pts if q['k'] not in ('church', 'temple', 'mosque')]

# Worship halls and others whose outline is far larger than any such building: the outline is the grounds. A building of ordinary size goes inside.
LIMIT = {'church': 1500, 'temple': 900, 'mosque': 1300}
def rect(c, w, d, a): return affinity.rotate(affinity.translate(box(-w / 2, -d / 2, w / 2, d / 2), c.x, c.y), a, origin=c)
def main_angle(p):
    q = np.array(p.minimum_rotated_rectangle.exterior.coords); e = max(((q[i], q[i + 1]) for i in range(4)), key=lambda s: math.dist(*s)); return math.degrees(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]))
resized = 0
for b in B:
    lim = LIMIT.get(b['k'])
    if lim and b['p'].area > lim:
        q = {'church': (44, 19), 'temple': (20, 18), 'mosque': (30, 22)}[b['k']]; c = b['p'].representative_point() if not b['p'].contains(b['p'].centroid) else b['p'].centroid; r = rect(c, *q, main_angle(b['p']))
        r = r.intersection(b['p'].buffer(4)); r = max(getattr(r, 'geoms', [r]), key=lambda g: g.area); b['p'] = straight(r); b['est'] = 1; resized += 1
for b in B:      # one home drawn round a whole estate
    if b['t'].get('building') in ('house', 'detached') and b['p'].area > 1500: b['p'] = straight(rect(b['p'].representative_point(), 17, 13, main_angle(b['p']))); b['k'] = 'house'; b['est'] = 1; b['signs'] = []; resized += 1
for b in B:      # an uneven plot at a road: the models of worship halls are rectangular, so use the largest rectangle that fits
    if b['k'] in LIMIT and b['p'].area / b['p'].minimum_rotated_rectangle.area < .86 and len(carriage_tree.query(b['p'].minimum_rotated_rectangle, predicate='intersects')):
        a = main_angle(b['p']); m = affinity.rotate(b['p'], -a, origin=(0, 0)).bounds; w, d = m[2] - m[0], m[3] - m[1]; c = b['p'].centroid
        f = next((f for f in np.arange(1, .3, -.04) if b['p'].buffer(.3).contains(rect(c, w * f, d * f, a))), None)
        if f: b['p'] = straight(rect(c, w * f, d * f, a)); b['est'] = 1; resized += 1
report['grounds_replaced_by_a_building_of_ordinary_size'] = resized

# ---------------------------------------------------------------- buildings for places that are mapped only as a point
taken = [b['p'].buffer(1.2) for b in B]; grid = defaultdict(list)
def cells(p):
    x0, z0, x1, z1 = p.bounds
    for a in range(int(x0 // 40), int(x1 // 40) + 1):
        for c in range(int(z0 // 40), int(z1 // 40) + 1): yield a, c
def occupy(p):
    for c in cells(p): grid[c].append(p)
for p in taken: occupy(p)
def free(p, water=2.5):
    if not square.contains(p) or any(q.intersects(p) for c in cells(p) for q in grid[c]): return False
    if len(carriage_tree.query(p, predicate='intersects')): return False
    return not len(water_tree.query(p.buffer(water), predicate='intersects'))
def beside(ri, s, side, w, d, gap):
    """A plot of width w and depth d at distance s along road ri, facing it."""
    l = road_shapes[ri]; a, b = l.interpolate(max(0, s - 3)), l.interpolate(min(l.length, s + 3)); dx, dz = b.x - a.x, b.y - a.y; n = math.hypot(dx, dz) or 1; dx, dz = dx / n, dz / n; nx, nz = -dz * side, dx * side
    m = l.interpolate(s); o = roads[ri]['w'] / 2 + gap; f = lambda u, v: (m.x + dx * u + nx * (o + v), m.y + dz * u + nz * (o + v)); return shapely.geometry.polygon.orient(Polygon([f(-w / 2, 0), f(w / 2, 0), f(w / 2, d), f(-w / 2, d)]), 1)
main = [k for k, r in enumerate(roads) if r['k'] >= 1]; main_tree = shapely.STRtree([road_shapes[k] for k in main]); placed = Counter(); groups = defaultdict(list)
for q in loose:
    if q['k'] in ('church', 'temple', 'mosque') and any(b['k'] == q['k'] and b['p'].distance(Point(q['x'], q['z'])) < 75 for b in B): placed['already there'] += 1; continue
    pt = Point(q['x'], q['z']); ri = main[int(main_tree.nearest(pt))]; l = road_shapes[ri]; s = l.project(pt); d = l.distance(pt); m = l.interpolate(s); e = l.interpolate(min(l.length, s + 1)); b_ = l.interpolate(max(0, s - 1)); side = 1 if (e.x - b_.x) * (q['z'] - m.y) - (e.y - b_.y) * (q['x'] - m.x) > 0 else -1
    if d > 70: continue
    if q['k'] in ('church', 'temple', 'mosque', 'hospital', 'school', 'hall', 'station', 'hotel', 'civic', 'shed', 'market'):
        w, dp, fl = {'church': (14, 30, 1), 'temple': (14, 14, 1), 'mosque': (16, 20, 2), 'hospital': (26, 14, 3), 'school': (34, 9, 2), 'hall': (22, 28, 2), 'station': (30, 10, 1), 'hotel': (16, 13, 4), 'civic': (16, 10, 2), 'shed': (20, 14, 1), 'market': (22, 10, 1)}[q['k']]
        for f in (1, .8, .62):
            hit = next((p for g in sorted({max(2.5, d - roads[ri]['w'] / 2 - dp * f / 2), 5, 9, 14, 22, 32}, key=lambda g: abs(g + roads[ri]['w'] / 2 + dp * f / 2 - d)) for o in (0, 6, -6, 13, -13, 21, -21) if 4 < s + o < l.length - 4 and free(p := beside(ri, s + o, side, w * f, dp * f, g))), None)
            if hit: break
        if hit: B.append(dict(id=q['id'], t=q['t'], p=hit, est=1, k=q['k'], signs=[names(q['t'])], fl=fl)); occupy(hit.buffer(1.5)); placed[q['k']] += 1
        else: placed['no room'] += 1
    else: groups[(ri, side, int(s // 13))].append((s, d, q))
for (ri, side, _), g in sorted(groups.items(), key=lambda a: -len(a[1])):
    s = float(np.mean([a[0] for a in g])); n = len(g); w = min(15, max(7, 4.2 * min(n, 3) + 1)); done = None
    for f in (1, .75, .55):
        done = next((p for gap in (1.6, 3.5, 6, 10, 16) for o in (0, 4, -4, 8, -8, 12, -12) if w * f / 2 < s + o < road_shapes[ri].length - w * f / 2 and free(p := beside(ri, s + o, side, w * f, 9.5 * f + 1.5, gap))), None)
        if done: break
    if done: B.append(dict(id=g[0][2]['id'], t=g[0][2]['t'], p=done, est=1, k='shops', signs=[names(a[2]['t']) for a in g], fl=1 + (n > 1) + (n > 3))); occupy(done.buffer(.35)); placed['shops'] += 1
    else: placed['no room'] += n
report['places_given_an_estimated_building'] = dict(placed)
# Grounds of schools, hospitals and places of worship with no building mapped inside
extra = 0
for p, t in education:
    k = trade(t); size = {'school': (38, 9), 'hospital': (28, 14), 'station': (40, 12), 'church': (30, 13), 'temple': (13, 13), 'mosque': (18, 14), 'market': (30, 12)}.get(k)
    if not size or not square.contains(p.centroid) or p.area < 500: continue
    inside = [b for b in B if b['p'].intersects(p)]
    if any(b['k'] == k for b in inside) or sum(b['p'].area for b in inside) > .06 * p.area: continue
    c, x0, z0, x1, z1 = p.representative_point(), *p.bounds; spots = sorted((Point(x, z) for x in np.linspace(x0, x1, 12) for z in np.linspace(z0, z1, 12)), key=c.distance); a = main_angle(p)
    hit = next((r for f in (1, .8, .6, .45) for q in [c, *spots] for g in (a, a + 90) if p.buffer(2).contains(r := rect(q, size[0] * f, size[1] * f, g)) and free(r, 1)), None)
    if hit: B.append(dict(id='g' + str(t['_id']), t=t, p=shapely.geometry.polygon.orient(hit, 1), est=1, k=k, signs=[names(t)])); occupy(hit.buffer(1.5)); extra += 1
report['grounds_given_an_estimated_building'] = extra

# ---------------------------------------------------------------- homes where the map shows a street but no buildings
mapped_xy = np.array([b['p'].centroid.coords[0] for b in B]); mt = cKDTree(mapped_xy); cand = []
no_home = np.isin(land, (1, 2, 3, 5, 7, 8, 9, 13, 21, 22, 23, 24))
for ri, r in enumerate(roads):
    if r['k'] < 1 or r['k'] > 4 or r['c'] in ('service', 'busway'): continue
    L = road_shapes[ri].length
    for side in (1, -1):
        s = rng.uniform(6, 20)
        while s < L - 5:
            m = road_shapes[ri].interpolate(s); x, z = m.x, m.y; dens = len(mt.query_ball_point((x, z), 110)); town = math.exp(-(math.hypot(x, z) / 1900) ** 2); lk = at_(land, x, z)
            # Where buildings are mapped, the map is taken as complete, gaps included
            want = (.34 + .5 * town) * (1.35 if lk == 11 else 1) * max(0, 1 - dens / 9) * (.75 if r['k'] >= 3 else 1)
            if rng.random() < want: cand.append((ri, s, side, want))
            s += rng.uniform(17, 34) * (1.5 - .6 * town)
rng.shuffle(cand); homes = 0
for ri, s, side, want in cand:
    if homes >= ESTIMATED_HOMES: break
    ri, side, s = int(ri), int(side), float(s); w, d, gap = rng.uniform(8.5, 13.5), rng.uniform(8, 12), rng.uniform(4.5, 13); p = beside(ri, s, side, w, d, gap); c = p.centroid
    if not square.contains(p) or at_(no_home, c.x, c.y) or at_(slope, c.x, c.y) > .3 or not free(p.buffer(2.5)): continue
    y = ground(*np.array(p.exterior.coords)[:4].T)
    if np.ptp(y) > 2.6: continue
    B.append(dict(id='', t={}, p=p, est=2, k='house', signs=[], plot=round(float(gap), 1))); occupy(p.buffer(2.5)); homes += 1
report['estimated_homes'] = homes

# ---------------------------------------------------------------- floors, height, front
KIND = ['house', 'shops', 'flats', 'hotel', 'hospital', 'school', 'civic', 'hall', 'shed', 'station', 'market', 'church', 'temple', 'mosque', 'monument']
LEVELS = {'house': (1, 2), 'shops': (1, 3), 'flats': (4, 6), 'hotel': (3, 5), 'hospital': (3, 4), 'school': (2, 3), 'civic': (2, 3), 'hall': (2, 2), 'shed': (1, 1), 'station': (1, 1), 'market': (1, 1), 'church': (1, 1), 'temple': (1, 1), 'mosque': (2, 2), 'monument': (1, 1)}
FH = {'house': 3.1, 'shops': 3.4, 'flats': 3.1, 'hotel': 3.3, 'hospital': 3.6, 'school': 3.5, 'civic': 3.5, 'hall': 4.4, 'shed': 5.6, 'station': 5, 'market': 4.6, 'church': 9, 'temple': 3.6, 'mosque': 4, 'monument': 1}
all_shapes = [b['p'] for b in B]; all_tree = shapely.STRtree(all_shapes)
def open_ground(p, me):
    """No road, water or other building in the way."""
    return not len(carriage_tree.query(p, predicate='intersects')) and not len(water_tree.query(p, predicate='intersects')) and all(k == me for k in all_tree.query(p, predicate='intersects'))
def surroundings(j, q, best):
    """Free depth in front of the building, and for homes the garden wall: distance in front and at the other sides."""
    a, b = q[best], q[(best + 1) % len(q)]; d = b - a; L = float(np.hypot(*d)); d = d / (L + 1e-9); o = np.array([d[1], -d[0]]); at = lambda s, v: tuple(a + d * s + o * v)
    clear = next((c for c in (8, 6, 4.5, 3, 2, 1.2, .6) if open_ground(Polygon([at(.2, .1), at(L - .2, .1), at(L - .2, c), at(.2, c)]), j)), 0); s = (q - a) @ d; back = float(((q - a) @ o).min()); wall = None
    if B[j]['k'] == 'house' and clear >= 3:
        f = min(clear - .7, 7.3)
        for m in (2.6, 1.6, 1):
            ring = Polygon([at(s.min() - m, f), at(s.max() + m, f), at(s.max() + m, back - m), at(s.min() - m, back - m)])
            if open_ground(ring.buffer(.25), j) and not any(w.intersects(ring) for k in cells(ring) for w in walls[k]):
                wall = [round(f * 10), round(m * 10)]
                for k in cells(ring): walls[k].append(ring)
                break
    return clear, wall
walls = defaultdict(list); text = []; seen = {}
def word(en, ml):
    k = (en, ml)
    if k not in seen: seen[k] = len(text); text.append([en or '', ml or ''])
    return seen[k]
def plain(signs):
    """One entry per name. The map often repeats a name in another spelling or with the town added."""
    out = []; key = lambda n: re.sub(r'[^a-z0-9]|muvattupuzha', '', (n[0] or n[1] or '').lower()) or (n[1] or '')
    for n in sorted((n for n in dict.fromkeys(signs) if any(n)), key=lambda n: (not n[1], len(n[0] or ''))):
        if not any(key(n).startswith(key(o)) or key(o).startswith(key(n)) for o in out): out.append((n[0] and re.sub(r'\s+', ' ', n[0]).strip() and (n[0][0].upper() + re.sub(r'\s+', ' ', n[0]).strip()[1:]), n[1]))
    return out
def own_first(b): own = plain([names(b['t'])]) if b['k'] != 'house' else []; return own + [n for n in plain(b['signs'] + own) if n not in own and not any((n[0] or 'x') in (o[0] or '') for o in own)]
rows = []; steep = 0; floors_known = 0
for b in B:
    q = np.array(b['p'].exterior.coords)[:-1]; A = b['p'].area; c = b['p'].centroid; h = int(rng.integers(0, 256)); lo, hi = LEVELS[b['k']]; lv = b['t'].get('building:levels', '')
    known = lv.isdigit() and int(lv) > 0
    if known: fl = int(lv); floors_known += 1
    elif 'fl' in b: fl = b['fl']
    else:
        fl = int(rng.integers(lo, hi + 1))
        if b['k'] == 'shops': fl = min(4, max(1, round(1 + (A > 90) * rng.uniform(.4, 1.2) + (A > 260) * rng.uniform(.3, 1.2) + (A > 600) * .8)))
        if b['k'] in ('school', 'civic', 'hospital') and A < 160: fl = min(fl, 2)
    e = [(q[i], q[(i + 1) % len(q)]) for i in range(len(q))]; best = 0
    if len(k_ := main_tree.query_nearest(c)):
        l = road_shapes[main[int(k_[0])]]; t0 = l.interpolate(l.project(c)); v = np.array([t0.x - c.x, t0.y - c.y]); v /= np.hypot(*v) + 1e-6; sc = []
        for u, w in e: d = w - u; L = math.hypot(*d); nrm = np.array([d[1], -d[0]]) / (L + 1e-9); sc.append(float(nrm @ v) * min(L, 14) ** .5)
        best = int(np.argmax(sc))
    ring = np.array([b['p'].exterior.interpolate(s).coords[0] for s in np.arange(0, b['p'].length, 3)]); y = ground(*ring.T); top, low = float(np.percentile(y, 88)), float(y.min()); base = top + (.45 if b['k'] in ('house', 'church', 'temple', 'mosque') else .2); base = min(base, low + 4.5) if top - low > 4 else base; steep += top - low > 2
    clear, wall = surroundings(len(rows), q, best)
    f = b['p'].area / (b['p'].minimum_rotated_rectangle.area + 1e-6); box_like = len(q) <= 6 and f > .86
    rows.append(dict(o=b['id'], k=KIND.index(b['k']), f=fl, e=b['est'], v=int(known), h=h, y=round(base * 100), b=round((low - .7) * 100), d=best, r=int(box_like), p=[round(float(v) * 100) for a in q for v in a], s=[word(*n) for n in own_first(b)][:12], c=round(clear * 10), **({'w': wall} if wall else {})))
report['buildings'] = dict(total=len(B), mapped=sum(b['est'] == 0 for b in B), at_mapped_places=sum(b['est'] == 1 for b in B), estimated_homes=homes); report['floors_mapped'] = floors_known; report['on_steep_ground'] = steep
report['not_built'] = dict(dropped); report['by_kind'] = dict(Counter(b['k'] for b in B))

# ---------------------------------------------------------------- landmarks: real ones only. Text says what the map or a cited source says.
MARKS = json.loads((HERE / 'landmarks.json').read_text()); marks = []; idx = {b['id']: i for i, b in enumerate(B)}
for m in MARKS:
    ref = m['osm']; i = idx.get(ref, idx.get('g' + ref[1:])); num = ref[1:]
    if i is not None: c = B[i]['p'].centroid; x, z = c.x, c.y
    elif ref[0] == 'w': x, z = np.mean([nodes[n] for n in ways[num][0]], axis=0)
    else: x, z = nodes[num]
    t = ways[num][1] if ref[0] == 'w' else node_tags[num]; en, ml = names(t)
    if i is None: d = shapely.distance([b['p'] for b in B], Point(x, z)); j = int(np.argmin(d)); i = j if d[j] < 14 and m.get('building', True) else None
    top = float(ground(x, z)) if i is None else rows[i]['y'] / 100 + rows[i]['f'] * FH[B[i]['k']]
    marks.append(dict(name=m.get('name') or en, ml=ml if m.get('ml', True) else None, kind=m['kind'], text=m['text'], x=round(float(x), 1), z=round(float(z), 1), y=round(top, 1), osm=ref, **({'b': i} if i is not None else {}), **({'source': m['source']} if 'source' in m else {})))
report['landmarks'] = len(marks)

# ---------------------------------------------------------------- plants
built = np.asarray(raster([b['p'].buffer(1.6) for b in B])) > 0
yard = np.asarray(raster([b['p'].buffer(17) for b in B if b['k'] in ('house',)])) > 0
centre_built = nd.gaussian_filter(built.astype('f4'), 16)
tiles = np.vstack([tifffile.imread(HERE / '.cache' / f'{a}.tif') for a in ('10', '09')])[3380:3900, 1820:2350].astype(float)
bare = nd.gaussian_filter(nd.gaussian_filter(tiles, 7) + nd.grey_opening(tiles - nd.gaussian_filter(tiles, 7), size=(5, 5)), 1.1); canopy30 = np.clip(tiles - bare, 0, 12) / 12
g = np.linspace(-HALF, HALF, 600); gx, gz = np.meshgrid(g, g); lon, lat = pyproj.Transformer.from_crs(32643, 4326, always_xy=True).transform(gx + E0, N0 - gz)
canopy = up(nd.gaussian_filter(nd.map_coordinates(canopy30, [(11 - lat) * 3600 - 3380, (lon - 76) * 3600 - 1820], order=1), 1.5))
def patches(n, seed): r = np.random.default_rng(seed).random((n, n)); return up(nd.zoom(r, 600 / n, order=3))
block = paved | built | wet | np.isin(land, (7, 9, 21, 22)); near_road = nd.binary_dilation(paved, iterations=2)
river_near = nd.binary_dilation(wet, iterations=7) & ~wet; PL = ['palm', 'areca', 'mango', 'jack', 'banyan', 'rubber', 'bamboo', 'banana', 'bush', 'flower']; out = []
# Rubber stands in rows: mapped plantations, and estimated ones on wooded slopes away from homes
rub = (land == 23) | ((patches(34, 7) > .56) & (canopy > .16) & (slope > .05) & (high > 16) & ~nd.binary_dilation(yard, iterations=6) & np.isin(land, (0, 3, 4, 12))); rub &= ~block & ~near_road
a = np.arange(-HALF, HALF, 1); u, v = np.meshgrid(np.arange(-4300, 4300, 7.2), np.arange(-4300, 4300, 5.4)); ang = .5; x, z = (u * math.cos(ang) - v * math.sin(ang)).ravel(), (u * math.sin(ang) + v * math.cos(ang)).ravel(); ok = (np.abs(x) < HALF - 12) & (np.abs(z) < HALF - 12); x, z = x[ok], z[ok]; ok = at_(rub, x, z); x, z = x[ok], z[ok]
x, z = x + rng.normal(0, .3, len(x)), z + rng.normal(0, .3, len(z)); out.append(np.c_[x, z, np.full(len(x), 5), rng.uniform(.82, 1.12, len(x))]); report['rubber_ha'] = round(float(rub.sum()) * (2 * HALF / R) ** 2 / 1e4)
# All other trees: a jittered grid, thinned by how much tree cover the height model shows
n = int(2 * HALF / 8.2); u, v = np.meshgrid(np.arange(n), np.arange(n)); x, z = (((w.ravel() + rng.random(n * n)) * 8.2 - HALF + 4) for w in (u, v)); ok = (np.abs(x) < HALF - 10) & (np.abs(z) < HALF - 10) & ~at_(block, x, z) & ~at_(rub, x, z); x, z = x[ok], z[ok]
cn, ld, yd, rn, cb = (at_(q, x, z) for q in (canopy, land, yard, river_near, centre_built)); p = .2 + cn * .72 + .16 * yd + .2 * rn; p = np.where(np.isin(ld, (3,)), .8, p); p = np.where(np.isin(ld, (5, 6)), .06, p); p = np.where(ld == 24, 0, p); p = np.where(at_(near_road, x, z), p * .45, p) * np.clip(1.2 - cb * 1.2, .45, 1)
p *= min(1, (TREES - len(out[0])) / p.sum()); ok = rng.random(len(x)) < p; x, z, yd, rn, ld, cn = x[ok], z[ok], yd[ok], rn[ok], ld[ok], cn[ok]; r = rng.random(len(x)); grove = at_(patches(48, 9), x, z)
kind = np.select([rn & (r < .34), (yd > 0) & (r < .13), (yd > 0) & (r < .3), r < .2 + .34 * (grove > .55), r < .58 + .1 * (grove > .55), r < .96], [6, 7, 1, 0, 2, 3], 4); kind = np.where((kind == 4) & (rng.random(len(x)) < .7), 2, kind)
out.append(np.c_[x, z, kind, rng.uniform(.75, 1.2, len(x)) * np.choose(kind, [1, 1, 1.3, 1.25, 1.1, 1, 1.1, 1, 1, 1])])
# Banana fields and garden rows
u, v = np.meshgrid(np.arange(-HALF, HALF, 3.1), np.arange(-HALF, HALF, 3.1)); x, z = u.ravel(), v.ravel(); ok = at_((land == 24) & ~block, x, z); out.append(np.c_[x[ok], z[ok], np.full(ok.sum(), 7), rng.uniform(.8, 1.2, ok.sum())])
x, z = rng.uniform(-HALF + 10, HALF - 10, (2, BUSHES * 4)); ok = ~at_(block, x, z); x, z = x[ok], z[ok]; p = .12 + .5 * at_(river_near, x, z) + .28 * at_(yard, x, z) + .2 * at_(canopy, x, z); ok = rng.random(len(x)) < p; x, z = x[ok][:BUSHES], z[ok][:BUSHES]; fl = at_(yard, x, z) & (rng.random(len(x)) < .3); out.append(np.c_[x, z, np.where(fl, 9, 8), rng.uniform(.8, 1.9, len(x))])
P = np.vstack(out); hit = np.zeros(len(P), bool); hit[shapely.STRtree(shapely.points(P[:, :2])).query([l.buffer(r['w'] / 2 + .4) for l, r in zip(road_shapes, roads)], predicate='intersects')[1]] = True; P = P[~hit]; P = P[rng.permutation(len(P))]; cell = (np.clip((P[:, 1] + HALF) // 300, 0, 19) * 20 + np.clip((P[:, 0] + HALF) // 300, 0, 19)).astype(int); o = np.argsort(cell, kind='stable'); P, cell = P[o], cell[o]
report['plants'] = {PL[k]: int(c) for k, c in sorted(Counter(P[:, 2].astype(int)).items())}
q = np.c_[np.round((P[:, 0] + HALF) * 10), np.round((P[:, 1] + HALF) * 10)].astype('<u2'); (OUT / 'plants.bin').write_bytes(gzip.compress(q[:, 0].tobytes() + q[:, 1].tobytes() + P[:, 2].astype('u1').tobytes() + np.round(P[:, 3] * 100).astype('u1').tobytes(), 9, mtime=0))
# Trodden soil and paving round the buildings, for the ground colour
yards = Image.new('L', (R, R), 0); raster([b['p'].buffer(4) for b in B if b['k'] == 'house'], 30, yards); raster([b['p'].buffer(9 if b['k'] == 'shops' else 7) for b in B if b['k'] != 'house'], 31, yards); raster([p.buffer(-1) for p, t in education if t.get('amenity') in ('bus_station', 'marketplace')], 31, yards); yards = np.asarray(yards); land = np.where((yards > 0) & ~np.isin(land, (21, 22)), yards, land)
(OUT / 'land.bin').write_bytes(gzip.compress(land.astype('u1').tobytes(), 9, mtime=0))
(OUT / 'town.json').write_text(json.dumps(dict(kinds=KIND, fh=[FH[k] for k in KIND], text=text, landmarks=marks, plants=PL, cells=np.bincount(cell, minlength=400).tolist(), land=R, report=report, buildings=rows), ensure_ascii=False, separators=(',', ':')))
(HERE / 'town-report.json').write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n'); print(json.dumps(report, indent=1, ensure_ascii=False)); [print(n, (OUT / n).stat().st_size) for n in ('town.json', 'plants.bin', 'land.bin')]
