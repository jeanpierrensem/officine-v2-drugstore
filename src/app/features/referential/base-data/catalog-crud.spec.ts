import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CatalogCrud } from './catalog-crud';

describe('CatalogCrud', () => {
  beforeEach(async () => {
    sessionStorage.setItem(
      'officine.session',
      JSON.stringify({ accessToken: 'a', refreshToken: 'r', username: 'admin', roles: ['ADMIN'] }),
    );
    await TestBed.configureTestingModule({
      imports: [CatalogCrud],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  it('loads the configured endpoint and lists the rows', async () => {
    const fixture = TestBed.createComponent(CatalogCrud);
    fixture.componentRef.setInput('config', { endpoint: 'thresholds', pathCode: 'x', threshold: true });
    fixture.detectChanges();

    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/thresholds').flush([{ id: 1, code: 'LOW', description: 'Bas', level: 5, colorHex: '#ff0000' }]);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('LOW');
    expect(el.querySelector('#threshold-color')).toBeTruthy();
    http.verify();
  });
});
