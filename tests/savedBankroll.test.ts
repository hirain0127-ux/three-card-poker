import { beforeEach, describe, expect, it } from 'vitest';
import { STARTING_BANKROLL } from '../src/config/game';
import { readBankroll, writeBankroll } from '../src/game/bankroll';
import { ThreeCardPokerSession } from '../src/game/session';
import { readJackpot, resetJackpot } from '../src/jackpot/sharedJackpot';
import { createRng } from '../src/rules/rng';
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

  // 決策者 2026-12-30 19:56：起始籌碼 20,000，舊存檔不補差額
  it.each([
    ['nothing saved', null, 20_000],
    ['12,345 saved', '12345', 12_345],
    ['the old starting amount saved', '10000', 10_000],
    ['an empty purse saved', '0', 0],
  ])('opens with %s', (_name, before, bankroll) => {
    saved = before;
    expect(open().snapshot().bankroll).toBe(bankroll);
    // 只是打開不會改存檔
    expect(saved).toBe(before);
  });

  it('saves 20,000 on a reset, whatever was there', () => {
    saved = '12345';
    const session = open();
    session.resetChips();
    expect([session.snapshot().bankroll, saved, open().snapshot().bankroll]).toEqual([20_000, '20000', 20_000]);
    expect(session.snapshot().message).toBe('籌碼已重置為 20,000。');
  });

  // 2026-12-30 19:34：還沒收回就按重置，贏的錢跟著舊局一起作廢
  it.each([
    ['a win', 'Kh Kd Tc Qh 9d 7c', false, false],
    ['a jackpot win still hidden', THREE, true, false],
    ['a jackpot win on the table', THREE, true, true],
  ])('goes back to the starting chips on a reset before collecting %s', (_name, deck, jackpot, open5) => {
    const session = play(deck, jackpot);
    if (open5) session.revealJackpot();
    session.resetChips();
    const expectFresh = () => {
      expect(session.snapshot()).toMatchObject({ phase: 'betting', bankroll: STARTING_BANKROLL, ante: 0, play: 0, jackpotBet: false, settlement: null, jackpot: null, jackpotPending: false });
      expect(open().snapshot().bankroll).toBe(STARTING_BANKROLL);
    };
    expectFresh();
    // 舊局剩下的步驟再來一次也不會加錢
    session.revealJackpot();
    session.nextRound();
    expectFresh();
  });

  // 2026-12-30 19:29：任何一種注、任何結果，結算那一刻存的就是最後的餘額
  it('never changes after the moment of settlement, over many rounds', () => {
    const paid = new Set<string>();
    saved = '50000000';
    const random = createRng(1929);
    const session = new ThreeCardPokerSession({ bankroll: 50_000_000, seed: 29, persistBankroll: (amount) => writeBankroll(amount, storage) });
    for (let game = 0; game < 2000; game += 1) {
      session.placeBet(random() < 0.8 ? 'ante' : 'pairPlus');
      if (random() < 0.5) session.placeBet('pairPlus');
      if (random() < 0.5) session.placeBet('sixCard');
      if (random() < 0.6) session.toggleJackpot();
      session.start();
      if (session.snapshot().phase === 'decision') (random() < 0.8 ? session.playHand() : session.fold());
      const atSettlement = saved;
      if (session.snapshot().jackpotPending) session.revealJackpot();
      const { bankroll, settlement, jackpot } = session.snapshot();
      expect([atSettlement, saved]).toEqual([String(bankroll), String(bankroll)]);
      if (jackpot!.returned > 0) paid.add('jackpot');
      if (settlement!.anteBonus.net > 0) paid.add('anteBonus');
      if (settlement!.pairPlus.net > 0) paid.add('pairPlus');
      if (settlement!.sixCard.net > 0) paid.add('sixCard');
      session.nextRound();
      expect(saved).toBe(atSettlement);
    }
    expect([...paid].sort()).toEqual(['anteBonus', 'jackpot', 'pairPlus', 'sixCard']);
  });

  it('pays no jackpot after a fold, whatever the cards', () => {
    const session = play(THREE, true, 'fold');
    expect(open().snapshot().bankroll).toBe(10_000 - 100 - 300);
    session.revealJackpot();
    expect([session.snapshot().bankroll, session.snapshot().jackpot?.foldedOut]).toEqual([9_600, true]);
  });
});
