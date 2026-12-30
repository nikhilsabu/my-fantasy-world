"""All of the player's movement, made from numbers rather than hand-set keys.

Feet are placed on the ground and the legs solved to reach them, so a planted foot moves back at exactly the walking
speed and never slides or sinks. The mundu's bones are wrapped around the solved legs with a little lag.
Blender space: the character faces -y, left is +x, z is up. Rx(+) leans forward, Rz(+) turns left, Ry(+) leans left.
"""
import math
import bpy, numpy as np
from scipy.interpolate import PchipInterpolator
import build as C

FPS = 30
X, Y, Z = np.eye(3)
H = {k: np.array(b[0], float) for k, b in C.BONES.items()}
TAIL = {k: np.array(b[1], float) for k, b in C.BONES.items()}
PARENT = {k: b[3] for k, b in C.BONES.items()}
rad = math.radians


def rot(axis, a):
    a = rad(a); x, y, z = axis / np.linalg.norm(axis); c, s = math.cos(a), math.sin(a); k = 1 - c
    return np.array([[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]])


Rx, Ry, Rz = (lambda a: rot(X, a)), (lambda a: rot(Y, a)), (lambda a: rot(Z, a))
unit = lambda v: v / max(np.linalg.norm(v), 1e-9)
def frame(a, b): a = unit(a); c = unit(np.cross(a, b)); return np.stack([a, np.cross(c, a), c], 1)
align = lambda ra, rb, a, b: frame(a, b) @ frame(ra, rb).T
def swing(a, b):  # the smallest turn that takes direction a to b
    a, b = unit(a), unit(b); c = np.cross(a, b); s = np.linalg.norm(c); return np.eye(3) if s < 1e-7 else rot(c, math.degrees(math.atan2(s, a @ b)))
s01 = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

ANK = {s: H[f'foot_{s}'] for s in 'lr'}
HEEL = {s: np.array([0, .045, -ANK[s][2]]) for s in 'lr'}
BALL = {s: np.array([0, H[f'ball_{s}'][1] - ANK[s][1], -ANK[s][2]]) for s in 'lr'}
L1 = np.linalg.norm(H['calf_l'] - H['thigh_l']); L2 = np.linalg.norm(H['foot_l'] - H['calf_l'])
A1 = np.linalg.norm(H['lowerarm_l'] - H['upperarm_l']); A2 = np.linalg.norm(H['hand_l'] - H['lowerarm_l'])
HIPZ = H['thigh_l'][2] - H['pelvis'][2]
STAND = ANK['l'][2] + (L1 + L2) * .9985 - HIPZ  # pelvis height with nearly straight legs
SIDE = {'l': 1, 'r': -1}
FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky']
PALM = {'l': -C.back_l, 'r': -C.back_r}

REST = dict(px=0, py=0, pz=STAND - .004, rx=1, ry=0, rz=0, sx=0, sy=0, sz=0, nx=0, ny=0, nz=0, hx=0, hy=0, hz=0, breath=0,
            **{f'{s}{k}': v for s in 'lr' for k, v in dict(fx=.088, fy=.0, fz=0, fp=0, fw=9, aa=3, ab=9, ae=16, ag=12, at=0, hb=0, sh=0, curl=24, thumb=10, point=0).items()},
            blink=0, jaw=0, smile=.12, brow=0)


def ankle(q, s):
    """Ankle position and foot turn for a foot pitched about its heel (toes up, +) or its ball (heel up, -)."""
    p = HEEL[s] if q[s + 'fp'] > 0 else BALL[s]; R = Rz(q[s + 'fw'] * SIDE[s]) @ Rx(-q[s + 'fp']); a0 = np.array([q[s + 'fx'] * SIDE[s], q[s + 'fy'], ANK[s][2]])
    turn = Rz(q[s + 'fw'] * SIDE[s]); return a0 + turn @ p - R @ p + Z * q[s + 'fz'], R


