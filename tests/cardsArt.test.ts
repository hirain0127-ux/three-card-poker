import { describe, expect, it } from 'vitest';
import {
  CARD_ASPECT,
  CARD_DISPLAY_HEIGHT,
  CARD_DISPLAY_WIDTH,
  CARD_SMALL_HEIGHT,
  CARD_SMALL_WIDTH,
  CARD_TEX_HEIGHT,
  CARD_TEX_WIDTH,
} from '../src/ui/cards';
import { RANKS, SUITS, type Rank } from '../src/rules/cards';
import { FACE_HEIGHT, FACE_WIDTH, cardFaceFile, prepareCardSvg, withoutCornerSuits } from '../src/ui/cardArt/cardFaces';
import { BODY_LEFT, PIPS, PIP_SIZE, indexNumberBox, indexSuitBox } from '../src/ui/cardArt/cardLayout';
import { indexOutline } from './indexOutline';

const shipped = import.meta.glob<string>('../public/cards/*', { query: '?raw', import: 'default', eager: true });
const contents = new Map(Object.entries(shipped).map(([path, text]) => [path.split('/').pop()!, text]));
const deck = SUITS.flatMap((suit) => RANKS.map((rank) => ({ rank, suit })));
const files = deck.flatMap((card) => cardFaceFile(card) ?? []);

describe('card proportions', () => {
  it('uses the 2.5 by 3.5 poker ratio everywhere', () => {
    expect(CARD_ASPECT).toBeCloseTo(2.5 / 3.5, 6);
    for (const [width, height] of [
      [FACE_WIDTH, FACE_HEIGHT],
      [CARD_TEX_WIDTH, CARD_TEX_HEIGHT],
      [CARD_SMALL_WIDTH, CARD_SMALL_HEIGHT],
      [CARD_DISPLAY_WIDTH, CARD_DISPLAY_HEIGHT],
    ] as const) {
      expect(width / height).toBeCloseTo(CARD_ASPECT, 6);
    }
  });
});

