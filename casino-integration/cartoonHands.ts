// 卡通手 (Hirain, 2026-12-31): the squeeze hands wearing cartoon
// leather gloves. The glove itself is ONE black-leather module —
// the specimen he approved （用這個當基礎去改；給你那張圖就是要
// 長得一模一樣，你要改的是特色，把特色做到手套上面；參考圖
// 皮卡丘／小叮噹／超人：這才叫質感）. Every hand layer has a
// black-leather base image in assets/gloveBase, made from that
// layer itself so the silhouette, pose, thumb/finger placement,
// joint wrinkles, thumb seam and stitching are exactly the
// specimen's, layer by layer. A character is only a re-dye of
// that same leather — the base image's own light (deep shadow,
// glossy swell, pebbled grain) drives one shading curve, so
// the leather quality cannot flatten the way re-dyeing the skin
// photo did （demo 跟現場差那麼多，抽死了） — plus the character
// feature worked into the glove as leather: fingertip panels
// （皮卡丘黑指尖、小叮噹白指尖）, a wide cuff with piping （超人
// 紅袖口金邊）, a collar strap with bell （小叮噹）, a stitched
// cheek patch （皮卡丘）, and one emblem per glove in a designed
// spot — finger, back of hand, forearm or wrist, varied by
// character so they are not all on the wrist and never
// everywhere at once （不要所有的 logo 都做在手腕；全部都是也
// 太混亂）. Layers keep their original spots and front/back
// order, so there is nothing to tune.
//
// All sixteen gloves are Hirain's own cutout files instead
// (gloveThemes.ts, from his GitHub glove-themes-cutout
// folder), laid over the squeeze whole and untouched
// (2026-12-31: 用最原始，我給你的去背檔直接套上去就好，你
// 不要做任何處理；2027-01-01: 路易吉換掉金剛狼） — this
// module never touches those pictures. The re-dye above is
// only the legacy fallback engine; no glove uses it at the
// tables any more.
import type { CartoonHandKey } from "./pokerOriginal/hbStorage";
import tcpLeftBackBase from "./assets/gloveBase/tcp-left-back.webp";
import tcpLeftFrontBase from "./assets/gloveBase/tcp-left-front.webp";
import tcpRightBackBase from "./assets/gloveBase/tcp-right-back.webp";
import tcpRightFrontBase from "./assets/gloveBase/tcp-right-front.webp";
import uthLandscapeLeftBackBase from "./assets/gloveBase/uth-landscape-left-back.webp";
import uthLandscapeLeftFrontBase from "./assets/gloveBase/uth-landscape-left-front.webp";
import uthLandscapeRightBackBase from "./assets/gloveBase/uth-landscape-right-back.webp";
import uthLandscapeRightFrontBase from "./assets/gloveBase/uth-landscape-right-front.webp";
import uthPortraitLeftBackBase from "./assets/gloveBase/uth-portrait-left-back.webp";
import uthPortraitLeftFrontBase from "./assets/gloveBase/uth-portrait-left-front.webp";
import uthPortraitRightBackBase from "./assets/gloveBase/uth-portrait-right-back.webp";
import uthPortraitRightFrontBase from "./assets/gloveBase/uth-portrait-right-front.webp";

export const CARTOON_HANDS: { key: CartoonHandKey; label: string }[] = [
  { key: "doraemon", label: "小叮噹" },
  { key: "pikachu", label: "皮卡丘" },
  { key: "kitty", label: "Hello Kitty" },
  { key: "pikmin", label: "皮克敏" },
  { key: "superman", label: "超人" },
  { key: "captain", label: "美國隊長" },
  { key: "spiderman", label: "蜘蛛人" },
  { key: "batman", label: "蝙蝠俠" },
  { key: "ironman", label: "鋼鐵人" },
  { key: "mickey", label: "米老鼠" },
  { key: "tmnt", label: "忍者龜" },
  { key: "mario", label: "瑪利歐" },
  { key: "donald", label: "唐老鴨" },
  { key: "snoopy", label: "史努比" },
  { key: "spongebob", label: "海綿寶寶" },
  { key: "luigi", label: "路易吉" },
];

type Rgb = readonly [number, number, number];

interface Palette {
  glove: Rgb;
  cuff: Rgb;
  stripe: Rgb;
  /** Shade tint for white gloves, mixed toward white by light. */
  whiteShade?: Rgb;
  /** Fingertip panel dye （皮卡丘黑指尖、小叮噹白指尖）, sewn on
   *  over the thumb tip with a stitched seam. */
  tip?: Rgb;
  /** Where the cuff starts, as a fraction of the layer height.
   *  Above 1 means no cuff — the glove dye runs to the wrist. */
  cuffTop?: number;
  /** Collar strap instead of a cuff （小叮噹 red strap + bell):
   *  a band at the wrist with glove leather below it again. */
  strap?: boolean;
}

const PALETTES: Record<CartoonHandKey, Palette> = {
  // 小叮噹 reference: sky-blue glove, white fingertip panels,
  // red collar strap with the gold bell at the wrist.
  doraemon: { glove: [64, 148, 208], cuff: [196, 30, 42], stripe: [232, 184, 64], tip: [246, 246, 243], strap: true },
  // 皮卡丘 reference: yellow glove, black fingertip panels,
  // stitched red cheek patch on the back of the hand.
  pikachu: { glove: [242, 176, 20], cuff: [232, 160, 10], stripe: [43, 32, 18], tip: [30, 28, 26], cuffTop: 2 },
  kitty: { glove: [255, 255, 255], cuff: [255, 183, 213], stripe: [255, 93, 143], whiteShade: [238, 214, 228] },
  pikmin: { glove: [222, 52, 62], cuff: [46, 158, 79], stripe: [255, 255, 255] },
  // 超人 reference: deep blue glove, wide red cuff, gold piping.
  superman: { glove: [30, 72, 180], cuff: [198, 28, 36], stripe: [232, 184, 64], cuffTop: 0.845 },
  captain: { glove: [27, 79, 156], cuff: [198, 28, 36], stripe: [255, 255, 255], cuffTop: 0.86 },
  spiderman: { glove: [208, 32, 40], cuff: [27, 63, 174], stripe: [127, 29, 45] },
  batman: { glove: [52, 58, 66], cuff: [34, 38, 44], stripe: [255, 210, 63] },
  ironman: { glove: [186, 30, 36], cuff: [160, 104, 36], stripe: [232, 184, 64], cuffTop: 0.87 },
  mickey: { glove: [255, 255, 255], cuff: [216, 35, 42], stripe: [255, 210, 63], whiteShade: [176, 188, 204] },
  tmnt: { glove: [74, 150, 72], cuff: [122, 82, 48], stripe: [36, 90, 180] },
  mario: { glove: [255, 255, 255], cuff: [216, 35, 42], stripe: [27, 63, 174], whiteShade: [204, 190, 178] },
  donald: { glove: [255, 255, 255], cuff: [27, 79, 156], stripe: [216, 35, 42], whiteShade: [176, 198, 224], tip: [245, 183, 26] },
  snoopy: { glove: [255, 255, 255], cuff: [24, 24, 28], stripe: [216, 35, 42], whiteShade: [188, 190, 198] },
  spongebob: { glove: [247, 220, 79], cuff: [122, 82, 48], stripe: [255, 255, 255] },
  luigi: { glove: [255, 255, 255], cuff: [0, 128, 0], stripe: [27, 63, 174], whiteShade: [190, 204, 190] },
};

