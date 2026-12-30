"""Turns the OpenStreetMap extract and the Copernicus heights into the files the game loads.

    python tools/geo/fetch.py && python tools/geo/build.py

Needs: pip install numpy scipy shapely pyproj tifffile imagecodecs pillow mapbox_earcut
World space: 1 unit = 1 metre, +x east, +z south, origin at the town centre (UTM 43N). See GEOGRAPHY.md for the method.
"""
import collections, gzip, json, math, xml.etree.ElementTree as ET
from pathlib import Path
import mapbox_earcut, numpy as np, pyproj, shapely, shapely.ops, tifffile
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd, sparse
from scipy.sparse import linalg as sla
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

HERE = Path(__file__).parent
OUT = HERE.parent.parent / 'public' / 'geo' / 'muvattupuzha'
OUT.mkdir(parents=True, exist_ok=True)
CENTRE = (76.5789749, 9.9894229)
SIZE, HALF, CELL = 6000, 3000, 4
STEP = 6            # spacing of road samples
WATER_MIN = 3.6     # narrowest stream that still shows on the height grid
to_utm = pyproj.Transformer.from_crs(4326, 32643, always_xy=True)
to_geo = pyproj.Transformer.from_crs(32643, 4326, always_xy=True)
E0, N0 = to_utm.transform(*CENTRE)
# The page turns metres back into degrees with this fit. Grid north and true north differ by 0.27 degrees here, so a plain scale would be 14 m out at the edge.
def _fit():
    g = np.linspace(-HALF, HALF, 9); x, z = (v.ravel() for v in np.meshgrid(g, g)); lon, lat = to_geo.transform(x + E0, N0 - z); A = np.c_[np.ones(len(x)), x, z, x * z, x * x, z * z]
    return [[float(f'{c:.12g}') for c in np.linalg.lstsq(A, v, rcond=None)[0]] for v in (lon, lat)]
LONLAT = _fit()
report = {}

# ---------------------------------------------------------------- the extract
root = ET.fromstring(gzip.open(HERE / 'source' / 'muvattupuzha.osm.gz').read())
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
ids = [n.get('id') for n in root.iter('node')]
ex, ny = to_utm.transform([float(n.get('lon')) for n in root.iter('node')], [float(n.get('lat')) for n in root.iter('node')])
nodes = {i: (x - E0, N0 - y) for i, x, y in zip(ids, ex, ny)}
node_tags = {n.get('id'): tags(n) for n in root.iter('node') if n.find('tag') is not None}
ways = {w.get('id'): ([x.get('ref') for x in w.findall('nd') if x.get('ref') in nodes], tags(w)) for w in root.iter('way')}
relations = [(r.get('id'), [(m.get('type'), m.get('ref'), m.get('role')) for m in r.findall('member')], tags(r)) for r in root.iter('relation')]

def polygon(refs):
    if len(refs) < 4 or refs[0] != refs[-1]: return None
    p = shapely.make_valid(Polygon([nodes[i] for i in refs]))
    return p if p.area > 0 else None

def relation_polygon(members):
    rings = {'outer': [], 'inner': []}
    for kind, ref, role in members:
        if kind == 'way' and ref in ways and len(ways[ref][0]) > 1:
            rings['inner' if role == 'inner' else 'outer'].append(LineString([nodes[i] for i in ways[ref][0]]))
    outer = unary_union(list(shapely.ops.polygonize(unary_union(rings['outer']))) or [Polygon()])
    inner = unary_union(list(shapely.ops.polygonize(unary_union(rings['inner']))) or [Polygon()]) if rings['inner'] else Polygon()
    return outer.difference(inner)

# ---------------------------------------------------------------- heights
raw = np.vstack([tifffile.imread(HERE / '.cache' / f'{a}.tif') for a in ('10', '09')])   # 11 N to 9 N, 76 E to 77 E
def geo_pixels(x, z):
    lon, lat = to_geo.transform(np.asarray(x) + E0, N0 - np.asarray(z))
    return (11 - lat) * 3600, (lon - 76) * 3600
r0, r1, c0, c1 = 3380, 3900, 1820, 2350       # a window about 7 km out from the centre
dem = raw[r0:r1, c0:c1].astype(float)
# The satellite sees roofs and tree tops. Broad relief is kept, and bumps narrower than about 150 m are lowered to the ground around them.
broad = nd.gaussian_filter(dem, 7)
ground30 = nd.gaussian_filter(broad + nd.grey_opening(dem - broad, size=(5, 5)), 1.1)
low30 = nd.minimum_filter(dem, 3)
def sample30(a, x, z, order=1):
    r, c = geo_pixels(x, z)
    return nd.map_coordinates(a, [np.asarray(r) - r0, np.asarray(c) - c0], order=order, mode='nearest')
N = SIZE // CELL + 1
axis = np.linspace(-HALF, HALF, N)
GX, GZ = np.meshgrid(axis, axis)
ground = sample30(ground30, GX, GZ, 3)
report['surface_range'] = [round(float(dem.min()), 1), round(float(dem.max()), 1)]
def bil(a, x, z):
    x, z = np.asarray(x, float), np.asarray(z, float)
    return nd.map_coordinates(a, [(np.atleast_1d(z) + HALF) / CELL, (np.atleast_1d(x) + HALF) / CELL], order=1, mode='nearest').reshape(x.shape)

# ---------------------------------------------------------------- rivers
frame = box(-HALF - 250, -HALF - 250, HALF + 250, HALF + 250)
def resample(pts, step):
    p = np.asarray(pts, float); keep = np.r_[True, np.hypot(*np.diff(p, axis=0).T) > 1e-6]; p = p[keep]
    out = [p[:1]]
    for a, b in zip(p, p[1:]):
        n = max(1, math.ceil(math.dist(a, b) / step)); t = np.arange(1, n + 1)[:, None] / n
        out.append(a + (b - a) * t)
    return np.vstack(out)

RIVERS = {'27810141': 'Muvattupuzha River', '45730907': 'Kaliyar River', '817442417': 'Kothamangalam River', '1049788650': 'Thodupuzha River'}
JOIN = {'45730907': '27810141', '1049788650': '27810141', '817442417': '45730907'}
river_lines, profile = {}, {}
for rid in ['27810141', '45730907', '1049788650', '817442417']:
    p = resample([nodes[i] for i in ways[rid][0]], 10)
    p = p[(np.abs(p) < 6200).all(1)]
    # The elevation model levels each reach of the river. Follow those steps from the mouth up, smoothed into a gentle fall.
    v = nd.minimum_filter1d(sample30(low30, p[:, 0], p[:, 1]), 25)
    down = v[::-1] if p[0][0] > p[-1][0] or rid != '27810141' else v
    p_up = p[::-1]; v_up = v[::-1]                     # OpenStreetMap draws rivers in the direction of flow
    v_up = nd.gaussian_filter1d(np.maximum.accumulate(v_up), 30, mode='nearest')
    if rid in JOIN:
        q = river_lines[JOIN[rid]]; k = np.argmin(np.hypot(*(q - p_up[0]).T)); start = profile[JOIN[rid]][k]
        v_up = np.maximum.accumulate(start + (v_up - v_up[0]).clip(0)) if v_up[0] >= start else np.maximum(v_up, start)
    river_lines[rid], profile[rid] = p_up, v_up
