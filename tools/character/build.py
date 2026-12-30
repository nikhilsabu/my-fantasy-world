"""Builds the player character (mesh, clothes, textures, skeleton) in Blender.

  python build.py OUT_DIR     needs the `bpy`, `numpy`, `scipy` and `pillow` packages and the data named in mh.py
The body, eyes, brows, lashes, hair and shirt cut start from CC0 MakeHuman data and are reshaped here. The face
mix, skin tone, beard, rolled cuffs, mundu, sandals, watch, phone and all animation are made by these scripts.
"""
import math, sys, os
import bpy, numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, zoom
from scipy.spatial import ConvexHull, cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mh

rng = np.random.default_rng(7)
M = 'macrodetails/'
FACE = {
    M + 'caucasian-male-young': .55, M + 'african-male-young': .25, M + 'asian-male-young': .2,
    M + 'universal-male-young-averagemuscle-averageweight': 1,
    M + 'proportions/male-young-averagemuscle-averageweight-idealproportions': .35,
    'head/head-oval': .35, 'nose/nose-hump-incr': .25, 'nose/nose-width2-decr': .15, 'chin/chin-prominent-incr': .2, 'chin/chin-bones-incr': .25,
    'eyes/l-eye-scale-incr': .25, 'eyes/r-eye-scale-incr': .25, 'mouth/mouth-lowerlip-volume-incr': .25, 'mouth/mouth-scale-horiz-incr': .1,
    'neck/neck-scale-horiz-incr': .15,
}
KEYS = {  # facial shapes: name -> face unit targets
    'blink': {'eyeBlinkLeft': 1, 'eyeBlinkRight': 1}, 'jaw': {'jawOpen': 1},
    'smile': {'mouthSmileLeft': 1, 'mouthSmileRight': 1, 'cheekSquintLeft': .5, 'cheekSquintRight': .5}, 'brow': {'browInnerUp': 1, 'browOuterUpLeft': 1, 'browOuterUpRight': 1},
}
UNITS = os.environ.get('FACEUNITS', '/tmp/faceunits')
SOLE = .022  # the sandal lifts the foot


def unit(name):
    i, d = [], []
    for line in open(f'{UNITS}/{name}.target'):
        q = line.split()
        if len(q) == 4 and q[0][0] != '#': i.append(int(q[0])); d.append([float(x) for x in q[1:]])
    return np.array(i, int), np.array(d)


def shaped():
    v, vt, f, ft, _ = mh.obj()
    b = mh.shape(v, {k: w for k, w in FACE.items() if os.path.exists(f'{mh.MPFB}/targets/{k}.target.gz') or print('missing target', k)})
    keyed = {}
    for k, us in KEYS.items():
        q = b.copy()
        for n, w in us.items(): i, d = unit(n); q[i] += d * w
        keyed[k] = q
    return b, keyed, vt, f, ft


class Part:
    """Vertices, faces, face-corner uvs, skin weights and facial shapes, all in Blender space."""
    def __init__(s, v, f, uv, w, keys=None, col=None): s.v, s.f, s.uv, s.w, s.keys, s.col = np.asarray(v, float), [list(map(int, q)) for q in f], uv, w, keys or {}, col

    def keep(s, face_ok):
        ids = [i for i, q in enumerate(s.f) if face_ok(q)]; used = np.unique(np.concatenate([s.f[i] for i in ids])); m = np.full(len(s.v), -1); m[used] = np.arange(len(used))
        return Part(s.v[used], [[m[x] for x in s.f[i]] for i in ids], [s.uv[i] for i in ids], s.w[used], {k: x[used] for k, x in s.keys.items()}, None if s.col is None else s.col[used])

    def place_uv(s, box):  # into a rectangle of an atlas: x, y, w, h with the origin at the bottom left
        x, y, w, h = box; s.uv = [np.asarray(q) * [w, h] + [x, y] for q in s.uv]; return s


def join(parts):
    n, v, f, uv, w, col = 0, [], [], [], [], []
    names = sorted({k for p in parts for k in p.keys}); keys = {k: [] for k in names}
    for p in parts:
        v.append(p.v); f += [[x + n for x in q] for q in p.f]; uv += list(p.uv); w.append(p.w); n += len(p.v)
        col.append(p.col if p.col is not None else np.ones((len(p.v), 3)))
        for k in names: keys[k].append(p.keys.get(k, p.v))
    return Part(np.concatenate(v), f, uv, np.concatenate(w), {k: np.concatenate(x) for k, x in keys.items()}, np.concatenate(col))


def normals(v, f):
    n = np.zeros_like(v)
    for q in f:
        a = np.cross(v[q[1]] - v[q[0]], v[q[-1]] - v[q[0]])
        for x in q: n[x] += a
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


UP = np.array([0, 0, 0.0])
base, keyed, VT, F, FT = shaped()
G = mh.groups()
floor = mh.blender(base)[:13380, 2].min()
UP[2] = SOLE - floor
bl = lambda v: mh.blender(v) + UP
B, BK = bl(base), {k: bl(v) for k, v in keyed.items()}

# ---- skeleton -------------------------------------------------------------------------------------------------
RIG, WEIGHTS = mh.rig('game_engine')


def joint(e):
    s = e['strategy']
    if s == 'CUBE': return B[G[e['cube_name']]].mean(0)
    if s == 'VERTEX': return B[e['vertex_index']]
    return B[e['vertex_indices']].mean(0)


