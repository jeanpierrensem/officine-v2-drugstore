import { ChangeDetectionStrategy, Component, OnInit, inject, output, signal } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { catchError, of } from 'rxjs';
import { I18nService } from '../../core/i18n.service';
import { SitesApi } from '../organisation/organisation.api';
import { Site } from '../organisation/organisation.models';
import { PeriodKind, periodRange } from './pilotage.models';

export interface PeriodSelection {
  from: string;
  to: string;
  siteId: number | null;
}

/** Barre de filtre commune : période prédéfinie ou libre, et site. Émet une sélection valide. */
@Component({
  selector: 'app-period-filter',
  imports: [MatButtonToggleModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar">
      <mat-button-toggle-group [value]="kind()" (change)="setKind($event.value)" [attr.aria-label]="i18n.t('pil.period')">
        <mat-button-toggle value="today">{{ i18n.t('pil.period.today') }}</mat-button-toggle>
        <mat-button-toggle value="last7">{{ i18n.t('pil.period.last7') }}</mat-button-toggle>
        <mat-button-toggle value="last30">{{ i18n.t('pil.period.last30') }}</mat-button-toggle>
        <mat-button-toggle value="custom">{{ i18n.t('pil.period.custom') }}</mat-button-toggle>
      </mat-button-toggle-group>
      @if (kind() === 'custom') {
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="date">
          <mat-label>{{ i18n.t('stock.from') }}</mat-label>
          <input matInput type="date" [value]="from()" (change)="setDate('from', $event)" />
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="date">
          <mat-label>{{ i18n.t('stock.to') }}</mat-label>
          <input matInput type="date" [value]="to()" (change)="setDate('to', $event)" />
        </mat-form-field>
      }
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="site">
        <mat-label>{{ i18n.t('pil.site') }}</mat-label>
        <mat-select [value]="siteId()" (selectionChange)="setSite($event.value)">
          <mat-option [value]="null">{{ i18n.t('common.all') }}</mat-option>
          @for (s of sites(); track s.id) {
            <mat-option [value]="s.id">{{ s.libelle }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </div>
    @if (invalid()) {
      <p class="error" role="alert">{{ i18n.t('pil.badPeriod') }}</p>
    }
  `,
  styles: `
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
    }
    .date {
      width: 10rem;
    }
    .site {
      width: 13rem;
    }
    .error {
      margin: 0.5rem 0 0;
      color: var(--danger);
    }
  `,
})
export class PeriodFilter implements OnInit {
  protected readonly i18n = inject(I18nService);
  private readonly sitesApi = inject(SitesApi);

  readonly changed = output<PeriodSelection>();

  protected readonly kind = signal<PeriodKind>('last30');
  protected readonly from = signal(periodRange('last30').from);
  protected readonly to = signal(periodRange('last30').to);
  protected readonly siteId = signal<number | null>(null);
  protected readonly sites = signal<Site[]>([]);
  protected readonly invalid = signal(false);

  ngOnInit(): void {
    this.sitesApi
      .list()
      .pipe(catchError(() => of([] as Site[])))
      .subscribe((s) => this.sites.set(s));
    this.emit();
  }

  protected setKind(kind: PeriodKind): void {
    this.kind.set(kind);
    if (kind !== 'custom') {
      const r = periodRange(kind);
      this.from.set(r.from);
      this.to.set(r.to);
    }
    this.emit();
  }

  protected setDate(which: 'from' | 'to', event: Event): void {
    (which === 'from' ? this.from : this.to).set((event.target as HTMLInputElement).value);
    this.emit();
  }

  protected setSite(id: number | null): void {
    this.siteId.set(id);
    this.emit();
  }

  private emit(): void {
    const ok = !!this.from() && !!this.to() && this.from() <= this.to();
    this.invalid.set(!ok);
    if (ok) {
      this.changed.emit({ from: this.from(), to: this.to(), siteId: this.siteId() });
    }
  }
}