RP = np.vstack(list(river_lines.values())); RL = np.concatenate(list(profile.values()))
RD = np.vstack([-np.gradient(p, axis=0) for p in river_lines.values()]); RD /= np.hypot(*RD.T)[:, None] + 1e-9
river_tree = cKDTree(RP)
def river_level(x, z):
    d, i = river_tree.query(np.c_[np.ravel(x), np.ravel(z)], k=6)
    w = 1 / (d + 15) ** 2
    return ((RL[i] * w).sum(1) / w.sum(1)).reshape(np.shape(x))

river_parts, ponds = [], []
for i, (refs, t) in ways.items():
    if t.get('natural') == 'water' or t.get('waterway') == 'riverbank':
        p = polygon(refs)
        if p is None: continue
        if t.get('water') in ('river', 'stream') or t.get('waterway') == 'riverbank': river_parts.append(p)
        else: ponds.append((p, t))
for i, m, t in relations:
    if t.get('natural') == 'water':
        p = relation_polygon(m); (river_parts.append(p) if t.get('water') == 'river' else ponds.append((p, t)))
# The upper river is only partly drawn as an area. Where a bank is missing, use a channel of the width of the mapped neighbours.
mapped = unary_union([p.buffer(0.3) for p in river_parts])
gaps = [LineString(river_lines[r]).difference(mapped.buffer(4)) for r in RIVERS]
gap_km = sum(g.length for g in gaps if g.length) / 1000
river = unary_union([mapped] + [LineString(l.coords).buffer(12) for g in gaps for l in getattr(g, 'geoms', [g]) if l.length > 1]).intersection(frame)
# Where the riverside path is drawn a little inside the river, the path is right and the bank is moved
walks = [LineString([nodes[k] for k in refs]) for refs, t in ways.values() if t.get('highway') in ('footway', 'path', 'service', 'residential') and not t.get('bridge') and len(refs) > 1]
strip = unary_union([w.buffer(5) for w in walks if 15 < w.intersection(river).length])
before = river.area; river = river.difference(strip).buffer(-3.5).buffer(3.5); river = max(river.geoms, key=lambda g: g.area) if river.geom_type == 'MultiPolygon' and max(g.area for g in river.geoms) > .995 * river.area else river
report['bank_moved_for_paths_m2'] = round(before - river.area)
report['river_without_mapped_banks_km'] = round(gap_km, 2)
ponds = [(p, t) for p, t in ponds if p.intersects(frame) and p.area > 25 and not p.buffer(-1).intersects(river)]

streams = []
for i, (refs, t) in ways.items():
    kind = t.get('waterway')
    if kind not in ('stream', 'canal', 'drain', 'ditch') or len(refs) < 2: continue
    if t.get('tunnel') or t.get('covered') == 'yes' or t.get('location') == 'underground': continue
    line = LineString([nodes[k] for k in refs])
    if not line.intersects(frame): continue
    width = float(t['width'].rstrip(' m')) if 'width' in t else {'canal': 5, 'stream': 3.6, 'drain': 3.6, 'ditch': 3.6}[kind]
    if line.length > 4000 or 'മുളവൂർ' in t.get('name', ''): width = max(width, 7)
    streams.append(dict(id=i, kind=kind, t=t, w=max(width, WATER_MIN), p=resample(line.coords, 8), bridge=t.get('bridge') == 'yes'))

def fine_sdf(shape, res=2):
    """Distance to the shape's edge on the height grid. Positive on land, negative in the water."""
    n = (SIZE + 200) // res; im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im)
    f = lambda c: [((x + HALF + 100) / res - .5, (z + HALF + 100) / res - .5) for x, z in c]
    for g in getattr(shape, 'geoms', [shape]):
        if g.geom_type != 'Polygon': continue
        d.polygon(f(g.exterior.coords), fill=255)
        for h in g.interiors: d.polygon(f(h.coords), fill=0)
    m = np.asarray(im) > 0
    s = (nd.distance_transform_edt(~m) - nd.distance_transform_edt(m)) * res
    s = nd.gaussian_filter(s, .7)
    return nd.map_coordinates(s, [(GZ + HALF + 100) / res - .5, (GX + HALF + 100) / res - .5], order=1)
river_sdf = fine_sdf(river)
pond_sdf = fine_sdf(unary_union([p for p, _ in ponds]))

# ---------------------------------------------------------------- roads: which ways, how wide
#       lanes one way, lanes two way, lane width, shoulders, rank, weight of straightness
CLASS = {
    'trunk': (1, 2, 3.5, 3.0, 6, 260), 'primary': (2, 2, 3.4, 1.4, 5, 200), 'secondary': (1, 2, 3.0, .7, 4, 90), 'tertiary': (1, 2, 2.6, .5, 3, 60),
    'unclassified': (1, 1, 4.0, .3, 2, 30), 'residential': (1, 1, 3.4, .2, 1, 20), 'living_street': (1, 1, 3.0, 0, 1, 16), 'service': (1, 1, 3.4, 0, 1, 16),
    'busway': (1, 1, 5.5, 0, 1, 20), 'track': (1, 1, 2.6, 0, 0, 12), 'footway': (1, 1, 1.8, 0, -1, 8), 'path': (1, 1, 1.3, 0, -1, 6), 'steps': (1, 1, 1.8, 0, -1, 4),
    'pedestrian': (1, 1, 3.5, 0, -1, 12), 'cycleway': (1, 1, 2.2, 0, -1, 12),
}
roads = []
for i, (refs, t) in ways.items():
    h = t.get('highway', ''); base = h.replace('_link', '')
    if base not in CLASS or t.get('area') == 'yes' or len(refs) < 2: continue
    one, two, lane, shoulder, rank, stiff = CLASS[base]
    oneway = t.get('oneway') in ('yes', '1', '-1') or t.get('junction') == 'roundabout'
    lanes = int(t['lanes']) if t.get('lanes', '').isdigit() else (one if oneway else two)
    if h.endswith('_link'): lanes, shoulder = int(t.get('lanes', 1)), 1.2
    if lanes == 1 and rank >= 3: lane = max(lane, 3.6)
    if lanes >= 2 and base in ('unclassified', 'residential', 'service', 'living_street'): lane = 2.7
    layer = int(t['layer']) if t.get('layer', '').lstrip('-').isdigit() else (1 if t.get('bridge') else 0)
    level = max(1, layer) if t.get('bridge') else (min(-1, layer) if t.get('tunnel') or layer < 0 else 0)
    if t.get('oneway') == '-1': refs = refs[::-1]
    marks = t.get('lane_markings') == 'yes' or (t.get('lane_markings') != 'no' and rank >= 4 and lanes >= 2)
    ring = t.get('junction') == 'roundabout'
    roads.append(dict(id=i, t=t, refs=refs, cls=h, rank=rank, stiff=stiff, w=lanes * lane + shoulder, lanes=lanes, oneway=oneway, level=level,
                      bridge=bool(t.get('bridge')), tunnel=False, marks=marks, ring=ring, loose=t.get('surface') in ('unpaved', 'gravel', 'dirt', 'ground', 'compacted') or base == 'track'))

