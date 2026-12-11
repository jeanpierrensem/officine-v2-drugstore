import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { errorMessage } from '../../../core/api-error';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { StockLookups } from '../../stock/stock-lookups';
import { PeriodFilter, PeriodSelection } from '../period-filter';
import { PilotageApi } from '../pilotage.api';
import { MargeProduitLot } from '../pilotage.models';

@Component({
  selector: 'app-margins',
  imports: [MatProgressBarModule, PeriodFilter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../dashboard/dashboard.css',
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    }
    <div class="head"><app-period-filter (changed)="onPeriod($event)" /></div>
    <section class="card">
      <h2>{{ i18n.t('pil.tab.margins') }}</h2>
      <table class="t">
        <thead>
          <tr>
            <th>{{ i18n.t('stock.outlet') }}</th>
            <th>{{ i18n.t('stock.product') }}</th>
            <th>{{ i18n.t('stock.batch') }}</th>
            <th class="num">{{ i18n.t('stock.orders.qty') }}</th>
            <th class="num">{{ i18n.t('pil.ca') }}</th>
            <th class="num">{{ i18n.t('pil.cost') }}</th>
            <th class="num">{{ i18n.t('stock.margin') }}</th>
            <th class="num">%</th>
          </tr>
        </thead>
        <tbody>
          @for (m of rows(); track $index) {
            <tr>
              <td>{{ lookups.outlet(m.pointDeVenteId) }}</td>
              <td>{{ lookups.product(m.productId) }}</td>
              <td>{{ lookups.batch(m.batchId) }}</td>
              <td class="num">{{ m.quantiteVendue }}</td>
              <td class="num">{{ money(m.chiffreAffaires) }}</td>
              <td class="num">{{ money(m.coutRevient) }}</td>
              <td class="num" [class.bad]="m.marge < 0">{{ money(m.marge) }}</td>
              <td class="num">{{ m.tauxMarge != null ? m.tauxMarge + ' %' : '' }}</td>
            </tr>
          }
        </tbody>
        @if (rows().length) {
          <tfoot>
            <tr>
              <th colspan="4">{{ i18n.t('sales.total') }}</th>
              <th class="num">{{ money(totals().ca) }}</th>
              <th class="num">{{ money(totals().cost) }}</th>
              <th class="num">{{ money(totals().margin) }}</th>
              <th></th>
            </tr>
          </tfoot>
        }
      </table>
      @if (!rows().length && !loading()) {
        <p class="empty">{{ i18n.t('common.noData') }}</p>
      }
    </section>
  `,
})
export class Margins {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly api = inject(PilotageApi);
  private readonly ui = inject(Ui);

  protected readonly rows = signal<MargeProduitLot[]>([]);
  protected readonly loading = signal(false);
  protected readonly totals = computed(() =>
    this.rows().reduce(
      (t, r) => ({
        ca: t.ca + (Number(r.chiffreAffaires) || 0),
        cost: t.cost + (Number(r.coutRevient) || 0),
        margin: t.margin + (Number(r.marge) || 0),
      }),
      { ca: 0, cost: 0, margin: 0 },
    ),
  );

  constructor() {
    this.lookups.load();
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v ?? 0, this.i18n.lang());
  }

  protected onPeriod(sel: PeriodSelection): void {
    this.loading.set(true);
    this.api.marges(sel.from, sel.to, sel.siteId).subscribe({
      next: (r) => {
        this.rows.set(r);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }
}
