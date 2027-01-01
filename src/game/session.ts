import {
  CHIP_DENOMINATIONS,
  GAME_ID,
  JACKPOT_WAGER,
  MIN_BET,
  STARTING_BANKROLL,
  formatAmount,
  isValidSpotBet,
  type ChipDenomination,
} from '../config/game';
import {
  applyJackpotWin,
  contributeJackpot,
  readJackpot,
  type SharedJackpotState,
} from '../jackpot/sharedJackpot';
import { createRng, randomSeed } from '../rules/rng';
import { dealRound, shuffledDeck } from '../rules/shuffle';
import { cardBackColorForRound, type CardBackColor } from './cardBack';
import { evaluateHand3, formatHand3, type Hand3 } from '../rules/hand3';
import { evaluateHand5, formatHand5, type Hand5 } from '../rules/hand5';
import { resolveJackpot, type JackpotResolution } from '../rules/jackpot';
import { settleRound, type RoundSettlement } from '../rules/settle';
import type { Card } from '../rules/cards';
import { hbPokerHandSettled, hbStandaloneTopUp } from '../../casino-integration/pokerOriginal/hbStorage';

export type GamePhase = 'betting' | 'decision' | 'settled';
export type BetSpot = 'ante' | 'pairPlus' | 'sixCard';
export type ClearableSpot = BetSpot | 'jackpot';

const SPOT_NAMES: Record<ClearableSpot, string> = {
  ante: 'Ante',
  pairPlus: 'Pair Plus',
  sixCard: '6-Card Bonus',
  jackpot: 'JP',
};

export interface LastBets {
  ante: number;
  pairPlus: number;
  sixCard: number;
  jackpot: boolean;
}

export interface JackpotSettlement {
  wagered: boolean;
  foldedOut: boolean;
  hand: Hand5 | null;
  resolution: JackpotResolution | null;
  returned: number;
  net: number;
}

export interface SessionSnapshot {
  phase: GamePhase;
  bankroll: number;
  selectedChip: ChipDenomination;
  ante: number;
  pairPlus: number;
  sixCard: number;
  play: number;
  jackpotBet: boolean;
  playerCards: Card[];
  dealerCards: Card[];
  communityCards: Card[];
  playerHand: Hand3 | null;
  dealerHand: Hand3 | null;
  settlement: RoundSettlement | null;
  jackpot: JackpotSettlement | null;
  jackpotPending: boolean;
  jackpotPool: SharedJackpotState;
  lastBets: LastBets | null;
  message: string;
  seed: number;
  roundNumber: number;
  cardBack: CardBackColor;
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

export interface SessionOptions {
  bankroll?: number;
  seed?: number;
  persistBankroll?: (amount: number) => void;
}

export class ThreeCardPokerSession {
  private phase: GamePhase = 'betting';
  private bankroll: number;
  private selectedChip: ChipDenomination = 100;
  private ante = 0;
  private pairPlus = 0;
  private sixCard = 0;
  private play = 0;
  private jackpotBet = false;
  private playerCards: Card[] = [];
  private dealerCards: Card[] = [];
  private communityCards: Card[] = [];
  private settlement: RoundSettlement | null = null;
  private jackpot: JackpotSettlement | null = null;
  /** JP 已經算好、存檔，但牌還沒開：先不透露結果。pool 是賠付前的彩池。 */
  private sealed: { pool: SharedJackpotState } | null = null;
  private lastBets: LastBets | null = null;
  private message = '請先選擇籌碼，再點注區下注。';
  private seed: number;
  private rng: () => number;
  private persistBankroll?: (amount: number) => void;
  private stackedDeck: Card[] | null = null;
  private roundNumber = 0;

  constructor(options: SessionOptions = {}) {
    this.bankroll = options.bankroll ?? STARTING_BANKROLL;
    this.seed = options.seed ?? randomSeed();
    this.rng = createRng(this.seed);
    this.persistBankroll = options.persistBankroll;
  }

  setSeed(seed: number): void {
    this.seed = seed >>> 0;
    this.rng = createRng(this.seed);
  }

  /** 測試用：指定下一局牌序。 */
  setNextDeck(deck: Card[]): void {
    this.stackedDeck = deck.slice();
  }

  /** HB Casino Club: the server reveals dealer/community cards only
   *  after the Play/fold decision locks; inject them before the
   *  original settlement runs so display and payouts match. */
  hbReveal(dealer: Card[], community: Card[]): void {
    this.dealerCards = dealer.slice();
    if (community.length > 0) {
      this.communityCards = community.slice();
    }
  }

