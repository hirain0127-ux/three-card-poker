/** 角標數字：依實拍牌的細長粗襯線體，用線條描繪，不依賴系統字型。 */
import { RANK_LABEL, type Rank } from '../../rules/cards';
import { pathOf, type Ctx } from './pen';

export const GLYPH_HEIGHT = 100;
const STROKE = 10.5;

interface Glyph {
  d: string;
  width: number;
}

const GLYPHS: Record<string, Glyph> = {
  A: { width: 66, d: 'M31 5L11 95M35 5L55 95M29 5H37M17 65H49M1 95H22M43 95H65' },
  K: { width: 66, d: 'M15 5V95M55 5L15 57M27 43L55 95M3 5H27M3 95H27M42 5H64M43 95H66' },
  Q: {
    width: 66,
    d: 'M33 5C13 5 9 22 9 49C9 77 13 92 33 92C53 92 57 77 57 49C57 22 53 5 33 5ZM20 76C31 66 36 78 40 90C44 101 54 101 62 93',
  },
  J: { width: 60, d: 'M25 5H59M43 5V71C43 87 37 95 25 95C12 95 7 86 7 72' },
  '2': { width: 62, d: 'M8 27C8 12 17 5 31 5C46 5 54 14 54 28C54 48 30 62 8 95H56V83' },
  '3': {
    width: 62,
    d: 'M8 22C9 11 18 5 30 5C45 5 53 14 53 26C53 40 43 47 28 47C45 47 55 56 55 71C55 86 46 95 31 95C17 95 8 88 7 76',
  },
  '4': { width: 64, d: 'M44 95V5L6 69H62M31 95H57' },
  '5': {
    width: 62,
    d: 'M53 5H15L12 45C18 39 24 37 32 37C48 37 55 48 55 66C55 84 46 95 30 95C17 95 9 88 7 77',
  },
  '6': {
    width: 62,
    d: 'M52 21C49 10 42 5 32 5C15 5 8 22 8 54C8 84 16 95 32 95C47 95 55 83 55 67C55 50 47 40 33 40C20 40 10 50 8 62',
  },
  '7': { width: 62, d: 'M8 21V5H56C43 30 30 57 28 95' },
  '8': {
    width: 64,
    d: 'M32 5C18 5 11 14 11 26C11 39 20 46 32 46C44 46 53 39 53 26C53 14 46 5 32 5ZM32 46C16 46 7 56 7 71C7 86 16 95 32 95C48 95 57 86 57 71C57 56 48 46 32 46Z',
  },
  '9': {
    width: 62,
    d: 'M10 79C13 90 20 95 30 95C47 95 54 78 54 46C54 16 46 5 30 5C15 5 7 17 7 33C7 50 15 60 29 60C42 60 52 50 54 38',
  },
  '10': {
    width: 84,
    d: 'M3 19L14 5V95M3 95H25M58 5C42 5 38 20 38 50C38 80 42 95 58 95C74 95 78 80 78 50C78 20 74 5 58 5Z',
  },
};

export function glyphWidth(rank: Rank): number {
  return GLYPHS[RANK_LABEL[rank]].width;
}

/** (centerX, top) 為字的上緣中心。 */
export function drawGlyph(ctx: Ctx, rank: Rank, centerX: number, top: number, color: string): void {
  const glyph = GLYPHS[RANK_LABEL[rank]];
  ctx.save();
  ctx.translate(centerX - glyph.width / 2, top);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 3;
  ctx.lineWidth = STROKE;
  ctx.strokeStyle = color;
  ctx.stroke(pathOf(glyph.d));
  ctx.restore();
}
