import type Phaser from 'phaser';
import { formatAmount } from '../config/game';
import { SHARED_BALANCE } from './sharedLayout';
import { SERIF_FONT } from './widgets';

/** 標題與數字並排置中：各自的中心 x，太寬時一起縮小。 */
export function balanceRow(labelWidth: number, amountWidth: number): { scale: number; labelX: number; amountX: number } {
  const { gap, maxTextW } = SHARED_BALANCE;
  const total = labelWidth + gap + amountWidth;
  const scale = Math.min(1, maxTextW / total);
  return { scale, labelX: ((labelWidth - total) / 2) * scale, amountX: ((total - amountWidth) / 2) * scale };
}

export interface BalanceView {
  container: Phaser.GameObjects.Container;
  setAmount(amount: number): void;
}

/** 剩餘籌碼的底框、標題與數字。 */
export function addBalance(scene: Phaser.Scene, stageHeight: number): BalanceView {
  const b = SHARED_BALANCE;
  const frame = scene.add.graphics();
  frame.fillStyle(b.fill, b.fillAlpha).fillRoundedRect(-b.w / 2, -b.h / 2, b.w, b.h, b.radius);
  frame.lineStyle(b.strokeWidth, b.stroke, 1).strokeRoundedRect(-b.w / 2, -b.h / 2, b.w, b.h, b.radius);
  const text = (value: string, size: number): Phaser.GameObjects.Text =>
    scene.add
      .text(0, 0, value, { fontFamily: SERIF_FONT, fontSize: `${size}px`, fontStyle: 'bold', color: b.color })
      .setOrigin(0.5);
  const label = text(b.label, b.labelSize);
  const amount = text('', b.amountSize);
  return {
    container: scene.add.container(b.x, stageHeight - b.fromBottom, [frame, label, amount]),
    setAmount(value) {
      amount.setText(formatAmount(value));
      const row = balanceRow(label.width, amount.width);
      label.setScale(row.scale).setX(row.labelX);
      amount.setScale(row.scale).setX(row.amountX);
    },
  };
}
