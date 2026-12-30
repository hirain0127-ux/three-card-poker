import type Phaser from 'phaser';
import type { ChipDenomination } from '../config/game';
import { breakdownAmount, chipTextureKey } from './chips';
import { SPOT_CHIP_SIZE } from './tableLayout';

/** 最多畫幾顆、每顆往上錯開多少；超過就看旁邊的數字。 */
const MAX_CHIPS = 6;
const CHIP_STEP = 8;

/**
 * 一個注區上的籌碼堆。記得上次畫的金額：金額沒變就完全不碰，
 * 變了也只換掉不一樣的那幾顆，留著的不重播（決策者 2026-12-30 18:25）。
 */
export class ChipStack {
  readonly view: Phaser.GameObjects.Container;
  private amount = 0;
  private chips: Array<{ value: ChipDenomination; image: Phaser.GameObjects.Image }> = [];

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
  ) {
    this.view = scene.add.container(x, y);
  }

  /** popIn：新增的籌碼要不要彈進來。 */
  show(amount: number, popIn = false): void {
    if (amount === this.amount) {
      return;
    }
    this.amount = amount;
    const spare = this.chips;
    let added = 0;
    this.chips = breakdownAmount(amount).slice(0, MAX_CHIPS).map((value, index) => {
      const y = -index * CHIP_STEP;
      const kept = spare.findIndex((chip) => chip.value === value);
      if (kept >= 0) {
        const [chip] = spare.splice(kept, 1);
        chip!.image.setY(y);
        return chip!;
      }
      const image = this.scene.add.image(0, y, chipTextureKey(value)).setDisplaySize(SPOT_CHIP_SIZE, SPOT_CHIP_SIZE);
      if (popIn) {
        this.popIn(image, added);
        added += 1;
      }
      return { value, image };
    });
    spare.forEach(({ image }) => {
      this.scene.tweens.killTweensOf(image);
      image.destroy();
    });
    // 大面額在下，順序可能變了，重新由下往上排
    this.view.removeAll(false);
    this.view.add(this.chips.map(({ image }) => image));
  }

  private popIn(image: Phaser.GameObjects.Image, order: number): void {
    const scale = SPOT_CHIP_SIZE / image.width;
    image.setScale(0.2).setAlpha(0);
    this.scene.tweens.add({ targets: image, scale, alpha: 1, duration: 240, delay: order * 40, ease: 'Back.Out' });
  }
}
