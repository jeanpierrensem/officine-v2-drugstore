import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { forkJoin } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { PeriodFilter, PeriodSelection } from '../period-filter';
import { PilotageApi } from '../pilotage.api';
import { CaParPdv, ClassementProduit } from '../pilotage.models';

@Component({
  selector: 'app-ca-top',
  imports: [MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, PeriodFilter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../dashboard/dashboard.css',
  template: `
    @if (loading()) {
      <mat-progress-bar mode="indeterminate" />
    }
    <div class="head">
      <app-period-filter (changed)="onPeriod($event)" />
      <div class="head">
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ i18n.t('pil.sort') }}</mat-label>
          <mat-select [value]="sort()" (selectionChange)="setSort($event.value)">
            <mat-option value="CA">{{ i18n.t('pil.sort.ca') }}</mat-option>
            <mat-option value="QUANTITE">{{ i18n.t('pil.sort.qty') }}</mat-option>
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ i18n.t('pil.limit') }}</mat-label>
          <mat-select [value]="limit()" (selectionChange)="setLimit($event.value)">
            @for (n of limits; track n) {
              <mat-option [value]="n">{{ n }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>
    </div>
    <div class="cols">
      <section class="card">
        <h2>{{ i18n.t('pil.caByOutlet') }}</h2>
        <table class="t">
          <thead>
            <tr>
              <th>{{ i18n.t('stock.outlet') }}</th>
              <th class="num">{{ i18n.t('pil.ca') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (p of pdv(); track p.pointDeVenteId) {
              <tr>
                <td>{{ p.libellePdv }}</td>
                <td class="num">{{ money(p.chiffreAffaires) }}</td>
              </tr>
            }
          </tbody>
          @if (pdv().length) {
            <tfoot>
              <tr>
                <th>{{ i18n.t('sales.total') }}</th>
                <th class="num">{{ money(pdvTotal()) }}</th>
              </tr>
            </tfoot>
          }
        </table>
        @if (!pdv().length && !loading()) {
          <p class="empty">{{ i18n.t('common.noData') }}</p>
        }
      </section>
      <section class="card">
        <h2>{{ i18n.t('pil.topProducts') }}</h2>
        <table class="t">
          <thead>
            <tr>
              <th>#</th>
              <th>{{ i18n.t('stock.product') }}</th>
              <th class="num">{{ i18n.t('pil.ca') }}</th>
              <th class="num">{{ i18n.t('stock.orders.qty') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (t of top(); track t.productId) {
              <tr>
                <td>{{ t.rang }}</td>
                <td>{{ t.libelle }}</td>
                <td class="num">{{ money(t.chiffreAffaires) }}</td>
                <td class="num">{{ t.quantiteVendue }}</td>
              </tr>
            }
          </tbody>
        </table>
        @if (!top().length && !loading()) {
          <p class="empty">{{ i18n.t('common.noData') }}</p>
        }
      </section>
    </div>
  `,
})
export class CaTop {
  protected readonly i18n = inject(I18nService);
  private readonly api = inject(PilotageApi);
  private readonly ui = inject(Ui);

  protected readonly limits = [5, 10, 20, 50];
  protected readonly sort = signal<'CA' | 'QUANTITE'>('CA');
  protected readonly limit = signal(10);
  protected readonly pdv = signal<CaParPdv[]>([]);
  protected readonly top = signal<ClassementProduit[]>([]);
  protected readonly loading = signal(false);
  protected readonly pdvTotal = computed(() => this.pdv().reduce((s, p) => s + (Number(p.chiffreAffaires) || 0), 0));
  private selection: PeriodSelection | null = null;

  protected money(v: number | null | undefined): string {
    return formatMoney(v ?? 0, this.i18n.lang());
  }

  protected setSort(s: 'CA' | 'QUANTITE'): void {
    this.sort.set(s);
    this.reload();
  }

  protected setLimit(n: number): void {
    this.limit.set(n);
    this.reload();
  }

  protected onPeriod(sel: PeriodSelection): void {
    this.selection = sel;
    this.reload();
  }

  private reload(): void {
    const s = this.selection;
    if (!s) {
      return;
    }
    this.loading.set(true);
    forkJoin({
      pdv: this.api.caParPdv(s.from, s.to, s.siteId),
      top: this.api.topProduits(s.from, s.to, s.siteId, this.limit(), this.sort()),
    }).subscribe({
      next: (r) => {
        this.pdv.set(r.pdv);
        this.top.set(r.top);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }
}
