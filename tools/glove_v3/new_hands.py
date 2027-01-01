"""Dress the three new hands (邊咪右手, 咪角右手, 共用左手) in a theme's glove."""
import hashlib
import os

import cv2
import numpy as np
from PIL import Image

from hand_geometry import G, WHITE_MID, Z, geometry, half_widths, resample, smooth, smoothstep
from material import LEATHER, Tone, body_colour, cover, leather_sources
from old_poses import THUMBS, Thumb, area, body_weight, thumb_frame, to_lab, to_rgb
from patterns import FINGERS, SILVER, armour, finger_plates, right_armour, strip, straps, web
from themes import THEMES

SEED = {'side-right': 3, 'corner-right': 9, 'side-left': 5}
FIRST = {'side-right': (430, 250, -40, 0), 'corner-right': (330, 260, -40, 0), 'side-left': (200, 300, 50, 1)}

# 鋼鐵人's shared left hand is 往右咪's own picture, moved over in one piece (original point, new point).
WHOLE = {
    'side-left': dict(pose='slide', thumb='slide-left', to=100,
                      pins=[(0, 0), (75, 0), (-75, 0), (0, 90), (0, -90), (53, 64), (-53, 64), (53, -64), (-53, -64)],
                      pairs=[((432, 850), (318, 474)), ((430, 950), (250, 502)), ((412, 1060), (170, 515)), ((382, 1165), (95, 500)),
                             ((225, 775), (352, 262)), ((116, 690), (330, 205)), ((60, 625), (300, 90)), ((3, 690), (222, 42)), ((2, 850), (135, 78)),
                             ((6, 1000), (62, 165)), ((22, 1165), (28, 290)), ((205, 1170), (40, 395))]),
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


def whole_drawing(k, geo, hand, pics, sleeve=0):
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
    for a, b in spec['pairs']:
        sp.append(a)
        dst.append(b)
    for x, y in spec.get('pins', []):  # the round light stays round
        sp.append((115 + x, 995 + y))
        dst.append((150 + .8 * (x * .189 - y * .982), 285 + .8 * (x * .982 + y * .189)))
    f = thin_plate(dst, sp)
    H, W = hand['alpha'].shape
    Y, X = np.mgrid[:H:3, :W:3].astype(np.float32)
    M = cv2.resize(f(X / Z, Y / Z), (W, H), interpolation=cv2.INTER_LINEAR)
    # Only the glove itself: no cuff, and no back-of-hand emblem on the right hands.
    core = cv2.erode(solid, np.ones((5, 5)))
    core[1178 - sleeve:] = 0
    core[780:, 432:] = 0  # the little finger behind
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


# Where 往右咪's own picture ends and the shared left hand's index finger begins.
INDEX_ROOT = [(520, -5), (520, 60), (445, 85), (445, 120), (440, 200), (395, 205), (352, 222), (290, 212), (205, 190), (190, 130), (225, 30), (300, -5)]


def dress(k, hand, theme, pics, geo, kit):
    """Paint one shaded hand; returns Lab at the working size."""
    t = THEMES[theme]
    al, white = hand['alpha'], hand['shade']
    H, W = al.shape
    am = al.astype(np.float32)
    tone = kit['tone']
    draw = t.get('draw')
    lit = np.clip(tone.light(white) / tone.mid, .3, 1.25).astype(np.float32)
    base = tone.light(white)
    detail = kit['skin'][k]
    L = base + detail * np.clip(white / WHITE_MID, .5, 1.05)
    if not hand.get('behind') and not draw:
        line = np.array(geo[k]['seam'], float)
        tq = np.r_[0, np.cumsum(np.hypot(*np.diff(line, axis=0).T))]
        q = np.linspace(0, 1, 160)
        cv_ = np.c_[[np.polyval(np.polyfit(tq / tq[-1], line[:, i], 4), q) for i in (0, 1)]].T * Z
        ln = lambda dy, wd: G(cv2.polylines(np.zeros((H, W), np.uint8), [np.int32(np.round((cv_ + [0, dy]) * 8))], False, 255, wd, cv2.LINE_AA, 3).astype(np.float32) / 255, .9)
        amt = max(tone.mid / WHITE_MID, .3)
        L = L + am * amt * (-9 * ln(0, 3) + 7 * ln(-4, 4) - 3 * G(ln(6, 8), 4))
    lab = tone.colour(np.clip(L, 1, 99))
    if draw == 'web':
        blue = kit['side'].colour(np.clip(kit['side'].light(white) + kit['skin2'][k] * np.clip(white / WHITE_MID, .5, 1.05), 1, 99))
        return web(k, lab, hand, geo, lit, blue)
    if draw == 'armour':
        if k == 'side-left':
            lab = scale_lab(kit['whole'][k], 1 + np.clip(white - WHITE_MID, -30, 3) * .5 / WHITE_MID)
            only = G(area((H, W), (np.array(INDEX_ROOT) * Z).tolist()).astype(np.float32), 1)
            lab = armour(k, lab, hand, kit['tex'], lit, only)
        else:
            lab = right_armour(k, lab, hand, kit['tex'], lit)
    src = kit['thumb']
    for n, m in hand['maps'].items():
        if draw == 'armour' and k == 'side-left' and n == 't':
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
        weight = m['weight']
        if draw == 'armour' and k != 'side-left':
            s, weight = finger_plates(k, n, along, across)
            spill = np.zeros((H, W), np.uint8)  # wider than the finger itself: the gap beside it
            spill[m['ys'], m['xs']] = np.abs(across) > .965
            spill = cv2.morphologyEx(spill, cv2.MORPH_OPEN, np.ones((3 * Z, 3 * Z)))
            weight = weight * (1 - spill[m['ys'], m['xs']])
            cap = FINGERS[k][n][0]
            first = min(along.min(initial=0), 0)
            c = src.look(np.where(along < cap, 13 + (SILVER - 13) * np.clip((along - first) / (cap - first), 0, 1), s), across * .94)
        col = np.zeros((H, W, 3), np.float32)
        col[m['ys'], m['xs']] = c * m['light'][:, None]
        wt = np.zeros((H, W), np.float32)
        wt[m['ys'], m['xs']] = weight
        if draw == 'armour':
            wt = np.clip((wt - .5) * 6 + .5, 0, 1)  # a pattern changes hands at one crease, not in a blur
        if draw == 'armour':  # the finger's armour ends in a joint, not in a blur
            ring = G(np.clip(1 - np.abs(wt - .5) * 2, 0, 1), 1.2) * (al > 0)
            lab = scale_lab(lab, 1 - .75 * np.clip(ring * 2, 0, 1))
            lab = lab * (1 - (wt > .5)[..., None]) + scale_lab(col, 1 - .75 * np.clip(ring * 2, 0, 1)) * (wt > .5)[..., None]
            continue
        lab = lab * (1 - wt[..., None]) + col * wt[..., None]
    if draw == 'straps':
        lab = straps(k, lab, hand, kit['tex'], lit)
    return lab


def emblem_cut(slide, theme, body):
    """What the original has on the back of the hand: (coverage, soft edge?)."""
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
        if t.get('thick'):  # the emblem, not the thin lines it lies on
            off = cv2.morphologyEx(off, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (t['thick'],) * 2))
        off = cv2.morphologyEx(off, cv2.MORPH_CLOSE, np.ones((9, 9) if not t.get('thick') else (3, 3)))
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
    return np.clip(G(m.astype(np.float32), 5 if soft else 1.1) * 1.15, 0, 1), soft


