import { describe, expect, it } from 'vitest';
import { lineTotal, newTicketNumber, paymentState, sellTotal } from './sales.models';

describe('ventes', () => {
  it('applique la remise en pourcentage et arrondit à 2 décimales', () => {
    expect(lineTotal(3, 10, 10)).toBe(27);
    expect(lineTotal(1, 9.99, 15)).toBe(8.49);
  });

  it('additionne les lignes', () => {
    expect(sellTotal([{ quantity: 2, price: 5, discount: 0 }, { quantity: 1, price: 10, discount: 50 }])).toBe(15);
  });

  it('déduit l\'état d\'encaissement du mode de paiement', () => {
    expect(paymentState({ paymentMode: '' })).toBe('A_ENCAISSER');
    expect(paymentState({ paymentMode: null })).toBe('A_ENCAISSER');
    expect(paymentState({ paymentMode: 'Espèces' })).toBe('PAYE');
    expect(paymentState({ paymentMode: 'Remboursement' })).toBe('REMBOURSE');
    expect(paymentState({ paymentMode: 'Espèces', paymentStatus: 'REMBOURSE' })).toBe('REMBOURSE');
  });

  it('génère un numéro de ticket VTE-yyyyMMddHHmmss', () => {
    expect(newTicketNumber(new Date(2026, 0, 5, 9, 8, 7))).toBe('VTE-20260105090807');
  });
});
