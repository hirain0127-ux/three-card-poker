import Phaser from 'phaser';
import {
  CHIP_DENOMINATIONS,
  DESIGN_OFFSET_Y,
  FONT_FAMILY,
  GAME_HEIGHT,
  JACKPOT_WAGER,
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
import { ThreeCardPokerSession, type ClearableSpot } from '../game/session';
import { AutoSqueeze } from '../game/autoSqueeze';
import { cardBackTextureKey } from '../game/cardBack';
import { jackpotSensorLook } from '../game/jackpotSensor';
import { nextReveal } from '../game/reveal';
import { readRevealMode, writeRevealMode, type RevealMode } from '../game/squeezeSettings';
import { subscribeJackpot } from '../jackpot/sharedJackpot';
import { type Card } from '../rules/cards';
import { formatHand3 } from '../rules/hand3';
import { HAND5_NAME } from '../rules/hand5';
import {
  CARD_DISPLAY_HEIGHT,
  CARD_DISPLAY_WIDTH,
  cardTextureKey,
  ensureCardTextures,
  ensureLargeCardTexture,
  releaseLargeCardTextures,
} from '../ui/cards';
import { breakdownAmount, chipTextureKey, ensureChipTextures } from '../ui/chips';
import { signedAmount } from '../ui/format';
import { addArcPrint, addFeltPrint } from '../ui/feltPrint';
import { preloadHands } from '../ui/hands';
import { addBalance, type BalanceView } from '../ui/balance';
import { BetPressInput } from '../ui/betPressInput';
import { fitCamera } from '../ui/hiDpi';
import { RevealView } from '../ui/revealView';
import { jackpotShow } from '../ui/jackpotShow';
import { SETTLE_PANEL_H, settlementSummary, verdictOf, verdictWord } from '../ui/settlement';
import { footerButtons } from '../ui/footerButtons';
import { SHARED_FOOTER, SHARED_SETTLE } from '../ui/sharedLayout';
import { SqueezeView } from '../ui/squeezeView';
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
import { JP_SENSOR_RADIUS, LAYOUT, SPOT_CHIP_SIZE } from '../ui/tableLayout';
import { SERIF_FONT, addButton, addCasinoLabel, addLabel, ensureButtonTextures, type ButtonHandle } from '../ui/widgets';

const CARD_GAP = LAYOUT.cardGap;
const ROW_LEFT = LAYOUT.rowLeft;
const ROW_RIGHT = LAYOUT.rowRight;
const DEALER_Y = LAYOUT.dealerY;
const PLAYER_Y = LAYOUT.playerY;
const JP_Y = LAYOUT.jpY;
const JP_CARDS = LAYOUT.jpCards;

interface GameSceneData {
  seed?: number;
}

export class GameScene extends Phaser.Scene {
  private session!: ThreeCardPokerSession;
  private unsubscribeJackpot: (() => void) | null = null;
  private poolText!: Phaser.GameObjects.Text;
  private balance!: BalanceView;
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
  /** 莊家與 JP 的牌是否已經翻完放回桌面。 */
  private dealerRevealed = false;
  private jpRevealed = false;
  private revealing: 'dealer' | 'jackpot' | null = null;
  private cardBackKey = cardBackTextureKey('red');
  private settlePanel?: Phaser.GameObjects.Container;
  /** 目前面板是哪一局、JP 開了沒。同一份結算只彈一次。 */
  private settleKey = '';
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
  private betPress!: BetPressInput<ClearableSpot>;
  private startButton!: ButtonHandle;
  private clearButton!: ButtonHandle;
  private rebetButton!: ButtonHandle;
  private playButton!: ButtonHandle;
  private foldButton!: ButtonHandle;
  private nextButton!: ButtonHandle;
  private payoutOverlay!: Phaser.GameObjects.Container;
  private inspectOverlay!: Phaser.GameObjects.Container;
  private inspectImage!: Phaser.GameObjects.Image;
  private lastPhase: string | null = null;
  private revealMode: RevealMode = 'squeeze';
  private cardsRevealed = true;
  private revealModeButton!: ButtonHandle;
  private squeeze?: SqueezeView;
  private readonly autoSqueeze = new AutoSqueeze({
    delay: (ms, run) => this.time.delayedCall(ms, run),
    openSqueeze: () => {
      const { playerCards, cardBack } = this.session.snapshot();
      this.squeeze?.open(playerCards, cardBack);
      this.refresh();
    },
    showCards: () => {
      this.cardsRevealed = true;
    },
  });
  private reveal?: RevealView;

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

  preload(): void {
    preloadHands(this);
  }

  create(): void {
    fitCamera(this);
    this.cameras.main.setBackgroundColor('#2a1214');
    ensureChipTextures(this);
    ensureTableTextures(this);
    ensureCardTextures(this);
    ensureButtonTextures(this);
    this.drawTable();
    this.buildHud();
    this.buildCards();
    this.buildBets();
    this.buildChips();
    this.buildActions();
    this.buildPayoutOverlay();
    this.buildInspectOverlay();
    this.squeeze = new SqueezeView(this, {
      table: { x: 360, y: PLAYER_Y },
      tableGap: CARD_GAP,
      onDone: () => {
        this.cardsRevealed = true;
        this.refresh();
      },
    });
    this.reveal = new RevealView(this);
    this.unsubscribeJackpot = subscribeJackpot(() => this.refresh());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribeJackpot?.();
      this.unsubscribeJackpot = null;
    });
    this.refresh();
  }

  private drawTable(): void {
    this.add.image(360, GAME_HEIGHT / 2, 'table-felt');
    this.drawTableTitle();
    this.drawCardFrames(360, DEALER_Y, 3, 1);
    this.drawCardFrames(360, PLAYER_Y, 3, 1);
    this.drawFeltInscriptions();
  }

  private drawTableTitle(): void {
    const y = LAYOUT.titleY;
    [-200, 200].forEach((dx) => {
      [-15, 0, 15].forEach((offset) => {
        const angle = offset * 1.3;
        const cardY = y + Math.abs(offset) / 5;
        this.add
          .rectangle(360 + dx + offset, cardY, 15, 22, 0x4a1d24, 1)
          .setStrokeStyle(2, 0xf0d060, 0.95)
          .setAngle(angle);
        this.add
          .polygon(360 + dx + offset, cardY, [0, -5, 4, 0, 0, 5, -4, 0], 0xf0d060, 0.92)
          .setAngle(angle);
      });
    });
    this.add
      .text(360, y, 'THREE CARD POKER', {
        fontFamily: WESTERN_FONT,
        fontSize: '28px',
        color: '#f0d060',
      })
      .setOrigin(0.5);
  }

  private drawFeltInscriptions(): void {
    addFeltPrint(
      this,
      28,
      LAYOUT.prints.sixCardY,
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
      -3,
      'left',
    );
    addFeltPrint(
      this,
      696,
      LAYOUT.prints.pairY,
      [
        'Pair Plus Pays',
        `Straight Flush  ${PAIR_PLUS_ODDS.straightFlush} to 1`,
        `Three-of-a-Kind  ${PAIR_PLUS_ODDS.threeOfAKind} to 1`,
        `Straight  ${PAIR_PLUS_ODDS.straight} to 1`,
        `Flush  ${PAIR_PLUS_ODDS.flush} to 1`,
        `Pair  ${PAIR_PLUS_ODDS.pair} to 1`,
      ],
      3,
      'right',
    ).setScale(LAYOUT.prints.pairScale);
    addFeltPrint(
      this,
      28,
      LAYOUT.prints.anteBonusY,
      [
        'Ante Bonus Pays',
        `Straight Flush  ${ANTE_BONUS_ODDS.straightFlush} to 1`,
        `Three-of-a-Kind  ${ANTE_BONUS_ODDS.threeOfAKind} to 1`,
        `Straight  ${ANTE_BONUS_ODDS.straight} to 1`,
      ],
      -3,
      'left',
    );
    addArcPrint(this, 'DEALER PLAYS WITH QUEEN HIGH OR BETTER', 360, LAYOUT.arcY, ROW_RIGHT - ROW_LEFT - 30, 9);
  }

  private buildHud(): void {
    this.balance = addBalance(this, GAME_HEIGHT);
    this.poolText = addLabel(this, 690, 76, '', 22, '#ffe08a', 1);
    this.messageText = addLabel(this, 30, 76, '', 18, '#f7f1de', 0);
    addButton(this, 484, 36, 82, 44, '賠率', () => this.payoutOverlay.setVisible(true), 'hud');
    addButton(this, 570, 36, 82, 44, '規則', () => {
      this.scene.pause();
      this.scene.launch('rules');
    }, 'hud');
    addButton(this, 656, 36, 82, 44, '重置', () => {
      this.session.resetChips();
      this.refresh();
    }, 'hud');
    this.revealModeButton = addButton(this, 378, 36, 122, 44, '咪牌', () => {
      this.revealMode = this.revealMode === 'squeeze' ? 'direct' : 'squeeze';
      writeRevealMode(this.revealMode);
      this.revealModeButton.setLabel(this.revealMode === 'squeeze' ? '咪牌' : '直接開牌');
      this.autoSqueeze.modeChanged(this.revealMode);
      this.refresh();
    }, 'hud');
    this.revealModeButton.setLabel(this.revealMode === 'squeeze' ? '咪牌' : '直接開牌');
  }

  private buildCards(): void {
    addCasinoLabel(this, ROW_LEFT, LAYOUT.dealerLabelY, '莊家 DEALER', 18, '#f4efe4').setOrigin(0, 0.5);
    this.dealerCardsLayer = this.add.container(360, DEALER_Y);
    this.dealerHandText = addLabel(this, ROW_RIGHT, LAYOUT.dealerLabelY, '', 19, '#f7f1de', 1);
    this.communityLabel = addLabel(this, JP_CARDS.x, JP_CARDS.labelY, 'JP CARDS', 16, '#f4efe4');
    this.communityLabel.setVisible(false);
    this.jpCardFrames = this.add.container(0, 0);
    this.jpCardFrames.setVisible(false);
    this.communityLayer = this.add.container(JP_CARDS.x, JP_CARDS.y);
    addCasinoLabel(this, ROW_LEFT, LAYOUT.playerLabelY, '玩家 PLAYER', 18, '#f4efe4').setOrigin(0, 0.5);
    this.playerCardsLayer = this.add.container(360, PLAYER_Y);
    this.playerHandText = addLabel(this, ROW_RIGHT, LAYOUT.playerLabelY, '', 19, '#f7f1de', 1);
  }

  private buildBets(): void {
    this.jpSensorGlow = this.add.circle(360, JP_Y, JP_SENSOR_RADIUS + 5, 0xff3b30, 0);
    this.jpSensor = this.add
      .image(360, JP_Y, 'jp-sensor-dark')
      .setDisplaySize(JP_SENSOR_RADIUS * 2, JP_SENSOR_RADIUS * 2);
    this.jpSensor.setInteractive({ useHandCursor: true });
    this.jpAmountText = addLabel(this, 360 + JP_SENSOR_RADIUS + 2, LAYOUT.amountY, '未押', 16, '#ffe08a', 0);
    this.jpStack = this.add.container(360, JP_Y);

    const pairHit = drawCircleBetSpot(this, PAIR_SPOT.x, PAIR_SPOT.y, PAIR_SPOT.radius, 'Pair Plus');
    const sixCardHit = drawCircleBetSpot(this, SIX_CARD_SPOT.x, SIX_CARD_SPOT.y, SIX_CARD_SPOT.radius, '6 Card Bonus');
    const anteHit = drawAnteSpot(this);
    drawPlaySpot(this, () => this.onPlaySpot());
    this.pairStack = this.add.container(PAIR_SPOT.x, PAIR_SPOT.y);
    this.sixCardStack = this.add.container(SIX_CARD_SPOT.x, SIX_CARD_SPOT.y);
    this.anteStack = this.add.container(ANTE_SPOT.x, ANTE_SPOT.y);
    this.playStack = this.add.container(PLAY_SPOT.x, PLAY_SPOT.y);
    this.betPress = new BetPressInput<ClearableSpot>(this, {
      canClear: (spot) => this.canChangeBets() && this.session.spotAmount(spot) > 0,
      onTap: (spot) => this.onBetTap(spot),
      onClear: (spot) => this.act(() => this.session.clearSpot(spot)),
    });
    const { radius } = LAYOUT;
    this.betPress.add('pairPlus', pairHit, { ...PAIR_SPOT, stack: this.pairStack });
    this.betPress.add('sixCard', sixCardHit, { ...SIX_CARD_SPOT, stack: this.sixCardStack });
    this.betPress.add('ante', anteHit, { x: ANTE_SPOT.x, y: ANTE_SPOT.y, radius, stack: this.anteStack });
    this.betPress.add('jackpot', this.jpSensor, { x: 360, y: JP_Y, radius, stack: this.jpStack });
    this.pairAmountText = addLabel(this, PAIR_SPOT.x, LAYOUT.amountY, '0', 18, '#ffe08a');
    this.sixCardAmountText = addLabel(this, SIX_CARD_SPOT.x, LAYOUT.amountY, '0', 18, '#ffe08a');
    this.anteAmountText = addLabel(this, ANTE_SPOT.x + ANTE_SPOT.halfW + 8, ANTE_SPOT.y, '0', 18, '#ffe08a', 0);
    this.playAmountText = addLabel(this, PLAY_SPOT.x + PLAY_SPOT.box / 2 + 8, PLAY_SPOT.y, '', 18, '#ffe08a', 0);
  }

  /** 還沒按開始、莊家也還沒在收 JP。 */
  private canChangeBets(): boolean {
    return this.session.snapshot().phase === 'betting' && !this.jpAccepting && this.displayedPool === null;
  }

  private onBetTap(spot: ClearableSpot): void {
    if (spot !== 'jackpot') {
      this.act(() => this.session.placeBet(spot));
    } else if (this.session.snapshot().phase === 'betting' && !this.jpAccepting) {
      this.act(() => this.session.toggleJackpot());
    }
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
    const { scale } = JP_CARDS;
    const width = CARD_DISPLAY_WIDTH * scale;
    const height = CARD_DISPLAY_HEIGHT * scale;
    const gap = CARD_GAP * scale;
    const total = 2 * width + gap;
    for (let index = 0; index < 2; index += 1) {
      const x = JP_CARDS.x - total / 2 + width / 2 + index * (width + gap);
      const frame = this.add
        .rectangle(x, JP_CARDS.y, width + 6, height + 6)
        .setStrokeStyle(2, 0xd21f2b, 0.95)
        .setFillStyle(0x4a1d24, 0);
      this.jpCardFrames.add(frame);
    }
  }

  private drawCardFrames(cx: number, cy: number, count: number, scale: number): void {
    const width = CARD_DISPLAY_WIDTH * scale;
    const height = CARD_DISPLAY_HEIGHT * scale;
    const gap = CARD_GAP * scale;
    const total = count * width + (count - 1) * gap;
    for (let index = 0; index < count; index += 1) {
      const x = cx - total / 2 + width / 2 + index * (width + gap);
      this.add
        .rectangle(x, cy, width + 8, height + 8)
        .setStrokeStyle(2, 0xd21f2b, 0.95)
        .setFillStyle(0x4a1d24, 0);
    }
  }

  /** 三顆籌碼在右下直排，位置與大小兩個遊戲共用。 */
  private buildChips(): void {
    const { x, fromBottom, size, hitRadius, glow: ring } = SHARED_FOOTER.chips;
    this.chipLayer = this.add.container(0, 0);
    CHIP_DENOMINATIONS.forEach((chip, index) => {
      const y = GAME_HEIGHT - fromBottom[index]!;
      const glow = this.add.circle(x, y, ring.radius, ring.fill, 0);
      const image = this.add.image(x, y, chipTextureKey(chip)).setDisplaySize(size, size);
      const hit = this.add.circle(x, y, hitRadius, 0xffffff, 0);
      hit.setInteractive({
        hitArea: new Phaser.Geom.Circle(hitRadius, hitRadius, hitRadius),
        hitAreaCallback: Phaser.Geom.Circle.Contains,
        useHandCursor: true,
      });
      hit.on('pointerdown', () => {
        this.session.selectChip(chip);
        this.refresh();
      });
      this.chipLayer.add([glow, image, hit]);
      this.chipButtons.push({ chip, image, glow });
    });
  }

  private buildActions(): void {
    const { fromBottom, w, h } = SHARED_FOOTER.buttons;
    const button = (label: string, onClick: () => void): ButtonHandle =>
      addButton(this, 360, GAME_HEIGHT - fromBottom, w, h, label, onClick);
    this.clearButton = button('清除', () => this.act(() => this.session.clearBets()));
    this.startButton = button('開始', () => this.onStart());
    this.rebetButton = button('重複下注', () => this.act(() => this.session.rebet()));
    this.foldButton = button('棄牌', () => this.act(() => this.session.fold()));
    this.playButton = button('跟注 Play', () => this.act(() => this.session.playHand()));
    this.nextButton = button('下一局', () => this.act(() => this.session.nextRound()));
  }

  /** 只顯示這幾顆，並整組置中。 */
  private showButtons(phase: Parameters<typeof footerButtons>[0] | null): void {
    const all = {
      clear: this.clearButton,
      start: this.startButton,
      rebet: this.rebetButton,
      fold: this.foldButton,
      play: this.playButton,
      next: this.nextButton,
    };
    const row = phase ? footerButtons(phase) : [];
    Object.values(all).forEach((button) => button.setVisible(row.some(({ name }) => all[name] === button)));
    row.forEach(({ name, x }) => all[name].setPosition(x, GAME_HEIGHT - SHARED_FOOTER.buttons.fromBottom));
  }

  private buildPayoutOverlay(): void {
    const dim = this.add.rectangle(360, 640, 720, 1700, 0x000000, 0.62).setInteractive();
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

    this.payoutOverlay = this.add.container(0, DESIGN_OFFSET_Y, [dim, panel, title, body, close.container]);
    this.payoutOverlay.setDepth(20);
    this.payoutOverlay.setVisible(false);
    dim.on('pointerdown', () => this.payoutOverlay.setVisible(false));
  }

  private buildInspectOverlay(): void {
    const dim = this.add.rectangle(360, 640, 720, 1700, 0x000000, 0.72).setInteractive();
    this.inspectImage = this.add.image(360, 620, this.cardBackKey).setDisplaySize(460, 644);
    const hint = addLabel(this, 360, 980, '點一下關閉', 20, '#f4e4b3');
    this.inspectOverlay = this.add.container(0, DESIGN_OFFSET_Y, [dim, this.inspectImage, hint]);
    this.inspectOverlay.setDepth(40);
    this.inspectOverlay.setVisible(false);
    dim.on('pointerdown', () => this.inspectOverlay.setVisible(false));
    this.inspectImage.setInteractive({ useHandCursor: true });
    this.inspectImage.on('pointerdown', () => this.inspectOverlay.setVisible(false));
  }

  private act(action: () => { ok: boolean; message: string }): void {
    action();
    this.refresh();
  }

  update(): void {
    this.squeeze?.update();
    this.betPress.update();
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
      .image(360, JP_Y, chipTextureKey(100))
      .setDisplaySize(SPOT_CHIP_SIZE, SPOT_CHIP_SIZE)
      .setDepth(12);
    this.jpStack.removeAll(true);
    this.tweens.add({
      targets: chip,
      x: 360,
      y: DEALER_Y,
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
      this.autoSqueeze.cancel();
      this.squeeze?.hide();
      this.reveal?.hide();
      this.inspectOverlay?.setVisible(false);
      this.inspectImage?.setTexture(this.cardBackKey);
      releaseLargeCardTextures(this);
      this.jpAccepting = false;
      this.displayedPool = null;
      this.dealerRevealed = false;
      this.jpRevealed = false;
      this.revealing = null;
      this.dealerCardsLayer.setVisible(true);
      this.communityLayer.setVisible(true);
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
    // 莊家還沒開完牌，先不讓籌碼數字透露輸贏
    const unseen = snap.phase === 'settled' && !this.dealerRevealed ? (snap.settlement?.mainReturned ?? 0) : 0;
    this.balance.setAmount(snap.bankroll - unseen);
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
      this.renderCards(this.dealerCardsLayer, snap.dealerCards, this.dealerRevealed);
      // 要咪牌時，玩家的牌在桌上保持背面，拿起來後才看得到第一張
      this.renderCards(this.playerCardsLayer, snap.playerCards, this.cardsRevealed);
      this.playerCardsLayer.setVisible(!this.squeeze?.visible);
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
        this.jpRevealed,
        2,
        JP_CARDS.scale,
      );
    } else {
      this.communityLayer.removeAll(true);
    }

    this.playerHandText.setText(
      this.cardsRevealed && snap.playerHand ? `玩家：${formatHand3(snap.playerHand)}` : '',
    );
    if (this.dealerRevealed && snap.dealerHand) {
      const qualify = snap.settlement?.dealerQualified ? '合格' : '不合格';
      this.dealerHandText.setText(`莊家：${formatHand3(snap.dealerHand)}（${qualify}）`);
    } else {
      this.dealerHandText.setText('');
    }

    this.chipButtons.forEach(({ chip, image, glow }) => {
      const selected = chip === snap.selectedChip;
      const { size, selectedSize, glow: ring } = SHARED_FOOTER.chips;
      image.setDisplaySize(selected ? selectedSize : size, selected ? selectedSize : size);
      glow.setFillStyle(ring.fill, selected ? ring.fillAlpha : 0);
      glow.setStrokeStyle(selected ? ring.strokeWidth : 0, ring.stroke, selected ? ring.strokeAlpha : 0);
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
    const settled = snap.phase === 'settled' && this.dealerRevealed;
    const canAct = this.cardsRevealed && !holdingDeal && !snap.jackpotPending && !this.revealing;
    this.rebetButton.setEnabled(Boolean(snap.lastBets) && (betting || settled));
    if (betting) {
      this.showButtons('betting');
    } else if (!canAct) {
      this.showButtons(null);
    } else {
      this.showButtons(decision ? 'decision' : settled ? 'settled' : null);
    }

    // 棄牌又押了 JP 時，先看完五張牌再結算
    const showingFold = this.revealing !== null && Boolean(snap.settlement?.folded);
    this.renderSettlePanel(settled && this.cardsRevealed && !holdingDeal && !showingFold);
    this.chipLayer.setVisible(betting);

    if (!holdingDeal && this.lastPhase === 'betting' && !betting) {
      this.animateDeal();
    }
    // 直接開牌且沒有 Ante 時，發完牌就要開莊家，先等發牌動畫結束
    const justDealt = this.lastPhase === 'betting';
    if (!holdingDeal) {
      this.lastPhase = snap.phase;
    }
    if (snap.phase === 'settled' && this.cardsRevealed && !holdingDeal && !this.revealing) {
      const step = nextReveal({
        folded: snap.settlement?.folded ?? false,
        dealerRevealed: this.dealerRevealed,
        jackpotPending: snap.jackpotPending,
      });
      if (step === 'all-at-once') {
        this.revealAllAtOnce();
      } else if (step === 'dealer') {
        this.startDealerReveal(justDealt ? 900 : 250);
      } else if (step === 'jackpot') {
        this.startJackpotReveal();
      }
    }
  }

  /** 棄牌：不用逐張翻，莊家與 JP 的牌在原位一起翻開。有押 JP 時再浮起五張給玩家看，然後結算。 */
  private revealAllAtOnce(): void {
    this.dealerRevealed = true;
    const showFive = this.session.snapshot().jackpotPending;
    if (showFive) {
      this.session.revealJackpot();
      this.revealing = 'jackpot';
    }
    this.jpRevealed = true;
    this.refresh();
    [this.dealerCardsLayer, this.communityLayer].forEach((layer) => {
      (layer.list as Phaser.GameObjects.Container[]).forEach((card) => {
        const { scaleX } = card;
        card.scaleX = 0;
        this.tweens.add({ targets: card, scaleX, duration: 200, ease: 'Sine.easeOut' });
      });
    });
    if (!showFive) {
      this.animatePayout();
      return;
    }
    this.floatCards('jackpot', 700, () => {
      this.refresh();
      this.animatePayout();
    });
  }

  private startDealerReveal(delay: number): void {
    this.floatCards('dealer', delay, () => {
      this.dealerRevealed = true;
      this.refresh();
      this.animatePayout();
    });
  }

  private startJackpotReveal(): void {
    // 等主注的結果停完、各注列出來後才開 JP
    const { popMs, holdMs, settleMs } = SHARED_SETTLE;
    this.floatCards('jackpot', popMs + holdMs + settleMs + 200, () => {
      this.session.revealJackpot();
      this.jpRevealed = true;
      this.refresh();
    });
  }

  /** 桌上的牌浮到最上層逐張翻開，翻完放回原位。JP 開完會再把玩家三張拉上來，五張一起看。 */
  private floatCards(who: 'dealer' | 'jackpot', delay: number, onDone: () => void): void {
    const round = this.session.snapshot().roundNumber;
    this.revealing = who;
    this.time.delayedCall(delay, () => {
      const snap = this.session.snapshot();
      if (this.revealing !== who || snap.phase !== 'settled' || snap.roundNumber !== round) {
        return;
      }
      const layer = who === 'dealer' ? this.dealerCardsLayer : this.communityLayer;
      const spots = (from: Phaser.GameObjects.Container) =>
        (from.list as Phaser.GameObjects.Container[]).map((view) => ({ x: from.x + view.x, y: from.y + view.y }));
      const folded = Boolean(snap.settlement?.folded);
      layer.setVisible(false);
      if (who === 'jackpot') {
        // 開完會換成最終合計，先收掉主注的結果，免得疊在五張牌的說明後面
        this.settlePanel?.setVisible(false);
      }
      void this.reveal?.open({
        title: who === 'dealer' ? '莊家開牌' : 'JP 開牌',
        cards: who === 'dealer' ? snap.dealerCards : snap.communityCards,
        back: snap.cardBack,
        table: spots(layer),
        tableWidth: CARD_DISPLAY_WIDTH * (who === 'dealer' ? 1 : JP_CARDS.scale),
        faceUp: who === 'jackpot' && folded,
        hand:
          who === 'jackpot'
            ? {
                cards: snap.playerCards,
                table: spots(this.playerCardsLayer),
                tableWidth: CARD_DISPLAY_WIDTH,
                show: jackpotShow(snap.communityCards, snap.playerCards, folded),
                onLift: () => this.playerCardsLayer.setVisible(false),
              }
            : undefined,
        onDone: () => {
          layer.setVisible(true);
          this.playerCardsLayer.setVisible(true);
          this.revealing = null;
          onDone();
        },
      });
    });
  }

  /**
   * 結算面板：直接在最下面那排牌的下方彈出放大的「贏／輸／平手」與金額，停一下大字縮回上緣、列出各注。
   * 從頭到尾不離開這個位置，莊家、玩家與 JP 的牌都不會被擋住。點一下面板可跳過停留。
   */
  private renderSettlePanel(settled: boolean): void {
    const snap = this.session.snapshot();
    const summary = settled ? settlementSummary(snap) : null;
    const key = summary ? `${snap.roundNumber}-${snap.jackpotPending}` : '';
    if (key === this.settleKey) {
      return;
    }
    this.settleKey = key;
    if (this.settlePanel) {
      this.tweens.killTweensOf([this.settlePanel, ...this.settlePanel.list]);
      this.settlePanel.destroy(true);
      this.settlePanel = undefined;
    }
    if (!summary) {
      return;
    }
    const style = SHARED_SETTLE;
    const { colors, bets } = style;
    const height = SETTLE_PANEL_H;
    const left = -style.w / 2;
    const top = -height / 2;
    const text = (x: number, y: number, value: string, size: number, color: string, maxWidth: number) => {
      const label = this.add.text(x, top + y, value, { fontFamily: SERIF_FONT, fontSize: `${size}px`, color }).setOrigin(0.5);
      return label.setScale(Math.min(1, maxWidth / label.width));
    };

    const panel = this.add.graphics();
    panel.fillStyle(style.fill, style.fillAlpha).fillRoundedRect(left, top, style.w, height, style.radius);
    panel.lineStyle(style.strokeWidth, style.stroke, 0.95).strokeRoundedRect(left, top, style.w, height, style.radius);
    const rule = this.add.graphics();
    rule.lineStyle(1, style.stroke, 0.45).lineBetween(left + 16, top + style.rules[0], -left - 16, top + style.rules[0]);
    const inner = style.w - 32;
    const verdict = text(0, style.verdict.y, summary.headline, style.verdict.fontSize, colors[summary.verdict], inner).setFontStyle('bold');
    const caption = text(0, style.caption.y, summary.caption, style.caption.fontSize, colors.label, inner);
    // 停留時先藏起來的明細
    const details: Array<Phaser.GameObjects.Graphics | Phaser.GameObjects.Text> = [rule];
    const column = (style.w - bets.pad * 2) / summary.bets.length;
    summary.bets.forEach(({ label, net, note }, index) => {
      const x = left + bets.pad + column * (index + 0.5);
      const add = (y: number, value: string, size: number, color: string) =>
        details.push(text(x, y, value, size, color, column - 6));
      add(bets.labelY, label, bets.labelSize, colors.label);
      if (net === null) {
        add((bets.wordY + bets.amountY) / 2, note, bets.labelSize, colors.muted);
        return;
      }
      const color = colors[verdictOf(net)];
      add(bets.wordY, verdictWord(net), bets.wordSize, color);
      add(bets.amountY, signedAmount(net), bets.amountSize, color);
    });

    const layer = this.add.container(360, LAYOUT.settleY, [panel, verdict, caption, ...details]).setDepth(8);
    this.settlePanel = layer;
    const { pop } = style;
    verdict.setY(top + height * pop.verdictY).setScale(Math.min(pop.scale, (style.w - pop.margin * 2) / verdict.width));
    caption.setY(top + height * pop.captionY);
    details.forEach((part) => part.setAlpha(0));
    let done = false;
    const settle = (): void => {
      if (done || this.settlePanel !== layer) {
        return;
      }
      done = true;
      this.tweens.killTweensOf(layer);
      layer.setScale(1).setAlpha(1);
      const move = { duration: style.settleMs, ease: 'Cubic.easeInOut' };
      this.tweens.add({ targets: verdict, y: top + style.verdict.y, scale: Math.min(1, inner / verdict.width), ...move });
      this.tweens.add({ targets: caption, y: top + style.caption.y, ...move });
      this.tweens.add({ targets: details, alpha: 1, ...move });
    };
    panel.setInteractive(new Phaser.Geom.Rectangle(left, top, style.w, height), Phaser.Geom.Rectangle.Contains);
    panel.once('pointerup', settle);
    layer.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: layer, scale: 1, alpha: 1, duration: style.popMs, ease: 'Back.easeOut' });
    this.time.delayedCall(style.popMs + style.holdMs, settle);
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
    const gap = CARD_GAP * scale;
    const total = count * width + (count - 1) * gap;
    cards.forEach((card, index) => {
      const x = -total / 2 + width / 2 + index * (width + gap);
      const cardView = this.createCard(x, 0, card, faceUp);
      cardView.setScale(scale);
      layer.add(cardView);
    });
  }

  private beginReveal(cards: readonly Card[]): void {
    if (cards.length !== 3) {
      this.cardsRevealed = true;
      return;
    }
    this.cardsRevealed = false;
    this.autoSqueeze.dealt(this.revealMode);
  }

  private createCard(x: number, y: number, card: Card, faceUp: boolean): Phaser.GameObjects.Container {
    const key = faceUp ? cardTextureKey(card) : this.cardBackKey;
    const image = this.add.image(0, 0, key).setDisplaySize(CARD_DISPLAY_WIDTH, CARD_DISPLAY_HEIGHT);
    if (faceUp) {
      image.setInteractive({ useHandCursor: true });
      image.on('pointerdown', () => {
        this.inspectImage.setTexture(ensureLargeCardTexture(this, card));
        this.inspectImage.setDisplaySize(460, 644);
        this.inspectOverlay.setVisible(true);
      });
    }
    return this.add.container(x, y, [image]);
  }
}
