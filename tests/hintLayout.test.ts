import { describe, expect, it } from 'vitest';
import { GLOVE_OVERLAY_BOXES, gloveOverlayBox } from '../casino-integration/gloveThemes';
import { SQUEEZE_POSES, cardSize, handPlacement } from '../casino-integration/pokerOriginal/uth/ui/squeezeLayout';
import { DEFAULT_GLOVE_ALIGNMENT } from '../casino-integration/pokerOriginal/wholeHand';
import { SQUEEZE_TILT_DEG, gameHeightFor } from '../src/config/game';
import { CROSS, crossFrame } from '../src/ui/cornerMove';
import { HAND_SPRITES } from '../src/ui/hands';
import { HINT_LINE, fitHint, guideArea, hintX, type HintKind } from '../src/ui/hintLayout';
import { CORNER_HINT, LAST_HINT, SIDE_HINTS, SLIDE_HINTS } from '../src/ui/sideHint';
import { CORNER_STACK_RIGHT, HAND_ART, SIDE_CARD, STACK_RIGHT, leftHandAt, rightHandAt, sidePose } from '../src/ui/sideLayout';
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

/** 一張牌四邊上的點。 */
const card = (x: number, y: number, w: number, h: number, degrees: number): Point[] => {
  const angle = (degrees * Math.PI) / 180;
  return Array.from({ length: 41 }, (_, i) => i / 20 - 1).flatMap((t) => [[t, -1], [t, 1], [-1, t], [1, t]]).map(([a, b]) => {
    const [dx, dy] = [(a! * w) / 2, (b! * h) / 2];
    return { x: x + dx * Math.cos(angle) - dy * Math.sin(angle), y: y + dx * Math.sin(angle) + dy * Math.cos(angle) };
  });
};
const LAYERS = ['left-back', 'left-front', 'right-back', 'right-front'] as const;
const VIDEO_TOP = 130;
const moved = (points: Point[], dx: number, dy: number) => points.map(({ x, y }) => ({ x: x + dx, y: y + dy }));
const slide = [
  ...card(353, 455 + VIDEO_TOP, 472, 660.8, SQUEEZE_TILT_DEG),
  ...LAYERS.flatMap((name) => {
    const { x, y, width, height } = HAND_SPRITES[name];
    return boxed(`slide/${name}`, { x, y: y + VIDEO_TOP, w: width, h: height });
  }),
  ...moved(boxed('glove/slide', gloveOverlayBox('slide', DEFAULT_GLOVE_ALIGNMENT.slide)), 0, VIDEO_TOP),
];
const { x: lastX, y: lastY } = SQUEEZE_POSES.landscape.stage;
const last = [
  ...card(lastX, lastY, cardSize('landscape').w, cardSize('landscape').h, SQUEEZE_POSES.landscape.cardAngle),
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
const pulls = [0, 0.1, 0.19, 0.2, 0.3, 0.54, 0.55, 0.74];
/** 邊咪的字跟著拉了多少換，只跟那時候的手比。 */
const sideFrom = (from: number, to: number) => pulls.filter((pull) => pull >= from && pull < to).flatMap((pull) => sidePicture('side', STACK_RIGHT, pull));
const PICTURES: Record<HintKind, Point[]> = {
  slide,
  // 收攏時橫拉的手還在淡出
  last: [...last, ...slide],
  side: [],
  // 一換咪法字就先變，右手還在換
  corner: pulls.flatMap((from) => Array.from({ length: CROSS.nudge / 20 + 1 }, (_, i) => {
    const { grip, stack, pull, right } = crossFrame(i * 20, from);
    return sidePicture(grip, stack, pull, right);
  }).flat()),
};
/** 箭頭出現時的手和牌：剛進入、還沒拉。 */
const ENTRY: Record<HintKind, Point[]> = {
  slide,
  last,
  side: sidePicture('side', STACK_RIGHT, 0),
  corner: sidePicture('corner', CORNER_STACK_RIGHT, 0.02),
};
/** 同一組的字用同一個字級和上緣；shift 是換成這句時手已經往右移多遠。 */
const TEXTS: Record<HintKind, { text: string; shift: number; over: Point[] }[][]> = {
  slide: [SLIDE_HINTS.map((text) => ({ text, shift: 0, over: PICTURES.slide }))],
  last: [[{ text: LAST_HINT, shift: 0, over: PICTURES.last }]],
  side: [SIDE_HINTS.map(({ text, from }, i) => ({ text, shift: from * SIDE_CARD.length, over: sideFrom(from, SIDE_HINTS[i + 1]?.from ?? 1) }))],
  corner: [[{ text: CORNER_HINT, shift: 0, over: PICTURES.corner }]],
};

/** 手機的中文字型行高不一樣：桌機約 1.1 倍字級，Android 約 1.27，iPhone 約 1.4。 */
const FONTS = [1.1, 1.27, 1.4];
const ems = (line: string) => [...line].reduce((sum, char) => sum + (char === ' ' ? 0.3 : 1), 0);
const shown = (text: string) => text.split('\n');
const measured = (text: string, font: number, size: number) => ({
  width: Math.max(...shown(text).map(ems)) * size + 52,
  height: shown(text).length * font * size + (shown(text).length - 1) * (HINT_LINE - font) * size + 20,
});

/** 手機的寬、頁面看得到的高；最後兩個是工具列全部展開的矮畫面。 */
const SCREENS = [[412, 820], [412, 731], [390, 844], [390, 664], [375, 667], [360, 640], [375, 553], [360, 560]] as const;

describe('the box behind the hint', () => {
  for (const kind of ['slide', 'last', 'side', 'corner'] as const) {
    it.each(SCREENS)(`never lies on a hand or a card in the ${kind} squeeze on a %i x %i screen`, (width, height) => {
      const offset = (gameHeightFor(width, height) - 1280) / 2;
      for (const font of FONTS) {
        for (const group of TEXTS[kind]) {
          // 橫式往下咪跟往右咪共用字級和上緣，換咪法時字才不會跳
          const fitted = kind === 'last' ? TEXTS.slide[0]! : group;
          const { size, top } = fitHint(kind, (each) => fitted.map(({ text, shift }) => ({ ...measured(text, font, each), shift })), offset);
          // 看得清楚：390 寬的手機上至少 18px
          expect((size * 390) / 720).toBeGreaterThanOrEqual(18);
          for (const { text, over } of group) {
            const { width: w, height: h } = measured(text, font, size);
            const x = hintX(kind, w);
            const box = { left: x - w / 2, right: x + w / 2, top, bottom: top + h };
            expect(box.top).toBeGreaterThanOrEqual(0);
            expect(box.left).toBeGreaterThanOrEqual(0);
            expect(box.right).toBeLessThanOrEqual(720);
            const near = over.filter((point) => point.x > box.left - 8 && point.x < box.right + 8);
            expect(near.length).toBeGreaterThan(0);
            expect(Math.min(...near.map((point) => point.y)) + offset - box.bottom, `${text} ${font}`).toBeGreaterThan(4);
          }
          // 箭頭滑過的整個範圍：在框的下面，不碰手、不碰牌、不出畫面
          const { width: w, height: h } = measured(group[0]!.text, font, size);
          const area = guideArea(kind, { x: hintX(kind, w), top, height: h }, offset);
          const [long, thick] = [area.length + area.travel, area.thickness];
          const [aw, ah] = area.way === 'down' ? [thick, long] : [long, thick];
          expect(area.way).toBe(kind === 'last' ? 'down' : 'right');
          expect(thick, `${font}`).toBeGreaterThanOrEqual(32);
          expect(long).toBeGreaterThanOrEqual(120);
          expect(area.x - aw / 2).toBeGreaterThanOrEqual(0);
          expect(area.x + aw / 2).toBeLessThanOrEqual(720);
          expect(area.y - ah / 2).toBeGreaterThanOrEqual(top + h + 4);
          const under = ENTRY[kind].filter((point) => point.x > area.x - aw / 2 - 8 && point.x < area.x + aw / 2 + 8);
          expect(Math.min(...under.map((point) => point.y)) + offset - (area.y + ah / 2), `箭頭 ${font}`).toBeGreaterThan(4);
        }
      }
    });
  }

  it('keeps the usual sizes when there is room, 28 px in the side squeeze on a 390 x 844 phone', () => {
    const offset = (gameHeightFor(390, 844) - 1280) / 2;
    const size = (kind: HintKind) => fitHint(kind, (each) => TEXTS[kind][0]!.map(({ text, shift }) => ({ ...measured(text, 1.27, each), shift })), offset).size;
    expect([size('slide'), size('last'), size('side'), size('corner')]).toEqual([44, 44, 52, 52]);
  });

  it('measured the gloves in the box they are drawn in', () => {
    const { w, h } = GLOVE_OVERLAY_BOXES.slide;
    expect(tops['glove/slide'].height / tops['glove/slide'].width).toBeCloseTo(h / w, 2);
  });
});
