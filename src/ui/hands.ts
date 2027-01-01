import type Phaser from 'phaser';
import { hbCartoonHand, hbSqueezeHandsMode } from '../../casino-integration/pokerOriginal/hbStorage';
import { GLOVE_BASE_URLS, gloveifyTexture, type HandAnatomyKey } from '../../casino-integration/cartoonHands';
import { GLOVE_THEME_URLS, hasGloveTheme } from '../../casino-integration/gloveThemes';
import leftBack from '../assets/hands/left-back.webp';
import leftFront from '../assets/hands/left-front.webp';
import rightBack from '../assets/hands/right-back.webp';
import rightFront from '../assets/hands/right-front.webp';
import rightShade from '../assets/hands/right-shade.webp';
// 德州式瞇最後一張（Hirain, 2027-01-01）: the last-card squeeze
// is the UTH squeeze itself — 橫瞇 (landscape, suit on the long
// edge first) with 直瞇 (portrait) one swipe away — so it wears
// the UTH hand layers and glove cutouts, loaded under last-hand-*
// keys in this scene too.
import uthLandscapeLeftBack from '../../casino-integration/pokerOriginal/uth/assets/hands/landscape-left-back.webp';
import uthLandscapeLeftFront from '../../casino-integration/pokerOriginal/uth/assets/hands/landscape-left-front.webp';
import uthLandscapeRightBack from '../../casino-integration/pokerOriginal/uth/assets/hands/landscape-right-back.webp';
import uthLandscapeRightFront from '../../casino-integration/pokerOriginal/uth/assets/hands/landscape-right-front.webp';
import uthLandscapeShadowLeft from '../../casino-integration/pokerOriginal/uth/assets/hands/landscape-shadow-left.webp';
import uthLandscapeShadowRight from '../../casino-integration/pokerOriginal/uth/assets/hands/landscape-shadow-right.webp';
import uthPortraitLeftBack from '../../casino-integration/pokerOriginal/uth/assets/hands/portrait-left-back.webp';
import uthPortraitLeftFront from '../../casino-integration/pokerOriginal/uth/assets/hands/portrait-left-front.webp';
import uthPortraitRightBack from '../../casino-integration/pokerOriginal/uth/assets/hands/portrait-right-back.webp';
import uthPortraitRightFront from '../../casino-integration/pokerOriginal/uth/assets/hands/portrait-right-front.webp';
import uthPortraitShadowLeft from '../../casino-integration/pokerOriginal/uth/assets/hands/portrait-shadow-left.webp';
import uthPortraitShadowRight from '../../casino-integration/pokerOriginal/uth/assets/hands/portrait-shadow-right.webp';

const LAST_HAND_URLS: Record<string, string> = {
  'last-hand-landscape-left-back': uthLandscapeLeftBack,
  'last-hand-landscape-left-front': uthLandscapeLeftFront,
  'last-hand-landscape-right-back': uthLandscapeRightBack,
  'last-hand-landscape-right-front': uthLandscapeRightFront,
  'last-hand-landscape-shadow-left': uthLandscapeShadowLeft,
  'last-hand-landscape-shadow-right': uthLandscapeShadowRight,
  'last-hand-portrait-left-back': uthPortraitLeftBack,
  'last-hand-portrait-left-front': uthPortraitLeftFront,
  'last-hand-portrait-right-back': uthPortraitRightBack,
  'last-hand-portrait-right-front': uthPortraitRightFront,
  'last-hand-portrait-shadow-left': uthPortraitShadowLeft,
  'last-hand-portrait-shadow-right': uthPortraitShadowRight,
};

const HAND_URLS: Record<HandName, string> = {
  'left-back': leftBack,
  'right-shade': rightShade,
  'right-back': rightBack,
  'left-front': leftFront,
  'right-front': rightFront,
};

export type HandName = 'left-back' | 'right-shade' | 'right-back' | 'left-front' | 'right-front';