// Where each character's single emblem sits (Hirain, 2026-12-31:
// 不要所有的 logo 都做在手腕，可能是手臂或手指都可以；不是全部
// 這幾個地方都有，全部都是也太混亂） — one designed spot per
// glove, spread across finger / back of hand / forearm / wrist.
// `fit` sizes the emblem to the leather width at that spot
// (emblem radius as a fraction of the inscribed distance), so a
// wide mark on a finger (bow, mask, leaf) stays on the finger.
type EmblemSpot = "finger" | "back" | "forearm" | "wrist";

const EMBLEM_PLACEMENT: Record<CartoonHandKey, { spot: EmblemSpot; fit: number }> = {
  doraemon: { spot: "wrist", fit: 1.05 }, // bell on the cuff, like his collar
  pikachu: { spot: "back", fit: 0.85 }, // red cheek + black bolt, as the specimen
  kitty: { spot: "finger", fit: 0.8 }, // bow tied on the thumb
  pikmin: { spot: "finger", fit: 0.85 }, // leaf sprouting from the fingertip
  superman: { spot: "forearm", fit: 0.9 }, // shield patch on the forearm
  captain: { spot: "back", fit: 0.98 }, // star on the back of the hand
  spiderman: { spot: "finger", fit: 0.88 }, // spider crawling on the finger
  batman: { spot: "forearm", fit: 0.8 }, // bat patch on the forearm
  ironman: { spot: "back", fit: 0.98 }, // arc reactor in the palm-back
  mickey: { spot: "forearm", fit: 0.92 }, // head silhouette patch on the arm
  tmnt: { spot: "finger", fit: 0.7 }, // eye mask stretched across the finger
  mario: { spot: "finger", fit: 0.92 }, // M badge on the thumb
  donald: { spot: "wrist", fit: 0.9 }, // sailor bow tie at the wrist
  snoopy: { spot: "forearm", fit: 0.9 }, // doghouse patch on the forearm
  spongebob: { spot: "back", fit: 0.96 }, // face on the back of the hand
  luigi: { spot: "finger", fit: 0.92 }, // L badge on the thumb, like Mario's M
};

// Vertical zone (fractions of the layer height) each spot lives
// in. The front layers all run fingertip at the top, wrist and
// forearm at the bottom, so the zones land on the same anatomy
// at both tables and in every pose.
const EMBLEM_ZONES: Record<EmblemSpot, { y: number; yMin: number; yMax: number }> = {
  finger: { y: 0.17, yMin: 0.07, yMax: 0.27 },
  back: { y: 0.54, yMin: 0.4, yMax: 0.68 },
  forearm: { y: 0.76, yMin: 0.68, yMax: 0.835 },
  wrist: { y: 0.925, yMin: 0.89, yMax: 0.96 },
};

// Designed anatomy per hand layer (Hirain, 2026-12-31, marking
// the thumb joints in 直瞇 / 橫瞇 / 橫拉： 這幾個地方就是大拇
// 指關節處，你的皺褶應該在這邊比較合理點；then: 把關節跟手
// 的手指的輪廓分別做出來之後，再套上皮革、縫線，特殊樣式設
// 計，重點是手指的輪廓跟關節處是合理的）. The glove's folds
// are drawn from this table, not from generic heights and not
// from the photo's skin lines: `joints` is the crease across
// the thumb (or the curled finger behind the card) at the
// joint he marked, `seams` is the contour where the thumb
// meets the palm so the thumb reads as its own form, and
// `nails` are the zones flattened out of the photo-derived
// shading so no nail — and no dirt under it （指甲部分有一些
// 土還是看得到） — can show through the leather. Coordinates
// are fractions of the layer (x of width, y of height), read
// off the original layers; `lip` is the direction the lit lip
// of the fold sits (away from the fingertip for a joint,
// toward the thumb for a seam). The photo's broad convex-line
// shadows remain underneath as a wrinkle reference only.
export type HandAnatomyKey =
  | "tcp-left-front"
  | "tcp-right-front"
  | "tcp-left-back"
  | "tcp-right-back"
  | "uth-portrait-left-front"
  | "uth-portrait-right-front"
  | "uth-portrait-left-back"
  | "uth-portrait-right-back"
  | "uth-landscape-left-front"
  | "uth-landscape-right-front"
  | "uth-landscape-left-back"
  | "uth-landscape-right-back";

/** The black-leather base image for each hand layer — the
 *  specimen glove in that layer's exact silhouette and pose.
 *  Tables load these instead of the skin layers in cartoon
 *  mode; gloveifyHand re-dyes them per character. */
export const GLOVE_BASE_URLS: Record<HandAnatomyKey, string> = {
  "tcp-left-front": tcpLeftFrontBase,
  "tcp-right-front": tcpRightFrontBase,
  "tcp-left-back": tcpLeftBackBase,
  "tcp-right-back": tcpRightBackBase,
  "uth-portrait-left-front": uthPortraitLeftFrontBase,
  "uth-portrait-right-front": uthPortraitRightFrontBase,
  "uth-portrait-left-back": uthPortraitLeftBackBase,
  "uth-portrait-right-back": uthPortraitRightBackBase,
  "uth-landscape-left-front": uthLandscapeLeftFrontBase,
  "uth-landscape-right-front": uthLandscapeRightFrontBase,
  "uth-landscape-left-back": uthLandscapeLeftBackBase,
  "uth-landscape-right-back": uthLandscapeRightBackBase,
};

/** Thumb axis angle per front layer, degrees from vertical
 *  (positive = fingertip leaning right), read off Hirain's
 *  contour reference (2026-12-31: 給你輪廓去設計，角度才有
 *  基礎參考）: 橫拉 left thumb 右偏11°, right thumb 左偏31°;
 *  橫瞇 left 左偏35°, right 左偏26°; 直瞇 left 右偏17°,
 *  right 右偏9°. The fingertip panel seam is cut perpendicular
 *  to this axis, the way the reference gloves' black/white
 *  fingertip panels sit across the thumb. */