  snapshot(): SessionSnapshot {
    const playerHand = this.playerCards.length === 3 ? evaluateHand3(this.playerCards) : null;
    const dealerVisible = this.phase === 'settled';
    const dealerHand =
      dealerVisible && this.dealerCards.length === 3 ? evaluateHand3(this.dealerCards) : null;
    return {
      phase: this.phase,
      bankroll: this.bankroll - (this.sealed ? (this.jackpot?.returned ?? 0) : 0),
      selectedChip: this.selectedChip,
      ante: this.ante,
      pairPlus: this.pairPlus,
      sixCard: this.sixCard,
      play: this.play,
      jackpotBet: this.jackpotBet,
      playerCards: this.playerCards.slice(),
      dealerCards: this.dealerCards.slice(),
      communityCards: this.communityCards.slice(),
      playerHand,
      dealerHand,
      settlement: this.settlement,
      jackpot: this.sealed ? null : this.jackpot,
      jackpotPending: this.sealed !== null,
      jackpotPool: this.sealed?.pool ?? readJackpot(),
      lastBets: this.lastBets,
      message: this.message,
      seed: this.seed,
      roundNumber: this.roundNumber,
      cardBack: cardBackColorForRound(Math.max(this.roundNumber, 1)),
    };
  }

  selectChip(chip: ChipDenomination): ActionResult {
    if (!CHIP_DENOMINATIONS.includes(chip)) {
      return this.fail('無效的籌碼面額。');
    }
    this.selectedChip = chip;
    this.message = `已選擇 ${chip} 籌碼，請點注區加碼。`;
    return this.ok(this.message);
  }

  placeBet(spot: BetSpot): ActionResult {
    if (this.phase !== 'betting') {
      return this.fail('現在不能下注。');
    }
    const chip = this.selectedChip;
    if (this.bankroll < chip) {
      return this.fail('籌碼不足。');
    }
    if (spot === 'sixCard' && this.ante <= 0 && this.pairPlus <= 0) {
      return this.fail('要先押 Ante 或 Pair Plus，才能押 6-Card Bonus。');
    }
    if (spot === 'ante') {
      // 跟注需要再準備一筆等額 Play，避免下了 Ante 卻無法跟注。
      if (this.bankroll < chip + this.ante + chip) {
        return this.fail('籌碼不足：下 Ante 後還需保留等額跟注。');
      }
      this.ante += chip;
    } else if (spot === 'pairPlus') {
      this.pairPlus += chip;
    } else {
      this.sixCard += chip;
    }
    this.bankroll -= chip;
    this.saveBankroll();
    this.message =
      spot === 'ante'
        ? `Ante 目前 ${this.ante}`
        : spot === 'pairPlus'
          ? `Pair Plus 目前 ${this.pairPlus}`
          : `6-Card Bonus 目前 ${this.sixCard}`;
    return this.ok(this.message);
  }

  toggleJackpot(): ActionResult {
    if (this.phase !== 'betting') {
      return this.fail('現在不能更改 JP 押注。');
    }
    if (this.jackpotBet) {
      this.jackpotBet = false;
      this.bankroll += JACKPOT_WAGER;
      this.saveBankroll();
      this.message = '已取消 JP 押注。';
      return this.ok(this.message);
    }
    if (this.bankroll < JACKPOT_WAGER) {
      return this.fail('籌碼不足，無法押 JP。');
    }
    this.jackpotBet = true;
    this.bankroll -= JACKPOT_WAGER;
    this.saveBankroll();
    this.message = `已押 JP ${JACKPOT_WAGER}。`;
    return this.ok(this.message);
  }

  /** 這一區目前押了多少。 */
  spotAmount(spot: ClearableSpot): number {
    return spot === 'jackpot' ? (this.jackpotBet ? JACKPOT_WAGER : 0) : this[spot];
  }

  /** 只清一個注區，其他不動。 */
  clearSpot(spot: ClearableSpot): ActionResult {
    if (this.phase !== 'betting') {
      return this.fail('現在不能清除下注。');
    }
    this.bankroll += this.spotAmount(spot);
    if (spot === 'jackpot') {
      this.jackpotBet = false;
    } else {
      this[spot] = 0;
    }
    this.saveBankroll();
    return this.ok(`已移除 ${SPOT_NAMES[spot]} 的籌碼。`);
  }

  clearBets(): ActionResult {
    if (this.phase !== 'betting') {
      return this.fail('現在不能清除下注。');
    }
    const refund = this.ante + this.pairPlus + this.sixCard + (this.jackpotBet ? JACKPOT_WAGER : 0);
    this.bankroll += refund;
    this.ante = 0;
    this.pairPlus = 0;
    this.sixCard = 0;
    this.jackpotBet = false;
    this.saveBankroll();
    this.message = '已清除這次下注。';
    return this.ok(this.message);
  }

