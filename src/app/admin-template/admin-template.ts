import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { FormsModule } from '@angular/forms';
import { I18nService, LANGUAGES, Lang } from '../core/i18n.service';
import { THEMES, ThemeId, ThemeService } from '../core/theme.service';

interface MenuItem {
  route: string;
  /** Droit d'accès au module (pathCode backend). */
  pathCode: string;
  labelKey: string;
  /** Tracé SVG (viewBox 24x24). */
  icon: string;
}

const MENU: MenuItem[] = [
  {
    route: 'security',
    pathCode: 'nav.access',
    labelKey: 'menu.security',
    icon: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z',
  },
  {
    route: 'reference',
    pathCode: 'nav.referential',
    labelKey: 'menu.reference',
    icon: 'M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-1 9h-3v3h-2v-3H9V9h3V6h2v3h3v2z',
  },
  {
    route: 'organisation',
    pathCode: 'nav.organisation',
    labelKey: 'menu.organisation',
    icon: 'M22 11V3h-7v3H9V3H2v8h7V8h2v10h4v3h7v-8h-7v3h-2V8h2v3z',
  },
  {
    route: 'supply',
    pathCode: 'nav.approvisionnement',
    labelKey: 'menu.supply',
    icon: 'M20 8h-3V4H3a2 2 0 0 0-2 2v11h2a3 3 0 0 0 6 0h6a3 3 0 0 0 6 0h2v-5l-3-4zM6 18.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm13.5-9 1.96 2.5H17v-2.5h2.5zM18 18.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
  },
  {
    route: 'sales',
    pathCode: 'nav.sales',
    labelKey: 'menu.sales',
    icon: 'M17 2H7v4h10V2zm3 6H4a2 2 0 0 0-2 2v10h20V10a2 2 0 0 0-2-2zM8 18H6v-2h2v2zm0-4H6v-2h2v2zm4 4h-2v-2h2v2zm0-4h-2v-2h2v2zm4 4h-2v-2h2v2zm0-4h-2v-2h2v2z',
  },
  {
    route: 'stock',
    pathCode: 'nav.stock',
    labelKey: 'menu.stock',
    icon: 'M20 2H4a2 2 0 0 0-2 2v3c0 .72.43 1.34 1 1.69V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.7c.57-.35 1-.97 1-1.7V4a2 2 0 0 0-2-2zm-5 12H9v-2h6v2zm5-7H4V4h16v3z',
  },
  {
    route: 'dashboard',
    pathCode: 'nav.pilotage',
    labelKey: 'menu.dashboard',
    icon: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  },
];

const ICON_LOCK =
  'M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zm-6 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm3.1-9H8.9V6a3.1 3.1 0 0 1 6.2 0v2z';

const ICON_LOGOUT =
  'M10.09 15.59 11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59zM19 3H5a2 2 0 0 0-2 2v4h2V5h14v14H5v-4H3v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z';

@Component({
  selector: 'app-admin-template',
  imports: [FormsModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-template.html',
  styleUrl: './admin-template.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminTemplate {
  protected readonly i18n = inject(I18nService);
  protected readonly themes = inject(ThemeService);

  private readonly auth = inject(AuthService);
  protected readonly username = this.auth.username;

  protected readonly menu = computed(() => MENU.filter((m) => this.auth.screenAllowed(m.pathCode)));
  protected readonly languages = LANGUAGES;
  protected readonly themeOptions = THEMES;
  protected readonly iconLock = ICON_LOCK;
  protected readonly iconLogout = ICON_LOGOUT;

  protected readonly locked = signal(false);
  protected readonly lockError = signal(false);
  protected readonly checking = signal(false);
  protected password = '';

  protected onLang(event: Event): void {
    this.i18n.setLang((event.target as HTMLSelectElement).value as Lang);
  }

  protected logout(): void {
    this.auth.logout();
  }

  protected setTheme(id: ThemeId): void {
    this.themes.setTheme(id);
  }

  protected lock(): void {
    this.password = '';
    this.lockError.set(false);
    this.locked.set(true);
  }

  protected async unlock(): Promise<void> {
    if (this.checking()) {
      return;
    }
    this.checking.set(true);
    try {
      const ok = await firstValueFrom(this.auth.verifyPassword(this.password));
      if (ok) {
        this.locked.set(false);
        this.lockError.set(false);
      } else {
        this.lockError.set(true);
      }
    } catch {
      this.lockError.set(true);
    } finally {
      this.password = '';
      this.checking.set(false);
    }
  }
}
