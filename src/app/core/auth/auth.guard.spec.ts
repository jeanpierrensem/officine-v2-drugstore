import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, GuardResult, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Observable, isObservable } from 'rxjs';
import { authGuard, loginGuard, screenGuard } from './auth.guard';
import { AuthService } from './auth.service';

const route = {} as ActivatedRouteSnapshot;
const state = {} as RouterStateSnapshot;

describe('guards', () => {
  let ctrl: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => sessionStorage.clear());

  const run = (fn: (r: ActivatedRouteSnapshot, s: RouterStateSnapshot) => unknown) =>
    runInInjectionContext(TestBed.inject(EnvironmentInjector), () => fn(route, state)) as GuardResult | Observable<GuardResult>;

  const login = () => TestBed.inject(AuthService).login('u', 'p').subscribe();
  const authenticate = () => {
    login();
    ctrl.expectOne('/api/auth/login').flush({ accessToken: 'a', refreshToken: 'r', username: 'u', roles: [] });
  };
  const path = (t: GuardResult) => TestBed.inject(Router).serializeUrl(t as UrlTree);

  it('authGuard redirige vers /login sans session', () => {
    expect(path(run(authGuard) as GuardResult)).toBe('/login');
  });

  it('authGuard charge le profil puis autorise', () => {
    authenticate();
    const result = run(authGuard);
    expect(isObservable(result)).toBe(true);
    let value: GuardResult | undefined;
    (result as Observable<GuardResult>).subscribe((v) => (value = v));
    ctrl.expectOne('/api/users/me').flush({ id: 1, login: 'u', name: 'U', enabled: true, roles: [], menuPathCodes: [], apiPathCodes: [] });
    expect(value).toBe(true);
  });

  it('authGuard autorise directement quand le profil est déjà chargé', () => {
    authenticate();
    TestBed.inject(AuthService).profile.set({ id: 1, login: 'u', name: 'U', enabled: true, roles: [], menuPathCodes: [], apiPathCodes: [] });
    expect(run(authGuard)).toBe(true);
  });

  it('authGuard renvoie vers /login si le profil ne se charge pas', () => {
    authenticate();
    let value: GuardResult | undefined;
    (run(authGuard) as Observable<GuardResult>).subscribe((v) => (value = v));
    ctrl.expectOne('/api/users/me').flush({}, { status: 500, statusText: 'Server Error' });
    expect(path(value as GuardResult)).toBe('/login');
  });

  it('loginGuard laisse passer un visiteur et renvoie un connecté vers /', () => {
    expect(run(loginGuard)).toBe(true);
    authenticate();
    expect(path(run(loginGuard) as GuardResult)).toBe('/');
  });

  it('screenGuard autorise selon le droit et sinon renvoie vers l\'accueil', () => {
    authenticate();
    const auth = TestBed.inject(AuthService);
    auth.profile.set({ id: 1, login: 'u', name: 'U', enabled: true, roles: [], menuPathCodes: ['nav.sales.ticket'], apiPathCodes: [] });
    expect(run(screenGuard('nav.sales'))).toBe(true);
    expect(path(run(screenGuard('nav.stock')) as GuardResult)).toBe('/');
  });
});
