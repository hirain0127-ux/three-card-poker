// 主題手套圖 — Hirain's own cutout files, applied as-is
// (2026-12-31: 你是不是自己去背了，你給我用最原始，我給你的
// 去背檔直接套上去就好，你不要做任何處理；2027-01-01:
// 手套改成這幾個，以這個為主）. The 48 PNGs in
// assets/gloveThemes are byte-for-byte copies of his repo's
// glove-themes-cutout folder
// https://github.com/hirain0127-ux/three-card-poker/tree/glove-themes/glove-themes-cutout
// (16 themes x 直咪/橫咪/橫拉, 720x1280 RGBA, gloves only on
// transparency, git blob SHA verified per file against the
// repo; only the filenames were mapped to the existing
// cartoon keys: 小叮噹=doraemon, 皮卡丘=pikachu,
// HelloKitty=kitty, 皮克敏=pikmin, 超人=superman,
// 美國隊長=captain, 蜘蛛人=spiderman, 蝙蝠俠=batman,
// 鋼鐵人=ironman, 米老鼠=mickey, 忍者龜=tmnt, 瑪利歐=mario,
// 唐老鴨=donald, 史努比=snoopy, 海綿寶寶=spongebob,
// 路易吉=luigi (2027-01-01: 我多新增一個路易吉的手套，
// 幫我把金剛狼換成這個路易吉的 — luigi takes wolverine's
// slot in the picker; 直咪=portrait, 橫咪=landscape,
// 橫拉=slide). No conversion,
// no resizing, no alpha erosion, no sampling into the old hand
// silhouette, no leather extension: at the tables the original
// picture is laid over the squeeze card (GLOVE_OVERLAY_BOXES
// only says where it sits and how large it is shown, so the
// card area cut out of the picture lines up with the squeeze
// card), split at runtime into its left-hand and right-hand
// layers — pixels untouched, the two layers recompose the
// exact original at rest — so the pulling hand follows the
// card the way the original program's hand layers do
// (2027-01-01: 瞇牌的時候手不會動，三張往右拉右手要跟著往
// 右，德州往下拉左手要往下拉；see splitGloveThemeTexture).
// In 瞇牌手部調整 the same file is the
// preview and the picker thumbnail. Every one of the sixteen
// gloves is a repo cutout now. Like the glove bases, the worn
// theme also
// rides the server's shared channel (sharedImages.ts swaps the
// URLs below for data URLs of the same original bytes) so
// collaborators see it too （小楊桃那邊看不到手套，跨大家要看到
// 的東西設計到伺服器上）.
import type Phaser from "phaser";
import type { CartoonHandKey } from "./pokerOriginal/hbStorage";
import type { GloveAlignPose } from "./pokerOriginal/wholeHand";
/* 測試版：不打包主題手套，合併到 main 前要移除（圖檔保留不動，
   只是不引用；移除時把這幾處註解還原）
import doraemonPortrait from "./assets/gloveThemes/doraemon-portrait.png";
import doraemonLandscape from "./assets/gloveThemes/doraemon-landscape.png";
import doraemonSlide from "./assets/gloveThemes/doraemon-slide.png";
import pikachuPortrait from "./assets/gloveThemes/pikachu-portrait.png";
import pikachuLandscape from "./assets/gloveThemes/pikachu-landscape.png";
import pikachuSlide from "./assets/gloveThemes/pikachu-slide.png";
import kittyPortrait from "./assets/gloveThemes/kitty-portrait.png";
import kittyLandscape from "./assets/gloveThemes/kitty-landscape.png";
import kittySlide from "./assets/gloveThemes/kitty-slide.png";
import pikminPortrait from "./assets/gloveThemes/pikmin-portrait.png";
import pikminLandscape from "./assets/gloveThemes/pikmin-landscape.png";
import pikminSlide from "./assets/gloveThemes/pikmin-slide.png";
import supermanPortrait from "./assets/gloveThemes/superman-portrait.png";
import supermanLandscape from "./assets/gloveThemes/superman-landscape.png";
import supermanSlide from "./assets/gloveThemes/superman-slide.png";
import captainPortrait from "./assets/gloveThemes/captain-portrait.png";
import captainLandscape from "./assets/gloveThemes/captain-landscape.png";
import captainSlide from "./assets/gloveThemes/captain-slide.png";
import spidermanPortrait from "./assets/gloveThemes/spiderman-portrait.png";
import spidermanLandscape from "./assets/gloveThemes/spiderman-landscape.png";
import spidermanSlide from "./assets/gloveThemes/spiderman-slide.png";
import batmanPortrait from "./assets/gloveThemes/batman-portrait.png";
import batmanLandscape from "./assets/gloveThemes/batman-landscape.png";
import batmanSlide from "./assets/gloveThemes/batman-slide.png";
import ironmanPortrait from "./assets/gloveThemes/ironman-portrait.png";
import ironmanLandscape from "./assets/gloveThemes/ironman-landscape.png";
import ironmanSlide from "./assets/gloveThemes/ironman-slide.png";
import mickeyPortrait from "./assets/gloveThemes/mickey-portrait.png";
import mickeyLandscape from "./assets/gloveThemes/mickey-landscape.png";
import mickeySlide from "./assets/gloveThemes/mickey-slide.png";
import tmntPortrait from "./assets/gloveThemes/tmnt-portrait.png";
import tmntLandscape from "./assets/gloveThemes/tmnt-landscape.png";
import tmntSlide from "./assets/gloveThemes/tmnt-slide.png";
import marioPortrait from "./assets/gloveThemes/mario-portrait.png";
import marioLandscape from "./assets/gloveThemes/mario-landscape.png";
import marioSlide from "./assets/gloveThemes/mario-slide.png";
import donaldPortrait from "./assets/gloveThemes/donald-portrait.png";
import donaldLandscape from "./assets/gloveThemes/donald-landscape.png";
import donaldSlide from "./assets/gloveThemes/donald-slide.png";
import snoopyPortrait from "./assets/gloveThemes/snoopy-portrait.png";
import snoopyLandscape from "./assets/gloveThemes/snoopy-landscape.png";
import snoopySlide from "./assets/gloveThemes/snoopy-slide.png";
import spongebobPortrait from "./assets/gloveThemes/spongebob-portrait.png";
import spongebobLandscape from "./assets/gloveThemes/spongebob-landscape.png";
import spongebobSlide from "./assets/gloveThemes/spongebob-slide.png";
import luigiPortrait from "./assets/gloveThemes/luigi-portrait.png";
import luigiLandscape from "./assets/gloveThemes/luigi-landscape.png";
import luigiSlide from "./assets/gloveThemes/luigi-slide.png";
*/

