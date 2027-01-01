import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThreeCardPokerSession, type SessionSnapshot } from '../src/game/session';
import { resetJackpot } from '../src/jackpot/sharedJackpot';
import { createRng } from '../src/rules/rng';
import { settlementSummary, type SettledSpot } from '../src/ui/settlement';
import { SHARED_BALANCE, SHARED_COLLECT, SHARED_FOOTER, SHARED_GESTURE, SHARED_PAYOUT, SHARED_SETTLE } from '../src/ui/sharedLayout';
import { LAYOUT, tableLayout } from '../src/ui/tableLayout';
import { stackedDeck } from './helpers';

vi.mock('phaser', () => ({ default: {} }));
const { breakdownAmount } = await import('../src/ui/chips');
const {
  PAYOUT_LIFT, PAYOUT_PILE_MAX, PAYOUT_TEXT, PAYOUT_TIMING,
  collectSchedule, dealerSpot, payoutChipSize, pushLabelX, returnedAmount, payoutItems, payoutPile, payoutPlaces, payoutSchedule,
} = await import('../src/ui/payout');
const { PayoutView } = await import('../src/ui/payoutView');

/** 假場景的舞台高度；PayoutView 與 payoutPlaces 要給同一個。 */
const STAGE_H = 1558;

type Spots = Partial<Record<'ante' | 'pairPlus' | 'sixCard' | 'jackpot', boolean>>;

/** 牌序：玩家三張、莊家三張、JP 兩張。 */
function round(deck: string, spots: Spots, action: 'play' | 'fold' = 'play'): ThreeCardPokerSession {
  const session = new ThreeCardPokerSession({ bankroll: 10_000, seed: 1 });
  session.setNextDeck(stackedDeck(deck));
  if (spots.ante) session.placeBet('ante');
  if (spots.pairPlus) session.placeBet('pairPlus');
  if (spots.sixCard) session.placeBet('sixCard');
  if (spots.jackpot) session.toggleJackpot();
  session.start();
  if (spots.ante) {
    if (action === 'play') session.playHand();
    else session.fold();
  }
  return session;
}

const itemsOf = (snap: SessionSnapshot) => payoutItems(settlementSummary(snap)!);
const texts = (snap: SessionSnapshot) => Object.fromEntries(itemsOf(snap).map(({ spot, kind, text }) => [spot, [kind, text]]));

/** 找一副讓條件成立的牌，不依賴發牌順序。 */
function find(spots: Spots, want: (snap: SessionSnapshot) => boolean, action: 'play' | 'fold' = 'play') {
  for (let seed = 1; seed < 60_000; seed += 1) {
    const session = new ThreeCardPokerSession({ bankroll: 10_000, seed });
    if (spots.ante) session.placeBet('ante');
    if (spots.pairPlus) session.placeBet('pairPlus');
    if (spots.sixCard) session.placeBet('sixCard');
    if (spots.jackpot) session.toggleJackpot();
    session.start();
    if (spots.ante) (action === 'play' ? session.playHand() : session.fold());
    if (want(session.snapshot())) return session;
  }
  throw new Error('no such round');
}

describe('payout chips', () => {
  beforeEach(() => resetJackpot());

  it.each([100, 200, 400, 500, 900, 1000, 1500, 1900, 2700, 4000, 12_300, 100_000])('breaks %i into chips worth exactly that', (amount) => {
    const chips = breakdownAmount(amount);
    expect(chips.reduce<number>((sum, chip) => sum + chip, 0)).toBe(amount);
    expect([...chips].sort((a, b) => b - a)).toEqual(chips);
    const pile = payoutPile(amount);
    expect(pile).toEqual(chips.slice(0, PAYOUT_PILE_MAX));
    expect(pile.length).toBeGreaterThan(0);
  });

  it('caps a huge pile while the number stays right', () => {
    expect(payoutPile(1_000_000)).toHaveLength(PAYOUT_PILE_MAX);
    const [item] = payoutItems({
      verdict: 'win', headline: '', caption: '', total: 1_000_000,
      bets: [{ spot: 'jackpot', label: 'JP', net: 1_000_000, note: '' }],
    });
    expect(item!.text).toBe('+1,000,000');
  });
});

describe('payout on each spot', () => {
  beforeEach(() => resetJackpot());

  it('shows wins, losses and pushes with the settled amounts', () => {
    const pushed = ({ settlement: s }: SessionSnapshot) => s!.play.result === 'push' && s!.ante.result === 'win' && s!.pairPlus.result === 'lose';
    const snap = find({ ante: true, pairPlus: true }, pushed).snapshot();
    expect(texts(snap)).toMatchObject({ ante: ['win', '+100'], play: ['push', '平手'], pairPlus: ['lose', '-100'] });
  });

  it('pays the Ante Bonus beside a lost Ante, with its name on it', () => {
    const snap = find({ ante: true }, ({ settlement: s }) => s!.ante.result === 'lose' && s!.anteBonus.result === 'win').snapshot();
    const items = itemsOf(snap);
    expect(items.find(({ spot }) => spot === 'ante')!.kind).toBe('lose');
    expect(items.find(({ spot }) => spot === 'anteBonus')).toMatchObject({ kind: 'win', net: snap.settlement!.anteBonus.net, tag: 'Ante Bonus' });
  });

  it('settles the side bets after a fold and shows no Play', () => {
    const snap = find({ ante: true, pairPlus: true }, ({ settlement: s }) => s!.pairPlus.result === 'win', 'fold').snapshot();
    const shown = texts(snap);
    expect(shown.ante).toEqual(['lose', '-100']);
    expect(shown.pairPlus![0]).toBe('win');
    expect(Object.keys(shown).sort()).toEqual(['ante', 'pairPlus']);
  });

  it('holds the jackpot back until its cards are open', () => {
    const wins = (snap: SessionSnapshot): boolean => {
      const all = [...snap.playerCards, ...snap.communityCards];
      return all.length === 5 && new Set(all.map(({ suit }) => suit)).size === 1;
    };
    const session = find({ ante: true, jackpot: true }, wins);
    expect(itemsOf(session.snapshot()).some(({ spot }) => spot === 'jackpot')).toBe(false);
    session.revealJackpot();
    const snap = session.snapshot();
    expect(itemsOf(snap).find(({ spot }) => spot === 'jackpot')).toMatchObject({ kind: 'win', net: snap.jackpot!.net });
    expect(settlementSummary(snap)!.total).toBe(snap.settlement!.mainNet + snap.jackpot!.net);
  });
});

