import Phaser from 'phaser';
import {
  DESIGN_OFFSET_Y,
  GAME_HEIGHT,
  GAME_WIDTH,
  SQUEEZE_CATCH_PAUSE_MS,
  SQUEEZE_INDEX_RATIO,
  SQUEEZE_MAX_PEEK_RATIO,
} from '../config/game';
import {
  FlingTracker,
  catchRatioFor,
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  isFullyPeeked,
  levelOffset,
  suitCover,
  tickSqueeze,
  type SqueezeConfig,
  type SqueezeState,
} from '../game/squeeze';
import type { Card } from '../rules/cards';
import { CARD_ASPECT, CARD_DISPLAY_WIDTH, ensureLargeCardTexture } from './cards';
import { FACE_HEIGHT, FACE_WIDTH, INDEX_SUIT_COVER } from './cardArt/cardFaces';
import { PAPER } from './cardArt/pen';
import { HAND_SPRITES, type HandName } from './hands';
import { RENDER_SCALE } from './hiDpi';
import { addButton, addLabel } from './widgets';

/** 牌的位置與傾斜角度照咪牌影片：影片裁切範圍寬 720，剛好等於畫面寬。 */
const CARD_WIDTH = 472;
const CARD_HEIGHT = CARD_WIDTH / CARD_ASPECT;
const CARD_TILT = Phaser.Math.DegToRad(8);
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

/** 推第一張的左拇指、捏右上角的右手會跟著第一張走，其餘手指當煞車不動。 */
const MOVING_HANDS: ReadonlySet<HandName> = new Set(['left-thumb', 'right-thumb', 'right-back']);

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
  /** 蓋住第二張角落小花色的留白，跟牌面同色。 */
  private readonly suitBlank: Phaser.GameObjects.Rectangle;
  private readonly hands = new Map<HandName, Phaser.GameObjects.Image>();
  private readonly hint: Phaser.GameObjects.Text;
  private readonly openAll: Phaser.GameObjects.Container;
  private readonly fling = new FlingTracker();
  private config = CONFIG;
  private state: SqueezeState = createSqueezeState();
  private dragging = false;
  private finishing = false;
  private lastX = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: SqueezeViewOptions,
  ) {
    ensureShadowTexture(scene);
    this.dim = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0a0405, 0.9)
      .setInteractive();
    this.shadows = [0, 1, 2].map(() =>
      scene.add
        .image(0, 0, SHADOW_KEY)
        .setDisplaySize(CARD_WIDTH + SHADOW_MARGIN * 2, CARD_HEIGHT + SHADOW_MARGIN * 2),
    );
    this.cardImages = [0, 1, 2].map(() => scene.add.image(0, 0, SHADOW_KEY));
    this.suitBlank = scene.add
      .rectangle(
        0,
        0,
        ((INDEX_SUIT_COVER.right - INDEX_SUIT_COVER.left) / FACE_WIDTH) * CARD_WIDTH,
        ((INDEX_SUIT_COVER.bottom - INDEX_SUIT_COVER.top) / FACE_HEIGHT) * CARD_HEIGHT,
        Phaser.Display.Color.HexStringToColor(PAPER).color,
      )
      .setOrigin(0);
    this.cardLayer = scene.add.container(
      CARD_CENTER.x,
      CARD_CENTER.y,
      this.cardImages.flatMap((image, index) => [
        this.shadows[index]!,
        image,
        ...(index === 1 ? [this.suitBlank] : []),
      ]),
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
    const behind = (['left-back', 'left-finger-a', 'left-finger-b', 'right-back'] as const).map(sprite);
    const front = (['left-front', 'left-thumb', 'right-thumb'] as const).map(sprite);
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

  open(cards: readonly Card[]): void {
    if (cards.length !== 3 || this.visible) {
      return;
    }
    this.config = { ...CONFIG, catchRatio: catchRatioFor(cards[1]!.rank) };
    this.state = createSqueezeState();
    this.dragging = false;
    this.finishing = false;
    this.cardLayer.setPosition(CARD_CENTER.x, CARD_CENTER.y).setRotation(CARD_TILT).setAlpha(1);
    this.cardImages.forEach((image, index) => {
      image.setTexture(ensureLargeCardTexture(this.scene, cards[2 - index]!)).setDisplaySize(CARD_WIDTH, CARD_HEIGHT);
      this.shadows[index]!.setVisible(true);
    });
    this.hands.forEach((image) => image.setAlpha(1));
    this.hint.setVisible(true);
    this.openAll.setVisible(true);
    this.dim.setAlpha(1);
    this.layout();
    this.root.setVisible(true);
  }

  hide(): void {
    this.root.setVisible(false);
    this.dragging = false;
    this.finishing = false;
    // 不再引用大圖，外面才能安全釋放貼圖
    this.cardImages.forEach((image) => image.setTexture(SHADOW_KEY));
  }

  update(): void {
    if (this.visible && !this.finishing) {
      this.state = tickSqueeze(this.state, performance.now(), this.config);
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.dragging || !this.visible || this.finishing) {
      return;
    }
    const now = performance.now();
    const x = pointer.x / RENDER_SCALE;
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
    if (this.visible && !this.finishing && this.fling.isFling(eventTime(pointer))) {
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
    const second = offsets[1]!;
    this.suitBlank
      .setPosition(
        second.x + (INDEX_SUIT_COVER.left / FACE_WIDTH - 0.5) * CARD_WIDTH,
        second.y + (INDEX_SUIT_COVER.top / FACE_HEIGHT - 0.5) * CARD_HEIGHT,
      )
      .setAlpha(suitCover(this.state, this.config))
      .setVisible(!this.finishing);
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
    if (this.finishing || !this.visible) {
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
        x: image.x + (name.startsWith('left') ? -520 : 420),
        alpha: 0,
        duration: 240,
        ease: 'Cubic.easeIn',
      });
    });
    this.shadows.forEach((shadow) => shadow.setVisible(false));
    this.suitBlank.setVisible(false);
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