def solve(q):
    D, P = {}, {}
    D['Root'], P['Root'] = np.eye(3), H['Root'].copy()
    P['pelvis'] = np.array([q['px'], q['py'] + H['pelvis'][1], q['pz']]); D['pelvis'] = Rz(q['rz']) @ Rx(q['rx']) @ Ry(q['ry'])
    def child(b, d=None):
        p = PARENT[b]; P[b] = P[p] + D[p] @ (H[b] - H[p]); D[b] = D[p] if d is None else D[p] @ d
    part = Rz(q['sz'] / 3) @ Rx(q['sx'] / 3) @ Ry(q['sy'] / 3)
    child('spine_01', part); child('spine_02', part); child('spine_03', part @ Rx(-q['breath'] * 1.1))
    child('neck_01', Rz(q['nz']) @ Rx(q['nx'] + q['breath'] * .9) @ Ry(q['ny'])); child('head', Rz(q['hz']) @ Rx(q['hx']) @ Ry(q['hy']))
    for s in 'lr':
        g = SIDE[s]; child(f'clavicle_{s}', Ry(-g * (q[s + 'sh'] + q['breath'] * 1.2)) @ Rz(-g * q[s + 'aa'] * .06)); u_, l_, h_ = f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}'; child(u_)
        chest = D['spine_03']; ru, rf, rh = H[l_] - H[u_], H[h_] - H[l_], H[f'middle_01_{s}'] - H[h_]
        swingR = Rx(-q[s + 'aa']) @ Ry(-g * q[s + 'ab']); u = chest @ swingR @ -Z; hinge = chest @ swingR @ Rz(-g * q[s + 'ag']) @ X; e = max(q[s + 'ae'], 4); f = rot(hinge, -e) @ u
        D[u_] = align(ru, rf, u, f); P[l_] = P[u_] + D[u_] @ ru; low = align(rf, ru, f, u)
        # The palm faces the thigh, turned further by `at` (palm up is positive); the forearm takes half of that turn.
        inward = chest @ swingR @ Rz(-g * q[s + 'ag']) @ X * -g; pn = rot(f, -g * q[s + 'at']) @ inward; pn = unit(pn - f * (pn @ f)); hand = align(rh, PALM[s], f, pn)
        rel = low.T @ hand; ax = unit(rf); ang = math.degrees(math.atan2(np.array([rel[2, 1] - rel[1, 2], rel[0, 2] - rel[2, 0], rel[1, 0] - rel[0, 1]]) @ ax, np.trace(rel) - 1)); D[l_] = low @ rot(ax, ang * .5)
        P[h_] = P[l_] + D[l_] @ rf; D[h_] = rot(np.cross(f, pn), -q[s + 'hb']) @ hand
        for i, n in enumerate(FINGERS):
            for j in (1, 2, 3):
                b = f'{n}_0{j}_{s}'; d = TAIL[b] - H[b]; ax = np.cross(unit(d), PALM[s]); c = q[s + 'curl'] * (.75 + .1 * i) * (1.0 if j < 3 else .7)
                if n == 'index': c = c * (1 - q[s + 'point'])
                if n == 'thumb': c = q[s + 'thumb'] * (.6 if j == 1 else 1)
                child(b, rot(ax, c))
        t, k, a = f'thigh_{s}', f'calf_{s}', f'foot_{s}'; child(t); tgt, R = ankle(q, s); v = tgt - P[t]; r = np.linalg.norm(v); r2 = min(r, (L1 + L2) * .9995); dirn = v / r
        pole = Rz(q[s + 'fw'] * g * .6) @ Rz(q['rz'] * .5) @ -Y + dirn * 0; pole = unit(pole - dirn * (pole @ dirn)); ca = (L1 * L1 + r2 * r2 - L2 * L2) / (2 * L1 * r2); knee = P[t] + dirn * L1 * ca + pole * L1 * math.sqrt(max(0, 1 - ca * ca))
        P[k] = knee; P[a] = P[t] + dirn * r2; fr = lambda x: -Y - x * (-Y @ x); r_t, r_k = unit(H[k] - H[t]), unit(H[a] - H[k])
        th, kn = unit(P[k] - P[t]), unit(P[a] - P[k]); D[t] = align(r_t, -Y, th, pole * .999 + dirn * .05 if abs(th @ pole) < .9 else pole - Z * .2); D[k] = align(r_k, -Y, kn, pole if abs(kn @ pole) < .95 else -dirn); D[a] = R
        toe = f'ball_{s}'; P[toe] = P[a] + R @ (H[toe] - H[a]); D[toe] = Rz(q[s + 'fw'] * g) @ Rx(-max(0, q[s + 'fp'])) if q[s + 'fz'] < .03 else R @ Rx(np.clip(q[s + 'fp'], -25, 0) * -.6)
        D[f'_gap_{s}'] = r - r2
    return D, P


