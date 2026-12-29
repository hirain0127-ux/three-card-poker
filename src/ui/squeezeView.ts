import Phaser from 'phaser';
import {
  DESIGN_OFFSET_Y,
  GAME_HEIGHT,
  GAME_WIDTH,
  MAX_GAME_HEIGHT,
  SQUEEZE_CATCH_PAUSE_MS,
  SQUEEZE_INDEX_RATIO,
  SQUEEZE_MAX_PEEK_RATIO,
  SQUEEZE_TILT_DEG,
} from '../config/game';
import {
  FlingTracker,
  catchRatioFor,
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  isFullyPeeked,
  levelOffset,
  tickSqueeze,
  type SqueezeConfig,
  type SqueezeState,
} from '../game/squeeze';
import type { CardBackColor } from '../game/cardBack';
import type { Card } from '../rules/cards';
import { CARD_ASPECT, CARD_DISPLAY_WIDTH, ensureLargeBackTexture, ensureLargeCardTexture } from './cards';
import { HAND_SPRITES, type HandName } from './hands';
import { RENDER_SCALE } from './hiDpi';
import { addButton, addLabel } from './widgets';

const CARD_WIDTH = 472;
const CARD_HEIGHT = CARD_WIDTH / CARD_ASPECT;
const CARD_TILT = Phaser.Math.DegToRad(SQUEEZE_TILT_DEG);
const VIDEO_TOP = 130 + DESIGN_OFFSET_Y;
const CARD_CENTER = { x: 353, y: 455 + VIDEO_TOP };

const SHADOW_KEY = 'squeeze-card-shadow';
const SHADOW_MARGIN = 40;

const CONFIG: SqueezeConfig = {
  cardWidth: CARD_WIDTH,
  catchRatio: catchRatioFor(14),
  indexRatio: SQUEEZE_INDEX_RATIO,
  maxPeekRatio: SQUEEZE_MAX_PEEK_RATIO,
  catchPauseMs: SQUEEZE_CATCH_PAUSE_MS,
};

/** 捏著第一張的右手整隻跟著走，左手固定，牌從左拇指底下滑過去。 */
const MOVING_HANDS: ReadonlySet<HandName> = new Set(['right-shade', 'right-back', 'right-front']);

/** 從桌上拿起三張牌背、翻到第一張的時間。 */
const LIFT_MS = 620;
/** 手從畫面外進出的距離。 */
const HAND_AWAY = { left: -780, right: 480 };
const handAway = (name: HandName): number => (name.startsWith('left') ? HAND_AWAY.left : HAND_AWAY.right);

interface SqueezeViewOptions {
  /** 攤開後三張牌在牌桌上的中心。 */
  table: { x: number; y: number };
  tableGap: number;
  onDone: () => void;
}

