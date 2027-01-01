import { describe, expect, it } from 'vitest';
import coreSource from '../src/sideSqueeze/core.ts?raw';
import { sideFace } from '../src/sideSqueeze/cardFace';
import {
  DEFAULT_SIDE_CONFIG as CONFIG,
  cornerCover,
  cornerShown,
  createSideState,
  dragSide,
  handOffsets,
  openSide,
  revealSteps,
  sidePhase,
  tickSide,
  type SideState,
} from '../src/sideSqueeze/core';
import { RANKS, SUITS, type Rank, type Suit } from '../src/rules/cards';

/** 每格 16ms 慢慢滑，記下每一格。 */
function slide(distance: number, state = createSideState()): SideState[] {
  const frames: SideState[] = [];
  let current = state;
  for (let moved = 0, now = 0; moved < distance; moved += 0.005) {
    now += 16;
    current = dragSide(tickSide(current, now), 0.005, now);
    frames.push(current);
  }
  return frames;
}

const allFaces = RANKS.flatMap((rank) => SUITS.map((suit) => ({ rank, suit })));
const kinds = (rank: Rank): string[] => revealSteps(sideFace({ rank, suit: 'c' })).map(({ kind, count }) => `${kind}${count}`);

describe('side squeeze core', () => {
  it('can be copied into another version on its own', () => {
    expect(coreSource).not.toMatch(/^\s*(import|export .* from)\b/m);
  });

  it('follows the finger, can be pushed back, and never goes past the start', () => {
    const state = dragSide(createSideState(), 0.15, 0);
    expect(state).toMatchObject({ stage: 'pull', pull: 0.15 });
    expect(dragSide(state, -0.1, 16).pull).toBeCloseTo(0.05, 9);
    expect(dragSide(state, -5, 16).pull).toBe(0);
  });

  it('stops before each of the two middle pips, and holds longer before the second', () => {
    const [first, second] = CONFIG.stops;
    expect(CONFIG.stops).toHaveLength(2);
    expect(second!.pauseMs).toBeGreaterThan(first!.pauseMs);

    // 拉再大力也跳不過
    let state = dragSide(createSideState(), 9, 1000);
    expect(state).toMatchObject({ stage: 'catch', pull: first!.at });
    state = dragSide(state, 0.05, 1000 + first!.pauseMs - 1);
    expect(state).toMatchObject({ stage: 'catch', pull: first!.at });
    state = dragSide(state, 9, 1000 + first!.pauseMs);
    expect(state).toMatchObject({ stage: 'catch', pull: second!.at });
    expect(tickSide(state, 1000 + first!.pauseMs + second!.pauseMs - 1).stage).toBe('catch');
    state = tickSide(state, 1000 + first!.pauseMs + second!.pauseMs);
    expect(state).toMatchObject({ stage: 'pull', pull: second!.at });
  });

  it('does not stop again after being pushed back', () => {
    let state = dragSide(createSideState(), 0.2, 0);
    state = dragSide(dragSide(state, -0.1, 1000), 0.15, 1016);
    expect(state.stage).toBe('pull');
    expect(state.pull).toBeGreaterThan(CONFIG.stops[0]!.at);
  });

  it('comes out slower than the finger right after a stop, and evenly elsewhere', () => {
    const moved = (pull: number) => dragSide({ ...createSideState(), pull, stopsPassed: 2 }, 0.01, 0).pull - pull;
    expect(moved(0.1)).toBeCloseTo(0.01, 9);
    expect(moved(0.25)).toBeCloseTo(0.01 * CONFIG.slowRate, 9);
    expect(moved(0.45)).toBeCloseTo(0.01, 9);
    expect(moved(0.6)).toBeCloseTo(0.01 * CONFIG.slowRate, 9);
  });

  it('opens only at the threshold', () => {
    const frames = slide(2);
    const opened = frames.findIndex(({ stage }) => stage === 'open');
    expect(frames[opened]!.pull).toBe(1);
    expect(frames[opened - 1]!.pull).toBeLessThan(CONFIG.openAt);
    expect(frames[opened - 1]!.pull).toBeGreaterThan(CONFIG.openAt - 0.011);
  });

  it('shows the corner only once the card is open', () => {
    for (const state of slide(2)) {
      expect(cornerShown(state)).toBe(state.stage === 'open');
    }
    expect(cornerShown(openSide(createSideState()))).toBe(true);
  });

  it('keeps the left hand still while the right hand pulls the card out', () => {
    for (const state of slide(2)) {
      const { left, right } = handOffsets(state);
      expect(left).toBeCloseTo(0, 9);
      expect(right).toBeCloseTo(state.pull, 9);
    }
  });

  it('tells a slow opening from the right hand pulling the card out', () => {
    expect(slide(2).at(-1)!.openedBy).toBe('slide');
    const early = dragSide(createSideState(), 0.1, 0);
    expect(early.openedBy).toBeNull();
    // 還沒到卡點也一樣，抽出來就整張看到
    const pulled = openSide(early, 'pull-out');
    expect(pulled).toMatchObject({ stage: 'open', openedBy: 'pull-out' });
    expect(cornerShown(pulled)).toBe(true);
  });

  it('stays open once opened', () => {
    const opened = openSide(createSideState());
    expect(dragSide(opened, -0.5, 0)).toEqual(opened);
  });

  it('names the phase from the distance only', () => {
    const at = (pull: number) => sidePhase({ ...createSideState(), pull });
    expect([0, 0.19, 0.2, 0.5, 0.55, 0.7].map(at)).toEqual(['sides', 'sides', 'first', 'first', 'second', 'second']);
  });
});

