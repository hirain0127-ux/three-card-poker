/** K♠、K♥、K♦。K♣ 依實拍，在 courts.ts。 */
import { GOLD, INK, NAVY, PALE_GOLD, PAPER, drawSuit, type Pen } from './pen';
import {
  BLACK, BLUE, RED, curl, ermine, faceProfile, faceThreeQuarter, facing, fist, lily, lock, motifs, moustache, openHand, panel, sash,
  tile, trim, type Layers,
} from './courtParts';

/** K♠：朝右、長直鬍，直握闊劍。 */
export function kingOfSpades(pen: Pen): Layers {
  const skew = 150;
  const base = () => {
    // 藍袍
    panel(pen, BLUE, 'M380 404L190 474L0 580V1100H1020V570L880 446L770 398Z', () => {
      tile([0, 470, 1020, 1000], 88, 64, (x, y) => drawSuit(pen.ctx, 's', x, y, 46, PALE_GOLD));
    });
    // 黑金胸甲
    panel(pen, BLACK, 'M430 420H730L700 960H440Z', () => {
      for (let i = 0; i < 12; i += 1) {
        pen.line(i % 3 === 2 ? RED : GOLD, 14, `M420 ${450 + i * 46}L580 ${530 + i * 46}L740 ${450 + i * 46}`);
      }
    });
    // 白貂披肩
    const cape = 'M430 400L300 430C200 470 90 530 10 588C90 620 160 680 200 740C300 660 390 560 446 440Z';
    panel(pen, PAPER, cape, () => tile([40, 450, 450, 740], 76, 48, (x, y) => ermine(pen, x, y, 30, 0.8)));
    panel(pen, PAPER, 'M730 400L850 430C930 470 990 540 1012 580C940 610 880 670 850 750C780 660 734 560 712 440Z', () =>
      tile([720, 440, 1020, 760], 76, 48, (x, y) => ermine(pen, x, y, -26, 0.8)),
    );
    trim(pen, [428, 430, 456, 600, 456, 760, 432, 960], 54, RED, 12, motifs.pearl(pen, 9, PALE_GOLD));
    trim(pen, [728, 430, 706, 600, 706, 760, 716, 960], 54, RED, 12, motifs.pearl(pen, 9, PALE_GOLD));

    // 闊劍
    pen.shape(PAPER, 'M874 116L912 44L950 116V610H874Z', 6);
    pen.line(NAVY, 6, 'M900 130V600M924 130V600');
    pen.line(INK, 4.5, 'M912 60V110');
    for (let y = 150; y < 600; y += 26) {
      pen.line(NAVY, 4.5, `M900 ${y}L924 ${y + 14}`);
    }
    pen.shape(GOLD, 'M890 630H934V800H890Z', 5);
    pen.shape(GOLD, 'M826 596C860 616 960 616 1000 596V636C960 650 860 650 826 636Z', 6);
    pen.dots(GOLD, [[826, 616], [1000, 616]], 20, INK, 5);
    pen.dot(RED, 912, 624, 13, 13, INK, 4);
    pen.dot(GOLD, 912, 812, 28, 28, INK, 6);
    panel(pen, RED, 'M1030 640L984 650L968 790L1030 810Z', () => pen.line(GOLD, 8, 'M1000 640L984 800M1020 640L1006 810'));
    fist(pen, 912, 716, 0, -1, 0.9);

    // 頭髮、臉、長鬍（朝右）
    facing(pen.ctx, 580, 250, -1, () => {
      lock(pen, PAPER, [-130, -110, -168, -20, -140, 70, -196, 130], [-90, -110, -116, -10, -90, 80, -110, 160], 5);
      lock(pen, PAPER, [80, -110, 120, -10, 90, 80, 100, 160], [140, -110, 180, -20, 150, 70, 204, 130], 6);
      curl(pen, PAPER, -190, 124, 32, -1);
      curl(pen, PAPER, 196, 124, 36);
      faceThreeQuarter(pen, { mouth: 'stern', brow: 'heavy' });
      // 長鬍左右兩綹
      lock(pen, PAPER, [-8, 128, -20, 170, -20, 230, -44, 296], [-122, 20, -124, 110, -110, 190, -44, 296], 7);
      lock(pen, PAPER, [-8, 128, 10, 170, 14, 230, 38, 300], [130, 10, 132, 110, 110, 200, 38, 300], 8);
      moustache(pen, 1.1);
      pen.line(NAVY, 5, 'M-28 118Q-8 126 14 117');
    });
    // 王冠
    pen.shape(GOLD, 'M438 124L372 -10H800L728 124Q580 96 438 124Z', 9, NAVY);
    pen.fill(RED, 'M424 74L396 10H484L502 66ZM528 62L514 8H648L634 62ZM662 66L684 10H772L742 74Z');
    ([[446, 38], [580, 34], [720, 38]] as const).forEach(([x, y]) => drawSuit(pen.ctx, 's', x, y, 48, PAPER));
    trim(pen, [430, 126, 520, 98, 646, 98, 734, 126], 44, BLUE, 11, motifs.ring(pen, PALE_GOLD));
  };
  return { base, skew, belt: () => sash(pen, skew, 90, RED, 15, () => drawSuit(pen.ctx, 's', 0, 0, 38, PALE_GOLD, 0)) };
}

