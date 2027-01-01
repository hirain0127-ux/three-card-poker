"""Shared geometry and shading of the three new hands (小叮噹 v3c template).

Everything here is the same for every theme: the glove outline, which finger a
pixel belongs to, where on the source thumb each finger pixel looks, and how
light or dark the hand is there. The themes only bring their own material.

Inputs: the skin cut-outs (hands cut from the reference video, --cut) for the
relief, the template glove (--template, 小叮噹 v3c) for the outline, and
hand-geometry.json for the finger outlines and axes.
"""
import json
import os

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
Z = 3  # working size: 3 px per picture px; the 2x picture is made from this
HANDS = ('side-right', 'corner-right', 'side-left')
SIZES = {'t': 34, 'i': 30, 'm': 20, 'r': 20, 'p': 22}  # how round each finger is
RELIEF_IN = [0, 5, 20, 32, 42, 50, 58, 68, 80]
RELIEF_OUT = [44, 44, 60, 71, 78, 83, 87.5, 92, 95]
# Lightness percentiles of the white leather the template was lit for.
PC = [8, 20, 35, 50, 65, 80, 92]
WHITE = np.array([75.9, 81.2, 86.3, 88.3, 90.2, 92.3, 94.3])
WHITE_MID = 88.3


def G(a, s):
    return cv2.GaussianBlur(a, (0, 0), s)


def smooth(p, closed=False, n=10):
    """Catmull-Rom curve through the points."""
    p = np.array(p, float)
    N = len(p)
    out = []
    for i in range(N if closed else N - 1):
        a, b, c, d = [p[(i + k) % N] if closed else p[min(max(i + k, 0), N - 1)] for k in (-1, 0, 1, 2)]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed:
        out.append(p[-1])
    return np.array(out)


def resample(P):
    """One point per px along the line, with tangent and normal."""
    P = np.array(P, float)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    q = np.arange(0, s[-1], 1.)
    P = np.c_[np.interp(q, s, P[:, 0]), np.interp(q, s, P[:, 1])]
    t = np.gradient(P, axis=0)
    k = np.ones(17) / 17
    t = np.c_[[np.convolve(np.pad(t[:, i], 8, 'edge'), k, 'valid') for i in (0, 1)]].T
    t /= np.linalg.norm(t, axis=1)[:, None]
    return P, t, np.c_[-t[:, 1], t[:, 0]]


def half_widths(P, N, mask, z, most):
    """Distance from the axis to the edge of the finger, each side."""
    E = []
    for p, n in zip(P, N):
        e = []
        for sg in (-1, 1):
            d = 0.
            while d < most:
                q = p + n * sg * (d + .5)
                x, y = int(q[0] * z), int(q[1] * z)
                if not (0 <= x < mask.shape[1] and 0 <= y < mask.shape[0]) or not mask[y, x]:
                    break
                d += .5
            e.append(max(d, 2.))
        E.append(e)
    E = np.array(E)
    k = np.ones(13) / 13
    return np.c_[[np.convolve(np.pad(E[:, i], 6, 'edge'), k, 'valid') for i in (0, 1)]].T


def smoothstep(v):
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


def alpha(path):
    return np.array(Image.open(path).convert('RGBA'))[..., 3].astype(np.float32) / 255


def geometry():
    return json.load(open(os.path.join(HERE, 'hand-geometry.json')))


def fade_start(front):
    """Where the thumb layer starts to fade into the back layer (skin cut)."""
    e = cv2.erode((front > .02).astype(np.uint8), np.ones((9, 9)))
    xs = np.where(((front < .985) & (e > 0)).sum(0) > 6)[0]
    return int(xs[xs > front.shape[1] * .3].min())


def _spread(L, V):
    """Fill the pixels where V is 0 from their lit neighbours."""
    out = L.copy()
    fill = ok = None
    for s in (3, 8, 20, 60):
        q = G(V, s)
        v = G(L * V, s) / np.maximum(q, 1e-5)
        fill = v if fill is None else np.where(ok, fill, v)
        ok = q > .05 if ok is None else ok | (q > .05)
    out[V < .5] = fill[V < .5]
    return out


