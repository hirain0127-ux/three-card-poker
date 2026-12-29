/** Q♥、Q♦、Q♣。Q♠ 依實拍，在 courts.ts。 */
import { GOLD, INK, NAVY, PALE_GOLD, PAPER, drawSuit, type Pen } from './pen';
import {
  BLACK, BLUE, RED, curl, ermine, faceThreeQuarter, facing, fist, lily, lock, motifs, panel, sash, tile, trefoil, trim,
  type Layers,
} from './courtParts';

/** 花莖與兩片葉，底端在 (0,0)，往上長。 */
function stem(pen: Pen, height: number): void {
  pen.ribbon(GOLD, 11, `M0 60C6 0 -8 ${-height * 0.5} 0 ${-height}`);
  pen.shape(PALE_GOLD, `M0 ${-height * 0.42}C-40 ${-height * 0.44} -56 ${-height * 0.62} -54 ${-height * 0.8}C-24 ${-height * 0.76} -4 ${-height * 0.62} 0 ${-height * 0.42}Z`, 5);
  pen.shape(PALE_GOLD, `M0 ${-height * 0.34}C36 ${-height * 0.36} 52 ${-height * 0.52} 52 ${-height * 0.7}C22 ${-height * 0.68} 4 ${-height * 0.54} 0 ${-height * 0.34}Z`, 5);
}

/** Q♥：朝左、白頭巾金冠，左手拿玫瑰。 */
export function queenOfHearts(pen: Pen): Layers {
  const skew = 110;
  const base = () => {
    // 藍披風
    panel(pen, BLUE, 'M400 410L230 470L0 590V1100H1020V540L880 446L760 400Z', () => {
      tile([0, 440, 1020, 940], 76, 58, (x, y) => drawSuit(pen.ctx, 'h', x, y, 34, PALE_GOLD));
    });
    // 紅袍身
    panel(pen, RED, 'M430 410C400 560 330 700 300 1000H860C850 740 780 560 730 404Z', () => {
      for (let i = 0; i < 6; i += 1) {
        const y = 500 + i * 78;
        [380, 760].forEach((x, side) =>
          facing(pen.ctx, x + (side ? i * 9 : -i * 10), y, side ? 1 : -1, () => {
            pen.line(PAPER, 9, 'M-34 20C-40 -20 0 -40 16 -14C24 8 -8 20 -10 0M16 -14C30 10 26 30 8 44');
            pen.dot(PAPER, 34, -8, 7);
          }),
        );
      }
    });
    // 胸前三角片
    panel(pen, PAPER, 'M452 420H716L640 760L588 900L536 760Z', () => {
      tile([440, 440, 740, 900], 62, 50, (x, y) => ermine(pen, x, y, 0, 0.6));
    });
    panel(pen, BLACK, 'M520 420H650L588 640Z', () => {
      ([[554, 448], [588, 448], [622, 448], [571, 484], [605, 484], [588, 522], [588, 562]] as const).forEach(([x, y]) =>
        drawSuit(pen.ctx, 'h', x, y, 28, GOLD),
      );
    });
    trim(pen, [446, 418, 480, 580, 540, 740, 590, 920], 46, BLACK, 13, motifs.pearl(pen, 8, PALE_GOLD));
    trim(pen, [722, 414, 692, 580, 640, 740, 590, 920], 46, BLACK, 13, motifs.pearl(pen, 8, PALE_GOLD));
    // 披風白毛邊
    const fur = (d: string) => {
      pen.line(INK, 62, d);
      pen.line(PAPER, 50, d);
    };
    fur('M412 424C380 560 330 680 262 760');
    fur('M746 412C800 560 850 720 866 960');
    ([[404, 480, 10], [380, 560, 14], [346, 640, 22], [772, 500, -14], [806, 590, -12], [832, 680, -8], [850, 776, -6], [860, 870, -4]] as const).forEach(
      ([x, y, r]) => ermine(pen, x, y, r, 0.72),
    );

    // 左手拿玫瑰
    pen.at(196, 612, -28, 1, () => {
      stem(pen, 170);
      pen.at(0, -196, 14, 1, () => {
        [0, 72, 144, 216, 288].forEach((a) => pen.at(0, 0, a, 1, () => pen.shape(RED, 'M-26 -20C-44 -48 -22 -66 0 -58C22 -66 44 -48 26 -20Z', 5)));
        pen.dot(PAPER, 0, 0, 26, 26, INK, 5);
        pen.line(RED, 6, 'M-10 6C-16 -10 6 -18 12 -4C14 10 -2 12 -4 2');
      });
    });
    panel(pen, GOLD, 'M262 560L330 610L268 742L190 716Z', () => pen.line(INK, 6, 'M246 580L316 636M230 604L302 662M214 632L290 690M200 662L276 718'));
    fist(pen, 186, 622, 24, -1, 0.8);

    // 頭巾
    pen.shape(PAPER, 'M456 60C420 180 418 300 372 420H800C742 300 740 180 706 60Z', 6);
    ['M436 130C416 230 420 320 396 414', 'M730 130C754 230 752 320 782 414'].forEach((d) => pen.line(INK, 4.5, d));
    // 頸
    pen.fill(PAPER, 'M530 340H650V430H530Z');
    pen.line(INK, 5, 'M534 370V416M642 370V416');
    // 頭髮、臉
    lock(pen, PALE_GOLD, [580, 70, 500, 80, 462, 180, 474, 330], [580, 110, 530, 130, 510, 220, 514, 340], 2);
    lock(pen, PALE_GOLD, [580, 70, 660, 80, 704, 180, 690, 340], [580, 110, 640, 130, 660, 220, 652, 350], 2);
    pen.at(584, 250, 0, 0.84, () => faceThreeQuarter(pen, { mouth: 'bow', outlineTop: 'temple' }));
    lock(pen, PALE_GOLD, [584, 88, 520, 92, 472, 150, 470, 300], [584, 138, 546, 146, 506, 190, 498, 312], 3);
    lock(pen, PALE_GOLD, [584, 88, 650, 92, 702, 150, 702, 304], [584, 138, 622, 146, 668, 190, 676, 316], 3);
    curl(pen, PALE_GOLD, 484, 342, 24, -1);
    curl(pen, PALE_GOLD, 684, 346, 26);
    // 項圈
    trim(pen, [440, 402, 520, 440, 650, 440, 740, 396], 44, RED, 11, motifs.pearl(pen, 8));
    // 金冠
    pen.shape(GOLD, 'M438 106L412 -10H748L724 106Q580 74 438 106Z', 8, NAVY);
    [470, 580, 690].forEach((x) => drawSuit(pen.ctx, 'h', x, 40, 58, RED));
    pen.dots(BLACK, [[524, 26], [524, 58], [636, 26], [636, 58]], 10);
    trim(pen, [434, 112, 520, 84, 640, 84, 728, 112], 36, BLUE, 12, motifs.pearl(pen, 7, PALE_GOLD));
  };
  return { base, skew, belt: () => sash(pen, skew, 80, GOLD, 18, (i) => (i % 2 ? pen.dot(BLUE, 0, 0, 9, 9, INK, 3) : pen.at(0, 0, 0, 1, () => drawSuit(pen.ctx, 'h', 0, 0, 34, RED)))) };
}

