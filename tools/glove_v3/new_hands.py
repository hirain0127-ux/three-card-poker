"""Dress the three new hands (邊咪右手, 咪角右手, 共用左手) in a theme's glove."""
import hashlib
import os

import cv2
import numpy as np
from PIL import Image

from hand_geometry import G, WHITE_MID, Z, geometry, half_widths, resample, smooth, smoothstep
from material import LEATHER, Tone, body_colour, cover, leather_sources
from old_poses import THUMBS, Thumb, area, body_weight, thumb_frame, to_lab, to_rgb
from themes import THEMES

SEED = {'side-right': 3, 'corner-right': 9, 'side-left': 5}
FIRST = {'side-right': (430, 250, -40, 0), 'corner-right': (330, 260, -40, 0), 'side-left': (200, 300, 50, 1)}

# --- Patterns that run over the whole glove are carried over as one drawing ---
# Outer edge of 橫咪's left hand, from the thumb joint to the wrist.
RIGHT = [(345, 585), (400, 655), (440, 760), (462, 860), (500, 940)]
# The part of 橫咪's left hand without emblem, curled fingers or cuff.
CLEAR = [(50, 330), (62, 385), (66, 406), (81, 458), (104, 513), (150, 579), (208, 645), (262, 715), (296, 800), (490, 765), (500, 330)]
WHOLE = {
    'side-right': dict(pose='landscape', thumb='landscape-left', to=100, outer=[(232, 250), (262, 285), (300, 325), (345, 362), (400, 455)]),
    'corner-right': dict(pose='landscape', thumb='landscape-left', to=100, outer=[(215, 232), (238, 285), (262, 340), (310, 385), (400, 392)]),
    'side-left': dict(pose='slide', thumb='slide-left', to=100,
                      pairs=[((432, 850), (318, 474)), ((430, 950), (250, 502)), ((412, 1060), (170, 515)), ((382, 1165), (95, 500)),
                             ((225, 775), (352, 262)), ((116, 690), (330, 205)), ((60, 625), (300, 90)), ((3, 690), (222, 42)), ((2, 850), (135, 78)),
                             ((6, 1000), (62, 165)), ((22, 1165), (28, 290)), ((205, 1170), (40, 395))]),
    # The index finger of 往右咪 is cut off by the cards, so 橫咪's thumb dresses it.
    'index': dict(pose='landscape', thumb='landscape-left', to=100, axis='m', on='side-left', outer=[]),
}


def thin_plate(dst, src):
    """Smooth map that sends every dst point to its src point."""
    d, s = np.array(dst, float), np.array(src, float)
    U = lambda r2: r2 * np.log(np.maximum(r2, 1e-9)) * .5
    K = U(((d[:, None] - d[None]) ** 2).sum(2)) + np.eye(len(d)) * 30.
    P = np.c_[np.ones(len(d)), d]
    A = np.block([[K, P], [P.T, np.zeros((3, 3))]])
    w = np.linalg.solve(A, np.r_[s, np.zeros((3, 2))])

    def f(X, Y):
        out = np.stack([w[-3, i] + w[-2, i] * X + w[-1, i] * Y for i in (0, 1)], -1)
        for (x, y), c in zip(d, w):
            out += U((X - x) ** 2 + (Y - y) ** 2)[..., None] * c
        return out.astype(np.float32)
    return f


