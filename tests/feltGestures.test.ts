import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readBankroll, writeBankroll } from '../src/game/bankroll';
import { ThreeCardPokerSession } from '../src/game/session';
import { resetJackpot } from '../src/jackpot/sharedJackpot';
import { ButtonSwapGuard } from '../src/ui/buttonSwapGuard';
import { footerButtons, type FooterButton } from '../src/ui/footerButtons';
import { SHARED_FOOTER, SHARED_GESTURE } from '../src/ui/sharedLayout';
import { TableGestures } from '../src/ui/tableGestures';
import { tableLayout } from '../src/ui/tableLayout';
import sceneSource from '../src/scenes/GameScene.ts?raw';
import { stackedDeck } from './helpers';

vi.mock('phaser', () => ({ default: {} }));
const { chipTrayShown, feltActions, onBlankFelt } = await import('../src/ui/feltGestures');
type TableAction = import('../src/ui/feltGestures').TableAction;

const H = 1558;
const WIN = 'Kh Kd Tc Qh 9d 7c';

/** 真的牌局、防連點與手勢，跟場景一樣接；animating 是結算動畫蓋住桌面的時候。 */
function table(bankroll = 10_000) {
  let saved = String(bankroll);
  const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; } };
  const session = new ThreeCardPokerSession({ bankroll, seed: 1, persistBankroll: (amount) => writeBankroll(amount, storage) });
  const guard = new ButtonSwapGuard<FooterButton>();
  const gestures = new TableGestures<TableAction>();
  const done: Array<[TableAction, boolean]> = [];
  let animating = false;
  const show = (row: Parameters<typeof footerButtons>[0] | null, now: number, moving = false) => {
    animating = moving;
    gestures.reset();
    guard.update((row ? footerButtons(row) : []).map(({ name, x }) => ({ action: name, x })), now);
  };
  const down = (at: number, x = 60, y = 1000) => {
    const ready = (button: FooterButton) => guard.accepts(button, at) && (button !== 'rebet' || session.snapshot().lastBets !== null);
    gestures.down(1, x, y, at, !animating && onBlankFelt(tableLayout(H), H, x, y, chipTrayShown(session.snapshot().phase)) ? feltActions(ready) : null);
  };
  const up = (at: number, x: number, y: number) => {
    const action = gestures.up(1, x, y, at);
    if (!action) return;
    done.push([action, action === 'fold' ? session.fold().ok : action === 'start' ? session.start().ok : session.rebet().ok]);
    show(session.snapshot().phase === 'betting' ? 'betting' : session.snapshot().phase === 'decision' ? 'decision' : 'settled', at);
  };
  const swipe = (at: number, { dx = 0, dy = -200, ms = 200, x = 60, y = 1000 } = {}) => {
    down(at, x, y);
    up(at + ms, x + dx, y + dy);
  };
  const doubleTap = (at: number, x = 60, y = 1000) => {
    for (const t of [at, at + 150]) {
      down(t, x, y);
      up(t + 40, x, y);
    }
  };
  const deal = (deck = WIN) => {
    session.setNextDeck(stackedDeck(deck));
    session.placeBet('ante');
    session.start();
    show('decision', 0);
  };
  return { session, guard, done, show, swipe, doubleTap, deal, reload: () => readBankroll(storage) };
}

beforeEach(() => resetJackpot());

// 決策者 2026-12-30 20:45
describe('folding with a swipe up', () => {
  it('folds just like the button', () => {
    const t = table();
    t.deal();
    t.swipe(1000);
    expect(t.done).toEqual([['fold', true]]);
    expect(t.session.snapshot().settlement?.folded).toBe(true);
  });

  it.each([
    ['too short', { dy: -119 }], ['too slow', { ms: 701 }], ['too slanted', { dx: 101 }], ['down', { dy: 200 }], ['sideways', { dx: 200, dy: 0 }],
  ])('ignores a swipe that is %s', (_name, swipe) => {
    expect(SHARED_GESTURE.swipeUp).toEqual({ minUp: 120, steep: 2, maxMs: 700 });
    const t = table();
    t.deal();
    t.swipe(1000, swipe);
    expect(t.done).toEqual([]);
  });

  it('never folds or plays on a tap or a double tap', () => {
    const t = table();
    t.deal();
    t.doubleTap(1000);
    expect([t.done, t.session.snapshot().phase]).toEqual([[], 'decision']);
  });

  it('waits for the cards and 300ms more, counted from the press', () => {
    const t = table();
    t.deal();
    t.guard.deal();
    t.swipe(1000);
    t.guard.dealt(2000);
    t.swipe(2299, { ms: 400 });
    expect(t.done).toEqual([]);
    t.swipe(2700);
    expect(t.done).toHaveLength(1);
  });

  it('does nothing while no button is up: squeezing, cards opening, jackpot panel', () => {
    const t = table();
    t.deal();
    t.show(null, 1000);
    t.swipe(5000);
    t.doubleTap(6000);
    expect(t.done).toEqual([]);
  });
});

