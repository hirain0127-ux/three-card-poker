import { beforeEach, describe, expect, it } from 'vitest';
import {
  JACKPOT_CONTRIBUTION,
  JACKPOT_SEED,
  JACKPOT_WAGER,
  STARTING_BANKROLL,
} from '../src/config/game';
import { ThreeCardPokerSession } from '../src/game/session';
import { readJackpot, resetJackpot } from '../src/jackpot/sharedJackpot';
import { stackedDeck } from './helpers';

describe('betting session', () => {
  beforeEach(() => {
    resetJackpot();
  });

  it('starts with 20,000 chips and 100/500/1000 denominations', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    expect(session.snapshot().bankroll).toBe(20_000);
    expect(session.selectChip(100).ok).toBe(true);
    expect(session.selectChip(500).ok).toBe(true);
    expect(session.selectChip(1000).ok).toBe(true);
  });

  it('does not deal until start is pressed', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    session.selectChip(100);
    session.placeBet('ante');
    expect(session.snapshot().phase).toBe('betting');
    expect(session.snapshot().playerCards).toHaveLength(0);
    expect(session.start().ok).toBe(true);
    expect(session.snapshot().phase).toBe('decision');
    expect(session.snapshot().playerCards).toHaveLength(3);
  });

  it('requires at least ante or pair plus, and keeps bets in 100 units', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    expect(session.start().ok).toBe(false);
    session.toggleJackpot();
    expect(session.start().ok).toBe(false);
    session.placeBet('pairPlus');
    expect(session.snapshot().pairPlus).toBe(100);
    expect(session.start().ok).toBe(true);
    expect(session.snapshot().phase).toBe('settled');
  });

  it('deals jackpot cards only when this round has a jackpot wager', () => {
    const withoutJp = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    withoutJp.setNextDeck(stackedDeck('7c 7d 7h 2s 3d 8c As Ks'));
    withoutJp.placeBet('ante');
    withoutJp.start();
    expect(withoutJp.snapshot().jackpotBet).toBe(false);
    expect(withoutJp.snapshot().communityCards).toHaveLength(0);
    withoutJp.fold();
    expect(withoutJp.snapshot().jackpot?.wagered).toBe(false);
    expect(withoutJp.snapshot().communityCards).toHaveLength(0);

    const withJp = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    withJp.setNextDeck(stackedDeck('7c 7d 2h Qc 8d 3s 7h Ks'));
    withJp.placeBet('ante');
    withJp.toggleJackpot();
    withJp.start();
    const dealt = withJp.snapshot();
    expect(dealt.communityCards).toHaveLength(2);
    withJp.playHand();
    expect(withJp.snapshot().jackpotPending).toBe(true);
    expect(withJp.snapshot().jackpot).toBeNull();
    withJp.revealJackpot();
    const settled = withJp.snapshot();
    expect(settled.jackpotPending).toBe(false);
    expect(settled.jackpot?.hand?.cards).toHaveLength(5);
    expect(settled.jackpot?.hand?.cards).toEqual([
      ...settled.playerCards,
      ...settled.communityCards,
    ]);
    expect(settled.jackpot?.hand?.category).toBe('threeOfAKind');
  });

  it('places a fixed 300 jackpot wager and contributes the full wager to the pool', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    session.placeBet('ante');
    session.toggleJackpot();
    expect(session.snapshot().jackpotBet).toBe(true);
    expect(session.snapshot().bankroll).toBe(STARTING_BANKROLL - 100 - JACKPOT_WAGER);
    expect(readJackpot().amount).toBe(JACKPOT_SEED);
    session.start();
    expect(readJackpot().amount).toBe(JACKPOT_SEED + JACKPOT_CONTRIBUTION);
    expect(JACKPOT_CONTRIBUTION).toBe(JACKPOT_WAGER);
  });

  describe('the fixed 300 jackpot wager', () => {
    const table = (bankroll = STARTING_BANKROLL) => new ThreeCardPokerSession({ bankroll, seed: 1 });

    it('takes 300 whatever chip is selected and gives it back on a second tap', () => {
      const session = table();
      session.selectChip(1000);
      session.toggleJackpot();
      expect([session.snapshot().bankroll, session.spotAmount('jackpot')]).toEqual([STARTING_BANKROLL - 300, 300]);
      session.toggleJackpot();
      expect([session.snapshot().bankroll, session.spotAmount('jackpot')]).toEqual([STARTING_BANKROLL, 0]);
    });

    it('gives 300 back when the spot is cleared', () => {
      const session = table();
      session.toggleJackpot();
      expect(session.clearSpot('jackpot').ok).toBe(true);
      expect([session.snapshot().bankroll, session.snapshot().jackpotBet]).toEqual([STARTING_BANKROLL, false]);
    });

    it('is refused with 299 and accepted with 300', () => {
      const poor = table(299);
      expect(poor.toggleJackpot()).toEqual({ ok: false, message: '籌碼不足，無法押 JP。' });
      expect([poor.snapshot().bankroll, poor.snapshot().jackpotBet]).toEqual([299, false]);
      const just = table(300);
      expect(just.toggleJackpot().ok).toBe(true);
      expect(just.snapshot().bankroll).toBe(0);
    });

    it('sends 300 into the pool each round, and again on a rebet', () => {
      const session = table();
      session.placeBet('ante');
      session.toggleJackpot();
      session.start();
      session.fold();
      expect(readJackpot().amount).toBe(JACKPOT_SEED + 300);
      session.revealJackpot();
      const before = session.snapshot().bankroll;
      expect(session.rebet().ok).toBe(true);
      expect(session.snapshot().bankroll).toBe(before - 100 - 300);
      session.start();
      expect(readJackpot().amount).toBe(JACKPOT_SEED + 600);
    });

    it.each([
      ['four of a kind', '7c 7d 7h Qc 8d 3s 7s Ks', 90_000],
      ['three of a kind', '7c 7d 2h Qc 8d 3s 7h Ks', 2_700],
    ])('pays %s by the wager, stake included, and leaves the pool alone', (_name, deck, paid) => {
      const session = table();
      session.setNextDeck(stackedDeck(deck));
      session.placeBet('ante');
      session.toggleJackpot();
      session.start();
      session.playHand();
      const before = session.snapshot().bankroll;
      session.revealJackpot();
      const { jackpot, bankroll } = session.snapshot();
      expect([jackpot?.returned, jackpot?.net, bankroll - before]).toEqual([paid, paid - 300, paid]);
      expect(readJackpot().amount).toBe(JACKPOT_SEED + 300);
    });

    it('pays the straight flush by the pool, not by the wager', () => {
      const session = table();
      session.setNextDeck(stackedDeck('5h 6h 7h Qs 8d 3c 8h 9h'));
      session.placeBet('ante');
      session.toggleJackpot();
      session.start();
      session.playHand();
      session.revealJackpot();
      expect(session.snapshot().jackpot?.returned).toBe((JACKPOT_SEED + 300) / 10);
    });
  });

  it('clears current bets and refunds chips', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    session.selectChip(500);
    session.placeBet('ante');
    session.placeBet('pairPlus');
    session.placeBet('sixCard');
    session.toggleJackpot();
    session.clearBets();
    const snap = session.snapshot();
    expect(snap.ante).toBe(0);
    expect(snap.pairPlus).toBe(0);
    expect(snap.sixCard).toBe(0);
    expect(snap.jackpotBet).toBe(false);
    expect(snap.bankroll).toBe(STARTING_BANKROLL);
  });

  it('does not pay jackpot after a fold', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    session.setNextDeck(stackedDeck('7c 7d 7h 2s 3d 8c As Ks'));
    session.placeBet('ante');
    session.toggleJackpot();
    session.start();
    session.fold();
    expect(session.snapshot().jackpotPending).toBe(true);
    expect(session.snapshot().jackpot).toBeNull();
    session.revealJackpot();
    const snap = session.snapshot();
    expect(snap.jackpot?.foldedOut).toBe(true);
    expect(snap.jackpot?.returned).toBe(0);
    expect(snap.settlement?.ante.net).toBe(-100);
  });

  it('pays jackpot three of a kind 9 for 1 after playing', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    session.setNextDeck(stackedDeck('7c 7d 2h Qc 8d 3s 7h Ks'));
    session.placeBet('ante');
    session.toggleJackpot();
    session.start();
    session.playHand();
    expect(session.snapshot().jackpotPending).toBe(true);
    session.revealJackpot();
    const snap = session.snapshot();
    expect(snap.jackpot?.hand?.category).toBe('threeOfAKind');
    expect(snap.jackpot?.returned).toBe(2700);
    expect(readJackpot().amount).toBe(JACKPOT_SEED + JACKPOT_CONTRIBUTION);
  });

  it('rebets the previous stakes, including jackpot, and reports insufficient chips', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 2 });
    session.selectChip(500);
    session.placeBet('ante');
    session.placeBet('pairPlus');
    session.placeBet('sixCard');
    session.toggleJackpot();
    session.start();
    session.fold();
    expect(session.rebet().ok).toBe(true);
    const snap = session.snapshot();
    expect(snap.phase).toBe('betting');
    expect(snap.ante).toBe(500);
    expect(snap.pairPlus).toBe(500);
    expect(snap.sixCard).toBe(500);
    expect(snap.jackpotBet).toBe(true);
    expect(snap.bankroll).toBe(session.snapshot().bankroll);
    const poolBefore = readJackpot().amount;
    session.start();
    expect(session.snapshot().jackpotBet).toBe(true);
    expect(readJackpot().amount).toBe(poolBefore + JACKPOT_CONTRIBUTION);

    const poor = new ThreeCardPokerSession({ bankroll: 200, seed: 3 });
    poor.placeBet('ante');
    poor.start();
    poor.fold();
    expect(poor.snapshot().bankroll).toBe(100);
    expect(poor.rebet().ok).toBe(false);
    expect(poor.snapshot().message).toContain('籌碼不足');
  });

  it('requires ante or pair plus before 6-Card Bonus, and still settles it after a fold', () => {
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    expect(session.placeBet('sixCard').ok).toBe(false);
    session.setNextDeck(stackedDeck('7c 7d 7h 2c 3d 8s As Ks'));
    session.placeBet('ante');
    session.placeBet('sixCard');
    session.start();
    session.fold();
    const snap = session.snapshot();
    expect(snap.dealerCards).toHaveLength(3);
    expect(snap.settlement?.sixCardHand?.category).toBe('threeOfAKind');
    expect(snap.settlement?.sixCard.net).toBe(500);
    expect(snap.settlement?.ante.net).toBe(-100);
  });

  it('resets chips to 20,000', () => {
    const session = new ThreeCardPokerSession({ bankroll: 300, seed: 1 });
    session.resetChips();
    expect(session.snapshot().bankroll).toBe(20_000);
  });
});