  start(): ActionResult {
    if (this.phase !== 'betting') {
      return this.fail('請先完成本局。');
    }
    if (this.ante <= 0 && this.pairPlus <= 0) {
      return this.fail('請至少下注 Ante 或 Pair Plus。');
    }
    if (!isValidSpotBet(this.ante) || !isValidSpotBet(this.pairPlus) || !isValidSpotBet(this.sixCard)) {
      return this.fail(`每個有押的注區至少 ${formatAmount(MIN_BET)}，且須為 ${formatAmount(MIN_BET)} 的倍數。`);
    }
    if (this.sixCard > 0 && this.ante <= 0 && this.pairPlus <= 0) {
      return this.fail('要先押 Ante 或 Pair Plus，才能押 6-Card Bonus。');
    }

    const deck = this.stackedDeck ?? shuffledDeck(this.rng);
    this.stackedDeck = null;
    this.roundNumber += 1;
    const dealt = dealRound(deck, this.jackpotBet);
    this.playerCards = dealt.player;
    this.dealerCards = dealt.dealer;
    this.communityCards = this.jackpotBet ? dealt.community : [];
    this.play = 0;
    this.settlement = null;
    this.jackpot = null;
    this.lastBets = {
      ante: this.ante,
      pairPlus: this.pairPlus,
      sixCard: this.sixCard,
      jackpot: this.jackpotBet,
    };

    if (this.jackpotBet) {
      contributeJackpot();
    }

    if (this.ante > 0) {
      this.phase = 'decision';
      this.message = '請選擇跟注或棄牌。';
      return this.ok(this.message);
    }

    this.finishRound(false);
    return this.ok(this.message);
  }

  playHand(): ActionResult {
    if (this.phase !== 'decision') {
      return this.fail('現在不能跟注。');
    }
    if (this.bankroll < this.ante) {
      return this.fail('籌碼不足，無法跟注，只能棄牌。');
    }
    this.play = this.ante;
    this.bankroll -= this.play;
    this.saveBankroll();
    this.finishRound(false);
    return this.ok(this.message);
  }

  fold(): ActionResult {
    if (this.phase !== 'decision') {
      return this.fail('現在不能棄牌。');
    }
    this.finishRound(true);
    return this.ok(this.message);
  }

  rebet(): ActionResult {
    if (this.phase !== 'settled' && this.phase !== 'betting') {
      return this.fail('請等本局結算後再重複下注。');
    }
    if (!this.lastBets) {
      return this.fail('還沒有上一局的注碼。');
    }
    if (this.phase === 'betting') {
      this.clearBets();
    } else {
      this.prepareNextBettingRound();
    }

    const needPlayReserve = this.lastBets.ante;
    const total =
      this.lastBets.ante +
      this.lastBets.pairPlus +
      this.lastBets.sixCard +
      (this.lastBets.jackpot ? JACKPOT_WAGER : 0) +
      needPlayReserve;
    if (this.bankroll < total) {
      this.message = '籌碼不足，無法用上一局注碼再下一次。';
      return this.fail(this.message);
    }

    this.ante = this.lastBets.ante;
    this.pairPlus = this.lastBets.pairPlus;
    this.sixCard = this.lastBets.sixCard;
    this.jackpotBet = this.lastBets.jackpot;
    this.bankroll -=
      this.ante + this.pairPlus + this.sixCard + (this.jackpotBet ? JACKPOT_WAGER : 0);
    this.saveBankroll();
    this.message = '已依上一局注碼重新下注，請按開始發牌。';
    return this.ok(this.message);
  }

  /** 主遊戲結算後翻開 JP 牌，公布早就算好的結果。 */
  revealJackpot(): ActionResult {
    if (this.phase !== 'settled') {
      return this.fail('本局尚未結束。');
    }
    if (!this.jackpotBet) {
      return this.fail('這局沒有押 JP。');
    }
    if (this.sealed) {
      this.sealed = null;
      this.message = this.buildSettleMessage(this.settlement?.folded ?? false);
    }
    return this.ok(this.message);
  }

  nextRound(): ActionResult {
    if (this.phase !== 'settled') {
      return this.fail('本局尚未結束。');
    }
    this.prepareNextBettingRound();
    this.message = '請下注後按開始。';
    return this.ok(this.message);
  }

