import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { errorMessage } from '../../../core/api-error';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { PeriodFilter, PeriodSelection } from '../period-filter';
import { PilotageApi } from '../pilotage.api';
import { AreaChart, ColumnChart, DonutChart } from '../charts';
import { Synthese } from '../pilotage.models';

@Component({
  selector: 'app-dashboard',
  imports: [DecimalPipe, MatProgressBarModule, PeriodFilter, AreaChart, DonutChart, ColumnChart],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(PilotageApi);
  private readonly ui = inject(Ui);

  protected readonly data = signal<Synthese | null>(null);
  protected readonly loading = signal(false);
  private selection: PeriodSelection | null = null;

  protected readonly kpis = computed(() => this.data()?.kpis ?? null);
  protected readonly caSeries = computed(() => this.kpis()?.sparklineCa ?? []);
  protected readonly donutItems = computed(() => (this.data()?.caParPdv ?? []).map((p) => ({ label: p.libellePdv, value: Number(p.chiffreAffaires) || 0 })));
  protected readonly topMax = computed(() => Math.max(1, ...(this.data()?.topProduits ?? []).map((t) => Number(t.chiffreAffaires) || 0)));
  protected readonly bonsSeries = computed(() => this.data()?.bonsTraitesParJour ?? []);
  /** Formateur pour les graphiques (lié à la langue courante). */
  protected readonly fmt = (n: number): string => formatMoney(n, this.i18n.lang());
  protected readonly alerts = computed(() => [...(this.data()?.alertes ?? []), ...(this.data()?.rupturesPdv ?? [])]);

  protected money(v: number | null | undefined): string {
    return formatMoney(v ?? 0, this.i18n.lang());
  }

  protected topWidth(v: number): number {
    return Math.round(((Number(v) || 0) / this.topMax()) * 100);
  }

  /** Évolution : signe explicite, null si la période précédente n'a pas de base de comparaison. */
  protected evolution(v: number | null | undefined): string {
    if (v === null || v === undefined) {
      return '';
    }
    return `${v > 0 ? '+' : ''}${Number(v).toFixed(1)} %`;
  }

  /** Tracés d'icônes (viewBox 24, trait). */
  protected readonly icons = {
    ca: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
    tickets: 'M4 4h16v16l-3-2-3 2-2-2-2 2-3-2-3 2zM8 9h8M8 13h8',
    margin: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    bons: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
    alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  };

  protected trend(v: number | null | undefined): 'up' | 'down' | 'flat' {
    return !v ? 'flat' : v > 0 ? 'up' : 'down';
  }

  protected onPeriod(sel: PeriodSelection): void {
    this.selection = sel;
    this.reload();
  }

  protected reload(): void {
    const s = this.selection;
    if (!s) {
      return;
    }
    this.loading.set(true);
    this.api.synthese(s.from, s.to, s.siteId).subscribe({
      next: (d) => {
        this.data.set(d);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }
}