# ---- mundu ----------------------------------------------------------------------------------------------------------
ANG = [i / C.SECT * 2 * math.pi for i in range(C.SECT)]
RING = [[C.m_point(a, z) for a in ANG] for z in C.MZ]
_, _P = solve(REST)
NEUTRAL = [np.array([.088, _P['calf_l'][1], C.MZ[1]]), np.array([.088, _P['calf_l'][1] + (_P['foot_l'] - _P['calf_l'])[1] * .93, C.MZ[2]])]
RAD = [(0, .15, .112), (0, .35, .1), (0, .6, .086), (0, .85, .066), (1, .02, .06), (1, .15, .061), (1, .3, .063), (1, .45, .058), (1, .6, .052), (1, .8, .043), (1, .97, .042)]  # leg thickness: thigh or calf, how far down, radius


def clear(frames, knee, hem):
    """Moves the cloth out until it lies outside both legs all the way down."""
    for n, (D, P) in enumerate(frames):
        cen = [P['pelvis'], knee[n].mean(0), hem[n].mean(0)]
        for i, a in enumerate(ANG):
            waist = P['pelvis'] + D['pelvis'] @ (RING[0][i] - H['pelvis']); radial = D['pelvis'] @ np.array([math.sin(a), -math.cos(a), 0])
            for _ in range(3):
                for s in 'lr':
                    j = [P[f'thigh_{s}'], P[f'calf_{s}'], P[f'foot_{s}']]
                    for part, t, r in RAD:
                        c = j[part] + (j[part + 1] - j[part]) * t; top, bot = (waist, knee[n, i]) if part == 0 else (knee[n, i], hem[n, i]); ax = bot - top; u = np.clip((c - top) @ ax / (ax @ ax), 0, 1); q = top + ax * u
                        o = radial if part == 0 else unit(knee[n, i] - cen[1]) * .5 + radial * .5; o = unit(o - ax * (o @ ax) / (ax @ ax)); off = c - q; tan = off - o * (off @ o); lat = np.linalg.norm(tan)
                        if lat < .11:
                            need = off @ o + math.sqrt(max(0, r * r - (lat * .55) ** 2)) + .007
                            if need > 0 and need < .3:
                                if part == 0: knee[n, i] += o * need * u
                                else: knee[n, i] += o * need * (1 - u) * .9; hem[n, i] += o * need * u
        ck, ch = knee[n].mean(0), hem[n].mean(0)  # cloth hangs straight down from its widest point
        for i, a in enumerate(ANG): o = np.array([math.sin(a), -math.cos(a), 0]); hem[n, i] += o * min(.045, max(0, (knee[n, i] - ck) @ o - (hem[n, i] - ch) @ o + .006))


