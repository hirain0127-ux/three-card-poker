import { describe, expect, it, vi } from 'vitest';
import { jackpotShow } from '../src/ui/jackpotShow';
import { cards } from './helpers';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/ui/cards', () => ({
  CARD_ASPECT: 2.5 / 3.5,
  ensureLargeBackTexture: () => 'back',
  ensureLargeCardTexture: (_scene: unknown, card: { rank: number; suit: string }) => `${card.rank}${card.suit}`,
}));
vi.mock('../src/ui/widgets', () => ({
  addLabel: (scene: { item: (kind: string, text: string) => unknown }, _x: number, _y: number, text: string) =>
    scene.item('label', text),
}));
const { RevealView, HAND_HOLD_MS } = await import('../src/ui/revealView');

describe('which cards make the jackpot hand', () => {
  it.each([
    ['Ks Kd', 'Kh 7c 2d', '三條　JP 中獎', [1, 1, 1, 0, 0]],
    ['Ks 7d', 'Kh Kc Kd', '四條　JP 中獎', [1, 0, 1, 1, 1]],
    ['Ks 7d', 'Kh Kc 7s', '葫蘆　JP 中獎', [1, 1, 1, 1, 1]],
    ['9s 8d', '7h 6c 5s', '順子　JP 中獎', [1, 1, 1, 1, 1]],
    ['9s 2s', '7s 6s 4s', '同花　JP 中獎', [1, 1, 1, 1, 1]],
    ['Ks Kd', '7h 7c 2d', '兩對　JP 未中獎', [0, 0, 0, 0, 0]],
  ])('%s with %s', (community, player, text, used) => {
    const show = jackpotShow(cards(community), cards(player), false);
    expect(show.text).toBe(text);
    expect(show.used).toEqual(used.map(Boolean));
    expect(show.won).toBe(used.includes(1));
  });

  it('never marks a win after a fold', () => {
    const show = jackpotShow(cards('Ks Kd'), cards('Kh 7c 2d'), true);
    expect(show).toEqual({ won: false, text: '三條　棄牌，JP 不賠', used: Array(5).fill(false) });
  });
});

/** 動畫立刻到終點，等待時記下當時畫面上的東西。 */
class Item {
  alpha = 1;
  scaleX = 1;
  constructor(readonly kind: string, public name = '', public x = 0, public y = 0, public list: Item[] = []) {}
  add(items: Item | Item[]) { this.list.push(...[items].flat()); return this; }
  destroy() { this.name = 'destroyed'; }
  setAlpha(alpha: number) { this.alpha = alpha; return this; }
  setText(text: string) { this.name = text; return this; }
  setTexture(name: string) { this.name = name; return this; }
  setScale(scale: number) { this.scaleX = scale; return this; }
  bringToTop() { return this; }
  setDepth() { return this; }
  setVisible() { return this; }
  setInteractive() { return this; }
  on() { return this; }
  setDisplaySize() { return this; }
  lineStyle() { this.name = 'frame'; return this; }
  fillStyle() { this.name = 'shade'; return this; }
  strokeRoundedRect() { return this; }
  fillRoundedRect() { return this; }
}

async function play(faceUp: boolean, withHand = true) {
  const item = (kind: string, name = '') => new Item(kind, name);
  const steps: Array<{ ms: number; cards: Array<{ face: string; x: number; y: number; mark?: string }> }> = [];
  let root: Item;
  const scene = {
    item,
    add: {
      rectangle: () => item('rectangle'),
      image: (_x: number, _y: number, name: string) => item('image', name),
      graphics: () => item('graphics'),
      container: (x: number, y: number, list: Item[]) => (root = root ?? new Item('container', '', x, y, list)) && (list[0]!.kind === 'image' ? new Item('card', '', x, y, list) : root),
    },
    tweens: {
      add: ({ targets, onComplete, duration, ease, ...props }: Record<string, unknown> & { targets: Item; onComplete: () => void }) => {
        void duration; void ease;
        Object.assign(targets, props);
        onComplete();
      },
      killTweensOf: () => undefined,
    },
    time: {
      delayedCall: (ms: number, run: () => void) => {
        const shown = root.list.filter(({ kind, name }) => kind === 'card' && name !== 'destroyed');
        steps.push({ ms, cards: shown.map(({ list, x, y }) => ({ face: list[0]!.name, x, y, mark: list[1]?.name })) });
        run();
      },
    },
  };
  const player = cards('Kh 7c 2d');
  const community = cards('Ks Kd');
  const spots = (count: number) => Array.from({ length: count }, (_, x) => ({ x, y: 0 }));
  const onLift = vi.fn();
  const onDone = vi.fn();
  await new RevealView(scene as never).open({
    title: 'JP 開牌', cards: community, back: 'red', table: spots(2), tableWidth: 76, faceUp, onDone,
    hand: withHand ? { cards: player, table: spots(3), tableWidth: 218, show: jackpotShow(community, player, faceUp), onLift } : undefined,
  });
  return { steps, onLift, onDone };
}

describe('all five cards after the jackpot opens', () => {
  it('turns the two cards first, then holds all five with the winning ones marked', async () => {
    const { steps, onLift, onDone } = await play(false);
    expect(steps.slice(0, -1).every(({ cards: shown }) => shown.length === 2)).toBe(true);
    const five = steps.at(-1)!;
    expect(five.ms).toBe(HAND_HOLD_MS);
    expect(five.cards.map(({ face }) => face).sort()).toEqual(['13d', '13h', '13s', '2d', '7c']);
    const at = (face: string) => five.cards.find((card) => card.face === face)!;
    expect(at('13h').y - at('13s').y).toBeGreaterThanOrEqual(210 * 1.4);
    expect(at('7c').x - at('13h').x).toBeGreaterThan(210);
    expect(at('2d').x - at('7c').x).toBeGreaterThan(210);
    expect(['13s', '13d', '13h', '7c', '2d'].map((face) => at(face).mark)).toEqual(['frame', 'frame', 'frame', 'shade', 'shade']);
    expect(onLift).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('shows the five at once after a fold, without turning cards or marks', async () => {
    const { steps, onDone } = await play(true);
    expect(steps).toHaveLength(1);
    expect(steps[0]!.cards).toHaveLength(5);
    expect(steps[0]!.cards.every(({ face, mark }) => face !== 'back' && mark === undefined)).toBe(true);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('holds the five only briefly before the result panel', () => {
    expect(HAND_HOLD_MS).toBeGreaterThanOrEqual(500);
    expect(HAND_HOLD_MS).toBeLessThanOrEqual(1000);
  });

  it('leaves the dealer reveal as it was', async () => {
    const { steps, onLift } = await play(false, false);
    expect(steps.every(({ cards: shown, ms }) => shown.length === 2 && ms < HAND_HOLD_MS)).toBe(true);
    expect(onLift).not.toHaveBeenCalled();
  });
});
