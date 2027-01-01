"""Last step: one glove, so one body colour and one depth of grain in all five pictures."""
import cv2
import numpy as np
from PIL import Image

from hand_geometry import G
from old_poses import body_weight, to_lab, to_rgb

# How large each picture is shown in the game, per picture pixel.
SHOWN = {'slide': 1., 'landscape': 1.139, 'side-right': 428.5714 / 273 / 2, 'corner-right': 428.5714 / 255.6 / 2, 'side-left': 428.5714 / 273 / 2}
LAST_ROW = {'slide': 1100, 'landscape': 960}  # above the cuffs


def stack(layers):
    o = None
    for a in layers:
        i = Image.fromarray(a.round().clip(0, 255).astype(np.uint8))
        o = i if o is None else Image.alpha_composite(o, i)
    return np.array(o).astype(np.float32)


def measure(pose, layers, body):
    """Median Lab, grain and sharpness of the glove's body at the size the game shows."""
    k = SHOWN[pose]
    a = stack(layers)
    a[..., :3] *= a[..., 3:] / 255
    a = cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_LINEAR)
    al = a[..., 3]
    rgb = a[..., :3] / np.maximum(al[..., None] / 255, 1e-3)
    if pose in LAST_ROW:
        al[LAST_ROW[pose]:] = 0
    L = to_lab(rgb)
    low = np.dstack([G(L[..., i], 3) for i in range(3)])
    m = (body_weight(low, body) > .6) & (cv2.erode((al > 250).astype(np.uint8), np.ones((9, 9))) > 0)
    m &= low[..., 0] >= np.percentile(low[..., 0][m], 35)
    x = L[..., 0]
    hp, hf = x - G(x, 2.5), x - G(x, 1)
    s = m & (np.abs(hp) < 12)
    return dict(lab=np.median(L[m], 0), rgb=np.median(rgb[m], 0), grain=float(hp[s].std()), sharp=float(hf[s].std()))


def settle(pictures, lead, body):
    """pictures: {pose: [RGBA layers, back first]}; returns the same, evened out."""
    got = {p: measure(p, v, body) for p, v in pictures.items()}
    goal = got[lead]['lab']
    grain = np.median([v['grain'] for v in got.values()])
    out = {}
    for p, layers in pictures.items():
        for _ in range(2):
            now = measure(p, layers, body)
            gain = np.clip(grain / now['grain'], .75, 1.8)
            fixed = []
            for a in layers:
                L = to_lab(a)
                low = np.dstack([G(L[..., i], 2.5) for i in range(3)])
                w = body_weight(low, body) * (a[..., 3] > 0)
                if p in LAST_ROW:
                    w = w * np.clip((LAST_ROW[p] + 60 - np.arange(w.shape[0])) / 60, 0, 1)[:, None]
                w = G(w.astype(np.float32), 1.5)
                hp = L[..., 0] - G(L[..., 0], 2.5 / SHOWN[p])
                # Only the grain itself, not piping, holes or outlines.
                x = L[..., 0] + w * (gain - 1) * hp * np.exp(-(hp / 9) ** 2)
                f = goal[0] / now['lab'][0]
                x = x * (1 + w * (f - 1)) if goal[0] < 70 else x + w * (goal[0] - now['lab'][0]) * np.clip((99.5 - x) / 6, 0, 1)
                ab = L[..., 1:] + w[..., None] * (goal[1:] - now['lab'][1:])
                keep = a[..., 3:]
                fixed.append(np.dstack([to_rgb(np.dstack([np.clip(x, 0, 99.5), ab])), keep]).clip(0, 255).astype(np.float32))
            layers = fixed
        out[p] = layers
    return out
