/**
 * 人頭牌。座標系為人物框 1020×1632，依實拍的 J、Q、K 比例逐筆描繪，
 * 只畫上半身，再繞中心轉 180 度得到下半身。
 */
import type { Rank, Suit } from '../../rules/cards';
import {
  CARD_RED,
  GOLD,
  INK,
  NAVY,
  PALE_GOLD,
  PAPER,
  Pen,
  drawSuit,
  type Ctx,
} from './pen';

export const COURT_WIDTH = 1020;
export const COURT_HEIGHT = 1632;
const MIDDLE = COURT_HEIGHT / 2;

const RED = CARD_RED;
const BLUE = '#26388f';
const BLACK = '#231f20';

interface CourtColors {
  robe: string;
  accent: string;
  hair: string;
}

/** 實拍的 J♥、Q♠、K♣ 用原配色；其他花色換袍色與髮色，四張才分得出來。 */
export function courtColors(rank: Rank, suit: Suit): CourtColors {
  const original: Suit = rank === 11 ? 'h' : rank === 12 ? 's' : 'c';
  const sameColorPartner: Record<Suit, Suit> = { h: 'd', d: 'h', s: 'c', c: 's' };
  const goldHair = rank === 11;
  if (suit === original) {
    return { robe: RED, accent: BLUE, hair: goldHair ? PALE_GOLD : PAPER };
  }
  if (suit === sameColorPartner[original]) {
    return { robe: BLUE, accent: RED, hair: goldHair ? PALE_GOLD : PAPER };
  }
  if (suit === 'h' || suit === 's') {
    return { robe: RED, accent: BLUE, hair: goldHair ? PAPER : PALE_GOLD };
  }
  return { robe: BLUE, accent: RED, hair: goldHair ? PAPER : PALE_GOLD };
}

export function drawCourt(ctx: Ctx, rank: Rank, suit: Suit, suitColor: string): void {
  const pen = new Pen(ctx);
  const colors = courtColors(rank, suit);
  const figure = rank === 11 ? jack : rank === 12 ? queen : king;
  const layers = figure(pen, colors, suit);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, COURT_WIDTH, COURT_HEIGHT);
  ctx.clip();
  bothHalves(ctx, () => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, COURT_WIDTH, MIDDLE + 0.6);
    ctx.clip();
    layers.base();
    ctx.restore();
  });
  // 跨過中線的東西（袖子、腰帶、手）不裁切，上下兩份都完整畫。
  bothHalves(ctx, layers.over);
  bothHalves(ctx, () => {
    if (suit === 'd') {
      drawSuit(ctx, suit, 166, 205, 318, suitColor);
    } else if (suit === 'c') {
      drawSuit(ctx, suit, 192, 190, 310, suitColor);
    } else {
      drawSuit(ctx, suit, 168, suit === 'h' ? 211 : 221, suit === 'h' ? 314 : 328, suitColor);
    }
  });
  ctx.restore();

  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 9;
  ctx.lineJoin = 'miter';
  ctx.strokeRect(4, 4, COURT_WIDTH - 8, COURT_HEIGHT - 8);
}

function bothHalves(ctx: Ctx, draw: () => void): void {
  draw();
  ctx.save();
  ctx.translate(COURT_WIDTH, COURT_HEIGHT);
  ctx.rotate(Math.PI);
  draw();
  ctx.restore();
}

interface Layers {
  base: () => void;
  over: () => void;
}

/* ---------------------------------------------------------------- J */