/** Q♦：朝右、黑頭紗與捲髮髻，左手拿雛菊。 */
export function queenOfDiamonds(pen: Pen): Layers {
  const skew = -130;
  const base = () => {
    // 袍身：黑底金菱格
    panel(pen, BLACK, 'M400 404L220 470L40 570L0 610V1100H1020V560L870 440L760 396Z', () => {
      tile([330, 440, 860, 1000], 80, 56, (x, y, row) => {
        pen.shape(row % 2 ? RED : BLACK, `M${x} ${y - 48}L${x + 34} ${y}L${x} ${y + 48}L${x - 34} ${y}Z`, 5, GOLD);
        if (row % 2 === 0) {
          pen.dot(PALE_GOLD, x, y, 8);
        }
      });
    });
    // 左大袖
    panel(pen, BLUE, 'M400 404L220 470L40 570L0 610V1100H230C240 900 330 740 420 560Z', () => {
      tile([20, 480, 400, 1000], 92, 66, (x, y) => lily(pen, x, y, 0.72, 18, PAPER));
    });
    // 右袖
    panel(pen, RED, 'M760 396L870 440L1020 560V760H846C790 640 744 540 722 430Z', () => {
      for (let i = 0; i < 9; i += 1) {
        pen.line(i % 2 ? PALE_GOLD : PAPER, 9, `M${720 + i * 40} ${380 + i * 24}Q${800 + i * 34} ${560 + i * 10} ${812 + i * 34} 790`);
      }
    });
    trim(pen, [400, 424, 412, 600, 300, 760, 256, 1000], 64, RED, 11, motifs.wave(pen, PALE_GOLD));
    trim(pen, [736, 420, 760, 540, 800, 640, 856, 790], 56, BLUE, 8, motifs.lozenge(pen, PALE_GOLD));
    // 白袖口、手、雛菊
    pen.at(120, 660, -8, 1, () => {
      stem(pen, 150);
      pen.at(0, -186, 0, 1, () => {
        for (let a = 0; a < 360; a += 45) {
          pen.at(0, 0, a, 1, () => pen.shape(a % 90 ? PAPER : PALE_GOLD, 'M-9 -16C-24 -44 -16 -64 0 -70C16 -64 24 -44 9 -16Z', 5));
        }
        pen.dot(RED, 0, 0, 20, 20, INK, 5);
        pen.dot(GOLD, 0, 0, 8);
      });
    });
    panel(pen, PAPER, 'M214 604L296 640L276 790L172 750Z', () => tile([170, 620, 300, 790], 48, 40, (x, y) => ermine(pen, x, y, 26, 0.5)));
    fist(pen, 122, 668, 14, -1, 0.82);

    // 頭紗
    panel(pen, BLACK, 'M450 60C404 170 414 300 356 414H800C748 300 756 170 712 60Z', () => {
      tile([360, 80, 800, 420], 44, 32, (x, y) => pen.dot(PALE_GOLD, x, y, 5));
    });
    pen.fill(PAPER, 'M526 340H650V430H526Z');
    pen.line(INK, 5, 'M530 366V420M646 366V420');
    // 捲髮髻
    facing(pen.ctx, 580, 0, -1, () => pen.at(0, 252, 0, 0.84, () => faceThreeQuarter(pen, { mouth: 'bow', outlineTop: 'temple' })));
    ([[486, 158, 27], [470, 212, 27], [472, 268, 26], [486, 320, 24]] as const).forEach(([x, y, r]) => curl(pen, PALE_GOLD, x, y, r, -1));
    ([[676, 158, 27], [692, 212, 27], [690, 268, 26], [676, 320, 24]] as const).forEach(([x, y, r]) => curl(pen, PALE_GOLD, x, y, r));
    lock(pen, PALE_GOLD, [580, 92, 540, 90, 500, 110, 478, 146], [580, 140, 548, 132, 524, 146, 506, 178], 3);
    lock(pen, PALE_GOLD, [580, 92, 620, 90, 662, 110, 684, 146], [580, 140, 612, 132, 638, 146, 654, 178], 3);
    // 白摺領
    for (let i = 0; i < 11; i += 1) {
      const t = i / 10;
      pen.at(424 + t * 312, 398 + Math.sin(t * Math.PI) * 34, 34 - t * 68, 1, () =>
        pen.shape(PAPER, 'M-15 -22H15L22 26Q0 42 -22 26Z', 5, NAVY),
      );
    }
    pen.at(580, 498, 0, 1, () => {
      pen.shape(GOLD, 'M0 -38L30 0L0 38L-30 0Z', 6);
      pen.shape(RED, 'M0 -18L14 0L0 18L-14 0Z', 4);
    });
    // 冠
    pen.shape(RED, 'M446 104L424 -10H738L716 104Q580 78 446 104Z', 8, NAVY);
    [478, 546, 614, 682].forEach((x) => pen.shape(GOLD, `M${x} -4L${x + 24} 38L${x} 80L${x - 24} 38Z`, 5));
    pen.dots(PAPER, [[478, 38], [546, 38], [614, 38], [682, 38]], 8);
    trim(pen, [440, 112, 520, 86, 640, 86, 722, 112], 36, BLACK, 11, motifs.ring(pen, PALE_GOLD));
  };
  return { base, skew, belt: () => sash(pen, skew, 88, RED, 20, motifs.lozenge(pen, PAPER)) };
}

