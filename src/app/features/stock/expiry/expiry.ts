import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { AuthService } from '../../../core/auth/auth.service';
import { forkJoin } from 'rxjs';
import { CentralStockApi, PdvLotsApi, SupplierReturnsApi } from '../stock.api';
import { ExpiryAction, ExpiryAlert, STOCK_PATH } from '../stock.models';
import { alertKey, buildReturnRequests, isReturnable } from './return-drafts';

export const HORIZONS = [30, 60, 90, 180, 365];

/** Valeur totale à risque (lots sans prix de revient ignorés). */
export function totalAtRisk(rows: readonly ExpiryAlert[]): number {
  return rows.reduce((sum, r) => sum + (r.valueAtRisk ?? 0), 0);
}

/** Nombre de lots par action conseillée. */
export function countByAction(rows: readonly ExpiryAlert[]): Record<ExpiryAction, number> {
  const out: Record<ExpiryAction, number> = { WITHDRAW: 0, RETURN: 0, PROMOTE: 0, SELL_FIRST: 0 };
  for (const r of rows) {
    out[r.action] += 1;
  }
  return out;
}

@Component({
  selector: 'app-expiry',
  imports: [MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './expiry.html',
  styleUrls: ['../../procurement/orders/orders.css', './expiry.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpiryScreen {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(CentralStockApi);
  private readonly ui = inject(Ui);
  private readonly auth = inject(AuthService);
  private readonly returnsApi = inject(SupplierReturnsApi);
  private readonly lotsApi = inject(PdvLotsApi);

  protected readonly horizons = HORIZONS;
  protected readonly columns = ['select', 'product', 'location', 'batch', 'expiry', 'days', 'qty', 'sold', 'risk', 'value', 'action'];
  protected readonly rows = signal<ExpiryAlert[]>([]);
  protected readonly horizon = signal(90);
  protected readonly actionFilter = signal<ExpiryAction | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  protected readonly canRebuild = computed(() => this.auth.pathAllowed(STOCK_PATH.pdvAdjust));
  protected readonly canCreateReturn = computed(() => this.auth.pathAllowed(STOCK_PATH.returnsManage));

  protected readonly filtered = computed(() => {
    const f = this.actionFilter();
    return f ? this.rows().filter((r) => r.action === f) : this.rows();
  });
  protected readonly counts = computed(() => countByAction(this.rows()));
  protected readonly atRisk = computed(() => totalAtRisk(this.rows()));
  protected readonly selectedRows = computed(() => this.rows().filter((r) => this.selected().has(alertKey(r))));
  protected readonly actions: ExpiryAction[] = ['WITHDRAW', 'RETURN', 'PROMOTE', 'SELL_FIRST'];

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.api.expiryAlerts(this.horizon()).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.selected.set(new Set());
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }

  protected setHorizon(days: number): void {
    this.horizon.set(days);
    this.reload();
  }

  protected actionLabel(a: ExpiryAction): string {
    return this.i18n.t(`expiry.action.${a}`);
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected daysLabel(d: number): string {
    return d < 0 ? this.i18n.t('expiry.expired') : String(d);
  }

  protected returnable(r: ExpiryAlert): boolean {
    return isReturnable(r);
  }

  protected key(r: ExpiryAlert): string {
    return alertKey(r);
  }

  protected toggle(r: ExpiryAlert, checked: boolean): void {
    const next = new Set(this.selected());
    if (checked) {
      next.add(alertKey(r));
    } else {
      next.delete(alertKey(r));
    }
    this.selected.set(next);
  }

  protected selectedLabel(): string {
    return this.i18n.t('reorder.selected').replace('{n}', String(this.selected().size));
  }

  /** Crée un brouillon de retour par fournisseur et lieu de stock ; la validation (sortie de stock) se fait dans « Retours ». */
  protected createReturns(): void {
    const requests = buildReturnRequests(this.selectedRows());
    if (!requests.length || this.busy()) {
      return;
    }
    this.busy.set(true);
    forkJoin(requests.map((r) => this.returnsApi.create(r))).subscribe({
      next: (created) => {
        this.busy.set(false);
        this.selected.set(new Set());
        this.ui.info(this.i18n.t('expiry.returnsCreated').replace('{n}', String(created.length)));
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  /** Reprise du stock existant des points de vente : crée les lots manquants d'après l'historique. */
  protected rebuildLots(): void {
    if (this.busy() || !this.canRebuild()) {
      return;
    }
    this.ui.confirm(this.i18n.t('expiry.rebuildConfirm'), this.i18n.t('expiry.rebuild')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.busy.set(true);
      this.lotsApi.rebuild().subscribe({
        next: (r) => {
          this.busy.set(false);
          this.ui.info(this.i18n.t('expiry.rebuilt').replace('{n}', String(r.lotsCreated)));
          this.reload();
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.ui.error(errorMessage(e));
        },
      });
    });
  }
}