describe('the books', () => {
  it('matches every shown amount and the bankroll over many random rounds', () => {
    resetJackpot();
    const random = createRng(20_261_230);
    const session = new ThreeCardPokerSession({ bankroll: 50_000_000, seed: 77 });
    const seen = new Set<string>();
    for (let game = 0; game < 3000; game += 1) {
      const before = session.snapshot().bankroll;
      session.selectChip(([100, 500, 1000] as const)[Math.floor(random() * 3)]!);
      session.placeBet(random() < 0.8 ? 'ante' : 'pairPlus');
      if (random() < 0.5) session.placeBet('pairPlus');
      if (random() < 0.5) session.placeBet('sixCard');
      if (random() < 0.5) session.toggleJackpot();
      session.start();
      if (session.snapshot().phase === 'decision') (random() < 0.75 ? session.playHand() : session.fold());
      const bets = session.snapshot();
      const staked = bets.ante + bets.pairPlus + bets.sixCard + bets.play + (bets.jackpotBet ? 300 : 0);
      if (session.snapshot().jackpotPending) session.revealJackpot();
      const snap = session.snapshot();
      const { settlement: s, jackpot } = snap;
      const items = itemsOf(snap);
      const nets: Record<SettledSpot, number> = {
        ante: s!.ante.net, play: s!.play.net, anteBonus: s!.anteBonus.net,
        pairPlus: s!.pairPlus.net, sixCard: s!.sixCard.net, jackpot: jackpot!.net,
      };
      items.forEach(({ spot, kind, net, text }) => {
        seen.add(`${spot}-${kind}`);
        expect(net).toBe(nets[spot]);
        expect(text === '平手' ? 0 : Number(text.replace(/[+,]/g, ''))).toBe(net);
      });
      const total = items.reduce((sum, { net }) => sum + net, 0);
      expect(total).toBe(s!.mainNet + jackpot!.net);
      expect(settlementSummary(snap)!.total).toBe(total);
      expect(snap.bankroll - before).toBe(total);
      // 收回前左下顯示的是扣掉下注後的數字，加上收回總額剛好是真正的餘額
      const returned = returnedAmount(snap);
      const nonLosing = [s!.ante, s!.play, s!.pairPlus, s!.sixCard].filter(({ result }) => result === 'win' || result === 'push');
      expect(returned).toBe(nonLosing.reduce((sum, { stake, net }) => sum + stake + net, 0) + s!.anteBonus.net + jackpot!.returned);
      expect(snap.bankroll - returned).toBe(before - staked);
      session.nextRound();
    }
    // 每種結果都真的跑到過，這個比對才算數
    expect([...seen]).toEqual(expect.arrayContaining([
      'ante-win', 'ante-lose', 'play-win', 'play-lose', 'play-push', 'anteBonus-win',
      'pairPlus-win', 'pairPlus-lose', 'sixCard-win', 'sixCard-lose', 'jackpot-win', 'jackpot-lose',
    ]));
  });
});

describe('payout timing', () => {
  const item = (spot: SettledSpot, kind: 'win' | 'lose') => ({ spot, kind, net: kind === 'win' ? 100 : -100, text: '' });
  const SPOTS = ['ante', 'play', 'anteBonus', 'pairPlus', 'sixCard'] as const;

  it('collects first, then pays, and never takes longer than two seconds', () => {
    // 每一種輸贏組合都算
    for (let mask = 0; mask < 2 ** SPOTS.length; mask += 1) {
      const items = SPOTS.map((spot, index) => item(spot, mask & (1 << index) ? 'win' : 'lose'));
      const plan = payoutSchedule(items);
      const swept = plan.collectAt.length > 0 ? Math.max(...plan.collectAt) + PAYOUT_TIMING.collect + PAYOUT_TIMING.fade : 0;
      plan.winAt.forEach((at) => expect(at).toBeGreaterThanOrEqual(swept));
      expect(plan.end).toBe((plan.winAt.length > 0 ? Math.max(...plan.winAt) + PAYOUT_TIMING.push : swept) + PAYOUT_TIMING.pop);
      expect(plan.end).toBeLessThanOrEqual(2000);
      // JP 開牌的時間點沒變，主注要先派完
      expect(plan.end).toBeLessThan(SHARED_SETTLE.popMs + SHARED_SETTLE.holdMs + SHARED_SETTLE.settleMs + 200);
    }
    expect(payoutSchedule(SPOTS.map((spot) => item(spot, 'win'))).winAt[0]).toBe(0);
  });

  it('gives every pile long enough to be seen crossing the table, one after another', () => {
    expect(PAYOUT_TIMING.collect).toBeGreaterThanOrEqual(450);
    expect(PAYOUT_TIMING.push).toBeGreaterThanOrEqual(500);
    const { winAt } = payoutSchedule([item('ante', 'win'), item('play', 'win'), item('pairPlus', 'win')]);
    expect(winAt[0]! < winAt[1]! && winAt[1]! < winAt[2]!).toBe(true);
  });
});