describe('card face files', () => {
  it('ships exactly the 12 court drawings and the licence note', () => {
    expect(new Set(files).size).toBe(12);
    expect([...contents.keys()].sort()).toEqual([...files, 'CREDITS.md'].sort());
    expect(contents.get('CREDITS.md')).toContain('CC0');
  });

  it.each(files)('%s is a self-contained 360 by 540 drawing', (name) => {
    const source = contents.get(name)!;
    const tag = source.match(/<svg\b[^>]*>/)![0];
    expect(tag).toMatch(/\swidth="360"/);
    expect(tag).toMatch(/\sheight="540"/);
    expect(source).not.toMatch(/<(script|image|text|foreignObject)\b/i);
  });

  it('only recolours and enlarges the drawing, keeping its 2:3 ratio', () => {
    const prepared = prepareCardSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="540"><rect width="359" fill="#ff5555"/><path fill="#5555aa"/>${'<path d="corner" fill="#000000"/>'.repeat(4)}</svg>`,
    );
    expect(prepared).toContain('width="1080" height="1620" viewBox="0 0 360 540"');
    expect(prepared).toContain('<rect width="359"');
    expect(prepared).toContain('<path fill=');
    expect(prepared).not.toContain('corner');
    expect(prepared).not.toContain('#ff5555');
    expect(prepared).not.toContain('#5555aa');
  });

  it.each(files)('%s ends with its four corner suits, which are redrawn at the measured size', (name) => {
    const source = contents.get(name)!;
    const all = [...source.matchAll(/<path\b[^>]*>/g)].map(([tag]) => tag);
    expect(withoutCornerSuits(source).match(/<path\b/g)).toHaveLength(all.length - 4);
    const color = /hearts|diamonds/.test(name) ? '#ff5555' : '#000000';
    all.slice(-4).forEach((tag) => expect(tag).toContain(`fill:${color}`));
  });
});

describe('layout measured from the real cards', () => {
  const at = (rank: Rank) => PIPS[rank]!.map(({ x, y }) => [Math.round(x), Math.round(y)]);

  it('prints as many suits as the number says', () => {
    for (const rank of RANKS.filter((value) => value <= 10)) expect(PIPS[rank]).toHaveLength(rank);
    expect(at(14)).toEqual([[375, 525]]);
  });

  /** 照片量到的花色中心與是否倒印（扣掉該張牌的印刷偏移）。容許 5 單位，也就是牌寬的 0.7%。 */
  const photo: Partial<Record<Rank, Array<[number, number, boolean]>>> = {
    2: [[376.4, 207, false], [376.4, 845, true]],
    3: [[376.5, 207.1, false], [376, 525.9, true], [376.5, 846.1, true]],
    4: [[201, 207.6, false], [550.5, 208.1, false], [200.5, 845.4, true], [550.3, 845.9, true]],
    5: [[202.3, 207, false], [551.8, 210.5, false], [378.5, 528, false], [202.5, 844.8, true], [552.8, 845.8, true]],
    6: [[200.6, 207.1, false], [550.9, 207.1, false], [209.1, 525.9, true], [542.9, 526.4, true], [200.4, 844.4, true], [550.6, 844.6, true]],
    7: [[200.8, 206, false], [550.5, 207, false], [376.3, 366.5, false], [209.5, 524.8, false], [542.3, 525.8, false], [201, 844, true], [550.5, 844.5, true]],
    8: [[200.1, 207, false], [549.6, 207.8, false], [374.1, 366, false], [208.1, 524.8, false], [540.9, 525.8, false], [374.4, 684.5, true], [199.6, 844, true], [549.6, 844.8, true]],
    9: [[201.1, 207, false], [551.4, 207, false], [209.6, 420, false], [543.1, 420.3, false], [376.6, 526, true], [542.9, 632, true], [209.6, 632.5, true], [550.9, 844, true], [200.4, 844.5, true]],
    10: [[200.3, 206.6, false], [550, 207.4, false], [375.5, 313.4, false], [208.8, 419.1, false], [542, 420.1, false], [209.3, 631.1, true], [542.3, 632.1, true], [376, 737.4, true], [200.8, 843.1, true], [550.5, 843.6, true]],
    14: [[378.3, 527.8, true]],
  };
  it.each(Object.keys(photo).map(Number) as Rank[])('places and turns the suits of the %i as in the photo', (rank) => {
    const pips = PIPS[rank]!;
    expect(photo[rank]).toHaveLength(rank === 14 ? 1 : rank);
    for (const [x, y, down] of photo[rank]!) {
      const near = pips.filter((spot) => Math.hypot(spot.x - x, spot.y - y) < 5);
      expect(near).toHaveLength(1);
      expect(near[0]!.down).toBe(down);
    }
  });

  it('turns every suit in the lower half upside down', () => {
    for (const pips of Object.values(PIPS)) {
      for (const { y, down } of pips) if (y !== 525) expect(down).toBe(y > 525);
    }
  });

  it('keeps the suits clear of the corner index', () => {
    const index = Math.max(...SUITS.map((suit) => indexSuitBox(suit).right), ...RANKS.map((rank) => indexNumberBox(rank).right));
    expect(BODY_LEFT).toBeGreaterThan(index + 5);
    for (const suit of SUITS) expect(200 - PIP_SIZE[suit].width / 2).toBeGreaterThanOrEqual(BODY_LEFT);
  });

  it.each([...RANKS])('draws the corner number %i inside its stated box', (rank) => {
    const points = indexOutline(rank);
    const { left, right, top, bottom } = indexNumberBox(rank);
    expect(Math.abs(Math.min(...points.map(({ x }) => x)) - left)).toBeLessThan(1);
    expect(Math.abs(Math.max(...points.map(({ x }) => x)) - right)).toBeLessThan(1);
    expect(Math.abs(Math.min(...points.map(({ y }) => y)) - top)).toBeLessThan(1);
    expect(Math.abs(Math.max(...points.map(({ y }) => y)) - bottom)).toBeLessThan(1);
  });

  it('gives the 3 a flat top, not a round one', () => {
    const points = indexOutline(3);
    const top = Math.min(...points.map(({ y }) => y));
    const flat = points.filter(({ y }) => y - top < 0.01).map(({ x }) => x);
    const { left, right } = indexNumberBox(3);
    expect(Math.max(...flat) - Math.min(...flat)).toBeGreaterThan((right - left) * 0.8);
  });
});
