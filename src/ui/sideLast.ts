import type Phaser from 'phaser';
import { hbCartoonHand, hbGloveAlignment, hbSqueezeHandsMode } from '../../casino-integration/pokerOriginal/hbStorage';
import { gloveOverlayBox, hasGloveTheme, splitGloveThemeTexture } from '../../casino-integration/gloveThemes';
import { handPlacement } from '../../casino-integration/pokerOriginal/uth/ui/squeezeLayout';
import type { Card } from '../rules/cards';
import { sideFace, turnsForSide } from '../sideSqueeze/cardFace';
import {
  cornerShown,
  createSideState,
  dragSide,
  handOffsets,
  openSide,
  sidePhase,
  tickSide,
  type SideOpening,
  type SidePhase,
  type SideState,
} from '../sideSqueeze/core';
import { PAPER } from './cardArt/pen';
import { REVEAL_SHIFT, SIDE_CARD, SIDE_COVER, SIDE_COVERS, SIDE_ZOOM, cornerPatch, pullOf, sidePose } from './sideLayout';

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
 * 兩隻手都用現有的圖層，不另外加圖。左手是直咪的左手；右手是橫咪的左手左右翻面再轉向，
 * 因為現成的右手圖右側是切齊的，移到畫面中間會看到切口。
 * tip：拇指尖在圖上的比例位置。at：拇指尖在畫面上的位置（左手相對牌心，右手相對第三張的右上角）。
 * at 和 scale 是放大前的值，用的時候都乘 SIDE_ZOOM，手和牌的相對位置才不變。
 */
const HANDS = {
  left: {
    pose: 'portrait',
    photoTip: { x: 0.846, y: 0.03 },
    gloveTip: { x: 0.635, y: 0.35 },
    at: { x: 105, y: 0 },
    scale: 0.8,
    flip: 1,
    rotation: 0,
  },
  right: {
    pose: 'landscape',
    photoTip: { x: 0.362, y: 0.015 },
    gloveTip: { x: 0.157, y: 0.283 },
    at: { x: -84, y: 40 },
    scale: 0.72,
    flip: -1,
    rotation: -75,
  },
} as const;
type Side = keyof typeof HANDS;

/** 提示只看拉了多少，不看牌，才不會洩漏點數。 */
const HINTS: Record<SidePhase, string> = {
  sides: '往右慢慢拉，先看兩邊\n點兩下開牌',
  first: '再拉，看中間有沒有\n點兩下開牌',
  second: '再拉，中間還有沒有\n點兩下開牌',
};

/** SqueezeView 交給邊咪用的牌組；圖依疊放順序是第三張、第二張、第一張。 */
export interface SideCards {
  layer: Phaser.GameObjects.Container;
  images: readonly Phaser.GameObjects.Image[];
  shadows: readonly Phaser.GameObjects.Image[];
}

/**
 * 最後一張的邊咪：牌轉橫疊成一疊，左手壓住上面的牌，右手把第三張往右抽。
 * 規則都在 sideSqueeze/core，這裡只負責畫。由 SqueezeView 在 side 模式時呼叫。
 */