describe('where a gesture may start', () => {
  it.each([1280, 1558])('leaves out every button, spot and chip at height %i', (height) => {
    const l = tableLayout(height);
    const blank = (x: number, y: number, trayShown = true) => onBlankFelt(l, height, x, y, trayShown);
    const { spotMargin } = SHARED_GESTURE;
    const busy: Array<[string, number, number]> = [
      ['咪牌', 378, 36], ['重置', 656, 36], ['Pair Plus', l.pair.x, l.pair.y], ['6 Card', l.sixCard.x, l.sixCard.y], ['JP', 360, l.jpY],
      ['Ante', 360, l.anteY], ['Play', 360, l.play.y], ['Play 角落', 360 + l.play.box / 2, l.play.y + l.play.box / 2],
      ['Pair Plus 外圈', l.pair.x - l.radius - spotMargin, l.pair.y], ['籌碼框', 143, height - 120], ['開始', 360, height - 60],
    ];
    expect(busy.filter(([, x, y]) => blank(x, y) || blank(x, y, false))).toEqual([]);
    // 籌碼、兩顆之間與外圍 24：看得到時不算空白，收起後算
    const { x, fromBottom, hitRadius } = SHARED_FOOTER.chips;
    const reach = hitRadius + spotMargin;
    const tray = [...fromBottom.map((up) => [x, height - up]), [x, height - 338], [x, height - 222], [x - reach, height - 280]] as Array<[number, number]>;
    expect(tray.map((at) => [blank(...at), blank(...at, false)])).toEqual(tray.map(() => [false, true]));
    expect(blank(x - reach - 1, height - 280)).toBe(true);
    // 注區左右兩側是空的
    expect([blank(60, l.play.y), blank(560, l.play.y - 40)]).toEqual([true, true]);
  });

  it('ignores a swipe that starts on a spot', () => {
    const t = table();
    t.deal();
    const { anteY } = tableLayout(H);
    t.swipe(1000, { x: 360, y: anteY });
    expect(t.done).toEqual([]);
  });
});

// 決策者 2026-12-30 20:48
describe('gestures while betting', () => {
  it('starts on a double tap and not on a single one', () => {
    const t = table();
    t.session.placeBet('ante');
    t.show('betting', 0);
    t.swipe(1000, { dy: 0 });
    expect(t.done).toEqual([]);
    t.doubleTap(3000);
    expect([t.done, t.session.snapshot().phase]).toEqual([[['start', true]], 'decision']);
  });

  it('gives the same hint as the button when nothing is bet', () => {
    const t = table();
    t.show('betting', 0);
    t.doubleTap(1000);
    expect(t.done).toEqual([['start', false]]);
    expect(t.session.snapshot()).toMatchObject({ phase: 'betting', message: '請至少下注 Ante 或 Pair Plus。' });
  });

  it('rebets on a swipe up, and does nothing without a last round', () => {
    const t = table();
    t.show('betting', 0);
    t.swipe(1000);
    expect(t.done).toEqual([]);
    t.deal();
    t.session.fold();
    t.session.nextRound();
    t.show('betting', 0);
    t.swipe(1000);
    expect(t.done).toEqual([['rebet', true]]);
    expect(t.session.snapshot()).toMatchObject({ ante: 100, bankroll: 9_800 });
    // 再滑一次是換掉，不是疊上去
    t.swipe(2000);
    expect(t.session.snapshot()).toMatchObject({ ante: 100, bankroll: 9_800 });
  });

  it('gives the same hint as the button when chips run short', () => {
    const t = table(200);
    t.deal();
    t.session.fold();
    t.show('settled', 0);
    t.swipe(1000);
    expect(t.done).toEqual([['rebet', false]]);
    expect(t.session.snapshot()).toMatchObject({ phase: 'betting', ante: 0, bankroll: 100, message: '籌碼不足，無法用上一局注碼再下一次。' });
  });

  it('does not run on from a rebet into a deal within 300ms', () => {
    const t = table();
    t.deal();
    t.session.playHand();
    t.show('collectable', 0);
    t.swipe(1000);
    t.doubleTap(1210);
    expect(t.done).toEqual([['rebet', true]]);
    t.doubleTap(1600);
    expect(t.done.at(-1)).toEqual(['start', true]);
  });
});