BONES = {k: (joint(b['head']), joint(b['tail']), b['roll'], b['parent']) for k, b in RIG.items()}
BONES['Root'] = (np.zeros(3), np.array([0, 0, .1]), 0, '')
SECT = 8  # the mundu hangs from eight pairs of bones around the hips, 0 at the front, counting toward the left leg
MZ = [.965 + SOLE, .55, .105]  # waist, knee and hem heights
def m_ring(z):
    """Half widths and centre of the hanging cloth at a height."""
    t = np.interp(z, [.1, .55, .8, .93, 1.03], [0, 1, 2, 3, 4]); return np.interp(t, range(5), [.196, .186, .188, .183, .165]), np.interp(t, range(5), [.142, .13, .135, .135, .122]), np.interp(t, range(5), [-.012, -.02, -.012, -.01, -.008])
def m_point(a, z, off=0.0): rx, ry, cy = m_ring(z); return np.array([math.sin(a) * (rx + off), cy - math.cos(a) * (ry + off), z])
for i in range(SECT):
    a = i / SECT * 2 * math.pi; p = [m_point(a, z) for z in MZ]
    BONES[f'mundu_{i}_a'] = (p[0], p[1], 0, 'pelvis'); BONES[f'mundu_{i}_b'] = (p[1], p[2], 0, f'mundu_{i}_a')
NAMES = list(BONES); IDX = {k: i for i, k in enumerate(NAMES)}
W = np.zeros((len(base), len(NAMES)), np.float32)
for k, l in WEIGHTS.items():
    if k in IDX:
        for i, w in l: W[int(i), IDX[k]] = w
W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
one = lambda n, bone: np.eye(len(NAMES), dtype=np.float32)[np.full(n, IDX[bone])]
J = {k: v[0] for k, v in BONES.items()}


def fitted(name, uvbox=None):
    v, f, uv, ft, meta, _ = mh.fit(f'proxies/{name}.pack', base); _, a = mh.pack(f'proxies/{name}.pack'); r, w = a['refs'].reshape(-1, 3), a['weights'].reshape(-1, 3)
    p = Part(bl(v), f, [uv[t] for t in ft], (W[r] * np.maximum(w, 0)[..., None]).sum(1), {k: bl(mh.fit(f'proxies/{name}.pack', q)[0]) for k, q in keyed.items()})
    p.w /= np.maximum(p.w.sum(1, keepdims=True), 1e-6)
    return p.place_uv(uvbox) if uvbox else p


# ---- body: only what the clothes leave bare --------------------------------------------------------------------
ids = [i for i, q in enumerate(F) if max(q) < 13380]
body = Part(B[:13380], [F[i] for i in ids], [VT[FT[i]] for i in ids], W[:13380], {k: v[:13380] for k, v in BK.items()})
elbow, hand = J['lowerarm_l'], J['hand_l']
CUT = .3  # the sleeve is rolled to this share of the forearm


def along_arm(v):  # share of the forearm, mirrored for the right side
    p = v * [1, 1, 1]; p = np.where(p[:, :1] < 0, p * [-1, 1, 1], p); d = hand - elbow; return (p - elbow) @ d / (d @ d), p