# ---------------------------------------------------------------- road samples: one graph, shared at OpenStreetMap nodes
PX, node_index, edges = [], {}, []
def vertex(p, key=None):
    if key is not None and key in node_index: return node_index[key]
    PX.append(p)
    if key is not None: node_index[key] = len(PX) - 1
    return len(PX) - 1
use = collections.Counter(k for r in roads for k in dict.fromkeys(r['refs']))
EDGE = HALF + 150
parts = []
for r in roads:
    run = []
    refs = r['refs']
    for a, b in zip(refs, refs[1:]):
        pa, pb = nodes[a], nodes[b]
        if max(map(abs, pa)) > EDGE and max(map(abs, pb)) > EDGE and not LineString([pa, pb]).intersects(frame):
            if len(run) > 1: parts.append((r, run))
            run = []; continue
        if not run: run = [a]
        run.append(b)
    if len(run) > 1: parts.append((r, run))
segments = []
for r, refs in parts:
    P = np.array([nodes[k] for k in refs]); L = np.hypot(*np.diff(P, axis=0).T); keep = np.r_[True, L > .01]
    refs = [k for k, q in zip(refs, keep) if q]; P = P[keep]
    if len(P) < 2: continue
    idx = [vertex(P[0], refs[0])]
    for j in range(len(P) - 1):
        # A gentle Catmull-Rom curve through the mapped points, straight where a bend is sharp or a junction sits
        p0 = P[j - 1] if j > 0 else 2 * P[j] - P[j + 1]; p3 = P[j + 2] if j + 2 < len(P) else 2 * P[j + 1] - P[j]
        a, b = P[j], P[j + 1]; l = math.dist(a, b); n = max(1, math.ceil(l / STEP))
        def tangent(q0, q1, q2, key):
            u, v = q1 - q0, q2 - q1; lu, lv = math.hypot(*u), math.hypot(*v)
            c = float(u @ v / (lu * lv + 1e-9))
            if c < .55 or (use[key] > 1 and c < .8): return (b - a) / l
            m = u / lu * lv + v / lv * lu; return m / (math.hypot(*m) + 1e-9)
        ta, tb = tangent(p0, a, b, refs[j]), tangent(a, b, p3, refs[j + 1]); s = min(l, 14)
        for k in range(1, n):
            t = k / n; h1 = 2 * t**3 - 3 * t**2 + 1; h2 = t**3 - 2 * t**2 + t; h3 = -2 * t**3 + 3 * t**2; h4 = t**3 - t**2
            idx.append(vertex(h1 * a + h2 * ta * s + h3 * b + h4 * tb * s))
        idx.append(vertex(b, refs[j + 1]))
    segments.append(dict(r=r, i=np.array(idx), refs=refs))
XY = np.array(PX); M = len(XY)
straight = max((LineString(XY[s['i']]).hausdorff_distance(LineString([nodes[k] for k in s['refs']])) for s in segments), default=0)
report['largest_shift_from_map_m'] = round(straight, 2)

is_bridge = np.zeros(M, bool); at_grade = np.zeros(M, bool); half_w = np.zeros(M); rank_v = np.full(M, -2); level_v = np.zeros(M, int)
arms = collections.defaultdict(list)
for si, s in enumerate(segments):
    i, r = s['i'], s['r']
    if r['bridge']: is_bridge[i] = True
    else: at_grade[i] = True
    half_w[i] = np.maximum(half_w[i], r['w'] / 2); rank_v[i] = np.maximum(rank_v[i], r['rank']); level_v[i] = r['level']
    for k in range(len(i)):
        if k > 0: arms[i[k]].append((si, k, -1))
        if k < len(i) - 1: arms[i[k]].append((si, k, 1))
is_bridge &= ~at_grade
g_v = bil(ground, XY[:, 0], XY[:, 1])
river_v = bil(river_sdf, XY[:, 0], XY[:, 1])

# A road that crosses the river without a bridge tag still needs a bridge. Shallow overlaps are bank mapping, not crossings.
inferred = 0
for s in segments:
    if s['r']['bridge'] or s['r']['rank'] < 0: continue
    wet = river_v[s['i']] < -3
    if wet.any():
        lab, n = nd.label(wet)
        for k in range(1, n + 1):
            w = np.flatnonzero(lab == k)
            if 0 < w[0] and w[-1] < len(wet) - 1 and river_v[s['i'][w]].min() < -7: is_bridge[s['i'][w]] = True; inferred += 1
report['bridges_inferred'] = inferred

# ---------------------------------------------------------------- crossings at different levels
seg_a, seg_b, seg_s = [], [], []
for si, s in enumerate(segments):
    seg_a += list(s['i'][:-1]); seg_b += list(s['i'][1:]); seg_s += [si] * (len(s['i']) - 1)
seg_a, seg_b, seg_s = map(np.array, (seg_a, seg_b, seg_s))
lines = shapely.linestrings(np.stack([XY[seg_a], XY[seg_b]], 1))
tree = shapely.STRtree(lines)
qa, qb = tree.query(lines, predicate='crosses')
over = []; flat = 0
for a, b in zip(qa, qb):
    if a >= b: continue
    la, lb = segments[seg_s[a]]['r']['level'], segments[seg_s[b]]['r']['level']
    if la == lb: flat += 1; continue
    u, l = (a, b) if la > lb else (b, a)
    rl = segments[seg_s[l]]['r']; over.append((u, l, 5.6 if rl['rank'] >= 1 else 3.6))
report['roads_over_roads'] = len(over); report['crossings_without_shared_node'] = flat

# ---------------------------------------------------------------- road heights: a sparse least-squares fit
# Each sample wants to sit on the ground, and each road wants a smooth profile. Bridges ignore the ground and only keep the smooth profile and their clearances.
rows, cols, vals, rhs = [], [], [], []
def term(ids_, coef, target):
    n = len(rhs); rows.extend([n] * len(ids_)); cols.extend(ids_); vals.extend(coef); rhs.append(target)
def solve(extra):
    global rows, cols, vals, rhs
    keep = (len(rows), len(rhs))
    for e in extra: term(*e)
    A = sparse.csr_matrix((vals, (rows, cols)), shape=(len(rhs), M)); b = np.array(rhs)
    h = sla.spsolve((A.T @ A + 1e-9 * sparse.eye(M)).tocsc(), A.T @ b)
    del rows[keep[0]:], cols[keep[0]:], vals[keep[0]:], rhs[keep[1]:]
    return h
spine = np.zeros(M)
for s in segments: spine[s['i']] = np.maximum(spine[s['i']], s['r']['stiff'])
for i in range(M): term([i], [1.0 if not is_bridge[i] else .001], g_v[i] * (1.0 if not is_bridge[i] else .001))
def bend(a, m, b, stiff):
    la, lb = max(math.dist(XY[a], XY[m]), 1), max(math.dist(XY[m], XY[b]), 1)
    if a == b: return
    k = math.sqrt(stiff * 8) * STEP
    term([a, m, b], [k / la, -k / la - k / lb, k / lb], 0)
