import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminTemplate } from './admin-template';
import { I18nService } from '../core/i18n.service';
import { ThemeService } from '../core/theme.service';

describe('AdminTemplate', () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.setItem(
      'officine.session',
      JSON.stringify({ accessToken: 'a', refreshToken: 'r', username: 'admin', roles: ['ADMIN'] }),
    );
    await TestBed.configureTestingModule({
      imports: [AdminTemplate],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  function render() {
    const fixture = TestBed.createComponent(AdminTemplate);
    fixture.detectChanges();
    return fixture;
  }

  it('shows the 7 modules for an admin, plus lock and logout', () => {
    const el = render().nativeElement as HTMLElement;
    expect(el.querySelectorAll('.menu .menu-item').length).toBe(7);
    expect(el.querySelectorAll('.sidebar > .menu-item').length).toBe(2);
  });

  it('switches language between fr and en', async () => {
    const fixture = render();
    const i18n = TestBed.inject(I18nService);
    i18n.setLang('fr');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sécurité');
    i18n.setLang('en');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Security');
  });

  it('applies the selected theme on <html>', () => {
    render();
    TestBed.inject(ThemeService).setTheme('ocean');
    TestBed.tick();
    expect(document.documentElement.getAttribute('data-theme')).toBe('ocean');
  });

  it('locks the session', async () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelectorAll('.sidebar > .menu-item')[0] as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.lock-overlay')).toBeTruthy();
  });
});