/** Q♣：朝左、披肩長髮，花在右手。 */
export function queenOfClubs(pen: Pen): Layers {
  const skew = 170;
  const base = () => {
    // 袍身
    panel(pen, RED, 'M400 410L210 470L0 580V1100H1020V560L880 450L760 402Z', () => {
      for (let i = 0; i < 7; i += 1) {
        pen.line(GOLD, 9, `M${250 - i * 44} ${450 + i * 20}C${250 - i * 40} ${560 + i * 16} ${200 - i * 40} 660 ${190 - i * 44} 800`);
        pen.line(BLACK, 7, `M${272 - i * 44} ${444 + i * 20}C${272 - i * 40} ${554 + i * 16} ${222 - i * 40} 660 ${212 - i * 44} 800`);
      }
    });
    // 中央藍袍、三葉紋
    panel(pen, BLUE, 'M450 410C420 560 360 700 330 1000H800C790 760 760 560 716 404Z', () => {
      tile([320, 470, 820, 1000], 84, 64, (x, y) => trefoil(pen, x, y, 13, 0));
    });
    // 右黑披肩白捲草
    panel(pen, BLACK, 'M740 404L880 450L1020 560V1100H800C810 800 770 560 716 420Z', () => {
      pen.line(PAPER, 10, 'M782 470C836 470 838 530 800 528C782 520 794 500 808 508M816 560C870 540 896 600 852 616C828 616 834 590 850 592M826 660C800 690 830 730 858 706C864 688 844 684 842 698');
      pen.line(PAPER, 9, 'M880 480C920 500 930 540 910 560M836 770C880 760 900 800 870 830M900 850C940 860 950 900 930 930');
      pen.dots(PAPER, [[770, 510], [884, 540], [806, 610], [880, 650], [826, 750], [890, 780], [850, 880]], 8);
    });
    trim(pen, [584, 440, 588, 580, 578, 720, 566, 920], 50, RED, 10, motifs.lozenge(pen, PALE_GOLD));
    trim(pen, [428, 424, 410, 580, 350, 720, 300, 900], 58, BLACK, 10, motifs.ring(pen, PALE_GOLD));
    trim(pen, [728, 416, 772, 560, 806, 740, 806, 980], 58, GOLD, 12, (i) => pen.dot(i % 2 ? RED : BLUE, 0, 0, 11, 11, INK, 3));

    // 右手拿五瓣花
    pen.at(900, 640, 4, 1, () => {
      stem(pen, 210);
      pen.at(0, -244, 0, 1, () => {
        [0, 72, 144, 216, 288].forEach((a) => pen.at(0, 0, a, 1, () => pen.shape(BLUE, 'M0 -8C-34 -22 -34 -62 0 -70C34 -62 34 -22 0 -8Z', 5)));
        [36, 108, 180, 252, 324].forEach((a) => pen.at(0, 0, a, 1, () => pen.line(PALE_GOLD, 7, 'M0 -16V-36')));
        pen.dot(RED, 0, 0, 18, 18, INK, 5);
      });
    });
    panel(pen, PAPER, 'M1030 580L978 588L962 760L1030 780Z', () => tile([960, 600, 1030, 780], 40, 40, (x, y) => ermine(pen, x, y, 0, 0.5)));
    fist(pen, 900, 668, 4, -1, 0.82);

    // 長髮
    lock(pen, PALE_GOLD, [560, 60, 440, 90, 470, 300, 380, 470], [560, 100, 500, 160, 540, 340, 470, 520], 8);
    lock(pen, PALE_GOLD, [600, 60, 720, 90, 700, 300, 800, 460], [600, 100, 660, 160, 640, 340, 710, 510], 8);
    curl(pen, PALE_GOLD, 398, 476, 32, -1);
    curl(pen, PALE_GOLD, 786, 468, 32);
    // 頸與金領
    pen.fill(PAPER, 'M524 330H646L660 440L586 474L512 440Z');
    pen.line(INK, 5, 'M526 366L516 436M644 366L656 436');
    trim(pen, [506, 440, 540, 482, 632, 482, 666, 440], 40, BLUE, 7, motifs.pearl(pen, 8));
    pen.at(584, 250, 0, 0.84, () => faceThreeQuarter(pen, { mouth: 'bow', outlineTop: 'temple' }));
    lock(pen, PALE_GOLD, [584, 84, 490, 90, 462, 190, 452, 330], [584, 138, 540, 146, 504, 200, 498, 340], 3);
    lock(pen, PALE_GOLD, [584, 84, 680, 90, 708, 190, 722, 330], [584, 138, 630, 146, 666, 200, 676, 340], 3);
    // 小冠
    pen.shape(GOLD, 'M442 104L424 -10H744L720 104Q580 74 442 104Z', 8, NAVY);
    pen.fill(BLACK, 'M448 60Q478 74 494 44Q510 74 544 62Q572 62 582 34Q594 64 622 62Q654 72 668 44Q684 74 716 60L710 92Q580 66 452 92Z');
    ([[494, 26], [582, 16], [668, 26]] as const).forEach(([x, y]) => drawSuit(pen.ctx, 'c', x, y, 44, BLACK));
    trim(pen, [438, 110, 520, 82, 644, 82, 726, 110], 34, RED, 12, motifs.pearl(pen, 7));
  };
  return { base, skew, belt: () => sash(pen, skew, 84, BLACK, 16, motifs.wave(pen, PALE_GOLD)) };
}