for m, ar in arms.items():
    out = [(segments[s]['i'][k + d], segments[s]['r']) for s, k, d in ar]
    done = set()
    for x in range(len(out)):
        for y in range(x + 1, len(out)):
            u, v = XY[out[x][0]] - XY[m], XY[out[y][0]] - XY[m]
            if u @ v / (np.hypot(*u) * np.hypot(*v) + 1e-9) < -.6: bend(out[x][0], m, out[y][0], max(min(out[x][1]['stiff'], out[y][1]['stiff']), 6)); done |= {x, y}
for a, b in zip(seg_a, seg_b): term([a, b], [6 / max(math.dist(XY[a], XY[b]), 1), -6 / max(math.dist(XY[a], XY[b]), 1)], 0)
near_river = river_level(XY[:, 0], XY[:, 1])
extra = []
need = [(i, near_river[i] + (5.0 if is_bridge[i] else 1.6)) for i in np.flatnonzero(river_v < 0)]
for it in range(7):
    h = solve(extra); extra = []; worst = 0
    for u, l, c in over:
        hu, hl = h[[seg_a[u], seg_b[u]]].mean(), h[[seg_a[l], seg_b[l]]].mean()
        extra.append(([seg_a[u], seg_b[u], seg_a[l], seg_b[l]], [6, 6, -6, -6], 12 * (c + .15))) if hu - hl < c + .6 else None; worst = max(worst, c - hu + hl)
    for i, m in need:
        if h[i] < m + .1: extra.append(([i], [8], 8 * (m + .1))); worst = max(worst, m - h[i])
report['worst_clearance_gap_m'] = round(float(worst), 2)
H = h
grade = np.abs(H[seg_a] - H[seg_b]) / np.maximum(np.hypot(*(XY[seg_a] - XY[seg_b]).T), .5)
report['grades_95th_and_max'] = {c: [round(float(np.percentile(g, 95)), 3), round(float(g.max()), 3)] for c in CLASS if len(g := grade[[segments[s]['r']['cls'] == c for s in seg_s]])}
report['cut_and_fill_95th_m'] = round(float(np.percentile(np.abs(H - g_v)[~is_bridge], 95)), 2)

# ---------------------------------------------------------------- the ground, shaped by water and roads
T = ground.copy()
lvl = river_level(GX, GZ)
bank = lvl + .25 + np.maximum(river_sdf, 0) * .62
T = np.where(river_sdf > 0, np.where(river_sdf < 60, np.minimum(np.maximum(T, lvl + .5), bank), T), T)
report['ground_below_river'] = int(((ground < lvl) & (river_sdf > 60) & (river_sdf < 400)).sum())
T = np.where(river_sdf <= 0, lvl + .25 + np.maximum(river_sdf * .55, -4.5), T)

pond_level = np.full(len(ponds), 0.0); cent = []
for k, (p, t) in enumerate(ponds):
    x, z = np.array(p.exterior.coords if p.geom_type == 'Polygon' else p.convex_hull.exterior.coords).T
    pond_level[k] = np.percentile(bil(ground, x, z), 10) - .5; cent.append((p, k))
ptree = shapely.STRtree([p for p, _ in ponds])
m = np.argwhere(pond_sdf < 9)
if len(m):
    k = ptree.nearest(shapely.points(axis[m[:, 1]], axis[m[:, 0]])); s = pond_sdf[m[:, 0], m[:, 1]]; pl = pond_level[k]
    cur = T[m[:, 0], m[:, 1]]
    T[m[:, 0], m[:, 1]] = np.where(s > 3, cur + (pl - .3 + (s - 3) * .6 - cur) * np.clip(1 - (s - 3) / 6, 0, 1) ** .5, pl - .3 + np.clip(s * .6, -1.7, 0))

for s in streams:
    g = bil(T, s['p'][:, 0], s['p'][:, 1]); n = len(g)
    s['h'] = nd.gaussian_filter1d(nd.minimum_filter1d(g, min(5, n)), 4, mode='nearest') - .55
    if s['kind'] == 'stream' and n > 3:       # streams only ever run downhill, in the direction they are drawn
        s['h'] = np.minimum.accumulate(s['h'])
    if s['bridge']: s['h'] = np.linspace(g[0] - .4, g[-1] - .4, n)
open_streams = [s for s in streams if not s['bridge']]
SP = np.vstack([s['p'] for s in open_streams]); SH = np.concatenate([s['h'] for s in open_streams]); SW = np.concatenate([np.full(len(s['p']), s['w'] / 2) for s in open_streams])
def dense(p, *a, step=2):
    out = []; ex_ = [[] for _ in a]
    for i in range(len(p) - 1):
        n = max(1, math.ceil(math.dist(p[i], p[i + 1]) / step)); t = np.arange(n) / n
        out.append(p[i] + (p[i + 1] - p[i]) * t[:, None])
        for e, v in zip(ex_, a): e.append(v[i] + (v[i + 1] - v[i]) * t)
    out.append(p[-1:]); [e.append(v[-1:]) for e, v in zip(ex_, a)]
    return [np.vstack(out)] + [np.concatenate(e) for e in ex_]
ds = [dense(s['p'], s['h'], np.full(len(s['p']), s['w'] / 2)) for s in open_streams]
dp, dh, dw = (np.concatenate([d[k] for d in ds]) for k in range(3))
stree = cKDTree(dp); flatXZ = np.c_[GX.ravel(), GZ.ravel()]
d, i = stree.query(flatXZ, distance_upper_bound=16); ok = np.isfinite(d); e = d[ok] - dw[i[ok]]; target = dh[i[ok]] - .34 + np.maximum((e - 2.9) * .6, np.minimum(e * .4, 0))      # flat for one grid cell past the bank, so no ground pokes through the water
t = T.ravel(); wet = river_sdf.ravel()[ok] < 2
t[ok] = np.where(wet, t[ok], np.minimum(t[ok], target)); T = t.reshape(T.shape)
water_ground = T.copy()

ds = []
for s in segments:
    i = s['i']; br = is_bridge[i]
    if s['r']['tunnel']: continue
    p, hh, ww, b = dense(XY[i], H[i], np.full(len(i), s['r']['w'] / 2), br.astype(float))
    ds.append((p[b < .01], hh[b < .01], ww[b < .01]))
