import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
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
import { UsersApi } from '../../security/security.api';
import { AppUser } from '../../security/security.models';
import { CentralStoresApi, SitesApi } from '../organisation.api';
import { CentralStore, ORG_PATH, Site, SiteRequest } from '../organisation.models';

@Component({
  selector: 'app-sites',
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
  templateUrl: './sites.html',
  styleUrl: '../../referential/referential-crud.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sites {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(SitesApi);
  private readonly storesApi = inject(CentralStoresApi);
  private readonly usersApi = inject(UsersApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['code', 'libelle', 'actif', 'store', 'responsable'];
  protected readonly items = signal<Site[]>([]);
  protected readonly stores = signal<CentralStore[]>([]);
  protected readonly users = signal<AppUser[]>([]);
  protected readonly search = signal('');
  /** Responsable du site sélectionné (signal : le formulaire réactif n'est pas observable par computed). */
  private readonly respId = signal<number | null>(null);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(ORG_PATH.sitesManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(ORG_PATH.sitesDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(64)]],
    libelle: ['', [Validators.required, Validators.maxLength(255)]],
    responsableUserId: [null as number | null],
    actif: [true],
  });

  protected readonly selected = computed(() => this.items().find((s) => s.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q
      ? this.items().filter((s) => [s.code, s.libelle, this.storeLabel(s), this.userLabel(s.responsableUserId)].some((v) => v.toLowerCase().includes(q)))
      : this.items();
  });

  /** L'id du responsable peut ne pas figurer dans la liste (droit utilisateurs absent) : on le garde sélectionnable. */
  protected readonly userOptions = computed(() => {
    const current = this.respId();
    const list = this.users().map((u) => ({ id: u.id, label: u.name || u.login }));
    return current !== null && !list.some((o) => o.id === current) ? [...list, { id: current, label: `#${current}` }] : list;
  });

  constructor() {
    this.reload();
  }

  protected storeLabel(s: Site): string {
    if (s.magasinCentralId == null) {
      return '';
    }
    const m = this.stores().find((x) => x.id === s.magasinCentralId);
    return m ? m.libelle || m.code : `#${s.magasinCentralId}`;
  }

  protected userLabel(id: number | null | undefined): string {
    if (id == null) {
      return '';
    }
    const u = this.users().find((x) => x.id === id);
    return u ? u.name || u.login : `#${id}`;
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    forkJoin({
      sites: this.api.list(),
      // Listes de confort : leur échec (droits) ne doit pas empêcher d'afficher les sites.
      stores: this.storesApi.list().pipe(catchError(() => of([] as CentralStore[]))),
      users: this.usersApi.list().pipe(catchError(() => of([] as AppUser[]))),
    }).subscribe({
      next: ({ sites, stores, users }) => {
        this.items.set(sites);
        this.stores.set(stores);
        this.users.set(users);
        this.loading.set(false);
        const s = sites.find((x) => x.id === selectId);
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

  protected select(s: Site): void {
    this.selectedId.set(s.id);
    this.respId.set(s.responsableUserId ?? null);
    this.form.reset({
      code: s.code ?? '',
      libelle: s.libelle ?? '',
      responsableUserId: s.responsableUserId ?? null,
      actif: s.actif,
    });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.respId.set(null);
    this.form.reset({ code: '', libelle: '', responsableUserId: null, actif: true });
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
    const dto: SiteRequest = {
      code: v.code.trim(),
      libelle: v.libelle.trim(),
      responsableUserId: v.responsableUserId,
      actif: v.actif,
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

  protected remove(): void {
    const s = this.selected();
    if (!s) {
      return;
    }
    this.ui.confirm(this.i18n.t('org.sites.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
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

  protected viewOutlets(): void {
    const s = this.selected();
    if (!s) {
      return;
    }
    this.api.outlets(s.id).subscribe({
      next: (rows) =>
        this.ui.table({
          title: `${this.i18n.t('org.sites.outletsOf')} ${s.libelle || s.code}`,
          rows,
          columns: [
            { header: this.i18n.t('org.code'), value: (o) => o.code },
            { header: this.i18n.t('org.libelle'), value: (o) => o.libelle },
            { header: this.i18n.t('org.active'), value: (o) => this.i18n.t(o.actif ? 'common.yes' : 'common.no') },
          ],
        }),
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }
}
