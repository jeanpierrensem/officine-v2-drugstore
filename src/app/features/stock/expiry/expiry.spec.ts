import { describe, expect, it } from 'vitest';
import { fefoAllocations, sortFefo } from '../fefo';
import { CentralStock, ExpiryAlert } from '../stock.models';
import { countByAction, totalAtRisk } from './expiry';
import { buildReturnRequests, isReturnable } from './return-drafts';

const alert = (over: Partial<ExpiryAlert> = {}): ExpiryAlert => ({
  productId: 1,
  locationType: 'CENTRAL',
  magasinCentralId: 3,
  pointDeVenteId: null,
  locationLabel: 'MC',
  productLabel: 'P',
  batchId: 1,
  batchNumber: 'L1',
  expiredDate: '2027-01-01',
  daysLeft: 20,
  qteDisponible: 10,
  avgDailySales: 0.2,
  expectedSold: 4,
  atRiskQty: 6,
  costPrice: 10,
  valueAtRisk: 60,
  providerId: null,
  providerLabel: null,
  action: 'PROMOTE',
  ...over,
});

const lot = (batchId: number, expiredDate: string | null, qteDisponible: number): CentralStock => ({
  id: batchId,
  siteId: 1,
  magasinCentralId: 1,
  productId: 1,
  batchId,
  expiredDate,
  qteDisponible,
});

describe('expiry screen helpers', () => {
  it('sums the value at risk and ignores missing costs', () => {
    expect(totalAtRisk([alert(), alert({ valueAtRisk: null }), alert({ valueAtRisk: 40 })])).toBe(100);
  });

  it('counts lots by recommended action', () => {
    const c = countByAction([alert(), alert({ action: 'WITHDRAW' }), alert({ action: 'WITHDRAW' })]);
    expect(c).toEqual({ WITHDRAW: 2, RETURN: 0, PROMOTE: 1, SELL_FIRST: 0 });
  });
});

describe('FEFO', () => {
  it('sorts the earliest expiry first, undated lots last', () => {
    const sorted = sortFefo([lot(1, '2027-05-01', 5), lot(2, null, 5), lot(3, '2027-01-01', 5)]);
    expect(sorted.map((l) => l.batchId)).toEqual([3, 1, 2]);
  });

  it('empties the oldest lot first and spills over to the next', () => {
    const out = fefoAllocations([lot(1, '2027-05-01', 20), lot(2, '2027-01-01', 8)], 15);
    expect(out).toEqual([
      { batchId: 2, quantity: 8 },
      { batchId: 1, quantity: 7 },
    ]);
  });

  it('does not allocate more than the stock', () => {
    expect(fefoAllocations([lot(1, '2027-01-01', 3)], 10)).toEqual([{ batchId: 1, quantity: 3 }]);
  });

  it('ignores empty lots and zero quantities', () => {
    expect(fefoAllocations([lot(1, '2027-01-01', 0)], 5)).toEqual([]);
    expect(fefoAllocations([lot(1, '2027-01-01', 5)], 0)).toEqual([]);
  });
});

describe('return drafts', () => {
  const returnable = (over: Partial<ExpiryAlert> = {}) =>
    alert({ action: 'RETURN', providerId: 7, providerLabel: 'F', ...over });

  it('only at-risk lots with a supplier and a return action can be returned', () => {
    expect(isReturnable(returnable())).toBe(true);
    expect(isReturnable(alert({ action: 'PROMOTE', providerId: 7 }))).toBe(false);
    expect(isReturnable(returnable({ providerId: null }))).toBe(false);
    expect(isReturnable(returnable({ atRiskQty: 0 }))).toBe(false);
  });

  it('groups by supplier and stock location, one document each', () => {
    const out = buildReturnRequests([
      returnable({ batchId: 1 }),
      returnable({ batchId: 2, productId: 2 }),
      returnable({ batchId: 3, providerId: 8 }),
      returnable({ batchId: 4, locationType: 'PDV', magasinCentralId: null, pointDeVenteId: 9 }),
    ]);
    expect(out).toHaveLength(3);
    const first = out.find((r) => r.providerId === 7 && r.magasinCentralId === 3)!;
    expect(first.lines.map((l) => l.batchId)).toEqual([1, 2]);
    expect(first.lines[0].quantity).toBe(6);
    const pdv = out.find((r) => r.pointDeVenteId === 9)!;
    expect(pdv.magasinCentralId).toBeNull();
  });

  it('ignores rows that cannot be returned', () => {
    expect(buildReturnRequests([alert({ action: 'WITHDRAW' })])).toEqual([]);
  });
});
