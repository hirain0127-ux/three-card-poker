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
    // 等待收回時中格只有「收回籌碼」，左格照樣是「下一局」
    expect(at('collectable')).toEqual({ next: 162, collect: 360 });
  });

  it('keeps fold, rebet and start under the same finger', () => {
    // 高度、寬度與離底邊的距離全部按鈕共用一組，只有 x 會不同
    expect(new Set([at('decision').fold, at('collectable').collect, at('settled').rebet, at('betting').start])).toEqual(new Set([360]));
    expect(SHARED_FOOTER.buttons).toMatchObject({ fromBottom: 148, w: 184, h: 64 });
  });

  it.each([
    ['decision', 'settled', 'rebet'],
    ['settled', 'collectable', 'collect'],
    ['collectable', 'settled', 'rebet'],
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

  const guarded = () => {
    const guard = new ButtonSwapGuard<FooterButton>();
    const show = (phase: Parameters<typeof footerButtons>[0] | null, now: number) =>
      guard.update((phase ? footerButtons(phase) : []).map(({ name, x }) => ({ action: name, x })), now);
    return { guard, show };
  };

  it.each(['play', 'fold'] as const)('ignores %s until 300ms after the last card has landed', (action) => {
    const { guard, show } = guarded();
    show('betting', 0);
    // 直接開牌：按鈕一發牌就看得到，但牌還在飛
    show('decision', 1000);
    guard.deal();
    // 發牌途中重畫也不會提早開始計時
    show('decision', 1200);
    expect([1000, 1300, 1900].map((at) => guard.accepts(action, at))).toEqual([false, false, false]);
    guard.dealt(2000);
    show('decision', 2100);
    // 太早按下、牌到齊後才處理的也不算
    expect([1900, 2299, 2300].map((at) => guard.accepts(action, at))).toEqual([false, false, true]);
  });

  it.each(['play', 'fold'] as const)('ignores %s until 300ms after the squeezed cards are open', (action) => {
    const { guard, show } = guarded();
    show(null, 1000);
    guard.deal();
    guard.dealt(1480);
    // 咪牌中：牌發完了，玩家的牌還沒開
    expect(guard.accepts(action, 5000)).toBe(false);
    show('decision', 6000);
    expect([6299, 6300].map((at) => guard.accepts(action, at))).toEqual([false, true]);
  });

  it('leaves the buttons after a round on the plain 300ms rule', () => {
    const { guard, show } = guarded();
    show('settled', 0);
    guard.dealt(1000);
    expect([299, 300, 1001].map((at) => guard.accepts('rebet', at))).toEqual([false, true, true]);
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
