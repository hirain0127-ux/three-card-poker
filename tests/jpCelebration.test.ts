import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThreeCardPokerSession } from '../src/game/session';
import { resetJackpot } from '../src/jackpot/sharedJackpot';
import { jackpotPrize, playerHandLine } from '../src/ui/format';
import { reducedMotion, showJpCelebration } from '../src/ui/jpCelebration';
import { SHARED_JP_CELEBRATION as shared } from '../src/ui/sharedLayout';
import { stackedDeck } from './helpers';

const STAGE = { w: 720, h: 1558 };

interface Node {
  kind: string; value: string; list: Node[]; dead: boolean; scale: number; interactive: boolean; x: number; y: number; w: number; h: number;
  bursts: number[]; config: { maxAliveParticles: number }; fire: (name: string, pointer?: { id: number }) => void;
}

/** 時間自己走的假場景，記下所有還活著的物件、計時器與補間。 */
function fakeScene() {
  const nodes: Node[] = [];
  let timers: Array<{ delay: number; next: number; callback: () => void }> = [];
  let tweens: Array<{ targets: unknown; repeat?: number; onUpdate?: () => void; onComplete?: () => void; value?: number; delay?: number; duration: number; yoyo?: boolean; start: number }> = [];
  let now = 0;
  const make = (kind: string, data: Partial<Node> = {}): Node => {
    const handlers: Record<string, (pointer: { id: number }) => void> = {};
    const node: Record<string, unknown> = {
      kind, width: 300, height: 60, dead: false, scale: 1, interactive: false, list: [], bursts: [], context: { createLinearGradient: () => ({ addColorStop: () => {} }) }, ...data,
      add: (item: Node | Node[]) => { (node.list as Node[]).push(...[item].flat()); return self; },
      setText: (value: string) => { node.value = value; return self; },
      setScale: (scale: number) => { node.scale = scale; return self; },
      setInteractive: () => { node.interactive = true; return self; },
      explode: (count: number) => { (node.bursts as number[]).push(count); },
      on: (name: string, run: (pointer: { id: number }) => void) => { handlers[name] = run; return self; },
      fire: (name: string, pointer = { id: 1 }) => handlers[name]?.(pointer),
      destroy: () => { node.dead = true; (node.list as Node[]).forEach((child) => (child as unknown as { destroy: () => void }).destroy()); },
    };
    const self = new Proxy(node, {
      get: (target, key: string) => (key in target ? target[key] : key === 'then' ? undefined : () => self),
      set: (target, key: string, value) => { target[key] = value; return true; },
    }) as unknown as Node;
    nodes.push(self);
    return self;
  };
  const scene = {
    add: {
      container: (x: number, y: number, list: Node[] = []) => make('container', { x, y, list }),
      rectangle: (x: number, y: number, w: number, h: number) => make('dim', { x, y, w, h }),
      image: () => make('image'),
      text: (_x: number, _y: number, value: string) => make('text', { value }),
      particles: (_x: number, _y: number, _key: string, config: Node['config']) => make('particles', { config }),
    },
    textures: { exists: () => true },
    time: {
      addEvent: ({ delay, callback }: { delay: number; callback: () => void }) => {
        const timer = { delay, next: now + delay, callback };
        timers.push(timer);
        return { remove: () => { timers = timers.filter((other) => other !== timer); } };
      },
    },
    tweens: {
      add: (tween: (typeof tweens)[number]) => { tweens.push(Object.assign(tween, { start: now })); return tween; },
      killTweensOf: (targets: unknown[]) => { tweens = tweens.filter((tween) => !targets.includes(tween.targets)); },
    },
  };
  return {
    scene, nodes,
    advance: (ms: number) => {
      for (const end = now + ms; now < end; now += 20) {
        timers.forEach((timer) => { if (timer.next <= now) { timer.next += timer.delay; timer.callback(); } });
        // 不重複的補間播完就結束，跟 Phaser 一樣；火箭靠 onComplete 炸開並銷毀
        const over = tweens.filter(({ start, delay = 0, duration, yoyo, repeat = 0 }) => repeat === 0 && start + delay + duration * (yoyo ? 2 : 1) <= now);
        tweens = tweens.filter((tween) => !over.includes(tween));
        over.forEach(({ onComplete }) => onComplete?.());
      }
    },
    alive: () => ({ nodes: nodes.filter(({ dead }) => !dead).length, timers: timers.length, tweens: tweens.length }),
    tweens: () => tweens,
    of: (kind: string) => nodes.filter((node) => node.kind === kind),
  };
}
const open = (options: { calm?: boolean; amount?: number } = {}) => {
  const fake = fakeScene();
  const confirmed = vi.fn();
  const close = showJpCelebration(fake.scene as never, { onConfirm: confirmed, stage: STAGE, hand: '順子', amount: options.amount ?? 3000, calm: options.calm ?? false });
  const words = () => fake.of('text').map(({ value }) => value);
  const button = fake.of('image').find(({ interactive }) => interactive)!;
  return { ...fake, close, words, button, confirmed };
};

