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

  it('deals player 3, dealer 3, and 2 jackpot community cards', () => {
    const dealt = dealRound(shuffledDeck(createRng(7)));
    expect(dealt.player).toHaveLength(3);
    expect(dealt.dealer).toHaveLength(3);
    expect(dealt.community).toHaveLength(2);
    expect(dealt.remaining).toHaveLength(44);
  });
});
