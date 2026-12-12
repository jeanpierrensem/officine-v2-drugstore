import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n.service';
import { CentralStockScreen } from './central/central-stock';
import { ExpiryScreen } from './expiry/expiry';
import { InternalOrders } from './internal-orders/internal-orders';
import { InternalReceipts } from './internal-receipts/internal-receipts';
import { Movements } from './movements/movements';
import { PdvStockScreen } from './pdv/pdv-stock';
import { SupplierReturns } from './returns/returns';
import { STOCK_PATH } from './stock.models';

@Component({
  selector: 'app-stock',
  imports: [MatTabsModule, CentralStockScreen, PdvStockScreen, Movements, InternalOrders, InternalReceipts, ExpiryScreen, SupplierReturns],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>{{ i18n.t('menu.stock') }}</h1>
      <mat-tab-group animationDuration="0ms">
        @if (canCentral()) {
          <mat-tab [label]="i18n.t('stock.tab.central')">
            <ng-template matTabContent><app-central-stock /></ng-template>
          </mat-tab>
        }
        @if (canReceipts()) {
          <mat-tab [label]="i18n.t('stock.tab.receipts')">
            <ng-template matTabContent><app-internal-receipts /></ng-template>
          </mat-tab>
        }
        @if (canCentral()) {
          <mat-tab [label]="i18n.t('stock.tab.expiry')">
            <ng-template matTabContent><app-expiry /></ng-template>
          </mat-tab>
        }
        @if (canReturns()) {
          <mat-tab [label]="i18n.t('stock.tab.returns')">
            <ng-template matTabContent><app-supplier-returns /></ng-template>
          </mat-tab>
        }
        @if (canPdv()) {
          <mat-tab [label]="i18n.t('stock.tab.pdv')">
            <ng-template matTabContent><app-pdv-stock /></ng-template>
          </mat-tab>
        }
        @if (canOrders()) {
          <mat-tab [label]="i18n.t('stock.tab.orders')">
            <ng-template matTabContent><app-internal-orders /></ng-template>
          </mat-tab>
        }
        @if (canMovements()) {
          <mat-tab [label]="i18n.t('stock.tab.movements')">
            <ng-template matTabContent><app-movements /></ng-template>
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
export class Stock {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  /** `screenAllowed` couvre le code et ses sous-codes : le droit « receipts » est un enfant de « central ». */
  protected readonly canCentral = computed(() => this.auth.pathAllowed(STOCK_PATH.central) || this.auth.pathAllowed(STOCK_PATH.centralManage));
  protected readonly canReceipts = computed(() => this.auth.screenAllowed(STOCK_PATH.receipts));
  protected readonly canPdv = computed(() => this.auth.pathAllowed(STOCK_PATH.pdv) || this.auth.pathAllowed(STOCK_PATH.pdvManage));
  protected readonly canOrders = computed(() => this.auth.screenAllowed(STOCK_PATH.orders));
  protected readonly canReturns = computed(() => this.auth.screenAllowed(STOCK_PATH.returns));
  protected readonly canMovements = computed(() => this.auth.screenAllowed(STOCK_PATH.movements));
}
