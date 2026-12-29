import { describe, expect, it } from 'vitest';
import {
  SQUEEZE_GLYPH_HEIGHT,
  SQUEEZE_GLYPH_TOP,
  SQUEEZE_INDEX_RATIO,
  SQUEEZE_MAX_PEEK_RATIO,
  SQUEEZE_QUEEN_GLYPH_HEIGHT,
} from '../src/config/game';
import {
  DEFAULT_SQUEEZE_CONFIG,
  FlingTracker,
  catchDropRatio,
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  isFullyPeeked,
  peekWidth,
  tickSqueeze,
  topCardOffset,
  type SqueezeConfig,
  type SqueezeState,
} from '../src/game/squeeze';
import { RANKS, SUITS, type Rank } from '../src/rules/cards';
import {
  BODY_LEFT,
  BODY_TOP,
  INDEX_TOP,
  glyphHeight,
  indexNumberBox,
  indexSuitBox,
} from '../src/ui/cardArt/cardFaces';
import { indexOutline, type Point } from './indexOutline';

const config: SqueezeConfig = { cardWidth: 300, catchRatio: 0.15, catchDropRatio: 0.11, indexRatio: 0.2, maxPeekRatio: 0.25, catchPauseMs: 150 };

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
    expect(SQUEEZE_GLYPH_TOP * 1050).toBeCloseTo(INDEX_TOP, 6);
    expect(SQUEEZE_GLYPH_HEIGHT * 1050).toBeCloseTo(glyphHeight(14), 6);
    expect(SQUEEZE_QUEEN_GLYPH_HEIGHT * 1050).toBeCloseTo(glyphHeight(12), 6);
  });

  it('ends with whole corner numbers but no centre pip', () => {
    const widest = Math.max(indexNumberBox(10).right, indexSuitBox().right) / 750;
    expect(SQUEEZE_INDEX_RATIO).toBeGreaterThan(widest);
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeGreaterThan(widest);
    expect(SQUEEZE_INDEX_RATIO).toBeLessThan(BODY_LEFT / 750);
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeLessThanOrEqual(BODY_LEFT / 750 + 1e-9);
  });
});

/** 第二張角標的一塊區域（750×1050 座標）沒被第一張蓋住的比例；第一張有圓角。 */
function exposed(state: SqueezeState, box: { left: number; right: number; top: number; bottom: number }, cfg = DEFAULT_SQUEEZE_CONFIG): number {
  const scale = 750 / cfg.cardWidth;
  const top = topCardOffset(state, cfg);
  const edgeX = (top.x - state.card2X) * scale;
  const edgeY = top.y * scale;
  const radius = 34;
  const steps = 100;
  let open = 0;
  for (let row = 0; row < steps; row += 1) {
    for (let column = 0; column < steps; column += 1) {
      const x = box.left + ((column + 0.5) / steps) * (box.right - box.left) - edgeX;
      const y = box.top + ((row + 0.5) / steps) * (box.bottom - box.top) - edgeY;
      const outsideCorner = x < radius && y < radius && Math.hypot(radius - x, radius - y) > radius;
      open += x < 0 || y < 0 || outsideCorner ? 1 : 0;
    }
  }
  return open / steps ** 2;
}

/** 照遊戲的設定拉到卡點，第二張是指定點數。 */
function caughtOn(rank: Rank): { state: SqueezeState; cfg: SqueezeConfig } {
  const cfg = { ...DEFAULT_SQUEEZE_CONFIG, catchDropRatio: catchDropRatio(rank) };
  return { state: dragSqueeze(createSqueezeState(), 400, 0, cfg), cfg };
}

/** 輪廓上沒被第一張（含圓角）蓋住的點。 */
function openPoints(outline: readonly Point[], state: SqueezeState, cfg: SqueezeConfig): Point[] {
  const scale = 750 / cfg.cardWidth;
  const top = topCardOffset(state, cfg);
  return outline.filter((point) => {
    const x = point.x - (top.x - state.card2X) * scale;
    const y = point.y - top.y * scale;
    return x < 0 || y < 0 || (x < 34 && y < 34 && Math.hypot(34 - x, 34 - y) > 34);
  });
}

const deck = RANKS.flatMap((rank) => SUITS.map((suit) => ({ rank, suit, name: `${rank}${suit}` })));

describe('second card at the catch', () => {
  it.each(deck)('shows 72 to 78 percent of the drawn number and no suit, $name', ({ rank, suit }) => {
    const { state, cfg } = caughtOn(rank);
    expect(state.stage).toBe('catch');
    const outline = indexOutline({ rank, suit });
    const ys = outline.number.map(({ y }) => y);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    // 輪廓真的讀到了，而且跟排版用的字框一致
    expect(top).toBeCloseTo(indexNumberBox(rank).top, 0);
    expect(bottom).toBeCloseTo(indexNumberBox(rank).bottom, 0);
    expect(outline.suit.length).toBeGreaterThan(0);

    const lowest = Math.max(...openPoints(outline.number, state, cfg).map(({ y }) => y));
    const shown = (lowest - top) / (bottom - top);
    expect(shown).toBeGreaterThanOrEqual(0.72);
    expect(shown).toBeLessThanOrEqual(0.78);
    expect(openPoints(outline.suit, state, cfg)).toHaveLength(0);
  });

  it.each([...RANKS])('keeps the suit area and the middle art covered, rank %i', (rank) => {
    const { state, cfg } = caughtOn(rank);
    expect(exposed(state, indexSuitBox(), cfg)).toBe(0);
    expect((topCardOffset(state, cfg).y * 750) / cfg.cardWidth).toBeLessThan(BODY_TOP - 2);
  });

  it('never covers the number again after the catch, and ends with number and suit in full', () => {
    let state = tickSqueeze(caughtOn(14).state, 1000);
    let last = exposed(state, indexNumberBox(14));
    for (let step = 0; step < 60; step += 1) {
      state = dragSqueeze(state, 2, 1016 + step * 16);
      const shown = exposed(state, indexNumberBox(14));
      expect(shown).toBeGreaterThan(last - 0.03);
      last = shown;
    }
    expect(isFullyPeeked(state)).toBe(true);
    expect(exposed(state, indexNumberBox(10))).toBe(1);
    expect(exposed(state, indexSuitBox())).toBe(1);
    expect(topCardOffset(state).y).toBeCloseTo(0, 6);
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
