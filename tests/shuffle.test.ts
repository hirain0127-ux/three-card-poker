import { describe, expect, it } from 'vitest';
import { createRng } from '../src/rules/rng';
import { dealRound, shuffledDeck } from '../src/rules/shuffle';
import { cardCode } from '../src/rules/cards';

describe('seeded shuffle', () => {
  it('reproduces the same deck for the same seed', () => {
    const a = shuffledDeck(createRng(42)).map(cardCode);
    const b = shuffledDeck(createRng(42)).map(cardCode);
    const c = shuffledDeck(createRng(43)).map(cardCode);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(new Set(a).size).toBe(52);
  });

  it('deals player 3 and dealer 3 without jackpot cards by default', () => {
    const dealt = dealRound(shuffledDeck(createRng(7)));
    expect(dealt.player).toHaveLength(3);
    expect(dealt.dealer).toHaveLength(3);
    expect(dealt.community).toHaveLength(0);
    expect(dealt.remaining).toHaveLength(46);
  });

  it('deals 2 jackpot cards only when the jackpot wager is included', () => {
    const dealt = dealRound(shuffledDeck(createRng(7)), true);
    expect(dealt.player).toHaveLength(3);
    expect(dealt.dealer).toHaveLength(3);
    expect(dealt.community).toHaveLength(2);
    expect(dealt.remaining).toHaveLength(44);
  });
});
