import { describe, expect, it } from 'vitest';
import {
  CARD_BACK_BLUE,
  CARD_BACK_RED,
  cardBackColorForRound,
  cardBackPalette,
  cardBackTextureKey,
} from '../src/game/cardBack';
import { STARTING_BANKROLL } from '../src/config/game';
import { ThreeCardPokerSession } from '../src/game/session';
import { resetJackpot } from '../src/jackpot/sharedJackpot';
import { stackedDeck } from './helpers';

describe('card back colors', () => {
  it('alternates red then blue, starting with red on the first deal', () => {
    expect(cardBackColorForRound(1)).toBe('red');
    expect(cardBackColorForRound(2)).toBe('blue');
    expect(cardBackColorForRound(3)).toBe('red');
    expect(cardBackColorForRound(4)).toBe('blue');
  });

  it('uses the same lattice palette keys for both colors', () => {
    expect(cardBackTextureKey('red')).toBe('card-back-red');
    expect(cardBackTextureKey('blue')).toBe('card-back-blue');
    expect(cardBackPalette('red').fill).toBe(CARD_BACK_RED);
    expect(cardBackPalette('blue').fill).toBe(CARD_BACK_BLUE);
    expect(CARD_BACK_RED).not.toBe(CARD_BACK_BLUE);
  });
});

describe('session card back alternation', () => {
  it('deals red on the first round and blue on the second, including jackpot cards', () => {
    resetJackpot();
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 1 });
    expect(session.snapshot().roundNumber).toBe(0);
    expect(session.snapshot().cardBack).toBe('red');

    session.setNextDeck(stackedDeck('7c 7d 7h 2s 3d 8c As Ks'));
    session.placeBet('ante');
    session.toggleJackpot();
    session.start();
    const first = session.snapshot();
    expect(first.roundNumber).toBe(1);
    expect(first.cardBack).toBe('red');
    expect(first.communityCards).toHaveLength(2);

    session.fold();
    session.revealJackpot();
    session.nextRound();
    expect(session.snapshot().roundNumber).toBe(1);
    expect(session.snapshot().cardBack).toBe('red');

    session.setNextDeck(stackedDeck('Ac Ad Ah Kc Kd 2s 3h 4h'));
    session.placeBet('ante');
    session.toggleJackpot();
    session.start();
    const second = session.snapshot();
    expect(second.roundNumber).toBe(2);
    expect(second.cardBack).toBe('blue');
    expect(second.communityCards).toHaveLength(2);

    session.fold();
    session.revealJackpot();
    session.nextRound();
    session.placeBet('pairPlus');
    session.start();
    expect(session.snapshot().roundNumber).toBe(3);
    expect(session.snapshot().cardBack).toBe('red');
    expect(session.snapshot().communityCards).toHaveLength(0);
  });

  it('returns to the red back after chips are reset', () => {
    resetJackpot();
    const session = new ThreeCardPokerSession({ bankroll: STARTING_BANKROLL, seed: 2 });
    session.placeBet('ante');
    session.start();
    session.fold();
    session.nextRound();
    session.placeBet('ante');
    session.start();
    expect(session.snapshot().cardBack).toBe('blue');
    session.resetChips();
    expect(session.snapshot().roundNumber).toBe(0);
    session.placeBet('ante');
    session.start();
    expect(session.snapshot().roundNumber).toBe(1);
    expect(session.snapshot().cardBack).toBe('red');
  });
});
