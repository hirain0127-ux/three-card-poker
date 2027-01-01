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
  SQUEEZE_TRAVEL,
} from '../config/game';
import {
  FlingTracker,
  catchRatioFor,
  createSqueezeState,
  dragSqueeze,
  finishSqueeze,
  isFullyPeeked,
  levelOffset,
  numberRatioFor,
  tickSqueeze,
  type SqueezeConfig,
  type SqueezeState,
} from '../game/squeeze';
import type { CardBackColor } from '../game/cardBack';
import { FastSwipe } from '../game/fastSwipe';
import type { Card } from '../rules/cards';
import { CARD_ASPECT, CARD_DISPLAY_WIDTH, ensureLargeBackTexture, ensureLargeCardTexture } from './cards';
import { HAND_SPRITES, type HandName } from './hands';
import { eventTime } from './eventTime';
import { RENDER_SCALE } from './hiDpi';
import { SideLast } from './sideLast';
import { HAS_CORNER_SQUEEZE, LAST_HINT, SIDE_HINTS, SLIDE_HINTS } from './sideHint';
import { SIDE_CARD } from './sideLayout';
import { HintArrow } from './hintArrow';
import { HINT_LINE, HINT_PAD, HINT_SIZE, fitHint, guideArea, hintX, type HintKind } from './hintLayout';
import { reducedMotion } from './jpCelebration';
import { TableGestures } from './tableGestures';
import { addButton, addLabel } from './widgets';
import { hbCartoonHand, hbGloveAlignment, hbSqueezeHandsMode } from '../../casino-integration/pokerOriginal/hbStorage';
import { gloveOverlayBox, hasGloveTheme, splitGloveThemeTexture } from '../../casino-integration/gloveThemes';
// 瞇最後一張就是德州撲克的瞇牌本身 (Hirain, 2027-01-01:
// 往下滑的瞇牌方式要變成橫向的，跟德州撲克一樣，先看花色；
// 它應該也是有兩種瞇牌模組）: the same poses, hand placements,
// slide axis, gesture detection and reveal thresholds as the
// UTH squeeze, imported rather than copied so the two tables
// can never drift apart.
import {
  SQUEEZE_POSES,
  cardSize,
  dragToProgress,
  handPlacement,
  slideAxis,
  slideTravel,
  type HandLayer,
} from '../../casino-integration/pokerOriginal/uth/ui/squeezeLayout';
import { detectSqueezeGesture, isSqueezeComplete } from '../../casino-integration/pokerOriginal/uth/rules/squeeze';

const CARD_WIDTH = 472;
const CARD_HEIGHT = CARD_WIDTH / CARD_ASPECT;
const CARD_TILT = Phaser.Math.DegToRad(SQUEEZE_TILT_DEG);
const VIDEO_TOP = 130 + DESIGN_OFFSET_Y;
const CARD_CENTER = { x: 353, y: 455 + VIDEO_TOP };

/**
 * 最後一張的咪法（決策者 2027-01-01）：每局從往右咪開始，咪牌時在畫面任何地方點兩下就換下一種：
 * 往右咪（橫拉）→ 橫式往下咪 → 邊咪 → 咪角（都在 sideLast.ts）→ 直接開牌。換的時候三張重新疊好、蓋住第三張。
 * 橫式往下咪跟德州撲克一樣：上面兩張往下推，先看邊上花色，八成揭曉。沒有直式。
 * 任何時候快速往右、左、下滑都直接開牌。
 */
const LAST = 'landscape';
/** 手指移動超過這麼多才算開始拉，點兩下時的抖動不算。 */
const PULL_STARTS = 6;
const GATHER_MS = 420;
/** 還沒看到第二張就換咪法時，先拉到剛好看見第二張的數字，停一下再收起來。 */
const SECOND_OPEN_MS = 260;
const SECOND_LOOK_MS = 500;
const COVER_MS = 140;


const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 瞇最後一張時牌心的位置、轉角與縮放，就是德州的姿勢
 *  （舞台同寬 720，高度差用 DESIGN_OFFSET_Y 置中）。 */