const THUMB_AXIS_DEG: Partial<Record<HandAnatomyKey, number>> = {
  "tcp-left-front": 11,
  "tcp-right-front": -31,
  "uth-landscape-left-front": -35,
  "uth-landscape-right-front": -26,
  "uth-portrait-left-front": 17,
  "uth-portrait-right-front": 9,
};

interface AnatomyLine {
  points: readonly (readonly [number, number])[];
  lip: readonly [number, number];
  strength?: number;
}

interface HandAnatomy {
  nails?: readonly { cx: number; cy: number; rx: number; ry: number; rot: number }[];
  joints?: readonly AnatomyLine[];
  seams?: readonly AnatomyLine[];
}

const HAND_ANATOMY: Record<HandAnatomyKey, HandAnatomy> = {
  // Coordinates re-read off the original layers at 5% grid
  // (2026-12-31, Hirain: 針對那三張我的手，先把輪廓跟關節做
  // 出來，我想先看輪廓，不然現在輪廓關節跟手指都很不好).
  // The previous table was shifted on several layers — e.g.
  // the upright left thumb sits at x 0.62–0.95, not 0.62–0.82,
  // and the 橫瞇 left thumb's separating contour is the dark
  // thenar crease on its lower-left side, not its upper edge.
  // 橫拉 (Three Card Poker) left: thumb upright at the right,
  // nail cx 0.84, joint crease y 0.20; thenar contour curving
  // from the web notch down the thumb mound into the palm.
  "tcp-left-front": {
    nails: [{ cx: 0.84, cy: 0.1, rx: 0.1, ry: 0.055, rot: -0.12 }],
    joints: [
      { points: [[0.67, 0.198], [0.8, 0.212], [0.92, 0.192]], lip: [0, 1] },
    ],
    seams: [
      {
        points: [[0.52, 0.335], [0.62, 0.42], [0.69, 0.53], [0.72, 0.64]],
        lip: [0.7, -0.7],
        strength: 0.85,
      },
    ],
  },
  // 橫拉 right: thumb diagonal, tip top-left, axis running
  // down-right; joint crease across it perpendicular to the
  // axis, and the finger-separation contour where the thumb's
  // upper edge meets the index finger behind it.
  "tcp-right-front": {
    nails: [{ cx: 0.3, cy: 0.11, rx: 0.17, ry: 0.075, rot: 0.45 }],
    joints: [
      { points: [[0.42, 0.285], [0.55, 0.228], [0.69, 0.175]], lip: [0.55, 0.83] },
    ],
    seams: [
      {
        points: [[0.5, 0.045], [0.72, 0.14], [0.93, 0.27]],
        lip: [-0.55, 0.83],
        strength: 0.8,
      },
    ],
  },
  "tcp-left-back": {},
  // Behind the card （橫拉 right): index reaching in from the
  // left along the top, thumb diagonal below it — the thumb's
  // joint crease across its axis, its nail flattened, and the
  // separation contour between thumb and index.
  "tcp-right-back": {
    nails: [{ cx: 0.52, cy: 0.1, rx: 0.13, ry: 0.06, rot: 0.35 }],
    joints: [
      { points: [[0.42, 0.265], [0.57, 0.222], [0.73, 0.19]], lip: [0.55, 0.83], strength: 0.9 },
    ],
    seams: [
      {
        points: [[0.06, 0.14], [0.2, 0.148], [0.34, 0.145]],
        lip: [0, -1],
        strength: 0.7,
      },
      {
        points: [[0.64, 0.05], [0.82, 0.15], [0.97, 0.26]],
        lip: [-0.55, 0.83],
        strength: 0.75,
      },
    ],
  },
  // 直瞇 (UTH portrait) left: thumb upright at the right
  // (x 0.62–0.95), nail cx 0.83, joint y 0.16; thenar contour
  // from the web notch down the mound.
  "uth-portrait-left-front": {
    nails: [{ cx: 0.83, cy: 0.07, rx: 0.1, ry: 0.05, rot: -0.12 }],
    joints: [
      { points: [[0.67, 0.158], [0.8, 0.17], [0.92, 0.152]], lip: [0, 1] },
    ],
    seams: [
      {
        points: [[0.53, 0.3], [0.63, 0.4], [0.7, 0.52], [0.73, 0.63]],
        lip: [0.7, -0.7],
        strength: 0.85,
      },
    ],
  },
  // 直瞇 right: thumb upright x 0.27–0.55, nail cx 0.41,
  // joint y 0.15; contour down the thumb's right side where
  // it leaves the palm, not down its centre.
  "uth-portrait-right-front": {
    nails: [{ cx: 0.41, cy: 0.06, rx: 0.1, ry: 0.048, rot: 0 }],
    joints: [
      { points: [[0.3, 0.148], [0.41, 0.16], [0.53, 0.146]], lip: [0, 1] },
    ],
    seams: [
      {
        points: [[0.5, 0.34], [0.52, 0.47], [0.55, 0.6]],
        lip: [-0.85, -0.5],
        strength: 0.75,
      },
    ],
  },
  "uth-portrait-left-back": {},
  // Behind the card （直瞇 right): index horizontal across the
  // top bending down at x 0.52 (vertical joint crease), middle
  // finger vertical below it — its left-edge contour and its
  // own joint crease partway down.
  "uth-portrait-right-back": {
    joints: [
      { points: [[0.5, 0.025], [0.53, 0.09], [0.51, 0.155]], lip: [1, 0], strength: 0.85 },
      { points: [[0.56, 0.475], [0.67, 0.49], [0.78, 0.47]], lip: [0, 1], strength: 0.8 },
    ],
    seams: [
      {
        points: [[0.52, 0.16], [0.52, 0.32], [0.54, 0.47]],
        lip: [1, 0],
        strength: 0.8,
      },
    ],
  },
  // 橫瞇 (UTH landscape) left: thumb lies diagonally across
  // the palm, tip top (nail cx 0.35), axis running down-right
  // to the mound. The contour that separates it from the palm
  // is the thenar crease on its lower-left side, from beside
  // the tip curving to the palm centre; the joint crease runs
  // across the thumb perpendicular to its axis.
  "uth-landscape-left-front": {
    nails: [{ cx: 0.35, cy: 0.07, rx: 0.09, ry: 0.05, rot: 0.5 }],
    joints: [
      {
        points: [[0.345, 0.235], [0.43, 0.185], [0.52, 0.14]],
        lip: [0.6, 0.8],
        strength: 0.9,
      },
    ],
    seams: [
      {
        points: [[0.295, 0.145], [0.35, 0.26], [0.43, 0.37], [0.5, 0.44]],
        lip: [0.75, -0.65],
        strength: 0.95,
      },
    ],
  },
  // 橫瞇 right: thumb leaning, tip top-left (nail cx 0.16),
  // joint crease y 0.16 slanting with the thumb; thenar
  // contour from the web notch down into the palm.
  "uth-landscape-right-front": {
    nails: [{ cx: 0.16, cy: 0.06, rx: 0.12, ry: 0.05, rot: 0.3 }],
    joints: [
      { points: [[0.075, 0.175], [0.2, 0.168], [0.335, 0.15]], lip: [0.2, 1] },
    ],
    seams: [
      {
        points: [[0.24, 0.345], [0.33, 0.47], [0.4, 0.6]],
        lip: [-0.8, -0.6],
        strength: 0.75,
      },
    ],
  },
  "uth-landscape-left-back": {},
  // Behind the card （橫瞇 right): index finger diagonal,
  // joint crease across it perpendicular to its axis.
  "uth-landscape-right-back": {
    joints: [
      { points: [[0.24, 0.345], [0.34, 0.26], [0.44, 0.18]], lip: [0.7, 0.7], strength: 0.85 },
    ],
  },
};

