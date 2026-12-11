import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n.service';
import { Cashdesk } from './cashdesk/cashdesk';
import { SalesHistory } from './history/history';
import { Planning } from './planning/planning';
import { SALES_PATH } from './sales.models';
import { SaleTicket } from './ticket/ticket';

@Component({
  selector: 'app-sales',
  imports: [MatTabsModule, SaleTicket, Cashdesk, SalesHistory, Planning],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>{{ i18n.t('menu.sales') }}</h1>
      <mat-tab-group animationDuration="0ms">
        @if (canTicket()) {
          <mat-tab [label]="i18n.t('sales.tab.ticket')">
            <ng-template matTabContent><app-sale-ticket /></ng-template>
          </mat-tab>
        }
        @if (canCashdesk()) {
          <mat-tab [label]="i18n.t('sales.tab.cashdesk')">
            <ng-template matTabContent><app-cashdesk /></ng-template>
          </mat-tab>
        }
        @if (canHistory()) {
          <mat-tab [label]="i18n.t('sales.tab.history')">
            <ng-template matTabContent><app-sales-history /></ng-template>
          </mat-tab>
        }
        @if (canPlanning()) {
          <mat-tab [label]="i18n.t('sales.tab.planning')">
            <ng-template matTabContent><app-planning /></ng-template>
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
export class Sales {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  protected readonly canTicket = computed(() => this.auth.screenAllowed(SALES_PATH.ticket));
  protected readonly canCashdesk = computed(() => this.auth.screenAllowed(SALES_PATH.cashdesk));
  protected readonly canHistory = computed(() => this.auth.screenAllowed(SALES_PATH.history));
  protected readonly canPlanning = computed(() => this.auth.screenAllowed(SALES_PATH.planning));
}
