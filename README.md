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

瀏覽器開啟終端機顯示的本機網址。畫面以手機直式為優先，也會自動縮放到不同尺寸；桌機瀏覽器同樣可以玩。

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

- 先選籌碼（100 / 500 / 1000），再點 Ante、Pair Plus、JP 或 6-Card Bonus 注區。
- 每個有押的注區至少 100，且須為 100 的倍數。JP 固定押 100，可選擇不押。只有這局有押 JP 時才發 2 張 JP CARDS，放在 JP 注區旁；沒押就不發、不顯示。
- 6-Card Bonus 須先押 Ante 或 Pair Plus；用玩家與莊家各 3 張取最好 5 張，棄牌仍結算。
- 押注完成後按「開始」才發牌。
- 有下 Ante 時，看牌後可跟注等額 Play，或棄牌。
- 注區依紐澤西與麻州牌桌規範，由靠莊家到靠玩家為 Play、Ante、Pair Plus；6-Card Bonus 在 Pair Plus 旁，JP 為另一側的圓形感應區。
- 可切換咪牌或直接開牌。咪牌時三張疊牌放大，往右拉開；第二張露出約三成時會卡一點，再一起拉開第三張。快速右滑或「全部打開」可結束。
- 結算後可按「重複下注」，用上一局相同注碼再下一局；籌碼不足會提示。
- 畫面上方的「賠率表」可隨時查看 Ante Bonus、Pair Plus、6-Card Bonus 與 JP 賠率。
- 「規則說明」頁有完整玩法。
- 「重置籌碼」會把籌碼恢復為 10,000。

起始籌碼與目前籌碼存在瀏覽器 `localStorage`。共用彩池使用固定 key `shared-poker-jp-v1`，方便之後與同一網站下的其他撲克遊戲共用。

## 設定

賠率與金額集中在：

- `src/config/payouts.ts`：Ante Bonus、Pair Plus、6-Card Bonus、JP 賠率
- `src/config/game.ts`：起始籌碼、最低押注、籌碼面額、JP 押注、彩池起始值與撥入比例、咪牌快速滑動門檻