/** K♥：朝左、捲鬍無髭，劍舉在腦後。 */
export function kingOfHearts(pen: Pen): Layers {
  const skew = -110;
  const base = () => {
    // 腦後的劍
    pen.at(890, 420, -56, 1, () => {
      pen.shape(PAPER, 'M-30 -40V-450H30V-40Z', 6);
      pen.line(NAVY, 5, 'M0 -40V-450');
      for (let y = -444; y < -50; y += 26) {
        pen.line(INK, 4.5, `M0 ${y}L30 ${y + 16}`);
      }
    });

    // 紅袍
    panel(pen, RED, 'M380 404L190 474L0 580V1100H1020V590L880 456L770 398Z', () => {
      tile([0, 470, 1020, 1000], 92, 66, (x, y, row) => {
        if (row % 2) {
          pen.dot('', x, y, 20, 20, PALE_GOLD, 6);
          pen.dot(PALE_GOLD, x, y, 8);
        } else {
          drawSuit(pen.ctx, 'h', x, y, 42, PAPER);
        }
      });
    });
    // 左黑袖金橫帶
    panel(pen, BLACK, 'M300 432L190 474L0 580V1100H190C200 900 250 720 330 560Z', () => {
      for (let i = 0; i < 10; i += 1) {
        const y = 520 + i * 56;
        pen.line(GOLD, 12, `M-10 ${y + 80}Q150 ${y + 40} 340 ${y - 60}`);
        pen.dots(PALE_GOLD, [[50, y + 94], [120, y + 72], [190, y + 42], [256, y + 8]], 8);
      }
    });
    // 胸前藍底菱格
    panel(pen, BLUE, 'M440 420H724L680 1000H450Z', () => {
      for (let i = -6; i < 16; i += 1) {
        pen.line(GOLD, 7, `M${400 + i * 52} 400L${700 + i * 52} 1000M${760 - i * 52} 400L${460 - i * 52} 1000`);
      }
      tile([436, 440, 740, 1000], 52, 52, (x, y) => pen.dot(PAPER, x, y, 7));
    });
    // 白毛領
    const fur = (d: string) => {
      pen.ctx.save();
      pen.ctx.lineCap = 'butt';
      pen.line(INK, 72, d);
      pen.line(PAPER, 60, d);
      pen.ctx.restore();
    };
    fur('M420 402C444 560 430 760 396 980');
    fur('M744 402C730 540 716 660 712 800');
    ([[432, 520, 0], [434, 610, 2], [428, 700, 6], [418, 790, 8], [406, 880, 8], [732, 510, 6], [722, 600, 4], [714, 690, 0]] as const).forEach(([x, y, r]) =>
      ermine(pen, x, y, r, 0.86),
    );

    trim(pen, [382, 404, 500, 440, 660, 440, 776, 402], 40, BLACK, 12, motifs.pearl(pen, 7, PALE_GOLD));

    // 右臂上舉握劍
    panel(pen, BLUE, 'M770 430L880 470L990 560L930 690C850 700 790 640 760 560Z', () => {
      for (let i = 0; i < 7; i += 1) {
        pen.line(i % 2 ? GOLD : PAPER, 9, `M${750 + i * 40} ${420 + i * 10}Q${800 + i * 30} ${560} ${780 + i * 40} 720`);
      }
    });
    pen.at(890, 420, -56, 1, () => {
      pen.shape(GOLD, 'M-14 -30H14V74H-14Z', 5);
      pen.shape(GOLD, 'M-76 -62C-40 -48 40 -48 76 -62V-30C40 -18 -40 -18 -76 -30Z', 6);
      pen.dots(GOLD, [[-76, -46], [76, -46]], 16, INK, 5);
      pen.dot(GOLD, 0, 88, 22, 22, INK, 5);
    });
    panel(pen, GOLD, 'M826 492L934 532L910 590L800 552Z', () => pen.line(INK, 6, 'M846 486L820 566M872 494L846 574M898 504L872 586M922 512L898 594'));
    fist(pen, 890, 432, -56, 1, 0.84);

    // 捲髮、臉
    ([[446, 300, 30], [432, 348, 32], [446, 252, 26], [456, 206, 24]] as const).forEach(([x, y, r]) => curl(pen, PAPER, x, y, r, -1));
    ([[722, 206, 26], [734, 254, 28], [736, 304, 32], [748, 354, 36]] as const).forEach(([x, y, r]) => curl(pen, PAPER, x, y, r));
    pen.at(582, 252, 0, 1, () => faceThreeQuarter(pen, { mouth: 'stern', brow: 'heavy' }));
    lock(pen, PAPER, [676, 130, 706, 190, 704, 260, 700, 330], [716, 130, 744, 190, 734, 260, 728, 330], 3);
    // 一圈捲鬍
    ([[470, 330, 24], [488, 370, 25], [520, 402, 27], [664, 384, 28], [692, 346, 26], [624, 412, 28]] as const).forEach(([x, y, r], i) =>
      curl(pen, PAPER, x, y, r, i < 3 ? -1 : 1),
    );
    curl(pen, PAPER, 572, 420, 30);
    // 王冠
    pen.shape(GOLD, 'M438 126L376 -10H796L724 126Q580 98 438 126Z', 9, NAVY);
    [440, 510, 580, 650, 720].forEach((x, i) => lily(pen, x, 44 - (i % 2) * 6, 0.86, 0, i % 2 ? RED : BLACK));
    trim(pen, [430, 128, 520, 100, 646, 100, 732, 128], 44, RED, 11, motifs.lozenge(pen, PALE_GOLD));
  };
  return { base, skew, belt: () => sash(pen, skew, 86, PAPER, 17, (i) => (i % 2 ? pen.dot(NAVY, 0, 0, 8) : drawSuit(pen.ctx, 'h', 0, 0, 36, RED))) };
}

