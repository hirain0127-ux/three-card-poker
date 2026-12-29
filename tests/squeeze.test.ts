import { describe, expect, it } from 'vitest';
import { SQUEEZE_CATCH_RATIO, SQUEEZE_MAX_PEEK_RATIO } from '../src/config/game';
import {
  DEFAULT_SQUEEZE_CONFIG,
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  peekWidth,
  releaseSqueeze,
  tickSqueeze,
  type SqueezeConfig,
} from '../src/game/squeeze';

const config: SqueezeConfig = {
  cardWidth: 300,
  catchRatio: 0.5,
  maxPeekRatio: 0.58,
  catchPauseMs: 150,
  flingVelocity: 1.15,
};

describe('squeeze peek', () => {
  it('uses a halfway catch in the default squeeze settings', () => {
    expect(SQUEEZE_CATCH_RATIO).toBe(0.5);
    expect(SQUEEZE_MAX_PEEK_RATIO).toBeGreaterThan(SQUEEZE_CATCH_RATIO);
    expect(DEFAULT_SQUEEZE_CONFIG.catchRatio).toBe(SQUEEZE_CATCH_RATIO);
    expect(DEFAULT_SQUEEZE_CONFIG.maxPeekRatio).toBe(SQUEEZE_MAX_PEEK_RATIO);
  });

  it('triggers the catch when the second card is about halfway revealed', () => {
    let state = createSqueezeState();
    state = dragSqueeze(state, 80, 0.2, 0, config);
    expect(state.stage).toBe('first');
    expect(state.catchTriggered).toBe(false);
    expect(peekWidth(state).second).toBe(80);

    state = dragSqueeze(state, 90, 0.2, 20, config);
    expect(state.catchTriggered).toBe(true);
    expect(state.stage).toBe('catch');
    expect(state.card1X).toBe(150);
    expect(state.card2X).toBe(0);
    expect(peekWidth(state).third).toBe(0);
  });

  it('holds during the catch pause, then moves the first two cards together', () => {
    let state = createSqueezeState();
    state = dragSqueeze(state, 150, 0.2, 0, config);
    expect(state.stage).toBe('catch');

    const held = dragSqueeze(state, 40, 0.2, 80, config);
    expect(held.stage).toBe('catch');
    expect(held.card1X).toBe(150);
    expect(held.card2X).toBe(0);

    state = tickSqueeze(held, 160, config);
    expect(state.stage).toBe('second');

    state = dragSqueeze(state, 50, 0.2, 180, config);
    expect(state.stage).toBe('second');
    expect(state.card2X).toBe(50);
    expect(state.card1X).toBe(200);
    expect(state.card1X - state.card2X).toBe(150);
    expect(peekWidth(state).third).toBe(50);
    expect(peekWidth(state).second).toBe(150);
  });

  it('never reveals more than a narrow left edge of the covered cards', () => {
    let state = createSqueezeState();
    state = dragSqueeze(state, 150, 0.2, 0, config);
    state = tickSqueeze(state, 200, config);
    state = dragSqueeze(state, 400, 0.2, 220, config);
    const peek = peekWidth(state);
    expect(peek.second).toBeLessThanOrEqual(300 * 0.58 + 0.001);
    expect(peek.third).toBeLessThanOrEqual(300 * 0.58 + 0.001);
    expect(state.stage).toBe('second');
  });

  it('stays put when the finger is released', () => {
    let state = createSqueezeState();
    state = dragSqueeze(state, 50, 0.2, 0, config);
    const released = releaseSqueeze(state);
    expect(released).toEqual(state);
    expect(released.card1X).toBe(50);
  });

  it('ends the squeeze on a fast rightward fling', () => {
    let state = createSqueezeState();
    state = dragSqueeze(state, 40, 0.2, 0, config);
    state = dragSqueeze(state, 30, 1.4, 40, config);
    expect(state.stage).toBe('done');
    expect(state.card1X).toBeGreaterThan(state.card2X);
    expect(state.card2X).toBeGreaterThan(0);
  });

  it('can open every card immediately', () => {
    const state = finishSqueeze(createSqueezeState(), config);
    expect(state.stage).toBe('done');
  });
});