describe('jackpot celebration panel', () => {
  // 兩個遊戲的測試都寫死同一組數字，只改一邊就會紅
  it('uses the values agreed with the other table', () => {
    expect(shared).toEqual({
      centerY: 0.45,
      depth: 30,
      dim: { color: 0x4a0714, alpha: 0.78 },
      panel: { w: 600, h: 520, radius: 36, top: '#c4182a', bottom: '#5e0815', border: '#ffd76a', borderW: 8, inner: '#b8862b', innerGap: 14, glow: 44, popMs: 380, popFrom: 0.5 },
      title: { text: 'JP 中獎', y: -172, fontSize: 76, top: '#fffbe0', bottom: '#ffb91f', stroke: '#4a0610', strokeW: 10, star: '★', starX: 226, starSize: 44 },
      hand: { y: -84, fontSize: 38, color: '#fff4d6' },
      amount: { y: 26, fontSize: 96, maxW: 520, top: '#fffbe0', bottom: '#ffc72e', stroke: '#4a0610', strokeW: 12, countMs: 1400, popScale: 1.22, popMs: 180 },
      button: { text: '確認', y: 172, w: 300, h: 92, radius: 46, top: '#fff0a8', bottom: '#f0a500', border: '#fffbe0', borderW: 4, fontSize: 40, color: '#7a0c18', pulse: 1.05, pulseMs: 620 },
      rays: { radius: 620, count: 14, color: '255,214,102', alpha: 0.7, turnMs: 15000 },
      fireworks: {
        everyMs: 200,
        perBurst: 36,
        maxAlive: 260,
        spots: [
          { x: 0.2, y: 0.16 },
          { x: 0.82, y: 0.72 },
          { x: 0.8, y: 0.13 },
          { x: 0.18, y: 0.74 },
          { x: 0.5, y: 0.09 },
          { x: 0.5, y: 0.83 },
        ],
        colors: [0xffe082, 0xff8a65, 0x8fdcff, 0xf48fb1, 0xfff8e1],
        spark: { size: 28, lifeMs: 900, speedMin: 90, speedMax: 340, gravity: 170, alpha: 0.95, endScale: 0.3 },
      },
      confetti: { everyMs: 55, maxAlive: 90, w: 12, h: 20, lifeMs: 4600, speedMin: 260, speedMax: 420, drift: 60, spin: 260, colors: [0xffd54f, 0xff5252, 0xfff8e1, 0xffab40, 0xf48fb1] },
    });
  });

  it('starts fireworks and confetti with the panel, never more than 350 pieces at once', () => {
    const { of, advance } = open();
    const [sparks, paper] = of('particles');
    expect(sparks!.bursts).toEqual([shared.fireworks.perBurst]);
    expect(sparks!.config.maxAliveParticles + paper!.config.maxAliveParticles).toBeLessThanOrEqual(350);
    const before = sparks!.bursts.length;
    advance(10_000);
    // 十秒後還在放
    expect(sparks!.bursts.length).toBeGreaterThan(before + 20);
  });

  it('does not pile anything up over a minute', () => {
    // 火箭每 540ms 一支、煙火每 200ms 一朵：固定亂數，隔 5400ms 的倍數比，兩邊才在同一拍
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { advance, alive, of } = open();
    advance(5400);
    const early = alive();
    advance(59_400);
    expect(alive()).toEqual(early);
    // 火箭真的有放、也有炸開
    expect(of('particles')[0]!.bursts.filter((count) => count === 46).length).toBeGreaterThan(100);
    vi.restoreAllMocks();
  });

  it('counts up to exactly what the jackpot paid', () => {
    const { words, tweens } = open({ amount: 1_000_100 });
    expect(words()).toEqual(expect.arrayContaining(['JP 中獎', '順子', '0', '確認']));
    const count = tweens().find(({ value }) => value !== undefined)!;
    expect(count.value).toBe(1_000_100);
    count.onComplete!();
    expect(words()).toContain('1,000,100');
  });

  it('closes only from the confirm button, taking everything with it', () => {
    const { of, button, alive, advance, confirmed } = open();
    const dim = of('dim')[0]!;
    // 蓋滿整個舞台，按了沒有反應
    expect([dim.interactive, dim.x - dim.w / 2 <= 0, dim.x + dim.w / 2 >= 720, dim.y - dim.h / 2 <= 0, dim.y + dim.h / 2 >= STAGE.h]).toEqual(Array(5).fill(true));
    dim.fire('pointerdown');
    dim.fire('pointerup');
    // 別處按下、滑到按鈕上才放開也不算，跳過結算的那一下不會順手關掉
    button.fire('pointerup');
    expect(alive().nodes).toBeGreaterThan(0);
    button.fire('pointerdown');
    expect(confirmed).not.toHaveBeenCalled();
    button.fire('pointerup');
    expect(confirmed).toHaveBeenCalledTimes(1);
    expect(alive()).toEqual({ nodes: 0, timers: 0, tweens: 0 });
    const bursts = of('particles')[0]!.bursts.length;
    advance(5000);
    expect(of('particles')[0]!.bursts).toHaveLength(bursts);
  });

  it('can be closed by the table as well, more than once', () => {
    const { close, alive, confirmed } = open();
    close();
    close();
    expect(confirmed).not.toHaveBeenCalled();
    expect(alive()).toEqual({ nodes: 0, timers: 0, tweens: 0 });
  });

  it('shows a still panel with the final amount for reduced motion', () => {
    const { of, words, alive, button } = open({ calm: true });
    expect(of('particles')).toHaveLength(0);
    expect(alive()).toMatchObject({ timers: 0, tweens: 0 });
    expect(words()).toEqual(expect.arrayContaining(['JP 中獎', '順子', '3,000', '確認']));
    button.fire('pointerdown');
    button.fire('pointerup');
    expect(alive().nodes).toBe(0);
  });

  describe('reduced motion setting', () => {
    afterEach(() => vi.unstubAllGlobals());
    it('is read from the system', () => {
      expect(reducedMotion()).toBe(false);
      vi.stubGlobal('window', { matchMedia: (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }) });
      expect(reducedMotion()).toBe(true);
    });
  });
});

