import { describe, expect, it, vi } from 'vitest';
import { gameHeightFor } from '../src/config/game';
import { SHARED_BALANCE, SHARED_FOOTER, SHARED_SETTLE, buttonRow } from '../src/ui/sharedLayout';
import { tableLayout } from '../src/ui/tableLayout';

vi.mock('phaser', () => ({ default: {} }));
const { balanceRow } = await import('../src/ui/balance');

/** 另一桌仍在用的結算面板高度。 */
const SETTLE_PANEL_H = SHARED_SETTLE.rules[1] + 18;

describe('game height', () => {
  it('fills a portrait phone and keeps the design ratio on wide screens', () => {
    expect(gameHeightFor(390, 844)).toBe(1558);
    expect(gameHeightFor(390, 664)).toBe(1226);
    expect(gameHeightFor(360, 1000)).toBe(1600);
    expect(gameHeightFor(1440, 900)).toBe(1280);
    expect(gameHeightFor(0, 0)).toBe(1280);
  });
});

/**
 * 決策者 2027-01-01 17:39：版面刻意如此。矮舞台上賠率小字可以伸進旁邊多少：
 * 6 Card 進 JP 牌、Pair Plus 進玩家的牌、Ante Bonus 進籌碼框。沒列的高度照舊一點都不能碰。
 */
const PRINT_OVERLAP: Record<number, { sixCard: number; pair: number; anteBonus: number }> = {
  1200: { sixCard: 24, pair: 58, anteBonus: 9 },
  1226: { sixCard: 24, pair: 58, anteBonus: 9 },
  1280: { sixCard: 24, pair: 58, anteBonus: 9 },
  1385: { sixCard: 24, pair: 57, anteBonus: 9 },
  1440: { sixCard: 7, pair: 20, anteBonus: 0 },
};
const printOverlap = (height: number) => PRINT_OVERLAP[height] ?? { sixCard: 0, pair: 0, anteBonus: 0 };

describe('table layout', () => {
  it.each([1200, 1226, 1280, 1385, 1440, 1558, 1600])('has no overlap at height %i', (height) => {
    const l = tableLayout(height);
    const jpCardHalf = (l.cardHeight * l.jpCards.scale) / 2;
    expect(l.rowLeft).toBeGreaterThanOrEqual(18);
    expect(l.dealerY + l.cardHeight / 2).toBeLessThan(l.playerLabelY - 40);
    expect(l.playerLabelY + 10).toBeLessThan(l.playerY - l.cardHeight / 2);
    expect(l.jpY - l.radius).toBeGreaterThan(l.playerBottom);
    const { chips, buttons } = SHARED_FOOTER;
    const buttonTop = height - buttons.fromBottom - buttons.h / 2;
    const chipLeft = chips.x - chips.hitRadius;
    const chipTop = height - chips.fromBottom[0] - chips.glow.radius;
    expect(l.play.y + l.play.box / 2).toBeLessThan(buttonTop);
    expect(height - chips.fromBottom[2] + chips.hitRadius).toBeLessThan(buttonTop);
    expect(360 + l.play.box / 2).toBeLessThan(chipLeft);
    expect(l.sixCard.x + l.radius).toBeLessThan(chipLeft);
    expect(chipTop).toBeGreaterThan(l.playerBottom);
    // 賠率字：左邊兩段夾在 JP 牌與按鈕之間，右邊在籌碼上方
    // 決策者 2027-01-01 17:39：版面刻意如此
    expect(l.prints.sixCardY - 76).toBeGreaterThan(l.jpCards.y + jpCardHalf - printOverlap(height).sixCard);
    expect(l.prints.anteBonusY - 40).toBeGreaterThan(l.prints.sixCardY + 76);
    expect(l.prints.anteBonusY + 40).toBeLessThan(buttonTop);
    expect(l.prints.pairY + 58 * l.prints.pairScale).toBeLessThan(chipTop);
    // 決策者 2027-01-01 17:39：版面刻意如此
    expect(l.prints.pairY - 58 * l.prints.pairScale).toBeGreaterThan(l.playerBottom - printOverlap(height).pair);
    expect(l.jpCards.x + 82).toBeLessThanOrEqual(l.pair.x - l.radius + 3);
    expect(l.pair.x + l.radius).toBeLessThan(360 - l.radius);
  });

  it.each([1200, 1226, 1280, 1385, 1440, 1558, 1600])('keeps the balance clear of everything around it at height %i', (height) => {
    const l = tableLayout(height);
    const { chips, buttons } = SHARED_FOOTER;
    const b = SHARED_BALANCE;
    const top = height - b.fromBottom - b.h / 2 - b.strokeWidth / 2;
    const bottom = height - b.fromBottom + b.h / 2 + b.strokeWidth / 2;
    const right = b.x + b.w / 2 + b.strokeWidth / 2;
    expect(b.x - b.w / 2).toBeGreaterThan(18);
    expect(bottom).toBeLessThan(height - buttons.fromBottom - buttons.h / 2);
    expect(right).toBeLessThan(chips.x - chips.hitRadius);
    // 注區：Play 框最靠近，其餘都在它上面
    expect(right).toBeLessThan(360 - l.play.box / 2);
    expect(l.pair.y + l.radius).toBeLessThan(top);
    expect(l.playerBottom).toBeLessThan(top);
    expect(l.jpCards.y + (l.cardHeight * l.jpCards.scale) / 2).toBeLessThan(top);
    // 決策者 2027-01-01 17:39：版面刻意如此
    expect(l.prints.anteBonusY + 40).toBeLessThan(top + printOverlap(height).anteBonus);
    // 咪牌的「全部打開」中心 530、寬 220
    expect(right).toBeLessThan(530 - 110);
  });

  it('shows larger cards than before on common phones', () => {
    expect(tableLayout(1226).cardHeight).toBeGreaterThan(190);
    expect(tableLayout(1558).cardHeight).toBeGreaterThan(300);
  });

  // 放牌區大小與位置已定案，改下方時不能動到
  it.each([
    [1200, 207, 249.5, 528.5, 632, 712, 0.514],
    [1280, 247, 269.5, 588.5, 712, 792, 0.4308],
    [1440, 306, 303, 681, 834, 918, 0.3477],
    [1600, 306, 335, 713, 866, 983, 0.3477],
  ])('keeps the card areas where they were at height %i', (height, card, dealer, player, bottom, jp, jpScale) => {
    const l = tableLayout(height);
    expect([l.cardHeight, l.dealerY, l.playerY, l.playerBottom, l.jpCards.x, l.jpCards.y]).toEqual([card, dealer, player, bottom, 98, jp]);
    expect(l.jpCards.scale).toBeCloseTo(jpScale, 3);
  });
});

