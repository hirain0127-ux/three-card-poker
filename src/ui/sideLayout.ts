/** 邊咪的擺放位置，只有計算，不碰 Phaser。牌逆時針轉 90 度橫放：牌頂朝左、牌底朝右。 */
import { DESIGN_OFFSET_Y, GAME_WIDTH } from '../config/game';
import { cornerCover, type SideBox, type SideFace } from '../sideSqueeze/core';
import { DEFAULT_CORNER_CONFIG } from '../sideSqueeze/corner';

/** 橫拉時的牌寬；牌組縮放以它為準。 */
const SLIDE_CARD_WIDTH = 472;
const SLIDE_CARD_LENGTH = (SLIDE_CARD_WIDTH * 3.5) / 2.5;

/** 牌和手一起放大的倍率（決策者 2027-01-01 18:40）。 */
export const SIDE_ZOOM = 1.2;
const BASE_LENGTH = 500;
const LENGTH = BASE_LENGTH * SIDE_ZOOM;
const SCALE = LENGTH / SLIDE_CARD_LENGTH;
/** 橫放的牌在畫面上的長邊（左右）與短邊（上下）。 */
export const SIDE_CARD = { length: LENGTH, short: SLIDE_CARD_WIDTH * SCALE, scale: SCALE };

/** 手指走同樣的距離，拉出的進度是原本的幾倍（決策者 2027-01-01 18:49）。 */
const PULL_RATE = 2;

/** 手指往右移 dx（畫面單位）是多少進度（牌長的比例）。以放大前的牌長算，放大才不會把靈敏度吃掉。 */
export function pullOf(dx: number): number {
  return (dx * PULL_RATE) / BASE_LENGTH;
}

/** 咪角從白邊拉到停點，手指要走多少：邊咪拉出一樣多的 7 倍（決策者 2027-01-01 21:17，原本 3.5 倍還太靈敏）。 */
const CORNER_TRAVEL = DEFAULT_CORNER_CONFIG.stopAt - DEFAULT_CORNER_CONFIG.nudge;
const CORNER_FINGER = { full: (CORNER_TRAVEL / pullOf(1)) * 7, least: (CORNER_TRAVEL / pullOf(1)) * 3.5 };
/** 手指最多拉到離畫面右緣這麼近。 */
const FINGER_MARGIN = 24;

/**
 * 咪角時手指往右移 dx 是多少進度，startX 是這一下從哪裡按下去的。
 * 右邊放不下整段時，就用放得下的最長距離，一次還是拉得到停點；但不會比 3.5 倍更靈敏。
 */
export function cornerPullOf(dx: number, startX: number): number {
  const room = GAME_WIDTH - FINGER_MARGIN - startX;
  const finger = Math.min(CORNER_FINGER.full, Math.max(CORNER_FINGER.least, room));
  return (dx * CORNER_TRAVEL) / finger;
}

/**
 * 疊牌右緣在畫面上的 x。右手會把第三張往右帶 0.74 個牌長，
 * 所以整疊靠左、左半截在畫面外，第三張到揭曉前才不會出畫面。
 */
export const STACK_RIGHT = 266;
/** 咪角時整疊往右移到這裡，左手才露得出來；底牌往右拉出角標也還在畫面內。 */
export const CORNER_STACK_RIGHT = 480;

export function sidePose(stack = STACK_RIGHT): { x: number; y: number; rotation: number; scale: number } {
  return { x: stack - LENGTH / 2, y: 620 + DESIGN_OFFSET_Y, rotation: -Math.PI / 2, scale: SCALE };
}

/** 提示下緣最低到這裡，再下去就碰到手。 */
const HINT_BOTTOM = 205;

/** 各種咪法提示框中心的 y。行數多時往上移，不碰到手；矮螢幕以上緣不出畫面優先。 */
export function hintY(height: number, offset = DESIGN_OFFSET_Y): number {
  return Math.max(Math.min(112, HINT_BOTTOM - height / 2) + offset, height / 2 + 8);
}

/**
 * 邊咪、咪角的提示字級：一般手機 52（390 寬約 28px）；矮螢幕的四行會碰到右手，縮小一點
 * （375x667 約 23px，瀏覽器工具列佔掉高度時約 19px）。
 */
export function sideHintSize(canvasHeight: number): number {
  if (canvasHeight >= 1400) return 52;
  return canvasHeight >= 1260 ? 44 : 36;
}