function lastPose(): { x: number; y: number; rotation: number; scale: number } {
  const pose = SQUEEZE_POSES[LAST];
  return {
    x: pose.stage.x,
    y: pose.stage.y + DESIGN_OFFSET_Y,
    rotation: Phaser.Math.DegToRad(pose.cardAngle),
    scale: cardSize(LAST).w / CARD_WIDTH,
  };
}

/** 德州橫瞇的手層：影子、牌後、牌前三組容器，
 *  位置相對牌心；左手帶著上面兩張牌往下走，右手固定壓住
 *  第三張的角落，跟德州桌上一模一樣。主題手套是 Hirain 的
 *  原始去背圖分左右層疊上去，手層就藏起來。 */
interface LastHandSet {
  shadow: Phaser.GameObjects.Container;
  back: Phaser.GameObjects.Container;
  front: Phaser.GameObjects.Container;
  images: Partial<Record<HandLayer, Phaser.GameObjects.Image>>;
  shadows: Partial<Record<'left' | 'right', Phaser.GameObjects.Image>>;
  overlayLeft?: Phaser.GameObjects.Image;
  overlayRight?: Phaser.GameObjects.Image;
}

const SHADOW_KEY = 'squeeze-card-shadow';
const SHADOW_MARGIN = 40;

const CONFIG: SqueezeConfig = {
  cardWidth: CARD_WIDTH,
  catchRatio: catchRatioFor(14),
  indexRatio: SQUEEZE_INDEX_RATIO,
  maxPeekRatio: SQUEEZE_MAX_PEEK_RATIO,
  travel: SQUEEZE_TRAVEL,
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
  /** 主題手套： Hirain's original 橫拉 cutout laid over the
   *  cards (2026-12-31: 直接套上去，不要做任何處理）, split
   *  into its left/right glove layers so the right glove
   *  follows the first card rightward and the left stays put,
   *  exactly like the original hand layers (2027-01-01:
   *  瞇牌的時候手不會動，往右拉右手應該跟著往右動）. Present
   *  only when a theme glove is worn; the hand layers hide. */
  private readonly themeLeft?: Phaser.GameObjects.Image;
  private readonly themeRight?: Phaser.GameObjects.Image;
  /** Aligned overlay box top-left (stage units), re-read at
   *  every open; both glove layers share it at rest. */
  private themeBase = { x: 0, y: 0 };
  private readonly handBase = new Map<HandName, { x: number; y: number }>();
  private readonly hint: Phaser.GameObjects.Text;
  /** 進入每種咪法時滑一次的方向箭頭。 */
  private readonly arrow: HintArrow;
  /** 提示是哪一種咪法的；同一種裡換字，字級和上緣都不變。 */
  private hintKind: HintKind | null = null;
  private hintTop = 0;
  private readonly openAll: Phaser.GameObjects.Container;
  /** 橫拉時原本的快速往右滑。 */
  private readonly fling = new FlingTracker();
  /** 任何咪法都算的快速滑。 */
  private readonly swipe = new FastSwipe();
  private readonly taps = new TableGestures<'next'>();
  private readonly side: SideLast;
  /** 牌還在動的時候做的手勢，動完再做。 */
  private pending: 'next' | 'open' | null = null;
  /** 第三張的角標露出來過，之後推回去也當作已經開了。 */
  private thirdSeen = false;
  private config = CONFIG;
  private state: SqueezeState = createSqueezeState();
  private dragging = false;
  private lifting = false;
  private cards: readonly Card[] = [];
  private back: CardBackColor = 'red';
  private finishing = false;
  private lastX = 0;
  /** slide：橫拉三張；gather：收攏轉橫中；last：橫式往下咪最後一張；side：邊咪和咪角，都由 SideLast 畫。 */
  private mode: 'slide' | 'gather' | 'last' | 'side' = 'slide';
  private lastProgress = 0;
  private lastHands: LastHandSet;
  /** 這一次拖曳是不是已經判定成往下拉。 */
  private lastSliding = false;
  /** 橫拉的手層要不要露（不要手／主題手套時藏起來）。 */
  private showSlideHands = true;
  private dragStart = { x: 0, y: 0 };
  private lastY = 0;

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
      this.handBase.set(name, { x, y: y + VIDEO_TOP });
      const image = scene.add
        .image(x, y + VIDEO_TOP, `hand-${name}`)
        .setOrigin(0)
        .setDisplaySize(width, height);
      this.hands.set(name, image);
      return image;
    };
    const behind = (['left-back', 'right-shade', 'right-back'] as const).map(sprite);
    const front = (['left-front', 'right-front'] as const).map(sprite);
    const character = hbCartoonHand() ?? 'doraemon';
    if (
      hbSqueezeHandsMode() === 'cartoon' &&
      hasGloveTheme(character) &&
      scene.textures.exists('glove-theme-slide')
    ) {
      // Shared alignment Hirain tuned himself （上下左右、放大
      // 縮小，全部共用） — same box for every theme glove.
      // Left/right layers of the same original picture: the
      // right glove is the pulling hand here, drawn on top.
      const box = gloveOverlayBox('slide', hbGloveAlignment('slide'));
      this.themeBase = { x: box.x, y: box.y + VIDEO_TOP };
      const layers = splitGloveThemeTexture(scene, 'glove-theme-slide', 'slide');
      const layer = (key: string) =>
        scene.add.image(box.x, box.y + VIDEO_TOP, key).setOrigin(0).setDisplaySize(box.w, box.h);
      this.themeLeft = layer(layers?.left ?? 'glove-theme-slide');
      this.themeRight = layers ? layer(layers.right) : undefined;
    }
    this.lastHands = this.makeLastHands();
    this.hint = addLabel(scene, GAME_WIDTH / 2, 0, '', undefined, '#f4e4b3').setBackgroundColor('#1c0d0f').setPadding(HINT_PAD.x, HINT_PAD.y, HINT_PAD.x, HINT_PAD.y);
    this.arrow = new HintArrow(scene);
    // 上限跟牌桌下排一起預留系統導覽安全距離（2026-12-31 上移
    // 88 單位）：短舞台上全部打開鍵不再貼底被導覽列壓住；長舞台
    // 本來就停在設計位置，不受影響。
    this.openAll = addButton(scene, 530, Math.min(1214 + DESIGN_OFFSET_Y, GAME_HEIGHT - 134), 220, 64, '全部打開', () => this.finish(), 'close').container;
    this.side = new SideLast(
      scene,
      { layer: this.cardLayer, images: this.cardImages, shadows: this.shadows },
      (text, grip) => this.setHint(text, grip),
      () => this.entered(),
      () => this.finish(),
    );
    this.root = scene.add
      .container(0, 0, [
        this.dim,
        this.lastHands.shadow,
        ...behind,
        this.lastHands.back,
        ...this.side.behind,
        this.cardLayer,
        ...front,
        this.lastHands.front,
        ...(this.themeLeft ? [this.themeLeft] : []),
        ...(this.themeRight ? [this.themeRight] : []),
        ...this.side.objects,
        this.hint,
        this.arrow.image,
        this.openAll,
      ])
      .setDepth(50)
      .setVisible(false);

    this.dim.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.dragging = true;
      this.lastSliding = false;
      this.lastX = pointer.x / RENDER_SCALE;
      this.lastY = pointer.y / RENDER_SCALE;
      this.dragStart = { x: this.lastX, y: this.lastY };
      this.fling.start(this.lastX, eventTime(pointer));
      this.swipe.start(this.lastX, this.lastY, eventTime(pointer));
      this.taps.down(pointer.id, this.lastX, this.lastY, eventTime(pointer), { doubleTap: 'next' });
    });
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onRelease, this);
    scene.input.on('pointerupoutside', this.onRelease, this);
  }

  /** 組一組德州手層，作法跟德州桌的 SqueezeView 一樣：
   *  手層位置相對牌心，主題手套用原始去背圖分左右層。 */
  private makeLastHands(): LastHandSet {
    const scene = this.scene;
    const make = (layer: HandLayer | 'shadow-left' | 'shadow-right') => {
      const key = `last-hand-${LAST}-${layer}`;
      if (!scene.textures.exists(key)) return undefined;
      const box = handPlacement(LAST, layer);
      return scene.add.image(box.x, box.y, key).setOrigin(0).setDisplaySize(box.w, box.h);
    };
    const images: LastHandSet['images'] = {
      'left-back': make('left-back'),
      'right-back': make('right-back'),
      'right-front': make('right-front'),
      'left-front': make('left-front'),
    };
    const shadows: LastHandSet['shadows'] = {
      left: make('shadow-left'),
      right: make('shadow-right'),
    };
    const character = hbCartoonHand() ?? 'doraemon';
    const themeKey = `glove-theme-${LAST}`;
    let overlayLeft: Phaser.GameObjects.Image | undefined;
    let overlayRight: Phaser.GameObjects.Image | undefined;
    if (
      hbSqueezeHandsMode() === 'cartoon' &&
      hasGloveTheme(character) &&
      scene.textures.exists(themeKey)
    ) {
      const box = gloveOverlayBox(LAST, hbGloveAlignment(LAST));
      const layers = splitGloveThemeTexture(scene, themeKey, LAST);
      const layer = (key: string) =>
        scene.add.image(box.x, box.y, key).setOrigin(0).setDisplaySize(box.w, box.h);
      overlayRight = layer(layers?.right ?? themeKey);
      overlayLeft = layers ? layer(layers.left) : undefined;
      for (const image of [...Object.values(images), shadows.left, shadows.right]) {
        image?.setVisible(false);
      }
    }
    const present = <T,>(items: (T | undefined)[]): T[] =>
      items.filter((item): item is T => item !== undefined);
    const set: LastHandSet = {
      images,
      shadows,
      overlayLeft,
      overlayRight,
      shadow: scene.add.container(0, 0, present([shadows.left, shadows.right])),
      back: scene.add.container(0, 0, present([images['left-back'], images['right-back']])),
      front: scene.add.container(0, 0, present([
        images['right-front'],
        images['left-front'],
        overlayRight,
        overlayLeft,
      ])),
    };
    for (const group of [set.shadow, set.back, set.front]) {
      group.setAlpha(0).setVisible(false);
    }
    return set;
  }

  /** 橫拉的手（真手層或主題手套）整組淡入淡出。 */
  private setSlideHandsAlpha(alpha: number): void {
    const shown = alpha > 0 && hbSqueezeHandsMode() !== 'none';
    this.hands.forEach((image) => {
      image.setAlpha(alpha).setVisible(shown && this.showSlideHands);
    });
    this.themeLeft?.setAlpha(alpha).setVisible(shown);
    this.themeRight?.setAlpha(alpha).setVisible(shown);
  }

  /** 一組德州手擺到牌心（cx, cy），左手跟著上面兩張牌的
   *  位移（ox, oy）走，右手固定——跟德州桌一模一樣。手套
   *  疊圖每次重讀共用校正值，慢連線晚到的校正也套得上。 */
  private layoutLastHands(
    alpha: number,
    cx: number,
    cy: number,
    ox: number,
    oy: number,
  ): void {
    const set = this.lastHands;
    const shown = alpha > 0 && hbSqueezeHandsMode() !== 'none';
    for (const group of [set.shadow, set.back, set.front]) {
      group.setPosition(cx, cy).setAlpha(alpha).setVisible(shown);
    }
    if (!shown) return;
    for (const layer of ['left-back', 'left-front'] as const) {
      const box = handPlacement(LAST, layer);
      set.images[layer]?.setPosition(box.x + ox, box.y + oy);
    }
    const leftShadow = handPlacement(LAST, 'shadow-left');
    set.shadows.left?.setPosition(leftShadow.x + ox, leftShadow.y + oy);
    if (set.overlayLeft || set.overlayRight) {
      const box = gloveOverlayBox(LAST, hbGloveAlignment(LAST));
      set.overlayRight?.setPosition(box.x, box.y).setDisplaySize(box.w, box.h);
      set.overlayLeft?.setPosition(box.x + ox, box.y + oy).setDisplaySize(box.w, box.h);
    }
  }

  get visible(): boolean {
    return this.root.visible;
  }

  /** 自動拿起桌上三張牌背，手進場並翻到第一張，接著才能瞇牌。 */
  open(cards: readonly Card[], back: CardBackColor): void {
    if (cards.length !== 3 || this.visible) {
      return;
    }
    this.config = { ...CONFIG, catchRatio: catchRatioFor(cards[1]!.rank) };
    this.state = createSqueezeState();
    this.mode = 'slide';
    this.lastProgress = 0;
    this.lastSliding = false;
    this.pending = null;
    this.thirdSeen = false;
    this.taps.reset();
    this.arrow.reset();
    this.dragging = false;
    this.finishing = false;
    this.side.hide();
    this.layoutLastHands(0, 0, 0, 0, 0);
    this.cards = cards;
    this.back = back;
    this.cardLayer.setAlpha(1);
    this.shadows.forEach((shadow) => shadow.setVisible(true));
    // 瞇牌手部調整「不要手」: card face only, no hand layers.
    // 預設手 shows every original layer; a theme glove
    // shows Hirain's original cutout instead, layers hidden.
    const showHands = hbSqueezeHandsMode() !== 'none' && !this.themeLeft;
    this.showSlideHands = showHands;
    this.hands.forEach((image) => {
      image.setAlpha(1).setVisible(showHands);
    });
    if (this.themeLeft) {
      // Re-apply the shared alignment at every squeeze open
      // (2027-01-01: 全部套上去）: the overlay is built once
      // with the scene, but the alignment Hirain tuned may
      // only land from the server after boot on a slow route —
      // the box must follow the latest shared values, not the
      // boot-time ones. UTH rebuilds its overlay per open.
      const box = gloveOverlayBox('slide', hbGloveAlignment('slide'));
      this.themeBase = { x: box.x, y: box.y + VIDEO_TOP };
      for (const image of [this.themeLeft, this.themeRight]) {
        image
          ?.setPosition(box.x, box.y + VIDEO_TOP)
          .setDisplaySize(box.w, box.h)
          .setAlpha(0)
          .setVisible(true);
      }
    }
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
    // Theme gloves enter from the sides like the real hands:
    // left glove from the left, right glove from the right.
    this.themeLeft
      ?.setPosition(this.themeBase.x + HAND_AWAY.left * (1 - progress), this.themeBase.y)
      .setAlpha(progress);
    this.themeRight
      ?.setPosition(this.themeBase.x + HAND_AWAY.right * (1 - progress), this.themeBase.y)
      .setAlpha(progress);
    this.hands.forEach((image, name) => {
      const base = this.handBase.get(name) ?? { x: HAND_SPRITES[name].x, y: HAND_SPRITES[name].y + VIDEO_TOP };
      image.setPosition(base.x + handAway(name) * (1 - progress), base.y);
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
    this.entered();
  }

  hide(): void {
    this.arrow.stop();
    this.root.setVisible(false);
    this.lifting = false;
    this.dragging = false;
    this.finishing = false;
    this.pending = null;
    this.taps.reset();
    this.side.hide();
    this.layoutLastHands(0, 0, 0, 0, 0);
    // 不再引用大圖，外面才能安全釋放貼圖
    this.cardImages.forEach((image) => image.setTexture(SHADOW_KEY));
  }

  update(): void {
    this.arrow.tick(performance.now());
    if (this.visible && !this.lifting && !this.finishing && this.mode === 'slide') {
      this.state = tickSqueeze(this.state, performance.now(), this.config);
    }
    if (this.visible && !this.finishing && this.mode === 'side') {
      this.side.tick(performance.now());
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.dragging || !this.visible || this.finishing) {
      return;
    }
    const now = performance.now();
    const x = pointer.x / RENDER_SCALE;
    const y = pointer.y / RENDER_SCALE;
    this.taps.move(pointer.id, x, y);
    this.swipe.move(x, y, eventTime(pointer));
    if (Math.hypot(x - this.dragStart.x, y - this.dragStart.y) > PULL_STARTS) {
      this.arrow.stop();
    }
    if (this.lifting) {
      this.lastX = x;
      this.lastY = y;
      this.fling.start(x, eventTime(pointer));
      return;
    }
    if (this.mode === 'gather') {
      this.lastX = x;
      this.lastY = y;
      return;
    }
    if (this.mode === 'last') {
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      this.lastX = x;
      this.lastY = y;
      // 只認往下拉；往左、往右都不做事
      this.lastSliding ||=
        detectSqueezeGesture(x - this.dragStart.x, y - this.dragStart.y, LAST) === 'slide';
      if (!this.lastSliding) {
        return;
      }
      this.lastProgress = Math.max(
        0,
        Math.min(1, this.lastProgress + dragToProgress(LAST, dx, dy)),
      );
      this.layoutLast();
      if (isSqueezeComplete(LAST, this.lastProgress)) {
        this.finish();
      }
      return;
    }
    if (this.mode === 'side') {
      if (this.side.drag(x - this.lastX, now, this.dragStart.x)) {
        vibrate();
      }
      this.lastX = x;
      this.lastY = y;
      return;
    }
    const before = this.state.stage;
    this.state = dragSqueeze(this.state, x - this.lastX, now, this.config);
    this.thirdSeen ||= isFullyPeeked(this.state, this.config);
    this.fling.move(x, eventTime(pointer));
    this.lastX = x;
    this.lastY = y;
    if (this.state.stage === 'catch' && before !== 'catch') {
      this.pulseCatch();
    }
    this.layout();
  }

  /** 點兩下：換下一種咪法。牌還在動就先記著。 */
  private next(): void {
    this.arrow.stop();
    if (this.lifting || this.mode === 'gather' || (this.mode === 'side' && (this.side.entering || this.side.crossing))) {
      this.pending = 'next';
    } else if (this.mode === 'last') {
      this.coverThenSide();
    } else if (this.mode === 'side' && HAS_CORNER_SQUEEZE && this.side.canCross) {
      this.side.toCorner();
    } else if (this.mode === 'side') {
      this.side.pullOut();
    } else if (this.thirdSeen) {
      this.finish();
    } else if (this.state.catchTriggered) {
      this.startGather();
    } else {
      this.showSecondNumber();
    }
  }

  /** 快速一滑：直接開牌。 */
  private openNow(): void {
    this.arrow.stop();
    if (this.lifting) {
      this.pending = 'open';
    } else if (this.mode === 'side' && !this.side.entering) {
      this.side.pullOut();
    } else {
      this.finish();
    }
  }

  private runPending(): void {
    const { pending } = this;
    this.pending = null;
    if (pending === 'next') {
      this.next();
    } else if (pending === 'open') {
      this.openNow();
    }
  }

  /** 還沒看到第二張就要換咪法：只拉到剛好看見第二張的數字，停一下再收攏，不整個拉開。 */
  private showSecondNumber(): void {
    this.mode = 'gather';
    this.dragging = false;
    const from = this.state.card1X;
    const to = CARD_WIDTH * numberRatioFor(this.cards[1]!.rank);
    const anim = { progress: 0 };
    this.scene.tweens.add({
      targets: anim,
      progress: 1,
      duration: SECOND_OPEN_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        if (this.mode !== 'gather') return;
        this.state = { ...this.state, card1X: lerp(from, to, anim.progress) };
        this.layout();
      },
      onComplete: () => {
        if (this.mode !== 'gather' || !this.visible) return;
        this.scene.tweens.add({
          targets: { progress: 0 },
          progress: 1,
          duration: SECOND_LOOK_MS,
          onComplete: () => {
            if (this.mode === 'gather' && this.visible) this.startGather();
          },
        });
      },
    });
  }

  /** 橫咪換邊咪：先把上面兩張推回去蓋好第三張，手才放開，角標不會閃出來。 */
  private coverThenSide(): void {
    const from = this.lastProgress;
    if (from <= 0) {
      this.startSide();
      return;
    }
    this.mode = 'gather';
    this.dragging = false;
    const anim = { progress: 0 };
    this.scene.tweens.add({
      targets: anim,
      progress: 1,
      duration: COVER_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        if (this.mode !== 'gather') return;
        this.lastProgress = from * (1 - anim.progress);
        this.layoutLast();
      },
      onComplete: () => {
        if (this.mode !== 'gather' || !this.visible) return;
        this.lastProgress = 0;
        this.layoutLast();
        this.startSide();
      },
    });
  }

  /** 三張已經收成一疊，直接放到邊咪的位置。 */
  private startSide(): void {
    this.mode = 'side';
    this.dragging = false;
    this.layoutLastHands(0, this.cardLayer.x, this.cardLayer.y, 0, 0);
    this.side.enter(this.cards[2]!);
  }

  /** 三張收攏成一疊並轉橫，換成德州橫瞇的手，然後只咪
   *  最後一張——完全沒開的概念，上面兩張蓋好第三張。 */
  private startGather(): void {
    this.mode = 'gather';
    this.dragging = false;
    this.lastProgress = 0;
    this.scene.tweens.killTweensOf(this.cardLayer);
    this.setHint(LAST_HINT, 'last');
    const pose = lastPose();
    const from = {
      card1X: this.state.card1X,
      card2X: this.state.card2X,
      x: this.cardLayer.x,
      y: this.cardLayer.y,
      rotation: this.cardLayer.rotation,
      scale: this.cardLayer.scaleX,
    };
    const anim = { progress: 0 };
    this.scene.tweens.add({
      targets: anim,
      progress: 1,
      duration: GATHER_MS,
      ease: 'Cubic.easeInOut',
      onUpdate: () => {
        if (this.mode !== 'gather') return;
        const t = anim.progress;
        const k = 1 - t;
        this.state = { ...this.state, card1X: from.card1X * k, card2X: from.card2X * k };
        const offsets = [0, this.state.card2X, this.state.card1X].map((distance) =>
          levelOffset(distance, CARD_TILT),
        );
        offsets.forEach(({ x, y }, index) => {
          this.cardImages[index]!.setPosition(x, y);
          this.shadows[index]!.setPosition(x, y + 4);
        });
        const cx = lerp(from.x, pose.x, t);
        const cy = lerp(from.y, pose.y, t);
        this.cardLayer
          .setPosition(cx, cy)
          .setRotation(lerp(from.rotation, pose.rotation, t))
          .setScale(lerp(from.scale, pose.scale, t));
        // 換手只發生在中段：橫拉的手先收，德州橫瞇的手再出。
        this.setSlideHandsAlpha(Math.max(0, 1 - t * 2));
        this.layoutLastHands(Math.max(0, t * 2 - 1), cx, cy, 0, 0);
      },
      onComplete: () => {
        if (this.mode !== 'gather' || !this.visible) return;
        this.mode = 'last';
        this.layoutLast();
        this.entered();
      },
    });
  }

  /** 瞇最後一張的排版：第三張不動，第一、二張一起沿德州的
   *  推牌方向往下走。橫瞇時牌轉橫，露出來的是第三張的長邊，
   *  邊上花色先看到，角落數字被右手壓住——跟德州一模一樣。 */
  private layoutLast(): void {
    const pose = lastPose();
    this.cardLayer.setPosition(pose.x, pose.y).setRotation(pose.rotation).setScale(pose.scale);
    const axis = slideAxis(LAST);
    const travel = this.lastProgress * slideTravel(LAST);
    const ox = axis.x * travel;
    const oy = axis.y * travel;
    // 舞台位移換回牌組的本地座標（牌組轉了 pose.rotation、
    // 縮了 pose.scale）：橫瞇時本地就是往右，剛好沿牌寬推。
    const cos = Math.cos(pose.rotation);
    const sin = Math.sin(pose.rotation);
    const localX = (ox * cos + oy * sin) / pose.scale;
    const localY = (-ox * sin + oy * cos) / pose.scale;
    this.cardImages.forEach((image, index) => {
      const x = index === 0 ? 0 : localX;
      const y = index === 0 ? 0 : localY;
      image.setPosition(x, y);
      this.shadows[index]!.setPosition(x, y + 4);
    });
    this.setSlideHandsAlpha(0);
    this.layoutLastHands(1, pose.x, pose.y, ox, oy);
    this.setHint(LAST_HINT, 'last');
  }

  private onRelease(pointer: Phaser.Input.Pointer): void {
    this.lastSliding = false;
    if (!this.dragging) {
      return;
    }
    this.dragging = false;
    if (pointer.wasCanceled) {
      this.taps.reset();
      return;
    }
    const at = eventTime(pointer);
    const tapped = this.taps.up(pointer.id, pointer.x / RENDER_SCALE, pointer.y / RENDER_SCALE, at);
    if (!this.visible || this.finishing) {
      return;
    }
    if (tapped) {
      this.next();
    } else if (this.swipe.direction(at) || (this.mode === 'slide' && !this.lifting && this.fling.isFling(at))) {
      this.openNow();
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
    // 往右拉，右手套跟著第一張往右走，左手套固定——跟原版
    // 真手一模一樣 (MOVING_HANDS above; 2027-01-01).
    this.layoutLastHands(0, 0, 0, 0, 0);
    this.setSlideHandsAlpha(1);
    this.themeLeft?.setPosition(this.themeBase.x, this.themeBase.y);
    this.themeRight?.setPosition(this.themeBase.x + handX, this.themeBase.y);
    this.hands.forEach((image, name) => {
      const base = this.handBase.get(name) ?? { x: HAND_SPRITES[name].x, y: HAND_SPRITES[name].y + VIDEO_TOP };
      const follow = MOVING_HANDS.has(name) ? 1 : 0;
      image.setPosition(base.x + handX * follow, base.y);
    });
    this.setHint(this.hintText(), 'slide');
  }

  private setHint(text: string, kind: HintKind): void {
    if (kind !== this.hintKind) {
      this.hintKind = kind;
      this.fitHint(text, kind);
    }
    const { hint } = this;
    hint.setText(text);
    hint.setPosition(hintX(kind, hint.width), this.hintTop + hint.height / 2);
  }

  /** 決定這種咪法的字級和高度：會出現的每一句都要放得下。 */
  private fitHint(text: string, kind: HintKind): void {
    const { hint } = this;
    const full = HINT_SIZE[kind];
    const setSize = (size: number): void => {
      hint.setFontSize(size);
      hint.setLineSpacing(size * HINT_LINE - hint.style.getTextMetrics().fontSize);
    };
    setSize(full);
    const lines = kind === 'side' ? SIDE_HINTS : (kind === 'corner' ? [text] : SLIDE_HINTS).map((each) => ({ text: each, from: 0 }));
    const measured = lines.map((line) => {
      hint.setText(line.text);
      return { width: hint.width, height: hint.height, shift: line.from * SIDE_CARD.length };
    });
    const scaled = (length: number, pad: number, size: number): number => ((length - pad * 2) * size) / full + pad * 2;
    const { size, top } = fitHint(kind, (each) => measured.map(({ width, height, shift }) => ({
      width: scaled(width, HINT_PAD.x, each),
      height: scaled(height, HINT_PAD.y, each),
      shift,
    })));
    setSize(size);
    this.hintTop = top;
  }

  /** 剛進入這種咪法、可以開始拉了：箭頭滑一次。進場時先做了的手勢接著做。 */
  private entered(): void {
    const { hint, hintKind, hintTop: top } = this;
    if (hintKind) {
      this.arrow.start(hintKind, guideArea(hintKind, { x: hint.x, top, height: hint.height }), performance.now(), reducedMotion());
    }
    this.runPending();
  }

  private hintText(): string {
    return SLIDE_HINTS[this.thirdSeen ? 2 : this.state.catchTriggered ? 1 : 0];
  }

  private pulseCatch(): void {
    vibrate();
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
    this.arrow.stop();
    this.finishing = true;
    this.dragging = false;
    this.pending = null;
    this.mode = 'slide';
    this.side.leave();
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
    // Theme gloves leave the way the real hands do: each glove
    // slides out its own side while fading.
    if (this.themeLeft) {
      this.scene.tweens.add({
        targets: this.themeLeft,
        x: this.themeLeft.x + HAND_AWAY.left,
        alpha: 0,
        duration: 240,
        ease: 'Cubic.easeIn',
      });
    }
    if (this.themeRight) {
      this.scene.tweens.add({
        targets: this.themeRight,
        x: this.themeRight.x + HAND_AWAY.right,
        alpha: 0,
        duration: 240,
        ease: 'Cubic.easeIn',
      });
    }
    // 瞇最後一張的德州手也一起退場（橫拉時本來就藏著）。
    for (const group of [this.lastHands.shadow, this.lastHands.back, this.lastHands.front]) {
      if (!group.visible) continue;
      this.scene.tweens.add({
        targets: group,
        y: group.y + 500,
        alpha: 0,
        duration: 240,
        ease: 'Cubic.easeIn',
      });
    }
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
        // 邊咪時轉過來放的牌，回牌桌時轉正
        rotation: 0,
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
      // 橫瞇時牌組縮到德州尺寸，攤開回牌桌要放回原尺寸。
      scaleX: 1,
      scaleY: 1,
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

function vibrate(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(25);
  }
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
