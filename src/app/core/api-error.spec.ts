import { HttpErrorResponse } from '@angular/common/http';
import { errorMessage } from './api-error';

const http = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

describe('errorMessage', () => {
  it('signale un serveur injoignable (status 0)', () => {
    expect(errorMessage(http(0, null))).toBe('Serveur injoignable.');
  });

  it('concatène les erreurs de champs', () => {
    const e = http(400, { fieldErrors: [{ field: 'login', message: 'requis' }, { field: 'name', message: 'trop long' }] });
    expect(errorMessage(e)).toBe('login : requis ; name : trop long');
  });

  it('utilise le message du backend', () => {
    expect(errorMessage(http(409, { message: 'Doublon' }))).toBe('Doublon');
  });

  it('accepte un corps texte court', () => {
    expect(errorMessage(http(500, 'Boom'))).toBe('Boom');
  });

  it('retombe sur le libellé par défaut avec le code HTTP', () => {
    expect(errorMessage(http(500, null), 'Échec')).toBe('Échec (HTTP 500)');
    expect(errorMessage(http(500, 'x'.repeat(400)), 'Échec')).toBe('Échec (HTTP 500)');
  });

  it('gère les erreurs ordinaires', () => {
    expect(errorMessage(new Error('oups'))).toBe('oups');
    expect(errorMessage('texte', 'Défaut')).toBe('Défaut');
  });
});
