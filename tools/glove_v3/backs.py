"""The back of 橫咪's hands, redrawn with 往右咪's design where the two originals differ.

The originals are not changed: what does not match is taken off a copy, the glove's
own surface is put back in its place, and 往右咪's drawing is laid on top.
"""
import cv2
import numpy as np

from hand_geometry import G, Z
from material import body_colour, leather_sources
from new_hands import cached_cover, emblem_cut, scale_lab, strip, lay_emblem
from old_poses import SCALE, area, body_weight, to_lab, to_rgb
from patterns import STRAPS_SLIDE, lay
from settle import SHOWN
from themes import THEMES

# 往右咪's hand -> each hand of 橫咪: where its point (200, 1000) lands, and how far it is turned.
TO = {'left': (275, 830), 'right': (728, 790)}
# Half the width of 往右咪's straps, as measured on its picture (one per STRAPS_SLIDE).
STRAP_WIDE = (35, 35, 44, 40)
TURN, SIZE = np.radians(20), .85

# What to take off: outlines drawn by hand, and zones where everything that is not plain glove goes.
OFF = {
    'pikachu': dict(shapes=[[(70, 750), (105, 728), (155, 730), (184, 762), (190, 812), (172, 850), (135, 858), (92, 842), (70, 800)],
                            [(255, 718), (266, 735), (250, 790), (262, 840), (272, 885), (258, 905), (240, 965), (195, 930), (168, 870), (172, 790), (190, 750)]],
                    zones=[[(40, 690), (440, 680), (475, 880), (500, 918), (380, 938), (300, 968), (262, 995), (225, 965), (150, 880)],
                           [(555, 650), (720, 630), (720, 868), (600, 905), (585, 880), (555, 760)]]),
    # The picture ends at x = 718: the whole face has to fit between the hand's edge and there.
    'snoopy': dict(shapes=[], nudge=(34, -12), right=((671, 735), np.radians(4), .74), zones=[[(95, 690), (385, 690), (375, 895), (265, 915), (190, 915), (95, 780)], [(560, 585), (720, 585), (720, 835), (585, 845)]]),
    'tmnt': dict(shapes=[], nudge=(-26, -22), shaded=True, zones=[[(0, 500), (300, 500), (480, 700), (480, 868), (400, 880), (300, 900), (236, 940), (0, 760)],
                                              [(500, 360), (720, 360), (720, 812), (640, 838), (572, 872), (500, 800)]]),
}


def matrix(hand, theme):
    to, turn, size = np.array(TO[hand]) + OFF[theme].get('nudge', (0, 0)), TURN, SIZE
    if hand in OFF[theme]:
        to, turn, size = OFF[theme][hand]
    u = np.array([np.cos(turn), -np.sin(turn)]) * size
    v = np.array([np.sin(turn), np.cos(turn)]) * size
    o = np.array(to) - u * 200 - v * 1000
    return np.float32([[u[0], v[0], o[0]], [u[1], v[1], o[1]]])


def skin(rgba, m, sources, body, seed, first, shaded):
    """Plain glove where m is: the light around it, and the glove's own grain."""
    L = to_lab(rgba)
    solid = rgba[..., 3] > 200
    plain = cv2.erode((body_weight(np.dstack([G(L[..., i], 1.5) for i in range(3)]), body) > .5).astype(np.uint8), np.ones((7, 7))) > 0
    ok = (solid & plain & (cv2.dilate(m, np.ones((15, 15))) == 0)).astype(np.float32)
    fill = have = None
    for s in (5, 14, 40, 110):
        q = G(ok, s)[..., None]
        g = G(L * ok[..., None], s) / np.maximum(q, 1e-5)
        fill = g if fill is None else np.where(have, fill, g)
        have = q > .25 if have is None else have | (q > .25)
    fill = G(fill, 6)
    if shaded:  # a wide wrap keeps the shading of the hand it lay on
        w = (m > 0) & solid
        own = G(L[..., 0] * w, 9) / np.maximum(G(w.astype(np.float32), 9), 1e-3)
        fill = scale_lab(fill, np.where(w, np.clip(own / np.median(own[w]), .25, 1.5), 1).astype(np.float32))
    k = 1 / SCALE['landscape']
    src = [(cv2.resize(d, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), (cv2.resize(w, None, fx=k, fy=k, interpolation=cv2.INTER_NEAREST) > 0).astype(np.float32)) for d, w in sources]
    grain, left = cached_cover(src, cv2.dilate(m, np.ones((9, 9))) > 0, seed, first)
    if left:
        raise SystemExit(f'{left} px of the back not covered')
    mid = np.median(L[..., 0][ok > 0])
    f = np.clip(1 + grain / np.maximum(mid, 1), .1, 2.2)[..., None]
    new = np.minimum(fill * f ** np.float32([1, .7, .7]), 99)
    w = np.clip(G(m.astype(np.float32), 1.5), 0, 1)[..., None]
    return L * (1 - w) + new * w


