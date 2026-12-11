import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { I18nService } from '../../core/i18n.service';
import { Login } from './login';

describe('Login', () => {
  let ctrl: HttpTestingController;

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    TestBed.inject(I18nService).setLang('fr');
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => sessionStorage.clear());

  function submitWith(status: number, body: object) {
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const inputs = el.querySelectorAll('input');
    (inputs[0] as HTMLInputElement).value = 'jean';
    inputs[0].dispatchEvent(new Event('input'));
    (inputs[1] as HTMLInputElement).value = 'secret';
    inputs[1].dispatchEvent(new Event('input'));
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    ctrl.expectOne('/api/auth/login').flush(body, { status, statusText: 'x' });
    fixture.detectChanges();
    return el;
  }

  it('affiche « identifiants incorrects » sur un 401', () => {
    expect(submitWith(401, {}).textContent).toContain('incorrect');
  });

  it('affiche le temps de verrouillage restant sur un 423', () => {
    const text = submitWith(423, { retryAfterSeconds: 900 }).textContent ?? '';
    expect(text).toContain('Compte verrouillé');
    expect(text).toContain('15 minute');
  });
});
