"""Turn one theme's own glove into a skin for the new hands."""
import cv2
import numpy as np

from hand_geometry import G, PC, WHITE, WHITE_MID, Z, resample, smooth, smoothstep
from old_poses import SCALE, THUMBS, Thumb, area, body_weight, to_lab, to_rgb

# Bare stretches of leather, clear of caps and cuffs.
LEATHER = {
    'landscape': [(195, 546), (243, 537), (303, 597), (344, 643), (388, 728), (423, 831), (430, 862), (351, 873), (281, 893), (268, 880), (274, 814), (259, 757), (226, 704), (204, 651)],
    'slide': [(385, 600), (425, 600), (408, 720), (402, 850), (380, 1000), (345, 1110), (200, 1120), (190, 850), (250, 800), (310, 730), (350, 660)],
}


def body_colour(rgba, pose, patch=None):
    L = to_lab(rgba)
    m = area(L.shape[:2], patch or LEATHER[pose]) & (rgba[..., 3] > 250)
    return np.median(L[m], 0)


def bare(rgba, pose, body, patch=None, lines=False):
    """Plain glove only: no emblem, no cap, no cuff."""
    L = to_lab(rgba)
    low = np.dstack([G(L[..., i], 3) for i in range(3)])
    off = body_weight(low, body) < .5
    off = cv2.morphologyEx(off.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7)))
    if lines:  # thin dark cords too, with the light along their sides
        x = L[..., 0]
        thin = (cv2.morphologyEx(G(x, .8), cv2.MORPH_CLOSE, np.ones((13, 13))) - G(x, .8) > 13) | (np.hypot(L[..., 1], L[..., 2]) < .45 * np.hypot(*body[1:]))
        off |= cv2.dilate(cv2.morphologyEx(thin.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))), np.ones((5, 5)))
    off = cv2.dilate(off, np.ones((9, 9))) > 0
    if isinstance(patch, dict):
        inside = np.any([area(L.shape[:2], p) for p in patch[pose]], 0)
    else:
        inside = area(L.shape[:2], patch or LEATHER[pose])
    return inside & (rgba[..., 3] > 250) & ~off


class Tone:
    """Maps the white template's light to this theme's own light and colour."""

    def __init__(self, rgba, pose, body, patch=None):
        L = to_lab(rgba)
        m = (body_weight(np.dstack([G(L[..., i], 2) for i in range(3)]), body) > .7) & (rgba[..., 3] > 250)
        m &= area(L.shape[:2], patch or LEATHER[pose])
        s = G(L[..., 0], 2.5)[m]
        mid = np.median(s)
        # Keep the theme's own sheen and shade, but never flatter than the template.
        own = np.percentile(s, PC)
        flat = WHITE * mid / WHITE_MID
        self.at = np.where(WHITE < WHITE_MID, np.minimum(own * .5 + flat * .5, flat * 1.02), own * .6 + flat * .4)
        self.at = np.maximum.accumulate(self.at)
        self.mid = mid
        bins = np.linspace(*np.percentile(L[..., 0][m], [2, 98]), 9)
        x, a, b = [], [], []
        for lo, hi in zip(bins[:-1], bins[1:]):
            q = L[m & (L[..., 0] >= lo) & (L[..., 0] <= hi)]
            if len(q) > 50:
                x.append((lo + hi) / 2)
                a.append(np.median(q[:, 1]))
                b.append(np.median(q[:, 2]))
        self.x, self.a, self.b = [np.array(v) for v in (x, a, b)]
        if np.hypot(*body[1:]) < 12:
            self.a[:], self.b[:] = body[1], body[2]

    def light(self, white):
        top = 99 if self.mid > 60 else self.at[-1] * 1.25
        return np.interp(white, np.r_[0, WHITE, 99], np.r_[0, self.at, max(top, self.at[-1] + .5)]).astype(np.float32)

    def colour(self, L):
        lo = np.clip(L / self.x[0], 0, 1)
        return np.stack([L, np.interp(L, self.x, self.a) * lo, np.interp(L, self.x, self.b) * lo], -1).astype(np.float32)