def drape(frames, loop):
    """Where each sector of cloth hangs, for every frame: rings at the knee and at the hem."""
    out = []
    for k in (0, 1):
        tgt = np.zeros((len(frames), C.SECT, 3)); norm = np.zeros_like(tgt)
        for n, (D, P) in enumerate(frames):
            for i, a in enumerate(ANG):
                rest = RING[k + 1][i]; radial = np.array([math.sin(a), -math.cos(a), 0]); cand, w, nn = [], [], []
                for s in 'lr':
                    g = SIDE[s]; t, c, f = P[f'thigh_{s}'], P[f'calf_{s}'], P[f'foot_{s}']; cen = c if k == 0 else c + (f - c) * .93; down = unit(c - t) if k == 0 else unit(f - c)
                    R = swing(-Z, down) @ Rz(0); off = rest - NEUTRAL[k] * [g, 1, 1]; cand.append(cen + R @ off); nn.append(R @ radial)
                mean = unit(nn[0] + nn[1]); w = np.array([c @ mean for c in cand]); w = np.exp((w - w.max()) * 38); w /= w.sum(); tgt[n, i] = cand[0] * w[0] + cand[1] * w[1]; norm[n, i] = mean
        # Cloth trails the leg that pushed it, and settles after it.
        lag = tgt.copy(); state = tgt[0].copy(); rate = .55 if k == 0 else .34
        for _ in range(3 if loop else 1):
            for n in range(len(tgt) - (1 if loop else 0)):
                state = state + (tgt[n] - state) * rate; push = ((tgt[n] - state) * norm[n]).sum(-1, keepdims=True); state = state + norm[n] * np.maximum(push, 0); lag[n] = state
        if loop: lag[-1] = lag[0]
        lag[..., 2] = np.maximum(lag[..., 2], .055 if k else .1); out.append(lag)
    return out


def dress(frames, loop):
    knee, hem = drape(frames, loop); clear(frames, knee, hem)
    for a in (knee, hem):  # take the sharpness out of the push
        k = np.array([.25, .5, .25]); ext = np.concatenate([a[-2:-1], a, a[1:2]]) if loop else np.concatenate([a[:1], a, a[-1:]]); a[:] = np.maximum(0, 1) * (ext[:-2] * k[0] + ext[1:-1] * k[1] + ext[2:] * k[2])
    for n, (D, P) in enumerate(frames):
        for i, a in enumerate(ANG):
            A, B_ = f'mundu_{i}_a', f'mundu_{i}_b'; r = np.array([math.sin(a), -math.cos(a), 0]); P[A] = P['pelvis'] + D['pelvis'] @ (H[A] - H['pelvis']); k, h = knee[n, i], hem[n, i]; out = D['pelvis'] @ r
            D[A] = align(H[B_] - H[A], r, k - P[A], out if abs(unit(k - P[A]) @ out) < .9 else out + D['pelvis'] @ Z); P[B_] = k; o2 = unit(k - (knee[n].mean(0))); D[B_] = align(TAIL[B_] - H[B_], r, h - k, o2 if abs(unit(h - k) @ o2) < .9 else o2 + Z)


# ---- writing actions ------------------------------------------------------------------------------------------------
REPORT = {}


def write(rig, name, poses, loop, move=0.0):
    """poses: one parameter set for each frame. `move`: how fast the ground passes, for the planted-foot check."""
    frames = [solve(q) for q in poses]
    if loop: frames[-1] = frames[0]
    dress(frames, loop); T = len(frames); R0 = {b.name: np.array(b.matrix_local.to_3x3()) for b in rig.data.bones}
    act = bpy.data.actions.new(name); act.use_fake_user = True; slot = act.slots.new('OBJECT', 'Rig'); bag = act.layers.new('l').strips.new(type='KEYFRAME').channelbag(slot, ensure=True); t = np.arange(T, dtype=np.float32)
    def curve(path, i, v): f = bag.fcurves.new(path, index=i); f.keyframe_points.add(T); f.keyframe_points.foreach_set('co', np.stack([t, v], 1).astype(np.float32).ravel()); f.keyframe_points.foreach_set('interpolation', [1] * T); f.update()
    for b in C.NAMES:
        if b == 'Root': continue
        p = PARENT[b]; quat, loc = np.zeros((T, 4)), np.zeros((T, 3)); last = None
        for n, (D, P) in enumerate(frames):
            m = R0[b].T @ D[p].T @ D[b] @ R0[b]; q = np.array(__import__('mathutils').Matrix(m.tolist()).to_quaternion())
            if last is not None and q @ last < 0: q = -q
            quat[n] = last = q
            if b == 'pelvis' or (b.startswith('mundu') and b.endswith('_b')): loc[n] = R0[b].T @ D[p].T @ (P[b] - P[p] - D[p] @ (H[b] - H[p]))
        for i in range(4): curve(f'pose.bones["{b}"].rotation_quaternion', i, quat[:, i])
        if np.abs(loc).max() > 1e-5:
            for i in range(3): curve(f'pose.bones["{b}"].location', i, loc[:, i])
    act['loop'] = loop
    slide = 0
    if move:  # a foot flat on the ground must move with it
        for s in 'lr':
            for a, b, q, r in zip(frames, frames[1:], poses, poses[1:]):
                if q[s + 'fz'] == 0 and r[s + 'fz'] == 0 and q[s + 'fp'] == 0 and r[s + 'fp'] == 0: slide = max(slide, abs((b[1][f'foot_{s}'][1] - a[1][f'foot_{s}'][1]) * FPS - move))
    low = min(min((P[f'foot_{s}'] + D[f'foot_{s}'] @ o)[2] for o in (HEEL[s], BALL[s])) for D, P in frames for s in 'lr')
    REPORT[name] = dict(frames=T, reach=round(max(D[f'_gap_{s}'] for D, P in frames for s in 'lr'), 4), slide=round(slide, 4), lowest=round(low, 4)); FACE[name] = [{k: q[k] for k in ('blink', 'jaw', 'smile', 'brow')} for q in poses]
    return act


