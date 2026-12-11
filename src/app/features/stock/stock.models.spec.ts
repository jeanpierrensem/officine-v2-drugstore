import { describe, expect, it } from 'vitest';
import { INTERNAL_STATUSES, NEXT_STATUSES } from './stock.models';

describe('workflow des bons internes', () => {
  it('définit des transitions pour chaque statut', () => {
    expect(Object.keys(NEXT_STATUSES).sort()).toEqual([...INTERNAL_STATUSES].sort());
  });

  it('traité et annulé sont terminaux', () => {
    expect(NEXT_STATUSES.TRAITE).toEqual([]);
    expect(NEXT_STATUSES.ANNULE).toEqual([]);
  });

  it('un brouillon ne peut qu\'être envoyé ou annulé', () => {
    expect(NEXT_STATUSES.BROUILLON).toEqual(['ENVOYE', 'ANNULE']);
  });
});
