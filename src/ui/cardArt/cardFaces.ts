/**
 * 52 張牌面：載入 public/cards/ 的 CC0 標準牌面 SVG，排成 2.5:3.5 的牌。
 * 不依賴 Phaser，其他撲克遊戲可以連同 public/cards/ 一起複製使用（清單見 README）。
 */
import type { Card, Rank, Suit } from '../../rules/cards';
import { drawAceOfSpades } from './aceOfSpades';
import { CARD_BLACK, CARD_RED, GOLD, NAVY, PAPER, type Ctx } from './pen';

/** 牌面座標。寬高比就是 2.5:3.5。 */
export const FACE_WIDTH = 750;
export const FACE_HEIGHT = 1050;
/** 牌緣畫在圖內多少，外圍這一圈是透明的。 */
export const EDGE_INSET = 1.5;

/** 原始 SVG 的尺寸，比例是 2:3，所以要等比縮放再置入，不能直接拉滿。 */
export const SOURCE_WIDTH = 360;
export const SOURCE_HEIGHT = 540;

/** 原圖中左上角標（數字加小花色）的範圍，右下角標是它轉 180 度。 */
const SOURCE_INDEX = { left: 5, top: 25, right: 52, bottom: 143 };
/** 原圖中人物框與花色的範圍，不含最外圈的牌邊線。 */
const SOURCE_BODY = { left: 27, top: 27, right: 333, bottom: 513 };
/** 原圖人物框的框線位置。 */
const SOURCE_FRAME = { left: 29.5, top: 29.5, right: 330.5, bottom: 510.5 };

/** 主圖縮放：人物框寬 68%，與實體參考牌相同。 */
export const BODY_SCALE = 510 / (SOURCE_FRAME.right - SOURCE_FRAME.left);
/** 角標縮放，以及在牌面上的位置：數字中心 x 與數字上緣 y。 */
export const INDEX_SCALE = 1.944;
export const INDEX_X = 57;
export const INDEX_TOP = 35;
const SOURCE_INDEX_X = 30;
const SOURCE_GLYPH = { top: 30, height: 50, queenHeight: 55 };
const SOURCE_SUIT = { top: 90, bottom: 135, half: 15 };

/** 角標數字的高度。Q 有往下的尾巴，比較高。 */
export function glyphHeight(rank: Rank): number {
  return (rank === 12 ? SOURCE_GLYPH.queenHeight : SOURCE_GLYPH.height) * INDEX_SCALE;
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** 原圖中數字的左右邊緣。10 有兩個字，A 也略寬。 */
const SOURCE_NUMBER_X = { usual: [20, 40], ace: [18.5, 41.5], ten: [10, 45] } as const;

/** 左上角數字在牌面上的範圍。 */
export function indexNumberBox(rank: Rank): Box {
  const [from, to] = SOURCE_NUMBER_X[rank === 14 ? 'ace' : rank === 10 ? 'ten' : 'usual'];
  const x = (value: number) => INDEX_X + (value - SOURCE_INDEX_X) * INDEX_SCALE;
  return { left: x(from), right: x(to), top: INDEX_TOP, bottom: INDEX_TOP + glyphHeight(rank) };
}

/** 數字下方小花色在牌面上的範圍。 */
export function indexSuitBox(): Box {
  const y = (value: number) => INDEX_TOP + (value - SOURCE_GLYPH.top) * INDEX_SCALE;
  const half = SOURCE_SUIT.half * INDEX_SCALE;
  return { left: INDEX_X - half, right: INDEX_X + half, top: y(SOURCE_SUIT.top), bottom: y(SOURCE_SUIT.bottom) };
}

/** 咪牌時蓋住角標小花色的範圍：避開上方的數字、牌邊與人物框。 */
export const INDEX_SUIT_COVER: Box = { left: 6, right: 110, top: 146, bottom: 248 };

/** 牌中央花色或人物框最高、最左會到哪裡；咪牌時不能從這裡露餡。 */
export const BODY_TOP = FACE_HEIGHT / 2 + (SOURCE_FRAME.top - SOURCE_HEIGHT / 2) * BODY_SCALE;
export const BODY_LEFT = FACE_WIDTH / 2 + (SOURCE_FRAME.left - SOURCE_WIDTH / 2) * BODY_SCALE;

const RANK_NAME: Partial<Record<Rank, string>> = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' };
const SUIT_NAME: Record<Suit, string> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };

export function cardFaceFile(card: Card): string {
  return `English_pattern_${RANK_NAME[card.rank] ?? card.rank}_of_${SUIT_NAME[card.suit]}.svg`;
}