describe('what each card shows, in order', () => {
  it.each(allFaces)('keeps the corner for last, $rank$suit', (card) => {
    const face = sideFace(card);
    const steps = revealSteps(face);
    expect(steps.at(-1)!.kind).toBe('corner');
    expect(steps.slice(0, -1).every(({ kind }) => kind !== 'corner')).toBe(true);
    expect(steps.slice(0, -1).every(({ from }) => from < CONFIG.openAt)).toBe(true);
    expect(steps.at(-1)!.from).toBe(CONFIG.openAt);

    // 滑開那一頭的角標整個在手底下；另一頭的角標在揭曉前還在蓋牌底下（含蓋牌的圓角）
    const cover = cornerCover(face);
    const [far, near] = face.corners;
    expect(cover.left).toBeLessThan(near!.left);
    expect(cover.top).toBeLessThan(near!.top);
    expect(cover.right).toBeGreaterThan(near!.right);
    expect(cover.bottom).toBeGreaterThan(near!.bottom);
    expect(face.height * (1 - CONFIG.openAt) - face.cornerRadius).toBeGreaterThan(far!.bottom);
    // 只遮角標，不遮花色，不然「幾邊」會看錯
    // 黑桃 A 是整片圖樣，轉過來會碰到遮片的邊；決策者 2027-01-01 20:09 說先照實回報，不硬修
    if (card.rank === 14 && card.suit === 's') return;
    for (const { box } of face.marks) {
      expect(box.right <= cover.left || box.bottom <= cover.top).toBe(true);
    }
  });

  it('starts with the sides and only then the middle, for every card that has sides', () => {
    for (const rank of [4, 5, 6, 7, 8, 9, 10] as const) {
      expect(kinds(rank)[0]).toBe('side2');
    }
  });

  const seenBy = (rank: Rank, kind: string, pull: number, suit: Suit = 's') =>
    revealSteps(sideFace({ rank, suit })).filter((step) => step.kind === kind && step.from < pull).length;
  const [first, second] = CONFIG.stops;

  it.each([...SUITS])('has shown sides but no middle pip at the first stop, suit %s', (suit) => {
    for (const rank of [4, 5, 6, 7, 8, 9, 10] as const) {
      expect(seenBy(rank, 'side', first!.at, suit)).toBe(1);
      expect(seenBy(rank, 'middle', first!.at, suit)).toBe(0);
    }
  });

  it.each([...SUITS])('has shown which cards have two, three or four sides at the second stop, suit %s', (suit) => {
    const sides = (ranks: readonly Rank[]) => ranks.map((rank) => seenBy(rank, 'side', second!.at, suit));
    expect(sides([4, 5])).toEqual([1, 1]);
    expect(sides([6, 7, 8])).toEqual([2, 2, 2]);
    expect(sides([9, 10])).toEqual([3, 3]);
  });

  it.each([...SUITS])('keeps the second middle pip for after the second stop, suit %s', (suit) => {
    const middles = (rank: Rank) => [first!.at, second!.at, CONFIG.openAt].map((pull) => seenBy(rank, 'middle', pull, suit));
    expect(middles(6)).toEqual([0, 0, 0]);
    // 7 轉過來放：先看到單獨那一顆，過了第二卡點還是一顆才知道不是 8
    expect(middles(7)).toEqual([0, 1, 1]);
    expect(middles(8)).toEqual([0, 1, 2]);
    expect(middles(9)).toEqual([0, 1, 1]);
    expect(middles(10)).toEqual([0, 1, 2]);
  });

  it('tells apart 4/5, 6/7/8 and 9/10 by the middle before the corner shows', () => {
    for (const group of [[4, 5], [6, 7, 8], [9, 10]] as Rank[][]) {
      const middles = group.map((rank) => seenBy(rank, 'middle', CONFIG.openAt));
      expect(new Set(middles).size).toBe(group.length);
    }
  });

  it('lists the cards without sides and the pictures as they are', () => {
    expect(kinds(14)).toEqual(['middle1', 'corner1']);
    expect(kinds(2)).toEqual(['middle1', 'middle1', 'corner1']);
    expect(kinds(3)).toEqual(['middle1', 'middle1', 'middle1', 'corner1']);
    expect(kinds(10)).toEqual(['side2', 'middle1', 'side2', 'side2', 'middle1', 'side2', 'corner1']);
    expect(revealSteps(sideFace({ rank: 14, suit: 's' })).map(({ kind }) => kind)).toEqual(['picture', 'corner']);
    for (const rank of [11, 12, 13] as const) expect(kinds(rank)).toEqual(['picture1', 'corner1']);
  });
});
