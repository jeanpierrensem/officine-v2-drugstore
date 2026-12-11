import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UsersApi } from './security.api';

describe('UsersApi.unlock', () => {
  it('appelle POST /api/users/{id}/unlock et renvoie l\'utilisateur déverrouillé', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const ctrl = TestBed.inject(HttpTestingController);
    let locked: boolean | undefined = true;
    TestBed.inject(UsersApi)
      .unlock(7)
      .subscribe((u) => (locked = u.locked));
    const req = ctrl.expectOne('/api/users/7/unlock');
    expect(req.request.method).toBe('POST');
    req.flush({ id: 7, login: 'jean', name: 'Jean', locked: false });
    expect(locked).toBe(false);
    ctrl.verify();
  });
});
