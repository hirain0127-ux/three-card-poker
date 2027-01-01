/**
 * 52 張牌面。數字、花色與排列照實體牌的量測數據畫（cardLayout.ts），
 * 只有 J、Q、K 的人物圖用 public/cards/ 的 CC0 SVG。
 * 不依賴 Phaser，其他撲克遊戲可以連同 public/cards/ 一起複製使用（清單見 README）。
 */
import type { Card, Rank, Suit } from '../../rules/cards';
import { COURT_SVG_URLS } from '../../../casino-integration/pokerOriginal/cardAssets';
import { drawAceOfSpades } from './aceOfSpades';
import {
  COURT_FRAME,
  COURT_FRAME_LINE,
  COURT_SUIT,
  FACE_HEIGHT,
  FACE_WIDTH,
  INDEX_GLYPHS,
  PIPS,
  PIP_SIZE,
  indexGlyphShift,
  indexSuitBox,
} from './cardLayout';
import { CARD_BLACK, CARD_RED, GOLD, NAVY, PAPER, drawSuitSized, pathOf, type Ctx } from './pen';

export { FACE_HEIGHT, FACE_WIDTH } from './cardLayout';

/** 牌緣畫在圖內多少，外圍這一圈是透明的。 */
export const EDGE_INSET = 1.5;

/** 原始 SVG 的尺寸，比例是 2:3，所以要等比縮放再置入，不能直接拉滿。 */
export const SOURCE_WIDTH = 360;
export const SOURCE_HEIGHT = 540;

/** 原圖中左上角標（數字加小花色）的範圍，右下角標是它轉 180 度；不畫。 */
const SOURCE_INDEX = { right: 52, bottom: 143 };
/** 原圖人物框的上下框線位置。 */
const SOURCE_FRAME = { top: 29.5, bottom: 510.5 };
/** 主圖等比縮放，讓人物框的高度跟實體牌一樣；左右多出來的一點由框線裁掉。 */
const BODY_SCALE = (COURT_FRAME.bottom - COURT_FRAME.top) / (SOURCE_FRAME.bottom - SOURCE_FRAME.top);

const COURT_NAME: Partial<Record<Rank, string>> = { 11: 'jack', 12: 'queen', 13: 'king' };
const SUIT_NAME: Record<Suit, string> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };

/** 人頭牌的 SVG 檔名；其他牌不需要圖檔，回傳 null。 */
export function cardFaceFile(card: Card): string | null {
  const name = COURT_NAME[card.rank];
  return name ? `English_pattern_${name}_of_${SUIT_NAME[card.suit]}.svg` : null;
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

/** 原檔最後四條路徑是角落的大小花色，拿掉後改畫成實體牌的大小與位置。 */
export function withoutCornerSuits(source: string): string {
  const paths = [...source.matchAll(/<path\b[^>]*>/g)].slice(-4);
  return paths.reduceRight((svg, { 0: tag, index }) => svg.slice(0, index) + svg.slice(index + tag.length), source);
}

/** 換色，並補上 viewBox 與較大的尺寸：有些瀏覽器會先依原尺寸點陣化，放大就糊了。 */
export function prepareCardSvg(source: string): string {
  return withoutCornerSuits(source)
    .replace(/#[0-9a-f]{6}\b/gi, printColor)
    .replace(/<svg\b[^>]*>/, (tag) =>
      tag
        // 2x raster (was 3x): twelve court images stay decoded for
        // the whole session in each table; 720x1080 still covers
        // the large-card draw, at under half the memory.
        .replace(/\swidth="[^"]*"/, ` width="${SOURCE_WIDTH * 2}"`)
        .replace(/\sheight="[^"]*"/, ` height="${SOURCE_HEIGHT * 2}" viewBox="0 0 ${SOURCE_WIDTH} ${SOURCE_HEIGHT}" fill="${CARD_BLACK}"`),
    );
}

const faces = new Map<string, HTMLImageElement>();

/** 開局前載入人頭牌。任何一張失敗就丟出錯誤，不讓牌局出現空白牌。 */
export async function loadCardFaces(cards: readonly Card[]): Promise<void> {
  await Promise.all(
    cards.map(async (card) => {
      const file = cardFaceFile(card);
      if (file && !faces.has(file)) {
        const url = COURT_SVG_URLS[file];
        if (!url) {
          throw new Error(`牌面載入失敗：${file}`);
        }
        faces.set(file, await loadFace(url));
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
  const color = card.suit === 'h' || card.suit === 'd' ? CARD_RED : CARD_BLACK;
  const file = cardFaceFile(card);
  if (file) {
    const image = faces.get(file);
    if (!image) {
      throw new Error(`牌面還沒載入：${file}`);
    }
    drawCourt(ctx, image, card.suit, color);
  } else if (card.rank === 14 && card.suit === 's') {
    drawAceOfSpades(ctx);
  } else {
    drawPips(ctx, card, color);
  }
  bothEnds(ctx, () => drawIndex(ctx, card, color));
}

/** 左上畫一次，轉 180 度在右下再畫一次。 */
function bothEnds(ctx: Ctx, draw: () => void): void {
  draw();
  ctx.save();
  ctx.translate(FACE_WIDTH, FACE_HEIGHT);
  ctx.rotate(Math.PI);
  draw();
  ctx.restore();
}

function drawPips(ctx: Ctx, { rank, suit }: Card, color: string): void {
  const { width, height } = PIP_SIZE[suit];
  (PIPS[rank] ?? []).forEach(({ x, y, down, widthScale }) =>
    drawSuitSized(ctx, suit, x, y, { width: width * widthScale, height }, color, down),
  );
}

function drawCourt(ctx: Ctx, image: HTMLImageElement, suit: Suit, color: string): void {
  const { left, top, right, bottom } = COURT_FRAME;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.translate(FACE_WIDTH / 2, FACE_HEIGHT / 2);
  ctx.scale(BODY_SCALE, BODY_SCALE);
  ctx.translate(-SOURCE_WIDTH / 2, -SOURCE_HEIGHT / 2);
  // 挖掉原圖的兩個角標
  const inner = SOURCE_INDEX;
  ctx.beginPath();
  ctx.moveTo(inner.right, 0);
  ctx.lineTo(SOURCE_WIDTH, 0);
  ctx.lineTo(SOURCE_WIDTH, SOURCE_HEIGHT - inner.bottom);
  ctx.lineTo(SOURCE_WIDTH - inner.right, SOURCE_HEIGHT - inner.bottom);
  ctx.lineTo(SOURCE_WIDTH - inner.right, SOURCE_HEIGHT);
  ctx.lineTo(0, SOURCE_HEIGHT);
  ctx.lineTo(0, inner.bottom);
  ctx.lineTo(inner.right, inner.bottom);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(image, 0, 0, SOURCE_WIDTH, SOURCE_HEIGHT);
  ctx.restore();

  const mark = COURT_SUIT[suit];
  bothEnds(ctx, () => drawSuitSized(ctx, suit, mark.x, mark.y, mark, color));
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = COURT_FRAME_LINE;
  ctx.strokeRect(left, top, right - left, bottom - top);
}

function drawIndex(ctx: Ctx, { rank, suit }: Card, color: string): void {
  const { fill, strokes = [] } = INDEX_GLYPHS[rank];
  const shift = indexGlyphShift(rank);
  ctx.save();
  ctx.translate(shift.x, shift.y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  if (fill) {
    ctx.fill(pathOf(fill), 'evenodd');
  }
  strokes.forEach(({ d, width }) => {
    ctx.lineWidth = width;
    ctx.stroke(pathOf(d));
  });
  ctx.restore();
  const { left, right, top, bottom } = indexSuitBox(suit);
  drawSuitSized(ctx, suit, (left + right) / 2, (top + bottom) / 2, { width: right - left, height: bottom - top }, color);
}