RPt, RHt, RWt = (np.concatenate([d[k] for d in ds]) for k in range(3)); rtree = cKDTree(RPt)
d, i = rtree.query(flatXZ, k=10, distance_upper_bound=34)
i = np.where(np.isfinite(d), i, 0); e = np.where(np.isfinite(d), d - RWt[i], 1e6)
j = e.argmin(1); near = e[np.arange(len(e)), j]; hr = RHt[i[np.arange(len(e)), j]]
# Where roads overlap, the ground stays under the lowest one
inside = e < 1.2; hr = np.where(inside.any(1), np.where(inside, RHt[i], 1e6).min(1), hr)
t = T.ravel(); delta = hr - .09 - t
reach = 2.2 + 1.9 * np.abs(delta); f = np.clip(1 - (near - 1.4) / reach, 0, 1); f = f * f * (3 - 2 * f)
river_flat = river_sdf.ravel()
f = np.where((river_flat < 0) & (near > 1), 0, f)
f = np.where((river_flat >= 0) & (river_flat < 7) & (near > 1), f * river_flat / 7, f)
T = (t + delta * f).reshape(T.shape)
report['terrain_range_m'] = [round(float(T.min()), 1), round(float(T.max()), 1)]

# ---------------------------------------------------------------- check that the ground never covers a road
road_ground = bil(T, RPt[:, 0], RPt[:, 1]); inner = (np.abs(RPt) < HALF - 5).all(1)
report['road_samples_under_ground'] = int((road_ground > RHt - .01)[inner].sum()); report['road_samples'] = int(inner.sum())
report['road_gap_95th_m'] = round(float(np.percentile((RHt - road_ground)[inner], 95)), 2)

# ---------------------------------------------------------------- junction corners and islands
def triangulate(poly):
    rings = [np.array(poly.exterior.coords)[:-1]] + [np.array(h.coords)[:-1] for h in poly.interiors]
    v = np.vstack(rings); idx = mapbox_earcut.triangulate_float64(v, np.cumsum([len(r) for r in rings]).astype(np.uint32)).reshape(-1, 3)
    # Face up: +y normal needs this winding with +z south
    a, b, c = v[idx[:, 0]], v[idx[:, 1]], v[idx[:, 2]]
    cr = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    idx[cr > 0] = idx[cr > 0][:, ::-1]
    return v, idx
corner_v, corner_i = [], []; junctions = []
for m, ar in arms.items():
    ar = [a for a in ar if segments[a[0]]['r']['rank'] >= 0 and not segments[a[0]]['r']['tunnel']]
    if len(ar) < 3 or np.abs(XY[m]).max() > HALF: continue
    paths, buf = [], []
    for s, k, d in ar:
        i = segments[s]['i']; run = i[k:] if d > 0 else i[k::-1]; pts = [XY[run[0]]]; hs = [H[run[0]]]; l = 0
        for q in run[1:]:
            l += math.dist(pts[-1], XY[q]); pts.append(XY[q]); hs.append(H[q])
            if l > 26: break
        w = segments[s]['r']['w'] / 2; ln = LineString(pts); paths.append((np.array(pts), np.array(hs))); buf.append(ln.buffer(w, cap_style='flat', join_style='mitre', mitre_limit=2))
    big = sorted((segments[s]['r']['rank'] for s, _, _ in ar), reverse=True)
    rad = {6: 9, 5: 8, 4: 6.5, 3: 5, 2: 4, 1: 3, 0: 2}[big[1] if big[1] >= 0 else 0]
    u = unary_union(buf + [Point(XY[m]).buffer(min(segments[s]['r']['w'] / 2 for s, _, _ in ar))])
    fill = u.buffer(rad, quad_segs=6).buffer(-rad - .02, quad_segs=6).intersection(Point(XY[m]).buffer(22)).difference(u.buffer(-.12))
    junctions.append((m, len(ar), big[1]))
    if fill.is_empty: continue
    ap = np.vstack([dense(p, h_, step=1.5)[0] for p, h_ in paths]); ah = np.concatenate([dense(p, h_, step=1.5)[1] for p, h_ in paths]); kt = cKDTree(ap)
    for g in getattr(fill, 'geoms', [fill]):
        if g.geom_type != 'Polygon' or g.area < .4: continue
        v, ix = triangulate(g.simplify(.05))
        dd, ii = kt.query(v, k=min(4, len(ap))); ww = 1 / (dd + .3) ** 2; y = (ah[ii] * ww).sum(1) / ww.sum(1)
        base = sum(map(len, corner_v)); corner_v.append(np.c_[v[:, 0], y, v[:, 1], np.full(len(v), big[1])]); corner_i.append(ix + base)
report['junctions'] = len(junctions)
report['major_junctions'] = sum(1 for _, _, b in junctions if b >= 3)

surface = unary_union([LineString(XY[s['i']]).buffer(s['r']['w'] / 2, cap_style='flat') for s in segments if s['r']['rank'] >= 0 and not s['r']['bridge']])
dual = unary_union([LineString(XY[s['i']]).buffer(s['r']['w'] / 2, cap_style='flat') for s in segments if s['r']['oneway'] and s['r']['rank'] >= 4 and not s['r']['bridge']])
gap = dual.buffer(3.2).buffer(-3.2).difference(surface.buffer(.25)).buffer(-.35).buffer(.35)
islands = [g for g in getattr(gap, 'geoms', [gap]) if g.geom_type == 'Polygon' and g.area > 6]
for g in getattr(surface, 'geoms', [surface]):
    for hole in g.interiors:
        q = Polygon(hole)
        if 12 < q.area < 1600 and q.distance(dual) < 1 and (4 * math.pi * q.area / q.length ** 2 > .25 or q.area < 350): islands.append(q.buffer(-.3))
islands = unary_union(islands); isl_v, isl_i, isl_edge = [], [], []
road_rank_tree = cKDTree(RPt)
def ground_near(v):
    dd, ii = road_rank_tree.query(v, k=6); ww = 1 / (dd + .4) ** 2; return (RHt[ii] * ww).sum(1) / ww.sum(1)
count_islands = 0
for g in getattr(islands, 'geoms', [islands]):
    if g.geom_type != 'Polygon' or g.is_empty or np.abs(np.array(g.exterior.coords)).max() > HALF: continue
    count_islands += 1; g = g.simplify(.15)
    x0, z0, x1, z1 = g.bounds
    for cx in np.arange(math.floor(x0 / 10) * 10, x1, 10):
        for cz in np.arange(math.floor(z0 / 10) * 10, z1, 10):
            c = g.intersection(box(cx, cz, cx + 10, cz + 10))
            for q in getattr(c, 'geoms', [c]):
                if q.geom_type != 'Polygon' or q.area < .05: continue
                v, ix = triangulate(q); base = sum(map(len, isl_v)); isl_v.append(np.c_[v[:, 0], ground_near(v) + .16, v[:, 1]]); isl_i.append(ix + base)
    for ring in [g.exterior, *g.interiors]:
        p = resample(ring.coords, 6); y = ground_near(p); isl_edge.append(np.c_[p[:, 0], y, p[:, 1]])
report['islands_and_medians'] = count_islands

