import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import type { CardBackColor } from '../game/cardBack';
import type { Card } from '../rules/cards';
import { CARD_ASPECT, ensureLargeBackTexture, ensureLargeCardTexture } from './cards';
import { addLabel } from './widgets';

/** 正在翻的那張牌。 */
const BIG_WIDTH = 420;
const BIG_HEIGHT = BIG_WIDTH / CARD_ASPECT;
/** 上方一排，等著翻與翻完的牌。 */
const ROW_WIDTH = 210;
const ROW_GAP = 16;
const ROW_SCALE = ROW_WIDTH / BIG_WIDTH;
const ROW_HEIGHT = BIG_HEIGHT * ROW_SCALE;

const TOP = (GAME_HEIGHT - (60 + ROW_HEIGHT + 34 + BIG_HEIGHT)) / 2;
const TITLE_Y = TOP + 20;
const ROW_Y = TOP + 60 + ROW_HEIGHT / 2;
const BIG_Y = TOP + 60 + ROW_HEIGHT + 34 + BIG_HEIGHT / 2;

const RISE_MS = 340;
const LIFT_MS = 260;
const FLIP_HALF_MS = 170;
const HOLD_MS = 520;
const RETURN_MS = 380;

export interface RevealRequest {
  title: string;
  cards: readonly Card[];
  back: CardBackColor;
  /** 每張牌在牌桌上的中心與寬度，順序與 cards 相同。 */
  table: ReadonlyArray<{ x: number; y: number }>;
  tableWidth: number;
  onDone: () => void;
}

/** 荷官開牌：牌浮到最上層放大，從右到左一張一張翻開，翻完放回桌面。 */
export class RevealView {
  private readonly dim: Phaser.GameObjects.Rectangle;
  private readonly title: Phaser.GameObjects.Text;
  private readonly root: Phaser.GameObjects.Container;
  private cards: Phaser.GameObjects.Container[] = [];
  /** 中途重置時，舊的動畫步驟要失效。 */
  private run = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.dim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0a0405, 0.88)
      .setInteractive();
    this.title = addLabel(scene, GAME_WIDTH / 2, TITLE_Y, '', 34, '#f4d27a');
    this.root = scene.add.container(0, 0, [this.dim, this.title]).setDepth(45).setVisible(false);
  }

  get visible(): boolean {
    return this.root.visible;
  }

  hide(): void {
    this.run += 1;
    this.scene.tweens.killTweensOf([this.dim, this.title, ...this.cards]);
    this.cards.forEach((card) => card.destroy());
    this.cards = [];
    this.root.setVisible(false);
  }

  async open(request: RevealRequest): Promise<void> {
    this.hide();
    const run = this.run;
    const { cards, table, tableWidth } = request;
    const tableScale = tableWidth / BIG_WIDTH;
    const backKey = ensureLargeBackTexture(this.scene, request.back);
    this.cards = cards.map((_, index) => {
      const image = this.scene.add.image(0, 0, backKey).setDisplaySize(BIG_WIDTH, BIG_HEIGHT);
      return this.scene.add.container(table[index]!.x, table[index]!.y, [image]).setScale(tableScale);
    });
    this.root.add(this.cards);
    this.title.setText(request.title).setAlpha(0);
    this.dim.setAlpha(0);
    this.root.setVisible(true);

    const total = cards.length * ROW_WIDTH + (cards.length - 1) * ROW_GAP;
    const rowX = (index: number) => (GAME_WIDTH - total) / 2 + ROW_WIDTH / 2 + index * (ROW_WIDTH + ROW_GAP);
    const toRow = (index: number, duration: number) =>
      this.tween(this.cards[index]!, { x: rowX(index), y: ROW_Y, scaleX: ROW_SCALE, scaleY: ROW_SCALE }, duration);

    void this.tween(this.dim, { alpha: 1 }, RISE_MS);
    void this.tween(this.title, { alpha: 1 }, RISE_MS);
    await Promise.all(cards.map((_, index) => toRow(index, RISE_MS)));

    for (let index = cards.length - 1; index >= 0; index -= 1) {
      if (run !== this.run) {
        return;
      }
      const view = this.cards[index]!;
      this.root.bringToTop(view);
      const faceKey = ensureLargeCardTexture(this.scene, cards[index]!);
      await this.tween(view, { x: GAME_WIDTH / 2, y: BIG_Y, scaleX: 1, scaleY: 1 }, LIFT_MS);
      if (run !== this.run) {
        return;
      }
      await this.tween(view, { scaleX: 0.02 }, FLIP_HALF_MS, 'Sine.easeIn');
      if (run !== this.run) {
        return;
      }
      (view.list[0] as Phaser.GameObjects.Image).setTexture(faceKey).setDisplaySize(BIG_WIDTH, BIG_HEIGHT);
      await this.tween(view, { scaleX: 1 }, FLIP_HALF_MS, 'Sine.easeOut');
      await this.wait(HOLD_MS);
      if (run !== this.run) {
        return;
      }
      // 翻好的牌回到上排，同時拿起下一張
      const settled = toRow(index, LIFT_MS);
      if (index === 0) {
        await settled;
        await this.wait(HOLD_MS);
      }
    }
    if (run !== this.run) {
      return;
    }
    void this.tween(this.dim, { alpha: 0 }, RETURN_MS);
    void this.tween(this.title, { alpha: 0 }, RETURN_MS);
    await Promise.all(
      this.cards.map((view, index) =>
        this.tween(view, { ...table[index]!, scaleX: tableScale, scaleY: tableScale }, RETURN_MS),
      ),
    );
    if (run !== this.run) {
      return;
    }
    request.onDone();
    this.hide();
  }

  private tween(target: object, props: object, duration: number, ease = 'Cubic.easeInOut'): Promise<void> {
    return new Promise((resolve) => {
      this.scene.tweens.add({ targets: target, ...props, duration, ease, onComplete: () => resolve() });
    });
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.scene.time.delayedCall(ms, () => resolve());
    });
  }
}
