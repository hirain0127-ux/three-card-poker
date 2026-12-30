import { beforeEach, describe, expect, it } from 'vitest';
import { STARTING_BANKROLL } from '../src/config/game';
import { ThreeCardPokerSession } from '../src/game/session';
import { applyJackpotWin, readJackpot, resetJackpot } from '../src/jackpot/sharedJackpot';
import { handLines } from '../src/ui/format';
import { stackedDeck } from './helpers';

const deal = (deck: string, jackpot: boolean, ante = true) => {
  const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
  session.setNextDeck(stackedDeck(deck));
  session.placeBet(ante ? 'ante' : 'pairPlus');
  if (jackpot) session.toggleJackpot();
  session.start();
  return session;
};
const EMPTY = { player: '', dealer: '' };
const PAIR = 'Kh Kd 5c Jh 9d 7c 2s 3h';

describe.each([['with a jackpot bet', true], ['without a jackpot bet', false]])('hand lines %s', (_name, jackpot) => {
  beforeEach(() => resetJackpot());

  it('say nothing before the cards are on the table, whatever the last round left turned over', () => {
    // 只押 Pair Plus 時一發牌就結算了，結果更不能先露出來
    for (const session of [deal(PAIR, jackpot), deal(PAIR, jackpot, false)]) {
      expect(session.snapshot().playerHand).not.toBeNull();
      expect(handLines(session.snapshot(), { dealing: true, player: true, dealer: true })).toEqual(EMPTY);
    }
  });

  it('say nothing while the cards are still face down, folded or not', () => {
    const session = deal(PAIR, jackpot);
    const faceDown = { dealing: false, player: false, dealer: false };
    expect(handLines(session.snapshot(), faceDown)).toEqual(EMPTY);
    session.fold();
    expect(handLines(session.snapshot(), faceDown)).toEqual(EMPTY);
  });

  it('name each hand only once its own cards are turned over', () => {
    const session = deal(PAIR, jackpot);
    session.playHand();
    const snap = session.snapshot();
    expect(handLines(snap, { dealing: false, player: true, dealer: false })).toEqual({ player: '玩家：一對（Pair）', dealer: '' });
    expect(handLines(snap, { dealing: false, player: true, dealer: true })).toEqual({ player: '玩家：一對（Pair）', dealer: '莊家：高牌（High Card）（不合格）' });
  });

  it('mark a fold on the player hand once it is turned over', () => {
    const session = deal('Kh Kd 5c Qh 9d 7c 2s 3h', jackpot);
    session.fold();
    expect(handLines(session.snapshot(), { dealing: false, player: true, dealer: true })).toEqual({
      player: '玩家：一對（Pair）（棄牌）',
      dealer: '莊家：高牌（High Card）（合格）',
    });
  });
});

// 決策者 2026-12-30 17:50：注碼改成 300，彩池起始與重置值不變
describe('jackpot pool start', () => {
  it('starts at 1,000,000 and returns there after the whole pool is won', () => {
    resetJackpot();
    expect(readJackpot()).toMatchObject({ amount: 1_000_000, seed: 1_000_000 });
    const session = deal('Ah Kh Qh 9s 8d 3c Jh Th', true);
    expect(readJackpot().amount).toBe(1_000_300);
    session.playHand();
    session.revealJackpot();
    expect(session.snapshot().jackpot?.returned).toBe(1_000_300);
    expect(readJackpot().amount).toBe(1_000_000);
  });

  it('returns to 1,000,000 even after the pool had been drawn down', () => {
    resetJackpot(1_000_000);
    applyJackpotWin({ hand: 'Straight Flush', payout: 250_000, fromPool: true, resetPool: false });
    expect(readJackpot().amount).toBe(750_000);
    applyJackpotWin({ hand: 'Royal Flush', payout: 750_000, fromPool: true, resetPool: true });
    expect(readJackpot().amount).toBe(1_000_000);
  });
});