def leather_sources(pics, poses, body, calm=14, patch=None, lines=False):
    """Large pieces of the glove's own surface, light and shade taken out."""
    out = []
    for p in poses:
        L = to_lab(pics[p])[..., 0]
        m = bare(pics[p], p, body, patch, lines).astype(np.uint8)
        x, y, w, h = cv2.boundingRect(m)
        L, m = L[y:y + h, x:x + w], m[y:y + h, x:x + w].astype(np.float32)
        d = (L - G(L * m, calm) / np.maximum(G(m, calm), 1e-3)) * m
        if calm < 10:  # grain only: one deep crease, seen twice, gives the piecing away
            lim = 2 * d[m > 0].std()
            d = lim * np.tanh(d / lim)
        k = SCALE[p]
        out.append((cv2.resize(d, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC), cv2.resize(m, None, fx=k, fy=k, interpolation=cv2.INTER_NEAREST)))
    return out


def cover(sources, mask, seed, first, tries=70, zoom=(1., 1.12), turn=28, max_pieces=120, big=12000):
    """Cover mask with few, large pieces joined along the creases.

    first: (centre x, centre y, angle, mirrored) of the first piece.
    """
    H, W = mask.shape
    r = np.random.default_rng(seed)
    layers = []
    owner = np.full((H, W), -1, np.int32)
    cur = np.zeros((H, W), np.float32)
    used = [np.zeros(d.shape, np.float32)[::2, ::2] for d, _ in sources]

    half = [(G(d, 1.2)[::2, ::2], m[::2, ::2]) for d, m in sources]

    def place(i, cx, cy, ang, z, mir, at=None):
        h, w = sources[i][0].shape
        px, py = (w / 2, h / 2) if at is None else at
        M = cv2.getRotationMatrix2D((px, py), ang, z)
        if mir:
            M = M @ np.array([[-1, 0, 2 * px], [0, 1, 0], [0, 0, 1.]])
        M[:, 2] += [cx - px, cy - py]
        return M

    def warp(i, M):
        d, m = sources[i]
        size = (W, H)
        return cv2.warpAffine(d, M, size, flags=cv2.INTER_CUBIC), cv2.warpAffine(m, M, size, flags=cv2.INTER_LINEAR) > .98

    boxes = []
    for _, m in half:
        ys, xs = np.where(m > 0)
        boxes.append(np.array([[xs.min(), ys.min(), 1], [xs.max(), ys.min(), 1], [xs.min(), ys.max(), 1], [xs.max(), ys.max(), 1]], float).T)

    def window(i, M):
        """Where a half-size piece lands: only that part needs looking at."""
        q = halved(M) @ boxes[i]
        x0, y0 = np.maximum(np.floor(q.min(1)).astype(int) - 2, 0)
        x1, y1 = np.minimum(np.ceil(q.max(1)).astype(int) + 3, [(W + 1) // 2, (H + 1) // 2])
        return x0, y0, x1, y1

    gain3 = 4 if max(d[m > 0].std() for d, m in sources) < 12 else 2

    def halved(M):
        M = M.copy()
        M[:, 2] /= 2
        return M

    def put(p, m, M, i):
        nonlocal cur
        n = len(layers)
        take = m & (owner < 0)
        if (m & (owner >= 0)).any():
            ys, xs = np.where(m)
            a, b, c, e = max(ys.min() - 1, 0), ys.max() + 2, max(xs.min() - 1, 0), xs.max() + 2
            tri = lambda v: np.repeat(((v[a:b, c:e] * gain3 + 128)[..., None]), 3, 2).astype(np.float32)
            ma, mb = ((owner[a:b, c:e] >= 0) * 255).astype(np.uint8), (m[a:b, c:e] * 255).astype(np.uint8)
            q = cv2.detail_GraphCutSeamFinder('COST_COLOR_GRAD').find([cv2.UMat(tri(cur)), cv2.UMat(tri(p))], [(0, 0), (0, 0)], [cv2.UMat(ma), cv2.UMat(mb)])
            mb = q[1].get() if hasattr(q[1], 'get') else q[1]
            take[a:b, c:e] |= (mb > 0) & m[a:b, c:e]
        owner[take] = n
        cur = np.where(take, p, cur)
        layers.append((p, m))
        used[i] += cv2.warpAffine(take[::2, ::2].astype(np.float32), cv2.invertAffineTransform(halved(M)), used[i].shape[::-1])

    cx, cy, ang0, mir0 = first
    M = place(0, cx, cy, ang0, 1.1, mir0)
    put(*warp(0, M), M, 0)
    spots = [np.argwhere(m > 0) for _, m in sources]
    step = 0
    while (mask & (owner < 0)).sum() > 250 and step < max_pieces:
        step += 1
        todo = mask & (owner < 0)
        dt = cv2.distanceTransform((owner < 0).astype(np.uint8), 2, 5)
        ys, xs = np.where(todo)
        dd = dt[ys, xs]
        c = np.where(np.abs(dd - min(45, dd.max())) < 4)[0]
        if not len(c):
            c = np.arange(len(ys))
        best = None
        have, low, left = owner[::2, ::2] >= 0, G(cur, 1.2)[::2, ::2], todo[::2, ::2]
        for _ in range(tries):
            j = c[r.integers(len(c))]
            i = int(r.integers(len(sources)))
            sy, sx = spots[i][r.integers(len(spots[i]))]
            mir = mir0 if r.random() < .8 else 1 - mir0
            ang = ang0 + r.uniform(-turn, turn)
            M = place(i, xs[j], ys[j], ang if mir == mir0 else -ang, r.uniform(*zoom), mir, (float(sx), float(sy)))
            x0, y0, x1, y1 = window(i, M)
            if x1 - x0 < 4 or y1 - y0 < 4:
                continue
            at = np.s_[y0:y1, x0:x1]
            Mh = halved(M)
            Mh[:, 2] -= [x0, y0]
            size = (int(x1 - x0), int(y1 - y0))
            m = cv2.warpAffine(half[i][1], Mh, size, flags=cv2.INTER_LINEAR) > .98
            ov = m & have[at]
            gain = (m & left[at]).sum() * 4
            if ov.sum() < 75 or gain < 40:
                continue
            p = cv2.warpAffine(half[i][0], Mh, size, flags=cv2.INTER_LINEAR)
            e = np.abs(p - low[at])[ov].mean()
            sm = cv2.warpAffine(used[i], Mh, size) if used[i].any() else 0
            rep = float((sm * (m & left[at])).sum() * 4 / max(gain, 1))
            score = e * (1 + .8 * rep) / min(1, gain / big) ** .45
            if best is None or score < best[0]:
                best = (score, M, i)
        if best:
            put(*warp(best[2], best[1]), best[1], best[2])
    gaps = (mask & (owner < 0)).sum()
    if 0 < gaps <= 400:  # specks between pieces: give them to their neighbour
        _, lb = cv2.distanceTransformWithLabels((owner < 0).astype(np.uint8), 2, 3, labelType=cv2.DIST_LABEL_PIXEL)
        lut = np.zeros(lb.max() + 1, np.int32)
        lut[lb[owner >= 0]] = owner[owner >= 0]
        owner = np.where(mask & (owner < 0), lut[lb], owner)
    bl = cv2.detail_MultiBandBlender(0, 3)
    bl.prepare((0, 0, W, H))
    for n, (p, m) in enumerate(layers):
        own = owner == n
        if not own.any():
            continue
        _, lb = cv2.distanceTransformWithLabels((~m).astype(np.uint8), 2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        lut = np.zeros(lb.max() + 1, np.float32)
        lut[lb[m]] = p[m]
        bl.feed(cv2.UMat(np.repeat((lut[lb] * 64).clip(-32000, 32000).astype(np.int16)[..., None], 3, 2)), (own * 255).astype(np.uint8), (0, 0))
    res, _ = bl.blend(None, None)
    res = res.get() if hasattr(res, 'get') else res
    return res[..., 0].astype(np.float32) / 64, int((mask & (owner < 0)).sum())