/**
 * 手部圖層直接從瞇牌影片去背，由 tools/cut_video_hands.py 切出來，位置也是它印的。
 * 右手和它的手指跟著第一張走，左手固定；右手切在畫面右緣外，手腕往下拉長到畫面底部。
 */
export const HAND_SPRITES: Record<HandName, { x: number; y: number; width: number; height: number }> = {
  'left-back': { x: -66.38, y: 471.88, width: 723.75, height: 422.50 },
  'right-shade': { x: 531.75, y: 321.25, width: 234.38, height: 459.38 },
  'right-back': { x: 329.88, y: 79.38, width: 436.25, height: 801.88 },
  'left-front': { x: -67.62, y: 318.75, width: 602.50, height: 1014.38 },
  'right-front': { x: 438.62, y: 81.88, width: 327.50, height: 799.38 },
};

export function preloadHands(scene: Phaser.Scene): void {
  const mode = hbSqueezeHandsMode();
  // 瞇牌手部調整「不要手」: skip the hand textures entirely.
  if (mode === 'none') return;
  // 卡通手 loads the black-leather specimen base for each layer
  // (same silhouette/pose as the default hand, re-dyed per
  // character in gloveHands); 預設手 loads the photographic
  // layers. Layering and positions are the default ones either
  // way, so there is no hand position to tune.
  (Object.keys(HAND_SPRITES) as HandName[]).forEach((name) => {
    const url =
      mode === 'cartoon' && name !== 'right-shade'
        ? GLOVE_BASE_URLS[`tcp-${name}` as HandAnatomyKey]
        : HAND_URLS[name];
    scene.load.image(`hand-${name}`, url);
  });
  // 瞇最後一張的德州手層： same layers, positions and glove
  // bases as the UTH table, keyed last-hand-* here.
  for (const [key, url] of Object.entries(LAST_HAND_URLS)) {
    const base =
      mode === 'cartoon' && !key.includes('shadow')
        ? GLOVE_BASE_URLS[`uth-${key.slice('last-hand-'.length)}` as HandAnatomyKey]
        : url;
    scene.load.image(key, base);
  }
  // The worn theme's cutouts (gloveThemes.ts): Hirain's
  // original files, laid over the squeeze untouched by
  // SqueezeView, split into left/right glove layers there so
  // the pulling glove follows the card (2026-12-31: 直接套上
  // 去，不要做任何處理；2027-01-01: 橫拉右手跟著往右，
  // 瞇最後一張左手跟著往下）. 橫拉 for the three-card slide,
  // 橫瞇/直瞇 for the last-card squeeze.
  if (mode === 'cartoon') {
    const character = hbCartoonHand() ?? 'doraemon';
    if (hasGloveTheme(character)) {
      scene.load.image('glove-theme-slide', GLOVE_THEME_URLS[character].slide);
      scene.load.image('glove-theme-landscape', GLOVE_THEME_URLS[character].landscape);
      scene.load.image('glove-theme-portrait', GLOVE_THEME_URLS[character].portrait);
    }
  }
}

/** 卡通手： a theme glove is Hirain's original cutout file laid
 *  over the squeeze (SqueezeView), so the hand layers are
 *  left alone and hidden there; every glove is a theme now,
 *  so this is a no-op kept for the boot sequence. Call in
 *  create(), after preload. */
export function gloveHands(scene: Phaser.Scene): void {
  if (hbSqueezeHandsMode() !== 'cartoon') return;
  const character = hbCartoonHand() ?? 'doraemon';
  if (hasGloveTheme(character)) return;
  for (const name of Object.keys(HAND_SPRITES) as HandName[]) {
    if (name === 'right-shade') continue;
    const front = name.endsWith('front');
    gloveifyTexture(scene.textures, `hand-${name}`, character, {
      cuff: front,
      emblem: front,
      anatomy: `tcp-${name}` as HandAnatomyKey,
    });
  }
}
