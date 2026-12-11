import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { StockLookups } from '../stock-lookups';
import { InternalOrdersApi } from '../stock.api';
import {
  INTERNAL_STATUSES,
  InternalOrder,
  InternalOrderLineRequest,
  InternalOrderRequest,
  InternalOrderStatus,
  STOCK_PATH,
} from '../stock.models';

/** Ligne en cours d'édition (brouillon local, envoyée avec l'en-tête à l'enregistrement). */
interface DraftLine {
  productId: number;
  quantity: number;
  unitPrice: number | null;
  batchId: number | null;
}

@Component({
  selector: 'app-internal-orders',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './internal-orders.html',
  styleUrl: '../../procurement/orders/orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InternalOrders {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly auth = inject(AuthService);
  private readonly api = inject(InternalOrdersApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['number', 'date', 'outlet', 'store', 'status'];
  protected readonly lineColumns = ['product', 'qty', 'delivered', 'price', 'actions'];
  protected readonly statuses = INTERNAL_STATUSES;

  protected readonly items = signal<InternalOrder[]>([]);
  protected readonly outletFilter = signal<number | null>(null);
  protected readonly statusFilter = signal<InternalOrderStatus | null>(null);
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly lines = signal<DraftLine[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canDraft = computed(() => this.auth.pathAllowed(STOCK_PATH.ordersDraft));
  protected readonly canManage = computed(() => this.auth.pathAllowed(STOCK_PATH.ordersManage));
  protected readonly canSend = computed(() => this.auth.pathAllowed(STOCK_PATH.ordersSend));
  protected readonly canComplete = computed(() => this.auth.pathAllowed(STOCK_PATH.ordersComplete));
  protected readonly canCancel = computed(() => this.auth.pathAllowed(STOCK_PATH.ordersCancel));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(STOCK_PATH.ordersDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    pointDeVenteId: [null as number | null, Validators.required],
    magasinCentralId: [null as number | null, Validators.required],
    commentaire: ['', Validators.maxLength(2000)],
  });

  protected readonly lineForm = inject(FormBuilder).nonNullable.group({
    productId: [null as number | null, Validators.required],
    quantity: [1, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
    unitPrice: [null as number | null, Validators.min(0)],
  });

  protected readonly selected = computed(() => this.items().find((o) => o.id === this.selectedId()) ?? null);
  /** Un bon n'est modifiable que tant qu'il est brouillon (ou en cours de création). */
  protected readonly editable = computed(() => {
    const s = this.selected();
    return s === null ? this.canDraft() : s.statut === 'BROUILLON' && this.canManage();
  });
  protected readonly total = computed(() => this.lines().reduce((sum, l) => sum + l.quantity * (l.unitPrice ?? 0), 0));

  constructor() {
    this.lookups.load();
    this.reload();
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected setStatus(s: InternalOrderStatus | null): void {
    this.statusFilter.set(s);
    this.reload();
  }

  protected setOutlet(id: number | null): void {
    this.outletFilter.set(id);
    this.reload();
  }

  protected setDate(which: 'from' | 'to', event: Event): void {
    (which === 'from' ? this.from : this.to).set((event.target as HTMLInputElement).value);
    this.reload();
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    this.api
      .filter({
        pointDeVenteId: this.outletFilter(),
        statut: this.statusFilter(),
        from: this.from() || null,
        to: this.to() || null,
      })
      .subscribe({
        next: (rows) => {
          this.items.set(rows);
          this.loading.set(false);
          const o = rows.find((x) => x.id === selectId);
          if (o) {
            this.select(o);
          } else {
            this.clear();
          }
        },
        error: (e: unknown) => {
          this.loading.set(false);
          this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
        },
      });
  }

  protected select(o: InternalOrder): void {
    this.selectedId.set(o.id);
    this.form.reset({
      pointDeVenteId: o.pointDeVente?.id ?? null,
      magasinCentralId: o.magasinCentral?.id ?? null,
      commentaire: o.commentaire ?? '',
    });
    this.lines.set(
      (o.lines ?? []).map((l) => ({
        productId: l.product?.id ?? 0,
        quantity: l.quantity,
        unitPrice: l.unitPrice ?? null,
        batchId: l.batch?.id ?? null,
      })),
    );
    this.deliveredByProduct.set(new Map((o.lines ?? []).map((l) => [l.product?.id ?? 0, l.quantityDelivered ?? 0])));
    this.resetLineForm();
  }

  protected readonly deliveredByProduct = signal(new Map<number, number>());

  protected clear(): void {
    this.selectedId.set(null);
    this.lines.set([]);
    this.deliveredByProduct.set(new Map());
    this.form.reset({ pointDeVenteId: this.outletFilter(), magasinCentralId: null, commentaire: '' });
    this.resetLineForm();
  }

  private resetLineForm(): void {
    this.lineForm.reset({ productId: null, quantity: 1, unitPrice: null });
  }

  /** Choisir un point de vente présélectionne le magasin central du même site. */
  protected onOutletChange(outletId: number): void {
    const outlet = this.lookups.outlets().find((o) => o.id === outletId);
    const store = this.lookups.stores().find((s) => s.siteId === outlet?.siteId);
    if (store && !this.form.controls.magasinCentralId.value) {
      this.form.controls.magasinCentralId.setValue(store.id);
    }
  }

  protected addLine(): void {
    if (this.lineForm.invalid || !this.editable()) {
      this.lineForm.markAllAsTouched();
      return;
    }
    const v = this.lineForm.getRawValue();
    const productId = v.productId as number;
    const qty = Number(v.quantity);
    const price = v.unitPrice === null ? null : Number(v.unitPrice);
    this.lines.update((ls) => {
      const i = ls.findIndex((l) => l.productId === productId);
      return i < 0
        ? [...ls, { productId, quantity: qty, unitPrice: price, batchId: null }]
        : ls.map((l, k) => (k === i ? { ...l, quantity: l.quantity + qty, unitPrice: price ?? l.unitPrice } : l));
    });
    this.resetLineForm();
  }

  protected removeLine(index: number): void {
    this.lines.update((ls) => ls.filter((_, i) => i !== index));
  }

  /** Propose les produits sous le seuil d'alerte du point de vente. */
  protected suggest(): void {
    const outletId = this.form.controls.pointDeVenteId.value;
    if (outletId === null || !this.editable()) {
      this.form.controls.pointDeVenteId.markAsTouched();
      return;
    }
    this.api.suggest(outletId).subscribe({
      next: (rows) => {
        if (!rows.length) {
          this.ui.info(this.i18n.t('stock.orders.noSuggestion'));
          return;
        }
        this.lines.update((ls) => {
          const known = new Set(ls.map((l) => l.productId));
          return [
            ...ls,
            ...rows.filter((r) => !known.has(r.productId)).map((r) => ({ productId: r.productId, quantity: r.quantity, unitPrice: null, batchId: null })),
          ];
        });
      },
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }

  private toRequest(statut: InternalOrderStatus | undefined): InternalOrderRequest | null {
    const v = this.form.getRawValue();
    const outlet = this.lookups.outlets().find((o) => o.id === v.pointDeVenteId);
    const userId = this.auth.profile()?.id;
    const current = this.selected();
    const siteId = current?.site?.id ?? outlet?.siteId;
    if (v.pointDeVenteId === null || v.magasinCentralId === null || siteId === undefined || userId === undefined) {
      return null;
    }
    const lines: InternalOrderLineRequest[] = this.lines().map((l) => ({
      productId: l.productId,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      batchId: l.batchId,
    }));
    return {
      pointDeVenteId: v.pointDeVenteId,
      magasinCentralId: v.magasinCentralId,
      siteId,
      userId: current?.user?.id ?? userId,
      commentaire: v.commentaire.trim() || null,
      statut,
      lines,
    };
  }

  protected save(): void {
    if (this.form.invalid || this.busy() || !this.editable()) {
      this.form.markAllAsTouched();
      return;
    }
    if (!this.lines().length) {
      this.ui.error(this.i18n.t('stock.orders.noLines'));
      return;
    }
    const current = this.selected();
    const dto = this.toRequest(current ? current.statut : 'BROUILLON');
    if (!dto) {
      this.ui.error(this.i18n.t('stock.orders.incomplete'));
      return;
    }
    this.busy.set(true);
    (current ? this.api.update({ ...dto, id: current.id, number: current.number, orderDate: current.orderDate }) : this.api.create(dto)).subscribe({
      next: (o) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(o.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  /** Transition du workflow : on renvoie le bon (en-tête + lignes) avec le nouveau statut. */
  protected transition(target: InternalOrderStatus): void {
    const current = this.selected();
    if (!current || this.busy()) {
      return;
    }
    const dto = this.toRequest(target);
    if (!dto) {
      this.ui.error(this.i18n.t('stock.orders.incomplete'));
      return;
    }
    if (target === 'ENVOYE' && !this.lines().length) {
      this.ui.error(this.i18n.t('stock.orders.noLines'));
      return;
    }
    this.ui.confirm(this.i18n.t('stock.orders.confirm.' + target), this.i18n.t('common.confirm')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.busy.set(true);
      this.api.update({ ...dto, id: current.id, number: current.number, orderDate: current.orderDate }).subscribe({
        next: (o) => {
          this.busy.set(false);
          this.ui.info(this.i18n.t('stock.orders.done.' + target));
          this.reload(o.id);
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.ui.error(errorMessage(e));
        },
      });
    });
  }

  protected remove(): void {
    const o = this.selected();
    if (!o) {
      return;
    }
    this.ui.confirm(this.i18n.t('stock.orders.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.delete(o.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload();
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }

  protected delivered(l: DraftLine): number | null {
    return this.deliveredByProduct().get(l.productId) ?? null;
  }
}
