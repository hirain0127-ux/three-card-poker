/** J♠、J♦、J♣。J♥ 依實拍，在 courts.ts。 */
import { GOLD, INK, NAVY, PALE_GOLD, PAPER, drawSuit, type Pen } from './pen';
import {
  BLACK, BLUE, RED, curl, faceProfile, faceThreeQuarter, facing, fist, lily, lock, motifs, moustache, panel, sash, tile, trefoil, trim,
  type Layers,
} from './courtParts';

/** J♠：側臉朝右、扁帽，手持纏繩短杖。 */
export function jackOfSpades(pen: Pen): Layers {
  const skew = 170;
  const base = () => {
    // 紅袍與藍條袖
    panel(pen, RED, 'M396 398L190 486L0 610V1100H1020V560L860 440L744 392Z', () => {
      tile([360, 420, 860, 1000], 86, 62, (x, y) => lily(pen, x, y, 0.62));
    });
    panel(pen, BLUE, 'M330 428L190 486L0 610V900H250C300 760 330 600 372 520Z', () => {
      for (let i = 0; i < 9; i += 1) {
        pen.line(PAPER, 9, `M${330 - i * 44} ${410 + i * 22}C${300 - i * 44} ${520 + i * 16} ${270 - i * 44} ${620 + i * 10} ${230 - i * 50} 840`);
        pen.line(GOLD, 6, `M${352 - i * 44} ${410 + i * 22}C${322 - i * 44} ${520 + i * 16} ${292 - i * 44} ${620 + i * 10} ${252 - i * 50} 840`);
      }
    });
    // 右肩黑袖金鋸齒
    panel(pen, BLACK, 'M800 408L860 440L1020 560V660H850C820 580 780 500 720 450Z', () => {
      for (let i = 0; i < 6; i += 1) {
        const y = 430 + i * 44;
        pen.line(GOLD, 9, `M700 ${y + 40}L748 ${y}L796 ${y + 40}L844 ${y}L892 ${y + 40}L940 ${y}L988 ${y + 40}L1036 ${y}`);
        pen.dots(PALE_GOLD, [[748, y + 26], [844, y + 26], [940, y + 26]], 6);
      }
    });
    trim(pen, [378, 420, 372, 540, 318, 660, 268, 800], 62, BLACK, 8, motifs.lozenge(pen));
    trim(pen, [742, 412, 800, 540, 826, 700, 812, 960], 62, BLUE, 11, motifs.pearl(pen, 10));
    // 前襟
    trim(pen, [560, 410, 566, 540, 560, 700, 548, 900], 74, BLACK, 9, motifs.wave(pen));

    // 纏繩短杖
    pen.shape(PAPER, 'M884 190H926V1000H884Z', 6);
    for (let y = 176; y < 1000; y += 40) {
      pen.shape(y % 80 ? RED : GOLD, `M884 ${y + 34}L926 ${y}V${y + 22}L884 ${y + 56}Z`, 4);
    }
    pen.shape(GOLD, 'M870 170H940L930 200H880Z', 5);
    pen.shape(GOLD, 'M905 44C924 84 958 98 958 130C958 160 924 168 914 146L922 172H888L896 146C886 168 852 160 852 130C852 98 886 84 905 44Z', 6);
    pen.line(INK, 5, 'M905 82V130M880 122Q884 136 896 134M930 122Q926 136 914 134');

    // 袖口與手
    panel(pen, GOLD, 'M1030 596L972 604L958 762L1030 776Z', () => pen.line(INK, 6, 'M988 590L976 780M1006 590L996 780'));
    fist(pen, 905, 684, 0, -1, 0.92);

    // 頭
    facing(pen.ctx, 580, 250, -1, () => {
      lock(pen, PALE_GOLD, [40, -124, 66, -30, 50, 50, -6, 128], [142, -124, 168, -20, 142, 80, 196, 142], 8);
      curl(pen, PALE_GOLD, 186, 122, 36);
      faceProfile(pen);
      lock(pen, PALE_GOLD, [44, -128, 70, -50, 60, 30, 34, 92], [96, -130, 124, -40, 112, 40, 104, 116], 3);
    });
    // 立領
    trim(pen, [392, 398, 480, 424, 640, 424, 752, 392], 58, BLACK, 9, motifs.ring(pen));
    // 扁帽
    pen.shape(BLUE, 'M420 92C330 60 340 -30 420 -40H760C850 -20 846 60 742 96Z', 8, NAVY);
    [[404, 34], [476, 40], [548, 42], [620, 42], [692, 40], [764, 34]].forEach(([x, y]) => {
      drawSuit(pen.ctx, 's', x!, y!, 52, PAPER);
    });
    trim(pen, [416, 112, 500, 86, 660, 86, 748, 116], 50, RED, 9, motifs.pearl(pen, 9, PALE_GOLD));
  };
  return { base, skew, belt: () => sash(pen, skew, 92, PAPER, 26, motifs.rope(pen, NAVY)) };
}

