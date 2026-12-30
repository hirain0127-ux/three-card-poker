import type Phaser from 'phaser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChipDenomination } from '../src/config/game';
import type { ClearableSpot } from '../src/game/session';
import { ThreeCardPokerSession } from '../src/game/session';
import { resetJackpot } from '../src/jackpot/sharedJackpot';

vi.mock('phaser', () => ({ default: {} }));
const { ChipStack } = await import('../src/ui/chipStack');

const SPOTS = ['ante', 'pairPlus', 'sixCard', 'jackpot'] as const satisfies readonly ClearableSpot[];

/** 記下每一次動到畫面的動作：建立、擺放、刪除與動畫。 */
function fakeTable() {
  const touched: string[] = [];
  const pops: string[] = [];
  let made = 0;
  const makeScene = (spot: string) => ({
    add: {
      container: (x: number, y: number) => {
        const list: unknown[] = [];
        return {
          x, y, list,
          removeAll: () => { touched.push(spot); list.length = 0; },
          add: (items: unknown[]) => { touched.push(spot); list.push(...items); },
        };
      },
      image: (_x: number, y: number, key: string) => {
        touched.push(spot);
        const image = {
          id: (made += 1), key, y, width: 256,
          setDisplaySize: () => image,
          setY: (next: number) => { image.y = next; return image; },
          setScale: () => image,
          setAlpha: () => image,
          destroy: () => touched.push(spot),
        };
        return image;
      },
    },
    tweens: { add: () => pops.push(spot), killTweensOf: () => undefined },
  });
  const session = new ThreeCardPokerSession({ bankroll: 100_000, seed: 1 });
  const stacks = SPOTS.map((spot) => ({ spot, stack: new ChipStack(makeScene(spot) as unknown as Phaser.Scene, 0, 0) }));
  /** 跟牌桌一樣，每次動作後所有注區都重畫一遍。 */
  const redraw = (popIn: boolean) => {
    touched.length = 0;
    pops.length = 0;
    stacks.forEach(({ spot, stack }) => stack.show(session.spotAmount(spot), popIn));
    return { touched: [...new Set(touched)], pops: [...pops] };
  };
  const tap = (spot: ClearableSpot) => {
    if (spot === 'jackpot') session.toggleJackpot();
    else session.placeBet(spot);
    return redraw(true);
  };
  const chips = (spot: ClearableSpot) =>
    stacks.find((item) => item.spot === spot)!.stack.view.list as unknown as Array<{ id: number; key: string; y: number }>;
  return { session, tap, redraw, chips };
}

describe('bet stacks', () => {
  beforeEach(() => resetJackpot());

  it('leaves the jackpot and every other unchanged stack alone when another spot is bet', () => {
    const table = fakeTable();
    expect(table.tap('jackpot').pops).toEqual(['jackpot', 'jackpot', 'jackpot']);
    for (const spot of ['ante', 'pairPlus', 'sixCard'] as const) {
      expect(table.tap(spot)).toEqual({ touched: [spot], pops: [spot] });
    }
  });

  it.each([500, 1000] as ChipDenomination[])('leaves them alone after switching to the %s chip', (chip) => {
    const table = fakeTable();
    SPOTS.forEach((spot) => table.tap(spot));
    table.session.selectChip(chip);
    expect(table.redraw(false)).toEqual({ touched: [], pops: [] });
    expect(table.tap('ante')).toEqual({ touched: ['ante'], pops: ['ante'] });
    expect(table.tap('pairPlus')).toEqual({ touched: ['pairPlus'], pops: ['pairPlus'] });
  });

  it('pops only the added chip and keeps the ones already there', () => {
    const table = fakeTable();
    table.tap('ante');
    table.tap('ante');
    const before = table.chips('ante').map(({ id }) => id);
    expect(table.tap('ante').pops).toEqual(['ante']);
    expect(table.chips('ante').slice(0, 2).map(({ id }) => id)).toEqual(before);
    // 大面額墊在最下面，原本的往上挪，不重播
    table.session.selectChip(500);
    expect(table.tap('ante').pops).toEqual(['ante']);
    expect(table.chips('ante').map(({ key, y }) => [key, y + 0])).toEqual([['chip-500', 0], ['chip-100', -8], ['chip-100', -16], ['chip-100', -24]]);
  });

  it('empties only the cleared spot, and puts bets back without popping them in', () => {
    const table = fakeTable();
    SPOTS.forEach((spot) => table.tap(spot));
    table.session.clearSpot('jackpot');
    expect(table.redraw(false)).toEqual({ touched: ['jackpot'], pops: [] });
    expect(table.chips('jackpot')).toHaveLength(0);
    table.session.clearBets();
    expect(table.redraw(false).pops).toEqual([]);
    expect(SPOTS.map((spot) => table.chips(spot).length)).toEqual([0, 0, 0, 0]);
  });
});
