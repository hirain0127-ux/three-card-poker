import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTO_SQUEEZE_DELAY_MS, AutoSqueeze } from '../src/game/autoSqueeze';

describe('picking the cards up after the deal', () => {
  const openSqueeze = vi.fn();
  const showCards = vi.fn();
  let auto: AutoSqueeze;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    auto = new AutoSqueeze({ delay: (ms, run) => setTimeout(run, ms), openSqueeze, showCards });
  });
  afterEach(() => vi.useRealTimers());

  it('goes into the squeeze by itself, with no tap, in under a second', () => {
    expect(AUTO_SQUEEZE_DELAY_MS).toBeLessThan(1000);
    auto.dealt('squeeze');
    expect(openSqueeze).not.toHaveBeenCalled();
    vi.advanceTimersByTime(AUTO_SQUEEZE_DELAY_MS);
    expect(openSqueeze).toHaveBeenCalledTimes(1);
    expect(showCards).not.toHaveBeenCalled();
  });

  it('shows the cards at once when squeezing is turned off', () => {
    auto.dealt('direct');
    vi.runAllTimers();
    expect(showCards).toHaveBeenCalledTimes(1);
    expect(openSqueeze).not.toHaveBeenCalled();
  });

  it('never waits for a tap when the mode is switched during the deal', () => {
    auto.dealt('squeeze');
    auto.modeChanged('direct');
    expect(showCards).toHaveBeenCalledTimes(1);
    auto.modeChanged('squeeze');
    vi.runAllTimers();
    expect(openSqueeze).not.toHaveBeenCalled();
  });

  it('forgets the old deal after a reset and opens only once for the new one', () => {
    auto.dealt('squeeze');
    vi.advanceTimersByTime(300);
    auto.cancel();
    auto.dealt('squeeze');
    vi.advanceTimersByTime(400);
    expect(openSqueeze).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(openSqueeze).toHaveBeenCalledTimes(1);
  });
});