/** 邊咪的提示框靠左放，右手是從右上斜著進來的。 */
export function sideHintX(width: number): number {
  return Math.min(360, width / 2 + 8);
}

/** 揭曉時整組往左移這麼多，抽出來的第三張剛好在畫面正中間。 */
export const REVEAL_SHIFT = 360 - (STACK_RIGHT + LENGTH / 2);

/**
 * 誰蓋住第三張。both：前兩張疊在一起。second：只有第二張，第一張放到上方。
 * 位置是牌組的本地座標（x 正向是畫面上方）；露出順序不受影響。
 */
export const SIDE_COVERS = {
  both: { first: { x: 0, y: 0 } },
  second: { first: { x: SLIDE_CARD_WIDTH * 1.06, y: 0 } },
} as const;

/** 決策者還沒選（2027-01-01），先照建議用 both；要換只改這一行。 */
export const SIDE_COVER: keyof typeof SIDE_COVERS = 'both';

/** 右手往牌裡多推一點，讓牌緣蓋住被牌切齊的手指。 */
const PUSH_IN = 18;
/** 左手指尖在疊牌右緣的左邊多遠；邊咪、咪角都一樣，所以不用換圖。 */
const LEFT_TIP_INSET = 195;

interface HandArt {
  width: number;
  height: number;
  /** 圖上對準畫面的那一點（像素）。 */
  anchor: { x: number; y: number };
  scale: number;
  /** 順時針，度。 */
  rotation: number;
}

/**
 * 新手的擺法，照核准的對位圖（素材 hands.json 的 stage_720）。
 * 右手的牌前、牌後兩層同一個尺寸，用同一組數字就會接合。scale 隨牌的大小走。
 */
export const HAND_ART: Record<'left' | 'side' | 'corner', HandArt> = {
  left: { width: 653, height: 569, anchor: { x: 653, y: 232 }, scale: SIDE_CARD.short / 273, rotation: 2 },
  side: { width: 530, height: 676, anchor: { x: 110, y: 289 }, scale: SIDE_CARD.short / 273, rotation: 2 },
  corner: { width: 597, height: 419, anchor: { x: 112, y: 82 }, scale: SIDE_CARD.short / 255.6, rotation: -6.4 },
};

/** 左手對準的點：只看疊牌在哪裡。 */
export function leftHandAt(stack: number): { x: number; y: number } {
  return { x: stack - LEFT_TIP_INSET, y: sidePose().y + 1.3 };
}

/** 右手對準的點：跟著第三張的右緣。 */
export function rightHandAt(stack: number, pull: number): { x: number; y: number } {
  return { x: stack + pull * LENGTH - PUSH_IN, y: sidePose().y };
}

export interface Patch {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 先露出那一頭的角標，用同紙色蓋住；只蓋已經從疊牌底下出來的部分。還沒出來是 null。 */
export function cornerPatch(face: SideFace, pull: number, stack = STACK_RIGHT): Patch | null {
  return patchOver(cornerCover(face), face, pull, stack);
}

/** 上牌邊線的寬度，遮片不蓋到它；再寬就會漏出中間花色。 */
export const CARD_EDGE = 1;

/** 咪角只看角標：已經從疊牌底下出來的中間花色用同紙色蓋住（10 在角標露完之前就會出來一點）。 */
export function middlePatch(face: SideFace, pull: number, stack = CORNER_STACK_RIGHT): Patch | null {
  const shown = face.marks
    .filter(({ kind }) => kind === 'middle')
    .map(({ box }) => ({ left: box.left - 4, right: box.right + 4, top: box.top - 4, bottom: box.bottom + 4 }))
    .sort((a, b) => b.bottom - a.bottom)[0];
  return shown ? patchOver(shown, face, pull, stack, CARD_EDGE) : null;
}

function patchOver(box: SideBox, face: SideFace, pull: number, stack: number, gap = 0): Patch | null {
  const unit = LENGTH / face.height;
  const pose = sidePose(stack);
  const cardLeft = stack - LENGTH + pull * LENGTH;
  const x = Math.max(stack + gap, cardLeft + box.top * unit);
  const width = cardLeft + box.bottom * unit - x;
  return width <= 0
    ? null
    : {
        x,
        y: pose.y - (box.right - face.width / 2) * unit,
        width,
        height: (box.right - box.left) * unit,
      };
}
