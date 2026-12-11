import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Sites } from './sites';

describe('Sites', () => {
  beforeEach(async () => {
    sessionStorage.setItem(
      'officine.session',
      JSON.stringify({ accessToken: 'a', refreshToken: 'r', username: 'admin', roles: ['ADMIN'] }),
    );
    await TestBed.configureTestingModule({
      imports: [Sites],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  it('still lists sites when the optional lookups fail', async () => {
    const fixture = TestBed.createComponent(Sites);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);

    http.expectOne('/api/sites').flush([
      { id: 1, code: 'S1', libelle: 'Site principal', actif: true, magasinCentralId: 9, responsableUserId: 4 },
    ]);
    http.expectOne('/api/magasins-centraux').flush({}, { status: 403, statusText: 'Forbidden' });
    http.expectOne('/api/users').flush({}, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Site principal');
    expect(text).toContain('#9');
    expect(text).toContain('#4');
    http.verify();
  });
});
