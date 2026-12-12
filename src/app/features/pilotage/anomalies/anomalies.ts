import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { I18nService, Lang } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { PilotageApi } from '../pilotage.api';
import { Anomaly, AnomalyCategory, AnomalySeverity } from '../pilotage.models';

export const CATEGORIES: AnomalyCategory[] = ['CASH', 'DISCOUNT', 'REFUND', 'INVENTORY'];
export const WINDOWS = [7, 30, 60, 90];

type Kind = 'money' | 'pct' | 'int' | 'none';

/** Nature des deux valeurs affichées pour chaque type d'anomalie. */
const KINDS: Record<string, [Kind, Kind]> = {
  CASH_UNDERPAID: ['money', 'money'],
  CASH_CHANGE_MISMATCH: ['money', 'money'],
  TICKET_TOTAL_MISMATCH: ['money', 'money'],
  DAILY_REVENUE_OUTLIER: ['money', 'money'],
  HIGH_DISCOUNT: ['pct', 'pct'],
  SELLER_DISCOUNT_RATE: ['pct', 'pct'],
  LARGE_REFUND: ['money', 'money'],
  MULTIPLE_REFUNDS_DAY: ['int', 'int'],
  SELLER_REFUND_RATE: ['pct', 'pct'],
  INVENTORY_LOSS: ['int', 'money'],
  INVENTORY_GAIN: ['int', 'money'],
  REPEATED_INVENTORY_LOSS: ['int', 'int'],
};

function fmt(v: number | null, kind: Kind, lang: Lang): string {
  if (v === null || kind === 'none') {
    return '—';
  }
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';
  switch (kind) {
    case 'money':
      return formatMoney(v, lang);
    case 'pct':
      return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v)} %`;
    default:
      return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v);
  }
}

/** Remplit le modèle de phrase de l'anomalie ({value}, {baseline}, {score}). */
export function describe(a: Anomaly, template: string, lang: Lang): string {
  const [vk, bk] = KINDS[a.type] ?? ['int', 'int'];
  return template
    .replace('{value}', fmt(a.value, vk, lang))
    .replace('{baseline}', fmt(a.baseline, bk, lang))
    .replace('{score}', a.score === null ? '—' : String(a.score));
}

export function countByCategory(rows: readonly Anomaly[]): Record<AnomalyCategory, number> {
  const out: Record<AnomalyCategory, number> = { CASH: 0, DISCOUNT: 0, REFUND: 0, INVENTORY: 0 };
  for (const r of rows) {
    out[r.category] += 1;
  }
  return out;
}

export function countBySeverity(rows: readonly Anomaly[]): Record<AnomalySeverity, number> {
  const out: Record<AnomalySeverity, number> = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const r of rows) {
    out[r.severity] += 1;
  }
  return out;
}

@Component({
  selector: 'app-anomalies',
  imports: [MatButtonModule, MatFormFieldModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './anomalies.html',
  styleUrls: ['../../procurement/orders/orders.css', './anomalies.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Anomalies {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(PilotageApi);
  private readonly ui = inject(Ui);

  protected readonly categories = CATEGORIES;
  protected readonly windows = WINDOWS;
  protected readonly columns = ['severity', 'type', 'date', 'subject', 'detail', 'reference'];
  protected readonly rows = signal<Anomaly[]>([]);
  protected readonly days = signal(30);
  protected readonly category = signal<AnomalyCategory | null>(null);
  protected readonly loading = signal(true);

  protected readonly filtered = computed(() => {
    const c = this.category();
    return c ? this.rows().filter((r) => r.category === c) : this.rows();
  });
  protected readonly byCategory = computed(() => countByCategory(this.rows()));
  protected readonly bySeverity = computed(() => countBySeverity(this.rows()));

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.loading.set(true);
    this.api.anomalies(this.days()).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }

  protected setDays(d: number): void {
    this.days.set(d);
    this.reload();
  }

  protected typeLabel(a: Anomaly): string {
    return this.i18n.t(`anomaly.type.${a.type}`);
  }

  protected detail(a: Anomaly): string {
    return describe(a, this.i18n.t(`anomaly.detail.${a.type}`), this.i18n.lang());
  }
}
