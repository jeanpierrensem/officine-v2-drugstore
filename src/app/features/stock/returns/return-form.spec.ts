import { describe, expect, it } from 'vitest';
import { CentralStock, PdvLot, SupplierReturn } from '../stock.models';
import {
  FormLine,
  LotOption,
  ReturnForm,
  addableOptions,
  fromReturn,
  optionsFromCentral,
  optionsFromPdv,
  toRequest,
  validateReturn,
  withAvailability,
} from './return-form';

const opt = (over: Partial<LotOption> = {}): LotOption => ({
  productId: 1,
  productLabel: 'P',
  batchId: 1,
  batchNumber: 'L1',
  expiredDate: '2027-03-01',
  providerId: 7,
  available: 10,
  unitCost: 4,
  ...over,
});
const line = (over: Partial<FormLine> = {}): FormLine => ({ ...opt(), quantity: 3, ...over });
const form = (over: Partial<ReturnForm> = {}): ReturnForm => ({
  providerId: 7,
  sourceType: 'CENTRAL',
  sourceId: 3,
  motif: 'PEREMPTION',
  commentaire: '',
  lines: [line()],
  ...over,
});

describe('return form', () => {
  it('builds options from central stock, ignoring empty or lot-less rows', () => {
    const rows: CentralStock[] = [
      { id: 1, siteId: 1, magasinCentralId: 3, productId: 1, batchId: 5, batchNumber: 'L5', expiredDate: '2027-01-01', providerId: 7, qteDisponible: 8, costPrice: 2 },
      { id: 2, siteId: 1, magasinCentralId: 3, productId: 2, batchId: 6, qteDisponible: 0 },
      { id: 3, siteId: 1, magasinCentralId: 3, productId: 3, batchId: null, qteDisponible: 4 },
    ];
    const out = optionsFromCentral(rows, (id) => `Produit ${id}`);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ productLabel: 'Produit 1', available: 8, unitCost: 2, providerId: 7 });
  });

  it('builds options from point-of-sale lots', () => {
    const rows: PdvLot[] = [
      { id: 1, pointDeVenteId: 2, productId: 1, productLabel: 'A', batchId: 5, batchNumber: 'L5', expiredDate: null, providerId: null, qteDisponible: 3 },
      { id: 2, pointDeVenteId: 2, productId: 2, productLabel: 'B', batchId: 6, batchNumber: 'L6', expiredDate: null, providerId: null, qteDisponible: 0 },
    ];
    expect(optionsFromPdv(rows).map((o) => o.productLabel)).toEqual(['A']);
  });

  it('proposes only lots of the chosen supplier (or of unknown supplier), earliest expiry first, not already added', () => {
    const options = [
      opt({ batchId: 1, expiredDate: '2027-05-01' }),
      opt({ batchId: 2, expiredDate: '2027-02-01' }),
      opt({ batchId: 3, providerId: 99 }),
      opt({ batchId: 4, providerId: null, expiredDate: '2027-04-01' }),
    ];
    const out = addableOptions(options, 7, [line({ batchId: 1 })]);
    expect(out.map((o) => o.batchId)).toEqual([2, 4]);
    expect(addableOptions(options, null, []).map((o) => o.batchId)).toContain(3);
  });

  it('validates the form step by step', () => {
    expect(validateReturn(form())).toBeNull();
    expect(validateReturn(form({ providerId: null }))).toBe('returns.errProvider');
    expect(validateReturn(form({ sourceId: null }))).toBe('returns.errSource');
    expect(validateReturn(form({ lines: [] }))).toBe('returns.errLines');
    expect(validateReturn(form({ lines: [line({ quantity: 0 })] }))).toBe('returns.errQty');
    expect(validateReturn(form({ lines: [line({ quantity: 11 })] }))).toBe('returns.errQty');
    expect(validateReturn(form({ lines: [line({ quantity: 2.5 })] }))).toBe('returns.errQty');
  });

  it('sends the central store or the outlet, never both', () => {
    expect(toRequest(form())).toMatchObject({ magasinCentralId: 3, pointDeVenteId: null });
    expect(toRequest(form({ sourceType: 'PDV', sourceId: 9 }))).toMatchObject({ magasinCentralId: null, pointDeVenteId: 9 });
  });

  it('trims the comment and converts quantities to numbers', () => {
    const req = toRequest(form({ commentaire: '  lot abîmé ', lines: [line({ quantity: '4' as unknown as number })] }));
    expect(req.commentaire).toBe('lot abîmé');
    expect(req.lines[0].quantity).toBe(4);
  });

  it('reloads a draft into the form and refreshes the stock available', () => {
    const draft = {
      providerId: 7, sourceType: 'CENTRAL', sourceId: 3, motif: null, commentaire: null,
      lines: [{ id: 1, productId: 1, productLabel: 'P', batchId: 1, batchNumber: 'L1', expiredDate: null, quantity: 5, unitCost: null }],
    } as unknown as SupplierReturn;
    const f = fromReturn(draft);
    expect(f.motif).toBe('PEREMPTION');
    expect(f.lines[0].quantity).toBe(5);
    expect(withAvailability(f.lines, [opt({ available: 12, unitCost: 4 })])[0]).toMatchObject({ available: 12, unitCost: 4 });
    expect(withAvailability(f.lines, [])[0].available).toBe(0);
  });
});
