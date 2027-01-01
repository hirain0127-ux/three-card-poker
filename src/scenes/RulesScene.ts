import Phaser from 'phaser';
import {
  ANTE_BONUS_ODDS,
  JACKPOT_PAYTABLE,
  PAIR_PLUS_ODDS,
  SIX_CARD_BONUS_ODDS,
} from '../config/payouts';
import {
  FONT_FAMILY,
  GAME_HEIGHT,
  JACKPOT_CONTRIBUTION,
  JACKPOT_SEED,
  JACKPOT_WAGER,
  MIN_BET,
  formatAmount,
} from '../config/game';
import { HAND3_NAME } from '../rules/hand3';
import { HAND5_NAME } from '../rules/hand5';
import { RENDER_SCALE, fitCamera } from '../ui/hiDpi';
import { addButton, ensureButtonTextures } from '../ui/widgets';

export class RulesScene extends Phaser.Scene {
  private dragStartY = 0;
  private contentStartY = 0;
  private content?: Phaser.GameObjects.Container;
  private minY = 0;

  constructor() {
    super('rules');
  }

  create(): void {
    fitCamera(this);
    ensureButtonTextures(this);
    this.cameras.main.setBackgroundColor('#06261c');
    this.add.rectangle(360, GAME_HEIGHT / 2, 720, GAME_HEIGHT, 0x0d3b28);
    this.add.rectangle(360, 56, 720, 112, 0x2a1b10);

    this.add
      .text(360, 36, 'HB POKER CLUB', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: '#f4e4b3',
      })
      .setOrigin(0.5);
    this.add
      .text(360, 68, '規則說明', {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        color: '#f4e4b3',
      })
      .setOrigin(0.5);

    // 返回鍵跟牌桌下排一起上移 88 單位預留系統導覽安全距離
    // （2026-12-31），不然 21:9 手機上會被導覽列壓住回不去。
    this.add.rectangle(360, GAME_HEIGHT - 136, 720, 96, 0x0d3b28).setDepth(5);
    addButton(this, 360, GAME_HEIGHT - 136, 220, 60, '返回遊戲', () => {
      this.scene.stop();
      this.scene.resume('game');
    }, 'close').container.setDepth(6);

    const lines = [
      '玩家對莊家，使用虛擬籌碼，不涉及真錢。',
      '測試版：起始 200,000，低於 10,000 自動補 300,000。',
      '先選籌碼（100 / 500 / 1000），再點注區加碼。',
      `每個有押的注區至少 ${formatAmount(MIN_BET)}，且須為 ${formatAmount(MIN_BET)} 的倍數。`,
      '可只下 Ante 或只下 Pair Plus，但至少要下一注。JP 與 6-Card Bonus 可選擇是否參加。',
      '6-Card Bonus 須先有 Ante 或 Pair Plus，最低 100。',
      '押注完成後按「開始」才發牌。結算後可用「重複下注」。',
      '點開的牌可再點一次放大查看牌面。',
      '三張牌蓋著發，發完自動拿起來咪牌看第一張，往右慢慢滑開。',
      '點兩下換最後一張的咪法：往右咪 → 往下咪 → 邊咪 → 咪角 → 開牌。',
      '邊咪：往右慢慢拉，先看兩邊幾個花色，再看中間有沒有。咪角：往右拉，只看角上的數字。',
      '快速往右、左、下滑，或按「全部打開」，直接開牌。',
      '',
      '手勢（在牌桌空白處，單擊不會觸發決定）：',
      '下注時：往上滑＝重複下注，點兩下＝開始。',
      '決定時：往上滑＝棄牌。',
      '派彩後：點一下＝收回籌碼，往上滑＝收回並重複下注。',
      '',
      '流程：雙方各拿 3 張。有下 Ante 時，看牌後可跟注等額 Play 或棄牌。',
      '棄牌輸掉 Ante；Pair Plus 與 6-Card Bonus 仍結算；棄牌則 JP 不賠。',
      '跟注後莊家的牌會浮起放大，從右到左一張一張翻開再放回。',
      'JP CARDS 也用同樣方式翻開。',
      '棄牌時莊家與 JP 的牌直接同時翻開，用來計算 6-Card Bonus。',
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
      '與主遊戲輸贏、莊家合不合格、JP CARDS 都無關。',
      `皇家同花順 ${SIX_CARD_BONUS_ODDS.royalFlush}:1、同花順 ${SIX_CARD_BONUS_ODDS.straightFlush}:1、四條 ${SIX_CARD_BONUS_ODDS.fourOfAKind}:1`,
      `葫蘆 ${SIX_CARD_BONUS_ODDS.fullHouse}:1、同花 ${SIX_CARD_BONUS_ODDS.flush}:1、順子 ${SIX_CARD_BONUS_ODDS.straight}:1、三條 ${SIX_CARD_BONUS_ODDS.threeOfAKind}:1`,
      '',
      `JP 固定押 ${formatAmount(JACKPOT_WAGER)}，有押才參加。`,
      '只有這局有押 JP 才發 2 張 JP CARDS，放在 JP 注區旁。沒押就不發、不顯示。',
      'JP 看玩家 3 張 + JP CARDS 2 張，共 5 張。',
      `彩池起始 ${formatAmount(JACKPOT_SEED)}，每注把整筆 ${formatAmount(JACKPOT_CONTRIBUTION)} 撥進彩池。`,
      '下注時 JP 感應器是暗的。按開始後莊家收走 JP 籌碼，感應器亮紅燈，彩池才增加。',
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

    this.content = this.add.container(0, 120);
    const body = this.add.text(28, 0, lines.join('\n'), {
      fontFamily: FONT_FAMILY,
      fontSize: '22px',
      color: '#f7f1de',
      lineSpacing: 6,
      wordWrap: { width: 664, useAdvancedWrap: true },
    });
    this.content.add(body);
    this.minY = Math.min(120, GAME_HEIGHT - 120 - body.height);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.dragStartY = pointer.y;
      this.contentStartY = this.content?.y ?? 120;
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || !this.content) {
        return;
      }
      const next = Phaser.Math.Clamp(this.contentStartY + (pointer.y - this.dragStartY) / RENDER_SCALE, this.minY, 120);
      this.content.y = next;
    });
  }
}
