# Three Card Poker

玩家對莊家的直式網頁遊戲。使用虛擬籌碼，不涉及真錢。技術為 TypeScript、Phaser 3 與 Vite。

## 安裝

```bash
npm install
```

## 執行

```bash
npm run dev
```

瀏覽器開啟終端機顯示的本機網址。畫面以手機直式為優先，高度會撐滿手機畫面，牌與注區跟著放大（`src/ui/tableLayout.ts`）；桌機瀏覽器同樣可以玩。

可用 `?seed=數字` 固定洗牌結果，方便重現同一局。

## 測試

```bash
npm test
```

規則、比牌、賠付、莊家資格、洗牌與共用彩池都有單元測試。

## 建置

```bash
npm run build
```

產出檔案在 `dist/`。本機預覽：

```bash
npm run preview
```

## 玩法摘要

- 底部按鈕固定三格，棄牌、重複下注、開始都在中格，手指不用移動就能接著按；按鈕換了之後 0.3 秒內的點擊不算，免得連點跳兩步；跟注與棄牌要等牌全部發完、玩家的牌翻開，再過 0.3 秒才能按。
- 先選籌碼（100 / 500 / 1000），再點 Ante、Pair Plus、JP 或 6-Card Bonus 注區。
- 每個有押的注區至少 100，且須為 100 的倍數。JP 固定押 300（點一下押、再點一下取消，整筆撥進彩池），可選擇不押。只有這局有押 JP 時才發 2 張 JP CARDS，放在 JP 注區旁；沒押就不發、不顯示。
- 6-Card Bonus 須先押 Ante 或 Pair Plus；用玩家與莊家各 3 張取最好 5 張，棄牌仍結算。
- 押注完成後按「開始」才發牌。
- 有下 Ante 時，看牌後可跟注等額 Play，或棄牌。
- 桌布為深酒紅絨布。注區由靠莊家到靠玩家為紅色 JP 圓盤、並排的 Pair Plus 與 6 Card Bonus 圓圈、Ante 菱形，以及菱形套方框的 Play。桌布印白色小字賠率。
- 下注時 JP 感應器是暗的。按開始後若有押 JP，莊家先收走籌碼，感應器亮紅燈，彩池增加整筆押注，然後才發牌。下一局燈熄滅。
- 有押 JP 時多發 2 張蓋著的 JP CARDS，放在感應器旁。玩家咪牌後若跟注，莊家的 3 張牌浮到最上層放大，從右到左一張一張翻開，翻完放回桌面並結算主遊戲；最後 JP 牌用同樣方式逐張翻開，第二張翻開後玩家的三張底牌也拉上來排在下方，五張同時亮著，中獎時用藍框標出成牌的那幾張、其餘變暗，看完再結算 JP（`src/ui/revealView.ts`、`src/ui/jackpotShow.ts`）。JP 開牌途中點一下畫面任何地方，會直接跳到五張一起亮著的結果，那一下不會按到下面的注區或按鈕。棄牌時莊家與 JP 的牌在桌上原位同時翻開；有押 JP 時再浮起五張給玩家看，標示棄牌不賠，然後結算。
- 可切換咪牌或直接開牌。咪牌時玩家的三張牌蓋著發到桌上，接著手自動進場拿起來、翻到第一張，不用再點（`src/game/autoSqueeze.ts`）。兩隻手一次拿三張疊牌放大，往右慢慢拉，牌只會左右移動：第二張的角標（數字和下面的小花色）跟真牌一樣一起被第一張逐步讓出，數字露出左邊約 65% 時會卡一下（約 0.15 秒），同一個手勢繼續拉就會露出第三張，第二張的數字也同時開到完整。放手時牌停在原處，也可以往回推。快速右滑或「全部打開」會把三張攤開放回牌桌。
- 52 張牌面依實體牌的照片重做：花色的位置、大小、正反方向，角標數字的字型與粗細，都是把照片校正成 2.5:3.5 的正面後量出來的，數據在 `src/ui/cardArt/cardLayout.ts`。J、Q、K 的人物使用 Wikimedia Commons 的「English pattern playing cards deck」SVG（作者 Dmitry Fomin，CC0 公共領域），等比放進牌框，不拉伸；原檔與授權說明在 `public/cards/`。黑桃 A 為自家「HB POKER CLUB」圖樣。
- 牌背為程式繪製的菱格：白底、水滴與菱形花紋、白色小方塊，滿版無邊框。第一局用賭場紅，之後每局紅藍交替；JP CARDS 跟該局同一顏色。深藍只取牌盒印刷藍，不含任何商標。
- 結算在桌面上派彩（決策者 2026-12-30 16:13，先在這個遊戲試做）：輸的籌碼先一路滑到莊家牌的下緣才消失，再從同一個地方把贏的籌碼一疊接一疊推到各注區旁邊，到位後用大字標淨贏多少，全部最長約 1.6 秒；Pair Plus、Ante、Play 的派彩在注區左邊，6 Card 在右邊（有發 JP 牌時，Pair Plus 的派彩放在 JP 牌下方）；平手的注留在原位並標「平手」；Ante Bonus 沒有注區，放在 Ante 派彩的左下並標名稱。停 0.6 秒後，檯面上玩家的籌碼全部飛進左下「籌碼」框，框上浮出實際收回的總額，數字往上加到最新餘額，注區旁的金額、平手與輸的小紅字同時淡出（全輸也會清）；有押 JP 時等 JP 派完才收。JP 有賠付時，主注先照常派完，五張牌型確定後就跳出慶祝面板，按「確認」後才推 JP 的賠付並把全部籌碼收回；面板上金額從 0 跳到 JP 賠付總額，煙火、彩帶與光芒一直循環到按「確認」為止，期間蓋住整個桌面；系統設定為減少動態效果時只有面板（`src/ui/jpCelebration.ts`，與另一款遊戲整檔相同）。棄牌局在玩家牌型後面標「（棄牌）」。順序固定是收輸的、賠贏的、全部收回，前一步做完才做下一步；進行中點任何地方直接到最終狀態，那一下不會按到注區或按鈕（`src/ui/tapCatcher.ts`），JP 還沒開時則只跳到主注派完。一疊最多 5 顆，金額以數字為準。不另外顯示整局合計（決策者 2026-12-30 17:28）。有押 JP 時，JP 開完才把派彩放到 JP 圓盤上。按「下一局」或「重複下注」立刻清桌（金額來自 `src/ui/settlement.ts`，位置與節奏在 `src/ui/payout.ts`，動畫在 `src/ui/payoutView.ts`）。
- 下注時按住有籌碼的注區 1 秒，那一區會整個清掉、籌碼退回；短按是加注，手指移開就取消（`src/game/betPress.ts`，數值在 `src/ui/sharedLayout.ts`，兩個遊戲相同）。
- 結算後「重複下注」和下注時的「開始」在同一個位置：按一次放好上一局的注，同一處再按一次就開始；籌碼不足會提示。「下一局」在左邊（`src/ui/footerButtons.ts`）。
- 畫面上方的「賠率表」可隨時查看 Ante Bonus、Pair Plus、6-Card Bonus 與 JP 賠率。
- 「規則說明」頁有完整玩法。
- 「重置籌碼」會把籌碼恢復為 10,000。

