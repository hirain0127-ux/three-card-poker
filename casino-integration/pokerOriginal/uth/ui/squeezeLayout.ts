import type { SqueezeOrientation } from '../rules/squeeze';
import sprites from './handSprites.json';

/**
 * 瞇牌姿勢。牌與手的相對位置取自參考影片的定格（720×1280 畫面座標），
 * 直式與橫式各一組，再整組等比放到遊戲舞台上。
 */
export interface SqueezePose {
  /** 牌心在影片畫面中的座標。 */
  origin: { x: number; y: number };
  /** 牌心在遊戲舞台上的座標。 */
  stage: { x: number; y: number };
  scale: number;
  /** 牌的短邊、長邊（影片座標）。 */
  cardW: number;
  cardH: number;
  /** 手持時的傾斜角（度，負值為逆時針）。 */
  tilt: number;
  /** 牌本身的旋轉角（度）。 */
  cardAngle: number;
}

export const SQUEEZE_POSES: Record<SqueezeOrientation, SqueezePose> = {
  portrait: {
    origin: { x: 362, y: 671 },
    stage: { x: 372, y: 700 },
    scale: 1.262,
    cardW: 376,
    cardH: 526.4,
    tilt: 0,
    cardAngle: 0,
  },
  landscape: {
    origin: { x: 320, y: 582 },
    stage: { x: 352, y: 660 },
    scale: 1.207,
    cardW: 340,
    cardH: 476,
    tilt: -17,
    cardAngle: 73,
  },
};

/** 右手只有拇指與手掌（right-front）在牌前，其餘手指（right-back）都在牌後；右下角標由手掌根部蓋住，不另外伸手指。 */
export type HandLayer = 'left-front' | 'left-back' | 'right-front' | 'right-back';
/** 手投在桌面上的影子，依跟著誰移動分組。 */
export type HandShadow = 'shadow-left' | 'shadow-right';
export type HandSprite = keyof typeof sprites;

export function handTextureKey(orientation: SqueezeOrientation, layer: HandLayer | HandShadow): HandSprite {
  return `${orientation}-${layer}` as HandSprite;
}

/** 手部圖層左上角相對牌心的位置與顯示尺寸（舞台單位）。 */
export function handPlacement(
  orientation: SqueezeOrientation,
  layer: HandLayer | HandShadow,
): { x: number; y: number; w: number; h: number } {
  const pose = SQUEEZE_POSES[orientation];
  const box = sprites[handTextureKey(orientation, layer)];
  return {
    x: (box.x - pose.origin.x) * pose.scale,
    y: (box.y - pose.origin.y) * pose.scale,
    w: box.w * pose.scale,
    h: box.h * pose.scale,
  };
}

export function cardSize(orientation: SqueezeOrientation): { w: number; h: number } {
  const pose = SQUEEZE_POSES[orientation];
  return { w: pose.cardW * pose.scale, h: pose.cardH * pose.scale };
}

/** 上面那張牌推開的方向（單位向量），沿著牌的邊往下。 */
export function slideAxis(orientation: SqueezeOrientation): { x: number; y: number } {
  const rad = (SQUEEZE_POSES[orientation].tilt * Math.PI) / 180;
  return { x: -Math.sin(rad), y: Math.cos(rad) };
}

/** 整張推開所需的距離：直式為牌長，橫式為牌寬。 */
export function slideTravel(orientation: SqueezeOrientation): number {
  const { w, h } = cardSize(orientation);
  return orientation === 'portrait' ? h : w;
}

/** 手指位移換成推開進度的增量，牌會貼著手指走。 */
export function dragToProgress(orientation: SqueezeOrientation, dx: number, dy: number): number {
  const axis = slideAxis(orientation);
  return (dx * axis.x + dy * axis.y) / slideTravel(orientation);
}