FACE = {}


def keyed(dur, keys, loop=False, extra=None):
    """Smooth poses through keys: [(time, {changes})]. Each key keeps what the one before it set."""
    n = round(dur * FPS); cur, rows, ts = dict(REST), [], []
    for t, ch in keys: cur = {**cur, **ch}; rows.append([cur[k] for k in REST]); ts.append(t)
    if loop and ts[-1] < dur: rows.append(rows[0]); ts.append(dur)
    v = PchipInterpolator(ts, np.array(rows, float), axis=0)(np.clip(np.arange(n + 1) / FPS, ts[0], ts[-1])); poses = [dict(zip(REST, r)) for r in v]
    for i, q in enumerate(poses):
        if extra: extra(q, i / FPS)
        blink_at(q, i / FPS)
    return poses


def blink_at(q, t):
    for b in (1.1, 3.9, 6.3): q['blink'] = max(q['blink'], float(np.clip(1 - abs(t - b) / .09, 0, 1)))


def breathe(rate, amp=1.0): 
    def f(q, t): q['breath'] += amp * math.sin(2 * math.pi * rate * t); q['pz'] += .0015 * amp * math.sin(2 * math.pi * rate * t)
    return f


def gait(v, T, duty, front, lift, strike, off, bob, low, drop, lean, arm, elbow, yaw, twist, sway, width, peak=.4, back=None):
    n = round(T * FPS); travel = v * T * duty; poses = []
    for i in range(n + 1):
        p = i / n; q = dict(REST); q['pz'] = STAND - drop - bob * math.cos(4 * math.pi * (p - low)); q['px'] = sway * math.cos(2 * math.pi * (p - duty / 2)); q['py'] = -.01
        q['rz'] = -yaw * math.cos(2 * math.pi * p); q['ry'] = -sway * 90 * math.cos(2 * math.pi * (p - duty / 2 + .04)); q['rx'] = lean * .45 + 1; q['sx'] = lean * .55; q['sz'] = (yaw + twist) * math.cos(2 * math.pi * p); q['sy'] = -q['ry'] * .8
        q['nz'] = -(q['rz'] + q['sz']) * .5; q['hz'] = q['nz']; q['nx'] = -lean * .3; q['hx'] = -lean * .45
        for s, o in (('l', 0), ('r', .5)):
            u = (p + o) % 1; q[s + 'fx'] = width; q[s + 'fw'] = 6 if v < 3 else 3
            if u < duty:
                k = u / duty; q[s + 'fy'] = -front + travel * k; q[s + 'fp'] = strike * (1 - s01(0, .16, k)) if k < .16 else -off * s01(.52, 1, k) ** 1.25 if k > .52 else 0; q[s + 'fz'] = 0
            else:
                k = (u - duty) / (1 - duty); a, b = -front + travel, -front; m = v * T * (1 - duty) * .55; h00, h10, h01, h11 = 2 * k**3 - 3 * k**2 + 1, k**3 - 2 * k**2 + k, -2 * k**3 + 3 * k**2, k**3 - k**2
                q[s + 'fy'] = h00 * a + h10 * m + h01 * b + h11 * m; e = math.log(.5) / math.log(peak); q[s + 'fz'] = lift * math.sin(math.pi * k ** e) ** 1.4 + 1e-6; q[s + 'fp'] = -off * (1 - s01(0, .62, k)) + strike * s01(.55, 1, k)
            c = math.cos(2 * math.pi * (u - .02)); q[s + 'aa'] = 2 + lean * .4 - arm * c; q[s + 'ae'] = elbow - (elbow * .28 if elbow < 60 else 14) * c; q[s + 'ab'] = 8 if v < 3 else 14; q[s + 'ag'] = 14 if v < 3 else 26; q[s + 'curl'] = 26 if v < 3 else 46; q[s + 'thumb'] = 10 if v < 3 else 22
        blink_at(q, i / FPS + .7); poses.append(q)
    # Lower the hips just enough, and smoothly, for both legs to reach their feet.
    for _ in range(4):
        gap = np.array([max(solve(q)[0][f'_gap_{s}'] for s in 'lr') for q in poses[:-1]])
        if gap.max() < .002: break
        big = np.max([np.roll(gap, k) for k in (-1, 0, 1)], 0); soft = (np.roll(big, 1) + np.roll(big, -1) + 2 * big) / 4 * 1.15
        for i, q in enumerate(poses): q['pz'] -= soft[i % len(soft)]
    return poses


