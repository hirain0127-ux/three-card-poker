import type Phaser from 'phaser';
import { hbSqueezeHandsMode } from '../../casino-integration/pokerOriginal/hbStorage';
import type { Card } from '../rules/cards';
import { sideFace, uprightFace } from '../sideSqueeze/cardFace';
import {
  cornerShown,
  createSideState,
  dragSide,
  openSide,
  sidePhase,
  tickSide,
  type SideOpening,
  type SideState,
} from '../sideSqueeze/core';
import { DEFAULT_CORNER_CONFIG, dragCorner } from '../sideSqueeze/corner';
import { PAPER } from './cardArt/pen';
import { CROSS, crossFrame } from './cornerMove';
import { LOOSE, addLooseTexture } from './looseHand';
import { CORNER_HINT, sideHint } from './sideHint';
import {
  HAND_ART,
  REVEAL_SHIFT,
  SIDE_CARD,
  SIDE_COVER,
  SIDE_COVERS,
  STACK_RIGHT,
  cornerPatch,
  leftHandAt,
  middlePatch,
  cornerPullOf,
  pullOf,
  rightHandAt,
  sidePose,
} from './sideLayout';

/** 收攏後把牌放下來：只往下這麼一點，不轉、不飛（決策者 2027-01-01 18:40）。 */
const PUT_DOWN_MS = 120;
const PUT_DOWN_FROM = -16;
const OPEN_MS = { slide: 260, 'pull-out': 180 } as const;
/** 整張揭曉後停著給玩家看的時間。 */
const LOOK_MS = 600;
const LEAVE_MS = 240;
/** 手離開畫面的距離。 */
const AWAY = { left: -500, right: 620 };

/**
 * 左手一張，邊咪和咪角共用；右手分牌前（拇指）和牌後（其他手指和手掌），牌夾在中間。
 * 還沒有照這個拿法做的手套，戴主題手套時這兩種咪法也用這組手，不混用。
 */
const HAND_KEYS = {
  left: 'side-hand-left',
  side: { front: 'side-hand-right-front', back: 'side-hand-right-back' },
  corner: { front: 'corner-hand-right-front', back: 'corner-hand-right-back' },
} as const;

/** SqueezeView 交給邊咪用的牌組；圖依疊放順序是第三張、第二張、第一張。 */
export interface SideCards {
  layer: Phaser.GameObjects.Container;
  images: readonly Phaser.GameObjects.Image[];
  shadows: readonly Phaser.GameObjects.Image[];
}

/**
 * 最後一張的邊咪和咪角：牌轉橫疊成一疊，左手壓住上面的牌，右手把第三張往右抽。
 * 規則都在 sideSqueeze，位置在 sideLayout、cornerMove，這裡只負責畫。由 SqueezeView 在 side 模式時呼叫。
 */