  resetChips(): ActionResult {
    this.bankroll = STARTING_BANKROLL;
    this.phase = 'betting';
    this.ante = 0;
    this.pairPlus = 0;
    this.sixCard = 0;
    this.play = 0;
    this.jackpotBet = false;
    this.playerCards = [];
    this.dealerCards = [];
    this.communityCards = [];
    this.settlement = null;
    this.jackpot = null;
    this.sealed = null;
    this.roundNumber = 0;
    this.message = `籌碼已重置為 ${formatAmount(STARTING_BANKROLL)}。`;
    this.saveBankroll();
    return this.ok(this.message);
  }

  refreshJackpot(): SharedJackpotState {
    return readJackpot();
  }

  private prepareNextBettingRound(): void {
    this.bankroll = hbStandaloneTopUp('threecard', this.bankroll);
    this.phase = 'betting';
    this.ante = 0;
    this.pairPlus = 0;
    this.sixCard = 0;
    this.play = 0;
    this.jackpotBet = false;
    this.playerCards = [];
    this.dealerCards = [];
    this.communityCards = [];
    this.settlement = null;
    this.jackpot = null;
    this.sealed = null;
  }

  /** 結算當下就把主注與 JP 都算完並存檔，之後的開牌、收回都只是顯示（決策者 2026-12-30 19:19）。 */
  private finishRound(folded: boolean): void {
    const settlement = settleRound({
      playerCards: this.playerCards,
      dealerCards: this.dealerCards,
      ante: this.ante,
      pairPlus: this.pairPlus,
      sixCard: this.sixCard,
      play: this.play,
      folded,
    });
    this.settlement = settlement;
    this.bankroll += settlement.mainReturned;
    this.phase = 'settled';
    // HB Casino Club: report the decision; the server replays the
    // hand from its seed and credits the verified return.
    hbPokerHandSettled('threecard', this.ante > 0 ? (folded ? 'fold' : 'play') : 'none');

    if (!this.jackpotBet) {
      this.jackpot = {
        wagered: false,
        foldedOut: false,
        hand: null,
        resolution: null,
        returned: 0,
        net: 0,
      };
      this.saveBankroll();
      this.message = this.buildSettleMessage(folded);
      return;
    }

    this.sealed = { pool: readJackpot() };
    this.settleJackpot(folded);
    this.saveBankroll();
    this.message = folded ? '你已棄牌。主遊戲已結算，接著開 JP 牌。' : '主遊戲已結算，接著開 JP 牌。';
  }

  private settleJackpot(folded: boolean): void {
    let jackpotReturned = 0;
    if (folded) {
      this.jackpot = {
        wagered: true,
        foldedOut: true,
        hand: evaluateHand5([...this.playerCards, ...this.communityCards]),
        resolution: null,
        returned: 0,
        net: -JACKPOT_WAGER,
      };
    } else {
      const pool = readJackpot();
      const resolution = resolveJackpot(
        [...this.playerCards, ...this.communityCards],
        pool.amount,
        JACKPOT_WAGER,
      );
      if (resolution.win) {
        applyJackpotWin({
          game: GAME_ID,
          hand: resolution.hand.nameEn,
          payout: resolution.payout,
          fromPool: resolution.fromPool,
          resetPool: resolution.resetPool,
        });
        jackpotReturned = resolution.payout;
      }
      this.jackpot = {
        wagered: true,
        foldedOut: false,
        hand: resolution.hand,
        resolution,
        returned: jackpotReturned,
        net: jackpotReturned - JACKPOT_WAGER,
      };
    }

    this.bankroll += jackpotReturned;
  }

  private buildSettleMessage(folded: boolean): string {
    const parts: string[] = [];
    if (folded) {
      parts.push('你已棄牌。');
    } else if (this.ante > 0 && this.settlement) {
      parts.push(
        this.settlement.dealerQualified
          ? `莊家合格：${formatHand3(this.settlement.dealerHand)}`
          : `莊家不合格：${formatHand3(this.settlement.dealerHand)}`,
      );
    }
    if (this.jackpot?.wagered && this.jackpot.foldedOut) {
      parts.push('棄牌後 JP 不賠。');
    } else if (this.jackpot?.resolution?.win && this.jackpot.hand) {
      parts.push(`JP 中獎：${formatHand5(this.jackpot.hand)}，贏得 ${this.jackpot.returned}`);
    }
    return parts.join(' ') || '本局已結算。';
  }

  private saveBankroll(): void {
    this.persistBankroll?.(this.bankroll);
  }

  private ok(message: string): ActionResult {
    this.message = message;
    return { ok: true, message };
  }

  private fail(message: string): ActionResult {
    this.message = message;
    return { ok: false, message };
  }
}