function jack(pen: Pen, { robe, accent, hair }: CourtColors): Layers {
  const base = () => {
    // 右側斧柄與斧頭
    pen.shape(GOLD, 'M1016 74L942 106Q930 114 930 130V446L1016 500Z', 7, NAVY);
    pen.fill('#a81f45', 'M950 128L1016 92V500L950 452Z');
    for (let y = 100; y < 520; y += 17) {
      pen.line(NAVY, 4.5, `M950 ${y + 32}L1016 ${y}`);
    }
    pen.shape(PAPER, 'M862 78C806 140 806 250 862 314L853 222L826 196L853 168Z', 5, NAVY);
    pen.shape(PALE_GOLD, 'M862 78C870 132 900 165 929 168V224C896 226 870 266 862 314L853 222L822 196L853 168Z', 6, NAVY);
    [
      'M862 118H870', 'M860 135H880', 'M858 150H892', 'M856 166H912', 'M840 181H929', 'M828 196H929',
      'M840 210H929', 'M856 226H912', 'M858 242H892', 'M860 257H880', 'M862 274H872',
    ].forEach((d) => pen.line(NAVY, 5, d));

    // 帽子
    pen.shape(RED, 'M298 0L370 118Q545 96 724 142L822 0Z', 10, NAVY);
    pen.line(PAPER, 17, 'M345 8L379 71L446 63L431 8');
    pen.line(PAPER, 17, 'M480 8L492 61L588 65L600 8');
    pen.line(PAPER, 17, 'M656 8L640 76L712 87L758 8');
    pen.line(NAVY, 14, 'M368 117Q545 94 725 142');

    // 身體
    pen.shape(BLACK, 'M340 402L150 514L0 634V830H1020V506L842 398L740 380H392Z', 6);
    // 頭髮
    pen.shape(hair, 'M556 116C578 170 584 215 580 248C556 304 524 336 490 357H722C742 392 776 404 812 400C850 392 860 350 842 328C824 308 790 314 784 336C756 304 744 256 736 190L728 146Q640 122 556 116Z', 6);
    for (let i = 0; i < 7; i += 1) {
      const x = 574 + i * 16.500;
      const y = 120 + i * 2.6;
      pen.line(INK, 5.5, `M${x} ${y}C${x + 14} ${y + 90} ${x + 18} ${y + 165} ${x + 44} 356`);
    }
    pen.line(INK, 5.5, 'M690 138C704 230 706 316 754 362C780 386 822 390 836 368C848 344 826 322 806 332');
    pen.line(INK, 5.5, 'M706 142C718 230 722 308 766 350C788 372 812 374 822 358C828 344 814 338 804 346');
    pen.line(INK, 5.5, 'M720 146C730 226 738 298 778 336C784 350 794 358 806 354');
    pen.line(INK, 5.5, 'M674 134C688 230 692 316 726 358');
    ['M506 349L510 357', 'M520 341L528 357', 'M534 330L546 357', 'M548 316L564 357', 'M561 299L582 357', 'M573 276L602 357'].forEach(
      (d) => pen.line(INK, 5, d),
    );

    // 臉
    pen.fill(PAPER, 'M370 122L381 168L345 250L381 278L378 300L394 330L402 372C440 376 478 356 506 340C560 304 584 262 581 220C582 180 572 146 556 118Q460 106 370 122Z');
    pen.line(INK, 6, 'M371 122L381 168L345 250L381 278L378 300L394 330L402 372C440 376 478 356 506 340C548 312 570 286 577 252');
    pen.line(INK, 7, 'M544 242C532 262 544 275 560 273C574 271 582 256 582 236');
    pen.fill(NAVY, 'M388 142C430 138 470 150 494 182C466 163 430 153 390 154Z');
    pen.line(NAVY, 5, 'M398 172C430 160 464 168 490 194');
    pen.fill(NAVY, 'M394 169C406 184 404 196 396 208L426 216C450 200 474 200 488 206C466 184 432 170 394 169Z');
    pen.dot(PAPER, 438, 197, 15, 10);
    pen.dot(NAVY, 440, 197, 5, 8);
    pen.line(NAVY, 3.5, 'M422 214Q436 228 455 233');
    pen.line(NAVY, 10, 'M371 254C386 252 396 266 408 262');
    pen.line(NAVY, 5, 'M406 262C420 256 418 238 402 235');
    pen.line(NAVY, 9, 'M402 287C422 278 440 298 458 294');
    pen.line(NAVY, 5.5, 'M458 294C478 290 478 266 456 267');
    pen.fill(NAVY, 'M377 300L425 305L431 321L413 313L395 318L389 332Z');

    // 領子
    pen.shape(PAPER, 'M337 402C330 372 350 350 402 356V382L346 404Z', 6);
    pen.fill(NAVY, 'M352 388L368 374L376 380L390 372L404 378V388L352 400Z');
    pen.fill(BLACK, 'M362 368L400 356H744V448H396Z');
    pen.fill(GOLD, 'M408 371H738V385H400Z');
    pen.fill(GOLD, 'M400 434H706V446H408Z');
    [390, 487, 582, 678].forEach((x) => {
      pen.fill(GOLD, `M${x - 21} 390H${x + 21}V429H${x - 21}Z`);
      pen.dot(GOLD, x, 409, 12, 12, INK, 5);
    });
    [438, 534, 630, 722].forEach((x) => pen.dot(GOLD, x, 408, 11));
    // 胸口三角與紅飾帶
    pen.fill(accent, 'M406 450H708L505 712Z');
    pen.shape(robe, 'M726 386L758 392L534 712H498Z', 3);
    // 左襟
    pen.ribbon(GOLD, 11, 'M362 398C430 490 462 592 494 706');
    pen.line(GOLD, 13, 'M322 426C322 472 362 466 386 492C404 520 386 560 410 584C446 606 448 632 440 655C432 680 440 690 442 704');
    pen.dots(GOLD, [[347, 431], [364, 511], [416, 554], [418, 622], [460, 677]], 13);
    pen.ribbon(GOLD, 11, 'M284 440L398 652');
    [[270, 486], [317, 562], [357, 638]].forEach(([x, y]) =>
      pen.at(x!, y!, -30, 1, () => {
        pen.line(GOLD, 9, 'M-30 -26C-36 24 -22 34 0 34C22 34 34 22 32 -6');
        pen.line(GOLD, 7, 'M-10 -12C-12 10 -8 16 1 16C10 16 13 10 11 -14C8 -22 -6 -22 -10 -12Z');
      }),
    );
    pen.ribbon(GOLD, 10, 'M208 492C252 560 288 634 316 704');
    // 左下紅裡布與齒邊
    pen.shape(robe, 'M250 584C258 612 274 636 286 650C238 700 206 770 196 830H70C160 770 226 690 250 584Z', 5);
    [[284, 660], [270, 678], [254, 699], [239, 720], [225, 742], [214, 765], [207, 789], [203, 814]].forEach(([x, y]) =>
      pen.at(x!, y!, -55, 1, () => pen.fill(PALE_GOLD, 'M-8 6L0 -9L8 6Z')),
    );
    pen.line(GOLD, 14, 'M301 712C266 756 248 796 245 832');
    pen.line(GOLD, 14, 'M402 661C330 694 272 760 267 832');
    pen.fill(GOLD, 'M384 746C402 750 412 748 418 756V768C384 788 366 812 365 832H326C342 806 340 790 350 786C370 792 376 770 384 746Z');
    pen.line(INK, 4, 'M416 764C376 784 354 810 352 832');
    pen.line(GOLD, 9, 'M414 778C392 790 380 808 380 832');
    [[377, 728], [330, 780], [302, 846]].forEach(([x, y]) => trefoil(pen, x!, y!, 14, -40));
    // 右襟
    pen.line(GOLD, 14, 'M815 412C822 470 768 460 742 480C726 500 746 540 716 560C690 572 670 566 656 590C654 620 668 640 640 656C614 666 588 670 578 704');
    pen.dots(GOLD, [[776, 433], [769, 502], [696, 531], [693, 603], [623, 631]], 13);
    // 右袖紅底、金邊、齒邊
    pen.shape(robe, 'M806 502C862 545 934 660 944 760L940 830H824C838 730 818 620 766 552Z', 5);
    pen.ribbon(GOLD, 11, 'M815 494C882 556 930 650 948 752');
    [[763, 568], [779, 592], [791, 615], [801, 639], [809, 664], [814, 689], [818, 714], [819, 740], [819, 766], [817, 791], [812, 816]].forEach(
      ([x, y]) => pen.at(x!, y!, -90, 1, () => pen.fill(PALE_GOLD, 'M-9 7L0 -9L9 7Z')),
    );
    pen.line(GOLD, 13, 'M732 604C774 680 782 750 774 832');
    pen.line(GOLD, 13, 'M720 622C754 692 760 756 752 832');
    pen.line(GOLD, 9, 'M648 712C656 752 650 790 640 832');
    pen.fill(GOLD, 'M660 700L694 722C672 740 672 778 692 790C692 800 694 814 694 832H655C664 790 662 750 660 700Z');
    [[706, 720], [713, 786], [690, 852]].forEach(([x, y]) => trefoil(pen, x!, y!, 14, 90));
    pen.fill(GOLD, 'M680 676C684 652 692 640 706 636C716 644 712 658 704 676Z');
    // 右肩藍白條紋
    pen.shape(PAPER, 'M864 424L1020 512V738L968 760C950 690 896 566 812 486Z', 5, NAVY);
    [
      'M846 446L1012 546', 'M836 466L870 488', 'M826 480L872 510', 'M880 546L1012 628', 'M900 578L1012 652', 'M914 606L1012 676',
      'M926 634L1012 698', 'M938 664L1012 718', 'M948 694L1000 738',
    ].forEach((d) => pen.line(NAVY, 6, d));
    pen.line(NAVY, 17, 'M858 466C880 484 876 512 896 540');
    pen.line(NAVY, 17, 'M896 488C914 506 912 536 934 562');
    pen.line(NAVY, 17, 'M936 514C952 532 950 560 972 584');
    pen.line(NAVY, 17, 'M974 540C990 556 988 582 1012 604');
    pen.line(NAVY, 5, 'M868 498L1012 590');
  };

  const over = () => {
    // 左手與羽葉
    pen.fill(PAPER, 'M58 590C24 560 26 500 42 470C60 444 92 452 100 466C140 470 152 500 148 522C122 542 92 560 58 612Z');
    pen.line(INK, 5, 'M86 462C130 462 150 490 148 520M110 500C92 512 96 540 106 556M48 560C60 580 70 584 66 592');
    pen.dots(PAPER, [[66, 456], [45, 481], [39, 512], [34, 538]], 15, INK, 5);
    pen.dots(PAPER, [[65, 485], [62, 527], [52, 550], [74, 508]], 9, INK, 5);
    pen.shape(PAPER, 'M34 556L44 558L40 592L30 590Z', 5);
    pen.shape(PALE_GOLD, 'M84 462C80 430 112 394 162 392C198 391 222 386 236 370C236 406 214 430 190 434C150 438 112 434 92 464Z', 6);
    pen.fill(NAVY, 'M92 458C108 416 152 410 208 408C196 422 170 424 150 424C126 426 108 434 92 458Z');
    // 紅袖口
    pen.shape(robe, 'M0 636C60 600 96 560 140 532C130 640 80 720 0 774Z', 5);
    ['M0 638Q60 634 122 604', 'M0 640Q62 652 114 636', 'M0 644Q54 672 98 668', 'M4 650Q42 694 82 702', 'M4 660Q30 712 54 736'].forEach(
      (d) => pen.line(NAVY, 3.5, d),
    );
    // 左袖金色人字紋
    pen.shape(BLACK, 'M142 534L208 498L246 564C216 690 120 812 0 896V772C80 720 132 640 142 534Z', 4);
    pen.line(GOLD, 14, 'M156 552L206 548L222 604L140 618L176 650L186 700L100 704L128 734L132 784L52 766L64 800L58 852');
    [
      'M156 528C184 530 196 520 194 504', 'M216 528L192 552L230 584', 'M152 572C180 566 194 582 178 602L146 606', 'M214 630L176 642L196 684',
      'M128 652L156 690L114 684', 'M178 720L142 726L146 766', 'M72 738C86 762 104 768 110 750L96 716', 'M120 796L84 796L76 838', 'M22 776L42 798L14 816',
      'M12 838L44 858',
    ].forEach((d) => pen.line(GOLD, 8.5, d));
    pen.ribbon(GOLD, 9, 'M143 538C132 640 82 720 0 775');
    pen.ribbon(GOLD, 9, 'M244 564C216 690 120 812 0 896');
    // 腰扣
    pen.fill(NAVY, 'M418 704H646L588 784H418Z');
    pen.line(PAPER, 11, 'M426 712H638M426 777H584');
    [0, 62, 124].forEach((dx) => pen.line(PAPER, 11, `M${474 + dx} 714L${452 + dx} 756M${436 + dx} 756L${446 + dx} 734`));
    pen.fill(INK, 'M424 784H590V848H424Z');
    pen.fill(robe, 'M431 790H474V842H431ZM546 790H589V842H546Z');
    pen.fill(GOLD, 'M484 790H536V842H484Z');
  };
  return { base, over };
}

