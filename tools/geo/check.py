"""Compares the finished model with the raw OpenStreetMap extract. Shares no code or projection with build.py.

    python -I tools/geo/check.py [photo.jpg camera.json overlay.jpg]

The model's metres go back to degrees through the same formula the page uses, and distances are measured on the ground
from there. With a picture from above and its camera, the raw map is drawn over the picture as well."""
import gzip, json, sys, xml.etree.ElementTree as ET
from pathlib import Path
import numpy as np, shapely
from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize, unary_union

HERE = Path(__file__).resolve().parent; DATA = HERE.parents[1] / 'public' / 'geo' / 'muvattupuzha'
M = json.loads((DATA / 'map.json').read_text()); lon0, lat0 = M['centre']; HALF = M['size'] / 2
# metres per degree on the WGS84 ellipsoid at the centre
e2, a_ = .00669437999014, 6378137.0; s = np.sin(np.radians(lat0)); KX = a_ * np.cos(np.radians(lat0)) / np.sqrt(1 - e2 * s * s) * np.pi / 180; KY = a_ * (1 - e2) / (1 - e2 * s * s) ** 1.5 * np.pi / 180
def metres(lon, lat): return (np.asarray(lon) - lon0) * KX * np.cos(np.radians(np.asarray(lat))) / np.cos(np.radians(lat0)), (np.asarray(lat) - lat0) * KY
def model(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); return metres(*[c[0] + c[1] * x + c[2] * z + c[3] * x * z + c[4] * x * x + c[5] * z * z for c in M['lonlat']])

root = ET.fromstring(gzip.open(HERE / 'source' / 'muvattupuzha.osm.gz').read())
ll = {n.get('id'): (float(n.get('lon')), float(n.get('lat'))) for n in root.iter('node')}
xy = dict(zip(ll, zip(*metres(*np.array(list(ll.values())).T))))
ways = {w.get('id'): ([n.get('ref') for n in w.findall('nd') if n.get('ref') in ll], {t.get('k'): t.get('v') for t in w.findall('tag')}) for w in root.iter('way')}
frame = Polygon(np.array(model([-HALF, HALF, HALF, -HALF], [-HALF, -HALF, HALF, HALF])).T); inner = frame.buffer(-5); out = {}

# 1. Roads: every mapped point of every road against the model's line for the same way
skip = {'proposed', 'construction', 'platform', 'raceway', 'corridor', 'elevator', 'bus_stop', 'rest_area', 'services'}
lines = {}
for r in M['roads']: p = np.array(r['p'], float).reshape(-1, 3) / 100; lines.setdefault(r['id'], []).append(np.c_[np.array(model(p[:, 0], p[:, 1])).T, p[:, 2]])
off, missing, users = [], [], {}
for i, (refs, t) in ways.items():
    if 'highway' not in t or t['highway'] in skip or t.get('area') == 'yes' or len(refs) < 2: continue
    pts = [(n, xy[n]) for n in refs if inner.contains(shapely.Point(xy[n]))]
    if not pts: continue
    if i not in lines: missing.append((i, t['highway'])); continue
    g = unary_union([LineString(l[:, :2]) for l in lines[i]]); off += [(g.distance(shapely.Point(p)), i) for _, p in pts]
    for n, _ in pts: users.setdefault(n, set()).add(i)
d = np.array([o[0] for o in off]); w = max(off)
out['roads'] = dict(mapped_points=len(d), median_m=round(float(np.median(d)), 3), p99_m=round(float(np.percentile(d, 99)), 2), max_m=round(w[0], 2), max_way=w[1], ways_missing=len(missing), missing=missing[:12], ways_not_in_map=len(set(lines) - set(ways)))

# 2. Junctions: roads that share a point on the map must meet there in the model, at one height
gap, high, n = [], [], 0
for node, ids in users.items():
    if len(ids) < 2: continue
    n += 1; ends = []
    for i in ids:
        p = np.vstack(lines[i]); k = np.hypot(p[:, 0] - xy[node][0], p[:, 1] - xy[node][1]).argmin(); ends.append(p[k])
    e = np.array(ends); gap.append(np.ptp(e[:, :2], axis=0).max()); high.append(np.ptp(e[:, 2]))
out['junctions'] = dict(shared_points=n, worst_gap_m=round(float(max(gap)), 2), worst_height_step_m=round(float(max(high)), 3), apart_over_10cm=int(np.sum(np.array(gap) > .1)))