def turn(sgn, T=.8, sweep=90, duty=.62):
    n = round(T * FPS); out = []
    for i in range(n + 1):
        p = i / n; q = dict(REST); q['pz'] = STAND - .02 - .008 * math.cos(4 * math.pi * p); q['px'] = .02 * math.cos(2 * math.pi * (p - .3)); q['sz'] = 10 * sgn; q['nz'] = 9 * sgn; q['hz'] = 12 * sgn
        for s, o in (('l', 0), ('r', .5)):
            u = (p + o) % 1; half = sweep * duty / 2
            if u < duty: a = half - sweep * u; z = 0; pit = -22 * s01(.75, 1, u / duty)
            else: k = (u - duty) / (1 - duty); a = -half + 2 * half * s01(0, 1, k); z = .055 * math.sin(math.pi * k) ** 1.3 + 1e-6; pit = -22 * (1 - s01(0, .6, k))
            a *= sgn; b = Rz(a) @ np.array([SIDE[s] * .1, 0, 0]); q[s + 'fx'] = b[0] * SIDE[s]; q[s + 'fy'] = b[1]; q[s + 'fw'] = 7 + a * SIDE[s]; q[s + 'fz'] = z; q[s + 'fp'] = pit; q[s + 'aa'] = 3 + 6 * math.cos(2 * math.pi * u)
        out.append(q)
    return out


def both(**k): return {f'{s}{a}': v for s in 'lr' for a, v in k.items()}
SEAT = .455
SIT = dict(px=0, py=.33, pz=SEAT + .118, rx=-9, sx=16, nx=0, hx=-4, **both(fx=.12, fy=-.035, fw=11, aa=31, ab=9, ae=53, ag=24, at=-66, curl=14))


