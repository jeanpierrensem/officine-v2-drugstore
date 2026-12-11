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
import { Ui } from '../../../shared/ui.service';
import { BatchesApi, ProductsLookupApi, ProvidersApi } from '../referential.api';
import { Batch, BatchRequest, Provider, REF_PATH } from '../referential.models';

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

@Component({
  selector: 'app-batches',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
  ],
  templateUrl: './batches.html',
  styleUrl: '../referential-crud.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Batches {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(BatchesApi);
  private readonly providersApi = inject(ProvidersApi);
  private readonly productsApi = inject(ProductsLookupApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['number', 'expiry', 'quantity', 'provider'];
  protected readonly items = signal<Batch[]>([]);
  protected readonly providers = signal<Provider[]>([]);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly today = today();

  protected readonly canManage = computed(() => this.auth.pathAllowed(REF_PATH.batchesManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(REF_PATH.batchesDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    number: ['', [Validators.required, Validators.maxLength(100)]],
    expiredDate: ['', Validators.required],
    quantity: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    providerId: [null as number | null],
  });

  protected readonly selected = computed(() => this.items().find((b) => b.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q
      ? this.items().filter((b) => [b.number, b.expiredDate, b.provider?.label, b.provider?.code].some((v) => v?.toLowerCase().includes(q)))
      : this.items();
  });

  constructor() {
    this.reload();
  }

  protected providerLabel(b: Batch): string {
    return b.provider?.label || b.provider?.code || '';
  }

  protected providerName(p: Provider): string {
    return p.designation || p.code;
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    forkJoin({
      batches: this.api.list(),
      // La liste des fournisseurs n'est qu'un confort de saisie : son échec ne doit pas bloquer les lots.
      providers: this.providersApi.list().pipe(catchError(() => of([] as Provider[]))),
    }).subscribe({
      next: ({ batches, providers }) => {
        this.items.set(batches);
        this.providers.set(providers);
        this.loading.set(false);
        const b = batches.find((x) => x.id === selectId);
        if (b) {
          this.select(b);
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

  protected select(b: Batch): void {
    this.selectedId.set(b.id);
    this.form.reset({
      number: b.number ?? '',
      expiredDate: b.expiredDate ?? '',
      quantity: b.quantity ?? 0,
      providerId: b.provider?.id ?? null,
    });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({ number: '', expiredDate: '', quantity: 0, providerId: null });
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
    const dto: BatchRequest = {
      number: v.number.trim(),
      expiredDate: v.expiredDate,
      quantity: Number(v.quantity),
      providerId: v.providerId,
    };
    const id = this.selectedId();
    this.busy.set(true);
    (id === null ? this.api.create(dto) : this.api.update({ ...dto, id })).subscribe({
      next: (b) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(b.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected remove(): void {
    const b = this.selected();
    if (!b) {
      return;
    }
    this.ui.confirm(this.i18n.t('ref.batches.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.delete(b.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload();
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }

  protected viewProducts(): void {
    const b = this.selected();
    if (!b) {
      return;
    }
    this.productsApi.by('by-batch', b.id).subscribe({
      next: (rows) =>
        this.ui.table({
          title: `${this.i18n.t('ref.productsOf')} ${b.number}`,
          rows,
          columns: [
            { header: this.i18n.t('ref.product.name'), value: (p) => p.name },
            { header: this.i18n.t('ref.product.codeBar'), value: (p) => p.codeBar ?? '' },
            { header: this.i18n.t('ref.product.category'), value: (p) => p.category?.label ?? '' },
            { header: this.i18n.t('ref.product.stock'), value: (p) => (p.stockQuantity == null ? '' : String(p.stockQuantity)) },
          ],
        }),
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }
}
