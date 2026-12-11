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
import { Ui } from '../../../shared/ui.service';
import { OrdersApi, ReceiptsApi } from '../procurement.api';
import { APP_PATH, Order, OrderLine, Receipt, ReceiptRequest } from '../procurement.models';
import { forkJoin } from 'rxjs';

/** Date/heure locale au format attendu par <input type="datetime-local">. */
function nowLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-receipts',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './receipts.html',
  styleUrl: '../orders/orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Receipts {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(ReceiptsApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['line', 'received', 'missing', 'date', 'user', 'observation'];
  protected readonly items = signal<Receipt[]>([]);
  protected readonly orders = signal<Order[]>([]);
  protected readonly orderLines = signal<OrderLine[]>([]);
  protected readonly orderId = signal<number | null>(null);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(APP_PATH.receiptsManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(APP_PATH.receiptsDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    ordersDetailsId: [null as number | null, Validators.required],
    receivedQuantity: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    missingQuantity: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    date: [nowLocal(), Validators.required],
    observation: ['', Validators.maxLength(2000)],
  });

  protected readonly selected = computed(() => this.items().find((r) => r.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q
      ? this.items().filter((r) => [r.ordersDetails?.label, r.observation, r.user?.label].some((v) => v?.toLowerCase().includes(q)))
      : this.items();
  });

  /** Quantité commandée de la ligne choisie (aide à calculer le manquant). */
  protected readonly orderedQty = signal<number | null>(null);

  constructor() {
    this.reload();
  }

  protected lineLabel(r: Receipt): string {
    return r.ordersDetails?.label || (r.ordersDetails ? `#${r.ordersDetails.id}` : '');
  }

  protected orderLineLabel(l: OrderLine): string {
    return `${l.product?.label || l.product?.code || `#${l.id}`} — ${l.quantity}`;
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    forkJoin({ receipts: this.api.list(), orders: this.ordersApi.list() }).subscribe({
      next: ({ receipts, orders }) => {
        this.items.set(receipts);
        this.orders.set(orders);
        this.loading.set(false);
        const r = receipts.find((x) => x.id === selectId);
        if (r) {
          this.select(r);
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

  protected select(r: Receipt): void {
    this.selectedId.set(r.id);
    this.orderId.set(null);
    this.orderLines.set([]);
    this.orderedQty.set(null);
    this.form.reset({
      ordersDetailsId: r.ordersDetails?.id ?? null,
      receivedQuantity: r.receivedQuantity,
      missingQuantity: r.missingQuantity,
      date: (r.date ?? nowLocal()).slice(0, 16),
      observation: r.observation ?? '',
    });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.orderId.set(null);
    this.orderLines.set([]);
    this.orderedQty.set(null);
    this.form.reset({ ordersDetailsId: null, receivedQuantity: 0, missingQuantity: 0, date: nowLocal(), observation: '' });
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected pickOrder(id: number | null): void {
    this.orderId.set(id);
    this.orderLines.set([]);
    this.orderedQty.set(null);
    this.form.controls.ordersDetailsId.setValue(null);
    if (id === null) {
      return;
    }
    this.ordersApi.lines(id).subscribe({
      next: (rows) => this.orderLines.set(rows),
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }

  protected pickLine(lineId: number): void {
    const l = this.orderLines().find((x) => x.id === lineId);
    this.orderedQty.set(l?.quantity ?? null);
    if (l) {
      this.form.patchValue({ receivedQuantity: l.quantity, missingQuantity: 0 });
    }
  }

  /** Le manquant se déduit de la quantité reçue lorsqu'on connaît la quantité commandée. */
  protected onReceivedChange(): void {
    const ordered = this.orderedQty();
    if (ordered === null) {
      return;
    }
    const received = Number(this.form.controls.receivedQuantity.value) || 0;
    this.form.controls.missingQuantity.setValue(Math.max(0, ordered - received));
  }

  protected save(): void {
    if (this.form.invalid || this.busy() || !this.canManage()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const dto: ReceiptRequest = {
      ordersDetailsId: v.ordersDetailsId as number,
      receivedQuantity: Number(v.receivedQuantity),
      missingQuantity: Number(v.missingQuantity),
      date: v.date.length === 16 ? `${v.date}:00` : v.date,
      observation: v.observation.trim() || null,
      userId: this.selected()?.user?.id ?? this.auth.profile()?.id ?? null,
    };
    const id = this.selectedId();
    this.busy.set(true);
    (id === null ? this.api.create(dto) : this.api.update({ ...dto, id })).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(r.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected remove(): void {
    const r = this.selected();
    if (!r) {
      return;
    }
    this.ui.confirm(this.i18n.t('proc.receipts.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.delete(r.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload();
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }
}