def clips():
    c = {}
    weight = dict(px=.018, ry=-2.2, sy=2.6, rz=2, sz=-1.5, rfy=-.045, rfw=16, rfx=.105)
    c['idle'] = keyed(6, [(0, weight), (2.6, dict(px=.024, hz=5, nz=2, sx=1.5, laa=4, raa=2)), (4.4, dict(px=.013, hz=-3, nz=-2, sx=0, laa=2, raa=5))], True, breathe(1 / 3, .8)), True, 0
    c['look'] = keyed(5.5, [(0, weight), (.8, dict(nz=22, hz=30, sz=9, hx=2, brow=.3)), (1.9, dict(nz=24, hz=33, sz=10, hx=-5)), (2.8, dict(nz=-20, hz=-28, sz=-12, hx=3, px=.008)), (3.9, dict(nz=-22, hz=-32, sz=-13, hx=-9, brow=.6)), (4.8, dict(nz=0, hz=2, sz=-1.5, hx=0, px=.018, brow=0))], True, breathe(2 / 5.5, .8)), True, 0
    c['walk'] = gait(1.7, .9333, .61, .43, .035, 20, 52, .021, .055, .034, 3.5, 21, 24, 6, 5, .021, .072), True, 1.7
    c['run'] = gait(4.4, .6667, .35, .36, .20, 8, 58, .036, .175, .075, 11, 36, 84, 8, 9, .012, .055, .36), True, 4.4
    c['sprint'] = gait(7.6, .5, .27, .37, .30, 2, 62, .034, .135, .085, 17, 54, 92, 9, 12, .008, .045, .36), True, 7.6
    c['turnL'] = turn(1), True, 0
    c['turnR'] = turn(-1), True, 0
    air = dict(pz=STAND + .02, rx=6, sx=6, lfy=-.16, lfz=.24, lfp=-18, rfy=.14, rfz=.12, rfp=-38, **both(aa=24, ab=34, ae=48, ag=20, curl=30))
    c['jump'] = keyed(.5, [(0, dict(pz=STAND - .05, rx=8, sx=8, **both(aa=-24, ab=14, ae=30, fp=-18))), (.1, dict(pz=STAND + .06, rx=2, sx=0, lfp=-52, rfp=-55, lfz=.012, rfz=.012, **both(aa=48, ab=26, ae=58))), (.5, air)]), False, 0
    c['fall'] = keyed(1.2, [(0, air), (.6, dict(lfy=-.13, lfz=.21, rfz=.15, laa=32, raa=16, lab=40, rab=30, sx=9))], True), True, 0
    c['land'] = keyed(.6, [(0, dict(air, lfy=-.05, rfy=.03, lfz=0, rfz=0, lfp=0, rfp=0, pz=STAND - .05)), (.13, dict(pz=STAND - .2, py=.045, rx=20, sx=18, hx=-12, lfw=12, rfw=12, **both(aa=6, ab=26, ae=40))), (.34, dict(pz=STAND - .07, py=.015, rx=9, sx=7, hx=-4, **both(ab=14, ae=26))), (.6, dict(REST, **weight))]), False, 0
    c['sitDown'] = keyed(1.35, [(0, dict(**weight)), (.3, dict(px=.0, ry=0, sy=0, rz=0, sz=16, nz=18, hz=20, rfy=-.02, lfy=-.02, sx=10)), (.75, dict(pz=.74, py=.2, rx=26, sx=18, sz=4, nz=2, hz=2, hx=-14, **both(aa=26, ab=14, ae=30))), (1.12, dict(SIT, pz=SEAT + .112, rx=4, sx=20, sz=0, nz=0, hz=0)), (1.35, dict(SIT, sz=0, nz=0, hz=0, hx=-4, ry=0, sy=0))]), False, 0
    c['sit'] = keyed(6, [(0, dict(SIT)), (2.2, dict(hz=14, nz=10, hx=-2, sz=3)), (4.2, dict(hz=-12, nz=-8, hx=2, sz=-2, sx=18))], True, breathe(1 / 3, 1)), True, 0
    def speak(q, t): q['jaw'] = float(max(0, .20 + .22 * math.sin(t * 21) * math.sin(t * 5.3 + .4) + .12 * math.sin(t * 13)) * (.35 + .65 * (math.sin(t * 1.9 + .3) > -.55))); q['smile'] = .2 + .12 * math.sin(t * 1.1); breathe(.4, .7)(q, t)
    rest_arm = dict(raa=14, rab=10, rae=72, rag=22, rat=40, rcurl=18, laa=6, lab=9, lae=38, lag=26, lat=20)
    c['talk'] = keyed(6, [(0, dict(weight, **rest_arm)), (.7, dict(raa=30, rae=84, rat=78, rag=4, rcurl=8, hx=3, brow=.5)), (1.3, dict(raa=24, rae=76, rag=-14, rat=84, hz=6, hx=-2)), (2.1, dict(raa=20, rae=88, rag=24, rat=30, rcurl=30, laa=20, lae=80, lag=6, lat=76, brow=0, hz=-4)), (2.9, dict(laa=26, lae=74, lag=-10, lat=80, lcurl=8, raa=26, rae=74, rag=-8, rat=80, rcurl=8, hx=4, brow=.6)), (3.8, dict(laa=8, lae=40, lag=24, lat=24, raa=22, rae=100, rag=30, rat=20, rcurl=44, rpoint=.8, hz=5, hx=-1)), (4.8, dict(raa=30, rae=70, rag=0, rat=74, rcurl=10, rpoint=0, brow=.2, hy=5))], True, speak), True, 0
    phone = dict(raa=24, rab=8, rae=100, rag=30, rat=62, rhb=-6, rcurl=30, rthumb=20, nx=14, hx=17, nz=-4, hz=-6, sx=5, laa=4, lae=20)
    def tap(q, t): q['rthumb'] += 9 * max(0, math.sin(t * 9)) * (math.sin(t * 1.7) > -.3); breathe(1 / 3, .6)(q, t)
    c['phone'] = keyed(6, [(0, dict(weight, **phone)), (2, dict(hx=20, rae=102, px=.012)), (4, dict(hx=14, rae=98, hz=-2, px=.02))], True, tap), True, 0
    # Getting into a seat on the character's left, and out again. `drive` holds the wheel.
    drive = dict(px=.72, py=.10, pz=.66, rx=-14, ry=0, rz=0, sx=14, sy=0, sz=0, nx=2, hx=0, nz=0, hz=0, lfx=.85, rfx=-.58, lfy=-.56, rfy=-.56, lfz=.24, rfz=.24, lfp=24, rfp=24, lfw=4, rfw=4, **both(aa=44, ab=8, ae=54, ag=14, at=-20, curl=48, thumb=26, hb=0))
    c['enter'] = keyed(2.2, [(0, dict(weight)), (.45, dict(px=0, ry=0, sz=24, nz=14, hz=16, laa=30, lab=38, lae=30, lcurl=44, rz=8, rfy=0)), (.8, dict(px=.12, ry=6, lfx=.45, lfz=.42, lfy=-.18, lfp=-10, laa=46, lab=44, sx=16, hx=-4)), (1.15, dict(px=.42, pz=.80, py=.04, ry=10, sy=6, sx=34, hx=4, lfx=.85, lfz=.25, lfy=-.40, lfp=0, sz=6, nz=4, hz=4, raa=20, rab=20, rae=40)), (1.5, dict(px=.68, pz=.68, py=.09, rx=-4, ry=2, sy=0, sx=26, rfx=-.24, rfz=.36, rfy=-.24, rfp=-14, sz=0, rz=0)), (1.85, dict(drive, sx=20)), (2.2, drive)]), False, 0
    c['drive'] = keyed(4, [(0, drive), (1.4, dict(laa=48, raa=39, hz=8, nz=5)), (2.8, dict(laa=40, raa=48, hz=-8, nz=-5))], True, breathe(.5, .8)), True, 0
    c['exit'] = keyed(1.9, [(0, drive), (.35, dict(sz=-14, nz=-16, hz=-18, raa=34, rab=36, rae=36)), (.75, dict(px=.62, pz=.70, py=.07, rx=0, ry=-8, sx=30, rfx=-.10, rfz=.34, rfy=-.26, rfp=-10, laa=20, lab=16)), (1.1, dict(px=.26, pz=.82, py=.02, rfx=.088, rfz=0, rfy=-.02, rfp=0, rfw=9, sx=28, ry=-6, sz=-6, nz=-6, hz=-4)), (1.45, dict(px=0, pz=STAND - .06, py=.0, ry=-1, sx=8, lfx=.38, lfz=.26, lfy=-.12, lfp=-14, rab=14, rae=24)), (1.9, dict(REST, **weight))]), False, 0
    return c


def build_all(rig):
    for name, (poses, loop, move) in clips().items(): write(rig, name, poses, loop, move)
    for k, v in REPORT.items(): print(f'{k:9}', v)