/** K♦：側臉朝左、長鬍，身後立斧，伸出一隻手。 */
export function kingOfDiamonds(pen: Pen): Layers {
  const skew = -150;
  const base = () => {
    // 斧
    pen.shape(GOLD, 'M892 60H920V800H892Z', 5);
    pen.shape(PALE_GOLD, 'M906 6L926 60H886Z', 5);
    pen.shape(PAPER, 'M920 128C950 130 976 100 992 66C1016 130 1016 230 992 296C976 260 950 232 920 234Z', 6, NAVY);
    pen.shape(PAPER, 'M892 128C866 128 846 108 832 84C820 140 820 220 832 278C846 252 866 234 892 234Z', 6, NAVY);
    ['M936 146H1002', 'M936 164H1006', 'M936 182H1008', 'M936 200H1006', 'M936 218H1002', 'M826 146H876', 'M822 164H876', 'M821 182H876', 'M822 200H876', 'M826 218H876'].forEach((d) =>
      pen.line(NAVY, 5, d),
    );
    pen.shape(RED, 'M884 120H928V242H884Z', 5);
    pen.dots(PALE_GOLD, [[906, 146], [906, 181], [906, 216]], 9);

    // 黑袍身、金菱紋
    panel(pen, BLACK, 'M390 404L200 480L0 600V1100H1020V570L880 446L780 398Z', () => {
      tile([360, 440, 900, 1000], 88, 62, (x, y) => {
        drawSuit(pen.ctx, 'd', x, y, 56, GOLD);
        drawSuit(pen.ctx, 'd', x, y, 24, RED);
      });
    });
    // 右袖：紅底金鱗
    panel(pen, RED, 'M780 398L880 446L1020 570V760H870C800 660 760 540 744 430Z', () => {
      tile([740, 420, 1030, 760], 66, 36, (x, y) => {
        pen.shape(RED, `M${x - 33} ${y}A33 36 0 0 0 ${x + 33} ${y}Z`, 6, PALE_GOLD);
        pen.dot(PAPER, x, y + 14, 5);
      });
    });
    // 左大袖：藍底白條，袖口外翻
    panel(pen, BLUE, 'M390 404L200 480L60 560L40 700L230 990H340C330 860 380 700 440 560Z', () => {
      for (let i = 0; i < 10; i += 1) {
        pen.line(i % 2 ? PALE_GOLD : PAPER, 10, `M${430 - i * 34} ${390 + i * 14}C${400 - i * 30} ${560 + i * 12} ${340 - i * 24} 700 ${330 - i * 14} 1000`);
      }
    });
    trim(pen, [410, 424, 436, 600, 380, 760, 336, 1000], 60, RED, 12, motifs.lozenge(pen, PAPER));
    trim(pen, [764, 416, 776, 540, 820, 660, 880, 790], 56, BLUE, 8, motifs.ring(pen, PALE_GOLD));
    panel(pen, PAPER, 'M26 742L214 676L262 772L250 860L60 960L-10 900Z', () => tile([0, 700, 260, 960], 72, 48, (x, y) => ermine(pen, x, y, -20, 0.74)));
    trim(pen, [18, 756, 90, 726, 150, 704, 222, 676], 36, RED, 8, motifs.pearl(pen, 7, PALE_GOLD));
    openHand(pen, 104, 596, -6, -1, 0.96);

    // 頭髮、側臉、鬍
    lock(pen, PAPER, [628, 130, 660, 230, 650, 320, 612, 410], [736, 130, 768, 230, 742, 330, 812, 396], 9);
    curl(pen, PAPER, 804, 390, 36);
    pen.at(586, 252, 0, 1, () => {
      faceProfile(pen);
      lock(pen, PAPER, [-66, 84, -96, 130, -104, 180, -76, 236], [110, -10, 100, 90, 60, 190, -76, 236], 9);
      pen.line(INK, 5, 'M-60 88C-40 104 -10 96 8 74');
      lock(pen, PAPER, [-78, 42, -50, 34, -20, 44, 6, 76], [-80, 62, -50, 58, -30, 74, 6, 76], 2, 4);
      lock(pen, PAPER, [44, -128, 70, -60, 66, 10, 60, 60], [90, -130, 118, -60, 112, 0, 104, 70], 3);
    });
    // 王冠
    pen.shape(GOLD, 'M438 126L380 -10H800L730 126Q580 98 438 126Z', 9, NAVY);
    pen.fill(BLUE, 'M410 60L382 -6H800L758 60Q580 30 410 60Z');
    [440, 510, 582, 654, 726].forEach((x) => {
      drawSuit(pen.ctx, 'd', x, 28, 60, PALE_GOLD);
      drawSuit(pen.ctx, 'd', x, 28, 26, RED);
    });
    pen.line(NAVY, 6, 'M412 62Q580 32 756 62');
    trim(pen, [430, 126, 520, 98, 646, 98, 738, 126], 46, BLACK, 10, motifs.pearl(pen, 9, PALE_GOLD));
  };
  return { base, skew, belt: () => sash(pen, skew, 90, BLUE, 22, motifs.zigzag(pen, PALE_GOLD)) };
}