起始籌碼與目前籌碼存在瀏覽器 `localStorage`。共用彩池使用固定 key `shared-poker-jp-v1`，方便之後與同一網站下的其他撲克遊戲共用。

## 牌面給其他遊戲共用

複製這些檔案就能用，都不依賴 Phaser：

- `public/cards/`：12 個人頭牌 SVG 與 `CREDITS.md`
- `src/ui/cardArt/cardFaces.ts`：載入與畫牌
- `src/ui/cardArt/cardLayout.ts`：花色排列、角標字形與尺寸
- `src/ui/cardArt/pen.ts`：顏色與畫筆
- `src/ui/cardArt/aceOfSpades.ts`：黑桃 A 圖樣

唯一的外部型別是 `Card { rank: 2–14, suit: 's' | 'h' | 'd' | 'c' }`。用法：

```ts
await loadCardFaces(cards);            // 開局前載入一次；網頁不在根目錄時，第二個參數給 cards/ 的路徑
ctx.scale(width / 750, height / 1050); // 畫布比例必須是 2.5:3.5
drawFace(ctx, { rank: 13, suit: 'c' });
```

底色、圓角與牌邊由呼叫端畫，可參考 `src/ui/cards.ts` 的 `drawCard`。黑桃 A 用到 Rye 字型，要先載入。

## 設定

賠率與金額集中在：

- `src/config/payouts.ts`：Ante Bonus、Pair Plus、6-Card Bonus、JP 賠率
- `src/config/game.ts`：起始籌碼、最低押注、籌碼面額、JP 押注、彩池起始值與撥入比例（`JACKPOT_POOL_RATE`，預設 100%）、咪牌卡點位置、停頓時間與快速滑動門檻
- `src/ui/sharedLayout.ts`：下方籌碼、按鈕與結算面板的尺寸，和 Ultimate Texas Hold'em 用同一份，改了兩邊都要改
- `src/ui/hands.ts`：咪牌時手部圖層的位置；圖檔在 `public/hands/`
- `tools/cut_video_hands.py`：把咪牌影片裡的真手去背，切成牌前、牌後四個圖層，`python tools/cut_video_hands.py 影片 public/hands`，再把印出的位置貼進 `src/ui/hands.ts`。需要 ffmpeg、numpy、scipy、Pillow；原始影片不放進專案
- `tools/render_hands.py`：先前自製的手部立體模型與算圖程式，留著備用，目前畫面沒有使用
