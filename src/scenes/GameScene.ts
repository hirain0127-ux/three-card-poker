import Phaser from 'phaser';
import {
  CASINO_FONT,
  CHIP_DENOMINATIONS,
  FONT_FAMILY,
  JACKPOT_WAGER,
  formatAmount,
  type ChipDenomination,
} from '../config/game';
import {
  ANTE_BONUS_ODDS,
  JACKPOT_PAYTABLE,
  PAIR_PLUS_ODDS,
  SIX_CARD_BONUS_ODDS,
} from '../config/payouts';
import { readBankroll, writeBankroll } from '../game/bankroll';
import { ThreeCardPokerSession } from '../game/session';
import { subscribeJackpot } from '../jackpot/sharedJackpot';
import { isRed, RANK_LABEL, SUIT_SYMBOL, type Card } from '../rules/cards';
import { formatHand3 } from '../rules/hand3';
import { formatHand5, HAND5_NAME } from '../rules/hand5';
import { breakdownAmount, chipTextureKey, ensureChipTextures } from '../ui/chips';
import { betLine, cardsText, signedAmount } from '../ui/format';
import { ensureTableTextures } from '../ui/tableArt';
import { addButton, addCasinoLabel, addLabel, type ButtonHandle } from '../ui/widgets';

interface GameSceneData {
  seed?: number;
}

export class GameScene extends Phaser.Scene {
  private session!: ThreeCardPokerSession;
  private unsubscribeJackpot: (() => void) | null = null;
  private poolText!: Phaser.GameObjects.Text;
  private bankrollText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private dealerCardsLayer!: Phaser.GameObjects.Container;
  private playerCardsLayer!: Phaser.GameObjects.Container;
  private communityLayer!: Phaser.GameObjects.Container;
  private dealerHandText!: Phaser.GameObjects.Text;
  private playerHandText!: Phaser.GameObjects.Text;
  private communityLabel!: Phaser.GameObjects.Text;
  private anteAmountText!: Phaser.GameObjects.Text;
  private pairAmountText!: Phaser.GameObjects.Text;
  private jpAmountText!: Phaser.GameObjects.Text;
  private sixCardAmountText!: Phaser.GameObjects.Text;
  private settleText!: Phaser.GameObjects.Text;
  private chipButtons: Array<{
    chip: ChipDenomination;
    image: Phaser.GameObjects.Image;
    glow: Phaser.GameObjects.Arc;
  }> = [];
  private chipLayer!: Phaser.GameObjects.Container;
  private anteStack!: Phaser.GameObjects.Container;
  private pairStack!: Phaser.GameObjects.Container;
  private jpStack!: Phaser.GameObjects.Container;
  private sixCardStack!: Phaser.GameObjects.Container;
  private startButton!: ButtonHandle;
  private clearButton!: ButtonHandle;
  private rebetButton!: ButtonHandle;
  private playButton!: ButtonHandle;
  private foldButton!: ButtonHandle;
  private nextButton!: ButtonHandle;
  private payoutOverlay!: Phaser.GameObjects.Container;
  private jackpotOverlay!: Phaser.GameObjects.Container;
  private jackpotWinText!: Phaser.GameObjects.Text;
  private lastPhase: string | null = null;

  constructor() {
    super('game');
  }

