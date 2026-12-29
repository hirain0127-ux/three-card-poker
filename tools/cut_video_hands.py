"""把咪牌影片裡的真手去背，切成牌前、牌後的圖層（public/hands/*.webp）。

用法：python tools/cut_video_hands.py 影片 輸出資料夾 [影格編號]
影片轉正後是 720x1280。座標都是影片像素，縮放與位置在最後換成遊戲座標並印出來。
"""
import resource
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd

resource.setrlimit(resource.RLIMIT_AS, (3 << 30, 3 << 30))

W, H = 720, 1280
UP = 2  # 輸出解析度是影片的幾倍
# 遊戲的牌疊在影片那疊牌上：中心、倍率、傾角
CENTER, SCALE, TILT = (360, 722), 1.225, np.radians(-12.7)
CARD = (472 / SCALE, 472 * 1.4 / SCALE)
GAME_CENTER = (353, 455)
# 影片只拍到手腕，往下拉長到最高的手機畫面底部
ARM_FROM, ARM_TO = 980, 1435


def frame(video, number):
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-threads', '2', '-i', video, '-vf', f'select=eq(n\\,{number - 1})',
         '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(H, W, 3).astype(np.float32)


def up(a):
    """放大一個通道。"""
    return np.asarray(Image.fromarray(a.astype(np.float32)).resize((W * UP, H * UP), Image.Resampling.BICUBIC))


def poly(points):
    from PIL import ImageDraw
    m = Image.new('L', (W * UP, H * UP))
    ImageDraw.Draw(m).polygon([(x * UP, y * UP) for x, y in points], fill=255)
    return np.asarray(m) > 0


def skin_mask(a):
    r, g, b = (nd.gaussian_filter(a[..., i], 1.0) for i in range(3))
    y = .299 * r + .587 * g + .114 * b
    m = (r - b > .17 * y + 6) & (y > 38) & (r - g > 6)
    m[:400] = False
    m = nd.binary_opening(m, iterations=2)
    label, n = nd.label(m)
    size = nd.sum(m, label, range(1, n + 1))
    m = nd.binary_fill_holes(np.isin(label, [i + 1 for i in range(n) if size[i] > 1500]))
    # 放大後把鋸齒狀的輪廓磨平
    return nd.gaussian_filter(up(m), 3 * UP) > .5


def inside(m, px):
    return nd.distance_transform_edt(m) > px * UP


def soften(m, inset=2.0, feather=1.3):
    """內縮後羽化，去掉原本沾到背景的邊。"""
    d = nd.distance_transform_edt(m) / UP
    return np.clip((d - inset) / feather, 0, 1)


def bleed(rgb, m, px=3.5):
    """邊緣幾個像素改用內側的膚色，才不會帶到白牌或白桌的顏色。"""
    core = inside(m, px)
    i = nd.distance_transform_edt(~core, return_distances=False, return_indices=True)
    fill = rgb[i[0], i[1]]
    fill = np.stack([nd.gaussian_filter(fill[..., c], 1.5 * UP) for c in range(3)], -1)
    t = np.clip(nd.distance_transform_edt(~core) / UP / 1.5, 0, 1)[..., None]
    return rgb * (1 - t) + fill * t


