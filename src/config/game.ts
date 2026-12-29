/** 遊戲與共用彩池設定。之後若要改賭場規則，優先改這裡。 */

export const GAME_ID = 'three-card-poker';

export const STARTING_BANKROLL = 10_000;

export const BANKROLL_STORAGE_KEY = 'three-card-poker-bankroll-v1';

export const CHIP_DENOMINATIONS = [100, 500, 1000] as const;

export type ChipDenomination = (typeof CHIP_DENOMINATIONS)[number];

/** 每個有押的注區最低金額，且必須是此值的倍數。 */
export const MIN_BET = 100;

export const BET_UNIT = 100;

/** JP 固定押注金額，不可加碼。 */
export const JACKPOT_WAGER = 100;

export const JACKPOT_STORAGE_KEY = 'shared-poker-jp-v1';

/** 彩池起始值（被拿走 100% 後重置回此值）。 */
export const JACKPOT_SEED = 1_000_000;

/** JP 押注撥進彩池的比例。1 代表整筆押注都進池，可在這裡調整。 */
export const JACKPOT_POOL_RATE = 1;

/** 每一注 JP 撥進彩池的金額。 */
export const JACKPOT_CONTRIBUTION = Math.round(JACKPOT_WAGER * JACKPOT_POOL_RATE);

export const GAME_WIDTH = 720;
export const GAME_HEIGHT = 1280;

export const SQUEEZE_STORAGE_KEY = 'three-card-poker-squeeze-v1';

/** 咪牌快速右滑結束的速度門檻，單位為遊戲座標像素／毫秒。 */
export const SQUEEZE_FLING_VELOCITY = 1.6;

/** 快速右滑至少要滑過的距離，太短的抖動不算。 */
export const SQUEEZE_FLING_MIN_DISTANCE = 70;

/** 只看放手前這段時間的平均速度。 */
export const SQUEEZE_FLING_WINDOW_MS = 100;

/** 完整露出左上角數字和小花色所需的牌寬比例。 */
export const SQUEEZE_INDEX_RATIO = 0.158;

/** 第二張的數字開到幾成就「卡一點」，接著可以咪第三張。 */
export const SQUEEZE_CATCH_PORTION = 0.75;

/** 觸發卡點時，第二張露出的牌寬比例。 */
export const SQUEEZE_CATCH_RATIO = SQUEEZE_INDEX_RATIO * SQUEEZE_CATCH_PORTION;

/** 第三張左側最多露出的牌寬比例，中間的大花色仍被上一張擋住。 */
export const SQUEEZE_MAX_PEEK_RATIO = 0.16;

/** 卡點停頓時間。 */
export const SQUEEZE_CATCH_PAUSE_MS = 150;

export const FONT_FAMILY =
  '"WenQuanYi Micro Hei", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';

export const CASINO_FONT =
  '"Noto Serif", "Liberation Serif", "WenQuanYi Micro Hei", serif';

/** 桌布標題用的西部展示字。 */
export const WESTERN_FONT = '"Rye", "Noto Serif", "Times New Roman", serif';

/** 各注區共用的內徑。圓圈、JP 圓盤、菱形內切圓都用這個尺寸。 */
export const SPOT_INNER_DIAMETER = 90;

/** 注區籌碼直徑，約為內徑的 89%。 */
export const SPOT_CHIP_SIZE = 80;

/** JP 紅色圓盤半徑，內徑與其他注區相同。 */
export const JP_SENSOR_RADIUS = SPOT_INNER_DIAMETER / 2;

export function isValidSpotBet(amount: number): boolean {
  return amount === 0 || (amount >= MIN_BET && amount % BET_UNIT === 0);
}

export function formatAmount(value: number): string {
  return Math.round(value).toLocaleString('zh-TW');
}
