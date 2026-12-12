import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { PeriodFilter, PeriodSelection } from '../period-filter';
import { PilotageApi } from '../pilotage.api';
import { AbcClass, AbcCriterion, AbcResult } from '../pilotage.models';
import { CHART, paretoGeometry, validThresholds } from './abc-chart';

export const ABC_CLASSES: AbcClass[] = ['A', 'B', 'C'];

@Component({
  selector: 'app-abc',
  imports: [MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule, PeriodFilter],
  templateUrl: './abc.html',
  styleUrls: ['../../procurement/orders/orders.css', '../dashboard/dashboard.css', './abc.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Abc {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(PilotageApi);
  private readonly ui = inject(Ui);

  protected readonly classes = ABC_CLASSES;
  protected readonly chart = CHART;
  protected readonly columns = ['rank', 'product', 'value', 'share', 'cumulative', 'class'];

  protected readonly result = signal<AbcResult | null>(null);
  protected readonly criterion = signal<AbcCriterion>('CA');
  protected readonly thresholdA = signal(80);
  protected readonly thresholdB = signal(95);
  protected readonly classFilter = signal<AbcClass | null>(null);
  protected readonly loading = signal(false);
  private selection: PeriodSelection | null = null;

  protected readonly thresholdsOk = computed(() => validThresholds(this.thresholdA(), this.thresholdB()));
  protected readonly lines = computed(() => this.result()?.lines ?? []);
  protected readonly filtered = computed(() => {
    const c = this.classFilter();
    return c ? this.lines().filter((l) => l.abcClass === c) : this.lines();
  });
  protected readonly geometry = computed(() => paretoGeometry(this.lines(), this.thresholdA(), this.thresholdB()));
  /** Produits sans coût connu : leur marge est surévaluée (égale au CA). */
  protected readonly unknownCost = computed(() =>
    this.criterion() === 'MARGE' ? this.lines().filter((l) => !l.costKnown && l.revenue > 0).length : 0,
  );

  protected money(v: number | null | undefined): string {
    return formatMoney(v ?? 0, this.i18n.lang());
  }

  protected pct(v: number): string {
    return `${new Intl.NumberFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 1 }).format(v)} %`;
  }

  protected summary(c: AbcClass) {
    return this.result()?.summary.find((s) => s.abcClass === c);
  }

  protected onPeriod(sel: PeriodSelection): void {
    this.selection = sel;
    this.reload();
  }

  protected setCriterion(c: AbcCriterion): void {
    this.criterion.set(c);
    this.reload();
  }

  protected setThreshold(which: 'A' | 'B', event: Event): void {
    const v = Number((event.target as HTMLInputElement).value);
    (which === 'A' ? this.thresholdA : this.thresholdB).set(v);
    if (this.thresholdsOk()) {
      this.reload();
    }
  }

  private reload(): void {
    const s = this.selection;
    if (!s || !this.thresholdsOk()) {
      return;
    }
    this.loading.set(true);
    this.api.classificationAbc(s.from, s.to, s.siteId, this.criterion(), this.thresholdA(), this.thresholdB()).subscribe({
      next: (r) => {
        this.result.set(r);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }
}
