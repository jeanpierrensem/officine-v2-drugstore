import { Injectable, effect, signal } from '@angular/core';

export type ThemeId = 'emerald' | 'light' | 'ocean' | 'sunset';

export interface ThemeOption {
  id: ThemeId;
  /** Clé i18n du libellé. */
  labelKey: string;
  /** Couleurs de l'aperçu (pastille) : [barre latérale, accent]. */
  swatch: [string, string];
}

export const THEMES: ThemeOption[] = [
  { id: 'emerald', labelKey: 'theme.emerald', swatch: ['#1fbf75', '#0b7a3e'] },
  { id: 'light', labelKey: 'theme.light', swatch: ['#ffffff', '#2563eb'] },
  { id: 'ocean', labelKey: 'theme.ocean', swatch: ['#1e88e5', '#0d47a1'] },
  { id: 'sunset', labelKey: 'theme.sunset', swatch: ['#8e44ad', '#e8590c'] },
];

const STORAGE_KEY = 'officine.theme';

function initialTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (THEMES.some((t) => t.id === saved)) {
      return saved as ThemeId;
    }
  } catch {
    // stockage indisponible
  }
  return 'emerald';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<ThemeId>(initialTheme());

  constructor() {
    effect(() => {
      const id = this.theme();
      document.documentElement.setAttribute('data-theme', id);
      try {
        localStorage.setItem(STORAGE_KEY, id);
      } catch {
        // ignoré
      }
    });
  }

  setTheme(id: ThemeId): void {
    this.theme.set(id);
  }
}
