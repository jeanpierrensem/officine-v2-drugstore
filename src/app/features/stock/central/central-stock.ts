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
import { CentralStockApi } from '../stock.api';
import { CentralStock, CentralStockRequest, MOVEMENT_TYPES, STOCK_PATH } from '../stock.models';

@Component({
  selector: 'app-central-stock',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './central-stock.html',
  styleUrl: '../../procurement/orders/orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CentralStockScreen {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly auth = inject(AuthService);
  private readonly api = inject(CentralStockApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['store', 'product', 'batch', 'available', 'cost', 'sell', 'margin', 'reserved', 'threshold', 'status'];
  protected readonly types = MOVEMENT_TYPES;
  protected readonly items = signal<CentralStock[]>([]);
  protected readonly storeFilter = signal<number | null>(null);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(STOCK_PATH.centralManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(STOCK_PATH.centralDelete));
  protected readonly canAdjust = computed(() => this.auth.pathAllowed(STOCK_PATH.centralAdjust));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    magasinCentralId: [null as number | null, Validators.required],
    productId: [null as number | null, Validators.required],
    batchId: [null as number | null, Validators.required],
    qteDisponible: [0, [Validators.required, Validators.min(0)]],
    qteReservee: [0, [Validators.min(0)]],
    qteSeuilAlerte: [0, [Validators.min(0)]],
    costPrice: [null as number | null, [Validators.min(0)]],
    sellPrice: [null as number | null, [Validators.min(0)]],
  });

  protected readonly adjustForm = inject(FormBuilder).nonNullable.group({
    delta: [0, [Validators.required, (c: { value: number }) => (Number(c.value) === 0 ? { zero: true } : null)]],
    typeMouvement: ['AJUSTEMENT_INVENTAIRE' as string, Validators.required],
    commentaire: ['', Validators.maxLength(500)],
  });

  protected readonly selected = computed(() => this.items().find((s) => s.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q
      ? this.items().filter((s) =>
          [this.lookups.product(s.productId), s.batchNumber, this.lookups.store(s.magasinCentralId)].some((v) => v?.toLowerCase().includes(q)),
        )
      : this.items();
  });

  constructor() {
    this.lookups.load();
    this.reload();
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v, this.i18n.lang());
  }

  /** Statut d'alerte : rupture, sous le seuil, ou OK. */
  protected status(s: CentralStock): 'out' | 'low' | 'ok' {
    if (s.qteDisponible <= 0) {
      return 'out';
    }
    return s.qteSeuilAlerte != null && s.qteSeuilAlerte > 0 && s.qteDisponible <= s.qteSeuilAlerte ? 'low' : 'ok';
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    const storeId = this.storeFilter();
    (storeId === null ? this.api.list() : this.api.byStore(storeId)).subscribe({
      next: (rows) => {
        this.items.set(rows);
        this.loading.set(false);
        const s = rows.find((x) => x.id === selectId);
        if (s) {
          this.select(s);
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

  protected setStore(id: number | null): void {
    this.storeFilter.set(id);
    this.reload();
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected select(s: CentralStock): void {
    this.selectedId.set(s.id);
    this.form.reset({
      magasinCentralId: s.magasinCentralId,
      productId: s.productId,
      batchId: s.batchId ?? null,
      qteDisponible: s.qteDisponible,
      qteReservee: s.qteReservee ?? 0,
      qteSeuilAlerte: s.qteSeuilAlerte ?? 0,
      costPrice: s.costPrice ?? null,
      sellPrice: s.sellPrice ?? null,
    });
    this.adjustForm.reset({ delta: 0, typeMouvement: 'AJUSTEMENT_INVENTAIRE', commentaire: '' });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({
      magasinCentralId: this.storeFilter(),
      productId: null,
      batchId: null,
      qteDisponible: 0,
      qteReservee: 0,
      qteSeuilAlerte: 0,
      costPrice: null,
      sellPrice: null,
    });
    this.adjustForm.reset({ delta: 0, typeMouvement: 'AJUSTEMENT_INVENTAIRE', commentaire: '' });
  }

  protected save(): void {
    if (this.form.invalid || this.busy() || !this.canManage()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const dto: CentralStockRequest = {
      magasinCentralId: v.magasinCentralId as number,
      productId: v.productId as number,
      batchId: v.batchId as number,
      qteDisponible: Number(v.qteDisponible),
      qteReservee: Number(v.qteReservee) || 0,
      qteSeuilAlerte: Number(v.qteSeuilAlerte) || 0,
      costPrice: v.costPrice === null ? null : Number(v.costPrice),
      sellPrice: v.sellPrice === null ? null : Number(v.sellPrice),
    };
    const id = this.selectedId();
    this.busy.set(true);
    (id === null ? this.api.create(dto) : this.api.update({ ...dto, id })).subscribe({
      next: (s) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(s.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected adjust(): void {
    const s = this.selected();
    if (!s || s.batchId == null || this.adjustForm.invalid || this.busy() || !this.canAdjust()) {
      this.adjustForm.markAllAsTouched();
      return;
    }
    const v = this.adjustForm.getRawValue();
    this.busy.set(true);
    this.api
      .adjust({
        magasinCentralId: s.magasinCentralId,
        productId: s.productId,
        batchId: s.batchId,
        delta: Number(v.delta),
        typeMouvement: v.typeMouvement as (typeof MOVEMENT_TYPES)[number],
        referenceType: 'MANUEL',
        commentaire: v.commentaire.trim() || null,
        userId: this.auth.profile()?.id ?? null,
      })
      .subscribe({
        next: (r) => {
          this.busy.set(false);
          this.ui.info(this.i18n.t('stock.adjusted'));
          this.reload(r.id);
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.ui.error(errorMessage(e));
        },
      });
  }

  protected remove(): void {
    const s = this.selected();
    if (!s) {
      return;
    }
    this.ui.confirm(this.i18n.t('stock.central.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.delete(s.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload();
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }
}