# ---------------------------------------------------------------- water surfaces
wv, wi = [], []
def add_water(poly, level, flow, cell):
    x0, z0, x1, z1 = poly.bounds
    xs, zs = np.arange(math.floor(x0 / cell) * cell, x1, cell), np.arange(math.floor(z0 / cell) * cell, z1, cell)
    shapely.prepare(poly)
    for cx in xs:
        for cz in zs:
            b = box(cx, cz, cx + cell, cz + cell)
            if not poly.intersects(b): continue
            c = poly.intersection(b)
            for q in getattr(c, 'geoms', [c]):
                if q.geom_type != 'Polygon' or q.area < .5: continue
                v, ix = triangulate(q); base = sum(map(len, wv)); fl = flow(v)
                wv.append(np.c_[v[:, 0], level(v), v[:, 1], fl]); wi.append(ix + base)
square = box(-HALF, -HALF, HALF, HALF)
def river_flow(v):
    _, i = river_tree.query(v, k=8); f = RD[i].mean(1); return np.c_[f, np.full(len(v), 1.0)]
add_water(river.buffer(5).intersection(square), lambda v: river_level(v[:, 0], v[:, 1]), river_flow, 40)
for k, (p, t) in enumerate(ponds):
    q = p.buffer(3).buffer(-2.6).intersection(square)
    if not q.is_empty: add_water(q, lambda v: np.full(len(v), pond_level[k]), lambda v: np.c_[np.zeros((len(v), 2)), np.zeros(len(v))], 60)
def ribbon(p, half):
    d = np.gradient(p, axis=0); d /= np.hypot(*d.T)[:, None] + 1e-9; n = np.c_[-d[:, 1], d[:, 0]] * np.reshape(half, (-1, 1)); return p - n, p + n, d
aqueducts = []
# Outside the square the rivers run on along their centre lines, at the width they have where they leave it
outside = []
for rid, p in river_lines.items():
    out = np.abs(p).max(1) > HALF - 12
    lab, n = nd.label(out)
    for k in range(1, n + 1):
        i = np.flatnonzero(lab == k)
        if len(i) < 4: continue
        near = i[np.abs(np.abs(p[i]).max(1) - HALF).argmin()]; w = float(np.clip(-bil(river_sdf, *np.clip(p[near], -HALF + 30, HALF - 30)), 11, 45))
        a, b, d = ribbon(p[i], w); y = profile[rid][i]; m_ = len(i); base = sum(map(len, wv)); outside.append((p[i], y, w))
        wv.append(np.c_[np.vstack([a, b])[:, 0], np.r_[y, y] - .03, np.vstack([a, b])[:, 1], -np.vstack([d, d]), np.ones(2 * m_)]); wi.append(np.array([[j, m_ + j, j + 1, m_ + j, m_ + j + 1, j + 1] for j in range(m_ - 1)]).reshape(-1, 3) + base)
OP = np.vstack([o[0] for o in outside]); OY = np.concatenate([o[1] for o in outside]); OW = np.concatenate([np.full(len(o[0]), o[2]) for o in outside]); otree = cKDTree(OP)
for s in streams:
    if s['bridge']: aqueducts.append([[round(float(x), 2), round(float(z), 2), round(float(y), 2)] for (x, z), y in zip(s['p'], s['h'])]); continue
    a, b, d = ribbon(s['p'], s['w'] / 2 + .3); inn = (np.abs(s['p']) < HALF).all(1)
    y = s['h'].copy(); rv = bil(river_sdf, s['p'][:, 0], s['p'][:, 1]) < 0; y[rv] = -50
    base = sum(map(len, wv)); wv.append(np.c_[np.vstack([a, b])[:, 0], np.r_[y, y], np.vstack([a, b])[:, 1], np.vstack([d, d]) * .6, np.full(2 * len(y), .5)])
    n = len(y); q = np.array([[i, n + i, i + 1, n + i, n + i + 1, i + 1] for i in range(n - 1) if inn[i] and inn[i + 1] and not rv[i] and not rv[i + 1]]).reshape(-1, 3)
    if len(q): wi.append(q + base)
report['ponds'] = len(ponds); report['streams_and_canals_km'] = round(sum(LineString(s['p']).intersection(square).length for s in streams) / 1000, 1)

# ---------------------------------------------------------------- piers
piers = []; bridges = []
for s in segments:
    i, r = s['i'], s['r']; b = is_bridge[i].copy()
    if r['bridge']: b[:] = True
    if not b.any(): continue
    lab, n = nd.label(b)
    for k in range(1, n + 1):
        run = np.flatnonzero(lab == k); run = np.arange(max(0, run[0] - 1), min(len(i), run[-1] + 2)); p, y = XY[i[run]], H[i[run]]
        if np.abs(p).max() > HALF: continue
        cum = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; L = cum[-1]
        gy = bil(T, p[:, 0], p[:, 1]); wl = river_level(p[:, 0], p[:, 1]); wet = river_v[i[run]] < 0
        name = r['t'].get('name:en') or r['t'].get('name')
        bridges.append(dict(way=r['id'], name=name, length=round(float(L), 1), overRiver=bool(wet.any()),
                            clearance=round(float((y - wl)[wet].min()), 2) if wet.any() else None, x=round(float(np.interp(L / 2, cum, p[:, 0])), 1), z=round(float(np.interp(L / 2, cum, p[:, 1])), 1), y=round(float(np.interp(L / 2, cum, y)), 1)))
        count = max(0, round(L / 27) - 1)
        for q in range(1, count + 1):
            at = L * q / (count + 1); x, z, top = (np.interp(at, cum, a) for a in (p[:, 0], p[:, 1], y)); bed = float(bil(T, x, z))
            if top - 1.5 - bed < 1: continue
            if any(math.dist((x, z), XY[l]) < half_w[l] + 1.5 for u, lo_, _ in over for l in (seg_a[lo_], seg_b[lo_]) if l not in i): continue
            t0, t1 = np.interp(at - 1, cum, p[:, 0]), np.interp(at + 1, cum, p[:, 0]); u0, u1 = np.interp(at - 1, cum, p[:, 1]), np.interp(at + 1, cum, p[:, 1])
            piers.append([round(float(v), 2) for v in (x, z, top, bed - 1.2, math.atan2(t1 - t0, u1 - u0), r['w'])])
report['bridges'] = len(bridges); report['river_bridges'] = sum(b['overRiver'] for b in bridges)
report['least_river_clearance_m'] = min(b['clearance'] for b in bridges if b['overRiver'])

# ---------------------------------------------------------------- the painted ground
G = 4096; k = G / SIZE; ss = lambda c: [((x + HALF) * k, (z + HALF) * k) for x, z in c]
LAND = {  # how each mapped land use looks from above
    'farmland': (126, 138, 76), 'farmyard': (138, 126, 88), 'orchard': (82, 108, 58), 'plantation': (72, 98, 54), 'forest': (56, 84, 48), 'wood': (56, 84, 48), 'scrub': (92, 106, 62),
    'grass': (112, 132, 70), 'grassland': (116, 130, 72), 'meadow': (118, 134, 72), 'wetland': (94, 112, 78), 'residential': (97, 116, 67), 'commercial': (142, 134, 104), 'retail': (142, 134, 104),
    'industrial': (146, 134, 114), 'quarry': (160, 128, 98), 'recreation_ground': (128, 136, 78), 'park': (100, 128, 66), 'pitch': (138, 132, 84), 'stadium': (134, 136, 86), 'playground': (138, 126, 88),
    'cemetery': (126, 130, 90), 'religious': (146, 136, 104), 'education': (138, 130, 96), 'military': (122, 126, 86), 'garages': (146, 134, 114), 'aquaculture': (92, 116, 98)}