describe('after the round', () => {
  beforeEach(() => resetJackpot());
  const round = (deck: string, jackpot: boolean, action: 'play' | 'fold') => {
    const session = new ThreeCardPokerSession({ bankroll: 10_000, seed: 1 });
    session.setNextDeck(stackedDeck(deck));
    session.placeBet('ante');
    if (jackpot) session.toggleJackpot();
    session.start();
    if (action === 'play') session.playHand();
    else session.fold();
    return session;
  };
  const JP_WIN = '5h 6d 7c Qs 8h 9d 8s 9c';

  it('celebrates only a jackpot that paid, with the whole payment', () => {
    const won = round(JP_WIN, true, 'play');
    expect(jackpotPrize(won.snapshot())).toBeNull();
    won.revealJackpot();
    const { jackpot } = won.snapshot();
    expect(jackpotPrize(won.snapshot())).toEqual({ hand: '順子', amount: jackpot!.returned });
    expect(jackpot!.returned).toBeGreaterThan(0);

    const folded = round(JP_WIN, true, 'fold');
    folded.revealJackpot();
    const lost = round('Kh 9d 5c Ah Ad 7c 2s 3h', true, 'play');
    lost.revealJackpot();
    for (const session of [folded, lost, round(JP_WIN, false, 'play')]) expect(jackpotPrize(session.snapshot())).toBeNull();
  });

  it('marks a folded hand beside the player hand, and only a folded one', () => {
    const played = round(JP_WIN, false, 'play');
    const folded = round(JP_WIN, false, 'fold');
    expect(playerHandLine(played.snapshot())).toBe('玩家：順子（Straight）');
    expect(playerHandLine(folded.snapshot())).toBe('玩家：順子（Straight）（棄牌）');
    folded.nextRound();
    expect(playerHandLine(folded.snapshot())).toBe('');
  });
});