def same_back(theme, slide, land):
    """橫咪 wearing what 往右咪 wears on the back of the hand."""
    if theme not in OFF:
        return land
    t, off = THEMES[theme], OFF[theme]
    pics = {'slide': slide[:1280], 'landscape': land}
    body = body_colour(pics[t['lead']], t['lead'], t.get('toned'))
    L = to_lab(land)
    shape = L.shape[:2]
    m = np.zeros(shape, np.uint8)
    plain = body_weight(np.dstack([G(L[..., i], 1) for i in range(3)]), body) > .5 if theme != 'tmnt' else L[..., 2] > 2
    for z in off['zones']:
        m |= (area(shape, z) & ~plain).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3)))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15)))
    m = cv2.dilate(m, np.ones((13, 13)))
    zone = np.any([area(shape, z) for z in off['zones']], 0)
    m = (m > 0) & zone
    for s in off['shapes']:
        m |= area(shape, s)
    m = (m & (land[..., 3] > 0)).astype(np.uint8)
    poses = t.get('poses') or [t.get('cover', 'landscape')]
    lab = skin(land, m, leather_sources(pics, poses, body, t.get('calm', 14), t.get('leather')), body, 11, (150, 760, 20, 0), off.get('shaded'))
    hands = {'left': np.arange(shape[1])[None] < 500, 'right': np.arange(shape[1])[None] >= 500}
    for hand, here in hands.items():
        M = matrix(hand, theme)
        here = (here & (zone if theme == 'tmnt' else land[..., 3] > 0)).astype(np.float32)
        here = np.broadcast_to(here, shape)
        if theme == 'tmnt':
            pose, path, half, trim = t['piece']
            tex = strip(to_lab(pics[pose]), path, half)[trim[0]:trim[1], trim[2]:trim[3]].astype(np.float32)
            H, W = shape
            big = cv2.resize(lab.astype(np.float32), (W * Z, H * Z), interpolation=cv2.INTER_CUBIC)
            lit = np.clip(G(lab[..., 0].astype(np.float32), 9) / body[0], .45, 1.15)
            keep, lit = [cv2.resize(v.astype(np.float32), (W * Z, H * Z), interpolation=cv2.INTER_LINEAR) for v in (here, lit)]
            for i, p in enumerate(STRAPS_SLIDE):
                q = [tuple(M @ [x, y, 1]) for x, y in p]
                half = STRAP_WIDE[i] / SHOWN['landscape']
                big = lay(big, tex, q, half, 24 / half, start=i * 70, light=lit, mask=keep, mirror=i % 2)
            new = cv2.resize(big.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA)
            lab = np.where(here[..., None] > 0, new, lab)
        else:
            cut, soft = emblem_cut(pics['slide'], theme, body)
            new = lay_emblem(lab, to_lab(pics['slide']), cut, soft, M, light=(land[..., 3] > 200).astype(np.float32))
            lab = lab * (1 - here[..., None]) + new * here[..., None]
    out = land.astype(np.float32).copy()
    out[..., :3] = to_rgb(lab)
    return out


def more_holes(theme, slide, land):
    """海綿寶寶: 橫咪's own picture has bare leather where 往右咪 is full of holes."""
    if theme != 'spongebob':
        return land
    t = THEMES[theme]
    pics = {'slide': slide[:1280], 'landscape': land}
    body = body_colour(pics['slide'], 'slide')
    L = to_lab(land)
    w = body_weight(np.dstack([G(L[..., i], 1.5) for i in range(3)]), body)
    w = (cv2.erode((w > .5).astype(np.uint8), np.ones((9, 9))) * (land[..., 3] > 200)).astype(np.float32)
    w[area(w.shape, [(60, 340), (200, 340), (262, 560), (190, 590), (60, 420)])] = 0  # the thumbs have theirs
    w[area(w.shape, [(450, 200), (580, 200), (600, 425), (490, 425), (450, 330)])] = 0
    w[1000:] = 0
    k = 1 / SCALE['landscape']
    src = [(cv2.resize(d, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), (cv2.resize(q, None, fx=k, fy=k, interpolation=cv2.INTER_NEAREST) > 0).astype(np.float32)) for d, q in leather_sources(pics, ['slide'], body, t['calm'], t['leather'])]
    grain, left = cached_cover(src, cv2.dilate(w, np.ones((9, 9))) > 0, 5, (200, 760, 20, 0))
    if left:
        raise SystemExit(f'{left} px without holes')
    low = G(L[..., 0], 2.5)
    smooth_ = scale_lab(L, 1 + (low - L[..., 0]) * .7 / np.maximum(L[..., 0], 1))  # its own fine creases step back, its folds stay
    f = np.clip(1 + grain / body[0], .3, 1.2)
    new = np.dstack([smooth_[..., 0] * f, smooth_[..., 1] + 9 * (1 - f), smooth_[..., 2] * f ** .6])  # holes turn golden brown, as 往右咪's do
    w = G(w, 3)[..., None]
    out = land.astype(np.float32).copy()
    out[..., :3] = to_rgb(L * (1 - w) + new * w)
    return out
