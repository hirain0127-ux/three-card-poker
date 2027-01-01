"""往右咪 and 橫咪: the original shape, one material.

The originals are only read. The pose that does not lead takes the lead's
colour and finger cap; 往右咪 gets its wrist from 橫咪's own cuff and sleeve so
it no longer ends in a flat cut.
"""
import os

import cv2
import numpy as np
from PIL import Image

from hand_geometry import G, half_widths, resample, smooth, smoothstep
from themes import THEMES

TALL = 1640  # height of the slide picture with its sleeve
# Thumbs of the originals: axis from the tip, which side is free, px to the band.
THUMBS = {
    'slide-left': dict(pose='slide', axis=[(443, 438), (434, 500), (419, 560), (402, 620), (387, 690), (370, 760), (354, 840)], inner=None, band=118),
    'slide-right': dict(pose='slide', axis=[(528, 193), (546, 240), (576, 308), (618, 378), (660, 440), (700, 505)], inner=(0, 63), band=119.5),
    'landscape-left': dict(pose='landscape', axis=[(112, 359), (132, 410), (166, 478), (208, 535), (255, 592), (300, 660)], inner=(1, 60), band=114),
    'landscape-right': dict(pose='landscape', axis=[(513, 221), (528, 285), (541, 350), (560, 420), (580, 480)], inner=(0, 66), band=117.5),
}
SCALE = {'slide': 1., 'landscape': 1.139}  # size of each picture in the game
# Outline of the thumbs where they lie over another finger.
THUMB_OVER = {'slide-right': [(455, 212), (488, 212), (499, 201), (513, 194), (530, 191), (549, 196), (570, 212), (593, 237), (619, 269),
                              (649, 301), (705, 366), (720, 384), (720, 560), (560, 560), (455, 330)],
              'landscape-right': [(440, 190), (520, 200), (546, 228), (563, 249), (581, 281), (598, 316), (607, 339), (627, 397), (650, 440), (680, 520), (440, 520)],
              'landscape-left': [(50, 330), (62, 385), (66, 406), (81, 458), (104, 513), (150, 579), (200, 640), (420, 700), (420, 330)]}
# The same bit of bare glove in both originals, to compare their colour.
BARE = {'slide': [(395, 600), (425, 620), (412, 720), (430, 850), (400, 1000), (330, 1000), (330, 800), (350, 700)],
        'landscape': [(200, 540), (235, 520), (330, 620), (400, 760), (440, 900), (330, 940), (290, 800), (215, 620)]}
BARE_THUMB = {'slide': [(375, 600), (440, 615), (420, 740), (360, 740)], 'landscape': [(178, 505), (222, 488), (275, 555), (232, 588)]}


def to_lab(rgb):
    return cv2.cvtColor((np.clip(rgb[..., :3], 0, 255) / 255.).astype(np.float32), cv2.COLOR_RGB2LAB)


def to_rgb(lab):
    return np.clip(cv2.cvtColor(lab.astype(np.float32), cv2.COLOR_LAB2RGB), 0, 1) * 255


def area(shape, pts):
    return cv2.fillPoly(np.zeros(shape, np.uint8), [np.int32(pts)], 1) > 0


def body_weight(L, body):
    """1 where the glove has its plain colour, 0 on caps, lines and emblems."""
    c = np.hypot(body[1], body[2])
    if body[0] < 25 and c < 12:  # near black: anything neither bright nor coloured
        return np.clip((50 - L[..., 0]) / 12, 0, 1) * np.clip((26 - np.hypot(L[..., 1], L[..., 2])) / 8, 0, 1)
    if c < 12:
        return np.clip(1 - (np.hypot(L[..., 1], L[..., 2]) - 9) / 10, 0, 1) * np.clip((L[..., 0] - 35) / 20, 0, 1)
    hue = np.cos(np.arctan2(L[..., 2], L[..., 1]) - np.arctan2(body[2], body[1]))
    return np.clip((hue - .9) / .06, 0, 1) * np.clip((np.hypot(L[..., 1], L[..., 2]) - c * .2) / (c * .2), 0, 1)


