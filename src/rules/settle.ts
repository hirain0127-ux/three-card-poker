import { ANTE_BONUS_ODDS, ANTE_PLAY_ODDS, PAIR_PLUS_ODDS, SIX_CARD_BONUS_ODDS } from '../config/payouts';
import { dealerQualifies } from './dealer';
import { compareHands3, evaluateHand3, type Hand3 } from './hand3';
import { bestFiveOfSix } from './sixCard';
import type { Hand5 } from './hand5';
import type { Card } from './cards';

export type BetResultKind = 'win' | 'lose' | 'push' | 'none';

export interface BetSettlement {
  stake: number;
  /** 結算後回到玩家的金額（含退回本金與彩金）。 */
  returned: number;
  net: number;
  result: BetResultKind;
}

export interface RoundSettlement {
  playerHand: Hand3;
  dealerHand: Hand3;
  dealerQualified: boolean;
  folded: boolean;
  comparison: number | null;
  ante: BetSettlement;
  play: BetSettlement;
  anteBonus: BetSettlement;
  pairPlus: BetSettlement;
  sixCard: BetSettlement;
  sixCardHand: Hand5 | null;
  mainReturned: number;
  mainNet: number;
}

function emptyBet(): BetSettlement {
  return { stake: 0, returned: 0, net: 0, result: 'none' };
}

function settleStake(stake: number, returned: number, result: BetResultKind): BetSettlement {
  return {
    stake,
    returned,
    net: returned - stake,
    result,
  };
}

function pairPlusSettlement(stake: number, hand: Hand3): BetSettlement {
  if (stake <= 0) {
    return emptyBet();
  }
  const odds = PAIR_PLUS_ODDS[hand.category];
  if (odds === undefined) {
    return settleStake(stake, 0, 'lose');
  }
  return settleStake(stake, stake + odds * stake, 'win');
}

function sixCardSettlement(stake: number, hand: Hand5 | null): BetSettlement {
  if (stake <= 0 || !hand) {
    return emptyBet();
  }
  const odds = SIX_CARD_BONUS_ODDS[hand.category];
  if (odds === undefined) {
    return settleStake(stake, 0, 'lose');
  }
  return settleStake(stake, stake + odds * stake, 'win');
}

function anteBonusSettlement(ante: number, played: boolean, hand: Hand3): BetSettlement {
  if (!played || ante <= 0) {
    return emptyBet();
  }
  const odds = ANTE_BONUS_ODDS[hand.category];
  if (odds === undefined) {
    return emptyBet();
  }
  const bonus = odds * ante;
  return {
    stake: 0,
    returned: bonus,
    net: bonus,
    result: 'win',
  };
}

export interface SettleInput {
  playerCards: readonly Card[];
  dealerCards: readonly Card[];
  ante: number;
  pairPlus: number;
  sixCard: number;
  play: number;
  folded: boolean;
}

export function settleRound(input: SettleInput): RoundSettlement {
  const playerHand = evaluateHand3(input.playerCards);
  const dealerHand = evaluateHand3(input.dealerCards);
  const qualified = dealerQualifies(dealerHand);
  const played = !input.folded && input.ante > 0 && input.play > 0;

  let ante = emptyBet();
  let play = emptyBet();
  let comparison: number | null = null;

  if (input.ante > 0 && input.folded) {
    ante = settleStake(input.ante, 0, 'lose');
  } else if (played) {
    if (!qualified) {
      ante = settleStake(input.ante, input.ante * (1 + ANTE_PLAY_ODDS.win), 'win');
      play = settleStake(input.play, input.play, 'push');
    } else {
      comparison = compareHands3(playerHand, dealerHand);
      if (comparison > 0) {
        ante = settleStake(input.ante, input.ante * (1 + ANTE_PLAY_ODDS.win), 'win');
        play = settleStake(input.play, input.play * (1 + ANTE_PLAY_ODDS.win), 'win');
      } else if (comparison < 0) {
        ante = settleStake(input.ante, 0, 'lose');
        play = settleStake(input.play, 0, 'lose');
      } else {
        ante = settleStake(input.ante, input.ante, 'push');
        play = settleStake(input.play, input.play, 'push');
      }
    }
  }

  const anteBonus = anteBonusSettlement(input.ante, played, playerHand);
  const pairPlus = pairPlusSettlement(input.pairPlus, playerHand);
  const sixCardHand =
    input.sixCard > 0 ? bestFiveOfSix([...input.playerCards, ...input.dealerCards]) : null;
  const sixCard = sixCardSettlement(input.sixCard, sixCardHand);
  const mainReturned =
    ante.returned + play.returned + anteBonus.returned + pairPlus.returned + sixCard.returned;
  const mainStakes = ante.stake + play.stake + pairPlus.stake + sixCard.stake;

  return {
    playerHand,
    dealerHand,
    dealerQualified: qualified,
    folded: input.folded,
    comparison,
    ante,
    play,
    anteBonus,
    pairPlus,
    sixCard,
    sixCardHand,
    mainReturned,
    mainNet: mainReturned - mainStakes,
  };
}
