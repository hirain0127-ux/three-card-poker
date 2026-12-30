import { describe, expect, it, vi } from 'vitest';
import type { Card } from '../src/rules/cards';
import { jackpotShow } from '../src/ui/jackpotShow';
import { cards } from './helpers';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/ui/cards', () => ({
  CARD_ASPECT: 2.5 / 3.5,
  ensureLargeBackTexture: () => 'back',
  ensureLargeCardTexture: (_scene: unknown, card: Card) => `${card.rank}${card.suit}`,
}));
vi.mock('../src/ui/widgets', () => ({
  addLabel: (scene: FakeScene, x: number, y: number, text: string, size: number, color: string) => scene.node('label', { x, y, text, size, color }),
}));
const { HAND_HOLD_MS, RevealView } = await import('../src/ui/revealView');

type Node = Record<string, unknown> & { kind: string; list: Node[] };
type Pointer = (...args: unknown[]) => void;
interface FakeScene { node: (kind: string, data?: Record<string, unknown>) => Node }

/** 時間由測試推進的假場景。 */
function stage() {
  let now = 0;
  let jobs: Array<{ at: number; targets?: unknown; run: () => void }> = [];
  const tweens: Array<{ at: number; targets: unknown; props: Record<string, unknown> }> = [];
  const node = (kind: string, data: Record<string, unknown> = {}): Node => {
    const self: Node = {
      kind, x: 0, y: 0, scaleX: 1, scaleY: 1, alpha: 1, visible: true, list: [], on: {} as Record<string, Pointer>, ...data,
    } as never;
    const chain = (set: (...args: never[]) => void) => (...args: unknown[]) => { set(...(args as never[])); return self; };
    const handlers: Record<string, Pointer> = {};
    return Object.assign(self, {
      handlers,
      on: chain((name: string, run: Pointer) => { handlers[name] = run; }),
      add: chain((items: Node | Node[]) => { self.list.push(...[items].flat()); }),
      setAlpha: chain((alpha: number) => { self.alpha = alpha; }),
      setText: chain((text: string) => { self.text = text; }),
      setTexture: chain((key: string) => { self.key = key; }),
      setVisible: chain((visible: boolean) => { self.visible = visible; }),
      setPosition: chain((x: number, y: number) => Object.assign(self, { x, y })),
      setScale: chain((scale: number) => Object.assign(self, { scaleX: scale, scaleY: scale })),
      setDisplaySize: chain(() => {}), setDepth: chain(() => {}), setInteractive: chain(() => {}),
      lineStyle: chain((_w: number, color: number) => { self.stroke = color; }),
      fillStyle: chain((color: number, alpha: number) => { self.fill = [color, alpha]; }),
      strokeRoundedRect: chain(() => {}), fillRoundedRect: chain(() => {}),
      bringToTop: chain(() => {}), destroy: () => {},
    });
  };
  const scene = {
    node,
    add: {
      rectangle: (x: number, y: number, w: number, h: number) => node('dim', { x, y, w, h }),
      container: (x: number, y: number, list: Node[] = []) => node('container', { x, y, list: [...list] }),
      image: (_x: number, _y: number, key: string) => node('image', { key }),
      graphics: () => node('mark'),
    },
    tweens: {
      add: ({ targets, duration, ease: _ease, onComplete, ...props }: Record<string, unknown>) => {
        tweens.push({ at: now, targets, props });
        jobs.push({ at: now + (duration as number), targets, run: () => { Object.assign(targets as object, props); (onComplete as () => void)(); } });
      },
      killTweensOf: (list: unknown[]) => { jobs = jobs.filter(({ targets }) => !targets || !list.includes(targets)); },
    },
    time: { delayedCall: (ms: number, run: () => void) => jobs.push({ at: now + ms, run }) },
  };
  const advance = async (ms: number): Promise<void> => {
    for (const end = now + ms; now < end; ) {
      now += 10;
      const due = jobs.filter(({ at }) => at <= now);
      jobs = jobs.filter(({ at }) => at > now);
      due.forEach(({ run }) => run());
      for (let i = 0; i < 20; i += 1) await Promise.resolve();
    }
  };
  return { scene, advance, tweens, time: () => now };
}