def put_emblem(lab2x, slide, theme, body):
    """The emblem on the back of the left hand, where the original has it."""
    m, soft = emblem_cut(slide, theme, body)
    s = .78 * 2
    ex, ey = np.array([.189, .982]) * s, np.array([-.982, .189]) * s
    dx, dy = THEMES[theme].get('shift', (0, 0))
    o = np.array([352 + dx, 262 + dy]) * 2 - ex * 225 - ey * 775
    M = np.float32([[ex[0], ey[0], o[0]], [ex[1], ey[1], o[1]]])
    return lay_emblem(lab2x, to_lab(slide), m, soft, M)


def lay_emblem(lab2x, L, m, soft, M, light=None):
    h, w_ = lab2x.shape[:2]
    mm = cv2.warpAffine(m, M, (w_, h), flags=cv2.INTER_LINEAR)[..., None]
    pic = cv2.warpAffine(L, M, (w_, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    ring = (mm[..., 0] > .1) & (mm[..., 0] < .6)
    if soft:  # the leather around the emblem meets the hand's own tone
        pic = pic + np.median(lab2x[ring], 0) - np.median(pic[ring], 0)
    if light is not None:  # in the light and shade of the hand it lies on
        a = G(lab2x[..., 0].astype(np.float32) * light, 14) / np.maximum(G(light, 14), 1e-2)
        pic = scale_lab(pic, np.clip(a / max(np.median(a[mm[..., 0] > .5]), 1), .6, 1.15))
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
    body = body_colour(pics[lead], lead, t.get('toned'))
    kit = dict(tone=Tone(pics[lead], lead, body, t.get('toned')), thumb=Thumb(pics[lead], lead + '-left'), whole={}, skin={})
    poses = t.get('poses') or [t.get('cover', 'landscape')]
    out = {}
    if theme == 'doraemon':  # the approved template; only the pocket on the back of the hand was missing
        for f in ('side-right-front', 'side-right-back', 'corner-right-front', 'corner-right-back', 'side-left'):
            p = np.array(Image.open(os.path.join(template, '2x', f + '.webp')).convert('RGBA')).astype(np.float32)
            if f == 'side-left':
                p[..., :3] = to_rgb(put_emblem(to_lab(p), pics['slide'], theme, body_colour(pics['slide'], 'slide')))
            out[f] = (p[..., :3], p[..., 3] / 255)
        return out
    draw = t.get('draw')
    kit['thumb'].stop = t.get('stop')
    if draw in ('straps', 'armour'):
        pose, path, half, trim = t['piece']
        kit['tex'] = strip(to_lab(pics[pose]), path, half)[trim[0]:trim[1], trim[2]:trim[3]].astype(np.float32)
        if draw == 'armour':  # a wider plate needs a tighter streak of light to shine like the small one
            top = np.percentile(kit['tex'][..., 0], 97)
            kit['tex'] *= np.clip(kit['tex'][..., :1] / top, .1, 1.1) ** np.float32([.6, .3, .3])
    if draw == 'web':
        blue = np.median(to_lab(pics[lead])[area(pics[lead].shape[:2], t['side'])], 0)
        kit['side'], kit['skin2'] = Tone(pics[lead], lead, blue, t['side']), {}
        kit['side'].at *= 1.35
        side = leather_sources(pics, [lead], blue, 10, t['side'])
    for k, h in hands.items():
        H, W = h['whole']['alpha'].shape
        h['whole']['left'] = k == 'side-left'
        if draw == 'armour' and k == 'side-left':
            kit['whole'][k] = whole_drawing(k, geo, h['whole'], pics, t['sleeve'][0])
        f = 1.6 / Z
        hh, ww = int(H * f) + 2, int(W * f) + 2
        need = cv2.dilate(cv2.resize(h['whole']['alpha'], (ww, hh), interpolation=cv2.INTER_NEAREST), np.ones((9, 9))) > 0
        cx, cy, ang, mir = FIRST[k]
        skin, left = (np.zeros((hh, ww), np.float32), 0) if draw == 'armour' else cached_cover(leather_sources(pics, poses, body, t.get('calm', 14), t.get('leather'), draw == 'web'), need, SEED[k], (cx * 1.6, cy * 1.6, ang, mir))
        if left:
            raise SystemExit(f'{theme} {k}: {left} px of the palm not covered')
        kit['skin'][k] = cv2.resize(skin, (int(round(ww / f)), int(round(hh / f))), interpolation=cv2.INTER_CUBIC)[:H, :W]
        if draw == 'web':
            skin, left = cached_cover(side, need, SEED[k] + 1, (cx * 1.6, cy * 1.6, ang, mir))
            kit['skin2'][k] = cv2.resize(skin, (int(round(ww / f)), int(round(hh / f))), interpolation=cv2.INTER_CUBIC)[:H, :W]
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
