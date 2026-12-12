import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { Ui } from '../../../shared/ui.service';
import { StockLookups } from '../stock-lookups';
import { CentralStockApi, InternalOrdersApi } from '../stock.api';
import { fefoAllocations, sortFefo } from '../fefo';
import { CentralStock, InternalOrder, STOCK_PATH } from '../stock.models';

interface Allocation {
  batchId: number | null;
  quantity: number;
}

interface ProcessRow {
  lineId: number;
  productId: number;
  ordered: number;
  alreadyDelivered: number;
  allocations: Allocation[];
}

@Component({
  selector: 'app-internal-receipts',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './internal-receipts.html',
  styleUrl: '../../procurement/orders/orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InternalReceipts {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly auth = inject(AuthService);
  private readonly api = inject(InternalOrdersApi);
  private readonly stockApi = inject(CentralStockApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['number', 'date', 'outlet', 'status'];
  protected readonly storeId = signal<number | null>(null);
  protected readonly items = signal<InternalOrder[]>([]);
  protected readonly stock = signal<CentralStock[]>([]);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly rows = signal<ProcessRow[]>([]);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);

  protected readonly canReceive = computed(() => this.auth.pathAllowed(STOCK_PATH.receiptsReceive));
  protected readonly selected = computed(() => this.items().find((o) => o.id === this.selectedId()) ?? null);

  constructor() {
    this.lookups.load();
  }

  protected setStore(id: number | null): void {
    this.storeId.set(id);
    this.reload();
  }

  protected reload(): void {
    const id = this.storeId();
    this.selectedId.set(null);
    this.rows.set([]);
    if (id === null) {
      this.items.set([]);
      this.stock.set([]);
      return;
    }
    this.loading.set(true);
    this.api.inProgress(id).subscribe({
      next: (rows) => {
        this.items.set(rows);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
    this.stockApi.byStore(id).subscribe({
      next: (s) => this.stock.set(s),
      error: () => this.stock.set([]),
    });
  }

  /** Lots disponibles du magasin pour un produit (affichés avec la quantité en stock). */
  protected batchesFor(productId: number): CentralStock[] {
    return sortFefo(this.stock().filter((s) => s.productId === productId && s.batchId != null && s.qteDisponible > 0));
  }

  protected select(o: InternalOrder): void {
    this.selectedId.set(o.id);
    this.rows.set(
      (o.lines ?? []).map((l) => {
        const productId = l.product?.id ?? 0;
        const delivered = l.quantityDelivered ?? 0;
        const remaining = Math.max(0, l.quantity - delivered);
        // FEFO : on propose d'abord les lots qui expirent le plus tôt.
        const fefo = fefoAllocations(this.batchesFor(productId), remaining);
        return {
          lineId: l.id,
          productId,
          ordered: l.quantity,
          alreadyDelivered: delivered,
          allocations: remaining > 0 ? (fefo.length ? fefo : [{ batchId: null, quantity: remaining }]) : [],
        };
      }),
    );
  }

  protected available(productId: number, batchId: number | null): number {
    return this.stock().find((s) => s.productId === productId && s.batchId === batchId)?.qteDisponible ?? 0;
  }

  protected rowTotal(r: ProcessRow): number {
    return r.allocations.reduce((sum, a) => sum + (Number(a.quantity) || 0), 0);
  }

  protected setAlloc(rowIdx: number, allocIdx: number, patch: Partial<Allocation>): void {
    this.rows.update((rs) =>
      rs.map((r, i) =>
        i === rowIdx ? { ...r, allocations: r.allocations.map((a, k) => (k === allocIdx ? { ...a, ...patch } : a)) } : r,
      ),
    );
  }

  protected onQty(rowIdx: number, allocIdx: number, event: Event): void {
    this.setAlloc(rowIdx, allocIdx, { quantity: Math.max(0, Math.floor(Number((event.target as HTMLInputElement).value) || 0)) });
  }

  protected addAlloc(rowIdx: number): void {
    this.rows.update((rs) =>
      rs.map((r, i) => (i === rowIdx ? { ...r, allocations: [...r.allocations, { batchId: null, quantity: 0 }] } : r)),
    );
  }

  protected removeAlloc(rowIdx: number, allocIdx: number): void {
    this.rows.update((rs) =>
      rs.map((r, i) => (i === rowIdx ? { ...r, allocations: r.allocations.filter((_, k) => k !== allocIdx) } : r)),
    );
  }

  /** Message d'erreur de saisie, ou null si le traitement est cohérent. */
  private validate(): string | null {
    let any = false;
    for (const r of this.rows()) {
      const total = this.rowTotal(r);
      if (total > r.ordered - r.alreadyDelivered) {
        return this.i18n.t('stock.receipts.tooMuch');
      }
      for (const a of r.allocations) {
        if ((Number(a.quantity) || 0) > 0) {
          any = true;
          if (a.batchId === null) {
            return this.i18n.t('stock.receipts.batchRequired');
          }
          if (a.quantity > this.available(r.productId, a.batchId)) {
            return this.i18n.t('stock.receipts.insufficient');
          }
        }
      }
    }
    return any ? null : this.i18n.t('stock.receipts.nothing');
  }

  protected process(): void {
    const o = this.selected();
    if (!o || this.busy() || !this.canReceive()) {
      return;
    }
    const problem = this.validate();
    if (problem) {
      this.ui.error(problem);
      return;
    }
    this.ui.confirm(this.i18n.t('stock.receipts.confirm'), this.i18n.t('common.confirm')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.busy.set(true);
      this.api
        .process({
          bonId: o.id,
          lines: this.rows().map((r) => {
            const allocations = r.allocations
              .filter((a) => a.batchId !== null && (Number(a.quantity) || 0) > 0)
              .map((a) => ({ batchId: a.batchId as number, quantity: Number(a.quantity) }));
            return {
              lineId: r.lineId,
              quantityDelivered: allocations.reduce((s, a) => s + a.quantity, 0),
              batchAllocations: allocations,
            };
          }),
        })
        .subscribe({
          next: () => {
            this.busy.set(false);
            this.ui.info(this.i18n.t('stock.receipts.done'));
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
