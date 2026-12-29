import { describe, expect, it } from 'vitest';
import {
  SQUEEZE_INDEX_RATIO,
  SQUEEZE_MAX_PEEK_RATIO,
  SQUEEZE_EDGE_INSET,
  SQUEEZE_NUMBER_EDGES,
} from '../src/config/game';
import {
  DEFAULT_SQUEEZE_CONFIG,
  FlingTracker,
  catchRatioFor,
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  isFullyPeeked,
  levelOffset,
  peekWidth,
  suitCover,
  tickSqueeze,
  type SqueezeConfig,
  type SqueezeState,
} from '../src/game/squeeze';
import { RANKS, SUITS, type Rank } from '../src/rules/cards';
import {
  BODY_LEFT,
  EDGE_INSET,
  INDEX_SUIT_COVER,
  indexNumberBox,
  indexSuitBox,
} from '../src/ui/cardArt/cardFaces';
import { indexOutline, type Point } from './indexOutline';

const config: SqueezeConfig = { cardWidth: 300, catchRatio: 0.15, indexRatio: 0.2, maxPeekRatio: 0.25, catchPauseMs: 150 };

const closeTo = (value: number): unknown => expect.closeTo(value, 6);

/** 模擬手指一路不放、以每格 16ms 慢慢往右拉。 */
function slowPull(state: SqueezeState, distance: number, from = 0, cfg = config): { state: SqueezeState; now: number } {
  let now = from;
  let current = state;
  for (let moved = 0; moved < distance; moved += 2) {
    now += 16;
    current = dragSqueeze(tickSqueeze(current, now, cfg), 2, now, cfg);
  }
  return { state: current, now };
}

describe('squeeze settings', () => {
  it('measures the number where the card art really draws it', () => {
    expect(SQUEEZE_EDGE_INSET * 750).toBeCloseTo(EDGE_INSET, 6);
    for (const [edges, rank] of [
      [SQUEEZE_NUMBER_EDGES.usual, 7],
      [SQUEEZE_NUMBER_EDGES.ace, 14],
      [SQUEEZE_NUMBER_EDGES.ten, 10],
    ] as const) {
      expect(edges.left * 750).toBeCloseTo(indexNumberBox(rank).left, 1);
      expect(edges.right * 750).toBeCloseTo(indexNumberBox(rank).right, 1);
    }
  });

  it('ends with whole corner numbers but no centre pip', () => {
    const widest = Math.max(indexNumberBox(10).right, indexSuitBox().right) / 750;
    expect(SQUEEZE_INDEX_RATIO).toBeGreaterThan(widest);
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeGreaterThan(widest);
    expect(SQUEEZE_INDEX_RATIO).toBeLessThan(BODY_LEFT / 750);
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeLessThanOrEqual(BODY_LEFT / 750 + 1e-9);
  });
});

/** 牌組的傾斜角度，跟咪牌畫面相同。 */
const TILT = (8 * Math.PI) / 180;

/** 照遊戲的設定，第二張是指定點數。 */
const configFor = (rank: Rank): SqueezeConfig => ({ ...DEFAULT_SQUEEZE_CONFIG, catchRatio: catchRatioFor(rank) });

/** 輪廓上（第二張的 750×1050 座標）沒被第一張（含圓角）蓋住的點。 */
function openPoints(outline: readonly Point[], state: SqueezeState, cfg: SqueezeConfig): Point[] {
  const scale = 750 / cfg.cardWidth;
  const first = levelOffset(state.card1X, TILT);
  const second = levelOffset(state.card2X, TILT);
  return outline.filter((point) => {
    const x = point.x - (first.x - second.x) * scale;
    const y = point.y - (first.y - second.y) * scale;
    const corner = EDGE_INSET + 34;
    return (
      x < EDGE_INSET ||
      y < EDGE_INSET ||
      (x < corner && y < corner && Math.hypot(corner - x, corner - y) > 34)
    );
  });
}

/** 數字從左緣算起露出的寬度比例。 */
function numberShown(outline: readonly Point[], state: SqueezeState, cfg: SqueezeConfig): number {
  const xs = outline.map(({ x }) => x);
  const left = Math.min(...xs);
  const open = openPoints(outline, state, cfg).map(({ x }) => x);
  return open.length === 0 ? 0 : (Math.max(...open) - left) / (Math.max(...xs) - left);
}

const deck = RANKS.flatMap((rank) => SUITS.map((suit) => ({ rank, suit, name: `${rank}${suit}` })));

