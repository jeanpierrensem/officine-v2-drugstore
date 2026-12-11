import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { forkJoin } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { Ui } from '../../../shared/ui.service';
import { SalesOutletsApi, SitesApi } from '../organisation.api';
import { ORG_PATH, SalesOutlet, SalesOutletRequest, Site } from '../organisation.models';

@Component({
  selector: 'app-sales-outlets',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
  ],
  templateUrl: './sales-outlets.html',
  styleUrl: '../../referential/referential-crud.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalesOutlets {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(SalesOutletsApi);
  private readonly sitesApi = inject(SitesApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['site', 'code', 'libelle', 'adresse', 'phone', 'actif'];
  protected readonly items = signal<SalesOutlet[]>([]);
  protected readonly sites = signal<Site[]>([]);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(ORG_PATH.outletsManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(ORG_PATH.outletsDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    siteId: [null as number | null, Validators.required],
    code: ['', [Validators.required, Validators.maxLength(64)]],
    libelle: ['', [Validators.required, Validators.maxLength(255)]],
    adresse: ['', Validators.maxLength(500)],
    phone: ['', Validators.maxLength(64)],
    actif: [true],
  });

  protected readonly selected = computed(() => this.items().find((p) => p.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q
      ? this.items().filter((p) => [p.code, p.libelle, p.adresse ?? '', p.phone ?? '', this.siteLabel(p.siteId)].some((v) => v.toLowerCase().includes(q)))
      : this.items();
  });

  constructor() {
    this.reload();
  }

  protected siteLabel(id: number): string {
    const s = this.sites().find((x) => x.id === id);
    return s ? s.libelle || s.code : `#${id}`;
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    forkJoin({ outlets: this.api.list(), sites: this.sitesApi.list() }).subscribe({
      next: ({ outlets, sites }) => {
        this.items.set(outlets);
        this.sites.set(sites);
        this.loading.set(false);
        const p = outlets.find((x) => x.id === selectId);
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

  protected select(p: SalesOutlet): void {
    this.selectedId.set(p.id);
    this.form.reset({
      siteId: p.siteId,
      code: p.code ?? '',
      libelle: p.libelle ?? '',
      adresse: p.adresse ?? '',
      phone: p.phone ?? '',
      actif: p.actif,
    });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({ siteId: null, code: '', libelle: '', adresse: '', phone: '', actif: true });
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
    const dto: SalesOutletRequest = {
      siteId: v.siteId as number,
      code: v.code.trim(),
      libelle: v.libelle.trim(),
      adresse: v.adresse.trim() || null,
      phone: v.phone.trim() || null,
      actif: v.actif,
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
    this.ui.confirm(this.i18n.t('org.outlets.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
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
}
