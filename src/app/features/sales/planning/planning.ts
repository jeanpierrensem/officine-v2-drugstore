import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { catchError, of } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { Ui } from '../../../shared/ui.service';
import { UsersApi } from '../../security/security.api';
import { AppUser } from '../../security/security.models';
import { StockLookups } from '../../stock/stock-lookups';
import { AssignmentsApi } from '../sales.api';
import { Assignment, SALES_PATH } from '../sales.models';

const pad = (n: number) => String(n).padStart(2, '0');
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localDateTime = (d: Date) => `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

function mondayOf(d: Date): Date {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}

interface PlanningRow {
  userId: number;
  name: string;
  /** Créneaux par jour (clé yyyy-MM-dd, date de début). */
  byDay: Map<string, Assignment[]>;
}

@Component({
  selector: 'app-planning',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule],
  templateUrl: './planning.html',
  styleUrls: ['../../procurement/orders/orders.css', './planning.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Planning {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly auth = inject(AuthService);
  private readonly api = inject(AssignmentsApi);
  private readonly usersApi = inject(UsersApi);
  private readonly ui = inject(Ui);

  protected readonly users = signal<AppUser[]>([]);
  protected readonly slots = signal<Assignment[]>([]);
  protected readonly outletId = signal<number | null>(null);
  protected readonly weekStart = signal(mondayOf(new Date()));
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);

  protected readonly canManage = computed(() => this.auth.pathAllowed(SALES_PATH.planningManage));
  protected readonly days = computed(() => {
    const start = this.weekStart();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      return { key: isoDate(d), date: d };
    });
  });
  protected readonly rows = computed<PlanningRow[]>(() => {
    const map = new Map<number, PlanningRow>();
    for (const u of this.users()) {
      map.set(u.id, { userId: u.id, name: u.name || u.login, byDay: new Map() });
    }
    for (const s of this.slots()) {
      const id = s.appUser?.id;
      if (id == null) {
        continue;
      }
      const row = map.get(id) ?? { userId: id, name: s.appUser?.label ?? `#${id}`, byDay: new Map() };
      const key = s.debut.slice(0, 10);
      row.byDay.set(key, [...(row.byDay.get(key) ?? []), s]);
      map.set(id, row);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  });
  protected readonly selected = computed(() => this.slots().find((s) => s.id === this.selectedId()) ?? null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    appUserId: [null as number | null, Validators.required],
    debut: ['', Validators.required],
    fin: ['', Validators.required],
    actifCreneau: [true],
  });

  constructor() {
    this.lookups.load();
    this.usersApi
      .list()
      .pipe(catchError(() => of([] as AppUser[])))
      .subscribe((u) => this.users.set(u));
  }

  protected dayLabel(d: Date): string {
    return d.toLocaleDateString(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-US', { weekday: 'short', day: '2-digit', month: '2-digit' });
  }

  protected timeRange(s: Assignment): string {
    return `${s.debut.slice(11, 16)}–${s.fin.slice(11, 16)}`;
  }

  protected setOutlet(id: number): void {
    this.outletId.set(id);
    this.reload();
  }

  protected shift(weeks: number): void {
    const s = this.weekStart();
    this.weekStart.set(new Date(s.getFullYear(), s.getMonth(), s.getDate() + weeks * 7));
    this.reload();
  }

  protected today(): void {
    this.weekStart.set(mondayOf(new Date()));
    this.reload();
  }

  protected reload(selectId: number | null = null): void {
    const outlet = this.outletId();
    if (outlet === null) {
      this.slots.set([]);
      return;
    }
    const days = this.days();
    this.loading.set(true);
    this.api.planning(outlet, days[0].key, days[6].key).subscribe({
      next: (rows) => {
        this.slots.set(rows);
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

  protected select(s: Assignment): void {
    this.selectedId.set(s.id);
    this.form.reset({
      appUserId: s.appUser?.id ?? null,
      debut: s.debut.slice(0, 16),
      fin: s.fin.slice(0, 16),
      actifCreneau: s.actifCreneau ?? true,
    });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({ appUserId: null, debut: '', fin: '', actifCreneau: true });
  }

  /** Cliquer une case vide préremplit un créneau 08:00–16:00 ce jour-là pour ce vendeur. */
  protected newSlot(userId: number, date: Date): void {
    if (!this.canManage()) {
      return;
    }
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 8, 0);
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 16, 0);
    this.selectedId.set(null);
    this.form.reset({ appUserId: userId, debut: localDateTime(start), fin: localDateTime(end), actifCreneau: true });
  }

  protected save(): void {
    const outlet = this.outletId();
    if (outlet === null || this.form.invalid || this.busy() || !this.canManage()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    if (v.fin <= v.debut) {
      this.ui.error(this.i18n.t('sales.planning.badRange'));
      return;
    }
    const withSeconds = (s: string) => (s.length === 16 ? `${s}:00` : s);
    const dto = {
      appUserId: v.appUserId as number,
      pointDeVenteId: outlet,
      debut: withSeconds(v.debut),
      fin: withSeconds(v.fin),
      actifCreneau: v.actifCreneau,
    };
    const id = this.selectedId();
    this.busy.set(true);
    (id === null ? this.api.create(dto) : this.api.update({ ...dto, id })).subscribe({
      next: (a) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(a.id);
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
    this.ui.confirm(this.i18n.t('sales.planning.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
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
