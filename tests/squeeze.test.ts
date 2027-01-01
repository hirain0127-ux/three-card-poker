import { describe, expect, it } from 'vitest';
import {
  SQUEEZE_INDEX_RATIO,
  SQUEEZE_MAX_PEEK_RATIO,
  SQUEEZE_TRAVEL,
  SQUEEZE_EDGE_INSET,
  SQUEEZE_TILT_DEG,
} from '../src/config/game';
import {
  DEFAULT_SQUEEZE_CONFIG,
  FlingTracker,
  catchRatioFor,
  numberRatioFor,
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  isFullyPeeked,
  levelOffset,
  peekWidth,
  tickSqueeze,
  type SqueezeConfig,
  type SqueezeState,
} from '../src/game/squeeze';
import { RANKS, SUITS, type Rank } from '../src/rules/cards';
import { EDGE_INSET } from '../src/ui/cardArt/cardFaces';
import { BODY_LEFT, indexNumberBox, indexSuitBox } from '../src/ui/cardArt/cardLayout';
import { indexOutline, type Point } from './indexOutline';

const config: SqueezeConfig = { cardWidth: 300, catchRatio: 0.15, indexRatio: 0.2, maxPeekRatio: 0.25, travel: 1, catchPauseMs: 150 };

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
  it('uses the same transparent card edge as the drawing', () => {
    expect(SQUEEZE_EDGE_INSET * 750).toBeCloseTo(EDGE_INSET, 6);
  });

  it('ends with whole corner numbers but no centre pip', () => {
    const widest = Math.max(...RANKS.map((rank) => indexNumberBox(rank).right), ...SUITS.map((suit) => indexSuitBox(suit).right)) / 750;
    expect(SQUEEZE_INDEX_RATIO).toBeGreaterThan(widest);
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeGreaterThan(widest);
    expect(SQUEEZE_INDEX_RATIO).toBeLessThan(BODY_LEFT / 750);
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeLessThanOrEqual(BODY_LEFT / 750 + 1e-9);
  });
});

describe('how far the first card is pulled', () => {
  const pulled = (travel: number): SqueezeState =>
    slowPull(createSqueezeState(), 1000, 0, { ...DEFAULT_SQUEEZE_CONFIG, cardWidth: 472, travel }).state;

  it('goes 1.4 times as far as before, from 134 to 188 of the 720 wide stage', () => {
    expect(SQUEEZE_TRAVEL).toBe(1.4);
    expect(pulled(1).card1X).toBeCloseTo(134.05, 2);
    expect(pulled(SQUEEZE_TRAVEL).card1X).toBeCloseTo(187.67, 2);
  });

  it('shows no more of the third card than before, only later', () => {
    expect(peekWidth(pulled(SQUEEZE_TRAVEL)).third).toBeCloseTo(peekWidth(pulled(1)).third, 6);
    const cfg = { ...DEFAULT_SQUEEZE_CONFIG, cardWidth: 472 };
    const atOldEnd = slowPull(createSqueezeState(), 150, 0, cfg).state;
    expect(isFullyPeeked(atOldEnd, cfg)).toBe(false);
    expect(isFullyPeeked(pulled(SQUEEZE_TRAVEL), cfg)).toBe(true);
  });
});

/** 牌組的傾斜角度，跟咪牌畫面用同一個數值。 */
const TILT = (SQUEEZE_TILT_DEG * Math.PI) / 180;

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

describe('showing the second number before changing the way of squeezing', () => {
  it.each([...RANKS])('pulls just far enough for the whole number, rank %i', (rank) => {
    const cfg = configFor(rank);
    const at = (ratio: number): SqueezeState => ({ ...createSqueezeState(), card1X: cfg.cardWidth * ratio });
    const ratio = numberRatioFor(rank);
    const number = indexOutline(rank);
    expect(numberShown(number, at(ratio), cfg)).toBe(1);
    // 再少一點就不完整，沒有多拉；也還在加長後的行程裡
    expect(ratio * 750).toBeLessThan(indexNumberBox(rank).right + 12);
    expect(ratio).toBeGreaterThan(catchRatioFor(rank));
    expect(ratio).toBeLessThan((cfg.indexRatio + cfg.maxPeekRatio) * cfg.travel);
  });
});

describe('second card at the catch', () => {
  it.each([...RANKS])('shows 63 to 67 percent of the drawn number, rank %i', (rank) => {
    const cfg = configFor(rank);
    const state = dragSqueeze(createSqueezeState(), 400, 0, cfg);
    expect(state.stage).toBe('catch');
    const number = indexOutline(rank);
    // 輪廓真的讀到了，而且跟排版用的字框一致
    const xs = number.map(({ x }) => x);
    expect(Math.abs(Math.min(...xs) - indexNumberBox(rank).left)).toBeLessThan(1);
    expect(Math.abs(Math.max(...xs) - indexNumberBox(rank).right)).toBeLessThan(1);

    const shown = numberShown(number, state, cfg);
    expect(shown).toBeGreaterThanOrEqual(0.63);
    expect(shown).toBeLessThanOrEqual(0.67);
  });

  it('never covers the number again after the catch, and ends with it in full', () => {
    for (const rank of RANKS) {
      const cfg = configFor(rank);
      const number = indexOutline(rank);
      let state = tickSqueeze(dragSqueeze(createSqueezeState(), 400, 0, cfg), 1000, cfg);
      let last = numberShown(number, state, cfg);
      for (let step = 0; step < 90; step += 1) {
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
