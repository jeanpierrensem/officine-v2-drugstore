import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { catchError, of } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { SitesApi } from '../../organisation/organisation.api';
import { Site } from '../../organisation/organisation.models';
import { PilotageApi } from '../pilotage.api';
import { AnneePic, MoisPic } from '../pilotage.models';

@Component({
  selector: 'app-rhythm',
  imports: [MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../dashboard/dashboard.css',
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    }
    <div class="head">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ i18n.t('pil.year') }}</mat-label>
        <input matInput type="number" min="2000" max="2100" step="1" [value]="year()" (change)="setYear($event)" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ i18n.t('pil.site') }}</mat-label>
        <mat-select [value]="siteId()" (selectionChange)="setSite($event.value)">
          <mat-option [value]="null">{{ i18n.t('common.all') }}</mat-option>
          @for (s of sites(); track s.id) {
            <mat-option [value]="s.id">{{ s.libelle }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </div>
    <div class="cols">
      <section class="card">
        <h2>{{ i18n.t('pil.activeMonths') }} {{ year() }}</h2>
        @for (m of months(); track m.mois) {
          <div class="bar-row">
            <span class="bar-label">{{ monthName(m.mois) }}</span>
            <span class="bar"><span class="fill" [style.width.%]="monthWidth(m.chiffreAffaires)"></span></span>
            <span class="bar-value">{{ money(m.chiffreAffaires) }}</span>
          </div>
        } @empty {
          <p class="empty">{{ i18n.t('common.noData') }}</p>
        }
      </section>
      <section class="card">
        <h2>{{ i18n.t('pil.activeYears') }}</h2>
        <table class="t">
          <thead>
            <tr>
              <th>#</th>
              <th>{{ i18n.t('pil.year') }}</th>
              <th class="num">{{ i18n.t('pil.ca') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (a of years(); track a.annee) {
              <tr>
                <td>{{ a.rang }}</td>
                <td>{{ a.annee }}</td>
                <td class="num">{{ money(a.chiffreAffaires) }}</td>
              </tr>
            }
          </tbody>
        </table>
        @if (!years().length && !loading()) {
          <p class="empty">{{ i18n.t('common.noData') }}</p>
        }
      </section>
    </div>
  `,
})
export class Rhythm {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(PilotageApi);
  private readonly sitesApi = inject(SitesApi);
  private readonly ui = inject(Ui);

  protected readonly year = signal(new Date().getFullYear());
  protected readonly siteId = signal<number | null>(null);
  protected readonly sites = signal<Site[]>([]);
  protected readonly months = signal<MoisPic[]>([]);
  protected readonly years = signal<AnneePic[]>([]);
  protected readonly loading = signal(false);
  private readonly maxMonth = computed(() => Math.max(1, ...this.months().map((m) => Number(m.chiffreAffaires) || 0)));

  constructor() {
    this.sitesApi
      .list()
      .pipe(catchError(() => of([] as Site[])))
      .subscribe((s) => this.sites.set(s));
    this.reload();
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v ?? 0, this.i18n.lang());
  }

  protected monthName(month: number): string {
    return new Date(2000, month - 1, 1).toLocaleDateString(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-US', { month: 'long' });
  }

  protected monthWidth(v: number): number {
    return Math.round(((Number(v) || 0) / this.maxMonth()) * 100);
  }

  protected setYear(event: Event): void {
    const y = Math.floor(Number((event.target as HTMLInputElement).value));
    if (y >= 2000 && y <= 2100) {
      this.year.set(y);
      this.reload();
    }
  }

  protected setSite(id: number | null): void {
    this.siteId.set(id);
    this.reload();
  }

  private reload(): void {
    const site = this.siteId();
    this.loading.set(true);
    let pending = 2;
    const done = () => {
      if (--pending === 0) {
        this.loading.set(false);
      }
    };
    const fail = (e: unknown) => {
      this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      done();
    };
    this.api.moisActifs(this.year(), site).subscribe({
      next: (r) => {
        this.months.set([...r].sort((a, b) => a.rang - b.rang));
        done();
      },
      error: fail,
    });
    // Plage large : toutes les années depuis 2000 jusqu'à aujourd'hui.
    this.api.anneesActives('2000-01-01', `${new Date().getFullYear()}-12-31`, site).subscribe({
      next: (r) => {
        this.years.set([...r].sort((a, b) => a.rang - b.rang));
        done();
      },
      error: fail,
    });
  }
}