function trefoil(pen: Pen, x: number, y: number, r: number, degrees: number): void {
  pen.at(x, y, degrees, r / 14, () => {
    pen.dots(GOLD, [[0, -16], [-15, 6], [15, 6]], 13);
    pen.fill(GOLD, 'M-8 -8H8L6 28H-6Z');
  });
}

/* ---------------------------------------------------------------- Q */

function queen(pen: Pen, { robe, accent, hair }: CourtColors): Layers {
  const base = () => {
    // 右側藍頭巾
    pen.shape(accent, 'M812 116C850 210 872 320 868 440L770 440L760 340C800 310 812 250 812 116Z', 6);
    // 袍子
    pen.shape(robe, 'M868 432L1020 530V830H700L790 690Z', 6);
    pen.shape(robe, 'M384 396L296 478L330 830H820L770 690Z', 5);
    // 冠
    pen.shape(GOLD, 'M340 0C372 90 372 170 344 255Q400 268 452 296L624 0Z', 9, NAVY);
    pen.fill(RED, 'M582 0H626L454 290L424 272Z');
    pen.line(INK, 4.5, 'M395 226C430 228 446 206 440 178M440 170C474 166 480 134 466 112C500 108 516 90 508 58C536 50 540 30 546 6M395 226C406 240 404 256 406 270');
    [[428, 165], [495, 48]].forEach(([x, y], i) => {
      const petals: ReadonlyArray<readonly [number, number]> = i === 0 ? [[-28, -11], [16, -28], [-17, 27]] : [[-24, -14], [18, -30], [-16, 26]];
      petals.forEach(([dx, dy]) => pen.dot(BLACK, x! + dx, y! + dy, 18));
      pen.dot(PALE_GOLD, x!, y!, 10, 10, INK, 3);
    });
    // 臉與頭髮
    pen.fill(PAPER, 'M690 0H815V170C816 262 800 330 764 358C720 376 660 362 620 332C574 298 556 260 552 230Z');
    pen.fill(hair, 'M690 0H815V101C778 92 748 64 735 22C720 70 690 98 630 100Z');
    [
      'M735 24C722 70 690 96 636 98', 'M724 8C708 48 684 72 648 82', 'M712 8C700 36 684 56 658 65', 'M700 8C692 24 684 36 670 48',
      'M737 24C754 70 780 92 815 101', 'M754 8C764 42 784 66 815 80', 'M770 8C780 32 794 48 815 60', 'M786 8C794 22 804 32 815 40',
    ].forEach((d) => pen.line(INK, 5, d));
    pen.line(INK, 5, 'M815 8V170C816 262 800 330 764 358C720 376 660 362 620 332C574 298 562 262 556 236');
    // 頸後捲髮
    pen.shape(hair, 'M553 238C574 290 610 326 648 342L504 318L516 296Z', 5);
    ['M532 272L552 326', 'M546 254L576 330', 'M558 256L604 334', 'M578 288L624 338'].forEach((d) => pen.line(INK, 5, d));
    // 五官
    pen.fill(NAVY, 'M624 133C660 106 700 104 723 133C695 118 662 118 624 133Z');
    pen.fill(NAVY, 'M754 142C764 113 790 110 815 120V127C790 121 770 126 754 142Z');
    pen.line(NAVY, 4.5, 'M640 148Q666 131 692 143M758 141Q788 129 812 138');
    pen.fill(NAVY, 'M608 173C632 160 644 150 664 151L703 144L700 180C680 183 654 182 640 174Z');
    pen.dot(PAPER, 673, 166, 27, 9);
    pen.dot('#8f95c4', 672, 165, 11, 9, NAVY, 4);
    pen.dot(NAVY, 672, 163, 4.5);
    pen.fill(NAVY, 'M752 153H812V179C790 183 768 181 752 172Z');
    pen.dot(PAPER, 782, 166, 27, 9);
    pen.dot('#8f95c4', 781, 165, 11, 9, NAVY, 4);
    pen.dot(NAVY, 781, 163, 4.5);
    pen.line(NAVY, 4, 'M701 178Q693 198 670 206M754 180Q764 194 776 199');
    pen.line(NAVY, 5, 'M752 160C750 200 764 226 760 250Q752 262 740 270M702 237C688 250 692 268 710 266');
    pen.line(NAVY, 9, 'M708 265Q722 264 732 257');
    pen.fill(NAVY, 'M687 295Q726 302 765 293V307L742 306C720 309 700 308 686 316Z');
    pen.line(NAVY, 4.5, 'M704 317Q727 325 750 316M710 332Q728 318 748 331');
    // 黑披肩（V 字）
    pen.shape(BLACK, 'M622 0H692L556 234L504 318L476 394L744 640L818 414L868 440L792 700H718L380 398L450 298Z', 4);
    // 披肩金葉
    for (let i = 0; i < 12; i += 1) {
      leaf(pen, 446 + i * 23, 420 + i * 20.500, 1 + (i % 3) * 0.18, -8);
    }
    for (let i = 0; i < 9; i += 1) {
      leaf(pen, 830 - i * 6, 428 + i * 25, 1.05, 38);
    }
    // 金領
    pen.fill(BLACK, 'M476 394L744 644L820 410L640 360Z');
    pen.line(NAVY, 13, 'M506 322Q576 346 654 346');
    pen.shape(GOLD, 'M476 396C600 424 700 424 806 408L742 624Z', 5);
    pen.line(INK, 5, 'M550 428C640 444 706 442 770 436L728 586Z');
    pen.fill(INK, 'M610 460H746L719 558Z');
    ['M630 468L692 492L738 472', 'M650 488L696 510L734 494', 'M668 506L702 528L731 512', 'M686 524L708 544L727 530'].forEach((d) =>
      pen.line(PALE_GOLD, 7, d),
    );
    pen.shape(GOLD, 'M494 334C570 354 680 376 764 358L790 372L786 386L816 402C720 428 596 420 468 388L482 352Z', 5);
    pen.line(INK, 5, 'M484 353C600 386 720 384 792 374');
    [[522, 381, 9], [563, 390, 6], [603, 397, 4], [644, 400, 2], [683, 400, 0], [721, 398, -3], [760, 393, -7]].forEach(([x, y, r]) =>
      pen.at(x!, y!, r!, 1, () => pen.fill(INK, 'M-11 -9H11V9H-11Z')),
    );
    // 白色捲草
    pen.line(PAPER, 11, 'M370 466C334 456 344 420 368 420C396 420 400 460 405 500C410 560 440 596 482 590C522 580 560 586 576 612C598 642 590 690 622 716C652 726 690 700 702 722C714 746 694 758 676 746');
    pen.line(PAPER, 10, 'M426 474C426 520 480 504 500 530C512 560 502 584 484 590M452 552C450 524 480 520 494 526');
    pen.line(PAPER, 10, 'M546 620C514 630 524 660 556 661C588 656 586 636 582 624M622 684C624 660 660 654 666 690C662 706 654 714 640 720');
    pen.dots(PAPER, [[375, 496], [525, 558], [500, 612], [617, 642]], 10);
    pen.line(PAPER, 11, 'M900 462C842 500 858 540 870 572C890 612 862 650 880 686L906 696');
    pen.line(PAPER, 10, 'M868 548C882 556 902 540 897 528M848 592C866 600 876 590 878 580M846 626C826 644 840 672 876 662');
    // 金黑裙帶與藍裙
    pen.shape(accent, 'M392 704H436L500 772H300Z', 4);
    pen.fill(BLACK, 'M400 616H466L632 772H486L434 706H388Z');
    pen.line(GOLD, 11, 'M408 625H463L608 764M404 648H456L576 764M400 668H449L548 764M392 700H437L502 764');
    // 左側金紅鋸齒袍
    pen.shape(robe, 'M0 564L165 606L150 830H0Z', 5, NAVY);
    pen.fill(BLACK, 'M66 590L160 622L156 744L70 794Z');
    pen.shape(PALE_GOLD, 'M92 610L138 626L122 658Z', 3);
    pen.shape(PALE_GOLD, 'M90 686L120 670V706Z', 3);
    pen.shape(PALE_GOLD, 'M84 778L110 728L134 756Z', 3);
    pen.shape(GOLD, 'M20 570L82 594L106 658L74 682L104 716L66 792L14 806L62 712L30 682L72 650Z', 4);
    // 胸章
    pen.dot(GOLD, 752, 695, 42, 54, INK, 5);
    pen.dot(BLACK, 752, 695, 28, 40);
    pen.dot(PALE_GOLD, 752, 673, 9, 13);
    pen.dot(PALE_GOLD, 752, 717, 9, 13);
    pen.dots(PALE_GOLD, [[738, 697], [767, 693]], 8);
    // 權杖
    pen.shape(GOLD, 'M922 594Q944 580 966 594L956 772H932Z', 5);
    pen.line(INK, 5, 'M950 594L948 764');
    pen.shape(GOLD, 'M938 280H954L974 484C974 522 918 522 918 484Z', 5);
    pen.line(INK, 5, 'M946 350L960 470Q960 500 940 504');
    pen.dot(GOLD, 942, 550, 28, 28, INK, 5);
    pen.line(NAVY, 9, 'M950 534Q962 552 940 566');
    pen.shape(GOLD, 'M947 150L976 205L947 254L918 205Z', 6);
    pen.dot(RED, 946, 205, 14, 21);
    pen.dots(GOLD, [[920, 268], [968, 268]], 18, INK, 6);
  };

  const over = () => {
    // 腰帶
    pen.fill(PAPER, 'M280 766H800V784H280Z');
    pen.fill(BLACK, 'M250 786H770V847H250Z');
    pen.line(INK, 4, 'M280 766H800M280 785H790');
    // 藍袖
    pen.shape(accent, 'M298 476L152 566L112 596L150 640H240L358 546Z', 6);
    // 白底貂紋袖
    pen.shape(GOLD, 'M296 478C380 520 424 590 413 652C404 706 350 746 300 796L206 912L172 906L12 818L40 796L200 700L350 545Z', 6);
    pen.shape(PAPER, 'M354 545C404 594 402 652 355 700C300 746 240 812 176 894L44 804L146 756L250 636Z', 5);
    [[342, 588], [290, 636], [320, 680], [236, 754], [118, 798], [166, 850]].forEach(([x, y]) => ermine(pen, x!, y!, 42, 0.92));
    pen.dots('#b9b5ae', [[349, 568], [370, 587], [300, 612], [318, 632], [332, 653], [353, 671], [251, 728], [274, 748], [152, 790], [180, 810], [203, 830]], 5);
    // 手
    pen.ribbon(GOLD, 17, 'M146 628C112 672 112 720 136 752');
    pen.shape(PAPER, 'M150 640C180 618 232 624 250 646C262 664 260 690 254 702C250 722 228 736 214 751H146C128 712 130 670 150 640Z', 5);
    pen.line(INK, 5.5, 'M197 668L254 678M190 698L244 706M181 720L224 730');
    // 花與莖
    pen.ribbon(GOLD, 14, 'M110 546C116 596 174 584 200 624');
    pen.shape(GOLD, 'M124 592C152 590 178 602 184 630L160 622C140 616 130 606 124 592Z', 5);
    pen.shape(GOLD, 'M227 534C252 570 252 612 232 634C210 612 210 570 227 534Z', 5);
    pen.shape(RED, 'M52 430Q110 450 167 430Q150 486 160 542Q108 526 54 542Q68 486 52 430Z', 5);
    pen.dots(PALE_GOLD, [[108, 453], [73, 488], [143, 488], [108, 523]], 18, INK, 5);
    pen.shape(GOLD, 'M108 470L126 488L108 506L90 488Z', 4);
  };
  return { base, over };
}

