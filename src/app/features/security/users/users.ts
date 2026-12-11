import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { catchError, concatMap, forkJoin, from, map, of } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { PATH } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { parseCsv } from '../../../shared/csv';
import { downloadBlob } from '../../../shared/download';
import { Ui } from '../../../shared/ui.service';
import { GroupsApi, UsersApi } from '../security.api';
import { AppUser, Group, UserRequest } from '../security.models';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-users',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
  ],
  templateUrl: './users.html',
  styleUrl: './users.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Users {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly usersApi = inject(UsersApi);
  private readonly groupsApi = inject(GroupsApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['name', 'phone', 'email', 'login', 'group', 'status'];

  protected readonly users = signal<AppUser[]>([]);
  protected readonly groups = signal<Group[]>([]);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly photoUrl = signal<string | null>(null);

  protected readonly canManage = computed(() => this.auth.pathAllowed(PATH.accessUsersManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(PATH.accessUsersDelete));
  protected readonly canExport = computed(() => this.auth.pathAllowed(PATH.accessUsersExport));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(255)]],
    login: ['', [Validators.required, Validators.maxLength(100)]],
    password: ['', [Validators.required, Validators.maxLength(255)]],
    phoneNumber: ['', Validators.maxLength(50)],
    email: ['', [Validators.email, Validators.maxLength(255)]],
    groupId: [null as number | null],
  });

  protected readonly selected = computed(() => this.users().find((u) => u.id === this.selectedId()) ?? null);

  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) {
      return this.users();
    }
    return this.users().filter((u) =>
      [u.name, u.login, u.email, u.phoneNumber, u.group?.label].some((v) => v?.toLowerCase().includes(q)),
    );
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.setPhoto(null));
    this.applyPasswordRule();
    this.reload();
  }

  protected reload(selectId: number | null = this.selectedId()): void {
    this.loading.set(true);
    forkJoin({ users: this.usersApi.list(), groups: this.groupsApi.list() }).subscribe({
      next: ({ users, groups }) => {
        this.users.set(users);
        this.groups.set(groups);
        this.loading.set(false);
        const u = users.find((x) => x.id === selectId);
        if (u) {
          this.select(u);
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

  /** Mot de passe obligatoire à la création, facultatif (inchangé si vide) en modification. */
  private applyPasswordRule(): void {
    const ctrl = this.form.controls.password;
    const editing = this.selectedId() !== null;
    ctrl.setValidators(
      editing ? [Validators.maxLength(255)] : [Validators.required, Validators.maxLength(255)],
    );
    ctrl.updateValueAndValidity();
  }

  protected select(user: AppUser): void {
    this.selectedId.set(user.id);
    this.form.reset({
      name: user.name ?? '',
      login: user.login ?? '',
      password: '',
      phoneNumber: user.phoneNumber ?? '',
      email: user.email ?? '',
      groupId: user.group?.id ?? null,
    });
    this.applyPasswordRule();
    this.loadPhoto(user);
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({ name: '', login: '', password: '', phoneNumber: '', email: '', groupId: null });
    this.applyPasswordRule();
    this.setPhoto(null);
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
    const id = this.selectedId();
    const dto: UserRequest = {
      name: v.name.trim(),
      login: v.login.trim(),
      email: v.email.trim() || null,
      phoneNumber: v.phoneNumber.trim() || null,
      groupId: v.groupId,
    };
    if (v.password) {
      dto.password = v.password;
    }
    this.busy.set(true);
    const call$ = id === null ? this.usersApi.create(dto) : this.usersApi.update({ ...dto, id });
    call$.subscribe({
      next: (u) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(u.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  /** Lève le verrouillage du compte sélectionné (échecs de connexion répétés). */
  protected unlock(): void {
    const u = this.selected();
    if (!u || !u.locked || this.busy() || !this.canManage()) {
      return;
    }
    this.ui.confirm(this.i18n.t('users.confirmUnlock'), this.i18n.t('users.unlock')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.busy.set(true);
      this.usersApi.unlock(u.id).subscribe({
        next: () => {
          this.busy.set(false);
          this.ui.info(this.i18n.t('users.unlocked'));
          this.reload(u.id);
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.ui.error(errorMessage(e));
        },
      });
    });
  }

  protected remove(): void {
    const u = this.selected();
    if (!u) {
      return;
    }
    if (u.login === this.auth.username()) {
      this.ui.error(this.i18n.t('users.cannotDeleteSelf'));
      return;
    }
    this.ui.confirm(this.i18n.t('users.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.usersApi.delete(u.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload(null);
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }

  // ---------- Photo ----------

  private loadPhoto(user: AppUser): void {
    if (!user.profilePhotoUrl) {
      this.setPhoto(null);
      return;
    }
    const id = user.id;
    this.usersApi
      .photo(id)
      .pipe(catchError(() => of<Blob | null>(null)))
      .subscribe((blob) => {
        // Réponse tardive d'un utilisateur précédemment sélectionné : ignorée.
        if (this.selectedId() !== id) {
          return;
        }
        this.setPhoto(blob && blob.size > 0 ? blob : null);
      });
  }

  private setPhoto(blob: Blob | null): void {
    const old = this.photoUrl();
    if (old) {
      URL.revokeObjectURL(old);
    }
    this.photoUrl.set(blob ? URL.createObjectURL(blob) : null);
  }

  protected onPhotoPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const id = this.selectedId();
    if (!file || id === null) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.ui.error(this.i18n.t('users.photo.notImage'));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      this.ui.error(this.i18n.t('users.photo.tooBig'));
      return;
    }
    this.busy.set(true);
    this.usersApi.uploadPhoto(id, file).subscribe({
      next: (u) => {
        this.busy.set(false);
        this.users.update((list) => list.map((x) => (x.id === u.id ? u : x)));
        this.setPhoto(file);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected removePhoto(): void {
    const id = this.selectedId();
    if (id === null) {
      return;
    }
    this.busy.set(true);
    this.usersApi.deletePhoto(id).subscribe({
      next: (u) => {
        this.busy.set(false);
        this.users.update((list) => list.map((x) => (x.id === u.id ? u : x)));
        this.setPhoto(null);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  // ---------- Export / Import ----------

  protected exportPdf(): void {
    const ids = this.filtered().map((u) => u.id);
    if (!ids.length) {
      this.ui.error(this.i18n.t('users.export.empty'));
      return;
    }
    this.busy.set(true);
    this.usersApi.exportPdf(ids).subscribe({
      next: (blob) => {
        this.busy.set(false);
        downloadBlob(blob, 'officine-users.pdf');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  /**
   * Import CSV : colonnes `nom;login;mot de passe;email;téléphone;groupe` (en-tête facultatif).
   * Chaque ligne est créée séparément ; une ligne en erreur n'arrête pas les suivantes.
   */
  protected async onCsvPicked(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.canManage()) {
      return;
    }
    let rows: string[][];
    try {
      rows = parseCsv(await file.text());
    } catch {
      this.ui.error(this.i18n.t('users.import.unreadable'));
      return;
    }
    if (rows.length && rows[0][1]?.toLowerCase() === 'login') {
      rows = rows.slice(1);
    }
    if (!rows.length) {
      this.ui.error(this.i18n.t('users.import.empty'));
      return;
    }

    const groupByName = new Map(this.groups().map((g) => [g.name.toLowerCase(), g.id]));
    const errors: string[] = [];
    const jobs = rows.map((r, i) => ({ r, line: i + 1 }));
    this.busy.set(true);
    let created = 0;

    from(jobs)
      .pipe(
        concatMap(({ r, line }) => {
          const [name, login, password, email, phone, group] = r;
          if (!name || !login || !password) {
            errors.push(`${line}: ${this.i18n.t('users.import.missing')}`);
            return of(null);
          }
          let groupId: number | null = null;
          if (group) {
            const gid = groupByName.get(group.toLowerCase());
            if (gid === undefined) {
              errors.push(`${line}: ${this.i18n.t('users.import.unknownGroup')} « ${group} »`);
              return of(null);
            }
            groupId = gid;
          }
          return this.usersApi
            .create({ name, login, password, email: email || null, phoneNumber: phone || null, groupId })
            .pipe(
              map(() => {
                created++;
                return null;
              }),
              catchError((e: unknown) => {
                errors.push(`${line} (${login}): ${errorMessage(e)}`);
                return of(null);
              }),
            );
        }),
      )
      .subscribe({
        complete: () => {
        this.busy.set(false);
        const summary = `${this.i18n.t('users.import.done')} : ${created}/${rows.length}`;
        if (errors.length) {
          this.ui.error(`${summary}. ${errors.slice(0, 3).join(' | ')}${errors.length > 3 ? ' …' : ''}`);
        } else {
          this.ui.info(summary);
        }
        this.reload(null);
        },
      });
  }
}
