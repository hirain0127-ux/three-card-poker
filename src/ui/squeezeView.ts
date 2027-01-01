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
import { eventTime } from './eventTime';
import { RENDER_SCALE } from './hiDpi';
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
import {
  detectSqueezeGesture,
  isSqueezeComplete,
  type SqueezeOrientation,
} from '../../casino-integration/pokerOriginal/uth/rules/squeeze';

const CARD_WIDTH = 472;
const CARD_HEIGHT = CARD_WIDTH / CARD_ASPECT;
const CARD_TILT = Phaser.Math.DegToRad(SQUEEZE_TILT_DEG);
const VIDEO_TOP = 130 + DESIGN_OFFSET_Y;
const CARD_CENTER = { x: 353, y: 455 + VIDEO_TOP };

/**
 * 德州式瞇最後一張（Hirain, 2027-01-01）：橫拉開到第二張之後，
 * 往下滑就切換——三張收攏成一疊（完全沒開的概念）並轉橫，
 * 上面兩張往下推，只瞇還沒看的第三張。瞇法跟德州撲克一模
 * 一樣、兩種模組都有：預設橫瞇（牌轉橫、往下拉先看邊上
 * 花色，拉到八成揭曉），往左拉轉直瞇（往下拉看數字，六成
 * 揭曉），直瞇時往右拉轉回橫瞇。手勢沒變，變的是瞇的方式
 * ——之前做成只有直式推數字是錯的。
 */
const SWITCH_DOWN_PX = 90;
const GATHER_MS = 420;
const ROTATE_MS = 300;
const COVER_MS = 140;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 瞇最後一張時牌心的位置、轉角與縮放，就是德州的姿勢
 *  （舞台同寬 720，高度差用 DESIGN_OFFSET_Y 置中）。 */
function lastPose(orientation: SqueezeOrientation): {
  x: number;
  y: number;
  rotation: number;
  scale: number;
} {
  const pose = SQUEEZE_POSES[orientation];
  return {
    x: pose.stage.x,
    y: pose.stage.y + DESIGN_OFFSET_Y,
    rotation: Phaser.Math.DegToRad(pose.cardAngle),
    scale: cardSize(orientation).w / CARD_WIDTH,
  };
}

