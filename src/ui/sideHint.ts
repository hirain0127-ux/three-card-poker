/**
 * 各種咪法的提示文字。都不看牌，才不會洩漏點數。
 * 方向不寫字，進入每種咪法時用箭頭滑一次（決策者 2027-01-01 21:56），見 hintArrow.ts。
 */

/** 每一種咪法、每個階段的提示最後都加這一行，之後的咪角也要（決策者 2027-01-01 18:59）。 */
export const FAST_OPEN = '快速拉 直接開牌';

/** 邊咪的問句；要換文案只改這裡（決策者 2027-01-01 18:54）。 */
export const SIDE_ASK = '吹？還是頂？';

/** 有沒有第四種「咪角」。true：邊咪點兩下換到咪角；false：邊咪點兩下直接開牌（決策者 2027-01-01 19:34 起開啟）。 */
export const HAS_CORNER_SQUEEZE: boolean = true;

/** 咪角的提示；要換文案只改這裡。 */
export const CORNER_HINT = `點兩下開牌\n${FAST_OPEN}`;

/** 邊咪的提示，拉到哪裡都一樣（決策者 2027-01-01 22:33）。 */
export function sideHint(hasCorner = HAS_CORNER_SQUEEZE): string {
  return `${SIDE_ASK}\n${hasCorner ? '點兩下 咪角' : '點兩下開牌'}\n${FAST_OPEN}`;
}

const CHANGE = `點兩下換咪牌方式\n${FAST_OPEN}`;
/** 往右咪：還沒看到第二張、看到之後、三張都看過。 */
export const SLIDE_HINTS = [CHANGE, `看第三張\n${CHANGE}`, `點兩下開牌\n${FAST_OPEN}`] as const;
/** 橫式往下咪。 */
export const LAST_HINT = CHANGE;