describe('payout places', () => {
  type Box = [left: number, top: number, right: number, bottom: number];
  const HEIGHTS = [1200, 1226, 1280, 1385, 1440, 1558, 1600];
  const CASES = HEIGHTS.flatMap((height) => [[height, true], [height, false]] as Array<[number, boolean]>);
  /** slack：容許互相伸進去多少。 */
  const apart = (a: Box, b: Box, slack = 0): boolean => a[2] <= b[0] + slack || b[2] <= a[0] + slack || a[3] <= b[1] + slack || b[3] <= a[1] + slack;
  const disc = (x: number, y: number, r: number): Box => [x - r, y - r, x + r, y + r];
  /** 方框到注區中心最近的一點，離中心各多遠。 */
  const near = ([l, t, r, b]: Box, x: number, y: number) => [Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b)] as const;
  const TEXT_HALF = PAYOUT_TEXT.win * 0.36 + PAYOUT_TEXT.stroke / 2;

  const boxesOf = (height: number, jpCards: boolean) => {
    const l = tableLayout(height);
    const half = payoutChipSize(l.radius) * 0.4375;
    const boxes = Object.entries(payoutPlaces(l, jpCards, height)).flatMap(([spot, { chip, text, tagY }]): Array<[string, Box, 'pile' | 'word' | 'tag']> => {
      const pile: Box = [chip.x - half, chip.y - half - (PAYOUT_PILE_MAX - 1) * PAYOUT_LIFT, chip.x + half, chip.y + half];
      const left = text.x - text.maxW * text.originX;
      const word: Box = [left, text.y - TEXT_HALF, left + text.maxW, text.y + TEXT_HALF];
      const tag: Box[] = tagY === undefined ? [] : [[text.x - 100, tagY - 11, text.x, tagY + 11]];
      return [[spot, pile, 'pile'], [spot, word, 'word'], ...tag.map((box): [string, Box, 'tag'] => [spot, box, 'tag'])];
    });
    return { l, half, boxes };
  };

  it.each(CASES)('keeps every pile and amount in the clear at height %i, JP cards %s', (height, jpCards) => {
    const { l, boxes } = boxesOf(height, jpCards);
    const jpHalf = (l.cardHeight * l.jpCards.scale) / 2;
    const stake = l.radius * 2 * 0.89 * 0.4375;
    const row = (x: number, w: number): Box => [x - w / 2, height - SHARED_BALANCE.fromBottom - 23, x + w / 2, height - SHARED_BALANCE.fromBottom + 23];
    const fixed: Record<string, Box> = {
      cards: [0, 0, 720, l.playerBottom],
      ...(jpCards ? { jpCards: [22, l.jpCards.y - jpHalf, 174, l.jpCards.y + jpHalf] as Box } : {}),
      balance: row(SHARED_BALANCE.x, SHARED_BALANCE.w),
      buttons: [0, height - SHARED_FOOTER.buttons.fromBottom - 32, 720, height],
      ante: disc(360, l.anteY, stake),
      play: disc(360, l.play.y, l.play.box / 2),
    };
    // 決策者 2027-01-01 17:39：版面刻意如此。Play 的金額可以從右邊、下緣伸進 Play 方框多少
    const [playIn, playUp] = height >= 1558 ? [64, 51] : height === 1440 ? [71.5, 46] : [75, 44];
    // 決策者 2027-01-01 17:39：版面刻意如此。6 Card 的籌碼（只有 1440）與金額（1440 以上）可以壓進自己的圓圈多少
    const sixIn = { pile: height === 1440 ? 2 : 0, word: height >= 1558 ? 2.7 : height === 1440 ? 0.7 : 0, tag: 0 };
    for (const [spot, box, part] of boxes) {
      const say = (name: string) => `${spot} ${box.map(Math.round)} / ${name}`;
      expect(box[0]).toBeGreaterThanOrEqual(18);
      expect(box[2]).toBeLessThanOrEqual(702);
      for (const [name, other] of Object.entries(fixed)) {
        // JP 疊在自己的圓盤上，最下緣可以碰到 Ante 的菱形尖角，不碰籌碼最底那顆的中心
        if (spot === 'jackpot' && name === 'ante') continue;
        if (spot === 'play' && part === 'word' && name === 'play') {
          expect(other[2] - box[0], say(name)).toBeLessThanOrEqual(playIn);
          expect(other[3] - box[1], say(name)).toBeLessThanOrEqual(playUp);
          continue;
        }
        expect(apart(box, other), say(name)).toBe(true);
      }
      for (const [name, other, otherPart] of boxes) {
        // 決策者 2027-01-01 17:39：版面刻意如此。有 JP 牌時 Pair Plus 的金額可以碰到 Ante Bonus 的籌碼 0.5 單位（只有 1558 以上）
        const touching = (spot === 'pairPlus' && part === 'word' && name === 'anteBonus' && otherPart === 'pile')
          || (spot === 'anteBonus' && part === 'pile' && name === 'pairPlus' && otherPart === 'word');
        const slack = touching && jpCards && height >= 1558 ? 0.5 : 0;
        if (name !== spot) expect(apart(box, other, slack), say(`${name} ${other.map(Math.round)}`)).toBe(true);
      }
      // 圓圈與菱形用真正的形狀比，含外框
      for (const [name, at] of [['pairPlus', l.pair], ['sixCard', l.sixCard]] as const) {
        expect(Math.hypot(...near(box, at.x, at.y)), say(`${name} circle`)).toBeGreaterThanOrEqual(l.radius - (spot === 'sixCard' && name === 'sixCard' ? sixIn[part] : 0));
      }
      if (spot !== 'jackpot') {
        const [dx, dy] = near(box, 360, l.anteY);
        expect(dx + dy, say('ante diamond')).toBeGreaterThanOrEqual(l.diamondHalf);
        expect(Math.hypot(...near(box, 360, l.jpY)), say('jp disc')).toBeGreaterThanOrEqual(l.radius);
      }
    }
  });

  it.each(CASES)('pays on the agreed side of each spot at height %i, JP cards %s', (height, jpCards) => {
    const { l, half } = boxesOf(height, jpCards);
    const p = payoutPlaces(l, jpCards, height);
    const right = (spot: SettledSpot) => p[spot].chip.x + half;
    expect(right('pairPlus')).toBeLessThan(l.pair.x - l.radius);
    // 2027-01-01 重新校正：Ante 剛好貼著菱形左尖，Play 改放方框右邊
    expect(right('ante')).toBeCloseTo(360 - l.diamondHalf);
    expect(p.play.chip.x - half).toBeGreaterThan(360 + l.play.box / 2);
    // 決策者 2027-01-01 17:39：版面刻意如此。1440 時籌碼可以壓進圓圈 2 單位
    expect(p.sixCard.chip.x - half).toBeGreaterThan(l.sixCard.x + l.radius - (height === 1440 ? 2 : 0));
    // 貼著注區，不會跟到隔壁去；沒有 JP 牌時 Pair Plus 就在正左邊
    expect(p.ante.chip.y - l.anteY).toBeLessThan(l.diamondHalf);
    expect(p.play.chip.y - l.play.y).toBeLessThan(l.play.box / 2);
    if (!jpCards) expect(p.pairPlus.chip.y).toBe(l.pair.y);
    // Ante Bonus 在 Ante 派彩的更左、更下方
    expect(right('anteBonus')).toBeLessThan(p.ante.chip.x - half);
    expect(p.anteBonus.chip.y).toBeGreaterThan(p.ante.chip.y);
    expect(p.jackpot.chip.x).toBe(360);
  });

  it('marks a push on the right, away from the winnings', () => {
    const l = tableLayout(1558);
    expect(pushLabelX(l, 'ante')).toBeGreaterThan(360 + l.diamondHalf);
    expect(pushLabelX(l, 'play')).toBeGreaterThan(360 + l.play.box / 2);
  });
});

describe('dealer spot', () => {
  it.each([1200, 1280, 1440, 1558, 1600])('is the middle of the lower edge of the dealer cards at height %i', (height) => {
    const l = tableLayout(height);
    expect(dealerSpot(l)).toEqual({ x: 360, y: l.dealerY + l.cardHeight / 2 });
    // 每一注都要從玩家的牌上方滑過整張桌面，不是在注區旁冒出來
    Object.values(payoutPlaces(l, true, height)).forEach(({ chip }) => expect(chip.y - dealerSpot(l).y).toBeGreaterThan(l.cardHeight));
  });
});

