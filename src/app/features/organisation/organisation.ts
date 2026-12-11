import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n.service';
import { CentralStores } from './central-stores/central-stores';
import { ORG_PATH } from './organisation.models';
import { SalesOutlets } from './sales-outlets/sales-outlets';
import { Sites } from './sites/sites';

@Component({
  selector: 'app-organisation',
  imports: [MatTabsModule, Sites, CentralStores, SalesOutlets],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>{{ i18n.t('menu.organisation') }}</h1>
      <mat-tab-group animationDuration="0ms">
        @if (canSites()) {
          <mat-tab [label]="i18n.t('org.tab.sites')">
            <ng-template matTabContent><app-sites /></ng-template>
          </mat-tab>
        }
        @if (canStores()) {
          <mat-tab [label]="i18n.t('org.tab.stores')">
            <ng-template matTabContent><app-central-stores /></ng-template>
          </mat-tab>
        }
        @if (canOutlets()) {
          <mat-tab [label]="i18n.t('org.tab.outlets')">
            <ng-template matTabContent><app-sales-outlets /></ng-template>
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
export class Organisation {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  protected readonly canSites = computed(() => this.auth.screenAllowed(ORG_PATH.sites));
  protected readonly canStores = computed(() => this.auth.screenAllowed(ORG_PATH.central));
  protected readonly canOutlets = computed(() => this.auth.screenAllowed(ORG_PATH.outlets));
}
