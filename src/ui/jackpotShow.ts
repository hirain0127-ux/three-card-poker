import type { Card } from '../rules/cards';
import { HAND5_NAME, evaluateHand5 } from '../rules/hand5';
import { findJackpotPayRow } from '../rules/jackpot';

export interface JackpotShow {
  won: boolean;
  /** 五張下方的一行結果，例如「三條　JP 中獎」。 */
  text: string;
  /** 組成中獎牌型的牌，順序是兩張 JP 牌接著玩家三張。沒中時全部是 false。 */
  used: boolean[];
}

/** JP 兩張與玩家三張同時亮出來時，要標哪幾張、寫什麼。只看牌型，不動彩池。 */
export function jackpotShow(community: readonly Card[], player: readonly Card[], folded: boolean): JackpotShow {
  const cards = [...community, ...player];
  const { category } = evaluateHand5(cards);
  const won = !folded && findJackpotPayRow(category) !== null;
  const sameRank = (card: Card): number => cards.filter(({ rank }) => rank === card.rank).length;
  // 三條、四條、葫蘆靠同點數成牌，其餘中獎牌型都用到五張
  const byRank = cards.some((card) => sameRank(card) > 1);
  return {
    won,
    text: `${HAND5_NAME[category].zh}　${won ? 'JP 中獎' : folded ? '棄牌，JP 不賠' : 'JP 未中獎'}`,
    used: cards.map((card) => won && (!byRank || sameRank(card) > 1)),
  };
}
