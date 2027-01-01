"""Make the v3 gloves of every theme for the five hand pictures of 三卡撲克.

python make.py --cut <skin cuts> --template <approved doraemon v3c> \
    --originals casino-integration/assets/gloveThemes \
    --out casino-integration/assets/gloveThemes/v3 [--themes mario luigi]

The originals are only read. See docs/glove-v3.md.
"""
import argparse
import multiprocessing as mp
import os
import tempfile

import cv2
import numpy as np
from PIL import Image

from backs import more_holes, same_back
from hand_geometry import prepare
from material import body_colour
from new_hands import make
from old_poses import unify
from settle import match_tones, settle
from themes import THEMES

HANDS = ('side-right', 'corner-right', 'side-left')


def hand(args):
    k, a, tmp = args
    cv2.setNumThreads(2)
    np.save(os.path.join(tmp, k + '.npy'), prepare(k, a.cut, a.template), allow_pickle=True)


def tidy(rgba):
    """No stray specks, no colour hidden in clear pixels."""
    a = rgba.round().clip(0, 255).astype(np.uint8)
    n, lb, st, _ = cv2.connectedComponentsWithStats((a[..., 3] > 0).astype(np.uint8))
    a[np.isin(lb, [i for i in range(1, n) if st[i, 4] < 60])] = 0
    a[a[..., 3] == 0] = 0
    return Image.fromarray(a)


def save(img, path, quality):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, quality=quality, alpha_quality=100, method=6)


def theme(args):
    name, a, tmp = args
    cv2.setNumThreads(2)
    out = os.path.join(a.out, name)
    slide, land = unify(name, a.originals, a.template)
    hands = {k: np.load(os.path.join(tmp, k + '.npy'), allow_pickle=True).item() for k in HANDS}
    new = {}
    for f, (rgb, al) in make(name, slide, land, hands, a.template).items():
        big = np.clip(cv2.resize(al, rgb.shape[1::-1], interpolation=cv2.INTER_CUBIC), 0, 1) * 255
        new[f] = np.dstack([rgb, big]).astype(np.float32)
    files = {'slide': ['slide'], 'landscape': ['landscape'], 'side-left': ['side-left'],
             'side-right': ['side-right-back', 'side-right-front'], 'corner-right': ['corner-right-back', 'corner-right-front']}
    new.update(slide=slide, landscape=more_holes(name, slide, same_back(name, slide, land)))
    if name != 'doraemon':  # the template is settled already
        lead = THEMES[name]['lead']
        body = body_colour({'slide': slide[:1280], 'landscape': land}[lead], lead, THEMES[name].get('toned'))
        even = match_tones if THEMES[name].get('draw') == 'armour' else settle
        fixed = {'grain': THEMES[name]['even']} if 'even' in THEMES[name] else {}  # so that one hand's pattern cannot move the others
        done = even({p: [new[f] for f in fs] for p, fs in files.items()}, lead, body, **fixed)
        new = {f: layer for p, fs in files.items() for f, layer in zip(fs, done[p])}
    for f, layer in new.items():
        img = tidy(layer)
        if f in ('slide', 'landscape'):
            save(img, os.path.join(out, f + '.webp'), 92)
            continue
        save(img, os.path.join(out, '2x', f + '.webp'), 90)
        save(img.resize((img.width // 2, img.height // 2), Image.Resampling.BOX), os.path.join(out, f + '.webp'), 92)
    return name


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    for x in ('cut', 'template', 'originals', 'out'):
        p.add_argument('--' + x, required=True)
    p.add_argument('--themes', nargs='*', default=list(THEMES))
    p.add_argument('--jobs', type=int, default=4)
    p.add_argument('--work', help='keep the prepared hands here and reuse them')
    a = p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        tmp = a.work or tmp
        os.makedirs(tmp, exist_ok=True)
        with mp.Pool(a.jobs) as pool:
            todo = [k for k in HANDS if not os.path.exists(os.path.join(tmp, k + '.npy'))]
            pool.map(hand, [(k, a, tmp) for k in todo])
            for n in pool.imap_unordered(theme, [(n, a, tmp) for n in a.themes], 1):
                print(n, flush=True)