describe('payout view', () => {
  interface Node { kind: string; value: string; x: number; y: number; alpha: number; visible: boolean; list: Array<{ kind: string }> }
  interface Tween {
    targets: Node; x?: number; y?: number; alpha?: number; scale?: number; value?: number;
    delay?: number; duration: number; ease?: string; onStart?: () => void; onUpdate?: () => void; onComplete?: () => void;
  }

  /** 只記錄物件與動畫的假場景。 */
  function fakeScene() {
    const tweens: Tween[] = [];
    const killed: unknown[] = [];
    const timers: Array<{ ms: number; run: () => void; removed: boolean }> = [];
    const make = (kind: string, data: Record<string, unknown> = {}) => {
      const node: Record<string, unknown> = {
        kind, width: 50, alpha: 1, visible: true, ...data,
        setPosition: (x: number, y: number) => Object.assign(node, { x, y }) && self,
        setAlpha: (alpha: number) => Object.assign(node, { alpha }) && self,
        setVisible: (visible: boolean) => Object.assign(node, { visible }) && self,
      };
      const self: unknown = new Proxy(node, {
        get: (target, key: string) => (key in target ? target[key] : key === 'then' ? undefined : () => self),
      });
      return self;
    };
    const root: unknown[] = [];
    let first = true;
    const scene = {
      add: {
        container: (x: number, y: number, list: unknown[] = []) => {
          if (!first) return make('container', { x, y, list });
          first = false;
          return make('root', {
            setDepth: () => rootNode, add: (part: unknown) => root.push(part), removeAll: () => { root.length = 0; },
          });
        },
        text: (_x: number, _y: number, value: string) => make('text', { value }),
        image: (_x: number, _y: number, key: string) => make('image', { key }),
        graphics: () => make('graphics'),
        ellipse: () => make('shadow'),
      },
      tweens: { add: (config: Tween) => tweens.push(config), killTweensOf: (list: unknown[]) => killed.push(...list) },
      time: {
        delayedCall: (ms: number, run: () => void) => {
          const timer = { ms, run, removed: false, remove: () => { timer.removed = true; } };
          timers.push(timer);
          return timer;
        },
      },
    };
    const rootNode = make('root', { add: (part: unknown) => root.push(part), removeAll: () => { root.length = 0; } });
    const words = () => (root as Array<{ kind: string; value: string }>).filter(({ kind }) => kind === 'text').map(({ value }) => value);
    return { scene, root, tweens, killed, timers, words };
  }
  const stack = (x: number, y: number, chips = 1) => ({ x, y, list: Array.from({ length: chips }, () => ({ texture: { key: 'chip-100' } })) }) as never;
  const build = (scene: unknown, hooks: ConstructorParameters<typeof PayoutView>[3] = { onCollect: () => {}, onBanked: () => {} }) =>
    new PayoutView(scene as never, STAGE_H, { ante: stack(360, 901), play: stack(360, 1002), pairPlus: stack(236, 800, 0) }, hooks);
  const show = (view: InstanceType<typeof PayoutView>, snap: SessionSnapshot) =>
    view.show(settlementSummary(snap)!, { jpCards: snap.communityCards.length > 0, returned: snap.jackpotPending ? null : returnedAmount(snap) });
  /** 賠付完停住後，玩家自己收：先跑完賠付的計時器，再按「收回籌碼」。 */
  const payThenCollect = (view: InstanceType<typeof PayoutView>, timers: Array<{ run: () => void }>) => {
    timers.at(-1)!.run();
    expect(view.collecting).toBe(false);
    view.collectChips();
  };
  /** 一路點桌面到收完：跳過賠付、開始收、直接收完。 */
  const tapToEnd = (view: InstanceType<typeof PayoutView>) => {
    view.tap(-1000);
    for (let taps = 0; view.collectable; taps += 1) {
      expect(taps).toBeLessThan(2);
      view.tap(taps * 1000);
    }
  };
  const dealer = dealerSpot(LAYOUT);
  const travels = (tweens: Tween[]) => tweens.filter(({ x, y }) => x !== undefined && y !== undefined);

  it('slides winnings from the dealer to the spot, then pops the amount', () => {
    const { scene, tweens } = fakeScene();
    show(build(scene), round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot());
    const pushes = travels(tweens);
    const places = payoutPlaces(LAYOUT, false, STAGE_H);
    expect(pushes.map(({ x, y }) => ({ x, y }))).toEqual([places.ante.chip, places.play.chip]);
    pushes.forEach((push) => {
      expect([push.targets.x, push.targets.y]).toEqual([dealer.x, dealer.y]);
      // 出發就是完整的籌碼，不靠淡入
      expect(push.alpha).toBeUndefined();
      expect([push.targets.alpha, push.targets.visible]).toEqual([1, false]);
      push.onStart!();
      expect(push.targets.visible).toBe(true);
      expect(push.ease).toMatch(/easeOut$/);
      expect(push.targets.list[0]!.kind).toBe('shadow');
    });
    const amounts = tweens.filter(({ targets }) => targets.kind === 'text' && targets.value.startsWith('+'));
    expect(amounts.map(({ delay }) => delay)).toEqual(pushes.map(({ delay, duration }) => delay! + duration));
  });

  it('slides lost chips all the way to the dealer before they fade', () => {
    const { scene, tweens } = fakeScene();
    show(build(scene), round('Kh 9d 5c Ah Ad 7c', { ante: true }).snapshot());
    const sweeps = travels(tweens);
    expect(sweeps.map(({ targets }) => [targets.x, targets.y])).toEqual([[360, 901], [360, 1002]]);
    sweeps.forEach((sweep) => {
      expect([sweep.x, sweep.y]).toEqual([dealer.x, dealer.y]);
      expect([sweep.alpha, sweep.targets.alpha, sweep.targets.visible]).toEqual([undefined, 1, true]);
      expect(sweep.ease).toMatch(/easeOut$/);
      const fade = tweens.find(({ targets, alpha }) => targets === sweep.targets && alpha === 0)!;
      expect(fade.delay).toBe(sweep.delay! + sweep.duration);
    });
  });

  it('pays the jackpot later without paying the rest again', () => {
    resetJackpot();
    const flush = (snap: SessionSnapshot) =>
      snap.settlement!.ante.result === 'win' && new Set([...snap.playerCards, ...snap.communityCards].map(({ suit }) => suit)).size === 1;
    const session = find({ ante: true, jackpot: true }, flush);
    const { scene, words } = fakeScene();
    const view = build(scene);
    show(view, session.snapshot());
    const main = words();
    expect(main.some((word) => word.startsWith('+'))).toBe(true);
    session.revealJackpot();
    const { jackpot } = session.snapshot();
    show(view, session.snapshot());
    expect(words().slice(main.length)).toEqual([`+${jackpot!.net.toLocaleString('zh-TW')}`]);
  });

  it('clears the table at once, even halfway through', () => {
    const session = round('Kh Kd Tc Qh 9d 7c', { ante: true });
    const { scene, root, tweens, killed, words } = fakeScene();
    const view = build(scene);
    show(view, session.snapshot());
    const before = [...root];
    expect(before.length).toBeGreaterThan(0);
    view.clear();
    expect(root).toHaveLength(0);
    expect(before.every((part) => killed.includes(part))).toBe(true);
    // 連移動中的影子在內，沒有動畫留下來
    expect(tweens.every(({ targets }) => killed.includes(targets))).toBe(true);
    session.nextRound();
    expect(settlementSummary(session.snapshot())).toBeNull();
    // 下一局同一個注區要能再派一次
    show(view, round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot());
    expect(words().length).toBeGreaterThan(0);
  });

  it('collects stakes and winnings into the balance and counts up to the bankroll', () => {
    const snap = round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot();
    const { scene, root, tweens, timers } = fakeScene();
    const calls: number[] = [];
    let taken = 0;
    const view: InstanceType<typeof PayoutView> = build(scene, { onCollect: () => { taken += 1; }, onBanked: () => { calls.push(view.banked); } });
    show(view, snap);
    expect(timers.map(({ ms }) => ms)).toEqual([payoutSchedule(itemsOf(snap)).end]);
    timers[0]!.run();
    expect([view.collecting, view.banked, taken]).toEqual([false, 0, 0]);
    tweens.length = 0;
    view.collectChips();
    expect([view.collecting, taken]).toEqual([true, 1]);
    const box = { x: SHARED_BALANCE.x, y: 1558 - SHARED_BALANCE.fromBottom };
    const flights = tweens.filter(({ x }) => x === box.x);
    // 兩注原注加兩疊賠付，一疊一疊錯開
    expect(flights.map(({ y, scale }) => [y, scale])).toEqual(Array(4).fill([box.y, SHARED_COLLECT.endScale]));
    expect(flights.map(({ delay }) => delay)).toEqual([0, 50, 100, 150]);
    const float = (root as Node[]).filter(({ kind }) => kind === 'container').at(-1)!;
    expect(float.list.map((part) => (part as Node).value)).toContain('+400');
    const roll = tweens.find(({ value }) => value !== undefined)!;
    expect([roll.value, roll.delay]).toEqual([400, SHARED_COLLECT.flyMs]);
    roll.onComplete!();
    expect(calls.at(-1)).toBe(400);
    expect(snap.bankroll - returnedAmount(snap) + view.banked).toBe(snap.bankroll);
  });

  it('collects nothing when everything lost, and waits for the jackpot', () => {
    const lost = fakeScene();
    show(build(lost.scene), round('Kh 9d 5c Ah Ad 7c', { ante: true }).snapshot());
    expect(lost.timers.map(({ ms }) => ms)).toEqual([payoutSchedule(itemsOf(round('Kh 9d 5c Ah Ad 7c', { ante: true }).snapshot())).end + SHARED_COLLECT.pauseMs]);
    lost.tweens.length = 0;
    lost.timers[0]!.run();
    // 只剩清掉字，沒有籌碼在飛
    expect(travels(lost.tweens)).toHaveLength(0);
    expect(lost.timers.map(({ ms }) => ms).slice(1)).toEqual([SHARED_COLLECT.labelFadeMs]);

    const session = round('Kh Kd Tc Qh 9d 7c 2s 3h', { ante: true, jackpot: true });
    const { scene, timers } = fakeScene();
    const view = build(scene);
    show(view, session.snapshot());
    timers[0]!.run();
    expect([timers.length, view.collecting]).toEqual([1, false]);
    session.revealJackpot();
    show(view, session.snapshot());
    payThenCollect(view, timers);
    expect(view.collecting).toBe(true);
  });

  // 決策者 2026-12-30 18:32：中 JP 先跳慶祝面板，按「確認」後才推 JP 的賠付並收回
  describe('with a jackpot win', () => {
    const JP_WIN = '2h 5h 9h Qs 8d 3c Jh Kh';
    /** 主注派完、JP 剛開完的牌桌；confirm 等於按下面板的「確認」。 */
    const start = (session = round(JP_WIN, { ante: true, jackpot: true })) => {
      const stage = fakeScene();
      const log: string[] = [];
      let confirm = () => {};
      const close = vi.fn();
      const celebrate = vi.fn((onConfirm: () => void) => {
        log.push('panel');
        confirm = onConfirm;
        return close;
      });
      const view = build(stage.scene, {
        onCollect: () => log.push('collect'), onBanked: () => {}, onBusy: (on) => log.push(on ? 'busy' : 'idle'), onConfirm: () => log.push('confirm'),
      });
      show(view, session.snapshot());
      const main = { tweens: [...stage.tweens], words: stage.words() };
      stage.timers[0]!.run();
      session.revealJackpot();
      stage.tweens.length = 0;
      log.length = 0;
      const snap = session.snapshot();
      view.show(settlementSummary(snap)!, { jpCards: true, returned: returnedAmount(snap), celebrate });
      return { ...stage, view, log, close, celebrate, main, snap, confirm: () => confirm() };
    };

    it('opens the panel before any jackpot chip moves, and waits there', () => {
      const { view, log, tweens, timers, words, main } = start();
      expect(log).toEqual(['panel']);
      expect([view.celebrating, view.collecting, view.banked]).toEqual([true, false, 0]);
      // 沒有新的動畫、計時器或金額，等多久都一樣
      expect([tweens.length, timers.length]).toEqual([0, 1]);
      expect(words()).toEqual(main.words);
    });

    it('pays the jackpot once confirmed, then collects everything', () => {
      const { view, log, tweens, timers, words, main, snap, confirm } = start();
      confirm();
      expect(log).toEqual(['panel', 'confirm', 'busy']);
      expect(view.celebrating).toBe(false);
      expect(travels(tweens).map(({ x, y }) => ({ x, y }))).toEqual([payoutPlaces(LAYOUT, true, STAGE_H).jackpot.chip]);
      expect(words().slice(main.words.length)).toEqual([`+${snap.jackpot!.net.toLocaleString('zh-TW')}`]);
      expect([timers[1]!.ms, view.collecting]).toEqual([PAYOUT_TIMING.push + PAYOUT_TIMING.pop, false]);
      payThenCollect(view, timers);
      expect([view.collecting, log.at(-1), timers[2]!.ms]).toEqual([true, 'collect', collectSchedule(5).end]);
      tweens.find(({ value }) => value !== undefined)!.onComplete!();
      expect(view.banked).toBe(returnedAmount(snap));
      timers[2]!.run();
      expect(log.at(-1)).toBe('idle');
      expect(log.filter((step) => step === 'panel')).toHaveLength(1);
    });

    it('leaves the main bets as they were', () => {
      const plain = fakeScene();
      show(build(plain.scene), round(JP_WIN, { ante: true }).snapshot());
      const steps = (tweens: Tween[]) => tweens.map(({ delay, duration, alpha }) => [delay, duration, alpha]);
      expect(steps(start().main.tweens)).toEqual(steps(plain.tweens));
    });

    it('goes straight to the end on a tap after confirming, without a second panel', () => {
      const { view, confirm, celebrate, snap, root } = start();
      confirm();
      view.tap(0);
      expect([view.collectable, view.collecting, view.banked]).toEqual([true, false, 0]);
      tapToEnd(view);
      expect([view.collecting, view.banked, celebrate.mock.calls.length]).toEqual([true, returnedAmount(snap), 1]);
      const left = (root as Node[]).filter(({ kind, list, visible }) => kind === 'container' && list[0]?.kind === 'shadow' && visible);
      expect(left).toHaveLength(0);
      expect((root as Node[]).filter(({ kind }) => kind === 'text').every(({ alpha }) => alpha === 0)).toBe(true);
    });

    it('takes the panel down with the table', () => {
      const { view, close } = start();
      view.clear();
      expect([close.mock.calls.length, view.celebrating]).toEqual([1, false]);
    });

    it('ends on the same balance as paying without a panel, round after round', () => {
      let wins = 0;
      for (let seed = 1; wins < 40; seed += 1) {
        resetJackpot();
        const session = new ThreeCardPokerSession({ bankroll: 10_000, seed });
        session.placeBet('ante');
        session.placeBet('pairPlus');
        session.toggleJackpot();
        session.start();
        const before = session.snapshot().bankroll;
        session.playHand();
        const wager = session.snapshot().bankroll;
        session.revealJackpot();
        const snap = session.snapshot();
        if (!snap.jackpot!.returned) continue;
        wins += 1;
        const plain = build(fakeScene().scene);
        show(plain, snap);
        tapToEnd(plain);
        const panel = build(fakeScene().scene);
        let confirm = () => {};
        panel.show(settlementSummary(snap)!, { jpCards: true, returned: returnedAmount(snap), celebrate: (onConfirm) => { confirm = onConfirm; return () => {}; } });
        const shown = (view: typeof panel) => snap.bankroll - returnedAmount(snap) + view.banked;
        // 確認前左下籌碼不能先透露
        expect(shown(panel)).toBe(snap.bankroll - returnedAmount(snap));
        confirm();
        tapToEnd(panel);
        expect(shown(panel)).toBe(shown(plain));
        expect(shown(panel)).toBe(snap.bankroll);
        // 帳是 session 算的：下注後的餘額加上收回的總額
        expect(snap.bankroll).toBe(wager + snap.jackpot!.returned);
        expect(before).toBe(10_000 - 100 - 100 - 300);
      }
    });
  });

  // 決策者 2026-12-30 19:19：賠付完停在桌上，玩家自己收
  describe('waiting for the player to collect', () => {
    it.each([
      ['a win', 'Kh Kd Tc Qh 9d 7c', true],
      ['a push', 'Kh Qd 5c Ks Qc 5d', true],
      ['nothing back', 'Kh 9d 5c Ah Ad 7c', false],
    ])('offers the chips after %s', (_name, deck, offered) => {
      const { scene, timers } = fakeScene();
      const onStage = vi.fn();
      const view = build(scene, { onCollect: () => {}, onBanked: () => {}, onStage });
      show(view, round(deck, { ante: true }).snapshot());
      // 2026-12-30 19:29：賠付一開始中格就是「收回籌碼」，全輸則整段都是「重複下注」
      expect(view.collectable).toBe(offered);
      timers[0]!.run();
      expect([view.collectable, onStage.mock.calls.length]).toEqual([offered, offered ? 1 : 0]);
      if (!offered) return;
      expect(timers.filter(({ removed }) => !removed)).toHaveLength(0);
      view.collectChips();
      timers.at(-1)!.run();
      expect([view.collectable, onStage.mock.calls.length]).toEqual([false, 2]);
    });

    it('collects straight away when the button is pressed during the payout', () => {
      const snap = round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot();
      const { scene, tweens, timers, killed } = fakeScene();
      const onCollect = vi.fn();
      const view = build(scene, { onCollect, onBanked: () => {} });
      show(view, snap);
      const paying = [...tweens];
      tweens.length = 0;
      view.collectChips();
      expect([view.collecting, view.collectable, onCollect.mock.calls.length]).toEqual([true, true, 1]);
      // 賠付的動畫與計時器都停掉，籌碼從定位飛走
      expect(paying.every(({ targets }) => killed.includes(targets))).toBe(true);
      expect(timers[0]!.removed).toBe(true);
      const flights = travels(tweens);
      expect(flights).toHaveLength(4);
      const places = payoutPlaces(LAYOUT, false, STAGE_H);
      expect(flights.slice(2).map(({ targets: { x, y, visible } }) => ({ x, y, visible }))).toEqual(
        [places.ante.chip, places.play.chip].map((chip) => ({ ...chip, visible: true })),
      );
      timers.at(-1)!.run();
      expect([view.collectable, view.collecting]).toEqual([false, true]);
      // 收完再按不會再收一次
      view.collectChips();
      expect(onCollect).toHaveBeenCalledTimes(1);
    });

    // 2026-12-30 19:34：按重置會清桌，之後不能再收回或加錢
    it.each(['paying', 'waiting', 'collecting'])('leaves nothing to collect once the table is cleared while %s', (stage) => {
      const { scene, root, tweens, timers, killed } = fakeScene();
      const hooks = { onCollect: vi.fn(), onBanked: vi.fn(), onBusy: vi.fn() };
      const view = build(scene, hooks);
      show(view, round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot());
      if (stage !== 'paying') timers[0]!.run();
      if (stage === 'collecting') view.collectChips();
      view.clear();
      expect([root.length, view.collectable, view.collecting, view.banked]).toEqual([0, false, false, 0]);
      expect(hooks.onBusy).toHaveBeenLastCalledWith(false);
      // 只有跑完的那個計時器不用停
      expect(timers.slice(stage === 'paying' ? 0 : 1).every(({ removed }) => removed)).toBe(true);
      expect(tweens.every(({ targets }) => killed.includes(targets))).toBe(true);
      const before = [tweens.length, timers.length, hooks.onCollect.mock.calls.length, hooks.onBanked.mock.calls.length];
      view.collectChips();
      expect([tweens.length, timers.length, hooks.onCollect.mock.calls.length, hooks.onBanked.mock.calls.length]).toEqual(before);
    });

    it('offers nothing before the jackpot cards are open or while the panel is up', () => {
      const session = round('2h 5h 9h Qs 8d 3c Jh Kh', { ante: true, jackpot: true });
      const { scene } = fakeScene();
      const onStage = vi.fn();
      const view = build(scene, { onCollect: () => {}, onBanked: () => {}, onStage });
      show(view, session.snapshot());
      expect(view.collectable).toBe(false);
      session.revealJackpot();
      const snap = session.snapshot();
      let confirm = () => {};
      view.show(settlementSummary(snap)!, { jpCards: true, returned: returnedAmount(snap), celebrate: (done) => { confirm = done; return () => {}; } });
      view.collectChips();
      expect([view.collectable, view.collecting]).toEqual([false, false]);
      onStage.mockImplementation(() => expect(view.collectable).toBe(true));
      confirm();
      // 確認後要通知牌桌換按鈕
      expect(onStage).toHaveBeenCalledTimes(1);
    });
  });

  describe('in order', () => {
    const finish = (tweens: Tween[]) => Math.max(...tweens.map(({ delay = 0, duration }) => delay + duration));

    it('pays only after every lost chip is gone, and collects only after every amount', () => {
      const session = find({ ante: true, pairPlus: true, sixCard: true }, ({ settlement: s }) => s!.ante.result === 'lose' && s!.pairPlus.net > 0);
      const { scene, tweens, timers } = fakeScene();
      const view = build(scene);
      show(view, session.snapshot());
      const sweeps = travels(tweens).filter(({ x, y }) => x === dealer.x && y === dealer.y);
      const pushes = travels(tweens).filter((tween) => !sweeps.includes(tween));
      expect([sweeps.length > 0, pushes.length > 0]).toEqual([true, true]);
      const swept = finish(tweens.filter(({ targets }) => sweeps.some((sweep) => sweep.targets === targets)));
      pushes.forEach(({ delay }) => expect(delay).toBeGreaterThanOrEqual(swept));
      expect(timers[0]!.ms).toBeGreaterThanOrEqual(finish(tweens));
    });

    it('leaves a push where it is until the chips are collected', () => {
      const snap = find({ ante: true }, ({ settlement: s }) => s!.ante.result === 'push').snapshot();
      const { scene, tweens, timers, words } = fakeScene();
      const view = build(scene);
      show(view, snap);
      expect(travels(tweens)).toHaveLength(0);
      expect(words()).toContain('平手');
      timers[0]!.run();
      expect([travels(tweens).length, view.collectable]).toEqual([0, true]);
      view.collectChips();
      expect(travels(tweens).length).toBeGreaterThan(0);
    });
  });

  describe('skipping', () => {
    const start = (snap: SessionSnapshot) => {
      const stage = fakeScene();
      const busy: boolean[] = [];
      const hooks = { onCollect: vi.fn(), onBanked: vi.fn(), onBusy: (on: boolean) => { busy.push(on); } };
      const view = build(stage.scene, hooks);
      show(view, snap);
      const nodes = () => stage.root as Node[];
      const chips = () => nodes().filter(({ kind, list, visible, alpha }) => kind === 'container' && list[0]?.kind === 'shadow' && visible && alpha > 0);
      return { ...stage, view, busy, hooks, nodes, chips };
    };
    const winner = () => round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot();

    // 決策者 2026-12-30 19:19：賠付途中點一下只到「等玩家收回」，不會直接收
    it('stops at the paid table, and collects on the next tap', () => {
      const snap = winner();
      const { view, timers, busy, hooks, nodes, chips } = start(snap);
      view.tap(0);
      const places = payoutPlaces(LAYOUT, false, STAGE_H);
      const amounts = () => nodes().filter(({ kind }) => kind === 'text').map(({ value, alpha }) => [value, alpha]);
      expect(chips().map(({ x, y }) => ({ x, y }))).toEqual([places.ante.chip, places.play.chip]);
      expect(amounts()).toEqual([['+100', 1], ['+100', 1]]);
      expect([view.collectable, view.collecting, view.banked, busy.at(-1)]).toEqual([true, false, 0, true]);
      // 沒有計時器會自己開始收
      expect(timers.every(({ removed }) => removed)).toBe(true);
      expect(hooks.onCollect).not.toHaveBeenCalled();
      view.tap(0);
      expect([view.collectable, view.collecting, hooks.onCollect.mock.calls.length]).toEqual([true, true, 1]);
    });

    // 決策者 2026-12-30 20:48：雙擊只收回，第二下不能把剛開始的收回快轉掉
    it('ignores the second tap of a double tap that started the collection', () => {
      const { view, timers } = start(winner());
      timers[0]!.run();
      view.tap(1000);
      view.tap(1000 + SHARED_GESTURE.doubleTap.ms);
      expect([view.collecting, view.collectable]).toEqual([true, true]);
      view.tap(1001 + SHARED_GESTURE.doubleTap.ms);
      expect(view.collectable).toBe(false);
    });

    it.each(['button', 'table'])('goes straight to the end on the %s while collecting', (from) => {
      const snap = winner();
      const { view, timers, tweens, killed, busy, hooks, nodes, chips } = start(snap);
      expect(busy).toEqual([true]);
      payThenCollect(view, timers);
      if (from === 'button') view.collectChips();
      else view.tap(0);
      expect(view.collectable).toBe(false);
      expect(busy.at(-1)).toBe(false);
      expect([view.collecting, view.banked]).toEqual([true, returnedAmount(snap)]);
      expect(hooks.onCollect).toHaveBeenCalled();
      expect(hooks.onBanked).toHaveBeenCalled();
      expect(timers.at(-1)!.removed).toBe(true);
      expect(tweens.every(({ targets }) => killed.includes(targets))).toBe(true);
      expect(chips()).toHaveLength(0);
      // 注區旁的金額與收回的浮字都不留
      expect(nodes().filter(({ kind, value }) => kind === 'text' && value.startsWith('+')).map(({ alpha }) => alpha)).toEqual([0, 0]);
      const boxes = nodes().filter(({ kind, list }) => kind === 'container' && list[0]?.kind !== 'shadow');
      expect(boxes.map(({ alpha }) => alpha)).toEqual([0]);
    });

    it('stops at the paid table while the jackpot is still to come', () => {
      const session = round('2h 5h 9h Qs 8d 3c Jh Kh', { ante: true, jackpot: true });
      const { view, hooks, chips } = start(session.snapshot());
      view.tap(0);
      expect(view.collectable).toBe(false);
      const places = payoutPlaces(LAYOUT, true, STAGE_H);
      expect(chips().map(({ x, y }) => ({ x, y }))).toEqual([places.ante.chip, places.play.chip]);
      expect([view.collecting, view.banked, hooks.onCollect.mock.calls.length]).toEqual([false, 0, 0]);
      // JP 開完照常派彩，之後才輪到玩家收
      session.revealJackpot();
      show(view, session.snapshot());
      expect(view.collecting).toBe(false);
      tapToEnd(view);
      expect(chips()).toHaveLength(0);
      expect(view.banked).toBe(returnedAmount(session.snapshot()));
    });

    it('has nothing to collect when everything lost', () => {
      const { view, busy, hooks, chips } = start(round('Kh 9d 5c Ah Ad 7c', { ante: true }).snapshot());
      view.tap(0);
      expect(view.collectable).toBe(false);
      expect([chips().length, view.collecting, view.banked, busy.at(-1)]).toEqual([0, false, 0, false]);
      expect(hooks.onCollect).not.toHaveBeenCalled();
    });
  });

  // 決策者 2026-12-30 17:28 追加：籌碼收走時，注區旁的字也要清掉
  describe('labels beside the spots', () => {
    const label = () => {
      const node = { alpha: 1, setAlpha: (alpha: number) => Object.assign(node, { alpha }) };
      return node;
    };
    const start = (snap: SessionSnapshot) => {
      const stage = fakeScene();
      const loss = { ante: label(), play: label(), pairPlus: label(), sixCard: label(), jackpot: label() };
      const view = build(stage.scene, { onCollect: () => {}, onBanked: () => {}, betLabels: loss as never });
      show(view, snap);
      const written = () => (stage.root as Node[]).filter(({ kind }) => kind === 'text');
      /** 這一步開始淡出的東西。 */
      const fading = () => stage.tweens.filter(({ alpha, duration, delay }) => alpha === 0 && !delay && duration === SHARED_COLLECT.labelFadeMs).map(({ targets }) => targets as unknown);
      return { ...stage, view, loss, written, fading };
    };
    /** 牌桌寫的小字，JP 只有押了才算。 */
    const besideSpots = ({ jackpot, ...rest }: Record<string, unknown>, snap: SessionSnapshot) =>
      [...Object.values(rest), ...(snap.jackpot?.wagered ? [jackpot] : [])];
    const MIXED = find({ ante: true, pairPlus: true, sixCard: true }, ({ settlement: s }) => s!.ante.result === 'lose' && s!.pairPlus.net > 0 && s!.sixCard.net < 0).snapshot();
    const PUSH = find({ ante: true }, ({ settlement: s }) => s!.ante.result === 'push').snapshot();
    const jpRound = round('Kh 9d 5c Ah Ad 7c 2s 3h', { ante: true, jackpot: true });
    jpRound.revealJackpot();
    const JP_LOST = jpRound.snapshot();
    const LOST = round('Kh 9d 5c Ah Ad 7c', { ante: true }).snapshot();

    it.each([['mixed', MIXED], ['push', PUSH], ['all lost', LOST], ['jackpot lost', JP_LOST]])('all fade once the payout is over: %s', (_name, snap) => {
      const { timers, view, written, fading, loss } = start(snap);
      expect(fading()).toHaveLength(0);
      timers[0]!.run();
      if (returnedAmount(snap) > 0) {
        // 等玩家收回時字都留著
        expect(fading()).toHaveLength(0);
        view.collectChips();
      }
      const all = [...written(), ...besideSpots(loss, snap)];
      expect(all.length).toBeGreaterThan(0);
      expect(new Set(fading())).toEqual(new Set(all));
      // 動畫結束前要淡完
      expect(timers.at(-1)!.ms).toBeGreaterThanOrEqual(SHARED_COLLECT.labelFadeMs);
    });

    it.each([['mixed', MIXED], ['push', PUSH], ['all lost', LOST], ['jackpot lost', JP_LOST]])('are gone after a skip and usable again next round: %s', (_name, snap) => {
      const { view, written, loss, killed } = start(snap);
      const beside = besideSpots(loss, snap) as Array<{ alpha: number }>;
      tapToEnd(view);
      expect([...written(), ...beside].every(({ alpha }) => alpha === 0)).toBe(true);
      // 沒押 JP 時「未押」留著
      if (!snap.jackpot?.wagered) expect(loss.jackpot.alpha).toBe(1);
      view.clear();
      expect(written()).toHaveLength(0);
      expect(Object.values(loss).every(({ alpha }) => alpha === 1)).toBe(true);
      expect(beside.every((text) => killed.includes(text))).toBe(true);
    });

    it('stay while the jackpot is still to come', () => {
      const { timers, view, written, fading } = start(round('2h 5h 9h Qs 8d 3c Jh Kh', { ante: true, jackpot: true }).snapshot());
      timers[0]!.run();
      expect(fading()).toHaveLength(0);
      view.tap(0);
      expect(written().every(({ alpha }) => alpha === 1)).toBe(true);
    });
  });

  // 決策者 2026-12-30 17:28：整局合計會讓人搞混，只留收回的浮字與左下籌碼
  it.each([
    ['a win', 'Kh Kd Tc Qh 9d 7c', 'play', false],
    ['a loss', 'Kh 9d 5c Ah Ad 7c', 'play', false],
    ['a push', 'Kh Qd 5c Ks Qc 5d', 'play', false],
    ['a fold', 'Kh 9d 5c Ah Ad 7c', 'fold', false],
    ['a jackpot still to come, then paid', '2h 5h 9h Qs 8d 3c Jh Kh', 'play', true],
  ] as const)('shows no round total or box for it after %s', (_name, deck, action, jackpot) => {
    const session = round(deck, { ante: true, jackpot }, action);
    const { scene, root, timers } = fakeScene();
    const view = build(scene);
    const flat = (nodes: Node[]): Node[] => nodes.flatMap((node) => [node, ...flat(Array.isArray(node.list) ? (node.list as Node[]) : [])]);
    const check = (floating: number) => {
      const all = flat(root as Node[]);
      expect(all.filter(({ kind, value }) => kind === 'text' && /本局|棄牌|開牌中/.test(value))).toHaveLength(0);
      expect(all.filter(({ kind }) => kind === 'graphics')).toHaveLength(floating);
    };
    show(view, session.snapshot());
    check(0);
    if (jackpot) {
      session.revealJackpot();
      show(view, session.snapshot());
      check(0);
    }
    timers.at(-1)!.run();
    check(0);
    view.collectChips();
    // 唯一的底框是收回時的「+收回總額」浮字
    check(returnedAmount(session.snapshot()) > 0 ? 1 : 0);
  });

  it('drops the collection at once on the next round', () => {
    const { scene, root, tweens, killed, timers } = fakeScene();
    const view = build(scene);
    show(view, round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot());
    view.clear();
    expect(timers[0]!.removed).toBe(true);
    show(view, round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot());
    payThenCollect(view, timers);
    expect(view.collecting).toBe(true);
    view.clear();
    expect(view.collectable).toBe(false);
    expect(timers.at(-1)!.removed).toBe(true);
    expect([view.collecting, view.banked, root.length]).toEqual([false, 0, 0]);
    expect(tweens.every(({ targets }) => killed.includes(targets))).toBe(true);
  });
});

