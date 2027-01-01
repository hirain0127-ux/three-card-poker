/**
 * 各種咪法的提示文字。邊咪只看拉了多少，不看牌，才不會洩漏點數。
 * 方向不寫字，進入每種咪法時用箭頭滑一次（決策者 2027-01-01 21:56），見 hintArrow.ts。
 */
import { DEFAULT_SIDE_CONFIG, type SidePhase } from '../sideSqueeze/core';

/** 每一種咪法、每個階段的提示最後都加這一行，之後的咪角也要（決策者 2027-01-01 18:59）。 */
export const FAST_OPEN = '快速拉 直接開牌';

/** 邊咪的問句；要換文案只改這裡（決策者 2027-01-01 18:54）。 */
export const SIDE_ASK = '吹？還是頂？';

/** 有沒有第四種「咪角」。true：邊咪點兩下換到咪角；false：邊咪點兩下直接開牌（決策者 2027-01-01 19:34 起開啟）。 */
export const HAS_CORNER_SQUEEZE: boolean = true;

/** 咪角的提示；要換文案只改這裡。 */
export const CORNER_HINT = `點兩下開牌\n${FAST_OPEN}`;

const PULL: Record<SidePhase, string> = {
  sides: '',
  first: '再拉，看中間有沒有',
  second: '再拉，中間還有沒有',
};

export function sideHint(phase: SidePhase, hasCorner = HAS_CORNER_SQUEEZE): string {
  return [PULL[phase], SIDE_ASK, hasCorner ? '點兩下 咪角' : '點兩下開牌', FAST_OPEN].filter((line) => line !== '').join('\n');
}

/** 邊咪的每一句，和拉到哪裡（牌長的比例）開始換成這句。 */
export const SIDE_HINTS = (['sides', 'first', 'second'] as const).map((phase, index) => ({
  text: sideHint(phase),
  from: index === 0 ? 0 : DEFAULT_SIDE_CONFIG.stops[index - 1]!.at,
}));

const CHANGE = `點兩下換咪牌方式\n${FAST_OPEN}`;
/** 往右咪：還沒看到第二張、看到之後、三張都看過。 */
export const SLIDE_HINTS = [CHANGE, `看第三張\n${CHANGE}`, `點兩下開牌\n${FAST_OPEN}`] as const;
/** 橫式往下咪。行數不能比往右咪最長的那句多，兩種共用字級和位置。 */
export const LAST_HINT = `先看邊上花色\n${CHANGE}`;
