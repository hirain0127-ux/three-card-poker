import { describe, expect, it } from 'vitest';
import { gameHeightFor } from '../src/config/game';
import { SELECTED_CHIP_SCALE, tableLayout } from '../src/ui/tableLayout';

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
    expect(l.play.y + l.play.box / 2).toBeLessThanOrEqual(l.chipY - (l.chipSize * SELECTED_CHIP_SCALE) / 2 + 1);
    expect(l.pair.y + l.radius).toBeLessThan(l.settle.top);
    expect(l.jpCards.y + jpCardHalf).toBeLessThan(l.settle.top);
    expect(l.jpCards.x + 82).toBeLessThanOrEqual(l.pair.x - l.radius + 3);
    expect(l.pair.x + l.radius).toBeLessThan(360 - l.radius);
    expect(l.settle.top + l.settle.height).toBeLessThan(l.buttonY - 32);
  });

  it('shows larger cards than before on common phones', () => {
    expect(tableLayout(1226).cardHeight).toBeGreaterThan(190);
    expect(tableLayout(1558).cardHeight).toBeGreaterThan(300);
  });
});