export interface GloveOptions {
  /** Longest canvas side; the source is downscaled to fit. */
  maxDim?: number;
  /** Cuff band + stripe at the wrist (front layers only). */
  cuff?: boolean;
  /** Character emblem in its designed spot (front layers only). */
  emblem?: boolean;
  /** Which hand layer this is, so its designed joint/contour
   *  lines and nail flattening land on the real anatomy. */
  anatomy?: HandAnatomyKey;
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** The character mark printed on the glove, centred at
 *  (cx, cy) with radius r. Drawn on an overlay that is masked to
 *  the hand silhouette, so it wraps off the edge like print. */
function drawEmblem(
  ctx: CanvasRenderingContext2D,
  key: CartoonHandKey,
  cx: number,
  cy: number,
  r: number,
): void {
  switch (key) {
    case "superman": {
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r * 0.78);
      ctx.lineTo(cx + r, cy - r * 0.78);
      ctx.lineTo(cx, cy + r);
      ctx.closePath();
      ctx.fillStyle = "#ffd23f";
      ctx.fill();
      ctx.strokeStyle = "#d8232a";
      ctx.lineWidth = r * 0.16;
      ctx.stroke();
      ctx.fillStyle = "#d8232a";
      ctx.font = `900 ${Math.round(r * 1.15)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("S", cx, cy - r * 0.14);
      break;
    }
    case "captain":
      star(ctx, cx, cy, r, "#ffffff");
      break;
    case "batman": {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.25, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd23f";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.9, cy - r * 0.1);
      ctx.quadraticCurveTo(cx - r * 0.52, cy - r * 0.45, cx - r * 0.2, cy - r * 0.17);
      ctx.lineTo(cx - r * 0.1, cy - r * 0.35);
      ctx.lineTo(cx, cy - r * 0.17);
      ctx.lineTo(cx + r * 0.1, cy - r * 0.35);
      ctx.lineTo(cx + r * 0.2, cy - r * 0.17);
      ctx.quadraticCurveTo(cx + r * 0.52, cy - r * 0.45, cx + r * 0.9, cy - r * 0.1);
      ctx.quadraticCurveTo(cx + r * 0.58, cy + r * 0.07, cx + r * 0.38, cy + r * 0.28);
      ctx.quadraticCurveTo(cx + r * 0.17, cy + r * 0.1, cx, cy + r * 0.31);
      ctx.quadraticCurveTo(cx - r * 0.17, cy + r * 0.1, cx - r * 0.38, cy + r * 0.28);
      ctx.quadraticCurveTo(cx - r * 0.58, cy + r * 0.07, cx - r * 0.9, cy - r * 0.1);
      ctx.closePath();
      ctx.fillStyle = "#14181d";
      ctx.fill();
      break;
    }
    case "ironman": {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = "#e8a33d";
      ctx.fill();
      ctx.strokeStyle = "rgba(60,10,5,0.5)";
      ctx.lineWidth = r * 0.09;
      ctx.stroke();
      const glow = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r * 0.72);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.55, "#aee9ff");
      glow.addColorStop(1, "rgba(80,200,255,0.15)");
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();
      ctx.strokeStyle = "#7fd4ff";
      ctx.lineWidth = r * 0.08;
      ctx.stroke();
      break;
    }
    case "pikachu": {
      // The approved specimen's feature pair, printed on the
      // back of the hand: one big red cheek circle and one
      // black lightning bolt, set apart diagonally the way they
      // sit on the sample glove (cheek upper-left, bolt lower-
      // right on one hand, mirrored by the other hand's shape).
      ctx.beginPath();
      ctx.arc(cx - r * 0.52, cy - r * 0.38, r * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = "#e01e26";
      ctx.fill();
      // Stitched patch edge, as on the reference glove.
      ctx.beginPath();
      ctx.arc(cx - r * 0.52, cy - r * 0.38, r * 0.45, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(120,10,16,0.75)";
      ctx.lineWidth = Math.max(1.4, r * 0.055);
      ctx.setLineDash([r * 0.13, r * 0.09]);
      ctx.stroke();
      ctx.setLineDash([]);
      const bx = cx + r * 0.48;
      const by = cy + r * 0.42;
      const s = r * 0.82;
      ctx.beginPath();
      ctx.moveTo(bx + s * 0.28, by - s);
      ctx.lineTo(bx - s * 0.42, by + s * 0.14);
      ctx.lineTo(bx - s * 0.04, by + s * 0.14);
      ctx.lineTo(bx - s * 0.3, by + s);
      ctx.lineTo(bx + s * 0.5, by - s * 0.2);
      ctx.lineTo(bx + s * 0.1, by - s * 0.2);
      ctx.closePath();
      ctx.fillStyle = "#16130e";
      ctx.fill();
      break;
    }
    case "kitty": {
      ctx.fillStyle = "#ff5d8f";
      ctx.strokeStyle = "rgba(120,60,90,0.45)";
      ctx.lineWidth = r * 0.08;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * r * 0.58, cy, r * 0.62, r * 0.42, dir * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "doraemon": {
      // The bell, hanging on the red collar stripe's glove.
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd23f";
      ctx.fill();
      ctx.strokeStyle = "rgba(120,80,0,0.55)";
      ctx.lineWidth = r * 0.09;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.72, cy - r * 0.16);
      ctx.lineTo(cx + r * 0.72, cy - r * 0.16);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.24, r * 0.17, 0, Math.PI * 2);
      ctx.fillStyle = "#8a5a00";
      ctx.fill();
      break;
    }
    case "pikmin": {
      ctx.strokeStyle = "#2e9e4f";
      ctx.lineWidth = r * 0.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.85);
      ctx.quadraticCurveTo(cx + r * 0.1, cy, cx + r * 0.42, cy - r * 0.55);
      ctx.stroke();
      ctx.save();
      ctx.translate(cx + r * 0.72, cy - r * 0.72);
      ctx.rotate(-0.45);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.85, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#57c96b";
      ctx.fill();
      ctx.strokeStyle = "rgba(20,80,35,0.5)";
      ctx.lineWidth = r * 0.08;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.76, 0);
      ctx.lineTo(r * 0.76, 0);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case "spiderman": {
      // Small black spider over the web pattern.
      ctx.strokeStyle = "#1a0508";
      ctx.lineWidth = r * 0.11;
      ctx.lineCap = "round";
      for (const dir of [-1, 1]) {
        for (let i = 0; i < 4; i += 1) {
          const lift = (i - 1.5) * r * 0.42;
          ctx.beginPath();
          ctx.moveTo(cx + dir * r * 0.16, cy + lift * 0.4);
          ctx.quadraticCurveTo(
            cx + dir * r * 0.72,
            cy + lift - r * 0.34,
            cx + dir * r * 1.02,
            cy + lift + r * 0.3,
          );
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#1a0508";
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.12, r * 0.3, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.42, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "mickey": {
      // Black head-and-ears silhouette on the white glove.
      ctx.fillStyle = "#141418";
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + dir * r * 0.6, cy - r * 0.52, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.2, r * 0.66, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "tmnt": {
      // Blue eye mask with knot tails, over the green hand.
      ctx.fillStyle = "#245ab4";
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * r * 1.05, cy - r * 0.28);
        ctx.lineTo(cx + dir * r * 1.42, cy + r * 0.42);
        ctx.lineTo(cx + dir * r * 1.02, cy + r * 0.34);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.roundRect(cx - r * 1.18, cy - r * 0.38, r * 2.36, r * 0.76, r * 0.34);
      ctx.fill();
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * r * 0.48, cy, r * 0.3, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + dir * r * 0.48, cy, r * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = "#141418";
        ctx.fill();
      }
      break;
    }
    case "mario": {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
      ctx.fillStyle = "#d8232a";
      ctx.fill();
      ctx.strokeStyle = "rgba(90,10,10,0.5)";
      ctx.lineWidth = r * 0.08;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${Math.round(r * 1.25)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("M", cx, cy + r * 0.06);
      break;
    }
    case "donald": {
      // Red sailor bow tie.
      ctx.fillStyle = "#d8232a";
      ctx.strokeStyle = "rgba(90,10,10,0.5)";
      ctx.lineWidth = r * 0.07;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + dir * r * 1.05, cy - r * 0.52);
        ctx.quadraticCurveTo(cx + dir * r * 1.22, cy, cx + dir * r * 1.05, cy + r * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "snoopy": {
      // The red doghouse.
      ctx.fillStyle = "#d8232a";
      ctx.beginPath();
      ctx.moveTo(cx - r * 1.05, cy - r * 0.18);
      ctx.lineTo(cx, cy - r * 0.92);
      ctx.lineTo(cx + r * 1.05, cy - r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(cx - r * 0.8, cy - r * 0.18, r * 1.6, r * 1.05);
      ctx.strokeStyle = "rgba(90,10,10,0.55)";
      ctx.lineWidth = r * 0.07;
      ctx.strokeRect(cx - r * 0.8, cy - r * 0.18, r * 1.6, r * 1.05);
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.87, r * 0.34, Math.PI, 0);
      ctx.lineTo(cx + r * 0.34, cy + r * 0.87);
      ctx.closePath();
      ctx.fillStyle = "#3a1408";
      ctx.fill();
      break;
    }
    case "spongebob": {
      // Big eyes, smile and buck teeth on the yellow hand.
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + dir * r * 0.44, cy - r * 0.34, r * 0.44, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.strokeStyle = "rgba(120,100,10,0.55)";
        ctx.lineWidth = r * 0.06;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + dir * r * 0.44, cy - r * 0.34, r * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = "#3a9ad9";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + dir * r * 0.44, cy - r * 0.34, r * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = "#141418";
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.18, r * 0.62, Math.PI * 0.15, Math.PI * 0.85);
      ctx.strokeStyle = "#7a5a10";
      ctx.lineWidth = r * 0.09;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(120,100,10,0.55)";
      ctx.lineWidth = r * 0.05;
      for (const dir of [-1, 1]) {
        const tx = cx + (dir < 0 ? -r * 0.3 : r * 0.04);
        ctx.fillRect(tx, cy + r * 0.62, r * 0.26, r * 0.34);
        ctx.strokeRect(tx, cy + r * 0.62, r * 0.26, r * 0.34);
      }
      break;
    }
    case "luigi": {
      // Green L badge, mirroring Mario's red M.
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
      ctx.fillStyle = "#008000";
      ctx.fill();
      ctx.strokeStyle = "rgba(0,60,0,0.5)";
      ctx.lineWidth = r * 0.08;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${Math.round(r * 1.25)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("L", cx, cy + r * 0.06);
      break;
    }
  }
}

function distanceToEdge(mask: Uint8Array, w: number, h: number): Float32Array {
  const dist = new Float32Array(w * h);
  const INF = 1e6;
  const DIAG = Math.SQRT2;
  for (let p = 0; p < w * h; p += 1) dist[p] = mask[p] ? INF : 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      if (!mask[p]) continue;
      let d = dist[p] ?? INF;
      if (x > 0) d = Math.min(d, (dist[p - 1] ?? INF) + 1);
      if (y > 0) {
        d = Math.min(d, (dist[p - w] ?? INF) + 1);
        if (x > 0) d = Math.min(d, (dist[p - w - 1] ?? INF) + DIAG);
        if (x < w - 1) d = Math.min(d, (dist[p - w + 1] ?? INF) + DIAG);
      }
      dist[p] = d;
    }
  }
  for (let y = h - 1; y >= 0; y -= 1) {
    for (let x = w - 1; x >= 0; x -= 1) {
      const p = y * w + x;
      if (!mask[p]) continue;
      let d = dist[p] ?? INF;
      if (x < w - 1) d = Math.min(d, (dist[p + 1] ?? INF) + 1);
      if (y < h - 1) {
        d = Math.min(d, (dist[p + w] ?? INF) + 1);
        if (x < w - 1) d = Math.min(d, (dist[p + w + 1] ?? INF) + DIAG);
        if (x > 0) d = Math.min(d, (dist[p + w - 1] ?? INF) + DIAG);
      }
      dist[p] = d;
    }
  }
  return dist;
}

/** Centre of the widest leather inside an emblem zone. A finger
 *  spot instead looks for thumb-width leather near the fingertip
 *  (the palm below is wider and would win a plain widest search,
 *  dragging the emblem off the finger). */
function findEmblemSpot(
  mask: Uint8Array,
  dist: Float32Array,
  w: number,
  h: number,
  spot: EmblemSpot,
): { x: number; y: number; dist: number } | null {
  const zone = EMBLEM_ZONES[spot];
  const yMin = Math.round(h * zone.yMin);
  const yMax = Math.round(h * zone.yMax);
  const yTarget = h * zone.y;
  let sumX = 0;
  let count = 0;
  for (let y = yMin; y < yMax; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (mask[y * w + x]) {
        sumX += x;
        count += 1;
      }
    }
  }
  if (count === 0) return null;
  const centroidX = sumX / count;
  const minDim = Math.min(w, h);
  const step = Math.max(2, Math.round(minDim / 220));
  const fingerDistCap = minDim * 0.13;
  const distCap = minDim * 0.17;
  let best: { x: number; y: number; dist: number } | null = null;
  let bestScore = -Infinity;
  for (let y = yMin; y < yMax; y += step) {
    for (let x = 0; x < w; x += step) {
      const p = y * w + x;
      if (!mask[p]) continue;
      const d = dist[p] ?? 0;
      if (d < 12) continue;
      // Finger: widest leather near the fingertip height, with
      // the distance capped at thumb width and a strong pull to
      // the target height, so the centre of the thumb wins over
      // both its own edge and the wider palm below.
      const score =
        spot === "finger"
          ? Math.min(d, fingerDistCap) * 2 -
            Math.abs(y - yTarget) * 1.6 -
            Math.abs(x - centroidX) * 0.05
          : Math.min(d, distCap) * 1.7 -
            Math.abs(y - yTarget) * 1.05 -
            Math.abs(x - centroidX) * 0.1;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y, dist: d };
      }
    }
  }
  return best;
}

const clamp = (value: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, value));

/**
 * Re-dye one black-leather glove base layer for a character
 * (Hirain, 2026-12-31: 給你那張圖就是要長得一模一樣，你要改
 * 的是特色，把特色做到手套上面）. The source is the specimen
 * glove itself in this layer's silhouette, so nothing about
 * the hand is redrawn: the base image's luminance — deep
 * shadow, saturated midtone, glossy highlight, joint wrinkles,
 * thumb seam, stitching, pebbled grain — drives one shading
 * curve and only the dye changes, exactly as the reference
 * gloves （皮卡丘黃、小叮噹藍、超人藍） are the same leather in
 * different colours. The character feature is then worked in
 * as leather panels shaded by the same light: fingertip panel
 * with a stitched seam, cuff with piping (or 小叮噹's collar
 * strap), and the single emblem in its designed spot. Returns
 * a fresh canvas (downscaled to maxDim) the caller owns.
 */
export function gloveifyHand(
  source: CanvasImageSource & { width: number; height: number },
  key: CartoonHandKey,
  options: GloveOptions = {},
): HTMLCanvasElement {
  const maxDim = options.maxDim ?? 900;
  const scale = Math.min(1, maxDim / Math.max(1, source.width, source.height));
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.drawImage(source, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;

  const mask = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p += 1) {
    mask[p] = (px[p * 4 + 3] ?? 0) > 40 ? 1 : 0;
  }
  const dist = distanceToEdge(mask, w, h);
  const pal = PALETTES[key];
  const anatomy: HandAnatomy = options.anatomy ? HAND_ANATOMY[options.anatomy] : {};

  // Cuff / strap geometry (front layers only, via options.cuff).
  const cuffTopFrac = pal.cuffTop ?? 0.895;
  const cuffTop = Math.round(h * cuffTopFrac);
  const strapBottom = Math.round(h * 0.945);
  const piping = Math.max(2, Math.round(h * 0.009));

  // The specimen's light, normalised once per pixel: black
  // leather luminance runs ~0.01 in the deepest fold to ~0.55
  // on the glossiest ridge. `t` stretches that to 0..1 and the
  // curve below maps it to dye brightness — shadow stays deep
  // and tinted, midtone is the full saturated dye, highlight
  // rises past it toward gloss without clipping flat.
  const lightAt = (lum: number): number => {
    const t = clamp((lum - 0.01) / 0.34, 0, 1);
    return 0.28 + (0.95 * (1 - Math.exp(-2.2 * t))) / (1 - Math.exp(-2.2));
  };
  const dyePixel = (dye: Rgb, lum: number, whiteShade?: Rgb): [number, number, number] => {
    if (whiteShade) {
      const t = clamp((lum - 0.01) / 0.34, 0, 1);
      const mix = Math.pow(t, 0.5);
      const mul = 0.82 + 0.18 * t;
      return [
        (whiteShade[0] + (255 - whiteShade[0]) * mix) * mul,
        (whiteShade[1] + (255 - whiteShade[1]) * mix) * mul,
        (whiteShade[2] + (255 - whiteShade[2]) * mix) * mul,
      ];
    }
    const light = lightAt(lum);
    const soft = (v: number): number => (v <= 255 ? v : 255 - 42 * Math.exp(-(v - 255) / 42));
    let r = soft(dye[0] * light);
    let g = soft(dye[1] * light);
    let b = soft(dye[2] * light);
    // Specular gloss where the specimen's ridge catches light —
    // keeps black/dark panels （皮卡丘黑指尖） reading as leather
    // instead of flat black.
    const spec = Math.pow(clamp((lum - 0.27) / 0.3, 0, 1), 2) * 0.34;
    if (spec > 0.01) {
      r += (255 - r) * spec;
      g += (255 - g) * spec;
      b += (255 - b) * spec;
    }
    return [r, g, b];
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const p = y * w + x;
      const i = p * 4;
      const alpha = px[i + 3] ?? 0;
      if (alpha === 0) continue;
      const lum =
        (0.299 * (px[i] ?? 0) + 0.587 * (px[i + 1] ?? 0) + 0.114 * (px[i + 2] ?? 0)) / 255;

      // Which leather panel this pixel belongs to.
      let dye: Rgb = pal.glove;
      let whiteShade = pal.whiteShade;
      if (options.cuff && pal.strap) {
        if (y >= cuffTop && y < strapBottom) {
          dye = pal.cuff;
          whiteShade = undefined;
          if (y < cuffTop + piping || y >= strapBottom - piping) dye = pal.stripe;
        }
      } else if (options.cuff && y >= cuffTop) {
        dye = y < cuffTop + piping ? pal.stripe : pal.cuff;
        whiteShade = undefined;
      }
      // Fingertip panel （皮卡丘黑指尖、小叮噹白指尖）: cut
      // across the thumb perpendicular to its axis at the
      // contour-reference angle for this pose (THUMB_AXIS_DEG),
      // sewn on with a dark seam and stitch dashes along the
      // cut. The panel covers the thumb tip above the IP joint;
      // the across-axis bound keeps it off the palm and the
      // fingers behind.
      let seamDarken = 1;
      const thumbDeg = options.anatomy ? THUMB_AXIS_DEG[options.anatomy] : undefined;
      if (pal.tip && options.cuff && thumbDeg !== undefined) {
        const theta = (thumbDeg * Math.PI) / 180;
        const axisX = Math.sin(theta);
        const axisY = -Math.cos(theta);
        for (const nail of anatomy.nails ?? []) {
          const relX = x - nail.cx * w;
          const relY = y - nail.cy * h;
          const along = relX * axisX + relY * axisY;
          const across = relX * -axisY + relY * axisX;
          const halfW = nail.rx * w * 1.5;
          const seamAt = -nail.ry * h * 1.7;
          if (Math.abs(across) < halfW && along > seamAt) {
            dye = pal.tip;
            whiteShade = undefined;
          }
          if (Math.abs(across) < halfW && Math.abs(along - seamAt) < Math.max(2, h * 0.004)) {
            seamDarken = 0.52;
            if (Math.sin((across / Math.max(6, w * 0.02)) * Math.PI) > 0.2) seamDarken = 0.8;
          }
        }
      }
      let [r, g, b] = dyePixel(dye, lum, whiteShade);
      // Cuff stitch row just below the piping.
      if (
        options.cuff &&
        !pal.strap &&
        cuffTopFrac <= 1 &&
        y >= cuffTop + piping + 2 &&
        y < cuffTop + piping + 2 + Math.max(2, h * 0.004) &&
        (x % Math.max(8, Math.round(w * 0.028))) < Math.max(4, w * 0.014)
      ) {
        r *= 0.72;
        g *= 0.72;
        b *= 0.72;
      }
      r *= seamDarken;
      g *= seamDarken;
      b *= seamDarken;
      // Darkened silhouette edge — the leather's cut edge.
      const d = dist[p] ?? 0;
      if (d < 2.5) {
        const edgeShade = 0.55 + d * 0.18;
        r *= edgeShade;
        g *= edgeShade;
        b *= edgeShade;
      }
      px[i] = r;
      px[i + 1] = g;
      px[i + 2] = b;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Overlay (web pattern, sponge pores, emblem), masked to the
  // glove outline, then shaded by the specimen's own light so
  // the feature sits in the leather like the reference patch /
  // bell / shield instead of floating flat on top.
  const overlay = document.createElement("canvas");
  overlay.width = w;
  overlay.height = h;
  const octx = overlay.getContext("2d");
  if (octx) {
    if (key === "spiderman") {
      octx.strokeStyle = "rgba(40,5,12,0.5)";
      octx.lineWidth = Math.max(2, w / 160);
      const step = Math.max(26, w / 7);
      for (let d = -h; d < w + h; d += step) {
        octx.beginPath();
        octx.moveTo(d, 0);
        octx.lineTo(d + h * 0.55, h);
        octx.stroke();
        octx.beginPath();
        octx.moveTo(d + h * 0.55, 0);
        octx.lineTo(d, h);
        octx.stroke();
      }
    }
    if (key === "spongebob") {
      octx.fillStyle = "rgba(176,150,32,0.4)";
      for (let i = 0; i < 26; i += 1) {
        const px2 = ((i * 37.7) % 1) * w + Math.sin(i * 12.9898) * w * 0.04;
        const py2 = ((i * 53.3) % 1) * h * 0.82;
        const pr = (w / 46) * (0.6 + ((i * 29.1) % 1) * 0.9);
        octx.beginPath();
        octx.ellipse(px2, py2, pr, pr * 0.78, i * 0.7, 0, Math.PI * 2);
        octx.fill();
      }
    }
    if (options.emblem) {
      const placement = EMBLEM_PLACEMENT[key];
      const spot = findEmblemSpot(mask, dist, w, h, placement.spot);
      if (spot) {
        const baseR =
          placement.spot === "wrist"
            ? h * 0.052
            : placement.spot === "finger"
              ? Math.min(w * 0.22, h * 0.072)
              : Math.min(w * 0.27, h * 0.1);
        const r = Math.min(baseR, spot.dist * placement.fit);
        if (r >= 10) drawEmblem(octx, key, spot.x, spot.y, r);
      }
    }
    octx.globalCompositeOperation = "destination-in";
    octx.drawImage(source, 0, 0, w, h);
    ctx.drawImage(overlay, 0, 0);
  }
  // Specimen light over the printed feature: soft-light with
  // the base luminance, masked to the silhouette.
  {
    const lightCanvas = document.createElement("canvas");
    lightCanvas.width = w;
    lightCanvas.height = h;
    const lctx = lightCanvas.getContext("2d", { willReadFrequently: true });
    if (lctx) {
      lctx.drawImage(source, 0, 0, w, h);
      const limg = lctx.getImageData(0, 0, w, h);
      const lpx = limg.data;
      for (let p = 0; p < w * h; p += 1) {
        if (!mask[p]) continue;
        const lum =
          (0.299 * (lpx[p * 4] ?? 0) + 0.587 * (lpx[p * 4 + 1] ?? 0) + 0.114 * (lpx[p * 4 + 2] ?? 0)) /
          255;
        const v = Math.round(118 + (lightAt(lum) - 0.75) * 150);
        lpx[p * 4] = v;
        lpx[p * 4 + 1] = v;
        lpx[p * 4 + 2] = v;
        lpx[p * 4 + 3] = 255;
      }
      lctx.putImageData(limg, 0, 0);
      lctx.globalCompositeOperation = "destination-in";
      lctx.drawImage(source, 0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = "soft-light";
      if (ctx.globalCompositeOperation === "soft-light") {
        ctx.globalAlpha = 0.8;
        ctx.drawImage(lightCanvas, 0, 0);
      }
      ctx.restore();
    }
    lightCanvas.width = 0;
    lightCanvas.height = 0;
  }
  overlay.width = 0;
  overlay.height = 0;
  return canvas;
}

/**
 * Outline-only version of one hand layer (Hirain, 2026-12-31:
 * 先把輪廓跟關節做出來，我想先看輪廓）. The contour is
 * recognised from the layer's own alpha silhouette — every
 * pixel's distance to the silhouette edge (distanceToEdge)
 * bands the outline, so the line follows the real hand shape
 * exactly, thumb notch and finger separations included; no
 * external contour library is needed for a clean alpha mask.
 * Inside stays flat pale so nothing photographic (nail, skin
 * texture) distracts from judging the shape. On top of the
 * outline: the finger/thumb contour seams in teal and the
 * joint creases in red with a dot at each joint centre, from
 * the same HAND_ANATOMY table the glove folds use — so what
 * he approves here is exactly what the leather is built on.
 */
export function outlineifyHand(
  source: CanvasImageSource & { width: number; height: number },
  anatomyKey?: HandAnatomyKey,
  maxDim = 760,
): HTMLCanvasElement {
  const scale = Math.min(1, maxDim / Math.max(1, source.width, source.height));
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.drawImage(source, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;
  const mask = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p += 1) {
    mask[p] = (px[p * 4 + 3] ?? 0) > 40 ? 1 : 0;
  }
  const dist = distanceToEdge(mask, w, h);
  // Outline band width tracks the layer so it reads at preview
  // size (the preview shrinks the canvas roughly 4:1).
  const lineHalf = clamp(Math.min(w, h) * 0.015, 3, 9);
  for (let p = 0; p < w * h; p += 1) {
    const i = p * 4;
    const alpha = px[i + 3] ?? 0;
    if (alpha === 0) continue;
    // 0 on the contour, 1 well inside: smoothstep across the
    // band so the line edge is anti-aliased, not stair-stepped.
    const t = clamp(((dist[p] ?? 0) - lineHalf + 1) / 2, 0, 1);
    const inside = t * t * (3 - 2 * t);
    // Contour ink #2b1c12 -> flat pale fill #f6f0e2.
    px[i] = Math.round(43 + (246 - 43) * inside);
    px[i + 1] = Math.round(28 + (240 - 28) * inside);
    px[i + 2] = Math.round(18 + (226 - 18) * inside);
    px[i + 3] = alpha;
  }
  ctx.putImageData(img, 0, 0);

  const anatomy: HandAnatomy = anatomyKey ? HAND_ANATOMY[anatomyKey] : {};
  const overlay = document.createElement("canvas");
  overlay.width = w;
  overlay.height = h;
  const octx = overlay.getContext("2d");
  if (octx) {
    const trace = (line: AnatomyLine): void => {
      const pts = line.points.map(([fx, fy]) => [fx * w, fy * h] as const);
      octx.beginPath();
      pts.forEach(([px2, py2], index) => {
        if (index === 0) octx.moveTo(px2, py2);
        else {
          const [qx, qy] = pts[index - 1] ?? [px2, py2];
          octx.quadraticCurveTo(qx, qy, (qx + px2) / 2, (qy + py2) / 2);
          if (index === pts.length - 1) octx.lineTo(px2, py2);
        }
      });
    };
    octx.lineCap = "round";
    octx.lineJoin = "round";
    // Finger/thumb contour seams first, joint creases over them.
    octx.strokeStyle = "#0e7c86";
    octx.lineWidth = Math.max(3, h * 0.009);
    for (const seam of anatomy.seams ?? []) {
      trace(seam);
      octx.stroke();
    }
    octx.strokeStyle = "#d8232a";
    octx.lineWidth = Math.max(3, h * 0.0095);
    for (const joint of anatomy.joints ?? []) {
      trace(joint);
      octx.stroke();
      // Dot at the joint centre so the joint itself is
      // unmistakable, not just a crease line.
      const mid = joint.points[Math.floor(joint.points.length / 2)];
      if (mid) {
        const cx = mid[0] * w;
        const cy = mid[1] * h;
        const r = Math.max(5, h * 0.014);
        octx.beginPath();
        octx.arc(cx, cy, r, 0, Math.PI * 2);
        octx.fillStyle = "#d8232a";
        octx.fill();
        octx.lineWidth = Math.max(2, h * 0.004);
        octx.strokeStyle = "#ffffff";
        octx.stroke();
        octx.strokeStyle = "#d8232a";
        octx.lineWidth = Math.max(3, h * 0.0095);
      }
    }
    // Anatomy stays inside the hand silhouette.
    octx.globalCompositeOperation = "destination-in";
    octx.drawImage(source, 0, 0, w, h);
    ctx.drawImage(overlay, 0, 0);
  }
  overlay.width = 0;
  overlay.height = 0;
  return canvas;
}

async function loadHandImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("hand image failed to load"));
    image.src = url;
  });
  return image;
}

/** Outline-only version of a hand-layer image URL, as a data
 *  URL for the 瞇牌手部調整「先看輪廓」preview. */
export async function outlineHandDataUrl(
  url: string,
  anatomy?: HandAnatomyKey,
  maxDim = 760,
): Promise<string> {
  const image = await loadHandImage(url);
  const canvas = outlineifyHand(image, anatomy, maxDim);
  const dataUrl = canvas.toDataURL();
  canvas.width = 0;
  canvas.height = 0;
  image.src = "";
  return dataUrl;
}

/** Gloved version of a hand-layer image URL, as a data URL for
 *  the 瞇牌手部調整 picker/preview. */
export async function gloveHandDataUrl(
  url: string,
  key: CartoonHandKey,
  options: GloveOptions = {},
): Promise<string> {
  const image = await loadHandImage(url);
  const canvas = gloveifyHand(image, key, options);
  const dataUrl = canvas.toDataURL();
  canvas.width = 0;
  canvas.height = 0;
  image.src = "";
  return dataUrl;
}

interface TextureManagerLike {
  exists: (key: string) => boolean;
  get: (key: string) => { getSourceImage: () => unknown };
  remove: (key: string) => unknown;
  addCanvas: (key: string, canvas: HTMLCanvasElement) => unknown;
}

/**
 * Replace a loaded hand texture with its gloved version, in place
 * under the same key — the squeeze views keep using the original
 * layer positions and order, untouched. Returns false (leaving
 * the photographic hand) if the texture is not there.
 */
export function gloveifyTexture(
  textures: TextureManagerLike,
  textureKey: string,
  key: CartoonHandKey,
  options: GloveOptions = {},
): boolean {
  if (!textures.exists(textureKey)) return false;
  const source = textures.get(textureKey).getSourceImage() as
    | (CanvasImageSource & { width: number; height: number })
    | null;
  if (!source || !source.width || !source.height) return false;
  const canvas = gloveifyHand(source, key, options);
  textures.remove(textureKey);
  textures.addCanvas(textureKey, canvas);
  return true;
}
