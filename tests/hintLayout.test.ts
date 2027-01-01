import { describe, expect, it } from 'vitest';
import { GLOVE_OVERLAY_BOXES, gloveOverlayBox } from '../casino-integration/gloveThemes';
import { SQUEEZE_POSES, handPlacement } from '../casino-integration/pokerOriginal/uth/ui/squeezeLayout';
import { DEFAULT_GLOVE_ALIGNMENT } from '../casino-integration/pokerOriginal/wholeHand';
import { gameHeightFor } from '../src/config/game';
import { CROSS, crossFrame } from '../src/ui/cornerMove';
import { HAND_SPRITES } from '../src/ui/hands';
import { HINT_LINE, fitHint, type HintKind } from '../src/ui/hintLayout';
import { CORNER_HINT, FAST_OPEN, sideHint } from '../src/ui/sideHint';
import { HAND_ART, SIDE_CARD, STACK_RIGHT, leftHandAt, rightHandAt, sidePose } from '../src/ui/sideLayout';
import tops from './fixtures/handTops.json';

/** 各張手圖每一欄最上面不透明的那一點，從圖檔量的。16 款手套的上緣一樣，挑最高的一款。 */
type Art = keyof typeof tops;
type Point = { x: number; y: number };

const boxed = (art: Art, box: { x: number; y: number; w: number; h: number }): Point[] =>
  tops[art].tops.map(([x, y]) => ({ x: box.x + (x! * box.w) / tops[art].width, y: box.y + (y! * box.h) / tops[art].height }));

const turned = (art: Art, { anchor, scale, rotation }: (typeof HAND_ART)['side'], at: Point, extra = 0): Point[] => {
  const angle = ((rotation + extra) * Math.PI) / 180;
  return tops[art].tops.map(([px, py]) => {
    const [dx, dy] = [(px! - anchor.x) * scale, (py! - anchor.y) * scale];
    return { x: at.x + dx * Math.cos(angle) - dy * Math.sin(angle), y: at.y + dx * Math.sin(angle) + dy * Math.cos(angle) };
  });
};

const LAYERS = ['left-back', 'left-front', 'right-back', 'right-front'] as const;
const VIDEO_TOP = 130;
const moved = (points: Point[], dx: number, dy: number) => points.map(({ x, y }) => ({ x: x + dx, y: y + dy }));
const slide = [
  ...LAYERS.flatMap((name) => {
    const { x, y, width, height } = HAND_SPRITES[name];
    return boxed(`slide/${name}`, { x, y: y + VIDEO_TOP, w: width, h: height });
  }),
  ...moved(boxed('glove/slide', gloveOverlayBox('slide', DEFAULT_GLOVE_ALIGNMENT.slide)), 0, VIDEO_TOP),
];
const { x: lastX, y: lastY } = SQUEEZE_POSES.landscape.stage;
const last = [
  ...LAYERS.flatMap((name) => moved(boxed(`last/${name}`, handPlacement('landscape', name)), lastX, lastY)),
  ...moved(boxed('glove/landscape', gloveOverlayBox('landscape', DEFAULT_GLOVE_ALIGNMENT.landscape)), lastX, lastY),
];
const sidePicture = (grip: 'side' | 'corner', stack: number, pull: number, right = { x: 0, y: 0, rotation: 0 }): Point[] => {
  const at = rightHandAt(stack, pull);
  const cardTop = sidePose().y - SIDE_CARD.short / 2;
  return [
    ...turned('side/left', HAND_ART.left, leftHandAt(stack)),
    ...(['front', 'back'] as const).flatMap((layer) =>
      turned(`${grip}/${layer}`, HAND_ART[grip], { x: at.x + right.x, y: at.y + right.y }, right.rotation)),
    ...Array.from({ length: 73 }, (_, i) => ({ x: i * 10, y: cardTop })),
  ];
};
const pulls = [0, 0.1, 0.3, 0.55, 0.74];
const PICTURES: Record<HintKind, Point[]> = {
  slide,
  // 收攏時橫拉的手還在淡出
  last: [...last, ...slide],
  side: pulls.flatMap((pull) => sidePicture('side', STACK_RIGHT, pull)),
  // 一換咪法字就先變，右手還在換
  corner: pulls.flatMap((from) => Array.from({ length: CROSS.nudge / 20 + 1 }, (_, i) => {
    const { grip, stack, pull, right } = crossFrame(i * 20, from);
    return sidePicture(grip, stack, pull, right);
  }).flat()),
};
const TEXTS: Record<HintKind, string[]> = {
  slide: [`往右滑開\n點兩下換咪牌方式\n${FAST_OPEN}`, `繼續往右滑，看第三張\n點兩下換咪牌方式\n${FAST_OPEN}`, CORNER_HINT],
  last: [`往下拉，先看邊上花色\n點兩下換咪牌方式\n${FAST_OPEN}`],
  side: [sideHint('sides'), sideHint('first'), sideHint('second')],
  corner: [CORNER_HINT],
};

/** 手機的中文字型行高不一樣：桌機約 1.1 倍字級，Android 約 1.27，iPhone 約 1.4。 */
const FONTS = [1.1, 1.27, 1.4];
const measured = (text: string, font: number) => (size: number) => {
  const lines = text.split('\n');
  const ems = Math.max(...lines.map((line) => [...line].reduce((sum, char) => sum + (char === ' ' ? 0.3 : 1), 0)));
  return { width: ems * size + 52, height: lines.length * font * size + (lines.length - 1) * (HINT_LINE - font) * size + 20 };
};

/** 手機的寬、頁面看得到的高；最後兩個是工具列全部展開的矮畫面。 */
const SCREENS = [[412, 820], [412, 731], [390, 844], [390, 664], [375, 667], [360, 640], [375, 553], [360, 560]] as const;

describe('the box behind the hint', () => {
  for (const kind of ['slide', 'last', 'side', 'corner'] as const) {
    it.each(SCREENS)(`never lies on a hand or a card in the ${kind} squeeze on a %i x %i screen`, (width, height) => {
      const offset = (gameHeightFor(width, height) - 1280) / 2;
      for (const font of FONTS) {
        for (const text of TEXTS[kind]) {
          const measure = measured(text, font);
          const { size, x, y } = fitHint(kind, measure, offset);
          const box = measure(size);
          const [left, right, bottom] = [x - box.width / 2, x + box.width / 2, y + box.height / 2];
          expect(y - box.height / 2).toBeGreaterThanOrEqual(0);
          expect(left).toBeGreaterThanOrEqual(0);
          expect(right).toBeLessThanOrEqual(720);
          // 看得清楚：390 寬的手機上至少 18px
          expect((size * 390) / 720).toBeGreaterThanOrEqual(18);
          const over = PICTURES[kind].filter((point) => point.x > left - 8 && point.x < right + 8);
          expect(Math.min(...over.map((point) => point.y)) + offset - bottom, `${text} ${font}`).toBeGreaterThan(4);
        }
      }
    });
  }

  it('keeps the usual sizes when there is room, 28 px in the side squeeze on a 390 x 844 phone', () => {
    const offset = (gameHeightFor(390, 844) - 1280) / 2;
    const size = (kind: HintKind) => fitHint(kind, measured(TEXTS[kind][0]!, 1.27), offset).size;
    expect([size('slide'), size('last'), size('side'), size('corner')]).toEqual([44, 44, 52, 52]);
  });

  it('measured the gloves in the box they are drawn in', () => {
    const { w, h } = GLOVE_OVERLAY_BOXES.slide;
    expect(tops['glove/slide'].height / tops['glove/slide'].width).toBeCloseTo(h / w, 2);
  });
});
