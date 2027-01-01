/** 邊咪的提示文字。只看拉了多少，不看牌，才不會洩漏點數。 */
import type { SidePhase } from '../sideSqueeze/core';

/** 每一種咪法、每個階段的提示最後都加這一行，之後的咪角也要（決策者 2027-01-01 18:59）。 */
export const FAST_OPEN = '快速拉 直接開牌';

/** 第二行的問句；要換文案只改這裡（決策者 2027-01-01 18:54）。 */
export const SIDE_ASK = '吹？還是頂？';

/** 有沒有第四種「咪角」。true：邊咪點兩下換到咪角；false：邊咪點兩下直接開牌（決策者 2027-01-01 19:34 起開啟）。 */
export const HAS_CORNER_SQUEEZE: boolean = true;

/** 咪角的提示；要換文案只改這裡。 */
export const CORNER_HINT = `點兩下開牌\n${FAST_OPEN}`;

const PULL: Record<SidePhase, string> = {
  sides: '往右慢慢拉，先看兩邊',
  first: '再拉，看中間有沒有',
  second: '再拉，中間還有沒有',
};

export function sideHint(phase: SidePhase, hasCorner = HAS_CORNER_SQUEEZE): string {
  return `${PULL[phase]}\n${SIDE_ASK}\n${hasCorner ? '點兩下 咪角' : '點兩下開牌'}\n${FAST_OPEN}`;
}
