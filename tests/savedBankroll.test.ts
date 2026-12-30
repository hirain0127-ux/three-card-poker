import { beforeEach, describe, expect, it } from 'vitest';
import { readBankroll, writeBankroll } from '../src/game/bankroll';
import { ThreeCardPokerSession } from '../src/game/session';
import { readJackpot, resetJackpot } from '../src/jackpot/sharedJackpot';
import { stackedDeck } from './helpers';

// 決策者 2026-12-30 19:19：結算當下就存檔，收回只是顯示。重整不掉錢，也不重複加
describe('the saved bankroll', () => {
  let saved: string | null = null;
  const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } };
  const open = () => new ThreeCardPokerSession({ bankroll: readBankroll(storage), seed: 1, persistBankroll: (amount) => writeBankroll(amount, storage) });
  beforeEach(() => {
    resetJackpot();
    saved = '10000';
  });

  const play = (deck: string, jackpot = false, action: 'playHand' | 'fold' = 'playHand') => {
    const session = open();
    session.setNextDeck(stackedDeck(deck));
    session.placeBet('ante');
    if (jackpot) session.toggleJackpot();
    session.start();
    session[action]();
    return session;
  };

  it.each([
    ['a win', 'Kh Kd Tc Qh 9d 7c', 10_200],
    ['a push', 'Kh Qd 5c Ks Qc 5d', 10_000],
    ['a loss', 'Kh 9d 5c Ah Ad 7c', 9_800],
  ])('is already final while the chips wait on the table: %s', (_name, deck, final) => {
    const session = play(deck);
    expect([session.snapshot().phase, open().snapshot().bankroll]).toEqual(['settled', final]);
    // 收回之後換局，不會再加一次
    session.nextRound();
    expect([session.snapshot().bankroll, open().snapshot().bankroll]).toEqual([final, final]);
  });

  it('takes only the new stakes on a rebet before collecting', () => {
    const session = play('Kh Kd Tc Qh 9d 7c');
    expect(session.rebet().ok).toBe(true);
    expect([session.snapshot().bankroll, open().snapshot().bankroll]).toEqual([10_100, 10_100]);
  });

  // 三條：JP 賠 2,700
  const THREE = '7c 7d 2h Qc 8d 3s 7h Ks';

  it('includes a jackpot win before its cards are even open, without giving it away', () => {
    const session = play(THREE, true);
    const { bankroll, jackpot, jackpotPending, message } = session.snapshot();
    expect([jackpot, jackpotPending]).toEqual([null, true]);
    expect(message).not.toContain('中獎');
    // 重整後的餘額已經含 JP
    const final = open().snapshot().bankroll;
    expect(final).toBe(bankroll + 2700);
    session.revealJackpot();
    session.revealJackpot();
    expect([session.snapshot().bankroll, session.snapshot().jackpot?.returned]).toEqual([final, 2700]);
    expect(open().snapshot().bankroll).toBe(final);
    session.nextRound();
    expect([session.snapshot().bankroll, open().snapshot().bankroll]).toEqual([final, final]);
  });

  it('keeps the pool as it was until the jackpot cards are open', () => {
    const session = play('5h 6h 7h Qs 8d 3c 8h 9h', true);
    const paid = 1_000_300 / 10;
    expect([session.snapshot().jackpotPool.amount, readJackpot().amount]).toEqual([1_000_300, 1_000_300 - paid]);
    session.revealJackpot();
    expect(session.snapshot().jackpotPool.amount).toBe(1_000_300 - paid);
    expect(session.snapshot().jackpot?.returned).toBe(paid);
  });

  it('pays no jackpot after a fold, whatever the cards', () => {
    const session = play(THREE, true, 'fold');
    expect(open().snapshot().bankroll).toBe(10_000 - 100 - 300);
    session.revealJackpot();
    expect([session.snapshot().bankroll, session.snapshot().jackpot?.foldedOut]).toEqual([9_600, true]);
  });
});
