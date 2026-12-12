import { describe, expect, it } from 'vitest';
import { isEditable } from './returns';

describe('supplier returns', () => {
  it('only a draft can still be validated, cancelled or deleted', () => {
    expect(isEditable({ statut: 'BROUILLON' })).toBe(true);
    expect(isEditable({ statut: 'VALIDE' })).toBe(false);
    expect(isEditable({ statut: 'ANNULE' })).toBe(false);
  });
});
