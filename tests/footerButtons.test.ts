import { describe, expect, it } from 'vitest';
import { ThreeCardPokerSession } from '../src/game/session';
import { ButtonSwapGuard } from '../src/ui/buttonSwapGuard';
import { footerButtons, type FooterButton } from '../src/ui/footerButtons';
import { SHARED_FOOTER } from '../src/ui/sharedLayout';

const at = (phase: Parameters<typeof footerButtons>[0]) => Object.fromEntries(footerButtons(phase).map(({ name, x }) => [name, x]));

describe('footer buttons', () => {
  it('puts rebet after a round exactly where start is while betting', () => {
    expect(at('betting')).toEqual({ clear: 162, start: 360, rebet: 558 });
    expect(at('settled')).toEqual({ next: 162, rebet: 360 });
    expect(at('decision')).toEqual({ play: 162, fold: 360 });
  });

  it('keeps fold, rebet and start under the same finger', () => {
    // 高度、寬度與離底邊的距離全部按鈕共用一組，只有 x 會不同
    expect(new Set([at('decision').fold, at('settled').rebet, at('betting').start])).toEqual(new Set([360]));
    expect(SHARED_FOOTER.buttons).toMatchObject({ fromBottom: 60, w: 184, h: 64 });
  });

  it.each([
    ['decision', 'settled', 'rebet'],
    ['settled', 'betting', 'start'],
    ['betting', 'decision', 'fold'],
  ] as const)('ignores a press within 300ms of %s turning into %s', (from, to, action) => {
    const guard = new ButtonSwapGuard<FooterButton>();
    const show = (phase: typeof from | typeof to, now: number) =>
      guard.update(footerButtons(phase).map(({ name, x }) => ({ action: name, x })), now);
    show(from, 0);
    show(to, 1000);
    // 重畫同一排不重新計時
    show(to, 1200);
    expect([1000, 1299, 1300].map((at) => guard.accepts(action, at))).toEqual([false, false, true]);
    expect(SHARED_FOOTER.buttonSwapGuardMs).toBe(300);
    // 收起來再出現也要等
    guard.update([], 2000);
    expect(guard.accepts(action, 2400)).toBe(false);
    show(to, 3000);
    expect([3299, 3300].map((at) => guard.accepts(action, at))).toEqual([false, true]);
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