/** J♦：朝左的四分之三臉、高帽，右手舉彎刀，左手拿葉枝。 */
export function jackOfDiamonds(pen: Pen): Layers {
  const skew = -150;
  const base = () => {
    // 菱格緊身衣
    panel(pen, GOLD, 'M396 398L210 480L60 560L0 640V1100H1020V560L870 440L744 392Z', () => {
      tile([300, 420, 900, 1040], 92, 58, (x, y, row) => {
        pen.fill([RED, BLUE][row % 2]!, `M${x} ${y - 54}L${x + 42} ${y}L${x} ${y + 54}L${x - 42} ${y}Z`);
        pen.dot(PALE_GOLD, x, y, 9);
      });
    });
    // 左袖
    panel(pen, RED, 'M360 414L210 480L60 560L0 640V1100H250C262 900 330 760 400 600Z', () => {
      for (let i = 0; i < 9; i += 1) {
        const y = 480 + i * 62;
        pen.line(i % 2 ? PAPER : GOLD, 12, `M-10 ${y + 110}Q160 ${y + 90} 400 ${y - 70}`);
      }
      tile([20, 520, 380, 1000], 90, 62, (x, y) => drawSuit(pen.ctx, 'd', x, y, 34, PAPER));
    });
    // 右袖
    panel(pen, BLACK, 'M770 396L870 440L1020 560V760H800C776 640 760 520 730 440Z', () => {
      for (let i = 0; i < 8; i += 1) {
        pen.line(GOLD, 9, `M720 ${450 + i * 44}Q860 ${400 + i * 44} 1030 ${540 + i * 44}`);
      }
      tile([760, 440, 1020, 760], 70, 44, (x, y) => pen.dot(RED, x, y, 8));
    });
    trim(pen, [388, 416, 420, 580, 330, 760, 280, 980], 60, BLUE, 12, motifs.pearl(pen, 9));
    trim(pen, [742, 408, 744, 520, 770, 640, 796, 780], 60, BLACK, 8, motifs.lozenge(pen, PALE_GOLD));

    // 葉枝與左手
    pen.ribbon(GOLD, 12, 'M150 800C150 680 130 560 92 452');
    ([[104, 484, -62], [70, 500, 58], [120, 538, -60], [84, 556, 62], [134, 594, -58]] as const).forEach(([x, y, r], i) =>
      pen.at(x, y, i % 2 ? r - 100 : r + 100, 1, () => pen.shape(i % 2 ? PALE_GOLD : GOLD, 'M0 4C-26 -14 -24 -46 0 -72C24 -46 26 -14 0 4Z', 5)),
    );
    pen.at(90, 446, -14, 1, () => pen.shape(RED, 'M0 -60C26 -40 30 -10 0 10C-30 -10 -26 -40 0 -60Z', 5));
    panel(pen, PAPER, 'M250 640L206 720L268 830L352 766Z', () => pen.line(NAVY, 6, 'M236 668L316 790M222 694L292 810M262 652L336 776'));
    fist(pen, 146, 690, -4, -1, 0.9);

    // 彎刀
    pen.shape(PAPER, 'M880 520C846 380 866 200 962 66C954 220 942 380 930 520Z', 6);
    pen.line(INK, 5, 'M906 516C880 380 890 230 946 112');
    for (let i = 0; i < 9; i += 1) {
      pen.line(NAVY, 4.5, `M${898 - Math.sin(i / 3) * 4 + i * 3} ${470 - i * 38}L${933 + i * 2.2} ${452 - i * 38}`);
    }

    // 刀柄與右手
    pen.shape(GOLD, 'M892 500H922L930 690H890Z', 5);
    pen.dot(GOLD, 910, 700, 26, 26, INK, 6);
    panel(pen, PAPER, 'M1030 520L978 530L970 660L1030 676Z', () => pen.line(NAVY, 6, 'M994 520L988 670M1012 520L1006 676'));
    fist(pen, 906, 596, 0, -1, 0.88);
    pen.ribbon(GOLD, 18, 'M842 540C850 508 880 530 908 516C940 502 960 520 966 488');

    // 頭髮、臉
    lock(pen, PALE_GOLD, [462, 130, 438, 230, 446, 310, 404, 390], [500, 130, 480, 230, 492, 320, 480, 410], 4);
    lock(pen, PALE_GOLD, [650, 130, 680, 220, 676, 310, 660, 404], [716, 130, 752, 220, 736, 310, 788, 396], 6);
    curl(pen, PALE_GOLD, 414, 384, 30, -1);
    curl(pen, PALE_GOLD, 776, 384, 34);
    facing(pen.ctx, 580, 256, 1, () => faceThreeQuarter(pen, { mouth: 'small' }));
    lock(pen, PALE_GOLD, [676, 130, 700, 210, 706, 270, 690, 360], [720, 130, 742, 220, 742, 300, 736, 380], 3);
    trim(pen, [404, 412, 480, 440, 670, 440, 762, 402], 52, RED, 9, motifs.lozenge(pen, PAPER));

    // 高帽
    pen.shape(RED, 'M440 130L392 -20H786L722 130Z', 9, NAVY);
    [448, 532, 616, 700].forEach((x, i) => {
      pen.shape(i % 2 ? PALE_GOLD : PAPER, `M${x} 6L${x + 30} 48L${x} 90L${x - 30} 48Z`, 5, NAVY);
      pen.dot(BLUE, x, 48, 10);
    });
    trim(pen, [432, 132, 520, 106, 640, 106, 730, 134], 44, BLUE, 10, motifs.pearl(pen, 8, PALE_GOLD));
  };
  return { base, skew, belt: () => sash(pen, skew, 84, BLACK, 24, motifs.zigzag(pen, PALE_GOLD)) };
}

