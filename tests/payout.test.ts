import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThreeCardPokerSession, type SessionSnapshot } from '../src/game/session';
import { resetJackpot } from '../src/jackpot/sharedJackpot';
import { createRng } from '../src/rules/rng';
import { settlementSummary, type SettledSpot } from '../src/ui/settlement';
import { SHARED_BALANCE, SHARED_FOOTER } from '../src/ui/sharedLayout';
import { tableLayout } from '../src/ui/tableLayout';
import { stackedDeck } from './helpers';

vi.mock('phaser', () => ({ default: {} }));
const { breakdownAmount } = await import('../src/ui/chips');
const {
  PAYOUT_LIFT, PAYOUT_PILE_MAX, PAYOUT_TEXT, PAYOUT_TOTAL,
  payoutChipSize, payoutItems, payoutPile, payoutPlaces, payoutSchedule,
} = await import('../src/ui/payout');
const { PayoutView } = await import('../src/ui/payoutView');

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
  it('collects first, then pays, and is done within a second and a half', () => {
    const item = (spot: SettledSpot, kind: 'win' | 'lose') => ({ spot, kind, net: kind === 'win' ? 100 : -100, text: '' });
    const mixed = payoutSchedule([item('ante', 'lose'), item('play', 'lose'), item('anteBonus', 'win'), item('pairPlus', 'win'), item('sixCard', 'win')]);
    expect(mixed.winAt[0]).toBeGreaterThanOrEqual(300);
    expect(mixed.end).toBeGreaterThanOrEqual(1000);
    expect(mixed.end).toBeLessThanOrEqual(1500);
    const allWin = payoutSchedule((['ante', 'play', 'anteBonus', 'pairPlus', 'sixCard'] as const).map((spot) => item(spot, 'win')));
    expect(allWin.winAt[0]).toBe(0);
    expect(allWin.end).toBeLessThanOrEqual(1500);
  });
});

describe('payout places', () => {
  type Box = [left: number, top: number, right: number, bottom: number];
  const apart = (a: Box, b: Box): boolean => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
  const disc = (x: number, y: number, r: number): Box => [x - r, y - r, x + r, y + r];

  it.each([1200, 1226, 1280, 1385, 1440, 1558, 1600])('keeps every pile and amount in the clear at height %i', (height) => {
    const l = tableLayout(height);
    const places = payoutPlaces(l);
    const half = payoutChipSize(l.radius) * 0.4375;
    const stake = l.radius * 2 * 0.89 * 0.4375;
    const jpHalf = (l.cardHeight * l.jpCards.scale) / 2;
    const fixed: Record<string, Box> = {
      cards: [0, 0, 720, l.playerBottom],
      jpCards: [22, l.jpCards.y - jpHalf, 174, l.jpCards.y + jpHalf],
      balance: [36, height - SHARED_BALANCE.fromBottom - 23, 251, height - SHARED_BALANCE.fromBottom + 23],
      total: [PAYOUT_TOTAL.x - PAYOUT_TOTAL.w / 2, height - PAYOUT_TOTAL.fromBottom - 23, PAYOUT_TOTAL.x + PAYOUT_TOTAL.w / 2, height - PAYOUT_TOTAL.fromBottom + 23],
      buttons: [0, height - SHARED_FOOTER.buttons.fromBottom - 32, 720, height],
      ante: disc(360, l.anteY, stake),
      play: disc(360, l.play.y, stake),
      pairPlus: disc(l.pair.x, l.pair.y, stake),
      sixCard: disc(l.sixCard.x, l.sixCard.y, stake),
    };
    const boxes = Object.entries(places).flatMap(([spot, { chip, text }]): Array<[string, Box]> => {
      const pile: Box = [chip.x - half, chip.y - half - (PAYOUT_PILE_MAX - 1) * PAYOUT_LIFT, chip.x + half, chip.y + half];
      const textLeft = text.x - text.maxW * text.originX;
      // 數字的實際筆畫高度約為字級的 0.72，上下再留描邊
      const textHalf = PAYOUT_TEXT.win * 0.36 + PAYOUT_TEXT.stroke / 2;
      const word: Box = [textLeft, text.y - textHalf, textLeft + text.maxW, text.y + textHalf];
      return [[spot, pile], [spot, word]];
    });
    for (const [spot, box] of boxes) {
      expect(box[0]).toBeGreaterThanOrEqual(18);
      expect(box[2]).toBeLessThanOrEqual(702);
      for (const [name, other] of [...Object.entries(fixed), ...boxes]) {
        if (name !== spot) expect(apart(box, other), `${spot} ${box.map(Math.round)} / ${name} ${other.map(Math.round)}`).toBe(true);
      }
    }
  });
});

describe('payout view', () => {
  /** 只記錄物件與動畫的假場景。 */
  function fakeScene() {
    const tweens: Array<{ targets: unknown }> = [];
    const killed: unknown[] = [];
    const make = (kind: string, data: Record<string, unknown> = {}) => {
      const node: Record<string, unknown> = { kind, width: 50, ...data };
      const self = new Proxy(node, {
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
      },
      tweens: { add: (config: { targets: unknown }) => tweens.push(config), killTweensOf: (list: unknown[]) => killed.push(...list) },
    };
    const rootNode = make('root', { add: (part: unknown) => root.push(part), removeAll: () => { root.length = 0; } });
    const words = () => (root as Array<{ kind: string; value: string }>).filter(({ kind }) => kind === 'text').map(({ value }) => value);
    return { scene, root, tweens, killed, words };
  }
  const build = (scene: unknown) =>
    new PayoutView(scene as never, 1558, { x: 360, y: 300 }, { ante: { x: 360, y: 1 } as never, play: { x: 360, y: 2 } as never });

  it('pays the jackpot later without paying the rest again', () => {
    resetJackpot();
    const flush = (snap: SessionSnapshot) =>
      snap.settlement!.ante.result === 'win' && new Set([...snap.playerCards, ...snap.communityCards].map(({ suit }) => suit)).size === 1;
    const session = find({ ante: true, jackpot: true }, flush);
    const { scene, words } = fakeScene();
    const view = build(scene);
    view.show(settlementSummary(session.snapshot())!);
    const main = words();
    expect(main.some((word) => word.startsWith('+'))).toBe(true);
    session.revealJackpot();
    const { jackpot } = session.snapshot();
    view.show(settlementSummary(session.snapshot())!);
    expect(words().slice(main.length)).toEqual([`+${jackpot!.net.toLocaleString('zh-TW')}`]);
  });

  it('clears the table at once, even halfway through', () => {
    const session = round('Kh Kd Tc Qh 9d 7c', { ante: true });
    const { scene, root, killed, words } = fakeScene();
    const view = build(scene);
    view.show(settlementSummary(session.snapshot())!);
    const before = [...root];
    expect(before.length).toBeGreaterThan(0);
    view.clear();
    expect(root).toHaveLength(0);
    expect(before.every((part) => killed.includes(part))).toBe(true);
    session.nextRound();
    expect(settlementSummary(session.snapshot())).toBeNull();
    // 下一局同一個注區要能再派一次
    view.show(settlementSummary(round('Kh Kd Tc Qh 9d 7c', { ante: true }).snapshot())!);
    expect(words().length).toBeGreaterThan(0);
  });
});