export type GloveThemePose = "portrait" | "landscape" | "slide";

/** Every cartoon glove is a repo theme cutout (16 themes). */
export type GloveThemeKey = CartoonHandKey;

// 測試版：不打包主題手套，合併到 main 前要移除
// （原本是 return key.length > 0）
export function hasGloveTheme(_key: CartoonHandKey): _key is GloveThemeKey {
  return false;
}

/** Pose cutout URLs per theme — the original PNG files.
 *  Mutable: sharedImages.ts swaps in the server-shared data
 *  URLs (the same original bytes) over these bundled ones. */
export const GLOVE_THEME_URLS = {
  /* 測試版：不打包主題手套，合併到 main 前要移除
  doraemon: { portrait: doraemonPortrait, landscape: doraemonLandscape, slide: doraemonSlide },
  pikachu: { portrait: pikachuPortrait, landscape: pikachuLandscape, slide: pikachuSlide },
  kitty: { portrait: kittyPortrait, landscape: kittyLandscape, slide: kittySlide },
  pikmin: { portrait: pikminPortrait, landscape: pikminLandscape, slide: pikminSlide },
  superman: { portrait: supermanPortrait, landscape: supermanLandscape, slide: supermanSlide },
  captain: { portrait: captainPortrait, landscape: captainLandscape, slide: captainSlide },
  spiderman: { portrait: spidermanPortrait, landscape: spidermanLandscape, slide: spidermanSlide },
  batman: { portrait: batmanPortrait, landscape: batmanLandscape, slide: batmanSlide },
  ironman: { portrait: ironmanPortrait, landscape: ironmanLandscape, slide: ironmanSlide },
  mickey: { portrait: mickeyPortrait, landscape: mickeyLandscape, slide: mickeySlide },
  tmnt: { portrait: tmntPortrait, landscape: tmntLandscape, slide: tmntSlide },
  mario: { portrait: marioPortrait, landscape: marioLandscape, slide: marioSlide },
  donald: { portrait: donaldPortrait, landscape: donaldLandscape, slide: donaldSlide },
  snoopy: { portrait: snoopyPortrait, landscape: snoopyLandscape, slide: snoopySlide },
  spongebob: { portrait: spongebobPortrait, landscape: spongebobLandscape, slide: spongebobSlide },
  luigi: { portrait: luigiPortrait, landscape: luigiLandscape, slide: luigiSlide },
  */
} as Record<GloveThemeKey, Record<GloveThemePose, string>>;

