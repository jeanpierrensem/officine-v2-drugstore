import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n.service';
import { Orders } from './orders/orders';
import { APP_PATH } from './procurement.models';
import { Products } from './products/products';
import { Receipts } from './receipts/receipts';
import { Reorder } from './reorder/reorder';

@Component({
  selector: 'app-procurement',
  imports: [MatTabsModule, Products, Orders, Receipts, Reorder],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>{{ i18n.t('menu.supply') }}</h1>
      <mat-tab-group animationDuration="0ms">
        @if (canProducts()) {
          <mat-tab [label]="i18n.t('proc.tab.products')">
            <ng-template matTabContent><app-products /></ng-template>
          </mat-tab>
        }
        @if (canOrders()) {
          <mat-tab [label]="i18n.t('proc.tab.orders')">
            <ng-template matTabContent><app-orders /></ng-template>
          </mat-tab>
        }
        @if (canReceipts()) {
          <mat-tab [label]="i18n.t('proc.tab.receipts')">
            <ng-template matTabContent><app-receipts /></ng-template>
          </mat-tab>
        }
        @if (canReorder()) {
          <mat-tab [label]="i18n.t('proc.tab.reorder')">
            <ng-template matTabContent><app-reorder /></ng-template>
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
export class Procurement {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  protected readonly canProducts = computed(() => this.auth.screenAllowed(APP_PATH.products));
  protected readonly canOrders = computed(() => this.auth.screenAllowed(APP_PATH.orders));
  protected readonly canReceipts = computed(() => this.auth.screenAllowed(APP_PATH.receipts));
  protected readonly canReorder = computed(() => this.auth.screenAllowed(APP_PATH.reorder));
}
