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

/**
 * 結算：面板直接在最下面那排牌的下方彈出，先只有放大的輸贏與總額，停一下再縮回上緣、列出各注。
 * 位置從頭到尾不變，彈出與停留時也不會蓋到牌。
 */
export const SHARED_SETTLE = {
  w: 632,
  h: 300,
  radius: 16,
  fill: 0x07211a,
  fillAlpha: 0.95,
  stroke: 0xd4b15a,
  strokeWidth: 3,
  /** 上緣距離最下面那排牌的底邊。 */
  belowCards: 28,
  verdict: { y: 52, fontSize: 60 },
  caption: { y: 101, fontSize: 20 },
  /** 分隔線。 */
  rules: [120, 222],
  bets: { labelY: 141, wordY: 170, amountY: 200, labelSize: 20, wordSize: 26, amountSize: 22, pad: 10 },
  hands: { y: [244, 276], fontSize: 21 },
  colors: { win: '#ffe082', lose: '#ff9c8f', push: '#f7f3e8', label: '#f4e4b3', muted: '#8fa89b' },
  /** 停留時的大字：倍率（太長就縮到左右各留 margin），以及大字與「本局合計」在面板高度的比例位置。 */
  pop: { scale: 1.4, margin: 24, verdictY: 0.42, captionY: 0.74 },
  /** 彈出、停留、大字縮回並淡入各注的時間（毫秒）。點一下面板可跳過停留。 */
  popMs: 220,
  holdMs: 1200,
  settleMs: 320,
} as const;

/**
 * 左下的「籌碼 9,600」：任何階段都在同一個位置。
 * 標題加數字寬度超過 maxTextW 就一起等比縮小，底框不變寬。
 */
export const SHARED_BALANCE = {
  x: 143,
  fromBottom: 120,
  w: 214,
  h: 44,
  radius: 12,
  fill: 0x07211a,
  fillAlpha: 0.95,
  stroke: 0xd4b15a,
  strokeWidth: 2,
  label: '籌碼',
  labelSize: 20,
  amountSize: 36,
  /** 標題與數字的間距。 */
  gap: 8,
  color: '#ffe082',
  maxTextW: 198,
} as const;

/** 下注時按住注區上的籌碼，時間到就把那一區整個拿掉。 */
export const SHARED_LONG_PRESS = {
  /** 按住多久就把那一區清掉（毫秒）。 */
  ms: 1000,
  /** 按下後多久才開始顯示進度，短按加注時不會閃一下。 */
  showAfterMs: 120,
  /** 手指離按下的點超過這個距離（舞台單位）就算拖曳，取消。 */
  dragTolerance: 24,
  /** 籌碼從 1 淡到這個透明度。 */
  fadeTo: 0.3,
  /** 押注區外圈的進度環，由正上方順時針畫滿；半徑為押注區半徑加 offset。 */
  ring: { offset: 7, width: 7, color: 0xffe082, alpha: 1, track: 0x07211a, trackAlpha: 0.7 },
} as const;

/** 一排 count 顆按鈕的中心 x。 */
export function buttonRow(count: number): number[] {
  const { w, gap } = SHARED_FOOTER.buttons;
  return Array.from({ length: count }, (_, i) => 360 + (i - (count - 1) / 2) * (w + gap));
}
