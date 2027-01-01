/** 遊戲與共用彩池設定。之後若要改賭場規則，優先改這裡。 */

export const GAME_ID = 'three-card-poker';

/** 新玩家與按「重置」後的籌碼（決策者 2026-12-30 19:56）。已有存檔的餘額不動。兩款遊戲相同。 */
export const STARTING_BANKROLL = 20_000;

export const BANKROLL_STORAGE_KEY = 'three-card-poker-bankroll-v1';

export const CHIP_DENOMINATIONS = [100, 500, 1000] as const;

export type ChipDenomination = (typeof CHIP_DENOMINATIONS)[number];

/** 每個有押的注區最低金額，且必須是此值的倍數。 */
export const MIN_BET = 100;

export const BET_UNIT = 100;

/** JP 固定押注金額，不可加碼（決策者 2026-12-30 17:49）。兩款遊戲共用彩池，金額要相同。 */
export const JACKPOT_WAGER = 300;

export const JACKPOT_STORAGE_KEY = 'shared-poker-jp-v1';

/** 彩池起始值（被拿走 100% 後重置回此值）。 */
export const JACKPOT_SEED = 1_000_000;

/** JP 押注撥進彩池的比例。1 代表整筆押注都進池，可在這裡調整。 */
export const JACKPOT_POOL_RATE = 1;

/** 每一注 JP 撥進彩池的金額。 */
export const JACKPOT_CONTRIBUTION = Math.round(JACKPOT_WAGER * JACKPOT_POOL_RATE);

export const GAME_WIDTH = 720;
/** 原始設計高度。瞇牌與彈出視窗以此為準，再置中到實際高度。 */
export const DESIGN_HEIGHT = 1280;

/** 最長的手機畫面，遮罩和手都要蓋得到這麼高。 */
export const MAX_GAME_HEIGHT = 1600;

/** 直式手機把畫面高度撐滿，不留上下黑邊；橫式或桌機維持原始比例。 */
export function gameHeightFor(width: number, height: number): number {
  if (!(width > 0) || height / width < 1.2) {
    return DESIGN_HEIGHT;
  }
  return Math.min(MAX_GAME_HEIGHT, Math.max(1200, Math.round((GAME_WIDTH * height) / width)));
}

/**
 * 載入後手機轉向時的畫布高度。牌桌照載入時的高度排好就不動；
 * 橫著載入再轉直式時上下加高，瞇牌的手才不會在畫面中間被切平。
 */
export function canvasHeightFor(width: number, height: number, loadedHeight: number): number {
  return Math.max(loadedHeight, gameHeightFor(width, height));
}

export const GAME_HEIGHT = measureGameHeight();

/** 以原始高度排好的畫面要往下移多少才會置中。 */
export const DESIGN_OFFSET_Y = (GAME_HEIGHT - DESIGN_HEIGHT) / 2;

function measureGameHeight(): number {
  if (typeof window === 'undefined') {
    return DESIGN_HEIGHT;
  }
  const parent = document.getElementById('game');
  return gameHeightFor(parent?.clientWidth || window.innerWidth, parent?.clientHeight || window.innerHeight);
}

/**
 * Phaser 預設會把每格時間壓到約 16 毫秒（剛載入、切回分頁，或每秒不到 5 格時），
 * 慢的手機上開牌會變成慢動作。關掉後計時一律照實際時間走。
 */
export const GAME_FPS = { smoothStep: false };

export const SQUEEZE_STORAGE_KEY = 'three-card-poker-squeeze-v1';

/** 瞇牌快速右滑結束的速度門檻，單位為遊戲座標像素／毫秒。 */
export const SQUEEZE_FLING_VELOCITY = 1.6;

/** 快速右滑至少要滑過的距離，太短的抖動不算。 */
export const SQUEEZE_FLING_MIN_DISTANCE = 70;

/** 只看放手前這段時間的平均速度。 */
export const SQUEEZE_FLING_WINDOW_MS = 100;

/** 完整露出左上角數字和小花色所需的牌寬比例。 */
export const SQUEEZE_INDEX_RATIO = 0.14;

/** 瞇牌時牌的傾斜角度（度）：牌擺正，照影片裡拿正後瞇牌那段，跟 tools/cut_video_hands.py 的 TILT 一致。 */
export const SQUEEZE_TILT_DEG = 0;

/**
 * 第一張的牌邊拉到第二張數字的幾成就「卡一點」，接著可以瞇第三張。
 * 第一張的圓角旁會多露出一點數字頂端，所以依每個字的形狀各自調整，
 * 連圓角旁一起算是數字寬度的 66–67%，再扣掉牌邊陰影，看得到約 65%。
 * 改了 SQUEEZE_TILT_DEG 要重算，tests/squeeze.test.ts 會檢查。
 */
export const SQUEEZE_CATCH_PORTIONS = {
  2: 0.67,
  3: 0.668,
  4: 0.668,
  5: 0.668,
  6: 0.67,
  7: 0.668,
  8: 0.668,
  9: 0.67,
  10: 0.67,
  11: 0.668,
  12: 0.668,
  13: 0.67,
  14: 0.668,
} as const;

/** 牌緣外圍透明的一圈（牌寬比例），看得到的牌邊比圖片邊緣往內這麼多。 */
export const SQUEEZE_EDGE_INSET = 1.5 / 750;

/** 第三張左側最多露出的牌寬比例，中間的大花色仍被上一張擋住。 */
export const SQUEEZE_MAX_PEEK_RATIO = 0.144;

/**
 * 往右咪的行程倍率（決策者 2027-01-01 18:15：右拉的行程再長一點）。
 * 第一張最遠拉到 (INDEX + MAX_PEEK) × 這個倍率；多出來的距離讓第二張多露一些，第三張露出的上限不變，只是更晚到。
 */
export const SQUEEZE_TRAVEL = 1.4;

/** 卡點停頓時間。 */
export const SQUEEZE_CATCH_PAUSE_MS = 150;

export const FONT_FAMILY =
  '"WenQuanYi Micro Hei", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';

export const CASINO_FONT =
  '"Noto Serif", "Liberation Serif", "WenQuanYi Micro Hei", serif';

/** 桌布標題用的西部展示字。 */
export const WESTERN_FONT = '"Rye", "Noto Serif", "Times New Roman", serif';

export function isValidSpotBet(amount: number): boolean {
  return amount === 0 || (amount >= MIN_BET && amount % BET_UNIT === 0);
}

export function formatAmount(value: number): string {
  return Math.round(value).toLocaleString('zh-TW');
}
