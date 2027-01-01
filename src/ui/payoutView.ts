import Phaser from 'phaser';
import { formatAmount } from '../config/game';
import { breakdownAmount, chipTextureKey } from './chips';
import {
  PAYOUT_LIFT,
  PAYOUT_TEXT,
  PAYOUT_TIMING,
  collectSchedule,
  collectsChips,
  dealerSpot,
  payoutChipSize,
  payoutItems,
  payoutPile,
  payoutPlaces,
  payoutSchedule,
  pushLabelX,
  type PayoutItem,
  type PayoutPlace,
} from './payout';
import type { SettledSpot, SettlementSummary } from './settlement';
import { SHARED_BALANCE, SHARED_COLLECT, SHARED_GESTURE, SHARED_PAYOUT, SHARED_SETTLE } from './sharedLayout';
import { LAYOUT, SPOT_CHIP_SIZE } from './tableLayout';
import { SERIF_FONT } from './widgets';

interface ShowOptions {
  /** 這局有沒有發 JP 牌，會影響 Pair Plus 派彩放哪。 */
  jpCards: boolean;
  /** 派彩後要收回多少；JP 還沒開時是 null，先不收。 */
  returned: number | null;
  /** JP 有賠付時打開慶祝面板，玩家按「確認」時呼叫 onConfirm；回傳直接關掉的函式。 */
  celebrate?: (onConfirm: () => void) => () => void;
}

interface PayoutHooks {
  /** 開始收籌碼，注區上的原注要拿掉。 */
  onCollect: () => void;
  /** banked 變了，左下籌碼要跟著更新。 */
  onBanked: () => void;
  /** 停下來等玩家收回，或全部收完：底部按鈕要換。 */
  onStage?: () => void;
  /** 開始與結束；進行中點畫面要呼叫 tap。 */
  onBusy?: (busy: boolean) => void;
  /** 各注區旁的小字（輸多少、沒押的 0），內容由牌桌寫，收回時跟著淡出。 */
  betLabels?: Partial<Record<SettledSpot, Phaser.GameObjects.Text>>;
  /** 慶祝面板確認了，正要推 JP 的賠付。 */
  onConfirm?: () => void;
}

/**
 * 賭場式派彩，三步依序做完（決策者 2026-12-30 16:48）：
 * 輸的籌碼收回莊家；贏的從莊家推到注區旁邊並標出淨贏多少；停在桌上等玩家動手，才全部收進左下的籌碼框（19:19）。
 */