/** Picker thumbnails: the original 直咪 file itself, shown
 *  small by the browser — no thumbnail copy is made. */
export const GLOVE_THEME_THUMB_URLS = {
  /* 測試版：不打包主題手套，合併到 main 前要移除
  doraemon: doraemonPortrait,
  pikachu: pikachuPortrait,
  kitty: kittyPortrait,
  pikmin: pikminPortrait,
  superman: supermanPortrait,
  captain: captainPortrait,
  spiderman: spidermanPortrait,
  batman: batmanPortrait,
  ironman: ironmanPortrait,
  mickey: mickeyPortrait,
  tmnt: tmntPortrait,
  mario: marioPortrait,
  donald: donaldPortrait,
  snoopy: snoopyPortrait,
  spongebob: spongebobPortrait,
  luigi: luigiPortrait,
  */
} as Record<GloveThemeKey, string>;

/** Where the whole original picture sits over the squeeze, and
 *  how large it is shown — placement only, the picture itself
 *  is never altered and never stretched: every box keeps the
 *  file's own 720x1280 aspect (the old square box squashed the
 *  tall original flat). Sized so the card-shaped transparency
 *  cut out of each picture lines up with the squeeze card:
 *  橫拉's card hole is x 117–589, y 166–827 in the file —
 *  exactly the TCP squeeze card's 472-wide rect, so it sits at
 *  scale 1; 直咪's card hole is x 163–650 from y 490, scaled
 *  to the UTH portrait card and centred on it; 橫咪 is placed
 *  by the gap between the thumbs, where the turned card shows
 *  through. `slide` is in TCP stage units (the view adds its
 *  video-top offset); `portrait`/`landscape` are relative to
 *  the UTH squeeze card centre, where the hand groups sit. */
export const GLOVE_OVERLAY_BOXES: Record<
  GloveThemePose,
  { x: number; y: number; w: number; h: number }
> = {
  slide: { x: 0, y: -41, w: 720, h: 1280 },
  portrait: { x: -396, y: -809, w: 701, h: 1247 },
  landscape: { x: -422, y: -536, w: 701, h: 1247 },
};

/** The squeeze card centre in each box's own coordinates — the
 *  anchor the shared alignment zooms about, so the zoom grows
 *  the glove around the card instead of sliding the card hole
 *  away from the card. `slide` boxes are in TCP stage units
 *  (card centre 353,455 before the view's video-top offset);
 *  the UTH boxes are already relative to the card centre. */
const GLOVE_OVERLAY_ANCHORS: Record<GloveThemePose, { x: number; y: number }> = {
  slide: { x: 353, y: 455 },
  portrait: { x: 0, y: 0 },
  landscape: { x: 0, y: 0 },
};

/** The overlay box after the shared alignment (the values
 *  Hirain tuned himself; the 疊圖校正 tool was removed
 *  2027-01-01 and the values stay fixed): the
 *  base box zoomed about the card centre, then shifted by
 *  x/y stage units. Placement only — the original picture is
 *  never altered, and its 720:1280 aspect is kept. */
export function gloveOverlayBox(
  pose: GloveThemePose,
  align: GloveAlignPose,
): { x: number; y: number; w: number; h: number } {
  const base = GLOVE_OVERLAY_BOXES[pose];
  const anchor = GLOVE_OVERLAY_ANCHORS[pose];
  return {
    x: anchor.x + (base.x - anchor.x) * align.scale + align.x,
    y: anchor.y + (base.y - anchor.y) * align.scale + align.y,
    w: base.w * align.scale,
    h: base.h * align.scale,
  };
}

/** The same aligned box relative to the card centre, for the
 *  瞇牌手部調整 preview (card centre at 0,0 there). */
export function gloveOverlayBoxAtCardCentre(
  pose: GloveThemePose,
  align: GloveAlignPose,
): { x: number; y: number; w: number; h: number } {
  const box = gloveOverlayBox(pose, align);
  const anchor = GLOVE_OVERLAY_ANCHORS[pose];
  return { x: box.x - anchor.x, y: box.y - anchor.y, w: box.w, h: box.h };
}

