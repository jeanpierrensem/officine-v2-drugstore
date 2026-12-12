import { describe, expect, it } from 'vitest';
import { AbcLine } from '../pilotage.models';
import { paretoGeometry, validThresholds } from './abc-chart';

const line = (rank: number, value: number, cum: number, abcClass: AbcLine['abcClass'] = 'A'): AbcLine => ({
  rank,
  productId: rank,
  label: `P${rank}`,
  revenue: value,
  margin: value,
  quantity: 1,
  value,
  share: 0,
  cumulativeShare: cum,
  abcClass,
  costKnown: true,
});

describe('Pareto chart geometry', () => {
  it('draws one bar per product, tallest first, and carries the class', () => {
    const g = paretoGeometry([line(1, 800, 80), line(2, 150, 95, 'B'), line(3, 50, 100, 'C')], 80, 95);
    expect(g.bars).toHaveLength(3);
    expect(g.bars[0].h).toBeGreaterThan(g.bars[1].h);
    expect(g.bars.map((b) => b.abcClass)).toEqual(['A', 'B', 'C']);
    expect(g.hidden).toBe(0);
  });

  it('puts the cumulative curve at 100 % on the top of the plot', () => {
    const g = paretoGeometry([line(1, 10, 100)], 80, 95);
    const y = Number(g.curve.split(',')[1]);
    expect(y).toBeCloseTo(12, 0);
  });

  it('places the A guide below the B guide (80 % is lower than 95 %)', () => {
    const g = paretoGeometry([line(1, 10, 100)], 80, 95);
    expect(g.yA).toBeGreaterThan(g.yB);
  });

  it('limits the number of bars and reports the hidden products', () => {
    const lines = Array.from({ length: 50 }, (_, i) => line(i + 1, 50 - i, Math.min(100, (i + 1) * 2)));
    const g = paretoGeometry(lines, 80, 95, 40);
    expect(g.bars).toHaveLength(40);
    expect(g.hidden).toBe(10);
  });

  it('handles an empty list and negative values', () => {
    expect(paretoGeometry([], 80, 95).bars).toEqual([]);
    expect(paretoGeometry([line(1, -5, 0, 'C')], 80, 95).bars[0].h).toBe(0);
  });
});

describe('thresholds', () => {
  it('requires 0 < A < B <= 100', () => {
    expect(validThresholds(80, 95)).toBe(true);
    expect(validThresholds(95, 80)).toBe(false);
    expect(validThresholds(0, 90)).toBe(false);
    expect(validThresholds(80, 101)).toBe(false);
    expect(validThresholds(Number.NaN, 90)).toBe(false);
  });
});
