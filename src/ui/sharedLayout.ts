/**
 * 兩個遊戲（Ultimate Texas Hold'em、Three Card Poker）共用的下方版面與結算樣式。
 * 相對間距要一模一樣；改間距時另一邊也要跟著改。
 *
 * HB Casino Club 內 Three Card Poker 的下方整組（籌碼盤、餘額框、
 * 清除／開始／重複下注按鈕列、收回浮字）比原版整體上移 88 單位
 * （2026-12-31）：原版按鈕底邊離舞台底只有 28 單位（手機上約
 * 14px），21:9 手機的系統導覽列直接壓住按鈕列。上移後按鈕底邊
 * 離底 116 單位（360px 寬約 58px、393px 寬約 63px），預留導覽
 * 安全距離，首屏可按不用滑動；整組一起移，彼此間距不變，玩法、
 * 籌碼與 JP 都不動。Ultimate Texas Hold'em 那份維持原值不跟移。
 *
 * 單位：舞台寬固定為 720，1 單位 = 畫面寬的 1/720。
 * 直向位置一律從舞台底邊往上量，所以舞台高度不同時下方仍然一致。
 */
export const SHARED_FOOTER = {
  /** 三顆籌碼在右下直排，由上到下 100、500、1000。 */
  chips: {
    x: 638,
    fromBottom: [484, 368, 252],
    /** 貼圖顯示尺寸，可見圓盤為其 0.875 倍。 */
    size: 88,
    selectedSize: 104,
    /** 觸控圓的半徑；相鄰兩顆不重疊。 */
    hitRadius: 56,
    glow: { radius: 50, fill: 0xffe082, fillAlpha: 0.26, stroke: 0xfff3bf, strokeWidth: 4, strokeAlpha: 0.95 },
  },
  /** 每顆按鈕同寬，不管兩顆或三顆都整組置中。 */
  buttons: { fromBottom: 148, w: 184, h: 64, gap: 14, fontSize: 24 },
  /** 某一格換成另一顆按鈕後，這段時間內按下的都不算，免得連按一次跳兩步（決策者 2026-12-30 17:58）。 */
  buttonSwapGuardMs: 300,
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
  fromBottom: 208,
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

/** 賭場式派彩（決策者 2026-12-30 16:27、16:30）：先收輸的，再從莊家推贏的到注區旁。 */
export const SHARED_PAYOUT = {
  /** 一疊最多幾顆、每顆往上錯開多少；超過就看旁邊的數字。 */
  pileMax: 5,
  lift: 7,
  /** collect、push 是滑過桌面的時間；fade 是收到莊家後才淡出；pop 是金額彈出（毫秒）。 */
  timing: { collect: 450, collectStagger: 60, push: 600, stagger: 100, fade: 100, pop: 200 },
  ease: 'Quad.easeOut',
  /** 移動中的影子，到位時收掉。 */
  shadow: { x: 7, y: 15, alpha: 0.42 },
  /** 注區旁的字級與最粗的描邊。 */
  text: { win: 42, push: 32, tag: 18, stroke: 8, outline: '#1c0a0c' },
} as const;

/** 派彩看完後，玩家的籌碼全部收回左下「籌碼」框（決策者 2026-12-30 16:32）。 */
export const SHARED_COLLECT = {
  /** 賠付完停在桌上，玩家按這顆（正中那格，收完換回「重複下注」）或點桌面才收（決策者 2026-12-30 19:19）。 */
  buttonText: '收回籌碼',
  /** 全輸、桌上沒有可收的籌碼時，收完輸的停多久才淡掉小紅字（毫秒）。 */
  pauseMs: 600,
  /** 每一疊飛多久、下一疊晚多久出發。 */
  flyMs: 450,
  staggerMs: 50,
  ease: 'Quad.easeOut',
  /** 到框時縮到多大；路程最後這一段才淡掉。 */
  endScale: 0.35,
  fadeFrom: 0.7,
  /** 第一疊到框時開始加，數字滾動多久。 */
  rollMs: 600,
  /** 開始收的同時，注區旁的「+金額」「平手」與輸的小紅字一起淡出多久；全輸沒得收時也停 pauseMs 後淡出。 */
  labelFadeMs: 300,
  /** 框上方的「+收回總額」：開始收就浮出，數字加完後淡出。底色與籌碼框相同、沒有框線。 */
  float: { x: 143, fromBottom: 260, fontSize: 38, color: '#ffe082', stroke: '#1c0a0c', strokeWidth: 8, h: 44, padX: 16, rise: 16, popMs: 200, fadeMs: 200 },
} as const;

/**
 * JP 中獎的慶祝面板（決策者 2026-12-30 17:36）：收回籌碼後彈出，煙火、光芒、彩帶一直循環到按「確認」。
 * 面板中心在舞台高度的 centerY，其他 y 都是離面板中心的距離。
 */
export const SHARED_JP_CELEBRATION = {
  centerY: 0.45,
  depth: 30,
  /** 蓋住整個桌面，也吃掉所有點擊。 */
  dim: { color: 0x4a0714, alpha: 0.78 },
  panel: { w: 600, h: 520, radius: 36, top: '#c4182a', bottom: '#5e0815', border: '#ffd76a', borderW: 8, inner: '#b8862b', innerGap: 14, glow: 44, popMs: 380, popFrom: 0.5 },
  title: { text: 'JP 中獎', y: -172, fontSize: 76, top: '#fffbe0', bottom: '#ffb91f', stroke: '#4a0610', strokeW: 10, star: '★', starX: 226, starSize: 44 },
  hand: { y: -84, fontSize: 38, color: '#fff4d6' },
  /** 金額從 0 跳到實際賠付，跳完放大彈一下。 */
  amount: { y: 26, fontSize: 96, maxW: 520, top: '#fffbe0', bottom: '#ffc72e', stroke: '#4a0610', strokeW: 12, countMs: 1400, popScale: 1.22, popMs: 180 },
  button: { text: '確認', y: 172, w: 300, h: 92, radius: 46, top: '#fff0a8', bottom: '#f0a500', border: '#fffbe0', borderW: 4, fontSize: 40, color: '#7a0c18', pulse: 1.05, pulseMs: 620 },
  /** 面板背後旋轉的光芒。 */
  rays: { radius: 620, count: 14, color: '255,214,102', alpha: 0.7, turnMs: 15000 },
  /** 每 everyMs 開一朵，照 spots 輪流；x、y 為舞台寬高的比例，都在面板外圍。 */
  fireworks: {
    everyMs: 200,
    perBurst: 36,
    maxAlive: 260,
    spots: [
      { x: 0.2, y: 0.16 },
      { x: 0.82, y: 0.72 },
      { x: 0.8, y: 0.13 },
      { x: 0.18, y: 0.74 },
      { x: 0.5, y: 0.09 },
      { x: 0.5, y: 0.83 },
    ],
    colors: [0xffe082, 0xff8a65, 0x8fdcff, 0xf48fb1, 0xfff8e1],
    spark: { size: 28, lifeMs: 900, speedMin: 90, speedMax: 340, gravity: 170, alpha: 0.95, endScale: 0.3 },
  },
  /** 彩帶從上緣飄下來；與煙火合計最多 350 顆。 */
  confetti: { everyMs: 55, maxAlive: 90, w: 12, h: 20, lifeMs: 4600, speedMin: 260, speedMax: 420, drift: 60, spin: 260, colors: [0xffd54f, 0xff5252, 0xfff8e1, 0xffab40, 0xf48fb1] },
} as const;

/** 一排 count 顆按鈕的中心 x。 */
export function buttonRow(count: number): number[] {
  const { w, gap } = SHARED_FOOTER.buttons;
  return Array.from({ length: count }, (_, i) => 360 + (i - (count - 1) / 2) * (w + gap));
}

/**
 * JP 感應燈亮起時的大小與脈動，照另一款（決策者 2026-12-30 19:10）。
 * 漸層在 jpLamp.ts，與另一款逐字相同；柔光會淡淡地超出 JP 圓。
 */
export const SHARED_JP_LAMP = {
  /** 燈比 JP 圓小多少。 */
  inset: 2,
  /** 光暈在 1 與這個倍數之間來回。 */
  pulse: 1.14,
  pulseMs: 700,
  ease: 'Sine.InOut',
} as const;

/**
 * 牌桌空白處的手勢（決策者 2026-12-30 20:44、20:45、20:48）：下注時雙擊＝開始、往上滑＝重複下注；
 * 決定時往上滑＝棄牌，德州翻牌前、翻牌改成雙擊＝過牌；等待收回時往上滑＝收回並重複下注。
 * 距離都是舞台單位（寬 720）；直式手機上 2 單位約等於 1px。
 */
export const SHARED_GESTURE = {
  /** 兩下按下的時間最多隔多久、最多離多遠；一下按住超過 ms 也不算。 */
  doubleTap: { ms: 450, radius: 90 },
  /** 往上至少滑多遠、直向至少是橫向的幾倍、從按下到放開最多多久；放開時才判定。 */
  swipeUp: { minUp: 90, steep: 1.5, maxMs: 900 },
  /** 手指離按下的點超過這個距離就是滑動，不算點擊。 */
  moveTolerance: 24,
  /** 押注區外多留這一圈也不算空白處，免得想點押注區卻點歪。 */
  spotMargin: 24,
  /** 成功時牌桌中間的字，y 是舞台高度的比例：停一下再淡出。減少動態效果時同樣時間後直接消失。 */
  word: { x: 360, y: 0.41, fontSize: 88, color: '#ffe082', stroke: '#1c0a0c', strokeWidth: 12, depth: 60, holdMs: 400, fadeMs: 300 },
  /** 手指放開的位置擴散的一圈；減少動態效果時沒有。 */
  ripple: { from: 14, to: 56, width: 5, color: 0xffe082, ms: 350 },
} as const;