class Thumb:
    """A source thumb unrolled: look(along, across) gives its colour (Lab).

    along is px from the tip at game size, across runs -1..1 over the width.
    """

    def __init__(self, rgba, which):
        t = THUMBS[which]
        k = SCALE[t['pose']]
        a = rgba.astype(np.float32)
        solid = (a[..., 3] > 200).astype(np.uint8)
        core = cv2.erode(solid, np.ones((3, 3)))
        L = to_lab(a)
        _, lb = cv2.distanceTransformWithLabels(1 - core, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.where(core > 0)
        lut = np.zeros(lb.max() + 1, np.int64)
        lut[lb[core > 0]] = np.arange(len(ys))
        q = lut[lb]
        self.L = L[ys[q], xs[q]].astype(np.float32)
        self.P, _, self.N, self.E = thumb_frame(solid, which)
        self.k, self.band, self.n, self.stop = k, t['band'] * k, len(self.P), None

    def look(self, along, across):
        i = along / self.k
        if self.stop:  # bare skin ends here: turn back before what is wrapped round the thumb
            i = np.where(i > self.stop, self.stop - np.abs((i - self.stop + 50) % 100 - 50), i)
        i = np.clip(i, 0, self.n - 1.01)
        r = np.arange(self.n)
        f = lambda v: np.interp(i, r, v)
        e = np.where(across < 0, f(self.E[:, 0]), f(self.E[:, 1]))
        x = f(self.P[:, 0]) + f(self.N[:, 0]) * across * e
        y = f(self.P[:, 1]) + f(self.N[:, 1]) * across * e
        n = len(x)
        pad = lambda v: np.pad(v.astype(np.float32), (0, -n % 1024)).reshape(-1, 1024)
        return cv2.remap(self.L, pad(x), pad(y), cv2.INTER_CUBIC).reshape(-1, 3)[:n]


def thumb_frame(solid, which):
    t = THUMBS[which]
    if which in THUMB_OVER:
        solid = solid * area(solid.shape, THUMB_OVER[which]).astype(np.uint8)
    P, tn, N = resample(smooth(t['axis']))
    E = half_widths(P, N, solid, 1, 78)
    if t['inner']:
        side, most = t['inner']
        E[:, side] = np.minimum(E[:, side], most)
    return P, tn, N, E


def lay_cap(rgba, which, src, reach):
    """Lay the lead's finger cap over this thumb, up to reach px from the tip."""
    solid = (rgba[..., 3] > 200).astype(np.uint8)
    P, tn, N, E = thumb_frame(solid, which)
    k = SCALE[THUMBS[which]['pose']]
    h, w = solid.shape
    near = cv2.polylines(np.zeros((h, w), np.uint8), [np.int32(P)], False, 1, 170) * (rgba[..., 3] > 0)
    ys, xs = np.where(near > 0)
    q = np.c_[xs, ys].astype(float)
    ix = np.concatenate([((c[:, None] - P[None, ::2]) ** 2).sum(2).argmin(1) * 2 for c in np.array_split(q, len(q) // 8000 + 1)])
    ix = np.minimum(ix, len(P) - 1)
    d = q - P[ix]
    along = ix + (d * tn[ix]).sum(1)
    off = (d * N[ix]).sum(1)
    e = np.where(off < 0, np.interp(along, np.arange(len(P)), E[:, 0]), np.interp(along, np.arange(len(P)), E[:, 1]))
    across = off / np.maximum(e, 3)
    s = along * k
    band = THUMBS[which]['band'] * k
    s = np.where(s < band, s * src.band / band, s - band + src.band)
    col = src.look(s, np.clip(across, -.97, .97))
    fade = 22 if reach < 200 else 70
    wt = (1 - smoothstep((along * k - (reach - fade)) / fade)) * np.clip((1.0 - np.abs(across)) * e / 1.5 + (rgba[ys, xs, 3] < 250), 0, 1)
    # Keep the edge that lies against another finger; the free edge is the outline itself.
    inner = THUMBS[which]['inner']
    if inner:
        free = (off < 0) != (inner[0] == 0)
        wt = np.where(free, 1 - smoothstep((along * k - (reach - fade)) / fade), wt)
    if which in THUMB_OVER:
        over = cv2.resize(area((h * 4, w * 4), np.array(THUMB_OVER[which]) * 4).astype(np.float32), (w, h), interpolation=cv2.INTER_AREA)
        wt = wt * over[ys, xs]
    L = to_lab(rgba)
    L[ys, xs] = L[ys, xs] * (1 - wt[:, None]) + col * wt[:, None]
    out = rgba.copy().astype(np.float32)
    touched = np.zeros((h, w), bool)
    touched[ys, xs] = wt > 0
    out[..., :3] = np.where(touched[..., None], to_rgb(L), out[..., :3])
    return out


def match_colour(rgba, pose, lead, lead_pose, region):
    """Bring the plain glove colour of one original to the lead's."""
    A, B = to_lab(rgba), to_lab(lead)
    a = A[area(A.shape[:2], region[pose]) & (rgba[..., 3] > 250)]
    b = B[area(B.shape[:2], region[lead_pose]) & (lead[..., 3] > 250)]
    ma, mb = np.median(a, 0), np.median(b, 0)
    w = body_weight(A, ma)
    L = np.minimum(A[..., 0] * mb[0] / ma[0], 99.5)
    out = A.copy()
    out[..., 0] += (L - A[..., 0]) * w
    if np.hypot(*ma[1:]) < 12:
        out[..., 1:] += (mb[1:] - ma[1:]) * w[..., None]
    else:
        g = np.hypot(*mb[1:]) / np.hypot(*ma[1:])
        out[..., 1:] *= (1 + (g - 1) * w)[..., None]
    o = rgba.astype(np.float32).copy()
    o[..., :3] = to_rgb(out)
    return o


def clean_donald(rgba):
    """Take off the thin piping and the lone button only 往右咪 has."""
    L = to_lab(rgba)
    m = ((L[..., 2] < -9) & (rgba[..., 3] > 0)).astype(np.uint8)
    m[1165:] = 0
    line = m.copy()
    line[:212, :485] = 0  # the index finger keeps its line, in the lead's navy
    L[..., 1:][:212, :485] *= .75
    L[..., 0][:212, :485] -= 12 * G(m.astype(np.float32), .7)[:212, :485]
    m = cv2.dilate(line, np.ones((7, 7)))
    cv2.ellipse(m, (229, 1014), (47, 49), 0, 0, 360, 1, -1)
    al = (rgba[..., 3] > 200)
    red = (L[..., 1] > 20).astype(np.uint8)
    red[:, 188:] = 0  # only the bow
    red = cv2.dilate(red, np.ones((5, 5)))
    ok = (al & (m == 0) & (red == 0)).astype(np.float32)
    m = m * (red == 0) | line
    fill = have = None
    for s in (3, 8, 24, 60):
        q = G(ok, s)[..., None]
        g = G(L * ok[..., None], s) / np.maximum(q, 1e-5)
        fill = g if fill is None else np.where(have, fill, g)
        have = q > .25 if have is None else have | (q > .25)
    fill = G(fill, 2.5)
    fill[..., 0] += G(np.random.default_rng(3).normal(0, 1, al.shape).astype(np.float32), 1.) * 1.2
    e = G(m.astype(np.float32), 1.3)[..., None]
    out = rgba.astype(np.float32).copy()
    done = L * (1 - e) + fill * e
    # Where the button sat: the same leather from just beside it, at the local light.
    spot = np.zeros(al.shape, np.float32)
    cv2.ellipse(spot, (229, 1014), (54, 56), 0, 0, 360, 1, -1)
    spot = (G(spot, 3) * (red == 0))[..., None]
    other = np.roll(done, (-20, -112), (0, 1))
    wide = G(done * ok[..., None], 30) / np.maximum(G(ok, 30), 1e-3)[..., None]
    out[..., :3] = to_rgb(done * (1 - spot) + (wide + other - G(other, 14)) * spot)
    return out


def add_sleeve(slide, land, rise=30, soft=34, keep_out=None):
    """Carry 橫咪's own cuff and sleeve over to 往右咪's wrist, past the screen."""
    out = np.zeros((TALL, 720, 4), np.float32)
    out[:1280] = slide
    Y, X = np.mgrid[:TALL, :720].astype(np.float32)
    u = np.array([.953, -.303])
    v = np.array([.303, .953])
    # The cuff is as wide as the wrist it closes, and follows the hand above it.
    rows = np.arange(1060, 1183)
    span = np.array([[np.where(slide[y, :480, 3] > 128)[0][i] for i in (0, -1)] for y in rows], float)
    mid, half = [np.convolve(np.pad(v, 10, 'edge'), np.ones(21) / 21, 'valid') for v in (span.mean(1), (span[:, 1] - span[:, 0]) / 2)]
    ys = np.clip(Y, 1060, 1182)
    across = (X - np.interp(ys, rows, mid) - 3) / ((np.interp(ys, rows, half) + 9) / 127)
    down = (Y - 1182) / 1.25
    far = 268
    down = np.where(down > far, 2 * far - down, down)
    sx = 387 + across * u[0] + down * v[0]
    sy = 977 + across * u[1] + down * v[1]
    pre = land.copy().astype(np.float32)
    pre[..., :3] *= pre[..., 3:] / 255
    pre[:, 600:] = 0  # the other arm
    c = cv2.remap(pre, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_CUBIC).clip(0, 255)
    c[..., :3] = c[..., :3] * 255 / np.maximum(c[..., 3:], 1)
    c[..., 3] *= X < 480  # only this arm
    c[..., 3] *= G(cv2.erode((c[..., 3] > 200).astype(np.float32), np.ones((5, 5))), .8)  # no dark fringe
    w = smoothstep((Y - (1182 - rise - soft)) / soft) * (c[..., 3] > 200)
    if keep_out:
        line = np.interp(X, *np.array(keep_out).T)  # the hand's own picture stays above this line
        w = w * G(((X > keep_out[-1][0]) | (Y > line)).astype(np.float32), 1.2)
    a = np.where(Y > 1180, np.where(X < 480, c[..., 3], out[..., 3]), out[..., 3])
    w = np.where((Y > 1180) & (X < 480), 1, w)
    # The hand runs into the cuff: no ledge where the wrist is wider than it.
    edge = np.where(c[1188, :480, 3] > 128)[0]
    room = np.clip(1182 - Y, 0, 70)
    slack = 1 + room * .28 + room ** 2 * .004
    hand = np.clip(edge[-1] + slack - X + .5, 0, 1) * np.clip(X - edge[0] + slack + .5, 0, 1)
    a = np.where((Y <= 1180) & (Y > 1112) & (X < 480), a * hand, a)
    rgb = out[..., :3] * (1 - w[..., None]) + c[..., :3] * w[..., None]
    return np.dstack([rgb, a]).clip(0, 255)


def unify(theme, originals, template):
    """(slide, landscape) as float RGBA; slide is 720x1640."""
    if theme == 'doraemon':
        s = Image.new('RGBA', (720, TALL))
        for f in ('slide-left-back', 'slide-left-front', 'slide-right'):
            s.alpha_composite(Image.open(os.path.join(template, f + '.webp')).convert('RGBA'))
        return np.array(s).astype(np.float32), np.array(Image.open(os.path.join(template, 'landscape.webp')).convert('RGBA')).astype(np.float32)
    t = THEMES[theme]
    pic = {p: np.array(Image.open(os.path.join(originals, f'{theme}-{p}.png')).convert('RGBA')).astype(np.float32) for p in ('slide', 'landscape')}
    lead = t['lead']
    other = 'landscape' if lead == 'slide' else 'slide'
    if theme == 'pikmin':  # the green stem was keyed out of 往右咪's original; its colour is still there
        pic['slide'][1020:1125, 90:150, 3] = 255
    if theme == 'donald':
        pic['slide'] = clean_donald(pic['slide'])
    if theme != 'ironman':
        pic[other] = match_colour(pic[other], other, pic[lead], lead, BARE_THUMB)
    if t.get('cap'):
        src = Thumb(pic[lead], lead + '-left')
        for side in ('left', 'right'):
            pic[other] = lay_cap(pic[other], f'{other}-{side}', src, t['cap'])
    if theme == 'tmnt':  # the index finger: skin up to the tip instead of 往右咪's leather cap
        q = pic['slide']
        q[:212, 366:478, :3] = q[:212, 478:590, :3][:, ::-1]
    pic['tall'] = add_sleeve(pic['slide'], pic['landscape'], *t.get('sleeve', (30, 34)))
    return pic['tall'], pic['landscape']
