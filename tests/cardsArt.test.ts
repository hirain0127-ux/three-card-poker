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
import { RANKS, SUITS } from '../src/rules/cards';
import { FACE_HEIGHT, FACE_WIDTH, cardFaceFile, prepareCardSvg } from '../src/ui/cardArt/cardFaces';

const shipped = import.meta.glob<string>('../public/cards/*', { query: '?raw', import: 'default', eager: true });
const contents = new Map(Object.entries(shipped).map(([path, text]) => [path.split('/').pop()!, text]));
const files = SUITS.flatMap((suit) => RANKS.map((rank) => cardFaceFile({ rank, suit })));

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
  it('ships exactly the 52 faces and the licence note', () => {
    expect(new Set(files).size).toBe(52);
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

  it('only recolours and enlarges the source, keeping its 2:3 ratio', () => {
    const prepared = prepareCardSvg(
      '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="540"><rect width="359" fill="#ff5555"/><path fill="#5555aa"/></svg>',
    );
    expect(prepared).toContain('width="1080" height="1620" viewBox="0 0 360 540"');
    expect(prepared).toContain('<rect width="359"');
    expect(prepared).not.toContain('#ff5555');
    expect(prepared).not.toContain('#5555aa');
  });
});
