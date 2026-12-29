/**
 * 兩個遊戲（Ultimate Texas Hold'em、Three Card Poker）共用的下方版面與結算樣式。
 * 數值要一模一樣；改這裡時另一邊也要跟著改。
 *
 * 單位：舞台寬固定為 720，1 單位 = 畫面寬的 1/720。
 * 直向位置一律從舞台底邊往上量，所以舞台高度不同時下方仍然一致。
 */
export const SHARED_FOOTER = {
  /** 三顆籌碼在右下直排，由上到下 100、500、1000。 */
  chips: {
    x: 638,
    fromBottom: [396, 280, 164],
    /** 貼圖顯示尺寸，可見圓盤為其 0.875 倍。 */
    size: 88,
    selectedSize: 104,
    /** 觸控圓的半徑；相鄰兩顆不重疊。 */
    hitRadius: 56,
    glow: { radius: 50, fill: 0xffe082, fillAlpha: 0.26, stroke: 0xfff3bf, strokeWidth: 4, strokeAlpha: 0.95 },
  },
  /** 每顆按鈕同寬，不管兩顆或三顆都整組置中。 */
  buttons: { fromBottom: 60, w: 184, h: 64, gap: 14, fontSize: 24 },
} as const;

/** 結算：先在畫面正中間彈出大字，停一下再移到牌的下方，牌與籌碼都看得到。 */
export const SHARED_SETTLE = {
  w: 632,
  h: 300,
  radius: 16,
  fill: 0x07211a,
  fillAlpha: 0.95,
  stroke: 0xd4b15a,
  strokeWidth: 3,
  /** 停下來時，上緣距離最下面那排牌的底邊。 */
  belowCards: 28,
  verdict: { y: 52, fontSize: 60 },
  caption: { y: 101, fontSize: 20 },
  /** 分隔線。 */
  rules: [120, 222],
  bets: { labelY: 141, wordY: 170, amountY: 200, labelSize: 20, wordSize: 26, amountSize: 22, pad: 10 },
  hands: { y: [244, 276], fontSize: 21 },
  colors: { win: '#ffe082', lose: '#ff9c8f', push: '#f7f3e8', label: '#f4e4b3', muted: '#8fa89b' },
  /** 正中間彈出、停留、移到定位的時間（毫秒）。點一下面板可跳過停留。 */
  popMs: 220,
  holdMs: 1200,
  settleMs: 320,
} as const;

/** 一排 count 顆按鈕的中心 x。 */
export function buttonRow(count: number): number[] {
  const { w, gap } = SHARED_FOOTER.buttons;
  return Array.from({ length: count }, (_, i) => 360 + (i - (count - 1) / 2) * (w + gap));
}