img = Image.new('RGB', (G, G), (84, 118, 66)); dr = ImageDraw.Draw(img)
land = []
for i, (refs, t) in ways.items():
    kind = t.get('landuse') or t.get('natural') or t.get('leisure')
    if t.get('amenity') in ('school', 'college', 'hospital', 'place_of_worship') and kind not in LAND: kind = 'education'
    if kind in LAND and (p := polygon(refs)) is not None: land.append((p, kind))
for i, m, t in relations:
    kind = t.get('landuse') or t.get('natural') or t.get('leisure')
    if kind in LAND: land.append((relation_polygon(m), kind))
for p, kind in sorted(land, key=lambda q: -q[0].area):
    for g in getattr(p, 'geoms', [p]):
        if g.geom_type == 'Polygon': dr.polygon(ss(g.exterior.coords), fill=LAND[kind])
report['land_use_areas'] = len(land)
img = img.filter(ImageFilter.GaussianBlur(3))
# Fields, plots and tree cover differ from place to place, so tint the ground with the height difference between canopy and soil.
canopy = sample30(dem - ground30, *np.meshgrid(np.linspace(-HALF, HALF, 1024), np.linspace(-HALF, HALF, 1024)))
canopy = nd.gaussian_filter(np.clip(canopy, 0, 14) / 14, 1.5); canopy = np.asarray(Image.fromarray((canopy * 255).astype('uint8')).resize((G, G), Image.BICUBIC)) / 255
a = np.asarray(img).astype(np.float32); rng = np.random.default_rng(2050)
noise = sum(np.asarray(Image.fromarray((rng.random((n, n)) * 255).astype('uint8')).resize((G, G), Image.BICUBIC)).astype(np.float32) / 255 * w for n, w in ((64, .3), (256, .4), (1024, .3)))
tree = np.clip(canopy[..., None] * 1.15 - .12, 0, .8); a = a * (1 - tree) + np.array([50, 82, 42]) * tree; a *= .84 + noise[..., None] * .32
slope = np.hypot(*np.gradient(T, CELL)); slope = np.asarray(Image.fromarray(np.clip(slope * 300, 0, 255).astype('uint8')).resize((G, G), Image.BICUBIC)) / 300
lat = np.clip((slope - .32) / .4, 0, 1)[..., None] * .55; a = a * (1 - lat) + np.array([150, 92, 60]) * (.8 + noise[..., None] * .4) * lat
img = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
# Red soil verges beside the asphalt, and the mapped water
verge = Image.new('L', (G, G), 0); vd = ImageDraw.Draw(verge)
for s in segments:
    if s['r']['bridge'] or s['r']['tunnel']: continue
    vd.line(ss(XY[s['i']]), fill=170 if s['r']['rank'] >= 1 else 90, width=max(1, round((s['r']['w'] + (3.4 if s['r']['rank'] >= 3 else 1.6)) * k)), joint='curve')
img.paste(Image.new('RGB', (G, G), (124, 108, 74)), (0, 0), verge.filter(ImageFilter.GaussianBlur(.9)))
wet = Image.new('L', (G, G), 0); wd = ImageDraw.Draw(wet)
for p in [river] + [q for q, _ in ponds]:
    for g in getattr(p, 'geoms', [p]):
        if g.geom_type != 'Polygon': continue
        wd.polygon(ss(g.exterior.coords), fill=255)
        for hole in g.interiors: wd.polygon(ss(hole.coords), fill=0)
for s in open_streams: wd.line(ss(s['p']), fill=255, width=max(2, round(s['w'] * k)))
img.paste(Image.new('RGB', (G, G), (52, 78, 62)), (0, 0), wet)
img.save(OUT / 'ground.webp', quality=82, method=6)

# ---------------------------------------------------------------- the land beyond the map: 40 m steps to 6 km out, then 250 m steps to the Western Ghats
def ring(half, cell, hole, heights):
    n = 2 * half // cell + 1; x, z = np.meshgrid(np.linspace(-half, half, n), np.linspace(-half, half, n)); y = heights(x, z); return y
def mid_heights(x, z):
    y = sample30(ground30, x, z, 1); e = np.maximum(np.abs(x), np.abs(z)); cx, cz = np.clip(x, -HALF, HALF), np.clip(z, -HALF, HALF)
    seam = bil(T, cx, cz) - sample30(ground30, cx, cz, 1); y = y + seam * np.clip(1 - (e - HALF) / 160, 0, 1)
    d, i = otree.query(np.c_[x.ravel(), z.ravel()]); d, i = d.reshape(x.shape), i.reshape(x.shape); cut = np.clip(1 - (d - OW[i] - 8) / 70, 0, 1)
    return np.where(e > HALF + 1, np.where(d < OW[i] + 8, np.minimum(y, OY[i] - 2), np.maximum(y, OY[i] + 1)), y)
MID, MC, B, BC = 6000, 40, 30000, 250
mid = ring(MID, MC, HALF, mid_heights)
smooth_raw = nd.gaussian_filter(raw.astype(float), 3)
def far_heights(x, z):
    r, c = geo_pixels(x, z); y = nd.map_coordinates(smooth_raw, [r, c], order=1, mode='nearest'); return np.where(np.maximum(np.abs(x), np.abs(z)) <= MID, sample30(ground30, x, z, 1) - 3, y)
far = ring(B, BC, MID, far_heights)
report['highest_hill_within_30_km_m'] = round(float(far.max()))

# ---------------------------------------------------------------- names
labels = []
def label(kind, name, x, z, ml=None, **more):
    if name and max(abs(x), abs(z)) < HALF: labels.append(dict(kind=kind, name=name, x=round(x, 1), z=round(z, 1), y=round(float(bil(T, x, z)), 1), **({'ml': ml} if ml else {}), **more))
is_ml = lambda s: any('\u0d00' <= ch <= '\u0d7f' for ch in s or '')
def names(t):
    n = t.get('name'); en = t.get('name:en') or (n if n and not is_ml(n) else None); ml = t.get('name:ml') if is_ml(t.get('name:ml')) else (n if is_ml(n) else None); return en, ml
for i, t in node_tags.items():
    x, z = nodes[i]; en, ml = names(t)
    if t.get('place') in ('town', 'suburb', 'village', 'quarter', 'neighbourhood') and en: label('place', en[0].upper() + en[1:], x, z, ml, big=t['place'] == 'town')
    elif en and 'unction' in en and not {'amenity', 'shop', 'highway', 'public_transport', 'building', 'office'} & set(t): label('junction', en, x, z, ml)
for b in bridges:
    if b['name'] and 'ridge' in b['name']: labels.append(dict(kind='bridge', name=b['name'], x=b['x'], z=b['z'], y=b['y'], way=b['way'], length=b['length']))
