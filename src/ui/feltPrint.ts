import Phaser from 'phaser';
import { CASINO_FONT } from '../config/game';
import { layoutSmileArc } from './smileArc';

/** 絲印在絨布上的小字：金色、半透明，可稍微斜放。 */
export function addFeltPrint(
  scene: Phaser.Scene,
  x: number,
  y: number,
  lines: readonly string[],
  angle = -8,
  align: 'left' | 'right' | 'center' = 'left',
): Phaser.GameObjects.Text {
  const originX = align === 'right' ? 1 : align === 'center' ? 0.5 : 0;
  return scene.add
    .text(x, y, lines.join('\n'), {
      fontFamily: CASINO_FONT,
      fontSize: '9px',
      color: '#f7f4ee',
      align,
      lineSpacing: 1,
    })
    .setOrigin(originX, 0.5)
    .setAlpha(0.34)
    .setAngle(angle);
}

/** 沿微笑弧排列、可正常閱讀的桌布字。 */
export function addArcPrint(
  scene: Phaser.Scene,
  text: string,
  cx: number,
  endY: number,
  width: number,
  halfSpanDeg?: number,
): Phaser.GameObjects.Container {
  const container = scene.add.container(0, 0);
  layoutSmileArc(text, cx, endY, width, halfSpanDeg).forEach((glyph) => {
    if (glyph.char === ' ') {
      return;
    }
    const label = scene.add
      .text(glyph.x, glyph.y, glyph.char, {
        fontFamily: CASINO_FONT,
        fontSize: '15px',
        color: '#f7f4ee',
      })
      .setOrigin(0.5)
      .setAlpha(0.86)
      .setAngle(glyph.angle);
    container.add(label);
  });
  return container;
}