const table = (count: number) => Array.from({ length: count }, (_, index) => ({ x: 50 + index * 80, y: 900 }));

function open(options: { jp?: string; player?: string; folded?: boolean; dealer?: boolean } = {}) {
  const { scene, advance, tweens, time } = stage();
  const view = new RevealView(scene as never);
  const { root, dim } = view as unknown as { root: Node; dim: Node & { handlers: Record<string, Pointer> } };
  const community = cards(options.jp ?? 'Jh Kh');
  const player = cards(options.player ?? '2h 5h 9h');
  const folded = options.folded ?? false;
  const calls = { done: -1, lift: 0 };
  void view.open({
    title: 'JP 開牌', cards: community, back: 'red', table: table(2), tableWidth: 76, faceUp: folded,
    ...(options.dealer ? {} : {
      hand: {
        cards: player, table: table(3), tableWidth: 218, show: jackpotShow(community, player, folded), onLift: () => { calls.lift += 1; },
      },
    }),
    onDone: () => { calls.done = time(); },
  });
  const event = { stopPropagation: vi.fn() };
  const tap = () => dim.handlers.pointerdown?.({}, 0, 0, event);
  const shot = () => JSON.stringify(
    root.list.map(({ kind, x, y, scaleX, scaleY, alpha, text, color, list }) => ({
      kind, x, y, scaleX, scaleY, alpha, text, color, parts: list.map(({ kind: part, key, stroke, fill }) => ({ part, key, stroke, fill })),
    })),
  );
  const lineup = () => root.list.some(({ text }) => text === '玩家底牌');
  /** 推進到五張一起亮著的那一刻。 */
  const untilLineup = async (): Promise<number> => {
    while (!lineup()) {
      if (time() > 20_000) throw new Error('never lined up');
      await advance(10);
    }
    return time();
  };
  return { advance, calls, dim, event, lineup, shot, tap, time, tweens, untilLineup };
}

describe('skipping the jackpot reveal', () => {
  const HANDS = [
    ['a flush', {}],
    ['three of a kind', { jp: '9c 9d', player: '9h 2s Kd' }],
    ['no win', { jp: '2c 3d', player: '9h Js Kd' }],
    ['a fold', { folded: true }],
  ] as const;

  it.each(HANDS)('ends on exactly the same picture with %s', async (_name, hand) => {
    const full = open(hand);
    const end = await full.untilLineup();
    const picture = full.shot();
    for (let at = 0; at < end; at += 90) {
      const quick = open(hand);
      await quick.advance(at);
      quick.tap();
      await quick.advance(10);
      expect(quick.lineup()).toBe(true);
      expect(quick.shot()).toBe(picture);
      expect(quick.calls.lift).toBe(1);
      // 被跳過的動畫不會之後又冒出來動到畫面
      await quick.advance(HAND_HOLD_MS - 30);
      expect(quick.shot()).toBe(picture);
    }
  });

  it('still holds 0.8 seconds before the payout, once', async () => {
    expect(HAND_HOLD_MS).toBe(800);
    const full = open();
    const end = await full.untilLineup();
    await full.advance(3000);
    const rest = full.calls.done - end;

    const quick = open();
    await quick.advance(500);
    const from = quick.time();
    quick.tap();
    await quick.advance(300);
    // 停留中再點也不會縮短
    quick.tap();
    await quick.advance(3000);
    expect(quick.calls.done - from).toBeGreaterThanOrEqual(800);
    expect(Math.abs(quick.calls.done - from - rest)).toBeLessThanOrEqual(10);
  });

  it('swallows the tap over the whole stage', async () => {
    const quick = open();
    await quick.advance(300);
    quick.tap();
    expect(quick.event.stopPropagation).toHaveBeenCalled();
    expect([quick.dim.w, Number(quick.dim.h) >= 1600]).toEqual([720, true]);
    // 透明度 0 的物件收不到點擊，會漏到下面的注區
    expect(open().dim.alpha).toBeGreaterThan(0);
  });

  it('leaves the dealer reveal alone', async () => {
    const plain = open({ dealer: true });
    await plain.advance(6000);
    const tapped = open({ dealer: true });
    await tapped.advance(500);
    tapped.tap();
    await tapped.advance(5500);
    expect(tapped.calls.done).toBe(plain.calls.done);
  });
});
