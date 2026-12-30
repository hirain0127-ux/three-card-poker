import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, MAX_GAME_HEIGHT } from '../config/game';
import type { CardBackColor } from '../game/cardBack';
import type { Card } from '../rules/cards';
import { CARD_ASPECT, ensureLargeBackTexture, ensureLargeCardTexture } from './cards';
import type { JackpotShow } from './jackpotShow';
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

/** JP 開完後，玩家三張底牌排在兩張 JP 牌的下方。 */
const HAND_LABEL_Y = ROW_Y + ROW_HEIGHT / 2 + 32;
const HAND_Y = HAND_LABEL_Y + 28 + ROW_HEIGHT / 2;
const HAND_TEXT_Y = HAND_Y + ROW_HEIGHT / 2 + 48;
/** 標示與 Ultimate Texas Hold'em 的玩家成局牌相同：藍框，沒用到的牌變暗。 */
const MARK = { color: 0x8fdcff, width: 5, shade: 0.5 };

const RISE_MS = 340;
const LIFT_MS = 260;
const FLIP_HALF_MS = 170;
const HOLD_MS = 520;
const RETURN_MS = 380;
/** 五張同時亮著，短暫停一下讓人看到牌型，就接結算面板（決策者 2026-12-30 09:06）。 */
export const HAND_HOLD_MS = 800;

export interface RevealRequest {
  title: string;
  cards: readonly Card[];
  back: CardBackColor;
  /** 每張牌在牌桌上的中心與寬度，順序與 cards 相同。 */
  table: ReadonlyArray<{ x: number; y: number }>;
  tableWidth: number;
  /** 牌已經在桌上翻開，浮起來後不再逐張翻。 */
  faceUp?: boolean;
  /** 翻完後把玩家的底牌拉上來排在下方一起看。 */
  hand?: {
    cards: readonly Card[];
    table: ReadonlyArray<{ x: number; y: number }>;
    tableWidth: number;
    show: JackpotShow;
    onLift: () => void;
  };
  onDone: () => void;
}

/** 一排 count 張牌裡第 index 張的位置與大小。 */
function inRow(index: number, count: number, y: number) {
  const x = GAME_WIDTH / 2 + (index - (count - 1) / 2) * (ROW_WIDTH + ROW_GAP);
  return { x, y, scaleX: ROW_SCALE, scaleY: ROW_SCALE };
}

type HandRequest = RevealRequest & { hand: NonNullable<RevealRequest['hand']> };

const hasHand = (request: RevealRequest): request is HandRequest => request.hand !== undefined;