def light_hand(k, geo, cut, A, thumb=None, scale=None):
    """Shade the hand as plain white leather and map its fingers.

    thumb: the thumb layer's alpha when the hand *behind* the thumb is wanted.
    """
    g = geo[k]
    w, h = g['size']
    files = [k] if k == 'side-left' else [k + '-front', k + '-back']
    I = [np.array(Image.open(os.path.join(cut, f + '.png')).convert('RGBA')) for f in files]
    behind = thumb is not None
    rgb = I[1 if behind else 0][..., :3].copy()
    if behind:
        rgb[I[1][..., 3] == 0] = 90
    elif len(I) == 2:
        u = I[0][..., 3] == 0
        rgb[u] = I[1][..., :3][u]
    poly = lambda p, z=1: cv2.fillPoly(np.zeros((h * z, w * z), np.uint8), [np.int32(np.array(p) * z)], 1)
    L = cv2.cvtColor((rgb / 255.).astype(np.float32), cv2.COLOR_RGB2LAB)[..., 0]
    nails = np.zeros((h, w), np.uint8)
    for p in g['nails']:
        nails |= poly(p)
    nails = cv2.dilate(nails, np.ones((9, 9)))
    if behind:
        nails |= cv2.dilate((thumb > .02).astype(np.uint8), np.ones((5, 5)))
        nails |= cv2.dilate((I[1][..., 3] < 250).astype(np.uint8), np.ones((9, 9)))
    V = (A > .6).astype(np.float32) * (1 - nails)
    L0 = cv2.cvtColor((np.where(I[0][..., 3:] > 0, I[0], I[-1])[..., :3] / 255.).astype(np.float32), cv2.COLOR_RGB2LAB)[..., 0]
    skin = np.maximum(I[0][..., 3], I[-1][..., 3]) > 150
    L = _spread(L, V) + 58 - np.median(L0[skin])
    Lm = cv2.medianBlur(L, 5)
    base = Lm
    for _ in range(4):
        base = cv2.bilateralFilter(base, 13, 9, 6)
    folds = np.clip((G(Lm, 1.1) - G(Lm, 6)) * (1 - G(nails.astype(np.float32), 2)), -14, 4)
    up = lambda a: cv2.resize(a, (w * Z, h * Z), interpolation=cv2.INTER_CUBIC)
    B, Md = up(base), up(folds)
    H, W = h * Z, w * Z
    Y = np.interp(B, RELIEF_IN, RELIEF_OUT).astype(np.float32) + Md * np.interp(B, [15, 40, 60], [.5, 1.0, 1.15]).astype(np.float32)
    al = (up(A) > .5).astype(np.uint8)

    seg = {}
    for n, kind, p in g['segments']:
        if behind and n == 't':
            continue
        m = poly(smooth(p, True, 6) if kind == 'smooth' else p, Z)
        if kind != 'smooth':
            m = (G(m.astype(np.float32), 3) > .5).astype(np.uint8)
        if behind and n in g['extend']:
            m = m | poly(smooth(g['extend'][n], True, 6), Z)
        seg[n] = m & al
    order = list(seg)
    for i, n in enumerate(order):
        for q in order[i + 1:]:
            seg[n] = seg[n] & (1 - seg[q])
    fingers = np.zeros((H, W), np.uint8)
    for m in seg.values():
        fingers |= m
    # Deep photo shadows turn into grey blocks on a light glove: flatten and relight.
    for n, target in g['lift'].items():
        if n in seg and seg[n].any():
            mk = G(seg[n].astype(np.float32), 2.5)
            q = seg[n] > 0
            ba = G(Y * q, 6) / np.maximum(G(q.astype(np.float32), 6), 1e-3)
            Y = Y * (1 - mk) + (target + (ba - np.median(Y[q])) * .18 + np.clip(Md, -8, 3) * .5) * mk
    if behind:
        Y = Y - 11 * np.roll(G(up(thumb).clip(0, 1), 7 * Z), 5 * Z, 0)
    palm = al & (1 - fingers)
    add = np.zeros((H, W), np.float32)

    def puff(reg, own, rad, amt):
        q = 60
        d = cv2.distanceTransform(cv2.copyMakeBorder(reg, q, q, q, q, cv2.BORDER_REPLICATE), 2, 5)[q:-q, q:-q]
        ht = np.sqrt(1 - (1 - np.clip(d / (rad * Z), 0, 1)) ** 2)
        hs = G(ht, 2.5 * Z)
        gx, gy = cv2.Sobel(hs, 5, 1, 0) * rad * Z / 8, cv2.Sobel(hs, 5, 0, 1) * rad * Z / 8
        s = np.clip(gx * -.45 + gy * -.89, -1, 1)
        add[own > 0] += ((-amt * (1 - ht) * 1.1) + (-s * amt * .55))[own > 0]

    for n in order:
        puff(seg[n] | palm, seg[n], SIZES[n], 17)
    puff(al, palm, 58, 24)
    Y = Y + G(add, 1.2)
    inside = (al > 0) & (cv2.erode(al, np.ones((9, 9))) > 0)
    if scale is None:
        scale = np.percentile(Y[inside], PC)
    Y = np.interp(Y, np.r_[0, scale, 100], np.r_[0, WHITE, 99]).astype(np.float32)
    am = al.astype(np.float32)
    blur = lambda s: G(Y * am, s * Z) / np.maximum(G(am, s * Z), 1e-3)
    lo, broad, fine = blur(6), blur(15), blur(2)
    pw = G(palm.astype(np.float32), 5 * Z) if not behind else 0 * am
    hi = fine - lo
    lo = lo * (1 - .65 * pw) + broad * .65 * pw
    Y = np.where(al > 0, lo + np.where(hi < 0, hi * .95, hi * .45) * (1 - .55 * pw) + np.clip(Y - fine, -7, 1) * .35 * (1 - .8 * pw), Y).astype(np.float32)

    lo = G(Y, 4 * Z)
    maps = {}
    for n in order:
        if n not in g['axes']:
            continue
        band, flip = g['band_at'][n]
        P, tn, N = resample(g['axes'][n])
        E = half_widths(P, N, seg[n], Z, 60)
        ys, xs = np.where(cv2.dilate(seg[n], np.ones((3, 3))) > 0)
        q = np.c_[xs, ys] / Z
        ix = np.zeros(len(q), int)
        for a in range(0, len(q), 20000):
            ix[a:a + 20000] = ((q[a:a + 20000, None] - P[None, ::2]) ** 2).sum(2).argmin(1) * 2
        ix = np.minimum(ix, len(P) - 1)
        d = q - P[ix]
        along = ix + (d * tn[ix]).sum(1)
        off = (d * N[ix]).sum(1)
        e = np.where(off < 0, np.interp(along, np.arange(len(P)), E[:, 0]), np.interp(along, np.arange(len(P)), E[:, 1]))
        across = np.clip(off / np.maximum(e, 3), -.97, .97) * (-1 if flip else 1)
        a, b = g['thumb_fade'] if n == 't' else ((70, 130) if n in 'mr' and k != 'side-left' else (150, 215))
        weight = 1 - smoothstep((along - a) / (b - a))
        if k == 'side-left' and n == 'i':
            weight = 1 - np.clip((along - 150) / 140, 0, 1)
        if k == 'side-left' and n == 'm':
            weight = weight * 0
        gain = .75 if n in 'mrp' else .5 if behind else .22
        light = np.clip(1 + np.clip(lo[ys, xs] - WHITE_MID, -26, 2) * gain / WHITE_MID, .6, 1.03)
        soft = G(seg[n].astype(np.float32), .8)[ys, xs]
        maps[n] = dict(ys=ys, xs=xs, along=along, across=across, weight=(weight * soft).astype(np.float32), light=light.astype(np.float32), band=band)
    return dict(alpha=al, shade=Y, palm=palm, fingers=fingers, maps=maps, scale=scale)


