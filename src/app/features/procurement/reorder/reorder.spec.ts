import { describe, expect, it } from 'vitest';
import { ReorderSuggestion } from '../procurement.models';
import { commonProviderId, effectiveQty, reorderOrderNumber, seasonLabel, seasonTrend } from './reorder';

const row = (over: Partial<ReorderSuggestion> = {}): ReorderSuggestion => ({
  productId: 1,
  productLabel: 'Doliprane',
  stockTotal: 3,
  pendingQty: 0,
  providerId: 5,
  providerLabel: 'Fournisseur 1',
  leadTimeDays: 14,
  soldInPeriod: 90,
  avgDailySales: 1,
  stdDailySales: 0.5,
  safetyStock: 2,
  reorderPoint: 9,
  daysOfCover: 3,
  seasonalFactor: 1.4,
  suggestedQty: 20,
  urgency: 'HIGH',
  ...over,
});

describe('reorder helpers', () => {
  it('formats the generated order number', () => {
    expect(reorderOrderNumber(new Date(2026, 11, 5, 9, 7))).toBe('REA-20261205-0907');
  });

  it('uses the suggested quantity by default', () => {
    expect(effectiveQty(row(), {})).toBe(20);
  });

  it('uses the edited quantity when present', () => {
    expect(effectiveQty(row(), { 1: 35 })).toBe(35);
  });

  it('never goes below 1 nor accepts garbage', () => {
    expect(effectiveQty(row(), { 1: 0 })).toBe(1);
    expect(effectiveQty(row(), { 1: Number.NaN })).toBe(1);
    expect(effectiveQty(row(), { 1: 4.9 })).toBe(4);
  });

  it('finds the common provider of the selected rows', () => {
    expect(commonProviderId([row(), row({ productId: 2 })])).toBe(5);
    expect(commonProviderId([row(), row({ productId: 2, providerId: 6 })])).toBeNull();
    expect(commonProviderId([row({ providerId: null })])).toBeNull();
    expect(commonProviderId([])).toBeNull();
  });

  it('formats the seasonal factor', () => {
    expect(seasonLabel(1.4, 'en')).toBe('×1.4');
    expect(seasonLabel(1.25, 'fr')).toMatch(/^×1,25$/);
    expect(seasonLabel(null, 'fr')).toBe('—');
  });

  it('tells a rising, falling or neutral season', () => {
    expect(seasonTrend(1.4)).toBe('up');
    expect(seasonTrend(0.6)).toBe('down');
    expect(seasonTrend(1.03)).toBe('flat');
    expect(seasonTrend(null)).toBe('flat');
  });
});
