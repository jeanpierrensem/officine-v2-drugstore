import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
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
import { CentralStoresApi, SitesApi } from '../organisation.api';
import { CentralStore, CentralStoreRequest, ORG_PATH, Site } from '../organisation.models';

@Component({
  selector: 'app-central-stores',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './central-stores.html',
  styleUrl: '../../referential/referential-crud.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CentralStores {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(CentralStoresApi);
  private readonly sitesApi = inject(SitesApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['site', 'code', 'libelle'];
  protected readonly items = signal<CentralStore[]>([]);
  protected readonly sites = signal<Site[]>([]);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(ORG_PATH.centralManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(ORG_PATH.centralDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    siteId: [null as number | null, Validators.required],
    code: ['', [Validators.required, Validators.maxLength(64)]],
    libelle: ['', [Validators.required, Validators.maxLength(255)]],
  });

  protected readonly selected = computed(() => this.items().find((m) => m.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q ? this.items().filter((m) => [m.code, m.libelle, this.siteLabel(m.siteId)].some((v) => v.toLowerCase().includes(q))) : this.items();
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
    forkJoin({ stores: this.api.list(), sites: this.sitesApi.list() }).subscribe({
      next: ({ stores, sites }) => {
        this.items.set(stores);
        this.sites.set(sites);
        this.loading.set(false);
        const m = stores.find((x) => x.id === selectId);
        if (m) {
          this.select(m);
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

  protected select(m: CentralStore): void {
    this.selectedId.set(m.id);
    this.form.reset({ siteId: m.siteId, code: m.code ?? '', libelle: m.libelle ?? '' });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({ siteId: null, code: '', libelle: '' });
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
    const dto: CentralStoreRequest = { siteId: v.siteId as number, code: v.code.trim(), libelle: v.libelle.trim() };
    const id = this.selectedId();
    this.busy.set(true);
    (id === null ? this.api.create(dto) : this.api.update({ ...dto, id })).subscribe({
      next: (m) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(m.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected remove(): void {
    const m = this.selected();
    if (!m) {
      return;
    }
    this.ui.confirm(this.i18n.t('org.stores.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.delete(m.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload();
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }
}
