import { describe, expect, it } from 'vitest';
import { SQUEEZE_CATCH_RATIO, SQUEEZE_INDEX_RATIO, SQUEEZE_MAX_PEEK_RATIO } from '../src/config/game';
import {
  DEFAULT_SQUEEZE_CONFIG,
  FlingTracker,
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  isFullyPeeked,
  peekWidth,
  tickSqueeze,
  type SqueezeConfig,
  type SqueezeState,
} from '../src/game/squeeze';
import { glyphWidth } from '../src/ui/cardArt/glyphs';
import { INDEX_CORNER, pipLayout } from '../src/ui/cardArt/pips';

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
  it('catches while about a quarter of the second number is still covered', () => {
    // 角標中心在 750 寬的 57 處；A、K、Q 的字寬相同
    const left = 57 - glyphWidth(14) / 2;
    const shown = (SQUEEZE_CATCH_RATIO * 750 - left) / glyphWidth(14);
    expect(shown).toBeGreaterThan(0.7);
    expect(shown).toBeLessThan(0.8);
  });

  it('ends with whole corner numbers but no centre pip', () => {
    expect(SQUEEZE_INDEX_RATIO).toBeGreaterThan(INDEX_CORNER.width);
    expect(SQUEEZE_INDEX_RATIO).toBeLessThan(0.2);
    // 最左邊一排花色的左緣（中心減半寬）仍然被擋住
    const leftmost = Math.min(...pipLayout(10).map((pip) => pip.x)) - 158 / 750 / 2;
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeLessThan(leftmost);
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