def main():
    video, out = sys.argv[1:3]
    a = frame(video, int(sys.argv[3]) if len(sys.argv) > 3 else 156)
    rgb = np.stack([up(a[..., c]) for c in range(3)], -1)
    yy, xx = np.mgrid[0:H * UP, 0:W * UP].astype(np.float32) / UP
    skin = skin_mask(a)

    # 左拇指左緣緊貼原牌的黑色印刷，顏色分不開，照放大的影格描
    skin &= ~poly([(360, 672), (351, 690), (343, 708), (337, 724), (332, 738), (327, 758), (323, 772), (319, 785), (315, 796), (310, 806), (306, 817), (301, 828),
                   (295, 840), (288, 855), (284, 860), (250, 860), (230, 672)])
    skin &= ~poly([(360, 672), (371, 654), (378, 643), (386, 636), (395, 629), (404, 624), (415, 620), (360, 612)])

    u = (xx - CENTER[0]) * np.cos(TILT) + (yy - CENTER[1]) * np.sin(TILT)
    v = -(xx - CENTER[0]) * np.sin(TILT) + (yy - CENTER[1]) * np.cos(TILT)
    card = (abs(u) < CARD[0] / 2) & (abs(v) < CARD[1] / 2)

    # 右手在這條線右邊：從右拇指左側往下，經過牌的右緣
    right = skin & poly([(300, 400), (720, 400), (720, 1100), (672, 1000), (668, 958), (596, 950), (500, 640), (425, 520), (418, 462), (300, 462)])
    pinky = skin & poly([(424, 978), (500, 958), (596, 950), (668, 956), (676, 1000), (660, 1075), (437, 1075), (434, 1015), (424, 985)]) & ~right
    left = skin & ~right & ~pinky
    # 影片的牌比遊戲的牌大一點點，右食指被它多遮住的那一條用旁邊的膚色補上
    under = poly([(312, 455), (322, 446), (345, 438), (380, 431), (425, 423), (432, 419), (440, 416), (440, 440), (318, 472)])
    # 食指和拇指交界夾著一點白牌，一起補掉
    core = inside(right, 3) & ~poly([(426, 414), (439, 414), (439, 432), (426, 432)])
    i = nd.distance_transform_edt(~core, return_distances=False, return_indices=True)
    smooth = np.stack([nd.gaussian_filter(rgb[..., c][i[0], i[1]], 2 * UP) for c in range(3)], -1)
    rgb = np.where((under & ~core)[..., None], smooth, rgb)
    right |= under
    # 食指根部那塊在牌的左緣後面，虎口以下才壓在牌上
    knuckle = left & (yy < 826 + (212 - xx).clip(0, 24) * .3) & (xx < 212)
    # 牌右緣和右手掌之間是手指與陰影：整塊照影片留著，背景露出來的地方壓黑
    gap = poly([(536, 622), (562, 652), (592, 674), (614, 712), (616, 742), (613, 762), (622, 795), (642, 835),
                (662, 872), (692, 912), (720, 945), (720, 952), (600, 948)])
    # 往右手掌底下多延伸一段，兩塊之間才不會露出桌面
    deep = gap | (nd.binary_dilation(gap, iterations=14 * UP) & poly([(536, 622), (720, 622), (720, 948), (600, 948)]))
    clutter = gap & poly([(588, 783), (628, 783), (652, 830), (668, 862), (590, 857)])
    dark = (deep & ~skin) | clutter
    lum = rgb @ np.array([.299, .587, .114], np.float32)
    tone = np.minimum(lum, 20)[..., None] * np.array([1.12, .8, .74], np.float32)
    k = nd.gaussian_filter(dark.astype(np.float32), 1.2 * UP)[..., None]
    rgb = np.where(deep[..., None], rgb * (1 - k) + tone * k, rgb)

    front_right = right & ~gap & ~((xx < 437 - (yy - 430) * .45) & (yy < 455)) & ~(xx < 415)
    parts = {
        'left-back': (knuckle | pinky, True),
        'right-back': (right | deep, True),
        'left-front': (left & ~knuckle, False),
        'right-front': (front_right, False),
    }
    hands = right | left | pinky | deep
    for name, (m, back) in parts.items():
        base = bleed(rgb, hands)
        if back:
            base = np.where(hands[..., None], base, bleed(rgb, m))
        alpha = soften(m)
        if back:
            # 後層往同一隻手的前層底下多延伸一段，接縫才不會變透明
            alpha = soften(hands) * np.clip((16 - nd.distance_transform_edt(~m) / UP) / 5, 0, 1)
            # 往牌底下（和前景的手底下）多補一段，遊戲的牌跟影片的牌差幾個像素也不會露縫
            hidden = card | (left & ~knuckle) | front_right
            d = nd.distance_transform_edt(~inside(m, 2)) / UP
            alpha = np.maximum(alpha, np.where(hidden, np.clip((34 - d) / 6, 0, 1), 0) * np.where(card, 1, soften(hands)))
        else:
            # 同一隻手前後兩層的接縫：前層多蓋一段再慢慢淡出，兩層顏色一樣，疊起來看不出來
            over = np.clip(1 - nd.distance_transform_edt(~m) / UP / 9, 0, 1)
            # 只有食指根部那段需要淡出，其他輪廓維持清楚，牌從底下滑過才不會透出來
            alpha = np.where(card | (yy > 850), alpha, soften(hands) * over)
        if name == 'right-back':
            alpha = alpha * (1 - .4 * nd.gaussian_filter(dark.astype(np.float32), 1.5 * UP))
        color = grade(base, yy)
        if not back:
            # 壓在牌上的接觸陰影；只落在沒有手的地方
            s = nd.shift(m.astype(np.float32), (7 * UP, -3 * UP), order=1)
            near, far = nd.gaussian_filter(s, 4 * UP), nd.gaussian_filter(s, 13 * UP)
            shade = np.clip(.30 * near + .30 * far, 0, .5) * card
            total = alpha + shade * (1 - alpha)
            color = color * (alpha / np.maximum(total, 1e-4))[..., None]
            alpha = total
        rgba = np.dstack([color, alpha * 255])
        if name.startswith('left'):
            # 左手前後兩層一起拉長，邊緣才對得齊
            rgba = stretch(rgba)
        save(rgba, f'{out}/{name}.webp', name)


def grade(c, yy):
    """影片的白牌約 185，遊戲的牌接近白：手跟著提亮一點，往下漸暗融進深色桌面。"""
    c = np.clip(c / 255, 0, 1)
    y = (c @ np.array([.299, .587, .114], np.float32))[..., None]
    c = np.clip(y + (c - y) * 1.06, 0, 1) * 1.14
    c = c / (1 + np.maximum(c - .8, 0) * .5)
    fall = 1 - .45 * np.clip((yy - 960) / 330, 0, 1) ** 1.3
    return np.clip(c * fall[..., None] * np.array([1.01, .99, .97]), 0, 1) * 255


def stretch(rgba):
    n = (ARM_TO - ARM_FROM) * UP
    span, real = ARM_TO - ARM_FROM, H - 1 - ARM_FROM
    t = np.arange(n) / n
    src = (ARM_FROM + span * (t - (1 - real / span) * t * t)) * UP
    lo = np.floor(src).astype(int).clip(0, H * UP - 2)
    f = (src - lo)[:, None, None]
    return np.vstack([rgba[:ARM_FROM * UP], rgba[lo] * (1 - f) + rgba[lo + 1] * f])


def save(rgba, path, name):
    ys, xs = np.nonzero(rgba[..., 3] > 1)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    Image.fromarray(rgba[y0:y1, x0:x1].clip(0, 255).astype(np.uint8), 'RGBA').save(path, quality=90, alpha_quality=100, method=6, exact=True)
    x, y = ((o / UP - c) * SCALE + g for o, c, g in zip((x0, y0), CENTER, GAME_CENTER))
    w, h = ((b - a) / UP * SCALE for a, b in ((x0, x1), (y0, y1)))
    print(f"  '{name}': {{ x: {x:.2f}, y: {y:.2f}, width: {w:.2f}, height: {h:.2f} }},")


main()
