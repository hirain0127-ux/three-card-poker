import { describe, expect, it } from 'vitest';
import {
  SQUEEZE_GLYPH_HEIGHT,
  SQUEEZE_GLYPH_TOP,
  SQUEEZE_INDEX_RATIO,
  SQUEEZE_MAX_PEEK_RATIO,
} from '../src/config/game';
import {
  DEFAULT_SQUEEZE_CONFIG,
  FlingTracker,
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
import { RANKS, SUITS, type Rank, type Suit } from '../src/rules/cards';
import { GLYPH_HEIGHT, glyphWidth } from '../src/ui/cardArt/glyphs';
import { INDEX_CORNER, INDEX_SUIT_Y, INDEX_TOP, INDEX_X, indexSuitSize, pipLayout } from '../src/ui/cardArt/pips';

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
    expect(SQUEEZE_GLYPH_TOP * 1050).toBeCloseTo(INDEX_TOP, 6);
    expect(SQUEEZE_GLYPH_HEIGHT * 1050).toBeCloseTo(GLYPH_HEIGHT, 6);
  });

  it('ends with whole corner numbers but no centre pip', () => {
    expect(SQUEEZE_INDEX_RATIO).toBeGreaterThan(INDEX_CORNER.width);
    expect(SQUEEZE_INDEX_RATIO).toBeLessThan(0.2);
    // 最左邊一排花色的左緣（中心減半寬）仍然被擋住
    const leftmost = Math.min(...pipLayout(10).map((pip) => pip.x)) - 158 / 750 / 2;
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeLessThan(leftmost);
  });
});

/** 第二張角標的一塊區域（750×1050 座標）沒被第一張蓋住的比例；第一張有圓角。 */
function exposed(state: SqueezeState, box: { left: number; right: number; top: number; bottom: number }): number {
  const scale = 750 / DEFAULT_SQUEEZE_CONFIG.cardWidth;
  const top = topCardOffset(state);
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

function numberBox(rank: Rank) {
  const x = rank === 10 ? INDEX_X + 5 : INDEX_X;
  const half = glyphWidth(rank) / 2;
  return { left: x - half, right: x + half, top: INDEX_TOP, bottom: INDEX_TOP + GLYPH_HEIGHT };
}

function suitBox(suit: Suit) {
  const half = indexSuitSize(suit) / 2;
  return { left: INDEX_X - half, right: INDEX_X + half, top: INDEX_SUIT_Y - half, bottom: INDEX_SUIT_Y + half };
}

describe('second card at the catch', () => {
  const caught = dragSqueeze(createSqueezeState(), 400, 0);

  it.each([...RANKS])('shows about three quarters of the number, rank %i', (rank) => {
    expect(caught.stage).toBe('catch');
    const shown = exposed(caught, numberBox(rank));
    expect(shown).toBeGreaterThan(0.72);
    expect(shown).toBeLessThan(0.78);
  });

  it.each([...SUITS])('keeps the suit under the number fully covered, suit %s', (suit) => {
    expect(exposed(caught, suitBox(suit))).toBe(0);
  });

  it('never covers the number again after the catch, and ends with number and suit in full', () => {
    let state = tickSqueeze(caught, 1000);
    let last = exposed(state, numberBox(14));
    for (let step = 0; step < 60; step += 1) {
      state = dragSqueeze(state, 2, 1016 + step * 16);
      const shown = exposed(state, numberBox(14));
      expect(shown).toBeGreaterThan(last - 0.03);
      last = shown;
    }
    expect(isFullyPeeked(state)).toBe(true);
    expect(exposed(state, numberBox(10))).toBe(1);
    expect(exposed(state, suitBox('s'))).toBe(1);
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
    expect(peekWidth(state).third).toBeGreaterThan(cfg.cardWidth * INDEX_CORNER.width);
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
