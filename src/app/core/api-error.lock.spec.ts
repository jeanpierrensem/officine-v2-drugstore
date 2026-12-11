import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { lockedMinutes } from './api-error';

describe('lockedMinutes', () => {
  it('lit retryAfterSeconds dans le corps et arrondit à la minute supérieure', () => {
    expect(lockedMinutes(new HttpErrorResponse({ status: 423, error: { retryAfterSeconds: 900 } }))).toBe(15);
    expect(lockedMinutes(new HttpErrorResponse({ status: 423, error: { retryAfterSeconds: 61 } }))).toBe(2);
  });

  it('n\'affiche jamais 0 minute', () => {
    expect(lockedMinutes(new HttpErrorResponse({ status: 423, error: { retryAfterSeconds: 5 } }))).toBe(1);
    expect(lockedMinutes(new HttpErrorResponse({ status: 423, error: {} }))).toBe(1);
  });

  it('retombe sur l\'en-tête Retry-After', () => {
    const e = new HttpErrorResponse({ status: 423, error: null, headers: new HttpHeaders({ 'Retry-After': '3600' }) });
    expect(lockedMinutes(e)).toBe(60);
  });

  it('renvoie null pour toute autre erreur', () => {
    expect(lockedMinutes(new HttpErrorResponse({ status: 401 }))).toBeNull();
    expect(lockedMinutes(new Error('x'))).toBeNull();
  });
});