function leaf(pen: Pen, x: number, y: number, scale: number, degrees: number): void {
  pen.at(x, y, degrees, scale, () =>
    pen.fill(PALE_GOLD, 'M-6 -16C6 -12 14 4 13 18C12 32 -6 34 -11 25C-10 17 2 14 1 4C1 -4 -4 -10 -6 -16Z'),
  );
}

function ermine(pen: Pen, x: number, y: number, degrees: number, scale: number): void {
  pen.at(x, y, degrees, scale, () =>
    pen.fill(NAVY, 'M0 -34C4 -14 12 6 22 20L9 17L0 32L-9 17L-22 20C-12 6 -4 -14 0 -34Z'),
  );
}

/* ---------------------------------------------------------------- K */

function king(pen: Pen, { robe, accent, hair }: CourtColors, suit: Suit): Layers {
  const pip = (x: number, y: number, height: number, degrees = 0) =>
    drawSuit(pen.ctx, suit, x, y, height, PAPER, degrees);

  const base = () => {
    // 袍身
    pen.shape(BLACK, 'M342 414L240 456L148 502L0 594V830H1020V664H892V452L818 410Z', 6);
    pen.fill(robe, 'M0 598L94 540V830H0Z');
    pen.line(NAVY, 5, 'M96 538V830');
    pen.fill(PAPER, 'M101 536L113 529V830H101Z');
    pen.shape(PAPER, 'M145 508L240 458C322 490 402 580 414 612V813H145Z', 5);
    [[241, 502], [172, 556], [308, 552], [375, 626], [174, 664], [376, 746]].forEach(([x, y]) => ermine(pen, x!, y!, 0, 0.92));
    pen.shape(robe, 'M416 616C442 680 466 750 470 830H416Z', 4);
    pip(58, 615, 60);
    pip(59, 716, 60);
    // 右側紅飾帶
    pen.shape(robe, 'M816 412L892 454C842 520 804 620 794 830H674C690 690 724 520 800 424Z', 5, NAVY);
    pen.ribbon(GOLD, 11, 'M892 478C834 560 800 660 796 830', NAVY);
    pip(812, 490, 78, 14);
    pen.dot('', 762, 605, 34, 34, PAPER, 9);
    pen.dot(PAPER, 762, 605, 19);
    pip(732, 732, 86);
    // 胸甲
    pen.shape(GOLD, 'M500 516L610 584L738 500L702 660L674 830H566L550 650Z', 5, NAVY);
    for (let i = 0; i < 6; i += 1) {
      pen.line(INK, 6, `M${514 + i * 9} ${540 + i * 38}L611 ${622 + i * 38}L${724 - i * 9} ${540 + i * 38}`);
    }
    pen.fill(BLACK, 'M452 440L506 520L611 588L738 500L776 440Z');
    [
      'M464 454L487 460L489 488Z', 'M499 470L528 486V520L501 504Z', 'M535 492L566 511V550L537 533Z', 'M573 518L606 540V580L575 560Z',
      'M613 542L644 522V559L613 580Z', 'M652 516L682 496V536L652 555Z', 'M690 489L720 470V510L690 530Z', 'M728 465L758 448L754 484L728 502Z',
    ].forEach((d) => pen.fill(GOLD, d));
    pen.shape(robe, 'M506 398C540 460 640 470 690 430L704 452L610 502L500 426Z', 4);
    // 黑襟白捲草
    pen.fill(PAPER, 'M372 470C368 488 392 498 412 497C402 508 374 508 362 490C362 480 366 474 372 470Z');
    pen.line(PAPER, 13, 'M424 546C426 530 446 534 446 552C444 576 402 578 398 540C398 500 460 494 484 530C506 566 490 620 484 690C484 740 508 756 526 744C542 728 526 710 512 724');
    pen.line(PAPER, 12, 'M460 588C440 596 442 624 480 622M488 664C510 672 522 666 520 650');
    pen.dot(PAPER, 463, 652, 13);
    // 王冠
    pen.shape(GOLD, 'M300 0L402 178Q570 164 746 184L848 0Z', 10, NAVY);
    pen.fill(BLACK, 'M366 90Q410 106 440 92L456 72L472 92Q510 106 556 92L573 68L590 92Q630 104 672 92L689 72L704 92Q740 104 792 84L758 138H392Z');
    [[453, 60], [572, 54], [690, 60]].forEach(([x, y]) => {
      pen.dots(BLACK, [[x!, y! - 15], [x! - 20, y! + 10], [x! + 20, y! + 10]], 15);
    });
    pen.dots(BLACK, [[380, 78], [364, 66], [778, 86], [794, 74]], 14);
    pen.line(PALE_GOLD, 12, 'M386 112C420 134 448 116 456 78C466 116 500 124 516 122C546 120 566 106 573 74C582 106 612 124 642 122C668 120 684 104 689 78C696 110 726 134 768 114');
    pen.fill(RED, 'M392 137Q570 128 762 140L750 163Q570 150 402 160Z');
    pen.fill(accent === RED ? NAVY : accent, 'M402 160Q570 150 750 163L742 186Q570 168 408 178Z');
    // 臉
    pen.fill(PAPER, 'M408 178Q570 166 634 178L660 400C650 450 600 464 560 450L510 398L460 456C390 460 340 440 340 400C342 362 372 356 414 352Z');
    // 右側頭髮
    pen.shape(hair, 'M628 178L742 186C746 250 752 310 762 358C808 338 838 366 824 410C812 436 780 440 752 448C724 466 690 452 678 430C640 350 640 250 628 178Z', 6);
    ['M650 180C656 262 658 340 690 396', 'M669 181C674 252 678 322 700 384', 'M688 182C692 252 698 318 720 378', 'M706 184C712 252 716 316 738 372', 'M724 185C730 250 736 308 752 364'].forEach(
      (d) => pen.line(INK, 5.5, d),
    );
    pen.line(INK, 5.5, 'M690 398C704 374 742 384 740 420C736 446 700 450 688 424C684 404 704 392 716 404C724 418 708 432 702 418');
    ['M732 374C764 386 768 424 746 450', 'M752 366C786 378 788 416 768 444', 'M770 358C806 370 808 410 788 438', 'M790 350C826 362 824 400 808 428'].forEach(
      (d) => pen.line(INK, 5, d),
    );
    pen.line(INK, 5.5, 'M628 178C640 250 638 320 652 392');
    // 左側捲髮
    pen.shape(hair, 'M412 214C396 236 376 216 368 240C370 262 394 266 414 250Z', 5);
    pen.shape(hair, 'M412 284C396 312 376 288 356 304C352 324 374 346 414 312Z', 5);
    pen.line(INK, 6, 'M408 178L413 250C412 300 424 330 428 366C428 390 414 408 398 420');
    // 鬍子
    pen.line(INK, 6, 'M424 352C376 354 336 372 340 412C348 438 392 442 416 418');
    pen.line(INK, 5, 'M404 398C402 370 362 372 358 398C358 422 392 420 390 398C382 386 370 392 374 402');
    pen.line(INK, 5, 'M384 362L396 380M398 356L410 372M412 354L420 364');
    pen.line(INK, 5, 'M352 436C380 458 420 440 430 420M446 384C446 412 432 440 402 454M462 394C460 424 448 444 434 456M478 397C476 428 464 444 456 456M495 397C492 422 484 440 476 450M511 394C508 418 500 434 494 440');
    pen.fill(PAPER, 'M514 396C540 452 596 474 640 456C672 440 668 398 640 396L650 380L620 348L540 380Z');
    pen.line(INK, 5.5, 'M514 396C540 452 596 474 640 456C672 440 668 398 640 396C612 398 610 432 634 434C648 430 646 412 634 414');
    ['M534 398C560 436 600 450 642 442', 'M550 396C570 424 596 436 620 436', 'M567 388C580 410 598 420 616 422', 'M582 380C594 398 606 406 620 408', 'M597 370C612 386 624 395 636 396', 'M608 355C624 375 640 384 650 390', 'M622 348L650 376'].forEach(
      (d) => pen.line(INK, 5, d),
    );
    // 五官
    pen.line(NAVY, 9, 'M416 196C440 183 470 186 486 206');
    pen.line(NAVY, 5.5, 'M486 206C496 250 478 286 484 308C490 320 504 316 511 334');
    pen.line(NAVY, 5, 'M418 215C444 202 472 212 488 226');
    pen.fill(NAVY, 'M414 232C440 212 472 222 490 240L482 268L472 254C450 262 430 260 416 250Z');
    pen.dot(PAPER, 450, 241, 29, 12);
    pen.dot('#8f95c4', 451, 239, 13, 12, NAVY, 4);
    pen.dot(NAVY, 451, 237, 6);
    pen.line(NAVY, 10, 'M537 201C562 187 600 191 628 202');
    pen.line(NAVY, 5, 'M542 226C566 206 602 212 628 226');
    pen.fill(NAVY, 'M533 228L554 232C582 212 612 226 636 242C612 256 576 266 554 250Z');
    pen.dot(PAPER, 586, 241, 30, 12);
    pen.dot('#8f95c4', 584, 239, 13, 12, NAVY, 4);
    pen.dot(NAVY, 584, 237, 6);
    pen.line(NAVY, 4, 'M550 256Q560 268 574 268');
    pen.line(NAVY, 10, 'M503 306C520 300 530 310 542 306');
    pen.line(NAVY, 5.5, 'M542 306C556 298 552 284 538 285');
    pen.line(NAVY, 13, 'M487 336C474 336 466 348 452 342');
    pen.line(NAVY, 6, 'M452 342C434 336 432 314 454 314');
    pen.line(NAVY, 13, 'M536 336C552 334 562 348 580 342');
    pen.line(NAVY, 6, 'M580 342C606 338 604 310 582 313');
    pen.fill(NAVY, 'M473 357H556V372H475Z');
    pen.line(NAVY, 4, 'M500 379Q516 385 534 380');
    // 劍
    pen.shape(PAPER, 'M896 178L936 148L974 174V664H898Z', 6);
    pen.line(INK, 6, 'M936 148V664');
    for (let y = 158; y < 650; y += 27) {
      pen.line(INK, 5, `M937 ${y}L974 ${y + 18}`);
    }
    pen.shape(robe, 'M964 700L1020 664V830H962Z', 5);
  };

  const over = () => {
    // 寶球
    pen.shape(BLACK, 'M230 656L208 604L248 600L270 572L292 600L332 604L308 656Z', 5);
    pen.line(PALE_GOLD, 7, 'M236 648L218 610L252 606L270 581L288 606L322 610L303 648');
    pen.dot(BLACK, 270, 745, 101, 100, NAVY, 5);
    [0, 13].forEach((d) => {
      pen.line(PALE_GOLD, 6, `M${234 + d} ${656 - d / 3}V${704 + d}L${182 - d / 3} ${712 + d}M${306 - d} ${656 - d / 3}V${704 + d}L${358 + d / 3} ${712 + d}`);
    });
    pen.dots(PALE_GOLD, [[270, 665], [270, 705], [192, 748], [230, 743], [270, 741], [309, 743], [347, 748]], 10);
    pen.line(GOLD, 13, 'M179 770Q270 752 361 770');
    [[205, 802, -26], [237, 808, -13], [270, 811, 0], [303, 808, 13], [335, 802, 26]].forEach(([x, y, r]) =>
      pen.at(x!, y!, -r!, 1, () => pen.shape(GOLD, 'M0 32C-9 14 -14 0 -13 -16C-8 -28 8 -28 13 -16C14 0 9 14 0 32Z', 3)),
    );
    // 藍白花
    pen.fill(NAVY, 'M412 776L466 830L412 884L358 830Z');
    pen.dots(PAPER, [[414, 793], [376, 830], [451, 830], [414, 867]], 20, NAVY, 6);
    pen.dot(PAPER, 414, 830, 21, 21, NAVY, 8);
    // 中央珠扣
    pen.dot(PAPER, 517, 784, 18);
    // 握劍的手
    pen.shape(PAPER, 'M936 696C888 700 872 760 890 816L916 816L914 770L930 728L962 712Z', 5);
    [[974, 712], [980, 740], [980, 768], [974, 794]].forEach(([x, y]) =>
      pen.at(x!, y!, -8, 1, () => pen.shape(PAPER, 'M-22 -12H14Q24 -10 24 0Q24 12 14 12H-22Q-28 0 -22 -12Z', 5)),
    );
    pen.dots(PAPER, [[944, 734], [950, 757], [948, 780], [954, 802]], 9, NAVY, 4);
    pen.shape(GOLD, 'M927 740C934 758 942 764 944 812H916C914 790 926 768 927 740Z', 5);
    pen.ribbon(GOLD, 17, 'M882 660C890 686 920 670 950 670C984 668 992 678 992 692', NAVY);
    pen.dot(GOLD, 938, 840, 27, 27, NAVY, 5);
    pen.line(PALE_GOLD, 6, 'M920 838Q922 856 940 858');
  };
  return { base, over };
}
