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
CENTER, SCALE, TILT = (389.5, 677.5), 1.25, 0.0
CARD = (472 / SCALE, 472 * 1.4 / SCALE)
GAME_CENTER = (353, 455)
# 影片只拍到手腕，往下拉長到最高的手機畫面底部
ARM_FROM, ARM_TO = 1030, 1380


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
    m[:360] = False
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


def extend(rgb, shape, source, depth=3):
    """把 source 的膚色延伸到 shape，越往外越暗，像手指伸進牌後的陰影。"""
    core = inside(source, depth)
    d, i = nd.distance_transform_edt(~core, return_indices=True)
    fill = np.stack([nd.gaussian_filter(rgb[..., c][i[0], i[1]], 4 * UP) for c in range(3)], -1)
    fill = fill * (1 - .25 * np.clip(d / UP / 40, 0, 1))[..., None]
    # 原本看得到的膚色留著，只有交界慢慢換過去
    t = np.clip(1 - nd.distance_transform_edt(source) / UP / depth, 0, 1) * shape
    return rgb * (1 - t[..., None]) + fill * t[..., None]


def main():
    video, out = sys.argv[1:3]
    a = frame(video, int(sys.argv[3]) if len(sys.argv) > 3 else 176)
    rgb = np.stack([up(a[..., c]) for c in range(3)], -1)
    yy, xx = np.mgrid[0:H * UP, 0:W * UP].astype(np.float32) / UP
    skin = skin_mask(a)

    # 左拇指左緣緊貼原牌的黑色印刷，顏色分不開，照放大的影格描
    skin &= ~poly([(430, 599), (420, 607), (412, 616), (402, 629), (394, 641), (388, 651), (381, 662), (375, 676), (370, 688), (365, 699),
                   (361, 711), (359, 722), (356, 733), (353, 745), (350, 755), (347, 765), (343, 775), (339, 786), (335, 796), (330, 803),
                   (320, 820), (308, 838), (298, 850), (282, 844), (260, 837), (250, 828), (225, 806), (225, 560), (430, 560)])
    skin &= ~poly([(499, 609), (505, 622), (509, 642), (510, 656), (508, 674), (505, 692), (500, 710), (491, 730), (483, 748), (476, 762),
                   (472, 778), (466, 790), (462, 810), (460, 828), (455, 860), (480, 870), (540, 700), (525, 609)])

    u = (xx - CENTER[0]) * np.cos(TILT) + (yy - CENTER[1]) * np.sin(TILT)
    v = -(xx - CENTER[0]) * np.sin(TILT) + (yy - CENTER[1]) * np.cos(TILT)
    card = (abs(u) < CARD[0] / 2) & (abs(v) < CARD[1] / 2)

    # 牌底下補色用的範圍：照遊戲牌的圓角縮進一點，圓角外才不會透出膚色
    r = 20 / SCALE
    du, dv = abs(u) - CARD[0] / 2 + r + 2, abs(v) - CARD[1] / 2 + r + 2
    below = np.hypot(du.clip(0), dv.clip(0)) < r

    # 右手在這條線右邊：從右拇指左側往下，經過牌的右緣
    # 小指下緣在陰影裡，膚色遮罩會缺一角
    skin |= poly([(466, 960), (560, 960), (585, 1002), (540, 1011), (472, 1010)])
    # 右手掌根也在陰影裡，照影格描邊
    skin |= poly([(640, 880), (654, 850), (720, 900), (720, 1022), (700, 990), (680, 960), (660, 930), (648, 905)])
    right = skin & poly([(372, 444), (376, 420), (400, 396), (440, 370), (520, 364), (620, 364), (720, 400), (720, 1100), (672, 1010), (650, 936),
                         (560, 936), (556, 604), (480, 560), (478, 447)])
    pinky = skin & poly([(461, 932), (583, 932), (645, 938), (648, 985), (620, 1006), (540, 1024), (471, 1024), (468, 985), (464, 950)]) & ~right
    # 拇指尖以上和牌右緣外的膚色碎片不屬於左手
    left = skin & ~right & ~pinky & (yy > 585) & ~((xx > 520) & (yy < 1000))
    # 影片裡第二張牌的左下角遮住一條食指根部，遊戲的牌沒遮到那裡，用旁邊的膚色補上
    # 牌底下再接一段圓的，手滑進來、牌還沒就位時看到的才是完整的手指
    under = poly([(170, 709), (188, 697), (204, 689), (216, 690), (226, 699), (232, 716), (235, 750), (239, 785), (243, 824), (203, 805)])
    rgb = extend(rgb, under, left & (yy < 815), 12)
    left |= under
    # 牌後的右食指：右拇指輪廓以左，上段沿指節的摺線切，手滑進來時前層單獨出現也不像被切斷
    index = poly([(360, 360), (604, 360), (600, 390), (598, 408), (565, 408), (558, 404), (540, 401), (515, 405), (505, 413), (498, 424), (493, 437), (490, 450), (490, 470), (360, 470)])
    # 右手食指的指尖、牌右緣後面兩根手指的指尖
    tip = poly([(380, 420), (371, 432), (369, 443), (374, 455), (388, 464), (430, 472), (500, 480), (500, 392), (440, 396), (405, 408)])
    rgb = extend(rgb, tip & ~(right & ~index), right & index, 5)
    behind = tip
    for shape in ([(590, 681), (568, 683), (556, 692), (550, 708), (550, 732), (556, 748), (568, 758), (590, 761)],
                  [(590, 825), (566, 828), (552, 840), (547, 860), (550, 885), (560, 900), (590, 907)]):
        tip = poly(shape)
        top, bottom = shape[0][1], shape[-1][1]
        rgb = extend(rgb, tip, right & (xx > 588) & (xx < 640) & (yy > top) & (yy < bottom))
        behind = behind | tip
    behind &= ~right
    right |= behind
    # 食指根部那塊在牌的左緣後面，虎口以下才壓在牌上
    knuckle = left & (((yy < 800 + (207 - xx).clip(0, 24) * .3) & (xx < 207)) | under)
    # 牌右緣和右手掌之間是手指與陰影：整塊照影片留著，背景露出來的地方壓黑
    gap = poly([(566, 604), (592, 642), (612, 662), (627, 686), (621, 715), (624, 750), (636, 790), (654, 825),
                (676, 862), (696, 895), (720, 930), (720, 940), (566, 936)])
    # 往右手掌底下多延伸一段，兩塊之間才不會露出桌面
    deep = gap | (nd.binary_dilation(gap, iterations=14 * UP) & poly([(566, 604), (720, 604), (720, 940), (566, 936)]))
    dark = deep & ~(skin | behind)
    lum = rgb @ np.array([.299, .587, .114], np.float32)
    tone = np.minimum(lum, 20)[..., None] * np.array([1.12, .8, .74], np.float32)
    k = nd.gaussian_filter(dark.astype(np.float32), 1.2 * UP)[..., None]
    rgb = np.where(deep[..., None], rgb * (1 - k) + tone * k, rgb)

    front_right = right & ~gap & ~index & ~behind
    parts = {
        'left-back': (knuckle | pinky, True),
        'right-shade': (deep, True),
        'right-back': (right, True),
        'left-front': (left & ~knuckle, False),
        'right-front': (front_right, False),
    }
    hands = right | left | pinky | deep
    same = {'left': left | pinky, 'right': right}
    for name, (m, back) in parts.items():
        base = bleed(rgb, hands)
        if back:
            base = np.where(hands[..., None], base, bleed(rgb, m))
        alpha = soften(m)
        if back:
            # 後層往同一隻手的前層底下多延伸一段，接縫才不會變透明
            # 只在同一隻手的範圍內延伸，不然右手移動時會帶著一塊左手小指
            alpha = soften(same[name.split('-')[0]]) * np.clip((16 - nd.distance_transform_edt(~m) / UP) / 5, 0, 1)
            if name == 'right-shade':
                # 指縫的暗影單獨一層，往牌底下多補一段，牌快就位才淡入
                near = np.clip((34 - nd.distance_transform_edt(~deep) / UP) / 6, 0, 1)
                alpha = .75 * np.where(deep, 1, near * below) * soften(deep | below)
                base = np.broadcast_to(np.array([18, 12, 11], np.float32), base.shape)
        else:
            # 同一隻手前後兩層的接縫：前層多蓋一段再慢慢淡出，兩層顏色一樣，疊起來看不出來
            over = np.clip(1 - nd.distance_transform_edt(~m) / UP / 9, 0, 1)
            # 只有食指根部那段需要淡出，其他輪廓維持清楚，牌從底下滑過才不會透出來
            alpha = np.where(card | (yy > 850), alpha, soften(hands) * over)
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
