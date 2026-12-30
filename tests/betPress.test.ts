import { beforeEach, describe, expect, it } from 'vitest';
import { BetPress } from '../src/game/betPress';
import { ThreeCardPokerSession, type ClearableSpot } from '../src/game/session';
import { resetJackpot } from '../src/jackpot/sharedJackpot';
import { SHARED_LONG_PRESS } from '../src/ui/sharedLayout';

describe('long press timing', () => {
  // 兩個遊戲的測試都寫死同一組數字，只改一邊就會紅
  it('uses the values agreed with the other table', () => {
    expect(SHARED_LONG_PRESS).toEqual({
      ms: 1000, showAfterMs: 120, dragTolerance: 24, fadeTo: 0.3,
      ring: { offset: 7, width: 7, color: 0xffe082, alpha: 1, track: 0x07211a, trackAlpha: 0.7 },
    });
  });

  it('is a tap when released before one second', () => {
    const press = new BetPress<string>();
    press.down('ante', 5000, 50, 50, true);
    expect(press.tick(5999)).toBeNull();
    expect(press.up(5999)).toEqual({ kind: 'tap', spot: 'ante' });
    expect(press.up(6000)).toBeNull();
  });

  it('clears at one second while still held, and the release adds nothing', () => {
    const press = new BetPress<string>();
    press.down('ante', 5000, 50, 50, true);
    expect(press.tick(6000)).toBeNull();
    expect(press.tick(6016)).toEqual({ kind: 'clear', spot: 'ante' });
    expect(press.tick(6100)).toBeNull();
    expect(press.up(6200)).toBeNull();
  });

  it('still clears on release when a slow phone drew no frame in time', () => {
    const press = new BetPress<string>();
    press.down('ante', 5000, 50, 50, true);
    expect(press.up(6020)).toEqual({ kind: 'clear', spot: 'ante' });
  });

  it('does not mistake a short tap for a hold when the screen stalls', () => {
    const press = new BetPress<string>();
    press.down('ante', 5000, 50, 50, true);
    // 畫面卡了 1.3 秒，手指其實 80ms 就放開，只是放開的事件排在這一格後面
    expect(press.tick(6300)).toBeNull();
    expect(press.up(5080)).toEqual({ kind: 'tap', spot: 'ante' });
  });

  it('allows for touches that reach the page late', () => {
    const press = new BetPress<string>();
    // 按下的事件晚 150ms 才收到，放開的事件也會晚差不多久
    press.down('ante', 5000, 50, 50, true, 5150);
    expect(press.tick(6040)).toBeNull();
    expect(press.tick(6140)).toBeNull();
    expect(press.up(5990)).toEqual({ kind: 'tap', spot: 'ante' });
  });

  it('does nothing after sliding off, dragging or being interrupted', () => {
    const press = new BetPress<string>();
    press.down('ante', 5000, 50, 50, true);
    press.cancel();
    expect(press.tick(6100)).toBeNull();
    expect(press.up(6100)).toBeNull();

    press.down('ante', 7000, 50, 50, true);
    press.move(50 + SHARED_LONG_PRESS.dragTolerance + 1, 50);
    press.move(50, 50);
    expect(press.tick(8100)).toBeNull();
    expect(press.up(8100)).toBeNull();
  });

  it('puts up with the small shake of a held finger', () => {
    const press = new BetPress<string>();
    press.down('ante', 5000, 50, 50, true);
    press.move(60, 58);
    press.tick(6000);
    expect(press.tick(6016)).toEqual({ kind: 'clear', spot: 'ante' });
  });

  it('treats any press on an empty spot as a tap', () => {
    const press = new BetPress<string>();
    press.down('ante', 5000, 50, 50, false);
    expect(press.tick(6800)).toBeNull();
    expect(press.progress(6800)).toBe(0);
    expect(press.up(6800)).toEqual({ kind: 'tap', spot: 'ante' });
  });

  it('shows progress from 120 ms to the end', () => {
    const press = new BetPress<string>();
    expect(press.progress(0)).toBe(0);
    press.down('ante', 5000, 50, 50, true);
    expect(press.progress(5120)).toBe(0);
    expect(press.progress(5560)).toBeCloseTo(0.5);
    expect(press.progress(6000)).toBe(1);
  });
});

describe('clearing one bet spot', () => {
  beforeEach(() => resetJackpot());

  const loaded = (): ThreeCardPokerSession => {
    const session = new ThreeCardPokerSession({ bankroll: 10_000, seed: 1 });
    session.placeBet('ante');
    session.placeBet('ante');
    session.placeBet('pairPlus');
    session.placeBet('sixCard');
    session.toggleJackpot();
    return session;
  };

  it.each<[ClearableSpot, number]>([['ante', 200], ['pairPlus', 100], ['sixCard', 100], ['jackpot', 100]])(
    'takes back all of %s and leaves the others',
    (spot, amount) => {
      const session = loaded();
      expect(session.snapshot().bankroll).toBe(9500);
      expect(session.clearSpot(spot).ok).toBe(true);
      const after = session.snapshot();
      expect(after.bankroll).toBe(9500 + amount);
      expect([after.ante, after.pairPlus, after.sixCard, after.jackpotBet]).toEqual([
        spot === 'ante' ? 0 : 200,
        spot === 'pairPlus' ? 0 : 100,
        spot === 'sixCard' ? 0 : 100,
        spot !== 'jackpot',
      ]);
    },
  );

  it('works on bets placed by rebet', () => {
    const session = loaded();
    session.start();
    session.fold();
    session.rebet();
    const { bankroll } = session.snapshot();
    session.clearSpot('ante');
    expect(session.snapshot().ante).toBe(0);
    expect(session.snapshot().bankroll).toBe(bankroll + 200);
  });

  it('refuses once the cards are out', () => {
    const session = loaded();
    session.start();
    const before = session.snapshot();
    for (const spot of ['ante', 'pairPlus', 'sixCard', 'jackpot'] as const) {
      expect(session.clearSpot(spot).ok).toBe(false);
    }
    const after = session.snapshot();
    expect([after.ante, after.pairPlus, after.sixCard, after.jackpotBet, after.bankroll]).toEqual([
      before.ante, before.pairPlus, before.sixCard, before.jackpotBet, before.bankroll,
    ]);
  });

  it('keeps a lone 6-Card Bonus but does not let it start', () => {
    const session = new ThreeCardPokerSession({ bankroll: 10_000, seed: 1 });
    session.placeBet('ante');
    session.placeBet('sixCard');
    session.clearSpot('ante');
    expect(session.snapshot().sixCard).toBe(100);
    expect(session.start().ok).toBe(false);
  });
});
