import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { CurrentUser } from './auth.models';

const auth = (a = 'acc', r = 'ref', roles: string[] = []) => ({ accessToken: a, refreshToken: r, username: 'jean', roles });
const user = (codes: string[]): CurrentUser => ({
  id: 1,
  login: 'jean',
  name: 'Jean',
  enabled: true,
  roles: [],
  menuPathCodes: codes,
  apiPathCodes: [],
});

describe('AuthService', () => {
  let svc: AuthService;
  let ctrl: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  function setup(stored?: object) {
    sessionStorage.clear();
    if (stored) {
      sessionStorage.setItem('officine.session', JSON.stringify(stored));
    }
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    svc = TestBed.inject(AuthService);
    ctrl = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  }

  afterEach(() => sessionStorage.clear());

  it('n\'est pas authentifié sans session', () => {
    setup();
    expect(svc.isAuthenticated()).toBe(false);
    expect(svc.accessToken()).toBeNull();
  });

  it('restaure une session valide depuis sessionStorage', () => {
    setup(auth('a1', 'r1', ['ADMIN']));
    expect(svc.isAuthenticated()).toBe(true);
    expect(svc.username()).toBe('jean');
    expect(svc.isAdmin()).toBe(true);
  });

  it('ignore une session corrompue ou incomplète', () => {
    sessionStorage.setItem('officine.session', '{pas du json');
    setup();
    expect(svc.isAuthenticated()).toBe(false);
    setup({ accessToken: 'seul' });
    expect(svc.isAuthenticated()).toBe(false);
  });

  it('login enregistre les jetons et la session', () => {
    setup();
    let done = false;
    svc.login('jean', 'pw', true).subscribe(() => (done = true));
    const req = ctrl.expectOne('/api/auth/login');
    expect(req.request.body).toEqual({ username: 'jean', password: 'pw', rememberMe: true });
    req.flush(auth('a2', 'r2'));
    expect(done).toBe(true);
    expect(svc.accessToken()).toBe('a2');
    expect(JSON.parse(sessionStorage.getItem('officine.session') as string).refreshToken).toBe('r2');
  });

  it('login propage l\'erreur sans créer de session', () => {
    setup();
    let status = 0;
    svc.login('jean', 'mauvais').subscribe({ error: (e) => (status = e.status) });
    ctrl.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
    expect(svc.isAuthenticated()).toBe(false);
  });

  it('verifyPassword renvoie false sans appel réseau si mot de passe vide ou pas de session', () => {
    setup();
    let r: boolean | undefined;
    svc.verifyPassword('x').subscribe((v) => (r = v));
    expect(r).toBe(false);
    setup(auth());
    svc.verifyPassword('').subscribe((v) => (r = v));
    expect(r).toBe(false);
    ctrl.expectNone('/api/auth/login');
  });

  it('verifyPassword renvoie true quand le login réussit et false sur échec', () => {
    setup(auth());
    const results: boolean[] = [];
    svc.verifyPassword('bon').subscribe((v) => results.push(v));
    ctrl.expectOne('/api/auth/login').flush(auth('a3', 'r3'));
    svc.verifyPassword('mauvais').subscribe((v) => results.push(v));
    ctrl.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(results).toEqual([true, false]);
  });

  it('refresh partage une seule requête entre appelants concurrents', () => {
    setup(auth('old', 'r1'));
    const tokens: string[] = [];
    svc.refresh().subscribe((t) => tokens.push(t));
    svc.refresh().subscribe((t) => tokens.push(t));
    const reqs = ctrl.match('/api/auth/refresh');
    expect(reqs.length).toBe(1);
    expect(reqs[0].request.body).toEqual({ refreshToken: 'r1' });
    reqs[0].flush(auth('new', 'r2'));
    expect(tokens).toEqual(['new', 'new']);
    expect(svc.accessToken()).toBe('new');
  });

  it('refresh échoue sans session', () => {
    setup();
    let failed = false;
    svc.refresh().subscribe({ error: () => (failed = true) });
    expect(failed).toBe(true);
  });

  it('logout révoque le jeton, efface la session et redirige vers /login', () => {
    setup(auth('a', 'r1'));
    svc.logout();
    expect(ctrl.expectOne('/api/auth/logout').request.body).toEqual({ refreshToken: 'r1' });
    expect(svc.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('officine.session')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('expire efface la session sans appel serveur', () => {
    setup(auth());
    svc.expire();
    ctrl.expectNone('/api/auth/logout');
    expect(svc.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('loadProfile stocke le profil', () => {
    setup(auth());
    svc.loadProfile().subscribe();
    ctrl.expectOne('/api/users/me').flush(user(['nav.stock']));
    expect(svc.profile()?.login).toBe('jean');
  });

  describe('droits', () => {
    it('screenAllowed accepte le code exact ou un sous-droit, pas un préfixe partiel', () => {
      setup(auth());
      svc.profile.set(user(['nav.stock.central.manage', 'nav.sales']));
      expect(svc.screenAllowed('nav.stock')).toBe(true);
      expect(svc.screenAllowed('nav.stock.central')).toBe(true);
      expect(svc.screenAllowed('nav.sales')).toBe(true);
      expect(svc.screenAllowed('nav.stock.cent')).toBe(false);
      expect(svc.screenAllowed('nav.pilotage')).toBe(false);
    });

    it('pathAllowed exige le code exact', () => {
      setup(auth());
      svc.profile.set(user(['nav.stock.central.manage']));
      expect(svc.pathAllowed('nav.stock.central.manage')).toBe(true);
      expect(svc.pathAllowed('nav.stock.central')).toBe(false);
    });

    it('l\'administrateur passe partout, même sans profil', () => {
      setup(auth('a', 'r', ['ADMIN']));
      expect(svc.screenAllowed('nav.nimporte.quoi')).toBe(true);
      expect(svc.pathAllowed('nav.nimporte.quoi')).toBe(true);
    });

    it('un utilisateur sans profil n\'a aucun droit', () => {
      setup(auth());
      expect(svc.screenAllowed('nav.stock')).toBe(false);
      expect(svc.pathAllowed('nav.stock')).toBe(false);
    });
  });
});