describe('pulling to the right', () => {
  it.each([...RANKS])('never moves the first or second card up or down on screen, rank %i', (rank) => {
    const cfg = configFor(rank);
    const screenY = ({ x, y }: Point) => x * Math.sin(TILT) + y * Math.cos(TILT);
    let state = createSqueezeState();
    let last = { card1X: 0, card2X: 0 };
    for (let step = 1; step <= 120; step += 1) {
      state = dragSqueeze(tickSqueeze(state, step * 200, cfg), 2, step * 200, cfg);
      expect(screenY(levelOffset(state.card1X, TILT))).toBeCloseTo(0, 9);
      expect(screenY(levelOffset(state.card2X, TILT))).toBeCloseTo(0, 9);
      expect(state.card1X).toBeGreaterThanOrEqual(last.card1X);
      expect(state.card2X).toBeGreaterThanOrEqual(last.card2X);
      last = state;
    }
    expect(isFullyPeeked(state, cfg)).toBe(true);
  });
});

describe('second card at the catch', () => {
  it.each(deck)('shows 72 to 78 percent of the drawn number and no suit, $name', ({ rank, suit }) => {
    const cfg = configFor(rank);
    const state = dragSqueeze(createSqueezeState(), 400, 0, cfg);
    expect(state.stage).toBe('catch');
    const outline = indexOutline({ rank, suit });
    // 輪廓真的讀到了，而且跟排版用的字框一致
    const xs = outline.number.map(({ x }) => x);
    expect(Math.abs(Math.min(...xs) - indexNumberBox(rank).left)).toBeLessThan(1);
    expect(Math.abs(Math.max(...xs) - indexNumberBox(rank).right)).toBeLessThan(1);

    const shown = numberShown(outline.number, state, cfg);
    expect(shown).toBeGreaterThanOrEqual(0.72);
    expect(shown).toBeLessThanOrEqual(0.78);

    // 花色整個在留白範圍內，留白不碰到數字
    const { left, right, top, bottom } = INDEX_SUIT_COVER;
    expect(outline.suit.length).toBeGreaterThan(0);
    expect(outline.suit.every(({ x, y }) => x > left && x < right && y > top && y < bottom)).toBe(true);
    expect(outline.number.every(({ y }) => y < top)).toBe(true);
    expect(right).toBeLessThan(BODY_LEFT - 2);
    expect(suitCover(state, cfg)).toBe(1);
  });

  it('keeps the suit blank all the way to the catch, then shows it before the pull ends', () => {
    const cfg = configFor(14);
    const suit = indexOutline({ rank: 14, suit: 's' }).suit;
    let state = createSqueezeState();
    let clearedAt = -1;
    for (let step = 1; step <= 120; step += 1) {
      const next = dragSqueeze(tickSqueeze(state, step * 200, cfg), 2, step * 200, cfg);
      if (next.stage !== 'second') {
        expect(suitCover(next, cfg)).toBe(1);
      } else {
        expect(suitCover(next, cfg)).toBeLessThanOrEqual(suitCover(state, cfg));
      }
      if (clearedAt < 0 && suitCover(next, cfg) === 0) {
        clearedAt = step;
        expect(openPoints(suit, next, cfg).length).toBe(suit.length);
      }
      state = next;
    }
    expect(clearedAt).toBeGreaterThan(0);
  });

  it.each([...RANKS])('does not leak the suit when the finger slips a little past the catch, rank %i', (rank) => {
    const cfg = configFor(rank);
    const caught = tickSqueeze(dragSqueeze(createSqueezeState(), 400, 0, cfg), 1000, cfg);
    expect(suitCover(dragSqueeze(caught, 10, 1016, cfg), cfg)).toBe(1);
  });

  it('never covers the number again after the catch, and ends with it in full', () => {
    for (const rank of RANKS) {
      const cfg = configFor(rank);
      const { number } = indexOutline({ rank, suit: 'h' });
      let state = tickSqueeze(dragSqueeze(createSqueezeState(), 400, 0, cfg), 1000, cfg);
      let last = numberShown(number, state, cfg);
      for (let step = 0; step < 60; step += 1) {
        state = dragSqueeze(state, 2, 1016 + step * 16, cfg);
        const shown = numberShown(number, state, cfg);
        expect(shown).toBeGreaterThanOrEqual(last - 1e-9);
        last = shown;
      }
      expect(isFullyPeeked(state, cfg)).toBe(true);
      expect(last).toBe(1);
    }
  });
});

