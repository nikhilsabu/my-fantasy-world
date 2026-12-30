"""Reads the CC0 MakeHuman data: base mesh, shape targets, rig, weights and fitted parts.

Sources (both CC0 for the data used here):
  MPFB   the `mpfb2` data folder inside the PyPI wheel `anny` 0.6.2
  PARTS  the `assets` folder of the npm package `ara3d-data` 1.4.0
Coordinates are MakeHuman's own while shaping (y up, decimetres, facing +z).
"""
import gzip, json, os, struct
import numpy as np

MPFB = os.environ.get('MPFB', '/tmp/mpfb')
PARTS = os.environ.get('MHPARTS', '/tmp/mhdata')
_T = {'Uint32Array': 'u4', 'Float32Array': 'f4', 'Uint8Array': 'u1', 'Uint16Array': 'u2', 'Int32Array': 'i4', 'Int16Array': 'i2'}


def pack(name):
    b = gzip.open(f'{PARTS}/{name}').read()
    n = struct.unpack('<I', b[4:8])[0]
    head, at = json.loads(b[8:8 + n]), 8 + n
    at += -at % 4
    return head['meta'], {a['name']: np.frombuffer(b, _T[a['type']], a['length'], at + a['offset']).copy() for a in head['arrays']}


def obj():
    v, vt, f, ft, grp, g = [], [], [], [], [], ''
    for line in open(f'{MPFB}/3dobjs/base.obj'):
        p = line.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f':
            q = [c.split('/') for c in p[1:]]
            f.append([int(c[0]) - 1 for c in q]); ft.append([int(c[1]) - 1 for c in q]); grp.append(g)
    return np.array(v), np.array(vt), f, ft, grp


def target(path):
    """A sparse shape target as (indices, offsets)."""
    p = path if os.path.isabs(path) else f'{MPFB}/targets/{path}.target.gz'
    i, d = [], []
    for line in gzip.open(p, 'rt'):
        q = line.split()
        if len(q) == 4 and q[0][0] != '#': i.append(int(q[0])); d.append([float(x) for x in q[1:]])
    return np.array(i, int), np.array(d).reshape(-1, 3)


def shape(v, recipe):
    v = v.copy()
    for name, w in recipe.items():
        i, d = target(name); v[i] += d * w
    return v


def fit(part, base):
    """Fits a proxy part (hair, eyes, clothes) to a shaped base. Returns vertices, faces, uvs, uv faces."""
    meta, a = pack(part)
    r, w, o = a['refs'].reshape(-1, 3), a['weights'].reshape(-1, 3), a['offsets'].reshape(-1, 3)
    s = [abs(base[p[0]][k] - base[p[1]][k]) / p[2] for k, p in enumerate(meta['scale'])]
    v = (base[r] * w[..., None]).sum(1) + o * np.array(s)
    n, fv, ft = a['faceSizes'], a['faceVerts'].reshape(-1, 4), a['faceUVs'].reshape(-1, 4)
    return v, [list(map(int, q[:k])) for q, k in zip(fv, n)], a['uvs'].reshape(-1, 2), [list(map(int, q[:k])) for q, k in zip(ft, n)], meta, a.get('deleteVerts')


def groups():
    g = json.load(open(f'{MPFB}/mesh_metadata/basemesh_vertex_groups.json'))
    return {k: np.concatenate([np.arange(a, b + 1) for a, b in v]) for k, v in g.items()}


def rig(name='game_engine'):
    r = json.load(open(f'{MPFB}/rigs/standard/rig.{name}.json'))
    return r.get('bones', r), json.load(open(f'{MPFB}/rigs/standard/weights.{name}.json'))['weights']


ZUP = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]) * 0.1  # MakeHuman to Blender: z up, metres, facing -y
blender = lambda v: v @ ZUP.T