describe('settlement panel shared with the other table', () => {
  it('holds the enlarged result and total inside the panel, apart from each other', () => {
    const { pop, verdict, caption, holdMs } = SHARED_SETTLE;
    expect(holdMs).toBe(1200);
    const verdictY = SETTLE_PANEL_H * pop.verdictY;
    const captionY = SETTLE_PANEL_H * pop.captionY;
    const verdictHalf = (verdict.fontSize * pop.scale) / 2;
    expect(verdictY - verdictHalf).toBeGreaterThan(0);
    expect(verdictY + verdictHalf).toBeLessThan(captionY - caption.fontSize / 2);
    expect(captionY + caption.fontSize / 2).toBeLessThan(SETTLE_PANEL_H);
  });
});

describe('balance shared with the other table', () => {
  // 兩個遊戲的測試都寫死同一組數字，只改一邊就會紅
  it('uses the agreed place, size and colours', () => {
    expect(SHARED_BALANCE).toEqual({
      x: 143, fromBottom: 208, w: 214, h: 44, radius: 12, fill: 0x07211a, fillAlpha: 0.95, stroke: 0xd4b15a,
      strokeWidth: 2, label: '籌碼', labelSize: 20, amountSize: 36, gap: 8, color: '#ffe082', maxTextW: 198,
    });
  });

  it.each([[80, 90], [80, 137], [80, 260]])('centres label %i and amount %i inside the frame', (label, amount) => {
    const row = balanceRow(label, amount);
    const left = row.labelX - (label / 2) * row.scale;
    const right = row.amountX + (amount / 2) * row.scale;
    expect(left).toBeCloseTo(-right);
    expect(right - left).toBeLessThanOrEqual(SHARED_BALANCE.maxTextW + 1e-9);
    expect(row.amountX - (amount / 2) * row.scale - (row.labelX + (label / 2) * row.scale)).toBeCloseTo(SHARED_BALANCE.gap * row.scale);
  });
});

describe('footer shared with the other table', () => {
  it('stacks the chips at the lower right with touch areas that do not overlap', () => {
    const { x, fromBottom, hitRadius } = SHARED_FOOTER.chips;
    expect([x, ...fromBottom]).toEqual([638, 484, 368, 252]);
    expect(fromBottom[0] - fromBottom[1]).toBeGreaterThanOrEqual(hitRadius * 2);
    expect(fromBottom[1] - fromBottom[2]).toBeGreaterThanOrEqual(hitRadius * 2);
    expect(x + SHARED_FOOTER.chips.glow.radius).toBeLessThan(700);
  });

  it('centres every row of buttons', () => {
    expect(buttonRow(3)).toEqual([162, 360, 558]);
    expect(buttonRow(2)).toEqual([261, 459]);
    expect(buttonRow(1)).toEqual([360]);
  });
});
