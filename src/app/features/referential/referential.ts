import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n.service';
import { BaseData } from './base-data/base-data';
import { Batches } from './batches/batches';
import { Providers } from './providers/providers';
import { REF_PATH } from './referential.models';

@Component({
  selector: 'app-referential',
  imports: [MatTabsModule, Providers, Batches, BaseData],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>{{ i18n.t('menu.reference') }}</h1>
      <mat-tab-group animationDuration="0ms">
        @if (canProviders()) {
          <mat-tab [label]="i18n.t('ref.tab.providers')">
            <ng-template matTabContent><app-providers /></ng-template>
          </mat-tab>
        }
        @if (canBatches()) {
          <mat-tab [label]="i18n.t('ref.tab.batches')">
            <ng-template matTabContent><app-batches /></ng-template>
          </mat-tab>
        }
        @if (canBase()) {
          <mat-tab [label]="i18n.t('ref.tab.baseData')">
            <ng-template matTabContent><app-base-data /></ng-template>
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
export class Referential {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  protected readonly canProviders = computed(() => this.auth.screenAllowed(REF_PATH.providers));
  protected readonly canBatches = computed(() => this.auth.screenAllowed(REF_PATH.batches));
  protected readonly canBase = computed(() => this.auth.screenAllowed(REF_PATH.masterdata));
}
