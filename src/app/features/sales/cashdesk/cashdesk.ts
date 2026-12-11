import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { SellsApi } from '../sales.api';
import { PAYMENT_MODES, REFUND_MODE, SALES_PATH, Sell, SellRequest, paymentState, sellTotal } from '../sales.models';
import { ticketText } from '../ticket-text';

/** Reconstruit une requête de mise à jour à partir de la vente chargée (le backend exige les lignes). */
function toRequest(s: Sell): SellRequest {
  return {
    id: s.id,
    number: s.number,
    date: s.date,
    seller: s.seller,
    client: s.client,
    sellType: s.sellType,
    paymentMode: s.paymentMode,
    totalPrice: s.totalPrice,
    amountReceived: s.amountReceived,
    changeGiven: s.changeGiven,
    remark: s.remark,
    siteId: s.site?.id as number,
    pointDeVenteId: s.pointDeVente?.id as number,
    effectueeParUserId: s.effectueePar?.id as number,
    lines: (s.lines ?? [])
      .filter((l) => l.product?.id != null)
      .map((l) => ({
        id: l.id,
        productId: l.product?.id as number,
        quantity: l.quantity,
        discount: l.discount,
        price: l.price,
        batchId: l.batch?.id ?? null,
      })),
  };
}

@Component({
  selector: 'app-cashdesk',
  imports: [ReactiveFormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule],
  templateUrl: './cashdesk.html',
  styleUrl: '../../procurement/orders/orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Cashdesk {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(SellsApi);
  private readonly ui = inject(Ui);

  protected readonly modes = PAYMENT_MODES;
  protected readonly loaded = signal<Sell | null>(null);
  protected readonly checked = signal(false);
  protected readonly busy = signal(false);
  protected readonly received = signal('');
  protected readonly mode = signal<string>(PAYMENT_MODES[0]);

  protected readonly numberCtrl = inject(FormBuilder).nonNullable.control('', Validators.required);

  protected readonly canRead = computed(() => this.auth.pathAllowed(SALES_PATH.cashdeskRead));
  protected readonly canCollect = computed(() => this.auth.pathAllowed(SALES_PATH.cashdeskCollect));
  protected readonly canRefund = computed(() => this.auth.pathAllowed(SALES_PATH.cashdeskRefund));

  protected readonly state = computed(() => {
    const s = this.loaded();
    return s ? paymentState(s) : null;
  });
  protected readonly due = computed(() => {
    const s = this.loaded();
    return s ? (s.totalPrice ?? sellTotal(s.lines ?? [])) : 0;
  });
  protected readonly isCash = computed(() => this.mode() === PAYMENT_MODES[0]);
  protected readonly receivedNum = computed(() => {
    const raw = this.received().trim();
    return raw === '' ? null : Number(raw.replace(',', '.'));
  });
  protected readonly change = computed(() => {
    if (!this.isCash()) {
      return 0;
    }
    const r = this.receivedNum();
    return r === null || Number.isNaN(r) ? 0 : Math.max(0, Math.round((r - this.due()) * 100) / 100);
  });
  protected readonly text = computed(() => {
    const s = this.loaded();
    return s ? ticketText(s, this.i18n.lang(), (k) => this.i18n.t(k)) : '';
  });

  protected money(v: number): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected onReceived(event: Event): void {
    this.received.set((event.target as HTMLInputElement).value);
  }

  protected load(): void {
    const n = this.numberCtrl.value.trim();
    if (!n || this.busy()) {
      this.numberCtrl.markAsTouched();
      return;
    }
    this.busy.set(true);
    this.api.byNumber(n).subscribe({
      next: (s) => {
        this.busy.set(false);
        if (!s) {
          this.loaded.set(null);
          this.ui.error(this.i18n.t('sales.cash.notFound') + ' ' + n);
          return;
        }
        this.show(s);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.loaded.set(null);
        this.ui.error(errorMessage(e));
      },
    });
  }

  private show(s: Sell): void {
    // La liste par numéro peut ne pas contenir les lignes : on complète par l'id.
    if (s.lines?.length) {
      this.apply(s);
      return;
    }
    this.api.get(s.id).subscribe({
      next: (full) => this.apply(full),
      error: () => this.apply(s),
    });
  }

  private apply(s: Sell): void {
    this.loaded.set(s);
    this.checked.set(false);
    this.received.set('');
    this.mode.set(PAYMENT_MODES[0]);
  }

  protected collect(): void {
    const s = this.loaded();
    if (!s || this.busy() || !this.canCollect()) {
      return;
    }
    if (!this.checked()) {
      this.ui.error(this.i18n.t('sales.cash.errCheck'));
      return;
    }
    if (this.state() !== 'A_ENCAISSER') {
      this.ui.error(this.i18n.t('sales.cash.errNotPending'));
      return;
    }
    const total = this.due();
    let received = total;
    if (this.isCash()) {
      const r = this.receivedNum();
      if (r === null || Number.isNaN(r)) {
        this.ui.error(this.i18n.t('sales.cash.errReceived'));
        return;
      }
      if (r < total) {
        this.ui.error(this.i18n.t('sales.cash.errReceivedLow'));
        return;
      }
      received = r;
    }
    this.save(
      { ...toRequest(s), paymentMode: this.mode(), totalPrice: total, amountReceived: received, changeGiven: Math.max(0, Math.round((received - total) * 100) / 100) },
      this.i18n.t('sales.cash.collected'),
    );
  }

  protected refund(): void {
    const s = this.loaded();
    if (!s || this.busy() || !this.canRefund()) {
      return;
    }
    if (!this.checked()) {
      this.ui.error(this.i18n.t('sales.cash.errCheck'));
      return;
    }
    if (this.state() !== 'PAYE') {
      this.ui.error(this.i18n.t('sales.cash.errRefundState'));
      return;
    }
    this.ui.confirm(this.i18n.t('sales.cash.refundConfirm'), this.i18n.t('sales.cash.refund')).subscribe((ok) => {
      if (ok) {
        this.save({ ...toRequest(s), paymentMode: REFUND_MODE, amountReceived: 0, changeGiven: 0 }, this.i18n.t('sales.cash.refunded'));
      }
    });
  }

  private save(dto: SellRequest, okMessage: string): void {
    this.busy.set(true);
    this.api.update(dto).subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.ui.info(okMessage);
        // La réponse peut omettre les lignes : on les conserve pour l'affichage du ticket.
        this.apply(saved.lines?.length ? saved : { ...saved, lines: this.loaded()?.lines ?? [] });
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }
}