export class PayoutView {
  private readonly root: Phaser.GameObjects.Container;
  private readonly dealer = dealerSpot(LAYOUT);
  private places: Record<SettledSpot, PayoutPlace>;
  /** 所有會動的東西，清桌時一起停掉。 */
  private readonly parts: object[] = [];
  private readonly winnings: Phaser.GameObjects.Container[] = [];
  private readonly piles: Phaser.GameObjects.Container[] = [];
  /** 注區旁的金額、平手與名稱，收回時一起淡出。 */
  private readonly labels: Phaser.GameObjects.Text[] = [];
  /** 每個動畫的最後樣子，跳過時依序套用。 */
  private readonly endings: Array<() => void> = [];
  private returned: number | null = null;
  /** 下一步：等玩家收回，或結束。 */
  private nextStep?: Phaser.Time.TimerEvent;
  private readonly shown = new Set<SettledSpot>();
  /** 賠付完停住，等玩家收回。 */
  waiting = false;
  /** 點桌面開始收的那一下是什麼時候按的。 */
  private tappedAt = -Infinity;
  /** 籌碼正飛進籌碼框。 */
  private gathering = false;
  /** 這局的籌碼收完了。 */
  private collected = false;
  /** 籌碼開始收了，檯面上不再有注。 */
  collecting = false;
  /** 收回的總額裡，已經加進左下籌碼的部分。 */
  banked = 0;
  /** 慶祝面板開著，JP 還沒賠；這時不能換局，確認後就照一般規則。 */
  celebrating = false;
  private closeCelebration?: () => void;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stageHeight: number,
    private readonly stakes: Partial<Record<SettledSpot, Phaser.GameObjects.Container>>,
    private readonly hooks: PayoutHooks,
  ) {
    this.places = payoutPlaces(LAYOUT, false, stageHeight);
    this.root = scene.add.container(0, 0).setDepth(8);
  }

  /**
   * 已經派過的注不重來，所以 JP 開完只會多推 JP 那一份。
   * 中 JP 時先慶祝，玩家確認後才推 JP 的賠付並收回（決策者 2026-12-30 18:32）。
   */
  show(summary: SettlementSummary, { celebrate, ...options }: ShowOptions): void {
    if (!celebrate) {
      this.pay(summary, options);
      return;
    }
    this.celebrating = true;
    this.closeCelebration = celebrate(() => {
      this.closeCelebration = undefined;
      this.celebrating = false;
      this.hooks.onConfirm?.();
      this.pay(summary, options);
      this.hooks.onStage?.();
    });
  }

  private pay(summary: SettlementSummary, { jpCards, returned }: Omit<ShowOptions, 'celebrate'>): void {
    this.places = payoutPlaces(LAYOUT, jpCards, this.stageHeight);
    const items = payoutItems(summary).filter(({ spot }) => !this.shown.has(spot));
    items.forEach(({ spot }) => this.shown.add(spot));
    const { collectAt, winAt, end } = payoutSchedule(items);
    items.filter(collectsChips).forEach((item, index) => this.sweep(item, collectAt[index]!));
    items.filter(({ kind }) => kind === 'win').forEach((item, index) => this.push(item, winAt[index]!));
    items.filter(({ kind }) => kind === 'push').forEach((item) => this.label(item, 0));
    this.returned = returned;
    this.collected = false;
    this.hooks.onBusy?.(true);
    if (returned === null) {
      this.nextStep = this.scene.time.delayedCall(end, () => this.hooks.onBusy?.(false));
      return;
    }
    if (returned === 0) {
      // 全輸沒有籌碼可收，一樣停一下再把字清掉
      this.nextStep = this.scene.time.delayedCall(end + SHARED_COLLECT.pauseMs, () => {
        this.fadeLabels();
        this.nextStep = this.scene.time.delayedCall(SHARED_COLLECT.labelFadeMs, () => this.finish());
      });
      return;
    }
    this.nextStep = this.scene.time.delayedCall(end, () => this.wait());
  }

  private finish(): void {
    this.gathering = false;
    this.collected = true;
    this.hooks.onBusy?.(false);
    this.hooks.onStage?.();
  }

  /** 賠付完的樣子留在桌上，直到玩家收回。 */
  private wait(): void {
    this.halt();
    this.endings.forEach((settle) => settle());
    this.waiting = true;
    this.hooks.onStage?.();
  }

  /** 這局有籌碼可收而且還沒收完；賠付一開始就算，中格整段都是「收回籌碼」（2026-12-30 19:29）。 */
  get collectable(): boolean {
    return Boolean(this.returned) && !this.collected;
  }

  /** 按了「收回籌碼」：賠付還在播就跳過，開始收；已經在收就直接收完。 */
  collectChips(): void {
    if (this.gathering) {
      this.skip();
      return;
    }
    if (!this.returned || this.collected) {
      return;
    }
    if (!this.waiting) {
      this.wait();
    }
    this.waiting = false;
    this.collect(this.returned);
  }

  /** 點桌面：等待收回時開始收，其他時候跳過動畫。雙擊的第二下不理，免得剛開始收就被快轉。 */
  tap(pressedAt: number): void {
    if (this.waiting) {
      this.tappedAt = pressedAt;
      this.collectChips();
    } else if (!this.gathering || pressedAt - this.tappedAt > SHARED_GESTURE.doubleTap.ms) {
      this.skip();
    }
  }

  /**
   * 跳過正在播的這一段：賠付停在等玩家收回，收回直接收完。
   * JP 還沒開時只到派完彩，籌碼與字留著等 JP。
   */
  private skip(): void {
    if (this.returned && !this.gathering) {
      this.wait();
      return;
    }
    this.halt();
    this.endings.forEach((settle) => settle());
    if (this.returned !== null) {
      this.piles.forEach((pile) => pile.setVisible(false));
      this.allLabels().forEach((label) => label.setAlpha(0));
    }
    if (this.returned) {
      this.collecting = true;
      this.banked = this.returned;
      this.hooks.onCollect();
      this.hooks.onBanked();
    }
    this.finish();
  }

  /** 停掉所有動畫與還沒做的步驟。 */
  private halt(): void {
    this.nextStep?.remove();
    this.nextStep = undefined;
    this.scene.tweens.killTweensOf([...this.parts, ...this.allLabels()]);
  }

  /** 立刻清桌，動畫跑到一半也一樣。 */
  clear(): void {
    this.halt();
    this.hooks.onBusy?.(false);
    this.closeCelebration?.();
    this.closeCelebration = undefined;
    this.celebrating = false;
    this.collecting = false;
    this.waiting = false;
    this.gathering = false;
    this.collected = false;
    this.tappedAt = -Infinity;
    this.banked = 0;
    this.returned = null;
    this.endings.length = 0;
    this.piles.length = 0;
    // 注區旁的小字是牌桌的，下一局還要用
    Object.values(this.hooks.betLabels ?? {}).forEach((label) => label.setAlpha(1));
    this.labels.length = 0;
    this.root.removeAll(true);
    this.parts.length = 0;
    this.winnings.length = 0;
    this.shown.clear();
  }

  private add<T extends Phaser.GameObjects.GameObject>(part: T): T {
    this.root.add(part);
    this.parts.push(part);
    return part;
  }

  private pile(textures: readonly string[], size: number, lift: number): Phaser.GameObjects.Container {
    const { x, y, alpha } = SHARED_PAYOUT.shadow;
    const shadow = this.scene.add.ellipse(x, y, size * 0.9, size * 0.82, 0x000000, 1).setAlpha(alpha);
    this.parts.push(shadow);
    const images = textures.map((key, index) =>
      this.scene.add.image(0, -index * lift, key).setDisplaySize(size, size),
    );
    const pile = this.add(this.scene.add.container(0, 0, [shadow, ...images]));
    this.piles.push(pile);
    return pile;
  }

  /** 籌碼帶著影子滑過桌面，先快後慢；影子到位時收掉，像放回桌上。 */
  private slide(pile: Phaser.GameObjects.Container, to: { x: number; y: number }, delay: number, duration: number): void {
    this.scene.tweens.add({
      targets: pile,
      x: to.x,
      y: to.y,
      delay,
      duration,
      ease: SHARED_PAYOUT.ease,
      onStart: () => pile.setVisible(true),
    });
    this.scene.tweens.add({ targets: pile.list[0]!, alpha: 0, delay: delay + duration * 0.75, duration: duration * 0.25 });
  }

  /** 輸的注滑回莊家，到了才淡出。 */
  private sweep({ spot, net }: PayoutItem, delay: number): void {
    const from = this.stakes[spot];
    if (!from) {
      return;
    }
    const { collect, fade } = PAYOUT_TIMING;
    const pile = this.pile(breakdownAmount(-net).slice(0, 6).map(chipTextureKey), SPOT_CHIP_SIZE, 8).setPosition(from.x, from.y);
    this.slide(pile, this.dealer, delay, collect);
    this.scene.tweens.add({ targets: pile, alpha: 0, delay: delay + collect, duration: fade });
    this.endings.push(() => pile.setVisible(false));
  }

  private push(item: PayoutItem, delay: number): void {
    const { push } = PAYOUT_TIMING;
    // JP 的金額字在圓盤上半部、籌碼正上方：那疊疊得扁一點，
    // 最上面一顆才不會頂到金額字（2027-01-01 校正）。
    const lift = item.spot === 'jackpot' ? 3 : PAYOUT_LIFT;
    const pile = this.pile(payoutPile(item.net).map(chipTextureKey), payoutChipSize(LAYOUT.radius), lift);
    this.winnings.push(pile);
    pile.setPosition(this.dealer.x, this.dealer.y).setVisible(false);
    const { chip } = this.places[item.spot];
    this.slide(pile, chip, delay, push);
    this.endings.push(() => {
      pile.setPosition(chip.x, chip.y).setVisible(true);
      (pile.list[0] as Phaser.GameObjects.Ellipse).setAlpha(0);
    });
    this.label(item, delay + push);
  }

  /** 檯面上玩家的籌碼一疊一疊飛進左下籌碼框，數字跟著加上去。 */
  private collect(amount: number): void {
    this.collecting = true;
    this.gathering = true;
    const stakes = Object.values(this.stakes)
      .filter((stack) => stack.list.length > 0)
      .map((stack) => {
        const keys = (stack.list as Phaser.GameObjects.Image[]).map(({ texture }) => texture.key);
        return this.pile(keys, SPOT_CHIP_SIZE, 8).setPosition(stack.x, stack.y);
      });
    const piles = [...stakes, ...this.winnings];
    const { flyAt, rollAt, fadeAt, end } = collectSchedule(piles.length);
    this.nextStep = this.scene.time.delayedCall(end, () => this.finish());
    const { flyMs, rollMs, ease, endScale, fadeFrom } = SHARED_COLLECT;
    const to = { x: SHARED_BALANCE.x, y: this.stageHeight - SHARED_BALANCE.fromBottom };
    piles.forEach((pile, index) => {
      const delay = flyAt[index]!;
      this.root.bringToTop(pile);
      this.scene.tweens.add({ targets: pile, ...to, scale: endScale, delay, duration: flyMs, ease });
      this.scene.tweens.add({ targets: pile, alpha: 0, delay: delay + flyMs * fadeFrom, duration: flyMs * (1 - fadeFrom) });
    });
    this.fadeLabels();
    this.floatAmount(amount, fadeAt);
    const counter = { value: 0 };
    this.parts.push(counter);
    const bank = (value: number): void => {
      this.banked = value;
      this.hooks.onBanked();
    };
    this.scene.tweens.add({
      targets: counter,
      value: amount,
      delay: rollAt,
      duration: rollMs,
      ease,
      onUpdate: () => bank(Math.round(counter.value)),
      onComplete: () => bank(amount),
    });
    this.hooks.onCollect();
  }

  /** 收回時要清掉的字。JP 沒押時的「未押」是狀態不是金額，留著。 */
  private allLabels(): Phaser.GameObjects.Text[] {
    const { jackpot, ...spots } = this.hooks.betLabels ?? {};
    return [...this.labels, ...Object.values(spots), ...(jackpot && this.shown.has('jackpot') ? [jackpot] : [])];
  }

  private fadeLabels(): void {
    this.allLabels().forEach((label) => {
      this.scene.tweens.add({ targets: label, alpha: 0, duration: SHARED_COLLECT.labelFadeMs });
    });
  }

  /** 籌碼框上方浮出這次收回多少，數字加完後往上淡出。 */
  private floatAmount(amount: number, fadeAt: number): void {
    const { float } = SHARED_COLLECT;
    const word = this.scene.add
      .text(0, 0, `+${formatAmount(amount)}`, {
        fontFamily: SERIF_FONT,
        fontSize: `${float.fontSize}px`,
        fontStyle: 'bold',
        color: float.color,
        stroke: float.stroke,
        strokeThickness: float.strokeWidth,
      })
      .setOrigin(0.5);
    word.setScale(Math.min(1, SHARED_BALANCE.maxTextW / word.width));
    const w = word.width * word.scaleX + float.padX * 2;
    const back = this.scene.add.graphics();
    back.fillStyle(SHARED_BALANCE.fill, SHARED_BALANCE.fillAlpha);
    back.fillRoundedRect(-w / 2, -float.h / 2, w, float.h, SHARED_BALANCE.radius);
    const y = this.stageHeight - float.fromBottom;
    const view = this.add(this.scene.add.container(float.x, y, [back, word]));
    view.setScale(0.6).setAlpha(0);
    this.scene.tweens.add({ targets: view, scale: 1, alpha: 1, duration: float.popMs, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: view, y: y - float.rise, alpha: 0, delay: fadeAt, duration: float.fadeMs });
    this.endings.push(() => view.setAlpha(0));
  }

  private label({ spot, kind, text, tag }: PayoutItem, delay: number): void {
    const place: PayoutPlace = this.places[spot];
    const size = kind === 'win' ? PAYOUT_TEXT.win : PAYOUT_TEXT.push;
    // 平手沒有派彩籌碼，字直接貼著注區右邊
    const at =
      kind === 'push'
        ? { x: pushLabelX(LAYOUT, spot), y: this.stakes[spot]!.y, originX: 0, maxW: 200 }
        : place.text;
    const label = this.text(at.x, at.y, text, size, SHARED_SETTLE.colors[kind], PAYOUT_TEXT.stroke);
    label.setOrigin(at.originX, 0.5);
    this.labels.push(label);
    this.pop(label, Math.min(1, at.maxW / label.width), delay);
    if (tag) {
      const name = this.text(place.text.x, place.tagY ?? place.text.y - 34, tag, PAYOUT_TEXT.tag, SHARED_SETTLE.colors.label, 5);
      this.labels.push(name);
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
        stroke: PAYOUT_TEXT.outline,
        strokeThickness: stroke,
      }),
    );
  }

  /** 從大到小彈到定位。 */
  private pop(target: Phaser.GameObjects.Text, scale: number, delay: number): void {
    target.setScale(scale * 1.6).setAlpha(0);
    this.scene.tweens.add({ targets: target, scale, alpha: 1, delay, duration: PAYOUT_TIMING.pop, ease: 'Back.easeOut' });
    this.endings.push(() => target.setScale(scale).setAlpha(1));
  }
}