describe('gestures while the winnings wait', () => {
  const waiting = () => {
    const t = table();
    t.deal();
    t.session.playHand();
    return t;
  };

  it('collects and rebets on one swipe, charging the bet once, also after a reload', () => {
    const t = waiting();
    const settled = t.session.snapshot().bankroll;
    expect(settled).toBe(10_200);
    t.show('collectable', 0);
    t.swipe(1000);
    expect(t.done).toEqual([['rebet', true]]);
    expect(t.session.snapshot()).toMatchObject({ phase: 'betting', ante: 100, bankroll: settled - 100 });
    expect(t.reload()).toBe(settled - 100);
  });

  it('never deals on a double tap', () => {
    const t = waiting();
    t.show('collectable', 0);
    t.doubleTap(1000);
    t.show('settled', 2000);
    t.doubleTap(3000);
    expect([t.done, t.session.snapshot().phase]).toEqual([[], 'settled']);
  });

  it('ignores a swipe during the payout', () => {
    const t = waiting();
    t.show('collectable', 0, true);
    t.swipe(1000);
    expect([t.done, t.reload()]).toEqual([[], 10_200]);
  });
});

// 決策者 2026-12-31 01:18
describe('the place of the chips once they are put away', () => {
  const chip = { x: SHARED_FOOTER.chips.x, y: H - SHARED_FOOTER.chips.fromBottom[1] };

  it('folds, collects and rebets there', () => {
    const t = table();
    t.deal();
    t.swipe(1000, chip);
    expect(t.done).toEqual([['fold', true]]);
    t.session.nextRound();
    t.deal();
    t.session.playHand();
    t.show('collectable', 3000);
    t.swipe(4000, chip);
    expect(t.done.at(-1)).toEqual(['rebet', true]);
    expect(t.session.snapshot()).toMatchObject({ phase: 'betting', ante: 100 });
  });

  it('does nothing while jackpot chips, cards or payouts move, or before the cards have landed', () => {
    const t = table();
    t.deal();
    // 收 JP、發牌、咪牌途中沒有按鈕
    t.show(null, 1000);
    t.swipe(2000, chip);
    t.doubleTap(3000, chip.x, chip.y);
    t.guard.deal();
    t.show('decision', 4000);
    t.swipe(5000, chip);
    t.guard.dealt(6000);
    t.swipe(6299, chip);
    expect([t.done, t.session.snapshot().phase]).toEqual([[], 'decision']);
    t.session.playHand();
    t.show('collectable', 7000, true);
    t.swipe(8000, chip);
    t.doubleTap(9000, chip.x, chip.y);
    expect([t.done, t.session.snapshot().phase]).toEqual([[], 'settled']);
  });

  it('never deals when chips are picked as soon as they are back', () => {
    const t = table();
    t.deal();
    t.session.fold();
    t.show('settled', 0);
    t.swipe(1000, chip);
    expect([t.done, t.session.snapshot().phase]).toEqual([[['rebet', true]], 'betting']);
    for (const at of [1250, 1600, 2400]) {
      t.doubleTap(at, chip.x, chip.y);
      t.doubleTap(at + 200, chip.x, chip.y + 58);
      t.swipe(at + 400, chip);
    }
    expect([t.done, t.session.snapshot().phase]).toEqual([[['rebet', true]], 'betting']);
  });

  it('shows the chips and guards their place by the same rule in the scene', () => {
    expect((['betting', 'decision', 'settled'] as const).map(chipTrayShown)).toEqual([true, false, false]);
    expect(sceneSource).toContain('this.chipLayer.setVisible(chipTrayShown(snap.phase));');
    expect(sceneSource).toMatch(/trayShown = chipTrayShown\(this\.session\.snapshot\(\)\.phase\);\s+const blank = clear && [^;]*onBlankFelt\(LAYOUT, GAME_HEIGHT, x, y, trayShown\);/);
  });
});