export class SqueezeView {
  private readonly root: Phaser.GameObjects.Container;
  private readonly dim: Phaser.GameObjects.Rectangle;
  private readonly cardLayer: Phaser.GameObjects.Container;
  /** 依疊放順序：第三張、第二張、第一張。 */
  private readonly cardImages: Phaser.GameObjects.Image[];
  private readonly shadows: Phaser.GameObjects.Image[];
  private readonly hands = new Map<HandName, Phaser.GameObjects.Image>();
  private readonly hint: Phaser.GameObjects.Text;
  private readonly openAll: Phaser.GameObjects.Container;
  private readonly fling = new FlingTracker();
  private config = CONFIG;
  private state: SqueezeState = createSqueezeState();
  private dragging = false;
  private lifting = false;
  private cards: readonly Card[] = [];
  private back: CardBackColor = 'red';
  private finishing = false;
  private lastX = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: SqueezeViewOptions,
  ) {
    ensureShadowTexture(scene);
    this.dim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, MAX_GAME_HEIGHT, 0x0a0405, 0.9)
      .setInteractive();
    this.shadows = [0, 1, 2].map(() =>
      scene.add
        .image(0, 0, SHADOW_KEY)
        .setDisplaySize(CARD_WIDTH + SHADOW_MARGIN * 2, CARD_HEIGHT + SHADOW_MARGIN * 2),
    );
    this.cardImages = [0, 1, 2].map(() => scene.add.image(0, 0, SHADOW_KEY));
    this.cardLayer = scene.add.container(
      CARD_CENTER.x,
      CARD_CENTER.y,
      this.cardImages.flatMap((image, index) => [this.shadows[index]!, image]),
    );
    const sprite = (name: HandName) => {
      const { x, y, width, height } = HAND_SPRITES[name];
      const image = scene.add
        .image(x, y + VIDEO_TOP, `hand-${name}`)
        .setOrigin(0)
        .setDisplaySize(width, height);
      this.hands.set(name, image);
      return image;
    };
    const behind = (['left-back', 'right-shade', 'right-back'] as const).map(sprite);
    const front = (['left-front', 'right-front'] as const).map(sprite);
    this.hint = addLabel(scene, GAME_WIDTH / 2, 112 + DESIGN_OFFSET_Y, '', 26, '#f4e4b3').setBackgroundColor('#1c0d0f').setPadding(26, 10, 26, 10);
    this.openAll = addButton(scene, 530, Math.min(1214 + DESIGN_OFFSET_Y, GAME_HEIGHT - 46), 220, 64, '全部打開', () => this.finish(), 'close').container;
    this.root = scene.add
      .container(0, 0, [this.dim, ...behind, this.cardLayer, ...front, this.hint, this.openAll])
      .setDepth(50)
      .setVisible(false);

    this.dim.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.dragging = true;
      this.lastX = pointer.x / RENDER_SCALE;
      this.fling.start(this.lastX, eventTime(pointer));
    });
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onRelease, this);
    scene.input.on('pointerupoutside', this.onRelease, this);
  }

  get visible(): boolean {
    return this.root.visible;
  }

  /** 自動拿起桌上三張牌背，手進場並翻到第一張，接著才能咪牌。 */
  open(cards: readonly Card[], back: CardBackColor): void {
    if (cards.length !== 3 || this.visible) {
      return;
    }
    this.config = { ...CONFIG, catchRatio: catchRatioFor(cards[1]!.rank) };
    this.state = createSqueezeState();
    this.dragging = false;
    this.finishing = false;
    this.cards = cards;
    this.back = back;
    this.cardLayer.setAlpha(1);
    this.shadows.forEach((shadow) => shadow.setVisible(true));
    this.hands.forEach((image) => image.setAlpha(1));
    this.hint.setVisible(false);
    this.openAll.setVisible(false);
    this.lifting = true;
    this.layout();
    // 先把大圖畫好，翻面時才不會卡
    this.showFaces(true);
    this.showFaces(false);
    this.layoutLift(0);
    this.root.setVisible(true);
    const lift = { progress: 0 };
    this.scene.tweens.add({
      targets: lift,
      progress: 1,
      duration: LIFT_MS,
      ease: 'Sine.easeInOut',
      onUpdate: () => this.lifting && this.layoutLift(lift.progress),
      onComplete: () => this.endLift(),
    });
  }

  /** progress 0 是桌上三張牌背，1 是拿在手上、看到第一張。前半收成一疊，正中間翻面。 */
  private layoutLift(progress: number): void {
    const { table, tableGap } = this.options;
    const from = CARD_DISPLAY_WIDTH / CARD_WIDTH;
    const mix = (a: number, b: number): number => a + (b - a) * progress;
    const scale = mix(from, 1);
    this.cardLayer
      .setPosition(mix(table.x, CARD_CENTER.x), mix(table.y, CARD_CENTER.y))
      .setRotation(CARD_TILT * progress)
      .setScale(scale * Math.max(0.02, Math.abs(Math.cos(Math.PI * progress))), scale);
    const spread = Math.max(0, 1 - progress / 0.45) * ((CARD_DISPLAY_WIDTH + tableGap) / from);
    this.cardImages.forEach((image, index) => {
      const x = (1 - index) * spread;
      image.setPosition(x, 0);
      this.shadows[index]!.setPosition(x, 4);
    });
    this.showFaces(progress >= 0.5);
    this.dim.setAlpha(progress);
    this.hands.forEach((image, name) => {
      image.setPosition(HAND_SPRITES[name].x + handAway(name) * (1 - progress), HAND_SPRITES[name].y + VIDEO_TOP);
      if (name === 'right-shade') {
        // 指縫的暗影在牌底下多補了一段，等牌快就位才出現；手本身全程完整
        image.setAlpha(Math.max(0, (progress - 0.88) / 0.12));
      }
    });
  }

  private showFaces(faceUp: boolean): void {
    this.cardImages.forEach((image, index) => {
      const key = faceUp
        ? ensureLargeCardTexture(this.scene, this.cards[2 - index]!)
        : ensureLargeBackTexture(this.scene, this.back);
      image.setTexture(key).setDisplaySize(CARD_WIDTH, CARD_HEIGHT);
    });
  }

  private endLift(): void {
    if (!this.lifting) {
      return;
    }
    this.layoutLift(1);
    this.lifting = false;
    this.cardLayer.setPosition(CARD_CENTER.x, CARD_CENTER.y).setRotation(CARD_TILT).setScale(1);
    this.hint.setVisible(true);
    this.openAll.setVisible(true);
    this.layout();
  }

  hide(): void {
    this.root.setVisible(false);
    this.lifting = false;
    this.dragging = false;
    this.finishing = false;
    // 不再引用大圖，外面才能安全釋放貼圖
    this.cardImages.forEach((image) => image.setTexture(SHADOW_KEY));
  }

  update(): void {
    if (this.visible && !this.lifting && !this.finishing) {
      this.state = tickSqueeze(this.state, performance.now(), this.config);
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.dragging || !this.visible || this.finishing) {
      return;
    }
    const now = performance.now();
    const x = pointer.x / RENDER_SCALE;
    if (this.lifting) {
      this.lastX = x;
      this.fling.start(x, eventTime(pointer));
      return;
    }
    const before = this.state.stage;
    this.state = dragSqueeze(this.state, x - this.lastX, now, this.config);
    this.fling.move(x, eventTime(pointer));
    this.lastX = x;
    if (this.state.stage === 'catch' && before !== 'catch') {
      this.pulseCatch();
    }
    this.layout();
  }

  private onRelease(pointer: Phaser.Input.Pointer): void {
    if (!this.dragging) {
      return;
    }
    this.dragging = false;
    if (this.visible && !this.lifting && !this.finishing && this.fling.isFling(eventTime(pointer))) {
      this.finish();
    }
  }

  private layout(): void {
    const { card1X, card2X } = this.state;
    const offsets = [0, card2X, card1X].map((distance) => levelOffset(distance, CARD_TILT));
    offsets.forEach(({ x, y }, index) => {
      this.cardImages[index]!.setPosition(x, y);
      this.shadows[index]!.setPosition(x, y + 4);
    });
    const handX = card1X / Math.cos(CARD_TILT);
    this.hands.forEach((image, name) => {
      const base = HAND_SPRITES[name];
      const follow = MOVING_HANDS.has(name) ? 1 : 0;
      image.setPosition(base.x + handX * follow, base.y + VIDEO_TOP);
    });
    this.hint.setText(this.hintText());
  }

  private hintText(): string {
    if (isFullyPeeked(this.state, this.config)) {
      return '快速往右滑，三張攤開';
    }
    if (this.state.catchTriggered) {
      return '繼續往右拉，看第三張';
    }
    return '往右慢慢拉，看第二張';
  }

  private pulseCatch(): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(25);
    }
    // 牌輕輕頓一下，像手指抓到第二張
    this.scene.tweens.add({
      targets: this.cardLayer,
      x: CARD_CENTER.x - 4,
      duration: SQUEEZE_CATCH_PAUSE_MS / 3,
      yoyo: true,
      ease: 'Sine.easeOut',
    });
  }

  private finish(): void {
    if (this.finishing || this.lifting || !this.visible) {
      return;
    }
    this.finishing = true;
    this.dragging = false;
    this.state = finishSqueeze(this.state);
    this.hint.setVisible(false);
    this.openAll.setVisible(false);
    this.scene.tweens.killTweensOf(this.cardLayer);
    this.hands.forEach((image, name) => {
      this.scene.tweens.add({
        targets: image,
        x: image.x + handAway(name),
        alpha: 0,
        duration: 240,
        ease: 'Cubic.easeIn',
      });
    });
    this.shadows.forEach((shadow) => shadow.setVisible(false));
    this.scene.tweens.add({ targets: this.dim, alpha: 0, duration: 380 });
    const { table, tableGap } = this.options;
    const scale = CARD_DISPLAY_WIDTH / this.cardImages[0]!.width;
    this.cardImages.forEach((image, index) => {
      // 第一張（疊在最上面）放最左邊，跟牌桌順序一致
      const slot = 2 - index;
      this.scene.tweens.add({
        targets: image,
        x: (slot - 1) * (CARD_DISPLAY_WIDTH + tableGap),
        y: 0,
        scaleX: scale,
        scaleY: scale,
        duration: 380,
        ease: 'Cubic.easeInOut',
      });
    });
    this.scene.tweens.add({
      targets: this.cardLayer,
      x: table.x,
      y: table.y,
      rotation: 0,
      duration: 380,
      ease: 'Cubic.easeInOut',
      onComplete: () => {
        if (!this.finishing) {
          return;
        }
        this.hide();
        this.options.onDone();
      },
    });
  }
}

/** 用觸控事件本身的時間，畫面掉格時滑動速度才不會算錯。 */
function eventTime(pointer: Phaser.Input.Pointer): number {
  return pointer.event?.timeStamp ?? performance.now();
}

function ensureShadowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHADOW_KEY)) {
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH + SHADOW_MARGIN * 2;
  canvas.height = CARD_HEIGHT + SHADOW_MARGIN * 2;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.beginPath();
    ctx.roundRect(SHADOW_MARGIN, SHADOW_MARGIN, CARD_WIDTH, CARD_HEIGHT, 20);
    ctx.fill();
  }
  scene.textures.addCanvas(SHADOW_KEY, canvas);
}
