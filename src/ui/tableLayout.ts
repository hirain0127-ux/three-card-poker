import { GAME_HEIGHT } from '../config/game';
import { SHARED_BALANCE, SHARED_FOOTER } from './sharedLayout';

const CARD_ASPECT = 2.5 / 3.5;
/** 三張牌剛好排滿桌面寬度時的高度。 */
const MAX_CARD_HEIGHT = 306;
/** 牌以外的東西用最小尺寸時需要的高度。 */
const COMPACT_REST = 786;
/** 牌桌由上到下的位置。先把高度給牌，牌排滿寬度後再放大注區。籌碼與按鈕在 sharedLayout。 */
export function tableLayout(height: number) {
  const cardHeight = Math.min(MAX_CARD_HEIGHT, Math.floor((height - COMPACT_REST) / 2));
  const cardWidth = cardHeight * CARD_ASPECT;
  const cardGap = 10;
  const spare = height - COMPACT_REST - cardHeight * 2;
  const grow = Math.min(1, Math.max(0, spare / 150));
  const radius = Math.round(48 + 9 * grow);
  /** 菱形內切圓直徑等於注區內徑時的半對角。 */
  const diamondHalf = Math.round(radius * Math.SQRT2);
  // 最後一項是留給下方的高度，放牌區的位置靠它定案，不要改
  const grown = (radius - 48) * 2 + (diamondHalf - 68) * 4 + Math.round(18 * grow) * 1.125;
  const gap = Math.max(0, Math.floor((spare - grown) / 3));

  const titleY = 104 + Math.floor(gap / 2);
  const dealerLabelY = titleY + 28 + Math.floor(gap / 2);
  const dealerTop = dealerLabelY + 14;
  const dealerBottom = dealerTop + cardHeight;
  const playerTop = dealerBottom + 72;
  const playerBottom = playerTop + cardHeight;
  const betsTop = playerBottom + gap;
  const jpY = betsTop + 4 + radius;
  const anteY = jpY + radius + 4 + diamondHalf;
  const playBox = diamondHalf * 2 + 16;
  const playY = anteY + diamondHalf - 24 + playBox / 2;
  const circleY = betsTop + 28 + radius;
  const rowWidth = cardWidth * 3 + cardGap * 2;
  const jpCards = { x: 98, y: betsTop + 80, labelY: betsTop + 14, scale: 76 / cardWidth };
  const jpBottom = jpCards.y + (cardHeight * jpCards.scale) / 2;
  const { chips } = SHARED_FOOTER;
  const chipsTop = height - chips.fromBottom[0] - chips.glow.radius;
  /** 左側兩段賠率放在 JP 牌與剩餘籌碼之間的正中間。 */
  const leftPrints = (jpBottom + height - SHARED_BALANCE.fromBottom - SHARED_BALANCE.h / 2) / 2;
  // 下方整組上移預留導覽安全距離後（sharedLayout），短舞台上籌碼盤
  // 與注區列之間的空檔變小；Pair Plus 絲印字右側上方是空的（注區
  // 都在它左邊），縮放下限 0.7 讓它往上伸展也不會壓到籌碼盤，
  // 不會縮成一團看不清。
  const pairScale = Math.min(1, Math.max(0.7, (chipsTop - betsTop) / 150));

  return {
    cardHeight,
    cardWidth,
    cardGap,
    rowLeft: 360 - rowWidth / 2,
    rowRight: 360 + rowWidth / 2,
    titleY,
    dealerLabelY,
    dealerY: dealerTop + cardHeight / 2,
    arcY: dealerBottom + 14,
    playerLabelY: dealerBottom + 57,
    playerY: playerTop + cardHeight / 2,
    playerBottom,
    amountY: betsTop + 14,
    radius,
    diamondHalf,
    jpY,
    pair: { x: 236, y: circleY },
    sixCard: { x: 484, y: circleY },
    jpCards,
    anteY,
    play: { y: playY, box: playBox },
    /** 絨布上的賠率字：左邊 6 Card 與 Ante Bonus，右邊 Pair Plus 在籌碼上方。 */
    prints: {
      // 餘額框上移後 JP 牌與餘額框之間的空檔變小，兩段字靠攏一點，
      // 短舞台上也不會被餘額框蓋住最後一行。
      sixCardY: leftPrints - 50,
      anteBonusY: leftPrints + 70,
      pairY: chipsTop - 10 - 58 * pairScale,
      pairScale,
    },
  };
}

export type TableLayout = ReturnType<typeof tableLayout>;

export const LAYOUT = tableLayout(GAME_HEIGHT);

/** 各注區共用的內徑。圓圈、JP 圓盤、菱形內切圓都用這個尺寸。 */
export const SPOT_INNER_DIAMETER = LAYOUT.radius * 2;
/** 注區籌碼直徑，約為內徑的 89%。 */
export const SPOT_CHIP_SIZE = Math.round(SPOT_INNER_DIAMETER * 0.89);
/** JP 紅色圓盤半徑，內徑與其他注區相同。 */
export const JP_SENSOR_RADIUS = LAYOUT.radius;
/** 圓盤實際看得到的半徑，貼圖外圍留了 1/8 給影子。燈與光暈以這個為準，跟另一款的 JP 圓相同。 */
export const JP_DISC_RADIUS = JP_SENSOR_RADIUS * 0.875;