/** The seam between the two gloves in the original 720x1280
 *  picture, top to bottom, measured on the cutouts (all sixteen
 *  themes share the pose, so one seam per pose serves every
 *  theme). 橫拉/橫咪： the hands never touch, the seam runs
 *  through the transparent gap between them (橫拉 bends around
 *  the left hand's lower finger under the card). 直咪： the
 *  palms press together, the seam follows the groove between
 *  them. */
const GLOVE_SEAMS: Record<GloveThemePose, readonly (readonly [number, number])[]> = {
  slide: [
    [310, 0], [315, 160], [340, 256], [400, 352], [470, 416], [525, 448],
    [543, 512], [538, 576], [528, 640], [523, 704], [510, 768], [530, 832],
    [645, 864], [679, 896], [665, 928], [662, 948], [560, 984], [540, 1080],
    [540, 1280],
  ],
  portrait: [
    [525, 0], [520, 256], [512, 384], [507, 448], [500, 512], [486, 576],
    [470, 640], [457, 704], [452, 768], [448, 832], [442, 896], [438, 928],
    [424, 960], [415, 1024], [410, 1088], [418, 1152], [420, 1216], [425, 1280],
  ],
  landscape: [
    [300, 0], [320, 256], [340, 384], [363, 448], [393, 512], [423, 576],
    [455, 640], [479, 704], [498, 768], [515, 832], [533, 896], [550, 960],
    [568, 1024], [582, 1088], [597, 1152], [611, 1216], [620, 1280],
  ],
};

/** Which glove does the pulling in each pose — the one that
 *  follows the card, exactly as the original hand layers move:
 *  三張往右拉，右手跟著往右；德州往下拉，左手跟著往下
 *  (Hirain, 2027-01-01). The other glove stays put. */
export const GLOVE_MOVING_HAND: Record<GloveThemePose, "left" | "right"> = {
  slide: "right",
  portrait: "left",
  landscape: "left",
};

/** Split a loaded theme cutout into its left-hand and
 *  right-hand layers (`<key>-left` / `<key>-right` textures),
 *  the way the original program's hands are separate layers.
 *  The file itself is never altered — no recolour, no resize,
 *  no alpha work; each layer is the original picture clipped
 *  to its side of the seam, and the two layers at rest
 *  recompose the exact original. The moving hand's layer
 *  overlaps the seam by 3 source pixels so no hairline opens
 *  along the 直咪 palm groove at rest. Returns null when the
 *  source texture is missing, so callers can fall back to the
 *  whole picture. */
export function splitGloveThemeTexture(
  scene: Phaser.Scene,
  key: string,
  pose: GloveThemePose,
): { left: string; right: string } | null {
  const leftKey = `${key}-left`;
  const rightKey = `${key}-right`;
  if (scene.textures.exists(leftKey) && scene.textures.exists(rightKey)) {
    return { left: leftKey, right: rightKey };
  }
  if (!scene.textures.exists(key)) return null;
  const source = scene.textures.get(key).getSourceImage() as
    | HTMLImageElement
    | HTMLCanvasElement;
  const w = source.width;
  const h = source.height;
  if (!w || !h) return null;
  const sx = w / 720;
  const sy = h / 1280;
  const moving = GLOVE_MOVING_HAND[pose];
  for (const side of ["left", "right"] as const) {
    const layerKey = side === "left" ? leftKey : rightKey;
    if (scene.textures.exists(layerKey)) continue;
    // The moving layer reaches 3px past the seam (toward the
    // fixed hand) and is drawn on top, so the join never shows.
    const shift = side === moving ? (side === "left" ? 3 : -3) * sx : 0;
    const seam = GLOVE_SEAMS[pose].map(([x, y]) => [x * sx + shift, y * sy] as const);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.beginPath();
    if (side === "left") {
      ctx.moveTo(0, 0);
      for (const [x, y] of seam) ctx.lineTo(x, y);
      ctx.lineTo(0, h);
    } else {
      ctx.moveTo(w, 0);
      ctx.lineTo(w, h);
      for (const [x, y] of [...seam].reverse()) ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(source, 0, 0, w, h);
    scene.textures.addCanvas(layerKey, canvas);
  }
  return { left: leftKey, right: rightKey };
}