/** J♣：朝右的四分之三臉、羽飾圓帽，手持長箭。 */
export function jackOfClubs(pen: Pen): Layers {
  const skew = 60;
  const base = () => {
    // 藍袍
    panel(pen, BLUE, 'M396 398L190 480L0 600V1100H1020V556L860 440L744 392Z', () => {
      tile([20, 500, 1020, 900], 84, 62, (x, y) => drawSuit(pen.ctx, 'c', x, y, 44, PALE_GOLD));
    });
    // 左右披肩：紅底金鱗
    const scales = (box: readonly [number, number, number, number]) =>
      tile(box, 64, 34, (x, y) => {
        pen.shape(RED, `M${x - 32} ${y}A32 34 0 0 0 ${x + 32} ${y}Z`, 5, GOLD);
        pen.dot(PALE_GOLD, x, y + 14, 5);
      });
    panel(pen, RED, 'M396 398L190 480L30 580C120 590 210 640 268 716C330 640 380 540 420 440Z', () => scales([0, 380, 440, 720]));
    panel(pen, RED, 'M744 392L860 440L1010 548C930 566 850 620 800 700C760 620 730 530 716 440Z', () => scales([700, 380, 1020, 700]));
    trim(pen, [30, 584, 130, 596, 214, 646, 262, 722], 40, BLACK, 9, motifs.pearl(pen, 7, PALE_GOLD));
    trim(pen, [1010, 552, 920, 574, 850, 630, 804, 706], 40, BLACK, 9, motifs.pearl(pen, 7, PALE_GOLD));
    // 黑前襟與金排釦
    panel(pen, BLACK, 'M430 420H730L690 920H440Z', () => {
      for (let i = 0; i < 9; i += 1) {
        const y = 480 + i * 48;
        pen.line(GOLD, 11, `M440 ${y}C490 ${y - 26} 520 ${y + 20} 570 ${y}C620 ${y - 20} 650 ${y + 26} 716 ${y}`);
        pen.dot(PALE_GOLD, 570, y + 2, 15, 15, INK, 4);
        pen.dots(PALE_GOLD, [[478, y + 20], [656, y + 20]], 7);
      }
    });
    trim(pen, [428, 424, 446, 560, 452, 720, 440, 900], 44, RED, 11, motifs.pearl(pen, 8));
    trim(pen, [724, 420, 712, 560, 700, 720, 694, 900], 44, RED, 11, motifs.pearl(pen, 8));
    // 左前臂、左手插腰帶
    panel(pen, GOLD, 'M0 690L170 660L214 740L190 800L0 850Z', () => {
      for (let i = 0; i < 6; i += 1) {
        pen.line(INK, 6, `M${10 + i * 36} 670L${34 + i * 36} 760L${2 + i * 36} 850`);
      }
    });

    // 長箭
    pen.shape(GOLD, 'M894 150H916V900H894Z', 5);
    pen.shape(PAPER, 'M905 26L956 142L918 128V160H892V128L854 142Z', 6);
    pen.line(INK, 5, 'M905 50V126');
    for (let i = 0; i < 6; i += 1) {
      pen.shape(i % 2 ? RED : BLUE, `M894 ${234 + i * 32}L856 ${204 + i * 32}V${232 + i * 32}L894 ${262 + i * 32}Z`, 4);
      pen.shape(i % 2 ? RED : BLUE, `M916 ${234 + i * 32}L954 ${204 + i * 32}V${232 + i * 32}L916 ${262 + i * 32}Z`, 4);
    }

    // 右袖口與手
    panel(pen, PAPER, 'M1030 610L974 616L962 760L1030 776Z', () => pen.line(NAVY, 6, 'M990 600L978 780M1008 600L998 780'));
    fist(pen, 905, 690, 0, -1, 0.9);

    // 頭髮與臉（朝右）
    facing(pen.ctx, 575, 256, -1, () => {
      lock(pen, PALE_GOLD, [-140, -120, -168, -20, -150, 60, -190, 120], [-96, -120, -112, -20, -98, 70, -96, 150], 5);
      lock(pen, PALE_GOLD, [70, -120, 110, -20, 96, 60, 78, 150], [140, -120, 182, -20, 150, 60, 206, 122], 6);
      curl(pen, PALE_GOLD, -180, 112, 30, -1);
      curl(pen, PALE_GOLD, 194, 110, 36);
      faceThreeQuarter(pen, { mouth: 'stern', brow: 'heavy' });
      moustache(pen, 0.8);
      lock(pen, PALE_GOLD, [90, -124, 120, -40, 122, 20, 112, 90], [140, -124, 162, -30, 160, 40, 154, 110], 3);
    });
    // 白摺領
    for (let i = 0; i < 9; i += 1) {
      pen.shape(PAPER, `M${404 + i * 38} ${396 + Math.sin((i / 8) * Math.PI) * 18}h38l-6 44q-14 14 -26 0z`, 5);
    }

    // 圓帽、翻邊與羽毛
    pen.shape(RED, 'M430 100C420 20 470 -40 580 -40C700 -40 734 30 724 104Z', 8, NAVY);
    [470, 530, 590, 650, 704].forEach((x) => pen.line(GOLD, 8, `M${x} 90Q${x + (580 - x) * 0.25} 30 ${x + (580 - x) * 0.4} -10`));
    for (let i = 0; i < 7; i += 1) {
      pen.shape(BLACK, `M${418 + i * 46} 134V92Q${441 + i * 46} 58 ${464 + i * 46} 92V134Z`, 6, NAVY);
      trefoil(pen, 441 + i * 46, 106, 9, 0);
    }
    pen.shape(PALE_GOLD, 'M734 118C770 90 800 40 802 -10H856C856 60 806 118 740 134Z', 6, NAVY);
    pen.line(INK, 5, 'M744 124C790 96 826 46 830 0M770 104L800 104M790 82L826 76M804 58L842 46M766 100L770 76M786 74L784 46');
  };
  return { base, skew, belt: () => sash(pen, skew, 88, RED, 14, (i) => (i % 2 ? pen.dot(PALE_GOLD, 0, 0, 11, 11, INK, 4) : trefoil(pen, 0, 0, 11, 0))) };
}