for rid, nm in RIVERS.items():
    p = river_lines[rid]; q = p[(np.abs(p) < HALF - 200).all(1)]; m = q[len(q) // 2]; labels.append(dict(kind='river', name=nm, x=round(float(m[0]), 1), z=round(float(m[1]), 1), y=round(float(river_level(m[0], m[1])), 1), way=rid))
meet = nodes[ways['27810141'][0][0]]; labels.append(dict(kind='river', name='Triveni Sangamam', x=round(meet[0], 1), z=round(meet[1], 1), y=round(float(river_level(*meet)), 1)))
report['confluence'] = {'offset_kaliyar_m': round(math.dist(meet, nodes[ways['45730907'][0][-1]]), 1), 'offset_thodupuzha_m': round(math.dist(meet, nodes[ways['1049788650'][0][-1]]), 1)}

# ---------------------------------------------------------------- crossings and signals that OpenStreetMap places
crossings, signals = [], []
for i, t in node_tags.items():
    if i not in node_index or np.abs(nodes[i]).max() > HALF: continue
    v = node_index[i]; ar = [a for a in arms[v] if segments[a[0]]['r']['rank'] >= 0]
    if not ar: continue
    s, kk, dd = max(ar, key=lambda a: segments[a[0]]['r']['w']); q = XY[segments[s]['i'][kk + dd]] - XY[v]; ang = math.atan2(q[0], q[1]); w = segments[s]['r']['w']
    if t.get('highway') == 'crossing' and t.get('crossing') != 'unmarked' and segments[s]['r']['rank'] >= 2: crossings.append([round(float(XY[v][0]), 2), round(float(XY[v][1]), 2), round(float(H[v]), 2), round(ang, 3), round(w, 1)])
    if t.get('highway') == 'traffic_signals': signals.append([round(float(XY[v][0]), 2), round(float(XY[v][1]), 2), round(float(H[v]), 2), round(ang, 3), round(w, 1)])
report['zebra_crossings'] = len(crossings); report['traffic_signals'] = len(signals)

boundary = []
for i, m, t in relations:
    if i == '11366634':
        ln = shapely.line_merge(unary_union([LineString([nodes[q] for q in ways[r][0]]) for k_, r, _ in m if k_ == 'way' and r in ways and len(ways[r][0]) > 1])).intersection(square)
        for g in getattr(ln, 'geoms', [ln]): boundary.append([[round(float(x), 1), round(float(z), 1), round(float(max(y, 0)), 1)] for (x, z), y in ((q, bil(T, *q)) for q in resample(g.coords, 12))])

# ---------------------------------------------------------------- write
jset = {m: b for m, _, b in junctions}
out_roads = []; km = collections.Counter()
for s in segments:
    i, r = s['i'], s['r']; ok = (np.abs(XY[i]) <= HALF).all(1)
    lab, n = nd.label(ok)
    for q in range(1, n + 1):
        run = np.flatnonzero(lab == q)
        if len(run) < 2: continue
        # Drop samples that a straight line between their neighbours already describes
        keep = [run[0]]
        for a in range(1, len(run) - 1):
            k0, k1, k2 = keep[-1], run[a], run[a + 1]; p0, p1, p2 = XY[i[k0]], XY[i[k1]], XY[i[k2]]
            t_ = math.dist(p0, p1) / (math.dist(p0, p1) + math.dist(p1, p2) + 1e-9); off = math.dist(p0 + (p2 - p0) * t_, p1); dy = abs(H[i[k0]] + (H[i[k2]] - H[i[k0]]) * t_ - H[i[k1]])
            if off > .035 or dy > .02 or len(arms[i[k1]]) != 2 or is_bridge[i[k1]] != is_bridge[i[k0]] or is_bridge[i[k1]] != is_bridge[i[k2]] or math.dist(p0, p2) > 26: keep.append(k1)
        keep.append(run[-1]); en, ml = names(r['t'])
        flags = [(1 if r['bridge'] or is_bridge[i[a]] else 0) | (2 if i[a] in jset and jset[i[a]] >= 1 else 0) | (4 if i[a] in jset and jset[i[a]] >= 3 else 0) for a in keep]
        o = dict(id=r['id'], c=r['cls'], k=r['rank'], w=round(r['w'], 2), l=r['lanes'], p=[v for a in keep for v in (round(float(XY[i[a]][0]) * 100), round(float(XY[i[a]][1]) * 100), round(float(H[i[a]]) * 100))], f=''.join(map(str, flags)))
        if en: o['n'] = en
        if ml: o['m'] = ml
        if r['t'].get('ref'): o['r'] = r['t']['ref']
        for key in ('oneway', 'marks', 'tunnel', 'loose', 'ring'):
            if r[key]: o[key] = 1
        out_roads.append(o); km[r['cls']] += LineString(XY[i[run]]).length / 1000
report['road_km'] = {k_: round(v, 1) for k_, v in km.most_common()}; report['road_km_total'] = round(sum(km.values()), 1)

def pack(name, *arrays):
    (OUT / name).write_bytes(gzip.compress(b''.join(a.tobytes() for a in arrays), 9, mtime=0))
q = np.round(T * 100).astype(np.int16); pack('terrain.bin', np.diff(q, axis=1, prepend=np.int16(0)).astype('<i2'))
q = np.round(far * 10).astype(np.int16); q2 = np.round(mid * 10).astype(np.int16)
pack('hills.bin', *(np.diff(a, axis=1, prepend=np.int16(0)).astype('<i2') for a in (q2, q)))
CV, CI, IV, II, WV, WI = np.vstack(corner_v), np.vstack(corner_i), np.vstack(isl_v), np.vstack(isl_i), np.vstack(wv), np.vstack(wi)
pack('surfaces.bin', *(a.astype('<f4') for a in (CV, IV, WV)), *(a.astype('<u4') for a in (CI, II, WI)))
meta = dict(name='Muvattupuzha', lonlat=LONLAT, centre=CENTRE, size=SIZE, cell=CELL, grid=N, rings=[dict(half=MID, cell=MC, hole=HALF), dict(half=B, cell=BC, hole=MID)], level=dict(cell=100, values=[round(float(v), 2) for v in river_level(*np.meshgrid(np.linspace(-HALF, HALF, 61), np.linspace(-HALF, HALF, 61))).ravel()]), osm=root.get('newest'),
            surfaces=dict(corners=[len(CV), 4, len(CI)], islands=[len(IV), 3, len(II)], water=[len(WV), 6, len(WI)]),
            islandEdges=[[[round(float(v), 2) for v in p] for p in e] for e in isl_edge], piers=piers, bridges=bridges, aqueducts=aqueducts, labels=labels, crossings=crossings, signals=signals, boundary=boundary, report=report)
(OUT / 'map.json').write_text(json.dumps(dict(meta, roads=out_roads), ensure_ascii=False, separators=(',', ':')))
(HERE / 'report.json').write_text(json.dumps(report, indent=2, ensure_ascii=False) + '\n')
print(json.dumps(report, indent=1, ensure_ascii=False)); [print(b) for b in bridges]
for f in OUT.iterdir(): print(f.name, f.stat().st_size)