/** 原檔用的是亮黃、粉紅、淺藍，換成實體牌的金、紅、深藍。 */
function printColor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) > 0x7f) as [boolean, boolean, boolean];
  if (r && g) {
    return b ? PAPER : GOLD;
  }
  if (r) {
    return CARD_RED;
  }
  return b ? NAVY : CARD_BLACK;
}

/** 換色，並補上 viewBox 與較大的尺寸：有些瀏覽器會先依原尺寸點陣化，放大就糊了。 */
export function prepareCardSvg(source: string): string {
  return source
    .replace(/#[0-9a-f]{6}\b/gi, printColor)
    .replace(/<svg\b[^>]*>/, (tag) =>
      tag
        .replace(/\swidth="[^"]*"/, ` width="${SOURCE_WIDTH * 3}"`)
        .replace(/\sheight="[^"]*"/, ` height="${SOURCE_HEIGHT * 3}" viewBox="0 0 ${SOURCE_WIDTH} ${SOURCE_HEIGHT}" fill="${CARD_BLACK}"`),
    );
}

const faces = new Map<string, HTMLImageElement>();

/** 開局前載入全部牌面。任何一張失敗就丟出錯誤，不讓牌局出現空白牌。 */
export async function loadCardFaces(cards: readonly Card[], base = 'cards/'): Promise<void> {
  await Promise.all(
    cards.map(async (card) => {
      const file = cardFaceFile(card);
      if (!faces.has(file)) {
        faces.set(file, await loadFace(base + file));
      }
    }),
  );
}

async function loadFace(url: string): Promise<HTMLImageElement> {
  const response = await fetch(url).catch(() => fetch(url));
  if (!response.ok) {
    throw new Error(`牌面載入失敗：${url}（${response.status}）`);
  }
  const blob = new Blob([prepareCardSvg(await response.text())], { type: 'image/svg+xml' });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** 畫一張牌的正面，座標為 750×1050。底色與牌邊由呼叫端處理。 */
export function drawFace(ctx: Ctx, card: Card): void {
  const image = faces.get(cardFaceFile(card));
  if (!image) {
    throw new Error(`牌面還沒載入：${cardFaceFile(card)}`);
  }
  if (card.rank === 14 && card.suit === 's') {
    drawAceOfSpades(ctx);
  } else {
    drawBody(ctx, image);
  }
  if (card.rank > 10 && card.rank < 14) {
    drawFrame(ctx);
  }
  drawIndex(ctx, image);
  ctx.save();
  ctx.translate(FACE_WIDTH, FACE_HEIGHT);
  ctx.rotate(Math.PI);
  drawIndex(ctx, image);
  ctx.restore();
}

/** 中間的花色或人物，等比縮放置中，並挖掉兩個角標。 */
function drawBody(ctx: Ctx, image: HTMLImageElement): void {
  const { left, top, right, bottom } = SOURCE_BODY;
  const inner = SOURCE_INDEX;
  ctx.save();
  ctx.translate(FACE_WIDTH / 2, FACE_HEIGHT / 2);
  ctx.scale(BODY_SCALE, BODY_SCALE);
  ctx.translate(-SOURCE_WIDTH / 2, -SOURCE_HEIGHT / 2);
  ctx.beginPath();
  ctx.moveTo(inner.right, top);
  ctx.lineTo(right, top);
  ctx.lineTo(right, SOURCE_HEIGHT - inner.bottom);
  ctx.lineTo(SOURCE_WIDTH - inner.right, SOURCE_HEIGHT - inner.bottom);
  ctx.lineTo(SOURCE_WIDTH - inner.right, bottom);
  ctx.lineTo(left, bottom);
  ctx.lineTo(left, inner.bottom);
  ctx.lineTo(inner.right, inner.bottom);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(image, 0, 0, SOURCE_WIDTH, SOURCE_HEIGHT);
  ctx.restore();
}

/** 原圖的框線在角標處斷開，角標移走後補成完整的框。 */
function drawFrame(ctx: Ctx): void {
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 3.6;
  ctx.strokeRect(BODY_LEFT, BODY_TOP, FACE_WIDTH - BODY_LEFT * 2, FACE_HEIGHT - BODY_TOP * 2);
}

function drawIndex(ctx: Ctx, image: HTMLImageElement): void {
  const { left, top, right, bottom } = SOURCE_INDEX;
  ctx.save();
  ctx.translate(INDEX_X, INDEX_TOP);
  ctx.scale(INDEX_SCALE, INDEX_SCALE);
  ctx.translate(-SOURCE_INDEX_X, -SOURCE_GLYPH.top);
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.drawImage(image, 0, 0, SOURCE_WIDTH, SOURCE_HEIGHT);
  ctx.restore();
}