/** 一組德州手層（直瞇或橫瞇）：影子、牌後、牌前三組容器，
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
  /** slide：橫拉三張；gather：收攏轉橫中；last：德州式瞇最後一張。 */
  private mode: 'slide' | 'gather' | 'last' = 'slide';
  private lastProgress = 0;
  /** 瞇最後一張的模組：預設橫瞇，往左拉轉直瞇、往右拉轉回來。 */
  private lastOrientation: SqueezeOrientation = 'landscape';
  private lastHands: Record<SqueezeOrientation, LastHandSet>;
  private rotating = false;
  /** 這一次拖曳在瞇最後一張裡判定成什麼，跟德州一樣判定一次。 */
  private lastGesture: 'none' | 'slide' | 'rotate' = 'none';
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
    this.lastHands = {
      portrait: this.makeLastHands('portrait'),
      landscape: this.makeLastHands('landscape'),
    };
    this.hint = addLabel(scene, GAME_WIDTH / 2, 112 + DESIGN_OFFSET_Y, '', 26, '#f4e4b3').setBackgroundColor('#1c0d0f').setPadding(26, 10, 26, 10);
    // 上限跟牌桌下排一起預留系統導覽安全距離（2026-12-31 上移
    // 88 單位）：短舞台上全部打開鍵不再貼底被導覽列壓住；長舞台
    // 本來就停在設計位置，不受影響。
    this.openAll = addButton(scene, 530, Math.min(1214 + DESIGN_OFFSET_Y, GAME_HEIGHT - 134), 220, 64, '全部打開', () => this.finish(), 'close').container;
    this.root = scene.add
      .container(0, 0, [
        this.dim,
        this.lastHands.portrait.shadow,
        this.lastHands.landscape.shadow,
        ...behind,
        this.lastHands.portrait.back,
        this.lastHands.landscape.back,
        this.cardLayer,
        ...front,
        this.lastHands.portrait.front,
        this.lastHands.landscape.front,
        ...(this.themeLeft ? [this.themeLeft] : []),
        ...(this.themeRight ? [this.themeRight] : []),
        this.hint,
        this.openAll,
      ])
      .setDepth(50)
      .setVisible(false);

    this.dim.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.dragging = true;
      this.lastGesture = 'none';
      this.lastX = pointer.x / RENDER_SCALE;
      this.lastY = pointer.y / RENDER_SCALE;
      this.dragStart = { x: this.lastX, y: this.lastY };
      this.fling.start(this.lastX, eventTime(pointer));
    });
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onRelease, this);
    scene.input.on('pointerupoutside', this.onRelease, this);
  }

  /** 組一組德州手層，作法跟德州桌的 SqueezeView 一樣：
   *  手層位置相對牌心，主題手套用原始去背圖分左右層。 */
  private makeLastHands(orientation: SqueezeOrientation): LastHandSet {
    const scene = this.scene;
    const make = (layer: HandLayer | 'shadow-left' | 'shadow-right') => {
      const key = `last-hand-${orientation}-${layer}`;
      if (!scene.textures.exists(key)) return undefined;
      const box = handPlacement(orientation, layer);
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
    const themeKey = `glove-theme-${orientation}`;
    let overlayLeft: Phaser.GameObjects.Image | undefined;
    let overlayRight: Phaser.GameObjects.Image | undefined;
    if (
      hbSqueezeHandsMode() === 'cartoon' &&
      hasGloveTheme(character) &&
      scene.textures.exists(themeKey)
    ) {
      const box = gloveOverlayBox(orientation, hbGloveAlignment(orientation));
      const layers = splitGloveThemeTexture(scene, themeKey, orientation);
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
    orientation: SqueezeOrientation,
    alpha: number,
    cx: number,
    cy: number,
    ox: number,
    oy: number,
  ): void {
    const set = this.lastHands[orientation];
    const shown = alpha > 0 && hbSqueezeHandsMode() !== 'none';
    for (const group of [set.shadow, set.back, set.front]) {
      group.setPosition(cx, cy).setAlpha(alpha).setVisible(shown);
    }
    if (!shown) return;
    for (const layer of ['left-back', 'left-front'] as const) {
      const box = handPlacement(orientation, layer);
      set.images[layer]?.setPosition(box.x + ox, box.y + oy);
    }
    const leftShadow = handPlacement(orientation, 'shadow-left');
    set.shadows.left?.setPosition(leftShadow.x + ox, leftShadow.y + oy);
    if (set.overlayLeft || set.overlayRight) {
      const box = gloveOverlayBox(orientation, hbGloveAlignment(orientation));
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
    this.lastOrientation = 'landscape';
    this.rotating = false;
    this.lastGesture = 'none';
    this.dragging = false;
    this.finishing = false;
    this.layoutLastHands('portrait', 0, 0, 0, 0, 0);
    this.layoutLastHands('landscape', 0, 0, 0, 0, 0);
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
  }

  hide(): void {
    this.root.setVisible(false);
    this.lifting = false;
    this.dragging = false;
    this.finishing = false;
    this.rotating = false;
    this.layoutLastHands('portrait', 0, 0, 0, 0, 0);
    this.layoutLastHands('landscape', 0, 0, 0, 0, 0);
    // 不再引用大圖，外面才能安全釋放貼圖
    this.cardImages.forEach((image) => image.setTexture(SHADOW_KEY));
  }

  update(): void {
    if (this.visible && !this.lifting && !this.finishing && this.mode === 'slide') {
      this.state = tickSqueeze(this.state, performance.now(), this.config);
    }
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.dragging || !this.visible || this.finishing) {
      return;
    }
    const now = performance.now();
    const x = pointer.x / RENDER_SCALE;
    const y = pointer.y / RENDER_SCALE;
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
      // 德州式瞇最後一張，判定跟德州桌一樣：往下拉是瞇牌
      // （橫瞇先看邊上花色、直瞇看數字），橫瞇往左拉轉直瞇、
      // 直瞇往右拉轉回橫瞇，一次拖曳只判定一次。
      const dx = x - this.lastX;
      const dy = y - this.lastY;
      this.lastX = x;
      this.lastY = y;
      if (this.rotating) {
        return;
      }
      if (this.lastGesture === 'none') {
        const gesture = detectSqueezeGesture(
          x - this.dragStart.x,
          y - this.dragStart.y,
          this.lastOrientation,
        );
        if (gesture === 'rotate') {
          this.lastGesture = 'rotate';
          this.startRotateLast();
          return;
        }
        if (gesture !== 'slide') {
          return;
        }
        this.lastGesture = 'slide';
      }
      if (this.lastGesture !== 'slide') {
        return;
      }
      this.lastProgress = Math.max(
        0,
        Math.min(1, this.lastProgress + dragToProgress(this.lastOrientation, dx, dy)),
      );
      this.layoutLast();
      if (isSqueezeComplete(this.lastOrientation, this.lastProgress)) {
        this.finish();
      }
      return;
    }
    // 開到第二張之後往下滑：切換成德州式瞇最後一張。
    const cumDx = x - this.dragStart.x;
    const cumDy = y - this.dragStart.y;
    if (
      this.state.catchTriggered &&
      cumDy >= SWITCH_DOWN_PX &&
      cumDy > Math.abs(cumDx) * 1.5
    ) {
      this.lastX = x;
      this.lastY = y;
      this.startGather();
      return;
    }
    const before = this.state.stage;
    this.state = dragSqueeze(this.state, x - this.lastX, now, this.config);
    this.fling.move(x, eventTime(pointer));
    this.lastX = x;
    this.lastY = y;
    if (this.state.stage === 'catch' && before !== 'catch') {
      this.pulseCatch();
    }
    this.layout();
  }

  /** 三張收攏成一疊並轉橫，換成德州橫瞇的手，然後只瞇
   *  最後一張——完全沒開的概念，上面兩張蓋好第三張。 */
  private startGather(): void {
    this.mode = 'gather';
    this.dragging = false;
    this.lastOrientation = 'landscape';
    this.lastProgress = 0;
    const pose = lastPose('landscape');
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
        this.layoutLastHands('landscape', Math.max(0, t * 2 - 1), cx, cy, 0, 0);
      },
      onComplete: () => {
        if (this.mode !== 'gather' || !this.visible) return;
        this.mode = 'last';
        this.layoutLast();
      },
    });
  }

  /** 橫瞇↔直瞇轉向，跟德州桌一樣：先把上面兩張推回蓋好
   *  第三張，手才換邊，轉完進度歸零重新瞇。 */
  private startRotateLast(): void {
    if (this.rotating || this.finishing || this.mode !== 'last') {
      return;
    }
    this.rotating = true;
    this.dragging = false;
    const fromProgress = this.lastProgress;
    const turn = () => {
      const fromOrientation = this.lastOrientation;
      const toOrientation: SqueezeOrientation =
        fromOrientation === 'landscape' ? 'portrait' : 'landscape';
      const from = lastPose(fromOrientation);
      const to = lastPose(toOrientation);
      const anim = { progress: 0 };
      this.scene.tweens.add({
        targets: anim,
        progress: 1,
        duration: ROTATE_MS,
        ease: 'Cubic.easeInOut',
        onUpdate: () => {
          if (!this.rotating || this.mode !== 'last') return;
          const t = anim.progress;
          const cx = lerp(from.x, to.x, t);
          const cy = lerp(from.y, to.y, t);
          this.cardLayer
            .setPosition(cx, cy)
            .setRotation(lerp(from.rotation, to.rotation, t))
            .setScale(lerp(from.scale, to.scale, t));
          this.layoutLastHands(fromOrientation, Math.max(0, 1 - t * 2), cx, cy, 0, 0);
          this.layoutLastHands(toOrientation, Math.max(0, t * 2 - 1), cx, cy, 0, 0);
        },
        onComplete: () => {
          if (!this.rotating || this.mode !== 'last' || !this.visible) return;
          this.lastOrientation = toOrientation;
          this.lastProgress = 0;
          this.rotating = false;
          this.layoutLast();
        },
      });
    };
    if (fromProgress <= 0) {
      turn();
      return;
    }
    const anim = { progress: 0 };
    this.scene.tweens.add({
      targets: anim,
      progress: 1,
      duration: COVER_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        if (!this.rotating || this.mode !== 'last') return;
        this.lastProgress = fromProgress * (1 - anim.progress);
        this.layoutLast();
      },
      onComplete: () => {
        if (!this.rotating || this.mode !== 'last' || !this.visible) return;
        this.lastProgress = 0;
        this.layoutLast();
        turn();
      },
    });
  }

  /** 瞇最後一張的排版：第三張不動，第一、二張一起沿德州的
   *  推牌方向往下走。橫瞇時牌轉橫，露出來的是第三張的長邊，
   *  邊上花色先看到，角落數字被右手壓住——跟德州一模一樣。 */
  private layoutLast(): void {
    const orientation = this.lastOrientation;
    const pose = lastPose(orientation);
    this.cardLayer.setPosition(pose.x, pose.y).setRotation(pose.rotation).setScale(pose.scale);
    const axis = slideAxis(orientation);
    const travel = this.lastProgress * slideTravel(orientation);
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
    const other: SqueezeOrientation = orientation === 'landscape' ? 'portrait' : 'landscape';
    this.layoutLastHands(other, 0, pose.x, pose.y, 0, 0);
    this.layoutLastHands(orientation, 1, pose.x, pose.y, ox, oy);
    this.hint.setText(
      orientation === 'landscape'
        ? '往下拉看邊上花色，瞇最後一張　往左拉轉直式'
        : '往下拉看數字，瞇最後一張　往右拉轉橫式',
    );
  }

  private onRelease(pointer: Phaser.Input.Pointer): void {
    this.lastGesture = 'none';
    if (!this.dragging) {
      return;
    }
    this.dragging = false;
    if (
      this.visible &&
      !this.lifting &&
      !this.finishing &&
      this.mode === 'slide' &&
      this.fling.isFling(eventTime(pointer))
    ) {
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
    // 往右拉，右手套跟著第一張往右走，左手套固定——跟原版
    // 真手一模一樣 (MOVING_HANDS above; 2027-01-01).
    this.layoutLastHands('portrait', 0, 0, 0, 0, 0);
    this.layoutLastHands('landscape', 0, 0, 0, 0, 0);
    this.setSlideHandsAlpha(1);
    this.themeLeft?.setPosition(this.themeBase.x, this.themeBase.y);
    this.themeRight?.setPosition(this.themeBase.x + handX, this.themeBase.y);
    this.hands.forEach((image, name) => {
      const base = this.handBase.get(name) ?? { x: HAND_SPRITES[name].x, y: HAND_SPRITES[name].y + VIDEO_TOP };
      const follow = MOVING_HANDS.has(name) ? 1 : 0;
      image.setPosition(base.x + handX * follow, base.y);
    });
    this.hint.setText(this.hintText());
  }

  private hintText(): string {
    if (isFullyPeeked(this.state, this.config)) {
      return '快速往右滑，三張攤開';
    }
    if (this.state.catchTriggered) {
      return '繼續往右拉看第三張，或往下滑改橫瞇最後一張';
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
    this.rotating = false;
    this.mode = 'slide';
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
    for (const set of [this.lastHands.portrait, this.lastHands.landscape]) {
      for (const group of [set.shadow, set.back, set.front]) {
        if (!group.visible) continue;
        this.scene.tweens.add({
          targets: group,
          y: group.y + 500,
          alpha: 0,
          duration: 240,
          ease: 'Cubic.easeIn',
        });
      }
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