  init(data: GameSceneData): void {
    this.session = new ThreeCardPokerSession({
      bankroll: readBankroll(),
      seed: data.seed,
      persistBankroll: writeBankroll,
    });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#0b3d2e');
    ensureChipTextures(this);
    ensureTableTextures(this);
    this.drawTable();
    this.buildHud();
    this.buildCards();
    this.buildBets();
    this.buildChips();
    this.buildActions();
    this.buildPayoutOverlay();
    this.buildJackpotOverlay();
    this.unsubscribeJackpot = subscribeJackpot(() => this.refresh());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribeJackpot?.();
      this.unsubscribeJackpot = null;
    });
    this.refresh();
  }

  private drawTable(): void {
    this.add.image(360, 640, 'table-felt');
    this.add.ellipse(360, 292, 430, 150, 0x0a3b28, 0.28).setStrokeStyle(2, 0xd4b36a, 0.55);
    this.add.ellipse(360, 560, 430, 150, 0x0a3b28, 0.22).setStrokeStyle(2, 0xd4b36a, 0.45);
  }

  private buildHud(): void {
    addCasinoLabel(this, 360, 46, 'HB POKER CLUB', 18, '#f0d48a');
    addCasinoLabel(this, 360, 72, '三張撲克', 30, '#f6e7c1');
    this.poolText = addLabel(this, 250, 108, '', 20, '#ffe08a');
    this.bankrollText = addLabel(this, 150, 128, '', 24, '#f7f1de');
    addButton(this, 560, 128, 180, 52, '重置籌碼', 0x7a2e2e, () => {
      this.session.resetChips();
      this.jackpotOverlay.setVisible(false);
      this.refresh();
    });
    addButton(this, 150, 180, 200, 56, '賠率表', 0x1f4f7a, () => {
      this.payoutOverlay.setVisible(true);
    });
    addButton(this, 570, 180, 200, 56, '規則說明', 0x1f4f7a, () => {
      this.scene.pause();
      this.scene.launch('rules');
    });
    this.messageText = addLabel(this, 360, 228, '', 20, '#f7f1de');
  }

  private buildCards(): void {
    addCasinoLabel(this, 360, 250, '莊家 DEALER', 18, '#e6d3a3');
    this.dealerCardsLayer = this.add.container(360, 312);
    this.dealerHandText = addLabel(this, 360, 372, '', 18, '#f7f1de');
    this.communityLabel = addLabel(this, 360, 394, 'JP 公共牌', 16, '#d7c48a');
    this.communityLayer = this.add.container(360, 438);
    addCasinoLabel(this, 360, 528, '玩家 PLAYER', 18, '#e6d3a3');
    this.playerCardsLayer = this.add.container(360, 588);
    this.playerHandText = addLabel(this, 360, 652, '', 18, '#f7f1de');
  }

  private buildBets(): void {
    this.makeBetSpot(100, 730, 'Ante', () => this.act(() => this.session.placeBet('ante')));
    this.makeBetSpot(270, 730, 'Pair+', () => this.act(() => this.session.placeBet('pairPlus')));
    this.makeBetSpot(450, 730, 'JP', () => this.act(() => this.session.toggleJackpot()));
    this.makeBetSpot(620, 730, '6 Card', () => this.act(() => this.session.placeBet('sixCard')));
    this.anteStack = this.add.container(100, 730);
    this.pairStack = this.add.container(270, 730);
    this.jpStack = this.add.container(450, 730);
    this.sixCardStack = this.add.container(620, 730);
    this.anteAmountText = addLabel(this, 100, 812, '0', 18, '#ffe08a');
    this.pairAmountText = addLabel(this, 270, 812, '0', 18, '#ffe08a');
    this.jpAmountText = addLabel(this, 450, 812, '未押', 18, '#ffe08a');
    this.sixCardAmountText = addLabel(this, 620, 812, '0', 18, '#ffe08a');
    this.settleText = this.add
      .text(36, 848, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#f7f1de',
        lineSpacing: 3,
        wordWrap: { width: 648 },
      })
      .setOrigin(0, 0);
  }

  private makeBetSpot(x: number, y: number, title: string, onClick: () => void): void {
    const odds =
      title === 'Ante'
        ? '1:1'
        : title === 'Pair+'
          ? '最高 40:1'
          : title === 'JP'
            ? '固定 100'
            : '最高 1000:1';
    const spot = this.add.circle(x, y, 50, 0x0c3d2a, 0.18).setStrokeStyle(2, 0xd4b36a, 0.9);
    spot.setInteractive({ useHandCursor: true });
    spot.on('pointerdown', onClick);
    addCasinoLabel(this, x, y - 64, title, 16, '#f0d48a');
    addCasinoLabel(this, x, y + 58, odds, 12, '#d8c48a');
  }

  private buildChips(): void {
    this.chipLayer = this.add.container(0, 0);
    const hint = addLabel(this, 360, 1032, '選擇籌碼後再點注區', 20, '#d7c48a');
    this.chipLayer.add(hint);
    CHIP_DENOMINATIONS.forEach((chip, index) => {
      const x = 180 + index * 180;
      const glow = this.add.circle(x, 1100, 62, 0xffe08a, 0);
      const image = this.add.image(x, 1100, chipTextureKey(chip)).setDisplaySize(112, 112);
      image.setInteractive({ useHandCursor: true });
      image.on('pointerdown', () => {
        this.session.selectChip(chip);
        this.refresh();
      });
      this.chipLayer.add([glow, image]);
      this.chipButtons.push({ chip, image, glow });
    });
  }

  private buildActions(): void {
    this.clearButton = addButton(this, 130, 1210, 180, 72, '清除', 0x6b4a1f, () => {
      this.act(() => this.session.clearBets());
    });
    this.startButton = addButton(this, 360, 1210, 180, 72, '開始', 0x1f6b45, () => {
      this.act(() => this.session.start());
    });
    this.rebetButton = addButton(this, 590, 1210, 180, 72, '重複下注', 0x1f4f7a, () => {
      this.act(() => this.session.rebet());
    });
    this.foldButton = addButton(this, 200, 1210, 220, 72, '棄牌', 0x7a2e2e, () => {
      this.act(() => this.session.fold());
    });
    this.playButton = addButton(this, 520, 1210, 220, 72, '跟注 Play', 0x1f6b45, () => {
      this.act(() => this.session.playHand());
    });
    this.nextButton = addButton(this, 200, 1210, 220, 72, '下一局', 0x1f6b45, () => {
      this.jackpotOverlay.setVisible(false);
      this.act(() => this.session.nextRound());
    });
  }

  private buildPayoutOverlay(): void {
    const dim = this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.62).setInteractive();
    const panel = this.add.rectangle(360, 660, 640, 1080, 0x10261c, 0.98).setStrokeStyle(3, 0xf4d27a);
    const title = this.add
      .text(360, 190, '賠率表', {
        fontFamily: FONT_FAMILY,
        fontSize: '36px',
        color: '#f4d27a',
      })
      .setOrigin(0.5);

    const lines = [
      'Ante / Play：贏 1 賠 1；平手退回',
      '莊家不合格：Ante 1 賠 1，Play 退回',
      '',
      'Ante Bonus（有下 Play 即派彩）',
      `同花順 ${ANTE_BONUS_ODDS.straightFlush}:1`,
      `三條 ${ANTE_BONUS_ODDS.threeOfAKind}:1`,
      `順子 ${ANTE_BONUS_ODDS.straight}:1`,
      '',
      'Pair Plus（只看玩家牌）',
      `同花順 ${PAIR_PLUS_ODDS.straightFlush}:1`,
      `三條 ${PAIR_PLUS_ODDS.threeOfAKind}:1`,
      `順子 ${PAIR_PLUS_ODDS.straight}:1`,
      `同花 ${PAIR_PLUS_ODDS.flush}:1`,
      `一對 ${PAIR_PLUS_ODDS.pair}:1`,
      '',
      '6-Card Bonus（玩家3張+莊家3張，取最好5張）',
      `皇家同花順 ${SIX_CARD_BONUS_ODDS.royalFlush}:1`,
      `同花順 ${SIX_CARD_BONUS_ODDS.straightFlush}:1`,
      `四條 ${SIX_CARD_BONUS_ODDS.fourOfAKind}:1`,
      `葫蘆 ${SIX_CARD_BONUS_ODDS.fullHouse}:1`,
      `同花 ${SIX_CARD_BONUS_ODDS.flush}:1`,
      `順子 ${SIX_CARD_BONUS_ODDS.straight}:1`,
      `三條 ${SIX_CARD_BONUS_ODDS.threeOfAKind}:1`,
      '',
      `JP 固定押 ${formatAmount(JACKPOT_WAGER)}，for 1 含本金`,
      ...JACKPOT_PAYTABLE.map((row) => {
        const name = HAND5_NAME[row.category];
        const pay = row.kind === 'percent' ? `${row.value}% 彩池` : `${row.value} for 1`;
        return `${name.zh} ${pay}`;
      }),
      '其他牌型：JP 輸',
    ];

    const body = this.add
      .text(360, 230, lines.join('\n'), {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#f7f1de',
        align: 'center',
        lineSpacing: 3,
      })
      .setOrigin(0.5, 0);

    const close = addButton(this, 360, 1148, 240, 64, '關閉', 0x1f6b45, () => {
      this.payoutOverlay.setVisible(false);
    });

    this.payoutOverlay = this.add.container(0, 0, [dim, panel, title, body, close.container]);
    this.payoutOverlay.setDepth(20);
    this.payoutOverlay.setVisible(false);
    dim.on('pointerdown', () => this.payoutOverlay.setVisible(false));
  }

  private buildJackpotOverlay(): void {
    const dim = this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.7).setInteractive();
    const panel = this.add.rectangle(360, 560, 620, 420, 0x3b2a08, 0.98).setStrokeStyle(6, 0xffe08a);
    const title = this.add
      .text(360, 420, 'JP 中獎', {
        fontFamily: FONT_FAMILY,
        fontSize: '52px',
        color: '#ffe08a',
      })
      .setOrigin(0.5);
    this.jackpotWinText = this.add
      .text(360, 540, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        color: '#fff8e7',
        align: 'center',
      })
      .setOrigin(0.5);
    const close = addButton(this, 360, 700, 240, 68, '關閉', 0x1f6b45, () => {
      this.jackpotOverlay.setVisible(false);
    });
    this.jackpotOverlay = this.add.container(0, 0, [dim, panel, title, this.jackpotWinText, close.container]);
    this.jackpotOverlay.setDepth(30);
    this.jackpotOverlay.setVisible(false);
  }

  private act(action: () => { ok: boolean; message: string }): void {
    const beforeWin = this.session.snapshot().jackpot?.resolution?.win ?? false;
    action();
    const snap = this.session.snapshot();
    if (!beforeWin && snap.jackpot?.resolution?.win && snap.jackpot.hand) {
      this.jackpotWinText.setText(
        `${formatHand5(snap.jackpot.hand)}\n贏得 ${formatAmount(snap.jackpot.returned)}`,
      );
      this.jackpotOverlay.setVisible(true);
    }
    this.refresh();
  }

  private refresh(): void {
    const snap = this.session.snapshot();
    this.poolText.setText(`共用彩池 JP  ${formatAmount(snap.jackpotPool.amount)}`);
    this.bankrollText.setText(`籌碼 ${formatAmount(snap.bankroll)}`);
    this.messageText.setText(snap.message);
    this.anteAmountText.setText(formatAmount(snap.ante));
    this.pairAmountText.setText(formatAmount(snap.pairPlus));
    this.jpAmountText.setText(snap.jackpotBet ? formatAmount(JACKPOT_WAGER) : '未押');
    this.sixCardAmountText.setText(formatAmount(snap.sixCard));

    this.renderCards(this.dealerCardsLayer, snap.dealerCards, snap.phase === 'settled');
    this.renderCards(this.playerCardsLayer, snap.playerCards, true);
    const showCommunity = snap.jackpotBet || snap.phase === 'settled' && snap.communityCards.length > 0 && snap.jackpot?.wagered;
    this.communityLabel.setVisible(Boolean(snap.jackpotBet || snap.jackpot?.wagered));
    this.renderCards(
      this.communityLayer,
      snap.communityCards,
      snap.phase === 'settled' && Boolean(snap.jackpot?.wagered),
      2,
      0.78,
    );
    if (!showCommunity && snap.phase !== 'settled') {
      this.communityLayer.removeAll(true);
    }

    this.playerHandText.setText(snap.playerHand ? `玩家：${formatHand3(snap.playerHand)}` : '');
    if (snap.phase === 'settled' && snap.dealerHand) {
      const qualify = snap.settlement?.dealerQualified ? '合格' : '不合格';
      this.dealerHandText.setText(`莊家：${formatHand3(snap.dealerHand)}（${qualify}）`);
    } else {
      this.dealerHandText.setText(snap.dealerCards.length ? '莊家蓋牌' : '');
    }

    this.chipButtons.forEach(({ chip, image, glow }) => {
      const selected = chip === snap.selectedChip;
      image.setDisplaySize(selected ? 124 : 112, selected ? 124 : 112);
      image.y = selected ? 1086 : 1100;
      glow.setPosition(image.x, image.y);
      glow.setFillStyle(0xffe08a, selected ? 0.28 : 0);
      glow.setStrokeStyle(selected ? 4 : 0, 0xfff3c4, selected ? 0.95 : 0);
    });
    this.renderBetStack(this.anteStack, snap.ante);
    this.renderBetStack(this.pairStack, snap.pairPlus);
    this.renderBetStack(this.jpStack, snap.jackpotBet ? JACKPOT_WAGER : 0);
    this.renderBetStack(this.sixCardStack, snap.sixCard);

    const betting = snap.phase === 'betting';
    const decision = snap.phase === 'decision';
    const settled = snap.phase === 'settled';
    this.clearButton.setVisible(betting);
    this.startButton.setVisible(betting);
    this.rebetButton.setVisible(betting || settled);
    this.rebetButton.setEnabled(Boolean(snap.lastBets) && (betting || settled));
    this.foldButton.setVisible(decision);
    this.playButton.setVisible(decision);
    this.nextButton.setVisible(settled);
    if (settled) {
      this.rebetButton.container.setPosition(520, 1210);
      this.nextButton.container.setPosition(200, 1210);
    } else {
      this.rebetButton.container.setPosition(590, 1210);
    }

    this.settleText.setText(settled ? this.buildSettleLines() : '');
    this.settleText.setVisible(settled);
    this.chipLayer.setVisible(betting);

    if (this.lastPhase === 'betting' && (decision || settled)) {
      this.animateDeal();
    }
    if (this.lastPhase === 'decision' && settled) {
      this.animateFlip();
      this.animatePayout();
    }
    this.lastPhase = snap.phase;
  }

  private animateDeal(): void {
    const layers = [this.playerCardsLayer, this.dealerCardsLayer, this.communityLayer];
    layers.forEach((layer, layerIndex) => {
      layer.list.forEach((child, index) => {
        const target = child as Phaser.GameObjects.Container;
        const endX = target.x;
        const endY = target.y;
        target.setPosition(0, -220);
        target.setAlpha(0.2);
        this.tweens.add({
          targets: target,
          x: endX,
          y: endY,
          alpha: 1,
          duration: 280,
          delay: (layerIndex * 3 + index) * 40,
          ease: 'Cubic.easeOut',
        });
      });
    });
  }

  private animateFlip(): void {
    this.dealerCardsLayer.list.forEach((child, index) => {
      const target = child as Phaser.GameObjects.Container;
      target.scaleX = 0.08;
      this.tweens.add({
        targets: target,
        scaleX: 1,
        duration: 260,
        delay: index * 50,
        ease: 'Sine.easeOut',
      });
    });
  }

  private animatePayout(): void {
    [this.anteStack, this.pairStack, this.jpStack, this.sixCardStack].forEach((stack) => {
      this.tweens.add({
        targets: stack,
        y: stack.y - 18,
        alpha: 0.35,
        duration: 220,
        yoyo: true,
        ease: 'Sine.easeInOut',
      });
    });
  }

  private buildSettleLines(): string {
    const snap = this.session.snapshot();
    const settlement = snap.settlement;
    if (!settlement) {
      return '';
    }
    const lines = [
      `玩家 ${cardsText(snap.playerCards)}  ${formatHand3(settlement.playerHand)}`,
      `莊家 ${cardsText(snap.dealerCards)}  ${formatHand3(settlement.dealerHand)}`,
      betLine('Ante', settlement.ante),
      betLine('Play', settlement.play, settlement.folded ? '已棄牌' : '未跟注'),
      betLine('Ante Bonus', settlement.anteBonus, '無'),
      betLine('Pair Plus', settlement.pairPlus),
      betLine('6-Card Bonus', settlement.sixCard),
    ];
    if (settlement.sixCardHand) {
      lines.push(
        `6 Card 最佳五張 ${cardsText(settlement.sixCardHand.cards)}  ${formatHand5(settlement.sixCardHand)}`,
      );
    }
    if (snap.jackpot?.wagered) {
      if (snap.jackpot.foldedOut) {
        lines.push(`JP：棄牌不賠 ${signedAmount(snap.jackpot.net)}`);
      } else if (snap.jackpot.hand) {
        const jpName = formatHand5(snap.jackpot.hand);
        lines.push(
          snap.jackpot.resolution?.win
            ? `JP：${jpName} 贏 ${signedAmount(snap.jackpot.net)}`
            : `JP：${jpName} 輸 ${signedAmount(snap.jackpot.net)}`,
        );
      }
      if (snap.communityCards.length) {
        lines.push(`公共牌 ${cardsText(snap.communityCards)}`);
      }
    } else {
      lines.push('JP：未參加');
    }
    const total = settlement.mainNet + (snap.jackpot?.net ?? 0);
    lines.push(`本局合計 ${signedAmount(total)}`);
    return lines.join('\n');
  }

  private renderBetStack(layer: Phaser.GameObjects.Container, amount: number): void {
    layer.removeAll(true);
    if (amount <= 0) {
      return;
    }
    const chips = breakdownAmount(amount).slice(0, 6);
    chips.forEach((chip, index) => {
      const image = this.add
        .image(0, -index * 8, chipTextureKey(chip))
        .setDisplaySize(58, 58);
      layer.add(image);
    });
  }

  private renderCards(
    layer: Phaser.GameObjects.Container,
    cards: readonly Card[],
    faceUp: boolean,
    expected = 3,
    scale = 1,
  ): void {
    layer.removeAll(true);
    const count = Math.max(cards.length, cards.length === 0 ? 0 : expected);
    if (cards.length === 0) {
      return;
    }
    const width = 88 * scale;
    const gap = 12 * scale;
    const total = count * width + (count - 1) * gap;
    cards.forEach((card, index) => {
      const x = -total / 2 + width / 2 + index * (width + gap);
      const cardView = this.createCard(x, 0, card, faceUp);
      cardView.setScale(scale);
      layer.add(cardView);
    });
  }

  private createCard(x: number, y: number, card: Card, faceUp: boolean): Phaser.GameObjects.Container {
    const shadow = this.add.rectangle(3, 4, 88, 116, 0x000000, 0.28);
    const children: Phaser.GameObjects.GameObject[] = [shadow];
    if (faceUp) {
      const bg = this.add.rectangle(0, 0, 88, 116, 0xf8f4ea, 1).setStrokeStyle(2, 0xd9d0c0);
      children.push(bg);
      const color = isRed(card.suit) ? '#b42318' : '#1b1b1b';
      children.push(
        this.add
          .text(-28, -40, RANK_LABEL[card.rank], {
            fontFamily: CASINO_FONT,
            fontSize: '22px',
            color,
          })
          .setOrigin(0.5),
      );
      children.push(
        this.add
          .text(0, 8, SUIT_SYMBOL[card.suit], {
            fontFamily: FONT_FAMILY,
            fontSize: '36px',
            color,
          })
          .setOrigin(0.5),
      );
    } else {
      children.push(this.add.image(0, 0, 'card-back').setDisplaySize(88, 116));
    }
    return this.add.container(x, y, children);
  }
}
