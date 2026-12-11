import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { StockLookups } from '../stock-lookups';
import { MovementsApi } from '../stock.api';
import { MOVEMENT_TYPES, StockMovement } from '../stock.models';

@Component({
  selector: 'app-movements',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './movements.html',
  styleUrl: '../../procurement/orders/orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Movements {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly api = inject(MovementsApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['date', 'type', 'product', 'batch', 'qty', 'cost', 'sell', 'outlet', 'reference', 'comment'];
  protected readonly types = MOVEMENT_TYPES;
  protected readonly items = signal<StockMovement[]>([]);
  protected readonly outletFilter = signal<number | null>(null);
  protected readonly typeFilter = signal<string | null>(null);
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly search = signal('');
  protected readonly loading = signal(true);

  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const type = this.typeFilter();
    const from = this.from();
    const to = this.to();
    return this.items().filter((m) => {
      const day = m.dateMouvement?.slice(0, 10) ?? '';
      return (
        (!type || m.typeMouvement === type) &&
        (!from || day >= from) &&
        (!to || day <= to) &&
        (!q || [this.lookups.product(m.productId), m.batchLabel, m.commentaire].some((v) => v?.toLowerCase().includes(q)))
      );
    });
  });

  constructor() {
    this.lookups.load();
    this.reload();
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected reload(): void {
    this.loading.set(true);
    const outletId = this.outletFilter();
    (outletId === null ? this.api.list() : this.api.byOutlet(outletId)).subscribe({
      next: (rows) => {
        this.items.set([...rows].sort((a, b) => (b.dateMouvement ?? '').localeCompare(a.dateMouvement ?? '')));
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }

  protected setOutlet(id: number | null): void {
    this.outletFilter.set(id);
    this.reload();
  }

  protected input(sig: { set(v: string): void }, event: Event): void {
    sig.set((event.target as HTMLInputElement).value);
  }

  protected onSearch(event: Event): void {
    this.input(this.search, event);
  }
  protected onFrom(event: Event): void {
    this.input(this.from, event);
  }
  protected onTo(event: Event): void {
    this.input(this.to, event);
  }
}