# 3. Rivers: mapped water area against the drawn water where the bed lies below it
buf = gzip.open(DATA / 'surfaces.bin').read(); at = 0; V = {}; S = M['surfaces']
for k in ('corners', 'islands', 'water'): c = S[k][0] * S[k][1]; V[k] = np.frombuffer(buf, '<f4', c, at).reshape(-1, S[k][1]); at += c * 4
for k in ('corners', 'islands', 'water'): c = S[k][2] * 3; V[k + 'i'] = np.frombuffer(buf, '<u4', c, at).reshape(-1, 3); at += c * 4
N = M['grid']; T = np.cumsum(np.frombuffer(gzip.open(DATA / 'terrain.bin').read(), '<i2').reshape(N, N), axis=1, dtype=np.int16) * .01
river = []
for rel in root.iter('relation'):
    t = {q.get('k'): q.get('v') for q in rel.findall('tag')}
    if t.get('water') == 'river' or t.get('waterway') == 'riverbank':
        ring = {'outer': [], 'inner': []}
        for m in rel.findall('member'):
            if m.get('type') == 'way' and len(ways.get(m.get('ref'), ([], 0))[0]) > 1: ring['inner' if m.get('role') == 'inner' else 'outer'].append(LineString([xy[n] for n in ways[m.get('ref')][0]]))
        river.append(unary_union(list(polygonize(unary_union(ring['outer'])))).difference(unary_union(list(polygonize(unary_union(ring['inner']))) if ring['inner'] else [])))
for refs, t in ways.values():
    if (t.get('water') == 'river' or t.get('waterway') == 'riverbank') and len(refs) > 3 and refs[0] == refs[-1]: river.append(Polygon([xy[n] for n in refs]).buffer(0))
river = unary_union(river).intersection(inner)
W = V['water']; tri = V['wateri']; rv = W[tri][:, :, 5].min(1) > .99; tr = W[tri[rv]]
rng = np.random.default_rng(1); q = rng.uniform(-HALF + 10, HALF - 10, (400000, 2)); tree = shapely.STRtree(shapely.polygons(tr[:, :, [0, 2]])); hit = tree.query(shapely.points(q), predicate='intersects')
lev = np.full(len(q), -99.); lev[hit[0]] = tr[hit[1]][:, :, 1].mean(1); u, v = (q[:, 0] + HALF) / M['cell'], (q[:, 1] + HALF) / M['cell']; bed = T[np.round(v).astype(int), np.round(u).astype(int)]
wet = lev > bed; mp = shapely.contains_xy(river, *model(q[:, 0], q[:, 1])); near = shapely.distance(river.boundary, shapely.points(np.array(model(q[:, 0], q[:, 1])).T)) < 6
out['rivers'] = dict(mapped_km2=round(river.area / 1e6, 3), mapped_water_that_is_wet_pct=round(100 * float((wet & mp).sum() / mp.sum()), 2), same_away_from_the_bank_pct=round(100 * float((wet & mp & ~near).sum() / (mp & ~near).sum()), 2))

print(json.dumps(out, indent=1, ensure_ascii=False))
if len(sys.argv) > 3:
    from PIL import Image, ImageDraw
    im = Image.open(sys.argv[1]).convert('RGB'); C = json.loads(Path(sys.argv[2]).read_text()); P = np.array(C['matrix']).reshape(4, 4).T; dr = ImageDraw.Draw(im)
    # raw degrees to model metres: invert the page's formula by iteration
    def back(lon, lat):
        x, z = np.zeros_like(lon), np.zeros_like(lat); (a, b, c, *_), (e, f, g, *_) = M['lonlat']; J = np.linalg.inv([[b, c], [f, g]])
        for _i in range(6):
            r = [np.array([lon, lat][k]) - (c_[0] + c_[1] * x + c_[2] * z + c_[3] * x * z + c_[4] * x * x + c_[5] * z * z) for k, c_ in enumerate(M['lonlat'])]; x = x + J[0, 0] * r[0] + J[0, 1] * r[1]; z = z + J[1, 0] * r[0] + J[1, 1] * r[1]
        return x, z
    for refs, t in ways.values():
        col = (255, 60, 40) if 'highway' in t and t['highway'] not in skip else (255, 240, 60) if t.get('waterway') == 'riverbank' or t.get('water') == 'river' else None
        if not col or len(refs) < 2: continue
        x, z = back(*np.array([ll[n] for n in refs]).T); ok = (abs(x) < HALF) & (abs(z) < HALF)
        if not ok.any(): continue
        y = T[np.clip(np.round((z + HALF) / 4).astype(int), 0, N - 1), np.clip(np.round((x + HALF) / 4).astype(int), 0, N - 1)]
        if col[1] > 200: y = np.maximum(y, C['river'])
        c = P @ np.c_[x, y, z, np.ones(len(x))].T; X = (c[0] / c[3] * .5 + .5) * im.width; Y = (.5 - c[1] / c[3] * .5) * im.height
        dr.line([p for p, k in zip(zip(X, Y), ok) if k], fill=col, width=2)
    im.save(sys.argv[3], quality=90)