def crease_map(k, geo, shape):
    """How much darker/lighter the glove is along the lines where one part of
    the hand lies in front of another (2x picture size, in L of white leather)."""
    h, w = shape
    out = np.zeros((h, w), np.float32)
    yy, xx = np.mgrid[:h, :w].astype(np.float32) / 2
    for c_ in geo[k]['creases']:
        q = np.array(c_['line'], float)
        t = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        u = np.arange(0, t[-1], .5)
        kz = np.hanning(45)
        kz /= kz.sum()
        c = np.c_[[np.convolve(np.pad(np.interp(u, t, q[:, i]), 22, 'reflect', reflect_type='odd'), kz, 'valid') for i in (0, 1)]].T
        n = np.gradient(c, axis=0)
        n /= np.linalg.norm(n, axis=1)[:, None]
        x0, y0 = np.maximum(((c.min(0) - 40) * 2).astype(int), 0)
        x1, y1 = ((c.max(0) + 40) * 2).astype(int)
        sl = (slice(y0, y1), slice(x0, x1))
        X, Y = xx[sl], yy[sl]
        best = np.full(X.shape, 1e9, np.float32)
        ix = np.zeros(X.shape, int)
        for i in range(0, len(c), 2):
            d = (X - c[i, 0]) ** 2 + (Y - c[i, 1]) ** 2
            m = d < best
            best[m] = d[m]
            ix[m] = i
        d = np.sqrt(best)
        bx, by = c_['behind']
        side = np.sign(n[ix, 0] * (Y - c[ix, 1]) - n[ix, 1] * (X - c[ix, 0]))
        j = ((c - np.array([bx, by])) ** 2).sum(1).argmin()
        behind = side * np.sign(n[j, 0] * (by - c[j, 1]) - n[j, 1] * (bx - c[j, 0])) > 0
        past = np.abs((X - c[ix, 0]) * n[ix, 0] + (Y - c[ix, 1]) * n[ix, 1])
        f0, f1 = c_['fade']
        fa = np.clip((u[ix] + 1) / f0, 0, 1) * np.clip((t[-1] - u[ix] + 1) / f1, 0, 1) * np.exp(-np.clip(past - 1, 0, None) / 2.)
        v = np.where(behind, -(30 * np.exp(-(d / 1.1) ** 2) + 24 * np.exp(-d / 5.5) + 7 * np.exp(-d / 16)),
                     -(24 * np.exp(-(d / .9) ** 2) + 9 * np.exp(-d / 3.2)) + 5 * np.exp(-((d - 6) / 2.6) ** 2)) * c_['strength'] * fa
        out[sl] = np.where(np.abs(v) > np.abs(out[sl]), v, out[sl])
    return out


