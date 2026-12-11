import { TestBed } from '@angular/core/testing';
import { THEMES, ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('démarre sur le thème émeraude par défaut', () => {
    expect(TestBed.inject(ThemeService).theme()).toBe('emerald');
  });

  it('applique le thème choisi sur <html> et le mémorise', () => {
    const svc = TestBed.inject(ThemeService);
    svc.setTheme('ocean');
    TestBed.tick();
    expect(document.documentElement.getAttribute('data-theme')).toBe('ocean');
    expect(localStorage.getItem('officine.theme')).toBe('ocean');
  });

  it('ignore un thème mémorisé qui n\'existe plus (ex. sombre)', () => {
    localStorage.setItem('officine.theme', 'dark');
    TestBed.resetTestingModule();
    expect(TestBed.inject(ThemeService).theme()).toBe('emerald');
  });

  it('expose quatre thèmes aux identifiants uniques', () => {
    const ids = THEMES.map((t) => t.id);
    expect(ids).toEqual(['emerald', 'light', 'ocean', 'sunset']);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
