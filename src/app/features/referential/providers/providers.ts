import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { Ui } from '../../../shared/ui.service';
import { BatchesApi, ProvidersApi } from '../referential.api';
import { Provider, ProviderRequest, REF_PATH } from '../referential.models';

@Component({
  selector: 'app-providers',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatTableModule],
  templateUrl: './providers.html',
  styleUrl: '../referential-crud.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Providers {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(ProvidersApi);
  private readonly batchesApi = inject(BatchesApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['code', 'designation', 'address', 'phone', 'email', 'lead'];
  protected readonly items = signal<Provider[]>([]);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(REF_PATH.providersManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(REF_PATH.providersDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(100)]],
    designation: ['', Validators.maxLength(500)],
    address: ['', Validators.maxLength(500)],
    phoneNumber: ['', Validators.maxLength(50)],
    email: ['', [Validators.email, Validators.maxLength(255)]],
    leadTimeDays: [null as number | null, [Validators.min(0), Validators.max(90)]],
  });

  protected readonly selected = computed(() => this.items().find((p) => p.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q
      ? this.items().filter((p) =>
          [p.code, p.designation, p.address, p.phoneNumber, p.email].some((v) => v?.toLowerCase().includes(q)),
        )
      : this.items();
  });

  constructor() {
    this.reload();
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    this.api.list().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
        const p = list.find((x) => x.id === selectId);
        if (p) {
          this.select(p);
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

  protected select(p: Provider): void {
    this.selectedId.set(p.id);
    this.form.reset({
      code: p.code ?? '',
      designation: p.designation ?? '',
      address: p.address ?? '',
      phoneNumber: p.phoneNumber ?? '',
      email: p.email ?? '',
      leadTimeDays: p.leadTimeDays ?? null,
    });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({ code: '', designation: '', address: '', phoneNumber: '', email: '', leadTimeDays: null });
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
    const dto: ProviderRequest = {
      code: v.code.trim(),
      designation: v.designation.trim() || null,
      address: v.address.trim() || null,
      phoneNumber: v.phoneNumber.trim() || null,
      email: v.email.trim() || null,
      leadTimeDays: v.leadTimeDays === null || v.leadTimeDays === undefined ? null : Math.floor(Number(v.leadTimeDays)),
    };
    const id = this.selectedId();
    this.busy.set(true);
    (id === null ? this.api.create(dto) : this.api.update({ ...dto, id })).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(p.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected remove(): void {
    const p = this.selected();
    if (!p) {
      return;
    }
    this.ui.confirm(this.i18n.t('ref.providers.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.delete(p.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload();
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }

  protected viewLots(): void {
    const p = this.selected();
    if (!p) {
      return;
    }
    this.batchesApi.byProvider(p.id).subscribe({
      next: (rows) =>
        this.ui.table({
          title: `${this.i18n.t('ref.providers.lotsOf')} ${p.designation || p.code}`,
          rows,
          columns: [
            { header: this.i18n.t('ref.batches.number'), value: (b) => b.number },
            { header: this.i18n.t('ref.batches.expiry'), value: (b) => b.expiredDate },
            { header: this.i18n.t('ref.batches.quantity'), value: (b) => String(b.quantity) },
          ],
        }),
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }
}
