import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthService } from '../../core/auth/auth.service';
import { PATH } from '../../core/auth/auth.models';
import { I18nService } from '../../core/i18n.service';
import { Habilitations } from './habilitations/habilitations';
import { Users } from './users/users';

@Component({
  selector: 'app-security',
  imports: [MatTabsModule, Habilitations, Users],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>{{ i18n.t('menu.security') }}</h1>
      <mat-tab-group animationDuration="0ms" mat-stretch-tabs="false">
        @if (canGroups()) {
          <mat-tab [label]="i18n.t('sec.tab.habilitations')">
            <ng-template matTabContent><app-habilitations /></ng-template>
          </mat-tab>
        }
        @if (canUsers()) {
          <mat-tab [label]="i18n.t('sec.tab.users')">
            <ng-template matTabContent><app-users /></ng-template>
          </mat-tab>
        }
      </mat-tab-group>
    </section>
  `,
  styles: `
    .page {
      padding: 1rem 1.5rem;
      color: var(--text);
    }
    h1 {
      margin: 0 0 0.5rem;
      font-size: 1.5rem;
      font-weight: 600;
    }
  `,
})
export class Security {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  protected readonly canGroups = computed(() => this.auth.screenAllowed(PATH.accessMain));
  protected readonly canUsers = computed(() => this.auth.screenAllowed(PATH.accessUsers));
}
