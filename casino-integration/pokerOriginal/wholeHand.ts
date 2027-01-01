// Squeeze-hand preview geometry （瞇牌手部調整， Hirain 2026-12-31).
// The personal uploaded-hand placement that used to live here was
// removed with that option; what remains is the cartoon/default
// preview poses, their card sizes, and the legacy flat-glove
// offset shape kept for the stored profile.

/** The three squeezes a cartoon glove appears in (Hirain,
 *  2026-12-31): 直瞇 (UTH upright), 橫瞇 (UTH sideways), 橫拉
 *  (Three Card Poker, drag sideways). The glove is painted onto
 *  the original hand layers in place, so these poses only name
 *  the preview tabs in 瞇牌手部調整; the offsets below are the legacy
 *  flat-glove tuning, kept for the stored profile shape. */
export type CartoonPose = 'portrait' | 'landscape' | 'slide';

/** The squeeze card each pose is tuned against, stage units —
 *  the preview draws this exact card so hand size/position read
 *  the same as at the table. 直瞇 UTH portrait (376×526.4 at
 *  scale 1.262), 橫瞇 UTH landscape (340×476 at 1.207, turned
 *  73°), 橫拉 TCP (472 wide, aspect 2.5/3.5). */
export const SQUEEZE_CARD: Record<CartoonPose, { w: number; h: number; angle: number }> = {
  portrait: { w: 475, h: 664, angle: 0 },
  landscape: { w: 410, h: 575, angle: 73 },
  slide: { w: 472, h: 661, angle: 0 },
};

export interface PoseOffsets {
  left: { x: number; y: number };
  right: { x: number; y: number };
}

export type CartoonOffsets = Record<CartoonPose, PoseOffsets>;

// Vertical travel is much wider than horizontal (Hirain,
// 2026-12-31: 上下可調太少）: the squeeze card is ~660 units tall,
// so ±260 could not move a hand from one end of the card to the
// other. ±640 covers the full card height either way.
export const CARTOON_OFFSET_LIMIT_X = 260;
export const CARTOON_OFFSET_LIMIT_Y = 640;

const zeroPose = (): PoseOffsets => ({ left: { x: 0, y: 0 }, right: { x: 0, y: 0 } });

export const DEFAULT_CARTOON_OFFSETS: CartoonOffsets = {
  portrait: zeroPose(),
  landscape: zeroPose(),
  slide: zeroPose(),
};

function clampOffset(value: unknown, limit: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return Math.max(-limit, Math.min(limit, Math.round(n)));
}

/** Shared theme-glove overlay alignment. One {x, y, scale}
 *  per squeeze pose, applied to the whole original cutout
 *  picture over the card (gloveThemes.ts gloveOverlayBox):
 *  x/y move it in stage units, scale zooms it about the card
 *  centre. The same values serve all sixteen theme gloves
 *  and everyone in the club — stored once on the server
 *  (glove_alignment). Hirain tuned them himself with the
 *  疊圖校正 tool, then had the tool removed (2027-01-01:
 *  疊圖校正的功能拿掉）; the values are fixed now. */
export interface GloveAlignPose {
  x: number;
  y: number;
  scale: number;
}

export type GloveAlignment = Record<CartoonPose, GloveAlignPose>;

export const GLOVE_ALIGN_LIMIT_X = 400;
export const GLOVE_ALIGN_LIMIT_Y = 600;
export const GLOVE_ALIGN_SCALE_MIN = 0.5;
export const GLOVE_ALIGN_SCALE_MAX = 1.8;

// Hirain's own alignment, tuned by him, applied to
// everything (2027-01-01: 我套好了你全部套上去我看看） and
// confirmed correct （大小位置看起來沒問題）: this is the
// shipped set for all sixteen theme gloves at both tables,
// so the gloves sit where he put them from the first frame
// — before the server answer lands, on a slow collaborator
// route, and for guests. The server returns this same set
// (HIRAIN_GLOVE_ALIGNMENT in actions.ts); the once-shared
// stored row no longer overrides it, after it was changed
// from 小楊桃's side (2027-01-01: 你用我的數字）. The 疊圖
// 校正 tool was removed at his request; these values stay
// as he set them. One later nudge at his request
// (2027-01-01: 橫拉的手套左手好像還有幾個 pixel，我沒有
// 拉好，幫我往右拉幾個 pixel，讓跟牌中間的 pixel 消失）:
// slide x -2 → +2. The cutout's left palm ends 1px short of
// the card hole, so at x-2 a 3px see-through strip sat
// between the left glove and the card's left edge; +4px
// right closes it with 1px to spare.
export const DEFAULT_GLOVE_ALIGNMENT: GloveAlignment = {
  portrait: { x: 54, y: 368, scale: 1.22 },
  landscape: { x: 91, y: 64, scale: 1.17 },
  slide: { x: 2, y: -46, scale: 1 },
};

export function clampGloveAlignPose(pose: GloveAlignPose): GloveAlignPose {
  const clamp = (value: number, limit: number) =>
    Number.isFinite(value) ? Math.max(-limit, Math.min(limit, Math.round(value))) : 0;
  return {
    x: clamp(pose.x, GLOVE_ALIGN_LIMIT_X),
    y: clamp(pose.y, GLOVE_ALIGN_LIMIT_Y),
    scale: Number.isFinite(pose.scale)
      ? Math.max(
          GLOVE_ALIGN_SCALE_MIN,
          Math.min(GLOVE_ALIGN_SCALE_MAX, Math.round(pose.scale * 1000) / 1000),
        )
      : 1,
  };
}

/** Coerce stored/returned JSON into a complete alignment set. */
export function normalizeGloveAlignment(raw: unknown): GloveAlignment {
  const source = (raw ?? {}) as Partial<Record<CartoonPose, Partial<GloveAlignPose>>>;
  const pose = (key: CartoonPose): GloveAlignPose =>
    clampGloveAlignPose({
      x: typeof source[key]?.x === 'number' ? source[key].x : DEFAULT_GLOVE_ALIGNMENT[key].x,
      y: typeof source[key]?.y === 'number' ? source[key].y : DEFAULT_GLOVE_ALIGNMENT[key].y,
      scale:
        typeof source[key]?.scale === 'number'
          ? source[key].scale
          : DEFAULT_GLOVE_ALIGNMENT[key].scale,
    });
  return { portrait: pose('portrait'), landscape: pose('landscape'), slide: pose('slide') };
}

/** Coerce stored/returned JSON into a complete offsets set. */
export function normalizeCartoonOffsets(raw: unknown): CartoonOffsets {
  const source = (raw ?? {}) as Partial<Record<CartoonPose, Partial<PoseOffsets>>>;
  const pose = (key: CartoonPose): PoseOffsets => ({
    left: {
      x: clampOffset(source[key]?.left?.x, CARTOON_OFFSET_LIMIT_X),
      y: clampOffset(source[key]?.left?.y, CARTOON_OFFSET_LIMIT_Y),
    },
    right: {
      x: clampOffset(source[key]?.right?.x, CARTOON_OFFSET_LIMIT_X),
      y: clampOffset(source[key]?.right?.y, CARTOON_OFFSET_LIMIT_Y),
    },
  });
  return { portrait: pose('portrait'), landscape: pose('landscape'), slide: pose('slide') };
}
