export type CardBackColor = 'red' | 'blue';

/** 賭場紅牌背主色。 */
export const CARD_BACK_RED = '#c8102e';

/** 牌背紅色曲線的暗部。 */
export const CARD_BACK_RED_WEAVE = '#a50d24';

/**
 * 深藍牌背主色。只取附圖牌盒上的印刷藍，不用該牌盒的商標或圖案。
 */
export const CARD_BACK_BLUE = '#1b458f';

/** 牌背藍色曲線的暗部。 */
export const CARD_BACK_BLUE_WEAVE = '#123066';

export const CARD_BACK_WHITE = '#f7f4ee';

export function cardBackColorForRound(roundNumber: number): CardBackColor {
  return roundNumber % 2 === 1 ? 'red' : 'blue';
}

export function cardBackTextureKey(color: CardBackColor): string {
  return `card-back-${color}`;
}

export function cardBackPalette(color: CardBackColor): { fill: string; weave: string } {
  if (color === 'blue') {
    return { fill: CARD_BACK_BLUE, weave: CARD_BACK_BLUE_WEAVE };
  }
  return { fill: CARD_BACK_RED, weave: CARD_BACK_RED_WEAVE };
}
