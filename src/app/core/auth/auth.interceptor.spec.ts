import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';

const session = (a: string, r: string) =>
  JSON.stringify({ accessToken: a, refreshToken: r, username: 'u', roles: [] });

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    sessionStorage.setItem('officine.session', session('old', 'r1'));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    ctrl.verify();
    sessionStorage.clear();
  });

  it('adds the bearer token', () => {
    http.get('/api/users').subscribe();
    const r = ctrl.expectOne('/api/users');
    expect(r.request.headers.get('Authorization')).toBe('Bearer old');
    r.flush([]);
  });

  it('refreshes once on 401 and replays the request', () => {
    let result: unknown;
    http.get('/api/users').subscribe((v) => (result = v));
    ctrl.expectOne('/api/users').flush({}, { status: 401, statusText: 'Unauthorized' });

    const refresh = ctrl.expectOne('/api/auth/refresh');
    expect(refresh.request.body).toEqual({ refreshToken: 'r1' });
    refresh.flush({ accessToken: 'new', refreshToken: 'r2', username: 'u', roles: [] });

    const replay = ctrl.expectOne('/api/users');
    expect(replay.request.headers.get('Authorization')).toBe('Bearer new');
    replay.flush(['ok']);
    expect(result).toEqual(['ok']);
  });

  it('shares a single refresh between concurrent 401s', () => {
    http.get('/api/a').subscribe();
    http.get('/api/b').subscribe();
    ctrl.expectOne('/api/a').flush({}, { status: 401, statusText: 'Unauthorized' });
    ctrl.expectOne('/api/b').flush({}, { status: 401, statusText: 'Unauthorized' });
    const refreshes = ctrl.match('/api/auth/refresh');
    expect(refreshes.length).toBe(1);
    refreshes[0].flush({ accessToken: 'new', refreshToken: 'r2', username: 'u', roles: [] });
    ctrl.expectOne('/api/a').flush([]);
    ctrl.expectOne('/api/b').flush([]);
  });
});
