import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { StockLookups } from '../../stock/stock-lookups';
import { SellsApi } from '../sales.api';
import { SALES_PATH, Sell, paymentState, sellTotal } from '../sales.models';
import { TicketDialog } from '../ticket-dialog';
import { ticketText } from '../ticket-text';

@Component({
  selector: 'app-sales-history',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './history.html',
  styleUrl: '../../procurement/orders/orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalesHistory {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly auth = inject(AuthService);
  private readonly api = inject(SellsApi);
  private readonly dialog = inject(MatDialog);
  private readonly ui = inject(Ui);

  protected readonly columns = ['number', 'date', 'outlet', 'seller', 'client', 'type', 'status', 'total'];
  protected readonly items = signal<Sell[]>([]);
  protected readonly outletFilter = signal<number | null>(null);
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly search = signal('');
  protected readonly loading = signal(false);

  protected readonly canPrint = computed(() => this.auth.pathAllowed(SALES_PATH.ticketPrint));
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q ? this.items().filter((s) => [s.number, s.client, s.seller].some((v) => v?.toLowerCase().includes(q))) : this.items();
  });
  protected readonly grandTotal = computed(() => this.filtered().reduce((sum, s) => sum + this.total(s), 0));

  constructor() {
    this.lookups.load();
    this.reload();
  }

  protected total(s: Sell): number {
    return s.totalPrice ?? sellTotal(s.lines ?? []);
  }

  protected money(v: number): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected state(s: Sell): string {
    return paymentState(s);
  }

  protected setOutlet(id: number | null): void {
    this.outletFilter.set(id);
    this.reload();
  }

  protected setDate(which: 'from' | 'to', event: Event): void {
    (which === 'from' ? this.from : this.to).set((event.target as HTMLInputElement).value);
    this.reload();
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected reload(): void {
    this.loading.set(true);
    this.api.filter({ pointDeVenteId: this.outletFilter(), from: this.from() || null, to: this.to() || null }).subscribe({
      next: (rows) => {
        this.items.set([...rows].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.id - a.id));
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }

  /** Ouvre le ticket ; les lignes sont chargées si la liste ne les contient pas. */
  protected open(s: Sell): void {
    const show = (full: Sell) =>
      this.dialog.open(TicketDialog, {
        width: '28rem',
        data: { number: full.number, text: ticketText(full, this.i18n.lang(), (k) => this.i18n.t(k)), canPrint: this.canPrint() },
      });
    if (s.lines?.length) {
      show(s);
      return;
    }
    this.api.get(s.id).subscribe({
      next: show,
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }
}
