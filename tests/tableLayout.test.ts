import { describe, expect, it } from 'vitest';
import { gameHeightFor } from '../src/config/game';
import { SHARED_FOOTER, SHARED_SETTLE, buttonRow } from '../src/ui/sharedLayout';
import { SETTLE_PANEL_H } from '../src/ui/settlement';
import { tableLayout } from '../src/ui/tableLayout';

describe('game height', () => {
  it('fills a portrait phone and keeps the design ratio on wide screens', () => {
    expect(gameHeightFor(390, 844)).toBe(1558);
    expect(gameHeightFor(390, 664)).toBe(1226);
    expect(gameHeightFor(360, 1000)).toBe(1600);
    expect(gameHeightFor(1440, 900)).toBe(1280);
    expect(gameHeightFor(0, 0)).toBe(1280);
  });
});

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
    expect(l.prints.sixCardY - 76).toBeGreaterThan(l.jpCards.y + jpCardHalf);
    expect(l.prints.anteBonusY - 40).toBeGreaterThan(l.prints.sixCardY + 76);
    expect(l.prints.anteBonusY + 40).toBeLessThan(buttonTop);
    expect(l.prints.pairY + 58 * l.prints.pairScale).toBeLessThan(chipTop);
    expect(l.prints.pairY - 58 * l.prints.pairScale).toBeGreaterThan(l.playerBottom);
    // 結算面板在所有牌的下方、按鈕上方，彈出時多衝的那一點也碰不到
    expect(l.settleY - SETTLE_PANEL_H / 2).toBeCloseTo(l.jpCards.y + jpCardHalf + SHARED_SETTLE.belowCards);
    expect(l.settleY + SETTLE_PANEL_H / 2).toBeLessThan(buttonTop);
    const popHalf = (SETTLE_PANEL_H / 2) * 1.04;
    expect(l.settleY - popHalf).toBeGreaterThan(Math.max(l.playerBottom, l.jpCards.y + jpCardHalf));
    expect(l.settleY + popHalf).toBeLessThan(buttonTop);
    expect(l.jpCards.x + 82).toBeLessThanOrEqual(l.pair.x - l.radius + 3);
    expect(l.pair.x + l.radius).toBeLessThan(360 - l.radius);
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

describe('footer shared with the other table', () => {
  it('stacks the chips at the lower right with touch areas that do not overlap', () => {
    const { x, fromBottom, hitRadius } = SHARED_FOOTER.chips;
    expect([x, ...fromBottom]).toEqual([638, 396, 280, 164]);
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
