/**
 * 遊戲用的黑桃 A：HB 字樣印在大黑桃下方（決策者 2027-01-01 20:44）。邊咪從牌頂露出，印在上面會太早認出來。
 * 原本的圖樣 aceOfSpades.ts 保留不動：這裡沿用它，只是不畫上面那塊，再用同樣的字畫到花環下面。
 */
import { drawAceOfSpades } from './aceOfSpades';
import { FACE_HEIGHT, FACE_WIDTH } from './cardLayout';
import { CARD_BLACK, type Ctx } from './pen';

const CENTER_X = 372;
/** 原本的 HB 到 168 為止，花環從 185 開始；從中間切，兩邊都不會碰到。 */
const ART_TOP = 176;
/** 花環下緣在 819，字跟花環的距離和原本一樣是 17。 */
const HB_Y = 883;

export function drawSpadeAHbLow(ctx: Ctx): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ART_TOP, FACE_WIDTH, FACE_HEIGHT - ART_TOP);
  ctx.clip();
  drawAceOfSpades(ctx);
  ctx.restore();
  ctx.fillStyle = CARD_BLACK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 96px Rye, Georgia, serif';
  ctx.fillText('HB', CENTER_X, HB_Y);
}
