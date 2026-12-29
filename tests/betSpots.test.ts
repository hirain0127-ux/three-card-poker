import { describe, expect, it } from 'vitest';
import { JP_SENSOR_RADIUS, SPOT_CHIP_SIZE, SPOT_INNER_DIAMETER } from '../src/ui/tableLayout';
import {
  ANTE_SPOT,
  PAIR_SPOT,
  PLAY_SPOT,
  SIX_CARD_SPOT,
  antePlayOverlap,
  diamondInscribedDiameter,
  playDiamondFitsBox,
} from '../src/ui/betSpots';

describe('ante and play table geometry', () => {
  it('keeps Ante as a complete diamond whose bottom overlaps the Play box', () => {
    expect(ANTE_SPOT.halfW).toBeGreaterThan(40);
    expect(ANTE_SPOT.halfH).toBeGreaterThan(30);
    expect(antePlayOverlap()).toBeGreaterThan(10);
    expect(antePlayOverlap()).toBeLessThan(40);
  });

  it('keeps the Play diamond fully inside the Play square', () => {
    expect(playDiamondFitsBox()).toBe(true);
    expect(PLAY_SPOT.box).toBeGreaterThan(ANTE_SPOT.halfW);
  });
});

describe('betting spot chip size', () => {
  it('makes every spot chip about 85 to 90 percent of the shared inner diameter', () => {
    const ratio = SPOT_CHIP_SIZE / SPOT_INNER_DIAMETER;
    expect(ratio).toBeGreaterThanOrEqual(0.85);
    expect(ratio).toBeLessThanOrEqual(0.9);
    expect(PAIR_SPOT.radius * 2).toBe(SPOT_INNER_DIAMETER);
    expect(SIX_CARD_SPOT.radius * 2).toBe(SPOT_INNER_DIAMETER);
    expect(JP_SENSOR_RADIUS * 2).toBe(SPOT_INNER_DIAMETER);
    expect(diamondInscribedDiameter(ANTE_SPOT.halfW, ANTE_SPOT.halfH)).toBeGreaterThan(
      SPOT_INNER_DIAMETER - 2,
    );
    expect(diamondInscribedDiameter(PLAY_SPOT.halfW, PLAY_SPOT.halfH)).toBeGreaterThan(
      SPOT_INNER_DIAMETER - 2,
    );
  });
});