def whole_drawing(k, geo, hand, pics, sleeve=0, depth=None):
    """The original's own surface pulled over the new hand in one piece (Lab)."""
    spec = WHOLE[k]
    pic = pics[spec['pose']]
    solid = (pic[..., 3] > 200).astype(np.uint8)
    src, _, sN, sE = thumb_frame(solid, spec['thumb'])
    scale = 1. if spec['pose'] == 'slide' else 1.139
    band = THUMBS[spec['thumb']]['band']
    n = spec.get('axis', 't')
    g = geo[spec.get('on', k)]
    P, _, N = resample(g['axes'][n])
    at, flip = g['band_at'][n]
    at = at or 36
    seg = np.zeros(hand['alpha'].shape, np.uint8)
    m = hand['maps'][n]
    seg[m['ys'], m['xs']] = 1
    E = half_widths(P, N, seg & hand['alpha'], Z, 60)
    dst, sp = [], []
    for s in range(6, min(len(P), 210), 17):
        q = s * band / at if s < at else band + (s - at) * 1.6 / scale
        if q > len(src) - 2:
            break
        for a in (-.85, 0, .85):
            b = a * (-1 if flip else 1)
            dst.append(P[s] + N[s] * a * E[s][0 if a < 0 else 1])
            i = int(q)
            sp.append(src[i] + sN[i] * b * sE[i][0 if b < 0 else 1])
    if 'pairs' in spec:
        for a, b in spec['pairs']:
            sp.append(a)
            dst.append(b)
    else:
        for a, b in zip(RIGHT, spec['outer']):
            sp.append(a)
            dst.append(b)
    f = thin_plate(dst, sp)
    H, W = hand['alpha'].shape
    Y, X = np.mgrid[:H:3, :W:3].astype(np.float32)
    M = cv2.resize(f(X / Z, Y / Z), (W, H), interpolation=cv2.INTER_LINEAR)
    # Only the glove itself: no cuff, and no back-of-hand emblem on the right hands.
    core = cv2.erode(solid, np.ones((5, 5)))
    if spec['pose'] == 'slide':
        core[1178 - sleeve:] = 0
        core[780:, 432:] = 0  # the little finger behind
    else:
        core &= area(core.shape, CLEAR[:7] + (depth or CLEAR[7:-1]) + CLEAR[-1:]).astype(np.uint8)
    pad = 400
    core = cv2.copyMakeBorder(core, pad, pad, pad, pad, cv2.BORDER_CONSTANT)
    L = cv2.copyMakeBorder(to_lab(pic), pad, pad, pad, pad, cv2.BORDER_REPLICATE)
    # Where the new hand is larger than the original, the pattern folds back over its edge.
    inside = G(core.astype(np.float32), 9) > .5
    gap = cv2.distanceTransform((~inside).astype(np.uint8), 2, 5) - cv2.distanceTransform(inside.astype(np.uint8), 2, 5)
    gap = G(gap, 7)
    gy, gx = np.gradient(gap)
    g = np.maximum(np.hypot(gx, gy), .2)
    gx, gy = gx / g, gy / g
    x, y = M[..., 0] + pad, M[..., 1] + pad
    at = lambda f: cv2.remap(f.astype(np.float32), x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    for _ in range(6):
        far = np.maximum(at(gap) + 2, 0)
        x, y = x - 2 * far * at(gx), y - 2 * far * at(gy)
    far = np.maximum(at(gap) + 2, 0)
    x, y = x - far * at(gx), y - far * at(gy)
    M = np.stack([x, y], -1).astype(np.float32)
    return cv2.remap(L, M[..., 0], M[..., 1], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def scale_lab(L, f):
    return L * np.clip(f, .12, 1.25)[..., None]


def dress(k, hand, theme, pics, geo, kit):
    """Paint one shaded hand; returns Lab at the working size."""
    t = THEMES[theme]
    al, white = hand['alpha'], hand['shade']
    H, W = al.shape
    am = al.astype(np.float32)
    tone = kit['tone']
    if t.get('whole'):
        lab = kit['whole'][k]
        lab = scale_lab(lab, 1 + np.clip(white - WHITE_MID, -30, 3) * .5 / WHITE_MID)
    else:
        base = tone.light(white)
        detail = kit['skin'][k]
        L = base + detail * np.clip(white / WHITE_MID, .5, 1.05)
        if not hand.get('behind'):
            line = np.array(geo[k]['seam'], float)
            tq = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
            q = np.linspace(0, 1, 160)
            cv_ = np.c_[[np.polyval(np.polyfit(tq / tq[-1], line[:, i], 4), q) for i in (0, 1)]].T * Z
            ln = lambda dy, wd: G(cv2.polylines(np.zeros((H, W), np.uint8), [np.int32(np.round((cv_ + [0, dy]) * 8))], False, 255, wd, cv2.LINE_AA, 3).astype(np.float32) / 255, .9)
            amt = max(tone.mid / WHITE_MID, .3)
            L = L + am * amt * (-9 * ln(0, 3) + 7 * ln(-4, 4) - 3 * G(ln(6, 8), 4))
        lab = tone.colour(np.clip(L, 1, 99))
    src = kit['thumb']
    for n, m in hand['maps'].items():
        if t.get('whole') and (n == 't' or (n == 'm' and 'behind' not in hand and hand.get('left'))):
            continue
        along, across, band = m['along'], m['across'], m['band']
        if not band and theme != 'doraemon':  # every fingertip wears the cap
            band = {'p': 44, 'm': 36, 'r': 36}[n]
        if band is None:
            c = src.look(src.band + 38 + along * 1.6, across)
        elif band == 0:
            w = np.clip((along - 46) / 14, 0, 1)[:, None]
            c = src.look(along * 1.35, across) * (1 - w) + src.look(src.band + 22 + (along - 46) * 1.6, across) * w
        else:
            kn = band - 14
            first = min(along[m['weight'] > .5].min(initial=kn), kn - 8)
            near = 13 + (src.band - 35.4) * np.clip((along - first) / (kn - first), 0, 1)  # a blunt tip starts where the cap is full
            c = src.look(np.where(along > kn, src.band + (along - band) * 1.6, near), across * .94)
        col = np.zeros((H, W, 3), np.float32)
        col[m['ys'], m['xs']] = c * m['light'][:, None]
        wt = np.zeros((H, W), np.float32)
        wt[m['ys'], m['xs']] = m['weight']
        if t.get('whole'):
            wt = np.clip((wt - .5) * 6 + .5, 0, 1)  # a pattern changes hands at one crease, not in a blur
        lab = lab * (1 - wt[..., None]) + col * wt[..., None]
    return lab


def put_emblem(lab2x, slide, theme, body):
    """The emblem on the back of the left hand, where the original has it."""
    L = to_lab(slide)
    t = THEMES[theme]
    shape = t['emblem']
    soft = isinstance(shape, list) or t.get('hull')
    m = np.zeros(L.shape[:2], np.uint8)
    if isinstance(shape, list):
        m = area(m.shape, shape).astype(np.uint8)
    else:
        x0, y0, x1, y1 = shape
        off = np.zeros_like(m)
        off[y0:y1, x0:x1] = (body_weight(L, body) < .55)[y0:y1, x0:x1]
        if t.get('skip'):
            off[area(off.shape, t['skip'])] = 0
        off &= (slide[..., 3] > 200).astype(np.uint8)
        off = cv2.morphologyEx(off, cv2.MORPH_CLOSE, np.ones((9, 9)))
        n, lb, st, _ = cv2.connectedComponentsWithStats(off)
        least = 60 if soft else st[1:, 4].max() * (.9 if t.get('single') else .05)
        off = np.isin(lb, [i for i in range(1, n) if st[i, 4] > least]).astype(np.uint8)
        cs, _ = cv2.findContours(off, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        if soft:
            cv2.fillPoly(m, [cv2.convexHull(np.concatenate(cs))], 1)
            m = cv2.dilate(m, np.ones((31, 31)))
        else:
            cv2.drawContours(m, cs, -1, 1, -1)
            m = cv2.dilate(m, np.ones((5, 5)))
    m = np.clip(G(m.astype(np.float32), 5 if soft else 1.1) * 1.15, 0, 1)
    s = .78 * 2
    ex, ey = np.array([.189, .982]) * s, np.array([-.982, .189]) * s
    dx, dy = THEMES[theme].get('shift', (0, 0))
    o = np.array([352 + dx, 262 + dy]) * 2 - ex * 225 - ey * 775
    M = np.float32([[ex[0], ey[0], o[0]], [ex[1], ey[1], o[1]]])
    h, w_ = lab2x.shape[:2]
    mm = cv2.warpAffine(m, M, (w_, h), flags=cv2.INTER_LINEAR)[..., None]
    pic = cv2.warpAffine(L, M, (w_, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    ring = (mm[..., 0] > .1) & (mm[..., 0] < .6)
    if soft:  # the leather around the emblem meets the hand's own tone
        pic = pic + np.median(lab2x[ring], 0) - np.median(pic[ring], 0)
    drop = (not soft) * G(np.roll(mm[..., 0], (3, 3), (0, 1)), 3) * (1 - mm[..., 0]) * .12
    return scale_lab(lab2x, 1 - drop) * (1 - mm) + pic * mm


def cached_cover(sources, need, seed, first):
    """cover(), remembered in $GLOVE_CACHE because finding the pieces is the slow part."""
    folder = os.environ.get('GLOVE_CACHE')
    if not folder:
        return cover(sources, need, seed, first)
    key = hashlib.sha1(repr((seed, first, need.shape)).encode() + need.tobytes() + b''.join(d.tobytes() for d, _ in sources)).hexdigest()[:16]
    path = os.path.join(folder, f'skin-{key}.npy')
    if os.path.exists(path):
        return np.load(path), 0
    skin, left = cover(sources, need, seed, first)
    if not left:
        np.save(path, skin)
    return skin, left


def make(theme, slide, landscape, hands, template=None):
    """{layer name: (rgb at 2x, alpha at 1x)} for the three new hands."""
    t = THEMES[theme]
    geo = geometry()
    lead = t['lead']
    pics = {'slide': slide[:1280], 'landscape': landscape}
    body = body_colour(pics[lead], lead)
    kit = dict(tone=Tone(pics[lead], lead, body), thumb=Thumb(pics[lead], lead + '-left'), whole={}, skin={})
    poses = [t.get('cover', 'landscape')]
    out = {}
    if theme == 'doraemon':  # the approved template; only the pocket on the back of the hand was missing
        for f in ('side-right-front', 'side-right-back', 'corner-right-front', 'corner-right-back', 'side-left'):
            p = np.array(Image.open(os.path.join(template, '2x', f + '.webp')).convert('RGBA')).astype(np.float32)
            if f == 'side-left':
                p[..., :3] = to_rgb(put_emblem(to_lab(p), pics['slide'], theme, body_colour(pics['slide'], 'slide')))
            out[f] = (p[..., :3], p[..., 3] / 255)
        return out
    for k, h in hands.items():
        H, W = h['whole']['alpha'].shape
        h['whole']['left'] = k == 'side-left'
        if t.get('whole'):
            args = geo, h['whole'], pics, t.get('sleeve', (0,))[0], t.get('depth')
            kit['whole'][k] = whole_drawing(k, *args)
            if k == 'side-left':
                join = np.clip((np.arange(W) / Z - 425) / 8, 0, 1)[None, :, None] * (np.arange(H) / Z < 250)[:, None, None]
                kit['whole'][k] = kit['whole'][k] * (1 - join) + whole_drawing('index', *args) * join
        else:
            f = 1.6 / Z
            hh, ww = int(H * f) + 2, int(W * f) + 2
            need = cv2.dilate(cv2.resize(h['whole']['alpha'], (ww, hh), interpolation=cv2.INTER_NEAREST), np.ones((9, 9))) > 0
            cx, cy, ang, mir = FIRST[k]
            skin, left = cached_cover(leather_sources(pics, poses, body, t.get('calm', 14), t.get('leather')), need, SEED[k], (cx * 1.6, cy * 1.6, ang, mir))
            if left:
                raise SystemExit(f'{theme} {k}: {left} px of the palm not covered')
            kit['skin'][k] = cv2.resize(skin, (int(round(ww / f)), int(round(hh / f))), interpolation=cv2.INTER_CUBIC)[:H, :W]
        w2, h2 = W // Z * 2, H // Z * 2
        small = lambda a: cv2.resize(a, (w2, h2), interpolation=cv2.INTER_AREA)
        front = small(dress(k, h['whole'], theme, pics, geo, kit))
        dark = h['crease'] * .9 / WHITE_MID
        if k == 'side-left':
            lab = scale_lab(front, 1 + dark)
            if t.get('emblem'):
                lab = put_emblem(lab, pics['slide'], theme, body_colour(pics['slide'], 'slide'))
            out[k] = (to_rgb(lab), h['alpha'][k])
            continue
        back = small(dress(k, dict(h['back'], behind=True), theme, pics, geo, kit))
        b = h['blend'][..., None]
        out[k + '-front'] = (to_rgb(front), h['alpha'][k + '-front'])
        out[k + '-back'] = (to_rgb(scale_lab(front * b + back * (1 - b), 1 + dark)), h['alpha'][k + '-back'])
    return out
