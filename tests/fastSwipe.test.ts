import { describe, expect, it } from 'vitest';
import { FastSwipe } from '../src/game/fastSwipe';

/** 每 10ms 一筆，從 (0,0) 走到 (dx,dy)，走完就放手。 */
function swipe(dx: number, dy: number, ms: number): string | null {
  const tracker = new FastSwipe();
  tracker.start(0, 0, 0);
  const steps = Math.round(ms / 10);
  for (let i = 1; i <= steps; i += 1) tracker.move((dx * i) / steps, (dy * i) / steps, i * 10);
  return tracker.direction(ms);
}

describe('a fast swipe that opens the card', () => {
  it.each([
    ['right', 160, 0],
    ['left', -160, 0],
    ['down', 0, 160],
  ])('counts to the %s', (name, dx, dy) => {
    expect(swipe(dx, dy, 60)).toBe(name);
  });

  it('does not count upwards', () => expect(swipe(0, -160, 60)).toBeNull());
  it('does not count when it is short', () => expect(swipe(85, 0, 40)).toBeNull());
  it('does not count when it is slanted', () => expect(swipe(160, 130, 60)).toBeNull());
  it('does not count a slow pull, however long', () => expect(swipe(0, 500, 600)).toBeNull());

  it('counts a flick at the end of a slow pull', () => {
    const tracker = new FastSwipe();
    tracker.start(0, 0, 0);
    for (let i = 1; i <= 50; i += 1) tracker.move(0, i * 3, i * 16);
    for (let i = 1; i <= 8; i += 1) tracker.move(0, 150 + i * 25, 800 + i * 10);
    expect(tracker.direction(880)).toBe('down');
  });

  it('does not count when the finger stops before letting go', () => {
    const tracker = new FastSwipe();
    tracker.start(0, 0, 0);
    for (let i = 1; i <= 6; i += 1) tracker.move(i * 30, 0, i * 10);
    expect(tracker.direction(400)).toBeNull();
  });
});
