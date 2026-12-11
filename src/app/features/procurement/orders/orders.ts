import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { catchError, forkJoin, of } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney, todayIso } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { ProvidersApi } from '../../referential/referential.api';
import { Provider } from '../../referential/referential.models';
import { OrdersApi, ProductsApi } from '../procurement.api';
import {
  APP_PATH,
  ORDER_STATUSES,
  Order,
  OrderLine,
  OrderLineRequest,
  OrderRequest,
  OrderStatus,
  Product,
} from '../procurement.models';

/** Total d'une ligne : quantité × prix unitaire, remise en pourcentage (cohérent avec les données du backend). */
export function lineTotal(quantity: number, unitPrice: number, discountPct: number): number {
  return Math.round((quantity * unitPrice * (100 - discountPct)) / 100);
}

@Component({
  selector: 'app-orders',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './orders.html',
  styleUrl: './orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Orders {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(OrdersApi);
  private readonly providersApi = inject(ProvidersApi);
  private readonly productsApi = inject(ProductsApi);
  private readonly ui = inject(Ui);

  protected readonly statuses = ORDER_STATUSES;
  protected readonly columns = ['number', 'date', 'provider', 'statut'];
  protected readonly lineColumns = ['product', 'quantity', 'unitPrice', 'discount', 'total', 'actions'];

  protected readonly items = signal<Order[]>([]);
  protected readonly providers = signal<Provider[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly lines = signal<OrderLine[]>([]);
  protected readonly search = signal('');
  protected readonly statusFilter = signal<OrderStatus | null>(null);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly editingLineId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(APP_PATH.ordersManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(APP_PATH.ordersDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    number: ['', [Validators.required, Validators.maxLength(100)]],
    orderDate: [todayIso(), Validators.required],
    providerId: [null as number | null],
    statut: ['NON' as OrderStatus, Validators.required],
    description: ['', Validators.maxLength(2000)],
  });

  protected readonly lineForm = inject(FormBuilder).nonNullable.group({
    productId: [null as number | null, Validators.required],
    quantity: [1, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
    unitPrice: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    discount: [0, [Validators.required, Validators.min(0), Validators.max(100), Validators.pattern(/^\d+$/)]],
  });

  protected readonly selected = computed(() => this.items().find((o) => o.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.statusFilter();
    return this.items().filter(
      (o) =>
        (st === null || o.statut === st) &&
        (!q || [o.number, o.orderDate, o.description, o.provider?.label, o.user?.label].some((v) => v?.toLowerCase().includes(q))),
    );
  });
  protected readonly orderTotal = computed(() => this.lines().reduce((sum, l) => sum + l.totalPrice, 0));

  constructor() {
    this.reload();
  }

  protected money(v: number): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected providerName(p: Provider): string {
    return p.designation || p.code;
  }

  protected statusLabel(s: OrderStatus): string {
    return this.i18n.t(`proc.status.${s}`);
  }

  /** Total de la ligne en cours de saisie. */
  protected previewTotal(): number {
    const v = this.lineForm.getRawValue();
    return lineTotal(Number(v.quantity) || 0, Number(v.unitPrice) || 0, Number(v.discount) || 0);
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    forkJoin({
      orders: this.api.list(),
      providers: this.providersApi.list().pipe(catchError(() => of([] as Provider[]))),
      products: this.productsApi.list().pipe(catchError(() => of([] as Product[]))),
    }).subscribe({
      next: ({ orders, providers, products }) => {
        this.items.set(orders);
        this.providers.set(providers);
        this.products.set(products);
        this.loading.set(false);
        const o = orders.find((x) => x.id === selectId);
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

  protected select(o: Order): void {
    this.selectedId.set(o.id);
    this.form.reset({
      number: o.number ?? '',
      orderDate: o.orderDate ?? todayIso(),
      providerId: o.provider?.id ?? null,
      statut: o.statut,
      description: o.description ?? '',
    });
    this.resetLineForm();
    this.loadLines(o.id);
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({ number: '', orderDate: todayIso(), providerId: null, statut: 'NON', description: '' });
    this.lines.set([]);
    this.resetLineForm();
  }

  private loadLines(orderId: number): void {
    this.api.lines(orderId).subscribe({
      next: (rows) => {
        if (this.selectedId() === orderId) {
          this.lines.set(rows);
        }
      },
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected save(): void {
    if (this.form.invalid || this.busy() || !this.canManage()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const dto: OrderRequest = {
      number: v.number.trim(),
      orderDate: v.orderDate,
      description: v.description.trim() || null,
      statut: v.statut,
      providerId: v.providerId,
      // L'utilisateur connecté est enregistré comme demandeur d'une nouvelle commande.
      userId: this.selected()?.user?.id ?? this.auth.profile()?.id ?? null,
    };
    const id = this.selectedId();
    this.busy.set(true);
    (id === null ? this.api.create(dto) : this.api.update({ ...dto, id })).subscribe({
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

  protected remove(): void {
    const o = this.selected();
    if (!o) {
      return;
    }
    this.ui.confirm(this.i18n.t('proc.orders.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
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

  // ---------- Lignes ----------

  private resetLineForm(): void {
    this.editingLineId.set(null);
    this.lineForm.reset({ productId: null, quantity: 1, unitPrice: 0, discount: 0 });
  }

  protected productName(l: OrderLine): string {
    return l.product?.label || l.product?.code || (l.product ? `#${l.product.id}` : '');
  }

  protected editLine(l: OrderLine): void {
    this.editingLineId.set(l.id);
    this.lineForm.reset({
      productId: l.product?.id ?? null,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      discount: l.discount,
    });
  }

  protected cancelLineEdit(): void {
    this.resetLineForm();
  }

  protected saveLine(): void {
    const order = this.selected();
    if (!order || this.lineForm.invalid || this.busy() || !this.canManage()) {
      this.lineForm.markAllAsTouched();
      return;
    }
    const v = this.lineForm.getRawValue();
    const quantity = Number(v.quantity);
    const unitPrice = Number(v.unitPrice);
    const discount = Number(v.discount);
    const dto: OrderLineRequest = {
      ordersId: order.id,
      productId: v.productId as number,
      quantity,
      unitPrice,
      discount,
      totalPrice: lineTotal(quantity, unitPrice, discount),
    };
    const lineId = this.editingLineId();
    this.busy.set(true);
    (lineId === null ? this.api.createLine(dto) : this.api.updateLine({ ...dto, id: lineId })).subscribe({
      next: () => {
        this.busy.set(false);
        this.resetLineForm();
        this.loadLines(order.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected removeLine(l: OrderLine): void {
    const order = this.selected();
    if (!order) {
      return;
    }
    this.ui.confirm(this.i18n.t('proc.orders.confirmDeleteLine'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.deleteLine(l.id).subscribe({
        next: () => {
          if (this.editingLineId() === l.id) {
            this.resetLineForm();
          }
          this.loadLines(order.id);
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }
}
