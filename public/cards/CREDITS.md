# 牌面來源與授權

這個資料夾的 12 個 SVG（J、Q、K）取自「English pattern playing cards deck」，內容沒有修改。
點數牌、角標數字與花色排列由程式依實體牌的比例畫，不使用這副牌的圖。

- 作者：Dmitry Fomin（Wikimedia Commons）
- 授權：CC0 1.0 Universal，公共領域貢獻宣告
  <https://creativecommons.org/publicdomain/zero/1.0/>
- 整副牌：<https://commons.wikimedia.org/wiki/File:English_pattern_playing_cards_deck.svg>
- 單張：`https://commons.wikimedia.org/wiki/File:<檔名>`，例如
  <https://commons.wikimedia.org/wiki/File:English_pattern_king_of_clubs.svg>
- 取得日期：2026-12-29。下載後逐張核對過 Commons 上的 SHA-1 與授權標記。

遊戲載入時才在記憶體裡換色、拿掉原圖的角標與角落花色，再把人物等比放進牌框（不拉伸）。
程式在 `src/ui/cardArt/cardFaces.ts`。
