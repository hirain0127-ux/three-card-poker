import Phaser from 'phaser';
import type { ChipDenomination } from '../config/game';
import { breakdownAmount, chipTextureKey } from './chips';
import {
  PAYOUT_LIFT,
  PAYOUT_TEXT,
  PAYOUT_TIMING,
  PAYOUT_TOTAL,
  collectsChips,
  payoutChipSize,
  payoutItems,
  payoutPile,
  payoutPlaces,
  payoutSchedule,
  type PayoutItem,
} from './payout';
import type { SettledSpot, SettlementSummary } from './settlement';
import { SHARED_BALANCE, SHARED_SETTLE } from './sharedLayout';
import { LAYOUT, SPOT_CHIP_SIZE } from './tableLayout';
import { FONT_FAMILY } from '../config/game';
import { SERIF_FONT } from './widgets';

/** 底色，描在字外圍，壓在桌布或籌碼上都看得清楚。 */
const OUTLINE = '#1c0a0c';

/** 賭場式派彩：輸的籌碼收回莊家，贏的從莊家推到注區旁邊，並標出淨贏多少。 */
export class PayoutView {
  private readonly root: Phaser.GameObjects.Container;
  private readonly places = payoutPlaces(LAYOUT);
  private readonly parts: Phaser.GameObjects.GameObject[] = [];
  private readonly shown = new Set<SettledSpot>();
  private total?: Phaser.GameObjects.Container;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stageHeight: number,
    private readonly dealer: { x: number; y: number },
    private readonly stakes: Partial<Record<SettledSpot, Phaser.GameObjects.Container>>,
  ) {
    this.root = scene.add.container(0, 0).setDepth(8);
  }

  /** 已經派過的注不重來，所以 JP 開完只會多推 JP 那一份。 */
  show(summary: SettlementSummary): void {
    const items = payoutItems(summary).filter(({ spot }) => !this.shown.has(spot));
    items.forEach(({ spot }) => this.shown.add(spot));
    const { winAt, totalAt } = payoutSchedule(items);
    items.filter(collectsChips).forEach((item) => this.collect(item));
    items.filter(({ kind }) => kind === 'win').forEach((item, index) => this.push(item, winAt[index]!));
    items.filter(({ kind }) => kind === 'push').forEach((item) => this.label(item, 0));
    this.showTotal(summary, totalAt);
  }

  /** 立刻清桌，動畫跑到一半也一樣。 */
  clear(): void {
    this.scene.tweens.killTweensOf(this.parts);
    this.root.removeAll(true);
    this.parts.length = 0;
    this.shown.clear();
    this.total = undefined;
  }

  private add<T extends Phaser.GameObjects.GameObject>(part: T): T {
    this.root.add(part);
    this.parts.push(part);
    return part;
  }

  private pile(chips: readonly ChipDenomination[], size: number, lift: number): Phaser.GameObjects.Container {
    return this.add(
      this.scene.add.container(
        0,
        0,
        chips.map((chip, index) => this.scene.add.image(0, -index * lift, chipTextureKey(chip)).setDisplaySize(size, size)),
      ),
    );
  }

  private collect({ spot, net }: PayoutItem): void {
    const from = this.stakes[spot];
    if (!from) {
      return;
    }
    const pile = this.pile(breakdownAmount(-net).slice(0, 6), SPOT_CHIP_SIZE, 8).setPosition(from.x, from.y);
    this.scene.tweens.add({
      targets: pile,
      x: this.dealer.x,
      y: this.dealer.y,
      alpha: { value: 0, ease: 'Quad.easeIn' },
      duration: PAYOUT_TIMING.collect,
      ease: 'Cubic.easeIn',
      onComplete: () => pile.setVisible(false),
    });
  }

  private push(item: PayoutItem, delay: number): void {
    const { chip } = this.places[item.spot];
    const pile = this.pile(payoutPile(item.net), payoutChipSize(LAYOUT.radius), PAYOUT_LIFT);
    pile.setPosition(this.dealer.x, this.dealer.y).setAlpha(0);
    this.scene.tweens.add({
      targets: pile,
      ...chip,
      alpha: { value: 1, duration: 120 },
      delay,
      duration: PAYOUT_TIMING.push,
      ease: 'Cubic.easeOut',
    });
    this.label(item, delay + PAYOUT_TIMING.push);
  }

  private label({ spot, kind, text, tag }: PayoutItem, delay: number): void {
    const place = this.places[spot];
    const size = kind === 'win' ? PAYOUT_TEXT.win : PAYOUT_TEXT.push;
    // 平手沒有派彩籌碼，字直接貼著注區
    const x = kind === 'push' ? place.chip.x - payoutChipSize(LAYOUT.radius) * 0.4375 + 4 : place.text.x;
    const label = this.text(x, place.text.y, text, size, SHARED_SETTLE.colors[kind], PAYOUT_TEXT.stroke);
    label.setOrigin(place.text.originX, 0.5);
    this.pop(label, Math.min(1, place.text.maxW / label.width), delay);
    if (tag) {
      const name = this.text(place.text.x, place.text.y - 34, tag, PAYOUT_TEXT.tag, SHARED_SETTLE.colors.label, 5);
      this.pop(name.setOrigin(place.text.originX, 0.5), 1, delay);
    }
  }

  private text(x: number, y: number, value: string, size: number, color: string, stroke: number): Phaser.GameObjects.Text {
    return this.add(
      this.scene.add.text(x, y, value, {
        fontFamily: SERIF_FONT,
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color,
        stroke: OUTLINE,
        strokeThickness: stroke,
      }),
    );
  }

  /** 從大到小彈到定位。 */
  private pop(target: Phaser.GameObjects.Text | Phaser.GameObjects.Container, scale: number, delay: number): void {
    target.setScale(scale * 1.6).setAlpha(0);
    this.scene.tweens.add({ targets: target, scale, alpha: 1, delay, duration: PAYOUT_TIMING.pop, ease: 'Back.easeOut' });
  }

  private showTotal(summary: SettlementSummary, delay: number): void {
    this.total?.setVisible(false);
    const { x, fromBottom, w, h, fontSize, noteSize } = PAYOUT_TOTAL;
    const { fill, fillAlpha, stroke, strokeWidth, radius } = SHARED_BALANCE;
    const frame = this.scene.add.graphics();
    frame.fillStyle(fill, fillAlpha).fillRoundedRect(-w / 2, -h / 2, w, h, radius);
    frame.lineStyle(strokeWidth, stroke, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
    const line = this.scene.add
      .text(0, 0, summary.headline, {
        fontFamily: SERIF_FONT,
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color: SHARED_SETTLE.colors[summary.verdict],
      })
      .setOrigin(0, 0.5);
    const note = this.scene.add
      .text(0, 0, summary.caption, { fontFamily: FONT_FAMILY, fontSize: `${noteSize}px`, color: SHARED_SETTLE.colors.label })
      .setOrigin(0, 0.5);
    const gap = summary.caption ? 14 : 0;
    const width = line.width + gap + note.width;
    line.setX(-width / 2);
    note.setX(-width / 2 + line.width + gap);
    const row = this.scene.add.container(0, 0, [line, note]).setScale(Math.min(1, (w - 24) / width));
    this.total = this.add(this.scene.add.container(x, this.stageHeight - fromBottom, [frame, row]));
    this.pop(this.total, 1, delay);
  }
}
