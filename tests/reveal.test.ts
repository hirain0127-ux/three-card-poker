import { beforeEach, describe, expect, it } from 'vitest';
import { nextReveal } from '../src/game/reveal';
import { ThreeCardPokerSession } from '../src/game/session';
import { resetJackpot } from '../src/jackpot/sharedJackpot';

function decided(action: 'fold' | 'playHand') {
  const session = new ThreeCardPokerSession({ bankroll: 10_000, seed: 1 });
  session.placeBet('ante');
  session.toggleJackpot();
  session.start();
  session[action]();
  return session;
}

const stepOf = (session: ThreeCardPokerSession, dealerRevealed: boolean) => {
  const { settlement, jackpotPending } = session.snapshot();
  return nextReveal({ folded: settlement!.folded, dealerRevealed, jackpotPending });
};

describe('how the table cards open', () => {
  beforeEach(() => resetJackpot());

  it('opens the dealer and jackpot cards together after a fold', () => {
    const session = decided('fold');
    expect(stepOf(session, false)).toBe('all-at-once');
    session.revealJackpot();
    expect(session.snapshot().jackpot?.foldedOut).toBe(true);
    expect(stepOf(session, true)).toBe('none');
  });

  it('floats the dealer cards first and then the jackpot cards when playing on', () => {
    const session = decided('playHand');
    expect(stepOf(session, false)).toBe('dealer');
    expect(stepOf(session, true)).toBe('jackpot');
    session.revealJackpot();
    expect(stepOf(session, true)).toBe('none');
  });
});
