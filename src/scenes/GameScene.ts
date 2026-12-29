import Phaser from 'phaser';
import {
  CHIP_DENOMINATIONS,
  FONT_FAMILY,
  JACKPOT_WAGER,
  JP_SENSOR_RADIUS,
  SPOT_CHIP_SIZE,
  SQUEEZE_CATCH_PAUSE_MS,
  SQUEEZE_CATCH_RATIO,
  SQUEEZE_FLING_VELOCITY,
  SQUEEZE_MAX_PEEK_RATIO,
  WESTERN_FONT,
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
import {
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  releaseSqueeze,
  tickSqueeze,
  type SqueezeState,
} from '../game/squeeze';
import { cardBackTextureKey } from '../game/cardBack';
import { jackpotSensorLook } from '../game/jackpotSensor';
import { readRevealMode, writeRevealMode, type RevealMode } from '../game/squeezeSettings';
import { subscribeJackpot } from '../jackpot/sharedJackpot';
import { type Card } from '../rules/cards';
import { formatHand3 } from '../rules/hand3';
import { formatHand5, HAND5_NAME } from '../rules/hand5';
import type { BetSettlement } from '../rules/settle';
import {
  CARD_DISPLAY_HEIGHT,
  CARD_DISPLAY_WIDTH,
  cardTextureKey,
  ensureCardTextures,
} from '../ui/cards';
import { breakdownAmount, chipTextureKey, ensureChipTextures } from '../ui/chips';
import { signedAmount } from '../ui/format';
import { addArcPrint, addFeltPrint } from '../ui/feltPrint';
import { drawLeftHandBack, drawLeftThumb, drawRightHandBack, drawRightThumb } from '../ui/hands';
import { ensureTableTextures } from '../ui/tableArt';
import {
  ANTE_SPOT,
  PAIR_SPOT,
  PLAY_SPOT,
  SIX_CARD_SPOT,
  drawAnteSpot,
  drawCircleBetSpot,
  drawPlaySpot,
} from '../ui/betSpots';
import { addButton, addCasinoLabel, addLabel, ensureButtonTextures, type ButtonHandle } from '../ui/widgets';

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
  private playAmountText!: Phaser.GameObjects.Text;
  private jpAmountText!: Phaser.GameObjects.Text;
  private sixCardAmountText!: Phaser.GameObjects.Text;
  private jpSensor!: Phaser.GameObjects.Image;
  private jpSensorGlow!: Phaser.GameObjects.Arc;
  private jpCardFrames!: Phaser.GameObjects.Container;
  private jpAccepting = false;
  private displayedPool: number | null = null;
  private jpCardsFaceUp = false;
  private jpRevealRunning = false;
  private cardBackKey = cardBackTextureKey('red');
  private settlePanel!: Phaser.GameObjects.Container;
  private chipButtons: Array<{
    chip: ChipDenomination;
    image: Phaser.GameObjects.Image;
    glow: Phaser.GameObjects.Arc;
  }> = [];
  private chipLayer!: Phaser.GameObjects.Container;
  private anteStack!: Phaser.GameObjects.Container;
  private pairStack!: Phaser.GameObjects.Container;
  private playStack!: Phaser.GameObjects.Container;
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
  private inspectOverlay!: Phaser.GameObjects.Container;
  private inspectImage!: Phaser.GameObjects.Image;
  private lastPhase: string | null = null;
  private revealMode: RevealMode = 'squeeze';
  private cardsRevealed = true;
  private revealModeButton!: ButtonHandle;
  private squeezeOverlay!: Phaser.GameObjects.Container;
  private squeezeCardImages: Phaser.GameObjects.Image[] = [];
  private squeezeLeftHand!: Phaser.GameObjects.Image;
  private squeezeLeftThumb!: Phaser.GameObjects.Image;
  private squeezeRightHand!: Phaser.GameObjects.Image;
  private squeezeRightThumb!: Phaser.GameObjects.Image;
  private squeezeState: SqueezeState = createSqueezeState();
  private squeezeDragging = false;
  private squeezeLastX = 0;
  private squeezeLastTime = 0;
  private squeezeStartX = 0;
  private squeezeStartTime = 0;
  private squeezeVelocity = 0;
  private readonly squeezeCardWidth = 300;
  private readonly squeezeCardHeight = 420;
  private readonly squeezeOriginX = 332;
  private readonly squeezeOriginY = 620;

  constructor() {
    super('game');
  }

  init(data: GameSceneData): void {
    this.session = new ThreeCardPokerSession({
      bankroll: readBankroll(),
      seed: data.seed,
      persistBankroll: writeBankroll,
    });
    this.revealMode = readRevealMode();
    this.cardsRevealed = true;
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#2a1214');
    ensureChipTextures(this);
    ensureTableTextures(this);
    ensureCardTextures(this);
    ensureButtonTextures(this);
    this.ensureHandTextures();
    this.drawTable();
    this.buildHud();
    this.buildCards();
    this.buildBets();
    this.buildChips();
    this.buildActions();
    this.buildSettlePanel();
    this.buildPayoutOverlay();
    this.buildJackpotOverlay();
    this.buildInspectOverlay();
    this.buildSqueezeOverlay();
    this.unsubscribeJackpot = subscribeJackpot(() => this.refresh());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribeJackpot?.();
      this.unsubscribeJackpot = null;
    });
    this.refresh();
  }

  private drawTable(): void {
    this.add.image(360, 640, 'table-felt');
    this.drawTableTitle();
    this.drawCardFrames(360, 292, 3, 1);
    this.drawCardFrames(360, 528, 3, 1);
    this.drawFeltInscriptions();
  }

  private drawTableTitle(): void {
    [-48, 0, 48].forEach((dx, index) => {
      const angle = index === 1 ? 0 : index === 0 ? -20 : 20;
      this.add
        .rectangle(360 + dx, 154, 22, 32, 0x4a1d24, 0.12)
        .setStrokeStyle(2, 0xf0d060, 0.95)
        .setAngle(angle);
      this.add
        .polygon(360 + dx, 154, [0, -6, 5, 0, 0, 6, -5, 0], 0xf0d060, 0.92)
        .setAngle(angle);
    });
    this.add
      .text(360, 184, 'THREE CARD POKER', {
        fontFamily: WESTERN_FONT,
        fontSize: '28px',
        color: '#f0d060',
      })
      .setOrigin(0.5);
  }

  private drawFeltInscriptions(): void {
    addFeltPrint(
      this,
      40,
      978,
      [
        'Six Card Bonus',
        `Royal Flush  ${SIX_CARD_BONUS_ODDS.royalFlush} to 1`,
        `Straight Flush  ${SIX_CARD_BONUS_ODDS.straightFlush} to 1`,
        `Four-of-a-Kind  ${SIX_CARD_BONUS_ODDS.fourOfAKind} to 1`,
        `Full House  ${SIX_CARD_BONUS_ODDS.fullHouse} to 1`,
        `Flush  ${SIX_CARD_BONUS_ODDS.flush} to 1`,
        `Straight  ${SIX_CARD_BONUS_ODDS.straight} to 1`,
        `Three-of-a-Kind  ${SIX_CARD_BONUS_ODDS.threeOfAKind} to 1`,
      ],
      -6,
      'left',
    );
    addFeltPrint(
      this,
      684,
      986,
      [
        'Pair Plus Pays',
        `Straight Flush  ${PAIR_PLUS_ODDS.straightFlush} to 1`,
        `Three-of-a-Kind  ${PAIR_PLUS_ODDS.threeOfAKind} to 1`,
        `Straight  ${PAIR_PLUS_ODDS.straight} to 1`,
        `Flush  ${PAIR_PLUS_ODDS.flush} to 1`,
        `Pair  ${PAIR_PLUS_ODDS.pair} to 1`,
        '',
        'Ante Bonus Pays',
        `Straight Flush  ${ANTE_BONUS_ODDS.straightFlush} to 1`,
        `Three-of-a-Kind  ${ANTE_BONUS_ODDS.threeOfAKind} to 1`,
        `Straight  ${ANTE_BONUS_ODDS.straight} to 1`,
      ],
      6,
      'right',
    );
    addArcPrint(this, 'DEALER PLAYS WITH QUEEN HIGH OR BETTER', 360, 372, 300);
  }

  private buildHud(): void {
    addCasinoLabel(this, 360, 34, 'HB POKER CLUB', 18, '#f0d48a');
    addCasinoLabel(this, 360, 52, 'Three Card Poker', 22, '#f6e7c1');
    this.bankrollText = addLabel(this, 48, 84, '', 20, '#f7f1de', 0);
    this.poolText = addLabel(this, 360, 84, '', 18, '#ffe08a');
    addButton(this, 500, 40, 88, 38, '賠率', () => this.payoutOverlay.setVisible(true), 'hud');
    addButton(this, 590, 40, 88, 38, '規則', () => {
      this.scene.pause();
      this.scene.launch('rules');
    }, 'hud');
    addButton(this, 680, 40, 88, 38, '重置', () => {
      this.session.resetChips();
      this.jackpotOverlay.setVisible(false);
      this.refresh();
    }, 'hud');
    this.messageText = addLabel(this, 220, 118, '', 16, '#f7f1de');
    this.revealModeButton = addButton(this, 620, 112, 120, 36, '咪牌', () => {
      this.revealMode = this.revealMode === 'squeeze' ? 'direct' : 'squeeze';
      writeRevealMode(this.revealMode);
      this.revealModeButton.setLabel(this.revealMode === 'squeeze' ? '咪牌' : '直接開牌');
    }, 'hud');
    this.revealModeButton.setLabel(this.revealMode === 'squeeze' ? '咪牌' : '直接開牌');
  }

  private buildCards(): void {
    addCasinoLabel(this, 360, 224, '莊家 DEALER', 14, '#f4efe4');
    this.dealerCardsLayer = this.add.container(360, 292);
    this.dealerHandText = addLabel(this, 360, 432, '', 15, '#f7f1de');
    this.communityLabel = addLabel(this, 128, 604, 'JP CARDS', 12, '#f4efe4');
    this.communityLabel.setVisible(false);
    this.jpCardFrames = this.add.container(0, 0);
    this.jpCardFrames.setVisible(false);
    this.communityLayer = this.add.container(128, 658);
    addCasinoLabel(this, 360, 456, '玩家 PLAYER', 14, '#f4efe4');
    this.playerCardsLayer = this.add.container(360, 528);
    this.playerHandText = addLabel(this, 360, 604, '', 15, '#f7f1de');
  }

  private buildBets(): void {
    this.jpSensorGlow = this.add.circle(360, 658, JP_SENSOR_RADIUS + 12, 0xff3b30, 0);
    this.jpSensor = this.add
      .image(360, 658, 'jp-sensor-dark')
      .setDisplaySize(JP_SENSOR_RADIUS * 2, JP_SENSOR_RADIUS * 2);
    this.jpSensor.setInteractive({ useHandCursor: true });
    this.jpSensor.on('pointerdown', () => {
      if (this.session.snapshot().phase === 'betting' && !this.jpAccepting) {
        this.act(() => this.session.toggleJackpot());
      }
    });
    this.jpAmountText = addLabel(this, 430, 658, '未押', 14, '#ffe08a', 0);
    this.jpStack = this.add.container(360, 658);

    drawCircleBetSpot(this, PAIR_SPOT.x, PAIR_SPOT.y, PAIR_SPOT.radius, 'Pair Plus', () =>
      this.act(() => this.session.placeBet('pairPlus')),
    );
    drawCircleBetSpot(this, SIX_CARD_SPOT.x, SIX_CARD_SPOT.y, SIX_CARD_SPOT.radius, '6 Card Bonus', () =>
      this.act(() => this.session.placeBet('sixCard')),
    );
    drawAnteSpot(this, () => this.act(() => this.session.placeBet('ante')));
    drawPlaySpot(this, () => this.onPlaySpot());
    this.pairStack = this.add.container(PAIR_SPOT.x, PAIR_SPOT.y);
    this.sixCardStack = this.add.container(SIX_CARD_SPOT.x, SIX_CARD_SPOT.y);
    this.anteStack = this.add.container(ANTE_SPOT.x, ANTE_SPOT.y);
    this.playStack = this.add.container(PLAY_SPOT.x, PLAY_SPOT.y);
    this.pairAmountText = addLabel(this, PAIR_SPOT.x, PAIR_SPOT.y - PAIR_SPOT.radius - 16, '0', 14, '#ffe08a');
    this.sixCardAmountText = addLabel(this, SIX_CARD_SPOT.x, SIX_CARD_SPOT.y - SIX_CARD_SPOT.radius - 16, '0', 14, '#ffe08a');
    this.anteAmountText = addLabel(this, ANTE_SPOT.x + ANTE_SPOT.halfW + 22, ANTE_SPOT.y, '0', 14, '#ffe08a', 0);
    this.playAmountText = addLabel(this, PLAY_SPOT.x + PLAY_SPOT.box / 2 + 22, PLAY_SPOT.y, '', 14, '#ffe08a', 0);
    this.jpAmountText.setPosition(360 + JP_SENSOR_RADIUS + 28, 658);
  }

  private onPlaySpot(): void {
    const snap = this.session.snapshot();
    if (snap.phase === 'decision' && this.cardsRevealed) {
      this.act(() => this.session.playHand());
      return;
    }
    this.messageText.setText('看牌後才可在 Play 區跟注。');
  }

  private drawJackpotCardFrames(visible: boolean): void {
    this.jpCardFrames.removeAll(true);
    this.jpCardFrames.setVisible(visible);
    if (!visible) {
      return;
    }
    const scale = 0.48;
    const width = CARD_DISPLAY_WIDTH * scale;
    const height = CARD_DISPLAY_HEIGHT * scale;
    const gap = 12 * scale;
    const total = 2 * width + gap;
    for (let index = 0; index < 2; index += 1) {
      const x = 128 - total / 2 + width / 2 + index * (width + gap);
      const frame = this.add
        .rectangle(x, 658, width + 6, height + 6)
        .setStrokeStyle(2, 0xd21f2b, 0.95)
        .setFillStyle(0x4a1d24, 0);
      this.jpCardFrames.add(frame);
    }
  }

  private drawCardFrames(cx: number, cy: number, count: number, scale: number): void {
    const width = CARD_DISPLAY_WIDTH * scale;
    const height = CARD_DISPLAY_HEIGHT * scale;
    const gap = 12 * scale;
    const total = count * width + (count - 1) * gap;
    for (let index = 0; index < count; index += 1) {
      const x = cx - total / 2 + width / 2 + index * (width + gap);
      this.add
        .rectangle(x, cy, width + 8, height + 8)
        .setStrokeStyle(2, 0xd21f2b, 0.95)
        .setFillStyle(0x4a1d24, 0);
    }
  }

  private buildChips(): void {
    this.chipLayer = this.add.container(0, 0);
    const hint = addLabel(this, 360, 1088, '選擇籌碼後再點注區', 16, '#f0d48a');
    this.chipLayer.add(hint);
    CHIP_DENOMINATIONS.forEach((chip, index) => {
      const x = 180 + index * 180;
      const glow = this.add.circle(x, 1146, 54, 0xffe08a, 0);
      const image = this.add.image(x, 1146, chipTextureKey(chip)).setDisplaySize(96, 96);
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
    this.clearButton = addButton(this, 130, 1234, 180, 64, '清除', () => {
      this.act(() => this.session.clearBets());
    });
    this.startButton = addButton(this, 360, 1234, 180, 64, '開始', () => {
      this.onStart();
    });
    this.rebetButton = addButton(this, 590, 1234, 180, 64, '重複下注', () => {
      this.act(() => this.session.rebet());
    });
    this.foldButton = addButton(this, 200, 1234, 210, 64, '棄牌', () => {
      this.act(() => this.session.fold());
    });
    this.playButton = addButton(this, 520, 1234, 210, 64, '跟注 Play', () => {
      this.act(() => this.session.playHand());
    });
    this.nextButton = addButton(this, 200, 1234, 210, 64, '下一局', () => {
      this.jackpotOverlay.setVisible(false);
      this.act(() => this.session.nextRound());
    });
  }

  private buildSettlePanel(): void {
    this.settlePanel = this.add.container(0, 0);
    this.settlePanel.setDepth(8);
    this.settlePanel.setVisible(false);
  }

  private buildPayoutOverlay(): void {
    const dim = this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.62).setInteractive();
    const panel = this.add.rectangle(360, 640, 640, 1080, 0x10261c, 0.98).setStrokeStyle(3, 0xd4b15a);
    const title = this.add
      .text(360, 140, '賠率表', {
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
      .text(360, 188, lines.join('\n'), {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#f7f1de',
        align: 'center',
        lineSpacing: 3,
      })
      .setOrigin(0.5, 0);

    const close = addButton(this, 360, 1148, 220, 60, '關閉', () => {
      this.payoutOverlay.setVisible(false);
    }, 'close');

    this.payoutOverlay = this.add.container(0, 0, [dim, panel, title, body, close.container]);
    this.payoutOverlay.setDepth(20);
    this.payoutOverlay.setVisible(false);
    dim.on('pointerdown', () => this.payoutOverlay.setVisible(false));
  }

  private buildJackpotOverlay(): void {
    const dim = this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.7).setInteractive();
    const panel = this.add.rectangle(360, 560, 620, 420, 0x1a120c, 0.96).setStrokeStyle(3, 0xd4b15a);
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
    const close = addButton(this, 360, 700, 220, 60, '關閉', () => {
      this.jackpotOverlay.setVisible(false);
    }, 'close');
    this.jackpotOverlay = this.add.container(0, 0, [dim, panel, title, this.jackpotWinText, close.container]);
    this.jackpotOverlay.setDepth(30);
    this.jackpotOverlay.setVisible(false);
  }

  private buildInspectOverlay(): void {
    const dim = this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.72).setInteractive();
    this.inspectImage = this.add.image(360, 620, this.cardBackKey).setDisplaySize(460, 644);
    const hint = addLabel(this, 360, 980, '點一下關閉', 20, '#f4e4b3');
    this.inspectOverlay = this.add.container(0, 0, [dim, this.inspectImage, hint]);
    this.inspectOverlay.setDepth(40);
    this.inspectOverlay.setVisible(false);
    dim.on('pointerdown', () => this.inspectOverlay.setVisible(false));
    this.inspectImage.setInteractive({ useHandCursor: true });
    this.inspectImage.on('pointerdown', () => this.inspectOverlay.setVisible(false));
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

  update(time: number): void {
    if (!this.squeezeOverlay?.visible || this.squeezeState.stage !== 'catch') {
      return;
    }
    const next = tickSqueeze(this.squeezeState, performance.now(), this.squeezeConfig());
    void time;
    if (next.stage !== this.squeezeState.stage) {
      this.squeezeState = next;
    }
  }

  private onStart(): void {
    if (this.jpAccepting) {
      return;
    }
    const before = this.session.snapshot();
    const result = this.session.start();
    if (!result.ok) {
      this.refresh();
      return;
    }
    if (!before.jackpotBet) {
      this.refresh();
      return;
    }
    this.jpAccepting = true;
    this.displayedPool = before.jackpotPool.amount;
    this.messageText.setText('莊家收走 JP 籌碼');
    this.refresh();
    this.playJackpotCollect(() => {
      this.jpAccepting = false;
      this.refresh();
      this.tickPool(before.jackpotPool.amount, this.session.snapshot().jackpotPool.amount, () => {
        this.displayedPool = null;
        this.refresh();
      });
    });
  }

  private playJackpotCollect(onDone: () => void): void {
    const chip = this.add
      .image(360, 658, chipTextureKey(100))
      .setDisplaySize(SPOT_CHIP_SIZE, SPOT_CHIP_SIZE)
      .setDepth(12);
    this.jpStack.removeAll(true);
    this.tweens.add({
      targets: chip,
      x: 360,
      y: 292,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        chip.destroy();
        onDone();
      },
    });
  }

  private tickPool(from: number, to: number, onDone: () => void): void {
    const state = { value: from };
    this.tweens.add({
      targets: state,
      value: to,
      duration: 480,
      ease: 'Sine.easeOut',
      onUpdate: () => {
        this.displayedPool = Math.round(state.value);
        this.poolText.setText(`共用彩池 JP  ${formatAmount(this.displayedPool)}`);
      },
      onComplete: () => {
        this.poolText.setText(`共用彩池 JP  ${formatAmount(to)}`);
        onDone();
      },
    });
  }

  private refresh(): void {
    const snap = this.session.snapshot();
    if (snap.phase === 'betting') {
      this.cardsRevealed = true;
      this.squeezeOverlay?.setVisible(false);
      this.jpAccepting = false;
      this.displayedPool = null;
      this.jpCardsFaceUp = false;
      this.jpRevealRunning = false;
    }
    const holdingDeal = this.jpAccepting || this.displayedPool !== null;
    const sensorHolding = this.jpAccepting;
    if (
      !holdingDeal &&
      this.lastPhase === 'betting' &&
      (snap.phase === 'decision' || snap.phase === 'settled')
    ) {
      this.beginReveal(snap.playerCards);
    }
    this.cardBackKey = cardBackTextureKey(snap.cardBack);
    const poolAmount = this.displayedPool ?? snap.jackpotPool.amount;
    this.poolText.setText(`共用彩池 JP  ${formatAmount(poolAmount)}`);
    this.bankrollText.setText(`籌碼 ${formatAmount(snap.bankroll)}`);
    this.messageText.setText(
      this.jpAccepting
        ? '莊家收走 JP 籌碼'
        : this.displayedPool !== null
          ? 'JP 押注成功'
          : snap.phase === 'settled'
            ? ''
            : snap.message,
    );
    this.anteAmountText.setText(formatAmount(snap.ante));
    this.pairAmountText.setText(formatAmount(snap.pairPlus));
    this.playAmountText.setText(snap.play > 0 ? formatAmount(snap.play) : '');
    this.jpAmountText.setText(snap.jackpotBet ? formatAmount(JACKPOT_WAGER) : '未押');
    this.sixCardAmountText.setText(formatAmount(snap.sixCard));
    const sensor = jackpotSensorLook({
      phase: snap.phase,
      jackpotBet: snap.jackpotBet,
      accepting: sensorHolding,
    });
    const lit = sensor === 'lit';
    this.jpSensorGlow.setFillStyle(0xff3b30, lit ? 0.55 : 0);
    this.jpSensor.setTexture(lit ? 'jp-sensor-lit' : 'jp-sensor-dark');
    this.jpSensor.setDisplaySize(JP_SENSOR_RADIUS * 2, JP_SENSOR_RADIUS * 2);

    if (holdingDeal) {
      this.dealerCardsLayer.removeAll(true);
      this.playerCardsLayer.removeAll(true);
      this.communityLayer.removeAll(true);
      this.communityLabel.setVisible(false);
    } else {
      this.renderCards(this.dealerCardsLayer, snap.dealerCards, snap.phase === 'settled');
      if (snap.playerCards.length === 3 && !this.cardsRevealed) {
        this.renderStackedPlayerCards(snap.playerCards);
      } else {
        this.renderCards(this.playerCardsLayer, snap.playerCards, true);
      }
    }
    const showJackpotCards =
      !holdingDeal &&
      Boolean(snap.jackpotBet || snap.jackpot?.wagered) &&
      snap.communityCards.length === 2;
    this.communityLabel.setVisible(showJackpotCards);
    this.drawJackpotCardFrames(showJackpotCards);
    if (showJackpotCards) {
      this.renderCards(
        this.communityLayer,
        snap.communityCards,
        this.jpCardsFaceUp,
        2,
        0.48,
      );
    } else {
      this.communityLayer.removeAll(true);
    }

    this.playerHandText.setText(
      this.cardsRevealed && snap.playerHand ? `玩家：${formatHand3(snap.playerHand)}` : '',
    );
    if (snap.phase === 'settled' && snap.dealerHand) {
      const qualify = snap.settlement?.dealerQualified ? '合格' : '不合格';
      this.dealerHandText.setText(`莊家：${formatHand3(snap.dealerHand)}（${qualify}）`);
    } else {
      this.dealerHandText.setText('');
    }

    this.chipButtons.forEach(({ chip, image, glow }) => {
      const selected = chip === snap.selectedChip;
      image.setDisplaySize(selected ? 108 : 96, selected ? 108 : 96);
      image.y = selected ? 1134 : 1146;
      glow.setPosition(image.x, image.y);
      glow.setFillStyle(0xffe08a, selected ? 0.28 : 0);
      glow.setStrokeStyle(selected ? 4 : 0, 0xfff3c4, selected ? 0.95 : 0);
    });
    this.renderBetStack(this.anteStack, snap.ante);
    this.renderBetStack(this.pairStack, snap.pairPlus);
    this.renderBetStack(this.playStack, snap.play);
    this.renderBetStack(
      this.jpStack,
      snap.jackpotBet && snap.phase === 'betting' ? JACKPOT_WAGER : 0,
    );
    this.renderBetStack(this.sixCardStack, snap.sixCard);

    const betting = snap.phase === 'betting';
    const decision = snap.phase === 'decision';
    const settled = snap.phase === 'settled';
    const canAct = this.cardsRevealed && !holdingDeal && !snap.jackpotPending && !this.jpRevealRunning;
    this.clearButton.setVisible(betting);
    this.startButton.setVisible(betting);
    this.rebetButton.setVisible(betting || settled);
    this.rebetButton.setEnabled(Boolean(snap.lastBets) && (betting || settled));
    this.foldButton.setVisible(decision && canAct);
    this.playButton.setVisible(decision && canAct);
    this.nextButton.setVisible(settled && canAct);
    this.rebetButton.setVisible((betting || settled) && canAct);
    if (settled) {
      this.rebetButton.setPosition(520, 1234);
      this.nextButton.setPosition(200, 1234);
    } else {
      this.rebetButton.setPosition(590, 1234);
    }

    this.renderSettlePanel(settled && this.cardsRevealed && !holdingDeal);
    this.chipLayer.setVisible(betting);

    if (!holdingDeal && this.lastPhase === 'betting' && (decision || settled)) {
      this.animateDeal();
    }
    if ((this.lastPhase === 'decision' || this.lastPhase === 'betting') && settled && !holdingDeal) {
      this.animateFlip();
      this.animatePayout();
    }
    if (!holdingDeal) {
      this.lastPhase = snap.phase;
    }
    if (settled && snap.jackpotPending && this.cardsRevealed && !holdingDeal && !this.jpRevealRunning) {
      this.startJackpotReveal();
    }
  }

  private startJackpotReveal(): void {
    this.jpRevealRunning = true;
    this.time.delayedCall(700, () => {
      this.flipJackpotCards(() => {
        this.session.revealJackpot();
        this.jpCardsFaceUp = true;
        this.jpRevealRunning = false;
        const snap = this.session.snapshot();
        if (snap.jackpot?.resolution?.win && snap.jackpot.hand) {
          this.jackpotWinText.setText(
            `${formatHand5(snap.jackpot.hand)}\n贏得 ${formatAmount(snap.jackpot.returned)}`,
          );
          this.jackpotOverlay.setVisible(true);
        }
        this.refresh();
      });
    });
  }

  private flipJackpotCards(onDone: () => void): void {
    const cards = this.communityLayer.list.slice() as Phaser.GameObjects.Container[];
    if (cards.length === 0) {
      onDone();
      return;
    }
    cards.forEach((card, index) => {
      this.tweens.add({
        targets: card,
        scaleX: 0.08,
        duration: 180,
        delay: index * 280,
        ease: 'Sine.easeIn',
        onComplete: () => {
          card.scaleX = 1;
          if (index === cards.length - 1) {
            this.jpCardsFaceUp = true;
            this.renderCards(
              this.communityLayer,
              this.session.snapshot().communityCards,
              true,
              2,
              0.48,
            );
            this.communityLayer.list.forEach((child, childIndex) => {
              const view = child as Phaser.GameObjects.Container;
              view.scaleX = 0.08;
              this.tweens.add({
                targets: view,
                scaleX: 1,
                duration: 180,
                delay: childIndex * 280,
                ease: 'Sine.easeOut',
                onComplete: () => {
                  if (childIndex === this.communityLayer.list.length - 1) {
                    onDone();
                  }
                },
              });
            });
          }
        },
      });
    });
  }

  private renderSettlePanel(settled: boolean): void {
    this.settlePanel.removeAll(true);
    this.settlePanel.setVisible(settled);
    if (!settled) {
      return;
    }
    const snap = this.session.snapshot();
    const settlement = snap.settlement;
    if (!settlement) {
      return;
    }

    const panel = this.add.rectangle(360, 1044, 664, 284, 0x071910, 1).setStrokeStyle(2, 0xd4b15a);
    const title = this.add
      .text(360, 918, '本局結算', {
        fontFamily: FONT_FAMILY,
        fontSize: '22px',
        color: '#f4d27a',
      })
      .setOrigin(0.5);
    this.settlePanel.add([panel, title]);

    const rows: Array<{ label: string; bet: BetSettlement | null; skipped?: string }> = [
      { label: 'Ante', bet: settlement.ante },
      { label: 'Play', bet: settlement.play, skipped: settlement.folded ? '已棄牌' : '未跟注' },
      { label: 'Ante Bonus', bet: settlement.anteBonus, skipped: '無' },
      { label: 'Pair Plus', bet: settlement.pairPlus },
      { label: '6-Card Bonus', bet: settlement.sixCard },
    ];
    rows.forEach((row, index) => {
      this.addSettleRow(942 + index * 20, row.label, row.bet, row.skipped);
    });

    let extraY = 1048;
    if (settlement.sixCardHand) {
      const caption = this.add
        .text(52, extraY, `6 Card 最佳五張  ${formatHand5(settlement.sixCardHand)}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '16px',
          color: '#f7f1de',
        })
        .setOrigin(0, 0.5);
      this.settlePanel.add(caption);
      this.addMiniCards(settlement.sixCardHand.cards, 392, extraY, 32);
      extraY += 40;
    }

    if (snap.jackpotPending) {
      this.addSettleAmountRow(extraY, 'JP  開牌中', 0, true);
      extraY += 28;
    } else if (snap.jackpot?.wagered) {
      const jpCards = [...snap.playerCards, ...snap.communityCards];
      const caption = this.add
        .text(52, extraY, 'JP 牌型：玩家 3 張 + JP 2 張', {
          fontFamily: FONT_FAMILY,
          fontSize: '16px',
          color: '#f7f1de',
        })
        .setOrigin(0, 0.5);
      this.settlePanel.add(caption);
      extraY += 28;
      this.addMiniCards(jpCards, 68, extraY, 26);
      extraY += 36;
      const jpNet = snap.jackpot.net;
      const jpLabel = snap.jackpot.foldedOut
        ? `棄牌不賠  ${snap.jackpot.hand ? formatHand5(snap.jackpot.hand) : ''}`
        : snap.jackpot.hand
          ? formatHand5(snap.jackpot.hand)
          : '';
      this.addSettleAmountRow(extraY, `JP  ${jpLabel}`, jpNet);
      extraY += 28;
    } else {
      this.addSettleAmountRow(extraY, 'JP  未參加', 0, true);
      extraY += 28;
    }

    const total = settlement.mainNet + (snap.jackpotPending ? 0 : (snap.jackpot?.net ?? 0));
    const totalText = this.add
      .text(360, 1142, `本局合計  ${signedAmount(total)}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '28px',
        color: total > 0 ? '#8fdf9a' : total < 0 ? '#ff8a80' : '#f4e4b3',
      })
      .setOrigin(0.5);
    this.settlePanel.add(totalText);
  }

  private addSettleRow(y: number, label: string, bet: BetSettlement | null, skipped = '未下注'): void {
    const name = this.add
      .text(56, y, label, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#f7f1de',
      })
      .setOrigin(0, 0.5);
    let result = skipped;
    let amount = '';
    let color = '#d7c48a';
    if (bet && bet.result !== 'none') {
      result = bet.result === 'win' ? '贏' : bet.result === 'lose' ? '輸' : '退回';
      amount = signedAmount(bet.net);
      color = bet.net > 0 ? '#8fdf9a' : bet.net < 0 ? '#ff8a80' : '#f4e4b3';
    }
    const resultText = this.add
      .text(430, y, result, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color,
      })
      .setOrigin(0.5);
    const amountText = this.add
      .text(664, y, amount, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color,
      })
      .setOrigin(1, 0.5);
    this.settlePanel.add([name, resultText, amountText]);
  }

  private addSettleAmountRow(y: number, label: string, net: number, muted = false): void {
    const color = muted ? '#d7c48a' : net > 0 ? '#8fdf9a' : net < 0 ? '#ff8a80' : '#f4e4b3';
    const name = this.add
      .text(56, y, label, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#f7f1de',
      })
      .setOrigin(0, 0.5);
    const amount = this.add
      .text(664, y, muted ? '' : signedAmount(net), {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color,
      })
      .setOrigin(1, 0.5);
    this.settlePanel.add([name, amount]);
  }

  private addMiniCards(cards: readonly Card[], x: number, y: number, width: number): void {
    const height = width * (CARD_DISPLAY_HEIGHT / CARD_DISPLAY_WIDTH);
    cards.forEach((card, index) => {
      const image = this.add
        .image(x + index * (width + 6), y, cardTextureKey(card))
        .setDisplaySize(width, height);
      this.settlePanel.add(image);
    });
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
    [this.anteStack, this.pairStack, this.playStack, this.jpStack, this.sixCardStack].forEach((stack) => {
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

  private renderBetStack(layer: Phaser.GameObjects.Container, amount: number, size = SPOT_CHIP_SIZE): void {
    layer.removeAll(true);
    if (amount <= 0) {
      return;
    }
    const chips = breakdownAmount(amount).slice(0, 6);
    chips.forEach((chip, index) => {
      const image = this.add.image(0, -index * 8, chipTextureKey(chip)).setDisplaySize(size, size);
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
    const width = CARD_DISPLAY_WIDTH * scale;
    const gap = 12 * scale;
    const total = count * width + (count - 1) * gap;
    cards.forEach((card, index) => {
      const x = -total / 2 + width / 2 + index * (width + gap);
      const cardView = this.createCard(x, 0, card, faceUp);
      cardView.setScale(scale);
      layer.add(cardView);
    });
  }

  private renderStackedPlayerCards(cards: readonly Card[]): void {
    this.playerCardsLayer.removeAll(true);
    const top = cards[0];
    const stack = this.createCard(0, 0, top, true);
    stack.list.forEach((child) => {
      const image = child as Phaser.GameObjects.Image;
      image.off('pointerdown');
      image.setInteractive({ useHandCursor: true });
      image.on('pointerdown', () => this.openSqueeze(cards));
    });
    this.playerCardsLayer.add(stack);
  }

  private beginReveal(cards: readonly Card[]): void {
    if (cards.length !== 3) {
      this.cardsRevealed = true;
      return;
    }
    if (this.revealMode === 'direct') {
      this.cardsRevealed = true;
      return;
    }
    this.cardsRevealed = false;
    this.messageText.setText('發牌完成，開始咪牌。');
    this.time.delayedCall(640, () => {
      if (this.revealMode === 'squeeze' && !this.cardsRevealed) {
        this.openSqueeze(cards);
      }
    });
  }

  private ensureHandTextures(): void {
    if (!this.textures.exists('hand-left-back')) {
      this.textures.addCanvas('hand-left-back', drawLeftHandBack());
    }
    if (!this.textures.exists('hand-left-thumb')) {
      this.textures.addCanvas('hand-left-thumb', drawLeftThumb());
    }
    if (!this.textures.exists('hand-right-back')) {
      this.textures.addCanvas('hand-right-back', drawRightHandBack());
    }
    if (!this.textures.exists('hand-right-thumb')) {
      this.textures.addCanvas('hand-right-thumb', drawRightThumb());
    }
  }

  private buildSqueezeOverlay(): void {
    const dim = this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.78).setInteractive();
    this.squeezeCardImages = [2, 1, 0].map((index) =>
      this.add
        .image(this.squeezeOriginX, this.squeezeOriginY, this.cardBackKey)
        .setDisplaySize(this.squeezeCardWidth, this.squeezeCardHeight)
        .setData('cardIndex', index)
        .setInteractive({ useHandCursor: true }),
    );
    this.squeezeLeftHand = this.add.image(0, 0, 'hand-left-back').setDisplaySize(320, 372);
    this.squeezeRightHand = this.add.image(0, 0, 'hand-right-back').setDisplaySize(168, 280);
    this.squeezeLeftThumb = this.add.image(0, 0, 'hand-left-thumb').setDisplaySize(168, 78);
    this.squeezeRightThumb = this.add.image(0, 0, 'hand-right-thumb').setDisplaySize(86, 168);
    const hint = addLabel(this, 360, 1040, '往右慢慢拉；快速右滑結束咪牌', 18, '#f4e4b3');
    const openAll = addButton(this, 360, 1120, 200, 56, '全部打開', () => this.completeSqueeze(), 'close');
    this.squeezeOverlay = this.add.container(0, 0, [
      dim,
      this.squeezeLeftHand,
      this.squeezeRightHand,
      ...this.squeezeCardImages,
      this.squeezeLeftThumb,
      this.squeezeRightThumb,
      hint,
      openAll.container,
    ]);
    this.squeezeOverlay.setDepth(50);
    this.squeezeOverlay.setVisible(false);

    const beginDrag = (pointer: Phaser.Input.Pointer) => {
      this.squeezeDragging = true;
      this.squeezeLastX = pointer.x;
      this.squeezeLastTime = performance.now();
      this.squeezeStartX = pointer.x;
      this.squeezeStartTime = performance.now();
      this.squeezeVelocity = 0;
    };
    dim.on('pointerdown', beginDrag);
    this.squeezeCardImages.forEach((image) => image.on('pointerdown', beginDrag));
    this.squeezeLeftHand.setInteractive();
    this.squeezeLeftThumb.setInteractive();
    this.squeezeRightHand.setInteractive();
    this.squeezeRightThumb.setInteractive();
    this.squeezeLeftHand.on('pointerdown', beginDrag);
    this.squeezeLeftThumb.on('pointerdown', beginDrag);
    this.squeezeRightHand.on('pointerdown', beginDrag);
    this.squeezeRightThumb.on('pointerdown', beginDrag);
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.squeezeDragging || !this.squeezeOverlay.visible) {
        return;
      }
      const now = performance.now();
      const dt = Math.max(1, now - this.squeezeLastTime);
      const dx = pointer.x - this.squeezeLastX;
      this.squeezeVelocity = dx / dt;
      this.squeezeState = dragSqueeze(
        this.squeezeState,
        dx,
        this.squeezeVelocity,
        now,
        this.squeezeConfig(),
      );
      if (this.squeezeState.catchTriggered && this.squeezeState.stage === 'catch') {
        this.pulseCatch();
      }
      this.squeezeLastX = pointer.x;
      this.squeezeLastTime = now;
      this.layoutSqueezeCards();
      if (this.squeezeState.stage === 'done') {
        this.completeSqueeze();
      }
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!this.squeezeDragging) {
        return;
      }
      this.squeezeDragging = false;
      const elapsed = Math.max(1, performance.now() - this.squeezeStartTime);
      const flingVelocity = Math.max(this.squeezeVelocity, (pointer.x - this.squeezeStartX) / elapsed);
      const flicked = pointer.x - this.squeezeStartX > 90 && elapsed < 280;
      if ((flingVelocity >= SQUEEZE_FLING_VELOCITY || flicked) && pointer.x - this.squeezeStartX > 24) {
        this.squeezeState = finishSqueeze(this.squeezeState, this.squeezeConfig());
        this.completeSqueeze();
        return;
      }
      this.squeezeState = releaseSqueeze(this.squeezeState);
      this.layoutSqueezeCards();
    });
  }

  private squeezeConfig() {
    return {
      cardWidth: this.squeezeCardWidth,
      catchRatio: SQUEEZE_CATCH_RATIO,
      maxPeekRatio: SQUEEZE_MAX_PEEK_RATIO,
      catchPauseMs: SQUEEZE_CATCH_PAUSE_MS,
      flingVelocity: SQUEEZE_FLING_VELOCITY,
    };
  }

  private openSqueeze(cards: readonly Card[]): void {
    if (this.revealMode !== 'squeeze' || cards.length !== 3) {
      return;
    }
    this.squeezeState = createSqueezeState();
    this.catchPulsed = false;
    this.squeezeCardImages.forEach((image, drawIndex) => {
      const card = cards[2 - drawIndex];
      image.setTexture(cardTextureKey(card));
      image.setDisplaySize(this.squeezeCardWidth, this.squeezeCardHeight);
    });
    this.layoutSqueezeCards();
    this.squeezeOverlay.setVisible(true);
  }

  private layoutSqueezeCards(): void {
    const offsets = [0, this.squeezeState.card2X, this.squeezeState.card1X];
    this.squeezeCardImages.forEach((image, drawIndex) => {
      image.setPosition(this.squeezeOriginX + offsets[drawIndex], this.squeezeOriginY);
    });
    const left = this.squeezeOriginX - this.squeezeCardWidth / 2;
    const right = this.squeezeOriginX + this.squeezeCardWidth / 2;
    const bottom = this.squeezeOriginY + this.squeezeCardHeight / 2;
    const push = this.squeezeState.card1X;
    this.squeezeLeftHand.setPosition(left + 18, bottom + 28);
    this.squeezeLeftThumb.setPosition(left + 62, this.squeezeOriginY - 2);
    this.squeezeRightHand.setPosition(right - 36 + push, this.squeezeOriginY + 70);
    this.squeezeRightThumb.setPosition(right - 6 + push, this.squeezeOriginY - 18);
  }

  private catchPulsed = false;

  private pulseCatch(): void {
    if (this.catchPulsed) {
      return;
    }
    this.catchPulsed = true;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(30);
    }
    this.cameras.main.shake(80, 0.002);
  }

  private completeSqueeze(): void {
    this.squeezeOverlay.setVisible(false);
    this.squeezeDragging = false;
    this.cardsRevealed = true;
    this.refresh();
  }

  private createCard(x: number, y: number, card: Card, faceUp: boolean): Phaser.GameObjects.Container {
    const key = faceUp ? cardTextureKey(card) : this.cardBackKey;
    const image = this.add.image(0, 0, key).setDisplaySize(CARD_DISPLAY_WIDTH, CARD_DISPLAY_HEIGHT);
    if (faceUp) {
      image.setInteractive({ useHandCursor: true });
      image.on('pointerdown', () => {
        if (!this.cardsRevealed && this.revealMode === 'squeeze') {
          this.openSqueeze(this.session.snapshot().playerCards);
          return;
        }
        this.inspectImage.setTexture(key);
        this.inspectImage.setDisplaySize(460, 644);
        this.inspectOverlay.setVisible(true);
      });
    }
    return this.add.container(x, y, [image]);
  }
}
