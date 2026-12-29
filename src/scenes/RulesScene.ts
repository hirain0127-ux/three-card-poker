import Phaser from 'phaser';
import {
  ANTE_BONUS_ODDS,
  JACKPOT_PAYTABLE,
  PAIR_PLUS_ODDS,
  SIX_CARD_BONUS_ODDS,
} from '../config/payouts';
import {
  FONT_FAMILY,
  JACKPOT_CONTRIBUTION,
  JACKPOT_SEED,
  JACKPOT_WAGER,
  MIN_BET,
  STARTING_BANKROLL,
  formatAmount,
} from '../config/game';
import { HAND3_NAME } from '../rules/hand3';
import { HAND5_NAME } from '../rules/hand5';
import { addButton } from '../ui/widgets';

export class RulesScene extends Phaser.Scene {
  constructor() {
    super('rules');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#0b3d2e');
    this.add.rectangle(360, 640, 720, 1280, 0x0b3d2e);

    this.add
      .text(360, 36, 'HB POKER CLUB', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#f4d27a',
      })
      .setOrigin(0.5);
    this.add
      .text(360, 68, '規則說明', {
        fontFamily: FONT_FAMILY,
        fontSize: '40px',
        color: '#f4d27a',
      })
      .setOrigin(0.5);

    const lines = [
      '玩家對莊家，使用虛擬籌碼，不涉及真錢。',
      `起始籌碼 ${formatAmount(STARTING_BANKROLL)}，可一鍵重置。`,
      `先選籌碼（100 / 500 / 1000），再點注區加碼。`,
      `每個有押的注區至少 ${formatAmount(MIN_BET)}，且須為 ${formatAmount(MIN_BET)} 的倍數。`,
      '可只下 Ante 或只下 Pair Plus，但至少要下一注。JP 與 6-Card Bonus 可選擇是否參加。',
      '6-Card Bonus 須先有 Ante 或 Pair Plus，最低 100。',
      '押注完成後按「開始」才發牌。結算後可用「重複下注」。',
      '',
      '流程：雙方各拿 3 張。有下 Ante 時，看牌後可跟注等額 Play 或棄牌。',
      '棄牌輸掉 Ante；Pair Plus 與 6-Card Bonus 仍結算；棄牌則 JP 不賠。',
      '棄牌時仍會翻開莊家牌，用來計算 6-Card Bonus。',
      '',
      '牌型大小：同花順 > 三條 > 順子 > 同花 > 一對 > 高牌。',
      'A 可組成 A-2-3 最小順，或 Q-K-A 最大順。',
      '莊家要 Q 高以上才合格。不合格：Ante 1 賠 1，Play 退回。',
      '合格後比牌：玩家贏則 Ante 與 Play 都 1 賠 1；輸則都輸；平手退回。',
      '',
      'Ante Bonus（有下 Play 就給，不管莊家輸贏）：',
      `同花順 ${ANTE_BONUS_ODDS.straightFlush}:1、三條 ${ANTE_BONUS_ODDS.threeOfAKind}:1、順子 ${ANTE_BONUS_ODDS.straight}:1`,
      '',
      'Pair Plus（只看玩家 3 張）：',
      `同花順 ${PAIR_PLUS_ODDS.straightFlush}:1、三條 ${PAIR_PLUS_ODDS.threeOfAKind}:1、順子 ${PAIR_PLUS_ODDS.straight}:1`,
      `同花 ${PAIR_PLUS_ODDS.flush}:1、一對 ${PAIR_PLUS_ODDS.pair}:1，其他輸。`,
      '',
      '6-Card Bonus：玩家 3 張加莊家 3 張，任選最好 5 張。三條以上才贏。',
      '與主遊戲輸贏、莊家合不合格、JP 公共牌都無關。',
      `皇家同花順 ${SIX_CARD_BONUS_ODDS.royalFlush}:1、同花順 ${SIX_CARD_BONUS_ODDS.straightFlush}:1、四條 ${SIX_CARD_BONUS_ODDS.fourOfAKind}:1`,
      `葫蘆 ${SIX_CARD_BONUS_ODDS.fullHouse}:1、同花 ${SIX_CARD_BONUS_ODDS.flush}:1、順子 ${SIX_CARD_BONUS_ODDS.straight}:1、三條 ${SIX_CARD_BONUS_ODDS.threeOfAKind}:1`,
      '',
      `JP 固定押 ${formatAmount(JACKPOT_WAGER)}，有押才參加。`,
      'JP 看玩家 3 張 + 莊家翻開的 2 張公共牌，共 5 張。',
      `彩池起始 ${formatAmount(JACKPOT_SEED)}，每注撥 ${formatAmount(JACKPOT_CONTRIBUTION)}。`,
      '皇家同花順拿 100% 彩池後重置；同花順拿 10% 並只扣該部分。',
      '其餘固定倍數由莊家支付，不扣彩池。for 1 含本金，押注不另退回。',
      ...JACKPOT_PAYTABLE.map((row) => {
        const name = HAND5_NAME[row.category];
        const pay = row.kind === 'percent' ? `${row.value}% 彩池` : `${row.value} for 1`;
        return `${name.zh}（${name.en}） ${pay}`;
      }),
      '',
      `三張牌型名稱：${Object.values(HAND3_NAME)
        .map((item) => `${item.zh} ${item.en}`)
        .join('、')}`,
    ];

    this.add
      .text(36, 100, lines.join('\n'), {
        fontFamily: FONT_FAMILY,
        fontSize: '17px',
        color: '#f7f1de',
        lineSpacing: 1,
        wordWrap: { width: 648 },
      })
      .setOrigin(0, 0);

    addButton(this, 360, 1232, 280, 64, '返回遊戲', 0x1f6b45, () => {
      this.scene.stop();
      this.scene.resume('game');
    });
  }
}