describe('collecting the chips', () => {
  // 兩個遊戲的測試都寫死同一組數字，只改一邊就會紅
  it('uses the values agreed with the other table', () => {
    expect(SHARED_COLLECT).toEqual({
      buttonText: '收回籌碼',
      pauseMs: 600, flyMs: 450, staggerMs: 50, ease: 'Quad.easeOut', endScale: 0.35, fadeFrom: 0.7, rollMs: 600, labelFadeMs: 300,
      float: {
        x: 143, fromBottom: 260, fontSize: 38, color: '#ffe082', stroke: '#1c0a0c', strokeWidth: 8, h: 44, padX: 16, rise: 16, popMs: 200, fadeMs: 200,
      },
    });
    expect(SHARED_PAYOUT).toEqual({
      pileMax: 5, lift: 7, timing: { collect: 450, collectStagger: 60, push: 600, stagger: 100, fade: 100, pop: 200 }, ease: 'Quad.easeOut',
      shadow: { x: 7, y: 15, alpha: 0.42 }, text: { win: 42, push: 32, tag: 18, stroke: 8, outline: '#1c0a0c' },
    });
  });

  it('ends within three and a half seconds of the first chip moving', () => {
    const item = (spot: SettledSpot, kind: 'win' | 'lose') => ({ spot, kind, net: kind === 'win' ? 100 : -100, text: '' });
    const spots = ['ante', 'play', 'anteBonus', 'pairPlus', 'sixCard'] as const;
    for (let mask = 1; mask < 32; mask += 1) {
      const items = spots.map((spot, index) => item(spot, mask & (1 << index) ? 'win' : 'lose'));
      const wins = items.filter(({ kind }) => kind === 'win');
      const piles = wins.length + wins.filter(({ spot }) => spot !== 'anteBonus').length;
      expect(payoutSchedule(items).end + SHARED_COLLECT.pauseMs + collectSchedule(piles).end).toBeLessThanOrEqual(3500);
    }
    // 數字開始加的時候第一疊已經到框，全部收完、加完才淡出
    const { flyAt, rollAt, fadeAt } = collectSchedule(9);
    expect(rollAt).toBe(SHARED_COLLECT.flyMs);
    expect(fadeAt).toBeGreaterThanOrEqual(Math.max(flyAt.at(-1)! + SHARED_COLLECT.flyMs, rollAt + SHARED_COLLECT.rollMs));
  });

  it('counts a push and the side bets after a fold as money back', () => {
    const push = find({ ante: true }, ({ settlement: s }) => s!.ante.result === 'push').snapshot();
    expect(returnedAmount(push)).toBe(200);
    const fold = find({ ante: true, pairPlus: true }, ({ settlement: s }) => s!.pairPlus.net === 100, 'fold').snapshot();
    expect(returnedAmount(fold)).toBe(200);
    expect(fold.bankroll).toBe(10_000);
  });

  it('takes a bet off the balance when placed and gives it back when cleared', () => {
    const session = new ThreeCardPokerSession({ bankroll: 10_000, seed: 1 });
    session.placeBet('ante');
    session.placeBet('pairPlus');
    expect(session.snapshot().bankroll).toBe(9800);
    session.clearSpot('ante');
    expect(session.snapshot().bankroll).toBe(9900);
    session.clearBets();
    expect(session.snapshot().bankroll).toBe(10_000);
  });
});
