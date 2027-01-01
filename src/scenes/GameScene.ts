import Phaser from 'phaser';
import {
  CHIP_DENOMINATIONS,
  DESIGN_OFFSET_Y,
  FONT_FAMILY,
  GAME_HEIGHT,
  GAME_WIDTH,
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
import { ThreeCardPokerSession, type ClearableSpot, type SessionSnapshot } from '../game/session';
import { AutoSqueeze } from '../game/autoSqueeze';
import { cardBackTextureKey } from '../game/cardBack';
import { jackpotSensorLook } from '../game/jackpotSensor';
import { nextReveal } from '../game/reveal';
import type { RevealMode } from '../game/squeezeSettings';
import { subscribeJackpot } from '../jackpot/sharedJackpot';
import { hbPokerDecideHand, hbPokerHasLockedHand, hbPokerStartHand, hbTcpDeck } from '../../casino-integration/pokerOriginal/hbStorage';
import { type Card } from '../rules/cards';
import { HAND5_NAME } from '../rules/hand5';
import {
  CARD_DISPLAY_HEIGHT,
  CARD_DISPLAY_WIDTH,
  cardTextureKey,
  ensureCardTextures,
  ensureLargeCardTexture,
  releaseLargeCardTextures,
} from '../ui/cards';
import { ChipStack } from '../ui/chipStack';
import { chipTextureKey, ensureChipTextures } from '../ui/chips';
import { addArcPrint, addFeltPrint } from '../ui/feltPrint';
import { gloveHands, preloadHands } from '../ui/hands';
import { addBalance, type BalanceView } from '../ui/balance';
import { BetPressInput } from '../ui/betPressInput';
import { RENDER_SCALE, fitCamera } from '../ui/hiDpi';
import { RevealView } from '../ui/revealView';
import { jackpotShow } from '../ui/jackpotShow';
import { reducedMotion, showJpCelebration } from '../ui/jpCelebration';
import { handLines, jackpotPrize } from '../ui/format';
import { payoutItems, returnedAmount } from '../ui/payout';
import { PayoutView } from '../ui/payoutView';
import { settlementSummary, type SettledSpot, type SettlementSummary } from '../ui/settlement';
import { ButtonSwapGuard } from '../ui/buttonSwapGuard';
import { footerButtons, type FooterButton } from '../ui/footerButtons';
import { SHARED_COLLECT, SHARED_FOOTER, SHARED_JP_LAMP, SHARED_SETTLE } from '../ui/sharedLayout';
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
import { JP_SENSOR_RADIUS, LAYOUT } from '../ui/tableLayout';
import { chipTrayShown, feltActions, feltGestureZone, GESTURE_SWIPE_ONLY, GESTURE_WORDS, type TableAction } from '../ui/feltGestures';
import { showGestureWord, TableGestures } from '../ui/tableGestures';
import { HUD_BAR, TapCatcher } from '../ui/tapCatcher';
import { addButton, addCasinoLabel, addLabel, ensureButtonTextures, type ButtonHandle } from '../ui/widgets';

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

/** 發牌：每張飛多久、下一張晚多久；玩家的三張最先發。 */
const DEAL_MS = 280;
const DEAL_STAGGER_MS = 40;
const PLAYER_LANDED_MS = DEAL_MS + DEAL_STAGGER_MS * 2;
/** 棄牌後莊家與 JP 的牌一起翻開的時間。 */
const FLIP_ALL_MS = 200;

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
  private jpGlow!: Phaser.GameObjects.Image;
  private jpLamp!: Phaser.GameObjects.Image;
  private jpCardFrames!: Phaser.GameObjects.Container;
  private jpAccepting = false;
  /** HB Casino Club: bets are locking server-side before the deal. */
  private hbStarting = false;
  /** HB Casino Club: decision is locking server-side before reveal. */
  private hbDeciding = false;
  private displayedPool: number | null = null;
  /** 莊家與 JP 的牌是否已經翻完放回桌面。 */
  private dealerRevealed = false;
  private jpRevealed = false;
  private revealing: 'dealer' | 'jackpot' | null = null;
  private cardBackKey = cardBackTextureKey('red');
  private payouts!: PayoutView;
  /** 桌布上的賠率字，派彩時淡掉，讓金額清楚。 */
  private feltPrints: Phaser.GameObjects.Text[] = [];
  /** 目前派的是哪一局、JP 開了沒。同一份結算只派一次。 */
  private settleKey = '';
  private chipButtons: Array<{
    chip: ChipDenomination;
    image: Phaser.GameObjects.Image;
    glow: Phaser.GameObjects.Arc;
  }> = [];
  private chipLayer!: Phaser.GameObjects.Container;
  private anteStack!: ChipStack;
  private pairStack!: ChipStack;
  private playStack!: ChipStack;
  private jpStack!: ChipStack;
  private sixCardStack!: ChipStack;
  private betPress!: BetPressInput<ClearableSpot>;
  private startButton!: ButtonHandle;
  private clearButton!: ButtonHandle;
  private rebetButton!: ButtonHandle;
  private playButton!: ButtonHandle;
  private foldButton!: ButtonHandle;
  private nextButton!: ButtonHandle;
  private collectButton!: ButtonHandle;
  private readonly swapGuard = new ButtonSwapGuard<FooterButton>();
  private readonly gestures = new TableGestures<TableAction>();
  /** 有上一局的注可以重複。 */
  private canRebet = false;
  /** 發牌計時，最後一張落定才結束。 */
  private dealTimer?: Phaser.Tweens.Tween;
  private payoutOverlay!: Phaser.GameObjects.Container;
  private inspectOverlay!: Phaser.GameObjects.Container;
  private inspectImage!: Phaser.GameObjects.Image;
  private lastPhase: string | null = null;
  // HB Casino Club (Hirain, 2026-12-31): 瞇牌／直接開牌切換拿掉，
  // 固定瞇牌；舊存檔選過直接開牌也不再讀。
  private readonly revealMode: RevealMode = 'squeeze';
  private cardsRevealed = true;
  /** 牌型文字正在等牌落定或翻好。 */
  private readonly heldLines = new Map<'player' | 'dealer', Phaser.Tweens.Tween>();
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
    this.cardsRevealed = true;
  }

  preload(): void {
    preloadHands(this);
  }

  create(): void {
    // 卡通手： glove painted onto the original hand layers in
    // place, before the squeeze view reads them.
    gloveHands(this);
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
    this.buildGestures();
    this.buildPayoutOverlay();
    this.buildInspectOverlay();
    this.squeeze = new SqueezeView(this, {
      table: { x: 360, y: PLAYER_Y },
      tableGap: CARD_GAP,
      onDone: () => {
        this.cardsRevealed = true;
        // Squeeze large cards are done; free them before the
        // dealer reveal + payout peak (2026-12-31 crashes). The
        // inspect overlay redraws on demand.
        releaseLargeCardTextures(this);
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
    const sixCard = addFeltPrint(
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
    const pairPlus = addFeltPrint(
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
    const anteBonus = addFeltPrint(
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
    this.feltPrints = [sixCard, pairPlus, anteBonus];
    addArcPrint(this, 'DEALER PLAYS WITH QUEEN HIGH OR BETTER', 360, LAYOUT.arcY, ROW_RIGHT - ROW_LEFT - 30, 9);
  }

  private buildHud(): void {
    this.balance = addBalance(this, GAME_HEIGHT);
    // 頂部三列分開排，互不重疊（2027-01-01，21:9 真機回報）：
    // 第一列左邊是俱樂部返回／音效兩顆圓鍵（DOM，約佔 x<190）、
    // 右邊賠率／規則兩顆鍵（x>529），共用彩池字置中放兩組鍵
    // 之間；提示字獨占第二列置中全寬，最長的結算提示也一行
    // 顯示完，不會換行壓到下面的 THREE CARD POKER 標題
    // （標題 y>=104），也不會被返回／音樂鍵或彩池字蓋住。
    this.poolText = addLabel(this, 360, HUD_BAR.y, '', 20, '#ffe08a');
    // 中心略往右偏，讓最長提示的左端也避開左上角兩顆圓鍵。
    this.messageText = addLabel(this, 388, 76, '', 16, '#f7f1de');
    this.messageText.setWordWrapWidth(640);
    // 瞇牌切換與重置籌碼拿掉（Hirain, 2026-12-31）：HB籌碼靠小遊戲
    // 賺，不能重置；剩賠率、規則靠右排。
    addButton(this, 570, HUD_BAR.y, 82, HUD_BAR.h, '賠率', () => this.payoutOverlay.setVisible(true), 'hud');
    addButton(this, 656, HUD_BAR.y, 82, HUD_BAR.h, '規則', () => {
      this.scene.pause();
      this.scene.launch('rules');
    }, 'hud');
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
    this.jpSensor = this.add
      .image(360, JP_Y, 'jp-sensor-dark')
      .setDisplaySize(JP_SENSOR_RADIUS * 2, JP_SENSOR_RADIUS * 2);
    this.jpSensor.setInteractive({ useHandCursor: true });
    this.jpSensor.setName(GESTURE_SWIPE_ONLY);

    const pairHit = drawCircleBetSpot(this, PAIR_SPOT.x, PAIR_SPOT.y, PAIR_SPOT.radius, 'Pair Plus');
    const sixCardHit = drawCircleBetSpot(this, SIX_CARD_SPOT.x, SIX_CARD_SPOT.y, SIX_CARD_SPOT.radius, '6 Card Bonus');
    const anteHit = drawAnteSpot(this);
    // 注區上只能上滑做手勢，雙擊留給加注（見 feltGestures）。
    pairHit.setName(GESTURE_SWIPE_ONLY);
    sixCardHit.setName(GESTURE_SWIPE_ONLY);
    anteHit.setName(GESTURE_SWIPE_ONLY);
    drawPlaySpot(this, () => this.onPlaySpot());
    // 光暈蓋在桌面印刷與牌之上，籌碼與金額之下
    const light = (key: string): Phaser.GameObjects.Image =>
      this.add.image(360, JP_Y, key).setScale(1 / RENDER_SCALE).setVisible(false);
    this.jpGlow = light('jp-glow');
    this.jpLamp = light('jp-lamp');
    this.jpAmountText = addLabel(this, 360 + JP_SENSOR_RADIUS + 2, LAYOUT.amountY, '未押', 16, '#ffe08a', 0);
    this.jpStack = new ChipStack(this, 360, JP_Y);
    this.pairStack = new ChipStack(this, PAIR_SPOT.x, PAIR_SPOT.y);
    this.sixCardStack = new ChipStack(this, SIX_CARD_SPOT.x, SIX_CARD_SPOT.y);
    this.anteStack = new ChipStack(this, ANTE_SPOT.x, ANTE_SPOT.y);
    this.playStack = new ChipStack(this, PLAY_SPOT.x, PLAY_SPOT.y);
    this.betPress = new BetPressInput<ClearableSpot>(this, {
      canClear: (spot) => this.canChangeBets() && this.session.spotAmount(spot) > 0,
      onTap: (spot) => this.onBetTap(spot),
      onClear: (spot) => this.act(() => this.session.clearSpot(spot)),
    });
    const { radius } = LAYOUT;
    this.betPress.add('pairPlus', pairHit, { ...PAIR_SPOT, stack: this.pairStack.view });
    this.betPress.add('sixCard', sixCardHit, { ...SIX_CARD_SPOT, stack: this.sixCardStack.view });
    this.betPress.add('ante', anteHit, { x: ANTE_SPOT.x, y: ANTE_SPOT.y, radius, stack: this.anteStack.view });
    this.betPress.add('jackpot', this.jpSensor, { x: 360, y: JP_Y, radius, stack: this.jpStack.view });
    this.pairAmountText = addLabel(this, PAIR_SPOT.x, LAYOUT.amountY, '0', 18, '#ffe08a');
    this.sixCardAmountText = addLabel(this, SIX_CARD_SPOT.x, LAYOUT.amountY, '0', 18, '#ffe08a');
    this.anteAmountText = addLabel(this, ANTE_SPOT.x + ANTE_SPOT.halfW + 8, ANTE_SPOT.y, '0', 18, '#ffe08a', 0);
    this.playAmountText = addLabel(this, PLAY_SPOT.x + PLAY_SPOT.box / 2 + 8, PLAY_SPOT.y, '', 18, '#ffe08a', 0);
    // 要在各注區的籌碼與小字都建立之後
    const tableTap = new TapCatcher(
      this,
      GAME_HEIGHT,
      (x, y) => this.onSettledButton(x, y),
      (pressedAt) => this.payouts.tap(pressedAt),
      // 蓋住時只有等待收回可以上滑，動畫途中不行
      (pointer) => this.pressFelt(pointer, this.payouts.waiting ? 'waiting' : 'blocked'),
    );
    this.payouts = new PayoutView(this, GAME_HEIGHT, {
      ante: this.anteStack.view,
      play: this.playStack.view,
      pairPlus: this.pairStack.view,
      sixCard: this.sixCardStack.view,
    }, {
      onCollect: () => this.refresh(),
      onStage: () => {
        tableTap.reset();
        this.refresh();
      },
      onBanked: () => this.showBalance(),
      onBusy: (busy) => tableTap.setActive(busy),
      betLabels: {
        ante: this.anteAmountText,
        play: this.playAmountText,
        pairPlus: this.pairAmountText,
        sixCard: this.sixCardAmountText,
        jackpot: this.jpAmountText,
      },
      onConfirm: () => this.refresh(),
    });
  }

  /** 還沒按開始、莊家也還沒在收 JP。 */
  private canChangeBets(): boolean {
    return this.session.snapshot().phase === 'betting' && !this.jpAccepting && !this.hbStarting && this.displayedPool === null;
  }

  private onBetTap(spot: ClearableSpot): void {
    if (spot !== 'jackpot') {
      this.act(() => this.session.placeBet(spot), true);
    } else if (this.session.snapshot().phase === 'betting' && !this.jpAccepting && !this.hbStarting) {
      this.act(() => this.session.toggleJackpot(), true);
    }
  }

  private onPlaySpot(): void {
    const snap = this.session.snapshot();
    if (snap.phase === 'decision' && this.cardsRevealed) {
      this.onDecision(false);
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
      hit.setName(GESTURE_SWIPE_ONLY);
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
    const button = (name: FooterButton, label: string, onClick: () => void): ButtonHandle =>
      addButton(this, 360, GAME_HEIGHT - fromBottom, w, h, label, onClick, 'action', (pressedAt) =>
        this.swapGuard.accepts(name, pressedAt),
      );
    this.clearButton = button('clear', '清除', () => { if (!this.hbStarting) this.act(() => this.session.clearBets()); });
    this.startButton = button('start', '開始', () => this.perform('start'));
    this.rebetButton = button('rebet', '重複下注', () => this.perform('rebet'));
    this.foldButton = button('fold', '棄牌', () => this.perform('fold'));
    this.playButton = button('play', '跟注 Play', () => this.onDecision(false));
    this.nextButton = button('next', '下一局', () => this.act(() => this.session.nextRound()));
    this.collectButton = button('collect', SHARED_COLLECT.buttonText, () => this.payouts.collectChips());
  }

  /** 按鈕與牌桌手勢共用。回傳有沒有做成；沒做成時提示已經寫在桌上。還沒收回就重複下注，等於先收回。 */
  private perform(action: TableAction): boolean {
    if (this.hbStarting) {
      return false;
    }
    switch (action) {
      case 'fold':
        return this.onDecision(true);
      case 'rebet':
        return this.act(() => this.session.rebet());
      case 'start':
        return this.onStart();
    }
  }

  /** 牌桌往上滑、雙擊（決策者 2026-12-30 20:45、20:48；範圍 2027-01-01 放寬到牌面與注區上滑）。放開時才判定。 */
  private buildGestures(): void {
    const cancel = (): void => this.gestures.reset();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) =>
      this.pressFelt(pointer, over),
    );
    this.input.on('pointermove', ({ id, x, y }: Phaser.Input.Pointer) => this.gestures.move(id, x / RENDER_SCALE, y / RENDER_SCALE));
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.wasCanceled) {
        cancel();
        return;
      }
      const at = { x: pointer.x / RENDER_SCALE, y: pointer.y / RENDER_SCALE };
      const action = this.gestures.up(pointer.id, at.x, at.y, pointer.upTime);
      if (action && this.perform(action)) {
        showGestureWord(this, GESTURE_WORDS[action], at, GAME_HEIGHT, reducedMotion());
      }
    });
    this.input.on('pointerupoutside', cancel);
    this.input.on('gameout', cancel);
  }

  /**
   * 跟按鈕用同一套防連點，看的也是手指按下的那一刻。
   * over：手指底下最上面的東西；注區／籌碼（GESTURE_SWIPE_ONLY）
   * 只能上滑，按鈕、彈窗、Play 區不做手勢，牌面與空白處都可以。
   * 'waiting' 是結算等待收回時 TapCatcher 蓋住桌面，上滑＝收回＋重複下注；
   * 'blocked' 是結算動畫途中，什麼手勢都不算。
   */
  private pressFelt(
    pointer: Phaser.Input.Pointer,
    over: Phaser.GameObjects.GameObject[] | 'waiting' | 'blocked',
  ): void {
    const [x, y, at] = [pointer.x / RENDER_SCALE, pointer.y / RENDER_SCALE, pointer.downTime];
    const ready = (button: FooterButton): boolean =>
      this.swapGuard.accepts(button, at) && (button !== 'rebet' || this.canRebet);
    if (pointer.rightButtonDown() || over === 'blocked') {
      this.gestures.down(pointer.id, x, y, at, null);
      return;
    }
    if (over === 'waiting') {
      const actions = feltActions(ready);
      this.gestures.down(pointer.id, x, y, at, actions.swipeUp ? { swipeUp: actions.swipeUp } : null);
      return;
    }
    const trayShown = chipTrayShown(this.session.snapshot().phase);
    const zone = feltGestureZone(LAYOUT, GAME_HEIGHT, x, y, trayShown);
    const top = over[0];
    const covered = top !== undefined && top.name !== GESTURE_SWIPE_ONLY;
    if (zone === 'none' || covered) {
      this.gestures.down(pointer.id, x, y, at, null);
      return;
    }
    const actions = feltActions(ready);
    this.gestures.down(
      pointer.id,
      x,
      y,
      at,
      zone === 'swipe' ? (actions.swipeUp ? { swipeUp: actions.swipeUp } : {}) : actions,
    );
  }

  /** 只顯示這個階段的按鈕。 */
  private showButtons(phase: Parameters<typeof footerButtons>[0] | null): void {
    const all = {
      clear: this.clearButton,
      start: this.startButton,
      rebet: this.rebetButton,
      fold: this.foldButton,
      play: this.playButton,
      next: this.nextButton,
      collect: this.collectButton,
    };
    const row = phase ? footerButtons(phase) : [];
    this.swapGuard.update(row.map(({ name, x }) => ({ action: name, x })), performance.now());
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

  /** 派彩與等待收回時，底部看得見的按鈕仍可直接按，不算點桌面。 */
  private onSettledButton(x: number, y: number): boolean {
    const { fromBottom, w, h } = SHARED_FOOTER.buttons;
    return (
      !this.revealing &&
      !this.payouts.celebrating &&
      !this.session.snapshot().jackpotPending &&
      Math.abs(y - (GAME_HEIGHT - fromBottom)) <= h / 2 &&
      footerButtons('settled').some((button) => Math.abs(x - button.x) <= w / 2)
    );
  }

  /** popIn：新押的籌碼彈進來。 */
  private act(action: () => { ok: boolean; message: string }, popIn = false): boolean {
    const { ok } = action();
    this.refresh(popIn);
    return ok;
  }

  override update(): void {
    this.squeeze?.update();
    this.betPress.update();
  }

  private onStart(): boolean {
    if (this.jpAccepting || this.hbStarting) {
      return false;
    }
    // HB Casino Club server verification: lock the bets and debit
    // the stakes server-side first, then deal the player's cards
    // the server reveals — bets can never be sized against a known
    // deal, and dealer/JP cards stay hidden until the decision
    // locks. Unreachable server (embedded route) deals locally
    // uncredited after the bridge's deadline. Invalid bets skip
    // the lock so the original message shows.
    const snap = this.session.snapshot();
    const validBets =
      snap.phase === 'betting' &&
      (snap.ante > 0 || snap.pairPlus > 0) &&
      [snap.ante, snap.pairPlus, snap.sixCard].every(
        (v) => v === 0 || (v >= 100 && v % 100 === 0),
      );
    if (!validBets) {
      return this.dealStart();
    }
    this.hbStarting = true;
    void hbPokerStartHand('threecard', {
      ante: snap.ante,
      pairPlus: snap.pairPlus,
      sixCard: snap.sixCard,
      jackpot: snap.jackpotBet,
    }).then((result) => {
      this.hbStarting = false;
      if (!this.scene.isActive('game')) {
        return;
      }
      if (result !== null) {
        this.session.setNextDeck(
          hbTcpDeck(result.playerCards, result.dealerCards, result.communityCards, snap.jackpotBet) as Card[],
        );
      }
      this.dealStart();
    });
    return true;
  }

  /** HB Casino Club: a locked hand's Play/fold locks server-side
   *  first; only then do the dealer/JP cards reveal and the
   *  original settlement run. A local hand decides as before. */
  private onDecision(folded: boolean): boolean {
    if (this.hbDeciding) {
      return false;
    }
    if (!hbPokerHasLockedHand('threecard')) {
      return this.act(() => (folded ? this.session.fold() : this.session.playHand()));
    }
    this.hbDeciding = true;
    void hbPokerDecideHand('threecard', folded ? 'fold' : 'play').then((reveal) => {
      this.hbDeciding = false;
      if (!this.scene.isActive('game') || reveal === null) {
        return;
      }
      this.session.hbReveal(reveal.dealerCards as Card[], reveal.communityCards as Card[]);
      this.act(() => (folded ? this.session.fold() : this.session.playHand()));
    });
    return true;
  }

  private dealStart(): boolean {
    const before = this.session.snapshot();
    const result = this.session.start();
    if (!result.ok) {
      this.refresh();
      return false;
    }
    if (!before.jackpotBet) {
      this.refresh();
      return true;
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
    return true;
  }

  private playJackpotCollect(onDone: () => void): void {
    const stack = new ChipStack(this, 360, JP_Y);
    stack.show(JACKPOT_WAGER);
    const chips = stack.view.setDepth(12);
    this.tweens.add({
      targets: chips,
      x: 360,
      y: DEALER_Y,
      alpha: 0,
      duration: 520,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        chips.destroy();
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

  /** 左下籌碼。這局收回的籌碼要等飛進框裡才加，開牌與派彩時先不透露。 */
  private showBalance(): void {
    const snap = this.session.snapshot();
    const waiting = snap.phase === 'settled' ? returnedAmount(snap) - this.payouts.banked : 0;
    this.balance.setAmount(snap.bankroll - waiting);
  }

  private refresh(popIn = false): void {
    // 前一階段按下的，不能算進這一階段的手勢
    this.gestures.reset();
    const snap = this.session.snapshot();
    if (snap.phase === 'betting') {
      this.cardsRevealed = true;
      this.dealTimer?.remove();
      this.swapGuard.dealt(performance.now());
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
      this.holdHandLine('player', PLAYER_LANDED_MS);
    }
    this.cardBackKey = cardBackTextureKey(snap.cardBack);
    const poolAmount = this.displayedPool ?? snap.jackpotPool.amount;
    this.poolText.setText(`共用彩池 JP  ${formatAmount(poolAmount)}`);
    this.showBalance();
    this.messageText.setText(
      this.jpAccepting
        ? '莊家收走 JP 籌碼'
        : this.displayedPool !== null
          ? 'JP 押注成功'
          : snap.phase === 'settled'
            ? ''
            : snap.message,
    );
    const sensor = jackpotSensorLook({
      phase: snap.phase,
      jackpotBet: snap.jackpotBet,
      accepting: sensorHolding,
    });
    this.lightJpLamp(sensor === 'lit');

    if (holdingDeal) {
      this.dealerCardsLayer.removeAll(true);
      this.playerCardsLayer.removeAll(true);
      this.communityLayer.removeAll(true);
      this.communityLabel.setVisible(false);
    } else {
      this.renderCards(this.dealerCardsLayer, snap.dealerCards, this.dealerRevealed);
      // 要瞇牌時，玩家的牌在桌上保持背面，拿起來後才看得到第一張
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

    this.renderHandLines(snap);

    this.chipButtons.forEach(({ chip, image, glow }) => {
      const selected = chip === snap.selectedChip;
      const { size, selectedSize, glow: ring } = SHARED_FOOTER.chips;
      image.setDisplaySize(selected ? selectedSize : size, selected ? selectedSize : size);
      glow.setFillStyle(ring.fill, selected ? ring.fillAlpha : 0);
      glow.setStrokeStyle(selected ? ring.strokeWidth : 0, ring.stroke, selected ? ring.strokeAlpha : 0);
    });
    const betting = snap.phase === 'betting';
    const decision = snap.phase === 'decision';
    const settled = snap.phase === 'settled' && this.dealerRevealed;
    // 棄牌又押了 JP 時，先看完五張牌再結算
    const showingFold = this.revealing !== null && Boolean(snap.settlement?.folded);
    const summary =
      settled && this.cardsRevealed && !holdingDeal && !showingFold ? settlementSummary(snap) : null;
    // 中 JP 時會打開慶祝面板，這時不顯示按鈕，所以要在畫按鈕之前
    this.renderPayouts(snap, summary);
    const canAct =
      this.cardsRevealed && !holdingDeal && !snap.jackpotPending && !this.revealing && !this.payouts.celebrating;
    this.canRebet = Boolean(snap.lastBets) && (betting || settled);
    this.rebetButton.setEnabled(this.canRebet);
    if (betting) {
      this.showButtons('betting');
    } else if (!canAct) {
      this.showButtons(null);
    } else {
      this.showButtons(decision ? 'decision' : !settled ? null : this.payouts.collectable ? 'collectable' : 'settled');
    }

    this.renderBets(snap, summary, popIn);
    this.chipLayer.setVisible(chipTrayShown(snap.phase));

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

  /** JP 感應燈亮或熄；亮著時光暈慢慢脈動。 */
  private lightJpLamp(lit: boolean): void {
    if (lit === this.jpLamp.visible) {
      return;
    }
    this.jpLamp.setVisible(lit);
    this.jpGlow.setVisible(lit);
    this.tweens.killTweensOf(this.jpGlow);
    this.jpGlow.setScale(1 / RENDER_SCALE);
    if (lit) {
      const { pulse, pulseMs, ease } = SHARED_JP_LAMP;
      this.tweens.add({ targets: this.jpGlow, scale: pulse / RENDER_SCALE, duration: pulseMs, yoyo: true, repeat: -1, ease });
    }
  }

  /** 雙方的牌型文字；牌還在發或還沒翻開時是空的。 */
  private renderHandLines(snap: SessionSnapshot): void {
    const lines = handLines(snap, {
      dealing: this.jpAccepting || this.displayedPool !== null,
      player: this.cardsRevealed && !this.heldLines.has('player'),
      dealer: this.dealerRevealed && !this.heldLines.has('dealer'),
    });
    this.playerHandText.setText(lines.player);
    this.dealerHandText.setText(lines.dealer);
  }

  /** 牌還在飛或正在翻，等 ms 之後才寫出牌型。 */
  private holdHandLine(who: 'player' | 'dealer', ms: number): void {
    this.heldLines.get(who)?.remove();
    this.heldLines.set(
      who,
      // 跟牌的動畫用同一個時鐘，才不會早一格寫出來
      this.tweens.addCounter({
        duration: ms,
        onComplete: () => {
          this.heldLines.delete(who);
          this.renderHandLines(this.session.snapshot());
        },
      }),
    );
  }

  /** 棄牌：不用逐張翻，莊家與 JP 的牌在原位一起翻開。有押 JP 時再浮起五張給玩家看，然後結算。 */
  private revealAllAtOnce(): void {
    this.dealerRevealed = true;
    this.holdHandLine('dealer', FLIP_ALL_MS);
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
        this.tweens.add({ targets: card, scaleX, duration: FLIP_ALL_MS, ease: 'Sine.easeOut' });
      });
    });
    if (!showFive) {
      return;
    }
    this.floatCards('jackpot', 700, () => {
      this.refresh();
    });
  }

  private startDealerReveal(delay: number): void {
    this.floatCards('dealer', delay, () => {
      this.dealerRevealed = true;
      this.refresh();
    });
  }

  private startJackpotReveal(): void {
    // 等主注派彩完、看清楚後才開 JP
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
          // Reveal large cards are back on the table as small
          // textures; free the large ones before payout.
          releaseLargeCardTextures(this);
          onDone();
        },
      });
    });
  }

  /** 注區的籌碼與旁邊的小字。結算後輸的籌碼已收走、小字改標輸多少；贏與平手由派彩的大字標示。 */
  private renderBets(snap: SessionSnapshot, summary: SettlementSummary | null, popIn: boolean): void {
    const results = new Map((summary ? payoutItems(summary) : []).map((item) => [item.spot, item]));
    if (this.payouts.celebrating) {
      results.delete('jackpot');
    }
    const draw = (
      spot: Exclude<SettledSpot, 'anteBonus'>,
      stack: ChipStack,
      chips: number,
      text: Phaser.GameObjects.Text,
      stake: string,
    ): void => {
      const result = results.get(spot);
      const lost = result?.kind === 'lose';
      stack.show(lost || (summary && this.payouts.collecting) ? 0 : chips, popIn);
      text.setText(!result ? stake : lost ? result.text : '');
      text.setColor(lost ? SHARED_SETTLE.colors.lose : '#ffe08a');
    };
    draw('ante', this.anteStack, snap.ante, this.anteAmountText, formatAmount(snap.ante));
    draw('pairPlus', this.pairStack, snap.pairPlus, this.pairAmountText, formatAmount(snap.pairPlus));
    draw('play', this.playStack, snap.play, this.playAmountText, snap.play > 0 ? formatAmount(snap.play) : '');
    draw('sixCard', this.sixCardStack, snap.sixCard, this.sixCardAmountText, formatAmount(snap.sixCard));
    const jpChips = snap.jackpotBet && snap.phase === 'betting' ? JACKPOT_WAGER : 0;
    draw('jackpot', this.jpStack, jpChips, this.jpAmountText, snap.jackpotBet ? formatAmount(JACKPOT_WAGER) : '未押');
  }

  /** 結算在桌面上派彩，中 JP 先慶祝再賠；換局時立刻清桌。 */
  private renderPayouts(snap: SessionSnapshot, summary: SettlementSummary | null): void {
    const key = summary ? `${snap.roundNumber}-${snap.jackpotPending}` : '';
    if (key === this.settleKey) {
      return;
    }
    this.settleKey = key;
    this.feltPrints.forEach((print) => print.setAlpha(summary ? 0.12 : 0.5));
    if (summary) {
      const prize = jackpotPrize(snap);
      this.payouts.show(summary, {
        jpCards: snap.communityCards.length > 0,
        returned: snap.jackpotPending ? null : returnedAmount(snap),
        celebrate: prize
          ? (onConfirm) =>
              showJpCelebration(this, {
                stage: { w: GAME_WIDTH, h: GAME_HEIGHT },
                ...prize,
                calm: reducedMotion(),
                onConfirm,
              })
          : undefined,
      });
    } else {
      this.payouts.clear();
    }
  }

  private animateDeal(): void {
    const layers = [this.playerCardsLayer, this.dealerCardsLayer, this.communityLayer];
    // 發牌途中 Play／棄牌看得到但不收，最後一張落定才開始算 buttonSwapGuardMs（決策者 2026-12-30）
    const cards = layers.reduce((sum, layer) => sum + layer.list.length, 0);
    this.swapGuard.deal();
    this.dealTimer?.remove();
    this.dealTimer = this.tweens.addCounter({
      duration: DEAL_MS + DEAL_STAGGER_MS * (cards - 1),
      onComplete: () => this.swapGuard.dealt(performance.now()),
    });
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
          duration: DEAL_MS,
          delay: (layerIndex * 3 + index) * DEAL_STAGGER_MS,
          ease: 'Cubic.easeOut',
        });
      });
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
