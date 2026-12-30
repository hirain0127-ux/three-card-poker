import { describe, expect, it } from 'vitest';
import { ThreeCardPokerSession } from '../src/game/session';
import { footerButtons } from '../src/ui/footerButtons';

const at = (phase: Parameters<typeof footerButtons>[0]) => Object.fromEntries(footerButtons(phase).map(({ name, x }) => [name, x]));

describe('footer buttons', () => {
  it('puts rebet after a round exactly where start is while betting', () => {
    expect(at('betting')).toEqual({ clear: 162, start: 360, rebet: 558 });
    expect(at('settled')).toEqual({ next: 162, rebet: 360 });
    expect(at('decision')).toEqual({ play: 261, fold: 459 });
  });

  it('starts the next round with rebet and then start', () => {
    const session = new ThreeCardPokerSession({ bankroll: 10_000, seed: 1 });
    session.placeBet('ante');
    session.start();
    session.fold();
    expect(session.rebet().ok).toBe(true);
    expect(session.snapshot()).toMatchObject({ phase: 'betting', ante: 100 });
    expect(session.start().ok).toBe(true);
    expect(session.snapshot().phase).toBe('decision');
  });

  it('goes back to an empty table without going negative when chips run short', () => {
    const session = new ThreeCardPokerSession({ bankroll: 200, seed: 3 });
    session.placeBet('ante');
    session.start();
    session.fold();
    expect(session.rebet().ok).toBe(false);
    expect(session.snapshot()).toMatchObject({ phase: 'betting', ante: 0, bankroll: 100 });
    expect(session.start().ok).toBe(false);
    expect(session.snapshot().bankroll).toBe(100);
  });
});
