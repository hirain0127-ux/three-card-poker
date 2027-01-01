# 三卡撲克手套素材 v3（16 款）

`casino-integration/assets/gloveThemes/v3/<主題>/` 放每款五組手的新素材，**遊戲還沒有接上**。
原本的 48 張 `gloveThemes/*.png` 沒有改。

| 檔案 | 用在哪裡 | 大小（px） |
|---|---|---|
| `slide.webp` | 往右咪 | 720×1640（比原圖往下多 360，補上袖口和袖子，手腕不會切平） |
| `landscape.webp` | 橫式往下咪 | 720×1280 |
| `side-right-front.webp`、`side-right-back.webp` | 邊咪右手，前層（拇指，在牌前）和後層（在牌後） | 530×676 |
| `corner-right-front.webp`、`corner-right-back.webp` | 咪角右手，前層和後層 | 597×419 |
| `side-left.webp` | 邊咪、咪角共用的左手 | 653×569 |
| `2x/` | 後五張的兩倍大版本，給高解析度螢幕 | 兩倍 |

接線時要注意：

- `slide.webp` 比原圖高，對齊要用左上角，不能照高度縮放。
- 往右咪的右手小指要畫在牌的後面。圖裡小指上緣的陰影就是牌邊壓住的位置，和原圖相同。

## 規則

- 五組是同一副手套：同材質、底色、線色、紋路。兩組原圖不一致時以其中一組為準，寫在 `tools/glove_v3/themes.py` 的 `lead` 和 `why`。
- 完全照該主題原本的設計，不加原本沒有的東西。
- 手背圖案兩組原圖不一樣時也要統一，結果寫在 `themes.py` 的 `back`。皮卡丘、史努比、忍者龜以往右咪為準，橫咪的新版只存在 `v3/`，原圖不動。
- 手背圖案只放在看得到手背的共用左手；兩隻右手露出的是拇指側和手掌，不放。
- 袖口不畫在邊咪和咪角，手腕在畫面外。

小叮噹沿用核可的 v3c，只在共用左手的手背補上原本就有的口袋。

## 重新產生

需要 Python、numpy、Pillow、opencv-python。四個路徑都由參數指定，原圖只讀。

```
cd tools/glove_v3
python make.py --cut <去背手資料夾> --template <小叮噹 v3c 資料夾> \
  --originals ../../casino-integration/assets/gloveThemes \
  --out ../../casino-integration/assets/gloveThemes/v3 [--themes mario luigi]
```

- `themes.py`：每款的設定，換主題只改這裡。
- `hand-geometry.json`：三隻新手的手指範圍、軸線、指線位置、縫線。
- `old_poses.py`：統一往右咪、橫咪，補袖口。
- `material.py`、`new_hands.py`：把原手套的材質鋪到三隻新手。
- `patterns.py`：蜘蛛人的網線、忍者龜的綁帶、鋼鐵人的甲片，照新手的形狀重新排，不拉伸原圖。忍者龜的綁帶只在手背，手指上沒有；鋼鐵人每根手指是金指尖、紅中段、根部金甲，手背全是紅甲。
- `backs.py`：把橫咪的手背換成往右咪的圖案；海綿寶寶的橫咪補上孔洞。
- `settle.py`：最後把五組的底色和紋路深淺拉齊（鋼鐵人從暗面到反光整段對齊橫咪原圖，不只對齊中間色）。

設環境變數 `GLOVE_CACHE=<資料夾>` 會記住算好的手掌紋路，重跑比較快。