export class SideLast {
  /** 依疊放順序，放在牌組上面。 */
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly patch: Phaser.GameObjects.Rectangle;
  private readonly hands: Partial<Record<Side, Phaser.GameObjects.Image>>;
  private state: SideState = createSideState();
  private card: Card | null = null;
  /** 動畫進行中，手指不能拉。 */
  private busy = false;
  /** 牌還在放下來。 */
  entering = false;
  /** 每次進場、退場都加一，舊的動畫就不再作用。 */
  private run = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly cards: SideCards,
    private readonly onHint: (text: string) => void,
    /** 進場動畫播完，可以開始拉。 */
    private readonly onReady: () => void,
    private readonly onDone: () => void,
  ) {
    this.patch = scene.add.rectangle(0, 0, 1, 1, Number.parseInt(PAPER.slice(1), 16)).setOrigin(0).setVisible(false);
    this.hands = { left: this.makeHand('left'), right: this.makeHand('right') };
    this.objects = [this.patch, ...Object.values(this.hands).filter((hand) => hand !== undefined)];
  }

  private gloved(side: Side): boolean {
    return (
      hbSqueezeHandsMode() === 'cartoon' &&
      hasGloveTheme(hbCartoonHand() ?? 'doraemon') &&
      this.scene.textures.exists(`glove-theme-${HANDS[side].pose}`)
    );
  }

  private makeHand(side: Side): Phaser.GameObjects.Image | undefined {
    const { pose } = HANDS[side];
    const theme = `glove-theme-${pose}`;
    const key = this.gloved(side)
      ? splitGloveThemeTexture(this.scene, theme, pose)?.left
      : `last-hand-${pose}-left-front`;
    return key && this.scene.textures.exists(key) ? this.scene.add.image(0, 0, key).setVisible(false) : undefined;
  }

  /** 牌已經收成一疊、第三張整張蓋好：直接換到邊咪的位置和方向，輕輕放下。 */
  enter(card: Card): void {
    const { layer, images } = this.cards;
    const pose = sidePose();
    this.card = card;
    this.state = createSideState();
    this.run += 1;
    this.entering = true;
    this.onHint(HINTS.sides);
    this.sizeHands();
    // 第三張這時整張蓋著，轉過來看不見
    images[0]!.setRotation(turnsForSide(card) ? Math.PI : 0);
    images.forEach((_image, index) => {
      const { x, y } = this.restOf(index);
      this.place(index, x, y);
    });
    layer.setRotation(pose.rotation).setScale(pose.scale);
    const putDown = (t: number): void => {
      const lift = PUT_DOWN_FROM * (1 - t);
      layer.setPosition(pose.x, pose.y + lift);
      this.placeHands(0, 0, 1, lift);
    };
    putDown(0);
    this.animate(PUT_DOWN_MS, putDown, () => {
      this.busy = false;
      this.entering = false;
      this.layout();
      this.onReady();
    });
  }

  tick(now: number): void {
    if (!this.busy) {
      this.state = tickSide(this.state, now);
    }
  }

  /** 手指往右移了 dx（畫面單位）。回傳是不是剛停在卡點，讓外面震一下。 */
  drag(dx: number, now: number): boolean {
    if (this.busy) {
      return false;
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

  /** 快速往右一滑：右手把牌抽出來。 */
  pullOut(): void {
    if (!this.busy) {
      this.reveal('pull-out');
    }
  }

  /** 牌要攤回牌桌了，手往兩旁退場。 */
  leave(): void {
    this.run += 1;
    this.busy = false;
    this.entering = false;
    this.patch.setVisible(false);
    for (const side of ['left', 'right'] as const) {
      const hand = this.hands[side];
      if (hand?.visible) {
        this.scene.tweens.add({ targets: hand, x: hand.x + AWAY[side], alpha: 0, duration: LEAVE_MS, ease: 'Cubic.easeIn' });
      }
    }
  }

  hide(): void {
    this.run += 1;
    this.busy = false;
    this.entering = false;
    this.card = null;
    this.patch.setVisible(false);
    this.cards.images[0]!.setRotation(0);
    for (const hand of Object.values(this.hands)) {
      hand?.setVisible(false);
    }
  }

  private reveal(openedBy: SideOpening): void {
    const { layer } = this.cards;
    const from = this.state.pull;
    const { x, y } = sidePose();
    this.state = openSide(this.state, openedBy);
    this.layoutPatch();
    this.animate(OPEN_MS[openedBy], (t) => {
      const pull = mix(from, 1, t);
      layer.setPosition(x + REVEAL_SHIFT * t, y);
      this.place(0, 0, (pull * SIDE_CARD.length) / SIDE_CARD.scale);
      // 左手跟著疊牌，右手放開往右離開
      this.placeHands(REVEAL_SHIFT * t, pull * SIDE_CARD.length + AWAY.right * t, 1);
    }, () => this.animate(LOOK_MS, () => undefined, this.onDone));
  }

  private layout(): void {
    const { left, right } = handOffsets(this.state);
    this.place(0, 0, (this.state.pull * SIDE_CARD.length) / SIDE_CARD.scale);
    this.placeHands(left * SIDE_CARD.length, right * SIDE_CARD.length, 1);
    this.layoutPatch();
    this.onHint(HINTS[sidePhase(this.state)]);
  }

  private layoutPatch(): void {
    const box = this.card && !cornerShown(this.state) ? cornerPatch(sideFace(this.card), this.state.pull) : null;
    this.patch.setVisible(box !== null);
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

  /** 手套的共用校正值可能晚到，每次進場重算大小。 */
  private sizeHands(): void {
    for (const side of ['left', 'right'] as const) {
      const { pose, photoTip, gloveTip, scale, flip, rotation } = HANDS[side];
      const glove = this.gloved(side);
      const box = glove ? gloveOverlayBox(pose, hbGloveAlignment(pose)) : handPlacement(pose, 'left-front');
      const tip = glove ? gloveTip : photoTip;
      const hand = this.hands[side];
      if (!hand) continue;
      hand
        .setOrigin(tip.x, tip.y)
        .setScale((flip * scale * SIDE_ZOOM * box.w) / hand.width, (scale * SIDE_ZOOM * box.h) / hand.height)
        .setRotation((rotation * Math.PI) / 180);
    }
  }

  private placeHands(left: number, right: number, alpha: number, down = 0): void {
    const pose = sidePose();
    const shown = alpha > 0 && hbSqueezeHandsMode() !== 'none';
    this.hands.left
      ?.setPosition(pose.x + HANDS.left.at.x * SIDE_ZOOM + left, pose.y + HANDS.left.at.y * SIDE_ZOOM + down)
      .setAlpha(alpha)
      .setVisible(shown);
    this.hands.right
      ?.setPosition(
        pose.x + SIDE_CARD.length / 2 + HANDS.right.at.x * SIDE_ZOOM + right,
        pose.y - SIDE_CARD.short / 2 + HANDS.right.at.y * SIDE_ZOOM + down,
      )
      .setAlpha(alpha)
      .setVisible(shown);
  }

  private animate(duration: number, draw: (progress: number) => void, then: () => void): void {
    const { run } = this;
    const motion = { progress: 0 };
    this.busy = true;
    this.scene.tweens.add({
      targets: motion,
      progress: 1,
      duration,
      ease: 'Cubic.easeInOut',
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
