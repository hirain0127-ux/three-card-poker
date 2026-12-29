import Phaser from 'phaser';
import { cardBackPalette, cardBackTextureKey, CARD_BACK_WHITE, type CardBackColor } from '../game/cardBack';
import { RANKS, SUITS, isRed, type Card, type Rank, type Suit } from '../rules/cards';
import { LAYOUT } from './tableLayout';
import { drawAceOfSpades } from './cardArt/aceOfSpades';
import { drawBackPattern } from './cardArt/back';
import { COURT_WIDTH } from './cardArt/courtParts';
import { drawCourt, type CourtRank } from './cardArt/courts';
import { drawGlyph } from './cardArt/glyphs';
import { CARD_BLACK, CARD_RED, PAPER, drawSuit, type Ctx } from './cardArt/pen';
import { pipLayout } from './cardArt/pips';

export { CARD_BLACK, CARD_RED } from './cardArt/pen';
export { INDEX_CORNER, pipLayout, type Pip } from './cardArt/pips';

/** 標準撲克牌寬:高 = 2.5:3.5。牌面一律以 750×1050 座標繪製，再依用途輸出。 */
export const CARD_ASPECT = 2.5 / 3.5;
export const CARD_UNITS_WIDTH = 750;
export const CARD_UNITS_HEIGHT = 1050;
/** 咪牌與放大檢視用。 */
export const CARD_TEX_WIDTH = 900;
export const CARD_TEX_HEIGHT = 1260;
/** 牌桌上的小牌用，接近實際顯示大小才不會有鋸齒。 */
export const CARD_SMALL_WIDTH = 360;
export const CARD_SMALL_HEIGHT = 504;
export const CARD_DISPLAY_HEIGHT = LAYOUT.cardHeight;
export const CARD_DISPLAY_WIDTH = CARD_DISPLAY_HEIGHT * CARD_ASPECT;

const CORNER_RADIUS = 34;
const INDEX_X = 57;
const INDEX_TOP = 42;
const INDEX_SUIT_Y = 200;
/** 人物框左上角與縮放，框寬約為牌寬的 68%。 */
const COURT_X = 120;
const COURT_Y = 117;

export function cardTextureKey(card: Card): string {
  return `card-${card.rank}${card.suit}`;
}

export function cardLargeTextureKey(card: Card): string {
  return `${cardTextureKey(card)}-large`;
}

export function ensureCardTextures(scene: Phaser.Scene): void {
  (['red', 'blue'] as CardBackColor[]).forEach((color) => {
    const key = cardBackTextureKey(color);
    if (!scene.textures.exists(key)) {
      scene.textures.addCanvas(key, shrink(drawCardBack(color)));
    }
  });
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const key = cardTextureKey({ rank, suit });
      if (!scene.textures.exists(key)) {
        scene.textures.addCanvas(key, shrink(drawCardFace(rank, suit)));
      }
    }
  }
}

/** 大圖只在要放大時才產生，避免 52 張高解析貼圖佔滿手機記憶體。 */
export function ensureLargeCardTexture(scene: Phaser.Scene, card: Card): string {
  const key = cardLargeTextureKey(card);
  if (!scene.textures.exists(key)) {
    scene.textures.addCanvas(key, drawCardFace(card.rank, card.suit));
  }
  return key;
}

export function ensureLargeBackTexture(scene: Phaser.Scene, color: CardBackColor): string {
  const key = `${cardBackTextureKey(color)}-large`;
  if (!scene.textures.exists(key)) {
    scene.textures.addCanvas(key, drawCardBack(color));
  }
  return key;
}

export function releaseLargeCardTextures(scene: Phaser.Scene, keep: readonly Card[] = []): void {
  const kept = new Set(keep.map(cardLargeTextureKey));
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      const key = cardLargeTextureKey({ rank, suit });
      if (!kept.has(key) && scene.textures.exists(key)) {
        scene.textures.remove(key);
      }
    }
  }
}

export function drawCardFace(rank: Rank, suit: Suit): HTMLCanvasElement {
  return drawCard((ctx) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, CARD_UNITS_WIDTH, CARD_UNITS_HEIGHT);
    const color = isRed(suit) ? CARD_RED : CARD_BLACK;
    drawIndex(ctx, rank, suit, color);
    ctx.save();
    ctx.translate(CARD_UNITS_WIDTH, CARD_UNITS_HEIGHT);
    ctx.rotate(Math.PI);
    drawIndex(ctx, rank, suit, color);
    ctx.restore();

    if (rank <= 10) {
      const size = rank <= 3 ? 172 : 158;
      for (const pip of pipLayout(rank)) {
        drawSuit(ctx, suit, pip.x * CARD_UNITS_WIDTH, pip.y * CARD_UNITS_HEIGHT, size, color, pip.invert ? 180 : 0);
      }
    } else if (rank === 14) {
      if (suit === 's') {
        drawAceOfSpades(ctx);
      } else {
        drawSuit(ctx, suit, CARD_UNITS_WIDTH / 2, CARD_UNITS_HEIGHT / 2, 195, color);
      }
    } else {
      const scale = (CARD_UNITS_WIDTH - COURT_X * 2) / COURT_WIDTH;
      ctx.save();
      ctx.translate(COURT_X, COURT_Y);
      ctx.scale(scale, scale);
      drawCourt(ctx, rank as CourtRank, suit, color);
      ctx.restore();
    }
  });
}

export function drawCardBack(color: CardBackColor = 'red'): HTMLCanvasElement {
  return drawCard((ctx) => {
    ctx.fillStyle = CARD_BACK_WHITE;
    ctx.fillRect(0, 0, CARD_UNITS_WIDTH, CARD_UNITS_HEIGHT);
    drawBackPattern(ctx, CARD_UNITS_WIDTH, CARD_UNITS_HEIGHT, cardBackPalette(color).fill);
  });
}

function drawIndex(ctx: Ctx, rank: Rank, suit: Suit, color: string): void {
  const x = rank === 10 ? INDEX_X + 5 : INDEX_X;
  drawGlyph(ctx, rank, x, INDEX_TOP, color);
  drawSuit(ctx, suit, x, INDEX_SUIT_Y, suit === 'c' || suit === 'h' ? 66 : 72, color);
}

function drawCard(paint: (ctx: Ctx) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_TEX_WIDTH;
  canvas.height = CARD_TEX_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }
  ctx.scale(CARD_TEX_WIDTH / CARD_UNITS_WIDTH, CARD_TEX_HEIGHT / CARD_UNITS_HEIGHT);
  const outline = new Path2D();
  outline.roundRect(1.5, 1.5, CARD_UNITS_WIDTH - 3, CARD_UNITS_HEIGHT - 3, CORNER_RADIUS);
  ctx.save();
  ctx.clip(outline);
  paint(ctx);
  ctx.restore();
  ctx.strokeStyle = 'rgba(70, 62, 54, 0.38)';
  ctx.lineWidth = 2.5;
  ctx.stroke(outline);
  return canvas;
}

/** 分段縮小，細線才不會斷裂。 */
function shrink(source: HTMLCanvasElement): HTMLCanvasElement {
  let current = source;
  while (current.width > CARD_SMALL_WIDTH) {
    const width = Math.max(CARD_SMALL_WIDTH, Math.round(current.width / 2));
    const next = document.createElement('canvas');
    next.width = width;
    next.height = Math.round(width / CARD_ASPECT);
    const ctx = next.getContext('2d');
    if (!ctx) {
      return current;
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(current, 0, 0, next.width, next.height);
    current = next;
  }
  return current;
}