def contact_map(thumb2x, x0):
    """Shadow the thumb drops on the fingers right behind it (2x size)."""
    out = cv2.distanceTransform((thumb2x < .5).astype(np.uint8), 2, 5) / 2
    inn = cv2.distanceTransform((thumb2x >= .5).astype(np.uint8), 2, 5) / 2
    x = np.arange(thumb2x.shape[1])[None] / 2
    return -(20 * np.exp(-(out / 1.6) ** 2) + 14 * np.exp(-out / 5)) * smoothstep((x0 - 8 - x) / 45) * np.exp(-inn / 1.5)


def prepare(k, cut, template):
    """All shared maps of one hand."""
    geo = geometry()
    w, h = geo[k]['size']
    up = lambda a: np.clip(cv2.resize(a, (w * 2, h * 2), interpolation=cv2.INTER_CUBIC), 0, 1)
    if k == 'side-left':
        a = alpha(os.path.join(template, k + '.webp'))
        return dict(whole=light_hand(k, geo, cut, a), crease=crease_map(k, geo, (h * 2, w * 2)), alpha={k: a})
    f = alpha(os.path.join(template, k + '-front.webp'))
    a = alpha(os.path.join(template, k + '-back.webp'))
    x0 = fade_start(alpha(os.path.join(cut, k + '-front.png')))
    whole = light_hand(k, geo, cut, np.maximum(f, a))
    back = light_hand(k, geo, cut, a, f, whole['scale'])
    blend = smoothstep((np.arange(w * 2)[None] / 2 - (x0 - 38)) / 30) * np.ones((h * 2, 1))
    fu = cv2.resize(back['fingers'].astype(np.float32), (w * 2, h * 2), interpolation=cv2.INTER_AREA)
    blend = (blend * (1 - fu * (up(f) < .5))).astype(np.float32)
    return dict(whole=whole, back=back, blend=blend, crease=crease_map(k, geo, (h * 2, w * 2)) + contact_map(up(f), x0), alpha={k + '-front': f, k + '-back': a})
