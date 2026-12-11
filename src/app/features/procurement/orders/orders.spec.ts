import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Orders, lineTotal } from './orders';

describe('lineTotal', () => {
  it('applies the discount as a percentage', () => {
    expect(lineTotal(2, 8400, 5)).toBe(15960);
    expect(lineTotal(1, 21500, 0)).toBe(21500);
    expect(lineTotal(3, 1000, 100)).toBe(0);
  });
});

describe('Orders', () => {
  beforeEach(async () => {
    sessionStorage.setItem(
      'officine.session',
      JSON.stringify({ accessToken: 'a', refreshToken: 'r', username: 'admin', roles: ['ADMIN'] }),
    );
    await TestBed.configureTestingModule({
      imports: [Orders],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  it('lists orders and loads the lines of the selected order', async () => {
    const fixture = TestBed.createComponent(Orders);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);

    http.expectOne('/api/orders').flush([
      { id: 7, number: 'CMD-7', orderDate: '2026-12-01', statut: 'NON', provider: { id: 1, label: 'Fournisseur A' } },
    ]);
    http.expectOne('/api/providers').flush([]);
    http.expectOne('/api/products').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('CMD-7');

    (el.querySelector('tr.mat-mdc-row') as HTMLElement).click();
    http.expectOne('/api/order-details/by-order/7').flush([]);
    http.verify();
  });
});