export class SideLast {
  /** 依疊放順序，放在牌組上面。 */
  readonly objects: Phaser.GameObjects.GameObject[];
  /** 放在牌組下面：右手的手指和手掌。 */
  readonly behind: Phaser.GameObjects.GameObject[];
  private readonly patch: Phaser.GameObjects.Rectangle;
  private readonly left: Phaser.GameObjects.Image | undefined;
  private readonly rightFront: Phaser.GameObjects.Image | undefined;
  private readonly rightBack: Phaser.GameObjects.Image | undefined;
  private state: SideState = createSideState();
  private card: Card | null = null;
  /** 右手現在是哪一種拿法；corner 就是咪角。 */
  private grip: 'side' | 'corner' = 'side';
  /** 疊牌右緣在畫面上的 x。 */
  private stack = STACK_RIGHT;
  /** 畫面上第三張拉開多少（牌長的比例）。 */
  private pull = 0;
  /** 動畫進行中，手指不能拉。 */
  private busy = false;
  /** 牌還在放下來。 */
  entering = false;
  /** 正在從邊咪換到咪角。 */
  crossing = false;
  /** 每次進場、退場都加一，舊的動畫就不再作用。 */
  private run = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly cards: SideCards,
    private readonly onHint: (text: string, grip: 'side' | 'corner') => void,
    /** 進場或換咪法的動畫播完，可以開始拉。 */
    private readonly onReady: () => void,
    private readonly onDone: () => void,
  ) {
    this.patch = scene.add.rectangle(0, 0, 1, 1, Number.parseInt(PAPER.slice(1), 16)).setOrigin(0).setVisible(false);
    addLooseTexture(scene, HAND_KEYS.side.back, 'side');
    addLooseTexture(scene, HAND_KEYS.corner.back, 'corner');
    const hand = (key: string) =>
      scene.textures.exists(key) ? scene.add.image(0, 0, key).setVisible(false) : undefined;
    this.rightBack = hand(HAND_KEYS.side.back);
    this.left = hand(HAND_KEYS.left);
    this.rightFront = hand(HAND_KEYS.side.front);
    const present = (items: (Phaser.GameObjects.GameObject | undefined)[]) => items.filter((item) => item !== undefined);
    this.behind = present([this.rightBack]);
    this.objects = present([this.patch, this.left, this.rightFront]);
  }

  /** 牌已經收成一疊、第三張整張蓋好：直接換到邊咪的位置和方向，輕輕放下。 */
  enter(card: Card): void {
    const { layer, images } = this.cards;
    const pose = sidePose();
    this.card = card;
    this.state = createSideState();
    this.run += 1;
    this.entering = true;
    this.crossing = false;
    this.stack = STACK_RIGHT;
    this.pull = 0;
    this.setGrip('side');
    this.onHint(sideHint('sides'), 'side');
    // 第三張這時整張蓋著，轉過來看不見
    images[0]!.setRotation(Math.PI);
    images.forEach((_image, index) => {
      const { x, y } = this.restOf(index);
      this.place(index, x, y);
    });
    layer.setRotation(pose.rotation).setScale(pose.scale);
    const putDown = (t: number): void => this.draw({ x: 0, y: 0, rotation: 0 }, PUT_DOWN_FROM * (1 - t));
    putDown(0);
    this.animate(PUT_DOWN_MS, putDown, () => {
      this.busy = false;
      this.entering = false;
      this.layout();
      this.onReady();
    });
  }

  /** 可以從邊咪換到咪角：還沒揭曉，也還不是咪角。 */
  get canCross(): boolean {
    return !this.busy && this.grip === 'side' && this.state.stage !== 'open';
  }

  /** 邊咪換咪角：收齊、右手滑出畫面換拿法、伸回牌下、輕拉出白邊。左手一直壓著牌，不換圖。 */
  toCorner(): void {
    const from = this.pull;
    this.run += 1;
    this.crossing = true;
    this.onHint(CORNER_HINT, 'corner');
    this.animate(CROSS.nudge, (t) => {
      const ms = t * CROSS.nudge;
      const { stack, pull, grip, right } = crossFrame(ms, from);
      this.stack = stack;
      this.pull = pull;
      if (ms >= CROSS.gather) {
        // 已經整張蓋好，邊咪時轉過來的牌在底下轉正
        this.cards.images[0]!.setRotation(0);
      }
      this.setGrip(grip);
      this.draw(right);
    }, () => {
      this.busy = false;
      this.crossing = false;
      this.onReady();
    }, 'Linear');
  }

  tick(now: number): void {
    if (!this.busy) {
      this.state = tickSide(this.state, now);
    }
  }

  /** 手指往右移了 dx（畫面單位），startX 是按下去的位置。回傳是不是剛停在卡點，讓外面震一下。 */
  drag(dx: number, now: number, startX: number): boolean {
    if (this.busy) {
      return false;
    }
    if (this.grip === 'corner') {
      const pull = dragCorner(this.pull, cornerPullOf(dx, startX));
      const reached = pull === DEFAULT_CORNER_CONFIG.stopAt && this.pull < pull;
      this.pull = pull;
      this.draw();
      return reached;
    }
    const before = this.state;
    const next = dragSide(before, pullOf(dx), now);
    if (next.stage === 'open') {
      this.reveal('slide');
      return false;
    }
    this.state = next;
    this.layout();
    return next.stage === 'catch' && before.stage !== 'catch';
  }

  /** 快速一滑，或在最後一種咪法點兩下：右手把牌抽出來。換咪法換到一半也可以。 */
  pullOut(): void {
    if (this.crossing || !this.busy) {
      this.reveal('pull-out');
    }
  }

  /** 牌要攤回牌桌了，手往兩旁退場。 */
  leave(): void {
    this.stop();
    this.patch.setVisible(false);
    this.rightBack?.setTexture(HAND_KEYS[this.grip].back + LOOSE);
    for (const [hand, away] of [[this.left, AWAY.left], [this.rightFront, AWAY.right], [this.rightBack, AWAY.right]] as const) {
      if (hand?.visible) {
        this.scene.tweens.add({ targets: hand, x: hand.x + away, alpha: 0, duration: LEAVE_MS, ease: 'Cubic.easeIn' });
      }
    }
  }

  hide(): void {
    this.stop();
    this.card = null;
    this.patch.setVisible(false);
    this.cards.images[0]!.setRotation(0);
    for (const hand of [this.left, this.rightFront, this.rightBack]) {
      hand?.setVisible(false);
    }
  }

  private stop(): void {
    this.run += 1;
    this.busy = false;
    this.entering = false;
    this.crossing = false;
  }

  private reveal(openedBy: SideOpening): void {
    this.stop();
    const from = { pull: this.pull, stack: this.stack };
    const stackTo = STACK_RIGHT + REVEAL_SHIFT;
    this.state = openSide(this.state, openedBy);
    this.animate(OPEN_MS[openedBy], (t) => {
      this.pull = mix(from.pull, 1, t);
      this.stack = mix(from.stack, stackTo, t);
      // 左手跟著疊牌，右手放開往右離開
      this.draw({ x: AWAY.right * t, y: 0, rotation: 0 });
    }, () => this.animate(LOOK_MS, () => undefined, this.onDone));
  }

  private layout(): void {
    this.pull = this.state.pull;
    this.draw();
    this.onHint(sideHint(sidePhase(this.state)), 'side');
  }

  /** 照 stack、pull 把牌、遮片、手都擺好。right 是右手離開牌的距離和轉角，down 是整組往下的距離。 */
  private draw(right = { x: 0, y: 0, rotation: 0 }, down = 0): void {
    const pose = sidePose(this.stack);
    this.cards.layer.setPosition(pose.x, pose.y + down);
    this.place(0, 0, (this.pull * SIDE_CARD.length) / SIDE_CARD.scale);
    this.layoutPatch();
    const shown = hbSqueezeHandsMode() !== 'none';
    const art = HAND_ART[this.grip];
    const at = rightHandAt(this.stack, this.pull);
    // 手離開牌了，牌後的手指換成修圓指尖的版本
    this.rightBack?.setTexture(HAND_KEYS[this.grip].back + (right.x > 2 ? LOOSE : ''));
    for (const hand of [this.rightFront, this.rightBack]) {
      hand
        ?.setPosition(at.x + right.x, at.y + right.y + down)
        .setRotation(((art.rotation + right.rotation) * Math.PI) / 180)
        .setAlpha(1)
        .setVisible(shown);
    }
    const left = leftHandAt(this.stack);
    this.left?.setPosition(left.x, left.y + down).setAlpha(1).setVisible(shown);
  }

  private layoutPatch(): void {
    const face = this.card && !cornerShown(this.state) ? sideFace(this.card) : null;
    // 咪角時牌已經轉正，中間花色的位置照正的算
    const box =
      face && (this.grip === 'side' ? cornerPatch(face, this.pull, this.stack) : middlePatch(uprightFace(this.card!), this.pull, this.stack));
    this.patch.setVisible(Boolean(box));
    if (box) {
      this.patch.setPosition(box.x, box.y).setDisplaySize(box.width, box.height);
    }
  }

  private restOf(index: number): { x: number; y: number } {
    return index === 2 ? SIDE_COVERS[SIDE_COVER].first : { x: 0, y: 0 };
  }

  private place(index: number, x: number, y: number): void {
    this.cards.images[index]!.setPosition(x, y);
    this.cards.shadows[index]!.setPosition(x, y);
  }

  private setGrip(grip: 'side' | 'corner'): void {
    this.grip = grip;
    const fit = (hand: Phaser.GameObjects.Image | undefined, { width, height, anchor, scale, rotation }: (typeof HAND_ART)['left']) =>
      hand?.setOrigin(anchor.x / width, anchor.y / height).setScale(scale).setRotation((rotation * Math.PI) / 180);
    fit(this.left, HAND_ART.left);
    fit(this.rightFront?.setTexture(HAND_KEYS[grip].front), HAND_ART[grip]);
    fit(this.rightBack?.setTexture(HAND_KEYS[grip].back), HAND_ART[grip]);
  }

  private animate(duration: number, draw: (progress: number) => void, then: () => void, ease = 'Cubic.easeInOut'): void {
    const { run } = this;
    const motion = { progress: 0 };
    this.busy = true;
    this.scene.tweens.add({
      targets: motion,
      progress: 1,
      duration,
      ease,
      onUpdate: () => run === this.run && draw(motion.progress),
      onComplete: () => {
        if (run === this.run) {
          draw(1);
          then();
        }
      },
    });
  }
}

function mix(from: number, to: number, progress: number): number {
  return from + (to - from) * progress;
}