t_arm, _ = along_arm(body.v)
is_arm = body.w[:, [IDX[k] for k in NAMES if any(s in k for s in ('lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]].sum(1)
neck = body.w[:, [IDX['neck_01'], IDX['head']]].sum(1)
opened = (body.v[:, 2] > 1.27) & (np.abs(body.v[:, 0]) < .1) & (body.v[:, 2] - .55 * np.abs(body.v[:, 0]) > 1.25)
ok = ((is_arm > .5) & (t_arm > CUT - .12)) | (neck > .25) | opened | (body.v[:, 2] < .33)
bare = body.keep(lambda q: ok[q].all())
print('skin faces', len(bare.f))

# ---- shirt ------------------------------------------------------------------------------------------------------
suit = fitted('outfit_male_casualsuit03')
par = np.arange(len(suit.v))
def root(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for q in suit.f:
    for x in q[1:]: par[root(x)] = root(q[0])
r = np.array([root(i) for i in range(len(par))]); top = r == r[np.argmax(suit.v[:, 2])]
t_s, _ = along_arm(suit.v); far = np.abs(suit.v[:, 0]) > .3
# Slide the sleeve ring nearest the cut exactly onto it, then drop the rest.
D = (hand - elbow) / np.linalg.norm(hand - elbow); L = np.linalg.norm(hand - elbow)
shirt = suit.keep(lambda q: top[q].all() and not (far[q].all() and t_s[q].min() > CUT))
t_s, _ = along_arm(shirt.v); over = (np.abs(shirt.v[:, 0]) > .3) & (t_s > CUT); side = np.where(shirt.v[:, :1] < 0, -1, 1)
shirt.v[over] -= ((t_s[over] - CUT) * L)[:, None] * (D * np.concatenate([side, np.ones((len(side), 2))], 1)[over])
# A little more room in the body, and a longer hem worn over the mundu.
zs = shirt.v[:, 2]; torso = np.abs(shirt.v[:, 0]) < .26; low = np.clip((1.12 - zs) / .2, 0, 1) * torso
shirt.v[:, 2] -= low ** 1.5 * .055; shirt.v[:, 0] *= 1 + low * .075; shirt.v[:, 1] = (shirt.v[:, 1] + .01) * (1 + low * .13) - .01
shirt.v += normals(shirt.v, shirt.f) * .003
for _ in range(2):  # the cloth of the mundu stays inside the shirt
    for i in np.nonzero(torso & (shirt.v[:, 2] < 1.10))[0]:
        x, y, z = shirt.v[i]; rx, ry, cy = m_ring(z); g = .019 + .006 * float(np.clip((1.0 - z) / .1, 0, 1)); d = math.hypot(x / (rx + g), (y - cy) / (ry + g))
        if d < 1: shirt.v[i, 0], shirt.v[i, 1] = x / max(d, .3), cy + (y - cy) / max(d, .3)
edges = np.array([(q[i], q[(i + 1) % len(q)]) for q in shirt.f for i in range(len(q))]); edges = np.unique(np.sort(np.concatenate([edges, edges[:, ::-1]]), 1), axis=0)
def relax(v, amount, times):  # an even hang from the shoulder blades to the hem
    for _ in range(times):
        s_, n_ = np.zeros_like(v), np.zeros(len(v)); np.add.at(s_, edges[:, 0], v[edges[:, 1]]); np.add.at(s_, edges[:, 1], v[edges[:, 0]]); np.add.at(n_, edges.ravel(), 1); m = s_ / np.maximum(n_, 1)[:, None] - v; m[:, 2] *= .2; v = v + m * amount[:, None]
    return v
low_h = np.clip((1.22 - shirt.v[:, 2]) / .1, 0, 1) * np.clip(shirt.v[:, 1] / .06, 0, 1) * torso * np.clip((shirt.v[:, 2] - shirt.v[torso][:, 2].min() - .012) / .03, 0, 1)
for _ in range(4):
    shirt.v = relax(shirt.v, low_h * .6, 6)
    for i in np.nonzero(torso & (shirt.v[:, 2] < 1.0))[0]:
        x, y, z = shirt.v[i]; rx, ry, cy = m_ring(z); g = .027; d = math.hypot(x / (rx + g), (y - cy) / (ry + g))
        if d < 1: shirt.v[i, 0], shirt.v[i, 1] = x / max(d, .3), cy + (y - cy) / max(d, .3)
hem = shirt.v[:, 2] < shirt.v[torso][:, 2].min() + .03; print('shirt hem', shirt.v[hem].min(0), shirt.v[hem].max(0))
# Below the hips the shirt follows the pelvis, not the legs.
for s in 'lr':
    shirt.w[:, IDX['pelvis']] += shirt.w[:, IDX[f'thigh_{s}']]; shirt.w[:, IDX[f'thigh_{s}']] = 0
k_ = (np.clip((1.09 - shirt.v[:, 2]) / .09, 0, 1) * torso)[:, None]; shirt.w = shirt.w * (1 - k_); shirt.w[:, IDX['pelvis']] += k_[:, 0]  # the hem moves with the waist of the mundu
shirt.keys = {}; shirt.col = None


def outward(p):
    """Turns a closed band the right way out."""
    c = p.v.mean(0); n = normals(p.v, p.f)
    if ((p.v - c) * n).sum() < 0: p.f = [q[::-1] for q in p.f]; p.uv = [t[::-1] for t in p.uv]
    return p


def tube(rings, uv, w, col, closed=True, cap=False):
    """Skins a list of rings (same count of points)."""
    n = len(rings[0]); v = np.concatenate(rings); f, t = [], []
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1):
            k = (j + 1) % n; f.append([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j]); t.append(np.array([uv(j / n, i), uv((j + 1) / n, i), uv((j + 1) / n, i + 1), uv(j / n, i + 1)]))
    if cap:
        for i, rev in ((0, True), (len(rings) - 1, False)):
            q = [i * n + j for j in range(n)]; f.append(q[::-1] if rev else q); t.append(np.zeros((n, 2)) + uv(0, i))
    return outward(Part(v, f, t, w(v) if callable(w) else w, {}, np.tile(col, (len(v), 1)) if col is not None else None))


tree = cKDTree(B[:13380])
def near_w(v, k=6): d, i = tree.query(v, k); q = 1 / np.maximum(d, 1e-4) ** 2; x = (W[i] * q[..., None]).sum(1); return x / x.sum(1, keepdims=True)


def ring_at(P, c, ax, half=.02, n=20, grow=.0):
    """A closed ring around the points of P that lie near a plane, following their outline."""
    u = np.cross(ax, [0, 1, .3]); u /= np.linalg.norm(u); w = np.cross(ax, u); q = P[np.abs((P - c) @ ax) < half] - c; q = q[np.linalg.norm(q, axis=1) < .12]; c2 = c + u * (q @ u).mean() + w * (q @ w).mean(); q = q + c - c2; xy = np.stack([q @ u, q @ w], 1); hull = xy[ConvexHull(xy).vertices]
    out = []
    for i in range(n): a = i / n * 2 * math.pi; d = np.array([math.cos(a), math.sin(a)]); s = max(h @ d for h in hull); out.append(s)
    out = np.array(out); return c2, u, w, out + grow


cuffs = []
for sgn in (1, -1):
    fl = np.array([sgn, 1, 1]); ax = D * fl; c = (elbow + D * L * (CUT - .02)) * fl; mine = shirt.v[shirt.v[:, 0] * sgn > .3]
    c2, u, w_, r_ = ring_at(mine, c, ax, .03, 22); n = 22; wob = lambda k: 1 + .02 * np.sin(np.arange(n) / n * 2 * math.pi * 3 + k * 1.7)
    prof = [(-.052, -.004), (-.052, .0035), (-.046, .0065), (-.028, .0075), (-.006, .0072), (.002, .0045), (.003, .0005), (.006, .003), (.014, .0028), (.0165, .0), (.012, -.006), (-.02, -.009)]
    ang = np.arange(n) / n * 2 * math.pi
    rings = [np.array([c2 + ax * (a + .0025 * math.sin(2 * x + sgn)) + (u * math.cos(x) + w_ * math.sin(x)) * (r_[j] * wob(i)[j] + g) for j, x in enumerate(ang)]) for i, (a, g) in enumerate(prof)]
    cuffs.append(tube(rings, lambda a, i: np.array([.02 + a * .2, .83 + i * .01]), near_w, None))
# Shirt texture page: the plain front of the shirt lies in one uv corner; the weave is drawn, so only folds come from the map.
shirt = join([shirt] + cuffs)

# ---- mundu ------------------------------------------------------------------------------------------------------
COLS, ROWS, TURN = 84, 22, 2 * math.pi + math.radians(74)
START = math.radians(-38)  # the inner edge; the outer edge ends on the wearer's left thigh
mv, mw, muv = [], [], []
rows = [MZ[0] + .02 - (MZ[0] + .02 - .085) * (i / ROWS) ** .97 for i in range(ROWS + 1)]
W_CLOTH = 1.36
phase = rng.uniform(0, 6.28, 12)
def fold(a, k, z):
    """Hanging folds: none at the waist, deeper toward the hem, fuller at the front."""
    g = np.clip((.93 - z) / .8, 0, 1) ** .8; front = .55 + .45 * math.cos(a - .35)
    return g * (.0085 * math.sin(a * 9 + phase[0] + 1.1 * math.sin(z * 3)) * front + .005 * math.sin(a * 17 + phase[1] + z * 2) * front + .006 * math.sin(a * 5 + phase[2] + z * 4) + .0035 * math.sin(a * 29 + phase[3]) * k)
for z in rows:
    for j in range(COLS + 1):
        k = j / COLS; a = START + k * TURN; lay = .001 + .009 * k + (.004 if k > .8 else 0); edge = np.clip((k - .955) / .045, 0, 1)
        p = m_point(a, z, lay + fold(a, 1, z) * (1 - .4 * edge)); p[2] += (.012 * k - .006) + .004 * math.sin(a * 3 + 1) * np.clip((.4 - z) / .3, 0, 1)
        mv.append(p); muv.append((k, (z - .06) / 1.0))
        row = np.zeros(len(NAMES), np.float32); s = (a % (2 * math.pi)) / (2 * math.pi) * SECT; i0 = int(s) % SECT; fr = s - int(s); fr = fr * fr * (3 - 2 * fr) * .5 + fr * .5
        if z >= MZ[0] - .06: vert = [(0, 1.0)]
        elif z > MZ[1]:
            t = (MZ[0] - .06 - z) / (MZ[0] - .06 - MZ[1]); pel = max(0, 1 - t * 2.6) ** 2; vert = [(0, pel), (1, 1 - pel)]
        else: vert = [(1, 0.0), (2, 1.0)]
        if abs(z - MZ[1]) < .09: q = np.clip((MZ[1] + .09 - z) / .18, 0, 1); vert = [(1, 1 - q), (2, q)]
        for lvl, x in vert:
            if lvl == 0: row[IDX['pelvis']] += x
            else:
                for o, y in ((i0, 1 - fr), ((i0 + 1) % SECT, fr)): row[IDX[f'mundu_{o}_{"ab"[lvl - 1]}']] += x * y
        mw.append(row)
mv = np.array(mv); mf, mt = [], []
for i in range(ROWS):
    for j in range(COLS): q = [i * (COLS + 1) + j, (i + 1) * (COLS + 1) + j, (i + 1) * (COLS + 1) + j + 1, i * (COLS + 1) + j + 1]; mf.append(q); mt.append(np.array([muv[x] for x in q]))
mundu = Part(mv, mf, mt, np.array(mw))

# ---- hair, brows, lashes and beard share one cut-out texture -----------------------------------------------------
HAIR, BROW, LASH = 'hair_culturalibre_hair_02', 'eyebrows_eyebrow001', 'eyelashes_eyelashes01'
hair = join([fitted(HAIR, (0, 0, 2 / 3, 1)), fitted(BROW, (2 / 3, .75, 1 / 3, .25)), fitted(LASH, (2 / 3, .5, 1 / 3, .25))])
# Beard: how strongly each skin vertex grows one, from its place on the face.
mouth, eye = B[G['joint-mouth']].mean(0), B[G['joint-l-eye']].mean(0)
V = bare.v; N = normals(V, bare.f); 
s01 = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
Mz = float(eye[2]) - .0665  # the line between the lips
def beard_mask(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2] - Mz
    head = s01(1.42, 1.46, p[:, 2]); front = -y
    cheek = -.008 + .046 * s01(.028, .072, x)                   # upper edge climbs toward the ear
    jaw = 1 - s01(cheek - .006, cheek + .008, z)
    side = 1 - s01(-.066, -.05, y)                      # stops in front of the ear
    tash = np.exp(-((z - .0092) / .0052) ** 2) * (1 - s01(.026, .034, x)) * s01(.10, .115, front)
    lips = np.exp(-((x / .0265) ** 4 + ((z + .0045) / .0105) ** 4))
    under = s01(-.066, -.046, z)
    chin = jaw * side * under * np.where(x < .026, s01(.014, .020, -z) + .5 * s01(.008, .012, -z) * (x < .006), 1)
    return np.clip(np.maximum(chin * (1 - lips), tash), 0, 1) * head
bm = beard_mask(V)
beard = []
for off in (.0017,):
    pick = [i for i, q in enumerate(bare.f) if bm[q].mean() > .5]; b_ = Part(V, [bare.f[i] for i in pick], [bare.uv[i] for i in pick], bare.w, bare.keys)
    used = np.unique(np.concatenate(b_.f)); b_ = b_.keep(lambda q: True); d = normals(b_.v, b_.f); grow = off * s01(.3, .8, bm[used])[:, None]
    b_.keys = {k: v + d * grow for k, v in b_.keys.items()}; b_.v = b_.v + d * grow
    b_.uv = [np.stack([(q[:, 0] * 15 + off * 90) % 1e9, q[:, 1] * 15], 1) for q in b_.uv]
    # Tile by face so that a corner never wraps, then map into the beard square of the atlas.
    b_.uv = [((q - np.floor(q.min(0))).clip(0, 1.6) / 1.6) * [1 / 3 * .98, .48] + [2 / 3 + .003, .01] for q in b_.uv]; beard.append(b_)
hair = join([hair] + beard)
print('hair faces', len(hair.f), 'beard', len(beard[0].f))

# ---- eyes and teeth -----------------------------------------------------------------------------------------------
eye_ = fitted('eyes_high-poly'); ea = np.asarray(Image.open(mh.PARTS + '/textures/eyes_darkbrown.png').convert('RGBA'))[..., 3]
clear_ = {id(q) for q, t in zip(eye_.f, eye_.uv) if ea[int((1 - t[:, 1].mean()) * (len(ea) - 1)), int(t[:, 0].mean() * (len(ea) - 1))] < 128}  # the see-through cornea is left out
eye_ = eye_.keep(lambda q: id(q) not in clear_); eye_.place_uv((0, 0, 2 / 3, 1)); print('eye faces', len(eye_.f))
eyes = join([eye_, fitted('teeth_teeth_base', (2 / 3, 0, 1 / 3, 1))])

# ---- sandals, watch, buttons, phone --------------------------------------------------------------------------------
LEATHER, DARK, STEEL_, GOLD = (.20, .095, .045), (.05, .03, .02), (.62, .63, .65), (.72, .5, .2)
extra = []
nouv = lambda a, i: np.zeros(2)
for sgn, s in ((1, 'l'), (-1, 'r')):
    ft_ = body.v[(body.v[:, 0] * sgn > 0) & (body.v[:, 2] < .1)]; ff = ft_[ft_[:, 2] < SOLE + .03][:, :2]
    hull = ff[ConvexHull(ff).vertices]; c = hull.mean(0); n = 28; out = []
    for i in range(n):
        a = -i / n * 2 * math.pi if sgn > 0 else i / n * 2 * math.pi; d = np.array([math.cos(a), math.sin(a)])
        # ray from the centre to the hull
        best = 1e9
        for p, q in zip(hull, np.roll(hull, -1, 0)):
            e = q - p; den = d[0] * e[1] - d[1] * e[0]
            if abs(den) > 1e-9:
                t = ((p - c)[0] * e[1] - (p - c)[1] * e[0]) / den; u = ((p - c)[0] * d[1] - (p - c)[1] * d[0]) / den
                if t > 0 and -1e-6 <= u <= 1 + 1e-6: best = min(best, t)
        out.append(c + d * (best + .006))
    out = np.array(out); ball = J[f'ball_{s}'][1]
    def sole_w(v, s=s, ball=ball): w = one(len(v), f'foot_{s}'); k = s01(-.01, .02, ball - v[:, 1])[:, None]; return w * (1 - k) + one(len(v), f'ball_{s}') * k
    if sgn > 0: out = out[::-1]
    lift = lambda o: .008 * s01(.10, .17, -(o[:, 1] - ball) + .06)
    lv = [(0.0, .97, DARK), (.004, 1, DARK), (.012, 1.0, DARK), (.0125, 1.005, LEATHER), (.0215, 1.005, LEATHER), (.0225, .97, LEATHER)]
    rings = [np.concatenate([c + (out - c) * g, np.full((n, 1), z)], 1) for z, g, _ in lv]; sole = tube(rings, nouv, sole_w, LEATHER, cap=True); sole.col = np.concatenate([np.tile(q[2], (n, 1)) for q in lv]); extra.append(sole)
    # Straps: bands of the foot's own surface, lifted off the skin.
    y0, y1 = ft_[:, 1].max(), ft_[:, 1].min(); share = (y0 - body.v[:, 1]) / (y0 - y1); BN = normals(body.v, body.f)
    for lo, hi, o in ((.60, .74, .0035), (.30, .42, .0035)):
        sel = [i for i, q in enumerate(body.f) if (body.v[q][:, 0] * sgn > 0).all() and body.v[q][:, 2].max() < .13 and lo < share[q].mean() + (body.v[q][:, 2].mean() - SOLE) * (.0 if lo > .5 else -.6) < hi and body.v[q][:, 2].mean() > SOLE + .006]
        if not sel: continue
        st = Part(body.v + BN * o, [body.f[i] for i in sel], [body.uv[i] * 0 for i in sel], body.w).keep(lambda q: True); inner = len(st.v); cnt = {}
        for q in st.f:
            for a, b_ in zip(q, q[1:] + q[:1]): cnt[(a, b_)] = 1
        rim = [(a, b_) for a, b_ in cnt if (b_, a) not in cnt]; BNk = normals(st.v, st.f); v2 = np.concatenate([st.v, st.v - BNk * (o + .001)]); st = Part(v2, st.f + [[b_, a, a + inner, b_ + inner] for a, b_ in rim], st.uv + [np.zeros((4, 2))] * len(rim), np.concatenate([st.w, st.w]), {}, np.tile(LEATHER, (len(v2), 1))); extra.append(st)

palm_n = lambda s: (lambda d, a: np.cross(d, a) / np.linalg.norm(np.cross(d, a)))(J[f'middle_01_{s}'] - J[f'hand_{s}'], J[f'index_01_{s}'] - J[f'pinky_01_{s}'])
back_l, back_r = palm_n('l'), palm_n('r')
if back_l[2] < 0: back_l = -back_l
if back_r[2] < 0: back_r = -back_r
# Watch on the left wrist, dial on the back of the arm.
c = elbow + D * L * .9; c2, u, w_, r_ = ring_at(body.v[body.v[:, 0] > .3], c, D, .012, 24, .0015); ang = np.arange(24) / 24 * 2 * math.pi
ring = lambda a, g: np.array([c2 + D * a + (u * math.cos(x) + w_ * math.sin(x)) * (r_[j] + g) for j, x in enumerate(ang)])
extra.append(tube([ring(a, g) for a, g in ((-.009, -.002), (-.0095, .0012), (-.008, .0022), (.008, .0022), (.0095, .0012), (.009, -.002))][::-1], nouv, lambda v: one(len(v), 'lowerarm_l') * .45 + one(len(v), 'hand_l') * .55, (.09, .055, .035)))
bd = back_l - D * (back_l @ D); bd /= np.linalg.norm(bd); e1 = D; e2 = np.cross(bd, D); h = max((ring(0, .002) - c2) @ bd)
disc = lambda r_, z, n=20: np.array([c2 + bd * (h + z) + (e1 * math.cos(x) + e2 * math.sin(x)) * r_ for x in np.arange(n) / n * 2 * math.pi])
wrist = lambda v: one(len(v), 'lowerarm_l') * .45 + one(len(v), 'hand_l') * .55
extra.append(tube([disc(.0175, -.003), disc(.0185, .001), disc(.0185, .0055), disc(.0165, .0075)], nouv, wrist, STEEL_)); extra.append(tube([disc(.0165, .0072), disc(.0005, .0073)], nouv, wrist, (.86, .85, .8)))
for ang_, ln in ((.9, .011), (2.6, .008)):
    d = e1 * math.cos(ang_) + e2 * math.sin(ang_); q = np.cross(bd, d) * .0008; o = c2 + bd * (h + .0078); extra.append(Part([o - q, o + q, o + q + d * ln, o - q + d * ln], [[0, 1, 2, 3]], [np.zeros((4, 2))], one(4, 'lowerarm_l') * .45 + one(4, 'hand_l') * .55, {}, np.tile((.05, .05, .06), (4, 1))))
# Shirt buttons down the front.
front = shirt.v[(np.abs(shirt.v[:, 0]) < .03) & (shirt.v[:, 1] < 0)]
for z in np.linspace(1.275, .97, 6):
    q = front[np.abs(front[:, 2] - z) < .03]; y = q[:, 1].min() - .0012; n = 10; r_ = lambda s, dy: np.array([[.004 + s * math.cos(a), y + dy, z + s * math.sin(a)] for a in np.arange(n) / n * 2 * math.pi])
    extra.append(tube([r_(.0052, .002), r_(.0052, -.0008), r_(.0036, -.0014), r_(.0002, -.0009)], nouv, near_w, (.62, .60, .53)))
extra = join(extra)
# Phone in the right palm, as its own object so that it can be hidden.
fd = J['middle_01_r'] - J['hand_r']; fd /= np.linalg.norm(fd); pn = -back_r; sd = np.cross(fd, pn); pc = J['hand_r'] * .15 + J['middle_01_r'] * .85 + pn * .034 + fd * .012
def slab(hw, hl, t0, t1, col): P = [pc + sd * x * hw + fd * y * hl + pn * z for z in (t0, t1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; return Part(P, [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], [np.zeros((4, 2))] * 6, one(8, 'hand_r'), {}, np.tile(col, (8, 1)))
phone = join([slab(.036, .076, -.0045, .0035, (.03, .032, .036)), slab(.0335, .072, .0035, .0039, (.25, .42, .5))])

# ---- textures ------------------------------------------------------------------------------------------------------
T = mh.PARTS + '/textures/'
im = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
noise = lambda n, s: (lambda x: (x - x.min()) / (x.max() - x.min()))(gaussian_filter(rng.random((n, n)), s, mode='wrap'))


def raster(part, val, size):
    """Paints a value held at the corners of a part's faces into its uv layout."""
    out = np.zeros((size, size), np.float32)
    for q, t in zip(part.f, part.uv):
        P = t * [size, size]; P[:, 1] = size - P[:, 1]
        for a, b_, c in ((0, 1, 2), (0, 2, 3))[: len(q) - 2]:
            A, B_, C = P[a], P[b_], P[c]; x0, y0 = np.floor(np.minimum(np.minimum(A, B_), C)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(A, B_), C)).astype(int) + 2
            x0, y0, x1, y1 = max(0, x0), max(0, y0), min(size, x1), min(size, y1)
            if x1 <= x0 or y1 <= y0: continue
            X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); den = (B_[1] - C[1]) * (A[0] - C[0]) + (C[0] - B_[0]) * (A[1] - C[1])
            if abs(den) < 1e-9: continue
            l0 = ((B_[1] - C[1]) * (X - C[0]) + (C[0] - B_[0]) * (Y - C[1])) / den; l1 = ((C[1] - A[1]) * (X - C[0]) + (A[0] - C[0]) * (Y - C[1])) / den; l2 = 1 - l0 - l1; m = (l0 > -.05) & (l1 > -.05) & (l2 > -.05)
            out[y0:y1, x0:x1][m] = (l0 * val[q[a]] + l1 * val[q[b_]] + l2 * val[q[c]])[m]
    return out


def save(a, path, size=None, q=90):
    i = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); i = i.resize(size, Image.LANCZOS) if size else i; i.save(path); return path


def nrm(h, k):
    gx, gy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0); n = np.stack([-gx * k, gy * k, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5


def textures(o):
    A, C = im(T + 'skin_young_caucasian_male_bare.jpg')[..., :3], im(T + 'skin_young_african_male_bare.jpg')[..., :3]
    s = A * .40 + C * .60; g = s.mean(-1, keepdims=True); s = g + (s - g) * 1.06; s = s * [1.0, .965, .93]
    bmask = raster(bare, bm, 2048); pores = np.clip(noise(2048, .9) * .6 + noise(2048, 1.6) * .4, 0, 1); pores = (pores - pores.mean()) / pores.std()
    k = np.clip(gaussian_filter(bmask, 2.5) * (.70 + .15 * pores), 0, .88)[..., None]; s = s * (1 - k) + np.array([.075, .052, .043]) * k
    s *= (1 + (noise(2048, 14) - .5) * .07)[..., None]
    save(s, o + '/skin.png')
    # Hair page: 1536 x 1024.
    H = im(T + 'hair_culturalibre_hair_02.png'); lum = H[..., :3].mean(-1); a = H[..., 3]; lum = (lum - np.percentile(lum[a > .5], 5)) / np.ptp(np.percentile(lum[a > .5], [5, 98])); col = np.clip(.022 + np.clip(lum, 0, 1.2) * .13, 0, 1)[..., None] * [1.05, .95, .88]
    page = np.zeros((1024, 1536, 4), np.float32); fit_ = lambda x, w, h: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
    page[:, :1024] = fit_(np.concatenate([col, a[..., None]], -1), 1024, 1024); page[:256, 1024:] = fit_(im(T + BROW + '.png'), 512, 256); page[256:512, 1024:] = fit_(im(T + LASH + '.png'), 512, 256)
    page[:512, 1024:, :3] = page[:512, 1024:, :3] * .25 + .012
    st = noise(512, (3.4, .8)) * .7 + noise(512, (1.4, .7)) * .5; st = (st - st.min()) / np.ptp(st); page[512:, 1024:, 3] = np.clip((st - .57) * 6 + .5, 0, 1); page[512:, 1024:, :3] = (.03 + .10 * st)[..., None] * [1.1, .92, .82]
    # Colour bleeds past the cut-out so that edges do not turn white.
    solid = page[..., 3:] > .4; fill = np.where(solid, page[..., :3], 0); wsum = solid.astype(np.float32)
    for sg in (2, 8, 40): f_ = gaussian_filter(fill, (sg, sg, 0)); w2 = gaussian_filter(wsum, (sg, sg, 0)); page[..., :3] = np.where(wsum > .01, page[..., :3], f_ / np.maximum(w2, 1e-4)); wsum = np.maximum(wsum, (w2 > .02).astype(np.float32)); fill = page[..., :3] * wsum
    save(page, o + '/hair.png')
    E = im(T + 'eyes_darkbrown.png'); Tt = im(T + 'teeth_teeth_base.png'); page = np.ones((512, 768, 4), np.float32); page[:, :512] = fit_(E, 512, 512); page[:, 512:] = fit_(Tt, 256, 512); page[:, 512:, :3] *= [.86, .83, .78]; save(page[..., :3], o + '/eyes.png')
    # Shirt: teal cotton with a visible weave, darker in the folds; normals from the garment.
    nm = im(T + 'outfit_male_casualsuit03_normal.jpg')[..., :3]; n = nm.shape[0]; nm[: int(n * .21)] = [.5, .5, 1]; occ = gaussian_filter(nm[..., 2], 3); occ = (occ - occ.mean()) / occ.std(); yy, xx = np.mgrid[0:n, 0:n]; weave = .5 + .25 * np.sin(xx * math.pi / 1.5) + .25 * np.sin(yy * math.pi / 1.5)
    c = np.array([.055, .27, .285])[None, None] * (1 + .10 * np.clip(occ, -2.5, 1.5) + .05 * (weave - .5) + .12 * (noise(n, 40) - .5) + .10 * (noise(n, 1) - .5))[..., None]; save(c, o + '/shirt.png', (1024, 1024)); save(nm, o + '/shirt_n.png', (1024, 1024))
    # Mundu: unbleached cotton with the woven gold border along the hem and the outer edge.
    n = 1024; u, v = np.meshgrid((np.arange(n) + .5) / n, 1 - (np.arange(n) + .5) / n); Z, X = v * 1.0 + .06, u * W_CLOTH
    thread = .5 + .5 * np.sin(np.arange(n) * math.pi / 1.0 + .5)[None] * np.sin(np.arange(n) * math.pi / 1.0 + .5)[:, None]
    c = np.array([.90, .875, .81])[None, None] * (1 + .02 * (thread - .5) + .035 * (noise(n, 30) - .5) + .03 * (noise(n, 1.2) - .5) - .05 * s01(.30, .09, Z) * noise(n, 9))[..., None]
    e = lambda d: np.maximum(((d > .006) & (d < .044)).astype(np.float32), ((d > .050) & (d < .053)).astype(np.float32)); dz, dx = Z - .085, (W_CLOTH - X)
    gold = np.maximum(e(dz), e(dx)); gold = gaussian_filter(gold, .6); motif = .93 + .07 * np.sign(np.sin(X * 2 * math.pi / .012) * np.sin(Z * 2 * math.pi / .012)); gc = np.array([.80, .60, .27])[None, None] * (motif * (1 + .2 * (noise(n, .8) - .5)))[..., None]
    save(c * (1 - gold[..., None]) + gc * gold[..., None], o + '/mundu.png'); orm = np.stack([np.ones_like(gold), .88 - .46 * gold, .75 * gold], -1); save(orm, o + '/mundu_orm.png', (512, 512))
    hgt = noise(n, (60, 5)) * 1.0 + noise(n, (90, 11)) * 1.4 + noise(n, 22) * .5; save(nrm(hgt, 7), o + '/mundu_n.png', (512, 512))


# ---- into Blender ----------------------------------------------------------------------------------------------------
def material(name, o, col=None, normal=None, orm=None, rough=.7, alpha=False, vcol=False, double=False, metal=0.0, nscale=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; m.use_backface_culling = not double
    def tex(f, data=False):
        n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(f'{o}/{f}'); 
        if data: n.image.colorspace_settings.name = 'Non-Color'
        return n
    if col:
        c = tex(col); t.links.new(c.outputs[0], b.inputs['Base Color'])
        if alpha:
            r = t.nodes.new('ShaderNodeMath'); r.operation = 'GREATER_THAN'; r.inputs[1].default_value = .42; t.links.new(c.outputs[1], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Alpha'])
    if normal: q = t.nodes.new('ShaderNodeNormalMap'); q.inputs[0].default_value = nscale; t.links.new(tex(normal, True).outputs[0], q.inputs[1]); t.links.new(q.outputs[0], b.inputs['Normal'])
    if orm: s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex(orm, True).outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); t.links.new(s.outputs[2], b.inputs['Metallic'])
    if vcol: a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; t.links.new(a.outputs[0], b.inputs['Base Color'])
    return m


def armature():
    a = bpy.data.armatures.new('rig'); o = bpy.data.objects.new('Rig', a); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for k, (h, t, roll, _) in BONES.items(): e = a.edit_bones.new(k); e.head, e.tail, e.roll = Vector(h), Vector(t), roll
    for k, b in BONES.items():
        if b[3]: a.edit_bones[k].parent = a.edit_bones[b[3]]
    bpy.ops.object.mode_set(mode='OBJECT'); return o


def add(name, p, mat, rig):
    me = bpy.data.meshes.new(name); me.from_pydata(p.v.tolist(), [], p.f); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(p.uv).astype(np.float32).ravel()); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [True] * len(p.f))
    if name in ('Extras', 'Phone'):
        c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([p.col, np.ones((len(p.v), 1))], 1).astype(np.float32).ravel())
    w = p.w.copy(); keep4 = np.argsort(-w, 1)[:, :4]
    for b in np.unique(keep4):
        g = o.vertex_groups.new(name=NAMES[b])
        for i in np.nonzero((keep4 == b).any(1) & (w[:, b] > .004))[0]: g.add([int(i)], float(w[i, b]), 'REPLACE')
    if p.keys and name in ('Skin', 'Hair', 'Eyes'):
        o.shape_key_add(name='Basis', from_mix=False)
        for k, v in p.keys.items():
            if np.abs(v - p.v).max() > 1e-5: s = o.shape_key_add(name=k, from_mix=False); s.data.foreach_set('co', v.astype(np.float32).ravel()); s.value = 0
    md = o.modifiers.new('rig', 'ARMATURE'); md.object = rig; o.parent = rig; return o


def make(o):
    os.makedirs(o, exist_ok=True); bpy.ops.wm.read_factory_settings(use_empty=True)
    if '--keep-textures' not in sys.argv: textures(o)
    rig = armature()
    add('Skin', bare, material('Skin', o, 'skin.png', rough=.56), rig); add('Hair', hair, material('Hair', o, 'hair.png', rough=.6, alpha=True, double=True), rig); add('Eyes', eyes, material('Eyes', o, 'eyes.png', rough=.18), rig)
    add('Shirt', shirt, material('Shirt', o, 'shirt.png', 'shirt_n.png', rough=.86, double=True), rig); add('Mundu', mundu, material('Mundu', o, 'mundu.png', 'mundu_n.png', 'mundu_orm.png', double=True, nscale=.8), rig)
    add('Extras', extra, material('Extras', o, rough=.5, vcol=True, double=True), rig); add('Phone', phone, material('PhoneBody', o, rough=.25, vcol=True), rig)
    print('faces', {x.name: len(x.data.polygons) for x in bpy.data.objects if x.type == 'MESH'}, 'tris', sum(len(p.vertices) - 2 for x in bpy.data.objects if x.type == 'MESH' for p in x.data.polygons), 'bones', len(BONES)); return rig


if __name__ == '__main__': make(sys.argv[1]); bpy.ops.wm.save_as_mainfile(filepath=sys.argv[1] + '/character.blend')
