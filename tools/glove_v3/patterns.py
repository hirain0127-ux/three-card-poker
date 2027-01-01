"""Draw what runs over a whole glove (straps, webbing, armour) to fit the new hands.

Nothing is stretched: a strap or an armour plate keeps the original's own surface and is
laid along a path; webbing is drawn as unbroken lines at the original's spacing.
Paths are in picture pixels of each hand; lengths of the originals in theirs.
"""
import cv2
import numpy as np

from hand_geometry import G, Z, resample, smooth, smoothstep
from old_poses import to_lab


def scale_lab(lab, f):
    return lab * np.asarray(f, np.float32)[..., None]

K = {'side-right': 428.5714 / 273, 'corner-right': 428.5714 / 255.6, 'side-left': 428.5714 / 273}


def along_path(shape, path):
    """Per pixel: distance along the path, across it (right-hand side positive), and past its ends."""
    P, T, N = [np.asarray(v, np.float32) for v in resample(smooth(path))]
    H, W = shape
    h, w = H // Z + 2, W // Z + 2
    yy, xx = np.mgrid[:h, :w].astype(np.float32)
    q = np.stack([xx.ravel(), yy.ravel()], 1)
    far = 200  # nearest point: a quick guess first, then the best of its neighbours
    at = np.round(P).astype(int) + far
    ok = (at >= 0).all(1) & (at[:, 0] < w + 2 * far) & (at[:, 1] < h + 2 * far)
    free = np.ones((h + 2 * far, w + 2 * far), np.uint8)
    free[at[ok, 1], at[ok, 0]] = 0
    _, lb = cv2.distanceTransformWithLabels(free, 2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    lut = np.zeros(lb.max() + 1, np.int32)
    lut[lb[at[ok, 1], at[ok, 0]]] = np.where(ok)[0]
    i = lut[lb[far:-far, far:-far]].ravel()
    near = np.clip(i[:, None] + np.arange(-12, 13), 0, len(P) - 1)
    i = near[np.arange(len(i)), ((P[near] - q[:, None]) ** 2).sum(2).argmin(1)]
    d = q - P[i]
    t = (d * T[i]).sum(1)
    a = (d * N[i]).sum(1)
    end = np.where((i == 0) | (i == len(P) - 1), np.abs(t), 0)
    s = i + np.clip(t, -1, 1)
    Y, X = np.mgrid[:H, :W].astype(np.float32) / Z
    up = lambda v: cv2.remap(v.reshape(h, w).astype(np.float32), X, Y, cv2.INTER_LINEAR)
    return up(G(s.reshape(h, w).astype(np.float32), 1)), up(a), up(end), len(P) - 1


def strip(lab, path, half):
    """A straight piece of the original: rows across, columns along its path."""
    P, _, N = resample(smooth(path))
    P, N = np.asarray(P, np.float32), np.asarray(N, np.float32)
    a = np.arange(-half, half + .01, .5, np.float32)[:, None]
    return cv2.remap(lab, P[:, 0] + N[:, 0] * a, P[:, 1] + N[:, 1] * a, cv2.INTER_CUBIC)


def lay(lab, tex, path, half, k, start=0., light=None, edge=.9, shadow=.45, mask=None, mirror=False):
    """Lay a strip along a path, half px to each side, with its own shadow beneath."""
    s, a, t, n = along_path(lab.shape[:2], path)
    f = a / half
    cover = np.clip((1 - np.abs(f)) * half / edge + .5, 0, 1) * (t < 1.5)
    if mask is not None:
        cover = cover * mask
    L = tex.shape[1] - 4
    u = np.abs((s * k + start) % (2 * L) - L) + 1.5
    v = (np.clip(-f if mirror else f, -1, 1) + 1) / 2 * (tex.shape[0] - 1)
    c = cv2.remap(tex, u.astype(np.float32), v.astype(np.float32), cv2.INTER_CUBIC)
    if light is not None:
        c = c * light[..., None]
    drop = np.clip(G(np.roll(cover, (4, 3), (0, 1)), 5) * 1.2, 0, 1) * (1 - cover) * shadow
    if mask is not None:
        drop = drop * mask
    lab = lab * (1 - drop[..., None])
    return lab * (1 - cover[..., None]) + c * cover[..., None]


def stroke(shape, lines, width):
    """Coverage of smooth lines, width in picture pixels."""
    m = np.zeros(shape, np.uint8)
    for p in lines:
        cv2.polylines(m, [np.int32(np.round(np.asarray(p) * Z * 16))], False, 255, max(1, int(round(width * Z))), cv2.LINE_AA, 4)
    return G(m.astype(np.float32) / 255, .8)


def cord(lab, m, dark, rim, light):
    """A raised black cord: dark core, lit from the upper left, soft shadow beside it."""
    b = G(m, 1.6)
    gy, gx = np.gradient(b)
    lit = np.clip((gx + gy) * 5, 0, 1) * m
    halo = np.clip(G(m, 4) * 1.5, 0, 1) * (1 - m) * .5
    lab = lab * (1 - halo[..., None])
    core = np.stack([(dark + rim * lit) * light, np.zeros_like(m), np.zeros_like(m) - .5], -1)
    return lab * (1 - m[..., None]) + core * m[..., None]


def finger_lines(axis, half, at, upto):
    """Lines along a finger: [[points] for each across position]."""
    P, _, N = resample(axis)
    P, N = np.asarray(P, float)[:upto], np.asarray(N, float)[:upto]
    tip = smoothstep(np.arange(len(P)) / 26.) ** .6
    return [P + N * (a * half * tip)[:, None] for a in at]


def rings(lines, stations, bow):
    """Cross threads between neighbouring lines, bowed towards the fingertip."""
    out = []
    for A, B, sa, sb in zip(lines[:-1], lines[1:], stations[:-1], stations[1:]):
        for i, j in zip(sa, sb):
            p, q = A[int(min(i, len(A) - 1))], B[int(min(j, len(B) - 1))]
            ta = A[int(max(min(i, len(A) - 1) - 6, 0))] - p
            tb = B[int(max(min(j, len(B) - 1) - 6, 0))] - q
            d = ta / max(np.hypot(*ta), 1e-3) + tb / max(np.hypot(*tb), 1e-3)
            d = d / max(np.hypot(*d), 1e-3) * np.hypot(*(p - q)) * bow
            u = np.linspace(0, 1, 24)[:, None]
            out.append(p * (1 - u) + q * u + d * 4 * u * (1 - u))
    return out


# --- 蜘蛛人 ---------------------------------------------------------------
# Every palm line: (finger, which of its lines, points on to the wrist).
WEB = {
    'side-right': dict(step=31, half=dict(i=31, t=33, m=20, r=24, p=24), upto=dict(i=190, t=262, m=150, r=150, p=135),
                       palm=[('i', 0, [(345, 50), (430, 55), (515, 100)]), ('i', 1, [(350, 102), (440, 112), (528, 142)]),
                             ('t', 0, [(350, 162), (440, 174), (530, 192)]), ('t', 1, [(350, 215), (440, 231), (530, 246)])],
                       reach=('r', 80), seam=[(250, 335), (249, 285), (262, 249), (310, 257), (350, 267), (440, 287), (530, 300)], side=1),
    'corner-right': dict(step=29, half=dict(i=31, t=35, m=22, r=20, p=26), upto=dict(i=235, t=268, m=160, r=150, p=195),
                         palm=[('i', 0, [(385, 55), (440, 82), (488, 122)]), ('i', 1, [(380, 104), (445, 135), (512, 175)]),
                               ('t', 0, [(365, 172), (445, 199), (522, 226)]), ('t', 1, [(350, 235), (440, 258), (522, 270)])],
                         reach=('p', 90), seam=[(238, 380), (240, 300), (256, 266), (300, 276), (370, 298), (440, 308), (522, 312)], side=1),
    'side-left': dict(step=31, half=dict(i=31, t=33, m=26), upto=dict(i=300, t=225, m=180),
                      palm=[('m', 1, [(270, 62), (180, 78), (105, 125)]),
                            ('i', 1, [(265, 138), (160, 162), (55, 205)]), ('i', 0, [(260, 200), (150, 226), (38, 262)]),
                            (None, [(350, 262), (250, 276), (140, 292), (28, 310)]),
                            ('t', 1, [(330, 378), (240, 366), (150, 362), (30, 358)]), ('t', 0, [(330, 428), (240, 425), (150, 420), (38, 408)])],
                      seam=[(640, 424), (560, 441), (480, 449), (400, 453), (320, 457), (240, 466), (160, 470), (90, 462), (45, 448)], side=-1),
}


def web(k, lab, hand, geo, light, blue):
    spec, g = WEB[k], geo[k]
    H, W = lab.shape[:2]
    at = (-.5, .5)
    own = {}
    taken = np.zeros((H, W), np.float32)
    for n, m in hand['maps'].items():
        w = np.zeros((H, W), np.float32)
        w[m['ys'], m['xs']] = m['weight']
        own[n] = np.clip((w - .5) * 8 + .5, 0, 1)
    if blue is not None:
        s, a, _, _ = along_path((H, W), spec['seam'])
        side = np.clip(a * spec['side'] * Z + .5, 0, 1)
        for n in own:
            if k != 'side-left':
                side = side * (1 - own[n])
        lab = lab * (1 - side[..., None]) + blue * side[..., None]
    else:
        side = np.zeros((H, W), np.float32)
    fingers = {n: finger_lines(g['axes'][n], spec['half'][n], at, spec['upto'][n]) for n in g['axes'] if n in spec['half']}
    thin, thick = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
    open_ = {n: np.clip(1 - sum(own[q] for q in own if q != n), 0, 1) for n in fingers}
    step = spec['step']
    palm, count = [], []
    for item in spec['palm']:
        if item[0] is None:
            palm.append((None, np.asarray(resample(smooth(item[1]))[0], float), 0))
            continue
        n, j, more = item
        f = fingers[n][j]
        join = np.r_[f[:-24][::6], np.array(more, float)]
        line = np.asarray(resample(smooth(join.tolist()))[0], float)
        palm.append((n, line, len(f)))
    lengths = [len(l) - s for _, l, s in palm]
    N = int(round(np.median(lengths) / (step * 1.25)))
    stations = []
    for (n, l, s), q in zip(palm, lengths):
        on_finger = np.arange(s - step * .5, 14, -step)[::-1] if n else np.array([])
        stations.append((on_finger, s + (np.arange(N) + .5) * q / N))
    for (n, l, s) in palm:
        keep = open_[n] if n else np.clip(1 - sum(own.values()), 0, 1)
        thick = np.maximum(thick, stroke((H, W), [l], 3.3) * keep)
    for (a, b, sa, sb) in zip(palm[:-1], palm[1:], stations[:-1], stations[1:]):
        keep = np.minimum(open_.get(a[0], 1 - sum(own.values())), open_.get(b[0], 1 - sum(own.values())))
        thin = np.maximum(thin, stroke((H, W), rings([a[1], b[1]], [sa[1], sb[1]], .17), 2.3) * np.clip(keep, 0, 1))
        if a[0] and a[0] == b[0]:
            thin = np.maximum(thin, stroke((H, W), rings([a[1], b[1]], [sa[0], sb[0]], .17), 2.3) * open_[a[0]])
    low = np.asarray(resample(smooth(spec['seam']))[0], float)
    for n, f in fingers.items():
        edge = finger_lines(g['axes'][n], spec['half'][n], (-1.5, 1.5), spec['upto'][n])
        st = np.arange(len(f[0]) - step * .5, 14, -step)[::-1]
        sides = [edge[0], *f, edge[1]] if n not in {p[0] for p in palm} else None
        if sides:
            keep = own[n]
            if spec.get('reach', ('',))[0] == n:  # the back of its root, as far as the palm's last line
                d = np.diff(np.asarray(g['axes'][n], float)[-2:], axis=0)[0]
                P = np.r_[resample(g['axes'][n])[0], g['axes'][n][-1] + d / np.hypot(*d) * np.arange(1, spec['reach'][1])[:, None]]
                sides = finger_lines(P.tolist(), spec['half'][n], (-1.5, *at, 1.5), len(P))
                f, st = sides[1:3], np.arange(14, len(P) - 4, step)
                keep = open_[n] * np.clip(along_path((H, W), palm[-1][1][::8].tolist())[1] * Z, 0, 1)
            thick = np.maximum(thick, stroke((H, W), f, 3.3) * keep)
            thin = np.maximum(thin, stroke((H, W), rings(sides, [st] * 4, .17), 2.3) * keep)
        else:
            keep = open_[n]
            for e, q in ((edge[0], f[0]), (edge[1], f[1])):
                thin = np.maximum(thin, stroke((H, W), rings([e, q], [st, st], .17), 2.3) * keep)
    # threads that leave over the top edge of the hand, and down to the seam
    first, last = palm[0], palm[-1]
    up = first[1] + (first[1] - palm[1][1][np.linspace(0, len(palm[1][1]) - 1, len(first[1])).astype(int)])
    thin = np.maximum(thin, stroke((H, W), rings([up, first[1]], [stations[0][1]] * 2, .17), 2.3) * open_.get(first[0]))
    near = [np.hypot(*(low - last[1][int(min(i, len(last[1]) - 1))]).T).argmin() for i in stations[-1][1]]
    thin = np.maximum(thin, stroke((H, W), rings([last[1], low], [stations[-1][1], near], .12), 2.3) * open_[last[0]])
    red = 1 - side
    m = np.maximum(thin, thick) * red
    lab = cord(lab, m, 7, 34, light)
    if blue is not None:
        rim = stroke((H, W), [low], 3.8)
        if k != 'side-left':
            rim = rim * np.clip(1 - sum(own.values()), 0, 1)
        lab = cord(lab, rim, 6, 40, light)
    return lab


# --- 忍者龜 ---------------------------------------------------------------
def on_back(pts, s=.78):
    """往右咪's left hand -> the shared left hand, same place on the back."""
    return [(352 + s * ((x - 225) * .189 - (y - 775) * .982), 262 + s * ((x - 225) * .982 + (y - 775) * .189)) for x, y in pts]


STRAP_HALF = {'side-right': 23, 'corner-right': 23, 'side-left': 26}
STRAPS_SLIDE = [[(222, 770), (150, 820), (95, 890), (62, 985), (40, 1180)], [(215, 770), (255, 880), (310, 985), (380, 1110), (480, 1300)],
                                       [(640, 765), (470, 862), (380, 912), (270, 968), (140, 1030), (20, 1085)], [(-260, 870), (-100, 935), (60, 1005), (180, 1052), (310, 1105), (540, 1195)]]  # as 往右咪 wears them
STRAPS = {
    'side-right': [[(262, 73), (335, 135), (415, 205), (500, 290), (545, 340)], [(560, 95), (470, 165), (385, 225), (300, 272), (225, 300)], [(300, -10), (272, 70), (248, 150), (228, 225), (200, 300), (185, 350)]],
    'corner-right': [[(312, 54), (375, 150), (430, 225), (490, 310), (520, 360)], [(545, 170), (460, 225), (370, 275), (290, 318), (225, 345)], [(345, -15), (315, 70), (280, 145), (238, 215), (195, 285), (180, 320)]],
    'side-left': [on_back(p) for p in STRAPS_SLIDE],
}


def straps(k, lab, hand, tex, light):
    al = np.clip(G(hand['alpha'].astype(np.float32), 1), 0, 1)
    for i, p in enumerate(STRAPS[k]):
        lab = lay(lab, tex, p, STRAP_HALF[k], 24 / STRAP_HALF[k], start=i * 70, light=light, mask=np.where(al > 0, 1., 0.).astype(np.float32), mirror=i % 2)
    return lab


# --- 鋼鐵人 ---------------------------------------------------------------
# Armour plates, back to front: (path, half width, piece of the original, start).
PLATES = {
    'side-right': [([(170, 330), (290, 335), (420, 345), (560, 350)], 130, .58), ([(200, 92), (300, 66), (420, 62), (560, 100)], 78, .64), ([(190, 184), (290, 190), (420, 203), (560, 225)], 66, .7)],
    'corner-right': [([(150, 330), (260, 335), (400, 345), (560, 350)], 120, .56), ([(250, 50), (340, 62), (440, 105), (540, 190)], 78, .64), ([(215, 172), (300, 212), (410, 242), (560, 262)], 62, .7)],
    'side-left': [([(545, 50), (330, 90), (180, 120)], 130, .5), ([(545, 8), (420, 20), (330, 40), (240, 60), (120, 120)], 52, .58), ([(545, 112), (470, 125), (380, 145), (290, 165), (185, 190)], 50, .68)],
}
JOINTS = {
    'side-right': [[(305, -5), (322, 60), (322, 121)], [(322, 121), (338, 185), (330, 255)], [(405, -5), (425, 65), (420, 137)], [(420, 137), (440, 205), (430, 270)], [(330, 255), (345, 330), (395, 430)], [(430, 270), (440, 350), (470, 480)]],
    'corner-right': [[(378, 5), (372, 70), (345, 128)], [(345, 155), (352, 220), (325, 285)], [(462, 60), (445, 120), (420, 172)], [(425, 190), (437, 245), (418, 306)], [(325, 285), (318, 340), (330, 400)], [(418, 306), (425, 350), (450, 400)]],
    'side-left': [[(395, 95), (380, 145), (392, 195)], [(290, 112), (278, 165), (292, 215)], [(350, -5), (338, 45), (345, 92)]],
}


def armour(k, lab, hand, tex, light, only=None):
    H, W = lab.shape[:2]
    al = (hand['alpha'] > 0).astype(np.float32)
    light = G(light * al, 14) / np.maximum(G(al, 14), 1e-3)  # metal has no creases of its own
    g = np.zeros((H, W), np.float32)
    for i, (p, half, tone) in enumerate(PLATES[k]):
        m = None if only is None else only
        lab = lay(lab, tex * np.float32([tone, .25 + .75 * tone, .25 + .75 * tone]), p, half, K[k] * .6, start=40 + 60 * i, light=light, edge=.6, shadow=.35, mask=m, mirror=i == 1)
        _, a, t, _ = along_path((H, W), p)
        on = ((np.abs(a) < half) & (t < 1.5)) * (1 if only is None else only)
        lab = scale_lab(lab, 1 - on * (.4 * smoothstep(np.abs(a) / half) ** 1.3 - .12))  # falls off to both edges, as the original's plates do
        g = g * (1 - ((np.abs(a) < half) & (t < 1.5)))  # a plate hides the edges beneath it
        if i:
            P, _, N = resample(smooth(p))
            g = np.maximum(g, stroke((H, W), [np.asarray(P) + np.asarray(N) * half * e for e in (-1, 1)], 1.7))
    g = np.maximum(g, stroke((H, W), [np.asarray(resample(smooth(p))[0]) for p in JOINTS[k]], 1.7))
    hi = np.clip(np.roll(g, (3, 3), (0, 1)) - g, 0, 1)
    if only is not None:
        rim = np.clip(only * (1 - only) * 5, 0, 1)
        g, hi = np.maximum(g * only, rim), hi * only
    lab = lab * (1 - .92 * g[..., None])
    return lab + np.float32([26, 14, 9]) * (hi * light * .8)[..., None]