describe('squeeze peek', () => {
  it('moves only the first card until the second number shows, then catches', () => {
    let state = dragSqueeze(createSqueezeState(), 40, 0, config);
    expect(state.stage).toBe('first');
    expect(peekWidth(state)).toEqual({ second: 40, third: 0 });

    state = dragSqueeze(state, 30, 16, config);
    expect(state.stage).toBe('catch');
    expect(state.catchTriggered).toBe(true);
    expect(peekWidth(state)).toEqual({ second: 45, third: 0 });
  });

  it('holds during the pause, then opens the third while the second finishes opening', () => {
    let state = dragSqueeze(createSqueezeState(), 60, 0, config);
    state = dragSqueeze(state, 20, 100, config);
    expect(state.stage).toBe('catch');
    expect(state.card1X).toBe(45);

    state = dragSqueeze(state, 6, 160, config);
    expect(state.stage).toBe('second');
    expect(peekWidth(state)).toEqual({ second: closeTo(46), third: closeTo(5) });
    state = dragSqueeze(state, 84, 176, config);
    expect(peekWidth(state)).toEqual({ second: closeTo(60), third: closeTo(75) });
  });

  it('opens the third card in one slow pull right after the second number is seen', () => {
    const cfg = DEFAULT_SQUEEZE_CONFIG;
    const { state } = slowPull(createSqueezeState(), cfg.cardWidth * 0.45, 0, cfg);
    expect(peekWidth(state).third).toBeGreaterThan(cfg.cardWidth * (indexNumberBox(10).right / 750));
    expect(isFullyPeeked(state, cfg)).toBe(true);
  });

  it('opens the third card after lifting the finger at the catch and pulling again', () => {
    const first = slowPull(createSqueezeState(), 46);
    expect(first.state.stage).toBe('catch');
    // 放手很久才拉第二次
    const second = slowPull(first.state, 90, first.now + 5000);
    expect(second.state.stage).toBe('second');
    expect(peekWidth(second.state).third).toBeGreaterThanOrEqual(60);
  });

  it('never reveals more than the narrow left edge', () => {
    let state = dragSqueeze(createSqueezeState(), 60, 0, config);
    state = dragSqueeze(state, 5000, 200, config);
    expect(peekWidth(state)).toEqual({ second: closeTo(60), third: closeTo(75) });
  });

  it('can be pushed back and does not catch twice', () => {
    let state = dragSqueeze(createSqueezeState(), 60, 0, config);
    state = dragSqueeze(state, 30, 200, config);
    state = dragSqueeze(state, -55, 216, config);
    expect(state.stage).toBe('first');
    expect(peekWidth(state)).toEqual({ second: 20, third: 0 });
    state = dragSqueeze(state, 37, 232, config);
    expect(state.stage).toBe('second');
    expect(peekWidth(state)).toEqual({ second: closeTo(47), third: closeTo(10) });
    expect(dragSqueeze(state, -500, 248, config).card1X).toBe(0);
  });

  it('ignores drags once finished', () => {
    const state = finishSqueeze(createSqueezeState());
    expect(state.stage).toBe('done');
    expect(dragSqueeze(state, 50, 0, config)).toEqual(state);
  });
});

describe('fling to finish', () => {
  it('detects a fast swipe to the right', () => {
    const fling = new FlingTracker(1.6, 70, 100);
    fling.start(100, 0);
    for (let i = 1; i <= 5; i += 1) fling.move(100 + i * 40, i * 16);
    expect(fling.isFling(84)).toBe(true);
  });

  it('does not end on a slow pull, a leftward swipe, or a pause before release', () => {
    const slow = new FlingTracker(1.6, 70, 100);
    slow.start(0, 0);
    for (let i = 1; i <= 60; i += 1) slow.move(i * 5, i * 16);
    expect(slow.isFling(962)).toBe(false);

    const left = new FlingTracker(1.6, 70, 100);
    left.start(400, 0);
    for (let i = 1; i <= 5; i += 1) left.move(400 - i * 40, i * 16);
    expect(left.isFling(82)).toBe(false);

    const paused = new FlingTracker(1.6, 70, 100);
    paused.start(0, 0);
    for (let i = 1; i <= 5; i += 1) paused.move(i * 40, i * 16);
    expect(paused.isFling(400)).toBe(false);
  });

  it('is not fooled by touch events delivered in a burst', () => {
    const fling = new FlingTracker(1.6, 70, 100);
    fling.start(0, 0);
    fling.move(30, 90);
    fling.move(42, 91);
    expect(fling.isFling(92)).toBe(false);
  });
});