/** 荷官開牌：牌浮到最上層放大，從右到左一張一張翻開，翻完放回桌面。 */
export class RevealView {
  private readonly dim: Phaser.GameObjects.Rectangle;
  private readonly title: Phaser.GameObjects.Text;
  private readonly root: Phaser.GameObjects.Container;
  private cards: Phaser.GameObjects.Container[] = [];
  private labels: Phaser.GameObjects.Text[] = [];
  /** 中途重置或跳過時，舊的動畫步驟要失效。 */
  private run = 0;
  /** JP 開牌、五張還沒排好前，點一下可以直接看結果（決策者 2026-12-30 16:28）。 */
  private skippable: HandRequest | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.dim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, MAX_GAME_HEIGHT, 0x0a0405, 0.88)
      .setInteractive();
    // 遮罩蓋住整個畫面，點擊到這裡為止，不會碰到下面的注區與按鈕
    this.dim.on('pointerdown', (_pointer: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      this.skip();
    });
    this.title = addLabel(scene, GAME_WIDTH / 2, TITLE_Y, '', 34, '#f4d27a');
    this.root = scene.add.container(0, 0, [this.dim, this.title]).setDepth(45).setVisible(false);
  }

  get visible(): boolean {
    return this.root.visible;
  }

  hide(): void {
    this.run += 1;
    this.skippable = null;
    this.scene.tweens.killTweensOf([this.dim, this.title, ...this.cards, ...this.labels]);
    [...this.cards, ...this.labels].forEach((item) => item.destroy());
    this.cards = [];
    this.labels = [];
    this.root.setVisible(false);
  }

  async open(request: RevealRequest): Promise<void> {
    this.hide();
    const run = this.run;
    const { cards, table, tableWidth } = request;
    const tableScale = tableWidth / BIG_WIDTH;
    this.cards = cards.map((card, index) =>
      this.addCard(
        request.faceUp ? ensureLargeCardTexture(this.scene, card) : ensureLargeBackTexture(this.scene, request.back),
        table[index]!,
        tableScale,
      ),
    );
    this.root.add(this.cards);
    this.title.setText(request.title).setAlpha(0);
    // 完全透明的物件收不到點擊，所以從幾乎看不見開始
    this.dim.setAlpha(0.01);
    this.root.setVisible(true);
    if (hasHand(request)) {
      this.skippable = request;
    }

    const toRow = (index: number, duration: number) =>
      this.tween(this.cards[index]!, inRow(index, cards.length, ROW_Y), duration);

    void this.tween(this.dim, { alpha: 1 }, RISE_MS);
    void this.tween(this.title, { alpha: 1 }, RISE_MS);
    await Promise.all(cards.map((_, index) => toRow(index, RISE_MS)));

    for (let index = request.faceUp ? -1 : cards.length - 1; index >= 0; index -= 1) {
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
      this.setFace(view, faceKey);
      await this.tween(view, { scaleX: 1 }, FLIP_HALF_MS, 'Sine.easeOut');
      await this.wait(HOLD_MS);
      if (run !== this.run) {
        return;
      }
      // 翻好的牌回到上排，同時拿起下一張
      const settled = toRow(index, LIFT_MS);
      if (index === 0) {
        await settled;
        if (!request.hand) {
          await this.wait(HOLD_MS);
        }
      }
    }
    if (run !== this.run) {
      return;
    }
    if (hasHand(request)) {
      await Promise.all(
        this.liftHand(request).map((view, index) =>
          this.tween(view, inRow(index, request.hand.cards.length, HAND_Y), RETURN_MS),
        ),
      );
      if (run !== this.run) {
        return;
      }
      this.showResult(request);
      await this.wait(HAND_HOLD_MS);
      if (run !== this.run) {
        return;
      }
    }
    await this.putBack(request, run);
  }

  /** 停掉剩下的開牌動畫，直接擺成五張一起亮著的樣子，之後照常停留再放回桌面。 */
  private skip(): void {
    const request = this.skippable;
    if (!request) {
      return;
    }
    this.run += 1;
    const { run } = this;
    this.scene.tweens.killTweensOf([this.dim, this.title, ...this.cards]);
    this.dim.setAlpha(1);
    this.title.setAlpha(1);
    const { cards, hand } = request;
    if (this.cards.length === cards.length) {
      this.liftHand(request);
    }
    [...cards, ...hand.cards].forEach((card, index) => {
      const view = this.cards[index]!;
      const { x, y } =
        index < cards.length ? inRow(index, cards.length, ROW_Y) : inRow(index - cards.length, hand.cards.length, HAND_Y);
      view.setPosition(x, y).setScale(ROW_SCALE);
      this.setFace(view, ensureLargeCardTexture(this.scene, card));
    });
    this.showResult(request);
    void this.wait(HAND_HOLD_MS).then(() => (run === this.run ? this.putBack(request, run) : undefined));
  }

  /** 牌放回桌面，全部到位後才結束。 */
  private async putBack(request: RevealRequest, run: number): Promise<void> {
    const { table } = request;
    const tableScale = request.tableWidth / BIG_WIDTH;
    void this.tween(this.dim, { alpha: 0 }, RETURN_MS);
    void this.tween(this.title, { alpha: 0 }, RETURN_MS);
    this.labels.forEach((label) => void this.tween(label, { alpha: 0 }, RETURN_MS));
    const home = [
      ...table.map((spot) => ({ ...spot, scale: tableScale })),
      ...(request.hand?.table ?? []).map((spot) => ({ ...spot, scale: request.hand!.tableWidth / BIG_WIDTH })),
    ];
    await Promise.all(
      this.cards.map((view, index) => {
        const { x, y, scale } = home[index]!;
        return this.tween(view, { x, y, scaleX: scale, scaleY: scale }, RETURN_MS);
      }),
    );
    if (run !== this.run) {
      return;
    }
    request.onDone();
    this.hide();
  }

  /** 把玩家三張底牌從桌上拿到同一層，還在原位。 */
  private liftHand({ hand }: HandRequest): Phaser.GameObjects.Container[] {
    const lifted = hand.cards.map((card, index) =>
      this.addCard(ensureLargeCardTexture(this.scene, card), hand.table[index]!, hand.tableWidth / BIG_WIDTH),
    );
    this.cards.push(...lifted);
    this.root.add(lifted);
    hand.onLift();
    return lifted;
  }

  /** 五張都排好了：寫上牌型，中獎時標出成牌的那幾張。 */
  private showResult({ hand: { show } }: HandRequest): void {
    this.skippable = null;
    this.labels = [
      addLabel(this.scene, GAME_WIDTH / 2, HAND_LABEL_Y, '玩家底牌', 24, '#d9cdb4'),
      addLabel(this.scene, GAME_WIDTH / 2, HAND_TEXT_Y, show.text, 38, show.won ? '#ffe082' : '#f7f1de'),
    ];
    this.root.add(this.labels);
    if (show.won) {
      this.cards.forEach((view, index) => view.add(this.markFor(show.used[index]!)));
    }
  }

  private setFace(view: Phaser.GameObjects.Container, key: string): void {
    (view.list[0] as Phaser.GameObjects.Image).setTexture(key).setDisplaySize(BIG_WIDTH, BIG_HEIGHT);
  }

  private addCard(texture: string, at: { x: number; y: number }, scale: number): Phaser.GameObjects.Container {
    const image = this.scene.add.image(0, 0, texture).setDisplaySize(BIG_WIDTH, BIG_HEIGHT);
    return this.scene.add.container(at.x, at.y, [image]).setScale(scale);
  }

  private markFor(used: boolean): Phaser.GameObjects.Graphics {
    const mark = this.scene.add.graphics();
    const box = [-BIG_WIDTH / 2, -BIG_HEIGHT / 2, BIG_WIDTH, BIG_HEIGHT, BIG_WIDTH * 0.05] as const;
    return used
      ? mark.lineStyle(MARK.width / ROW_SCALE, MARK.color, 1).strokeRoundedRect(...box)
      : mark.fillStyle(0x000000, MARK.shade).fillRoundedRect(...box);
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
