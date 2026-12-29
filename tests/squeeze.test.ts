import { describe, expect, it } from 'vitest';
import {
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
  catchRatio: 0.3,
  maxPeekRatio: 0.33,
  catchPauseMs: 150,
  flingVelocity: 1.15,
};

describe('squeeze peek', () => {
  it('triggers the catch when the second card is about 30% revealed', () => {
    let state = createSqueezeState();
    state = dragSqueeze(state, 40, 0.2, 0, config);
    expect(state.stage).toBe('first');
    expect(state.catchTriggered).toBe(false);
    expect(peekWidth(state).second).toBe(40);

    state = dragSqueeze(state, 60, 0.2, 20, config);
    expect(state.catchTriggered).toBe(true);
    expect(state.stage).toBe('catch');
    expect(state.card1X).toBe(90);
    expect(state.card2X).toBe(0);
    expect(peekWidth(state).third).toBe(0);
  });

  it('holds during the catch pause, then moves the first two cards together', () => {
    let state = createSqueezeState();
    state = dragSqueeze(state, 90, 0.2, 0, config);
    expect(state.stage).toBe('catch');

    const held = dragSqueeze(state, 40, 0.2, 80, config);
    expect(held.stage).toBe('catch');
    expect(held.card1X).toBe(90);
    expect(held.card2X).toBe(0);

    state = tickSqueeze(held, 160, config);
    expect(state.stage).toBe('second');

    state = dragSqueeze(state, 50, 0.2, 180, config);
    expect(state.stage).toBe('second');
    expect(state.card2X).toBe(50);
    expect(state.card1X).toBe(140);
    expect(state.card1X - state.card2X).toBe(90);
    expect(peekWidth(state).third).toBe(50);
    expect(peekWidth(state).second).toBe(90);
  });

  it('never reveals more than a narrow left edge of the covered cards', () => {
    let state = createSqueezeState();
    state = dragSqueeze(state, 90, 0.2, 0, config);
    state = tickSqueeze(state, 200, config);
    state = dragSqueeze(state, 400, 0.2, 220, config);
    const peek = peekWidth(state);
    expect(peek.second).toBeLessThanOrEqual(300 * 0.33 + 0.001);
    expect(peek.third).toBeLessThanOrEqual(300 * 0.33 + 0.001);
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
