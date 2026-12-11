import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { catchError, of } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { formatMoney, todayIso } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { UsersApi } from '../../security/security.api';
import { AppUser } from '../../security/security.models';
import { StockLookups } from '../../stock/stock-lookups';
import { SellsApi } from '../sales.api';
import { SALES_PATH, SELL_TYPES, lineTotal, newTicketNumber, sellTotal } from '../sales.models';
import { TicketDialog } from '../ticket-dialog';
import { ticketText } from '../ticket-text';

interface DraftLine {
  productId: number;
  quantity: number;
  discount: number;
  price: number;
}

@Component({
  selector: 'app-sale-ticket',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './ticket.html',
  styleUrl: '../../procurement/orders/orders.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SaleTicket {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly auth = inject(AuthService);
  private readonly api = inject(SellsApi);
  private readonly usersApi = inject(UsersApi);
  private readonly dialog = inject(MatDialog);
  private readonly ui = inject(Ui);

  protected readonly sellTypes = SELL_TYPES;
  protected readonly lineColumns = ['product', 'qty', 'price', 'discount', 'total', 'actions'];
  protected readonly users = signal<AppUser[]>([]);
  protected readonly lines = signal<DraftLine[]>([]);
  protected readonly busy = signal(false);

  protected readonly canCreate = computed(() => this.auth.pathAllowed(SALES_PATH.ticketManage));
  protected readonly canPrint = computed(() => this.auth.pathAllowed(SALES_PATH.ticketPrint));
  protected readonly total = computed(() => sellTotal(this.lines()));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    number: [newTicketNumber(), [Validators.required, Validators.maxLength(100)]],
    date: [todayIso(), Validators.required],
    pointDeVenteId: [null as number | null, Validators.required],
    sellerId: [null as number | null, Validators.required],
    sellType: ['COMPTANT' as string, Validators.required],
    client: ['', Validators.maxLength(255)],
    remark: ['', Validators.maxLength(2000)],
  });

  protected readonly lineForm = inject(FormBuilder).nonNullable.group({
    productId: [null as number | null, Validators.required],
    quantity: [1, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
    price: [null as number | null, [Validators.required, Validators.min(0)]],
    discount: [0, [Validators.min(0), Validators.max(100), Validators.pattern(/^\d+$/)]],
  });

  constructor() {
    this.lookups.load();
    this.form.controls.sellerId.setValue(this.auth.profile()?.id ?? null);
    // La liste des utilisateurs est facultative : sans droit, le vendeur reste l'utilisateur connecté.
    this.usersApi
      .list()
      .pipe(catchError(() => of([] as AppUser[])))
      .subscribe((u) => this.users.set(u));
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected lineSum(l: DraftLine): number {
    return lineTotal(l.quantity, l.price, l.discount);
  }

  /** Le prix proposé est le dernier prix de vente du produit. */
  protected pickProduct(id: number): void {
    const p = this.lookups.products().find((x) => x.id === id);
    if (p?.latestSellPrice != null) {
      this.lineForm.controls.price.setValue(p.latestSellPrice);
    }
  }

  protected sellerOptions(): { id: number; name: string }[] {
    const list = this.users().map((u) => ({ id: u.id, name: u.name || u.login }));
    const me = this.auth.profile();
    if (me && !list.some((u) => u.id === me.id)) {
      list.unshift({ id: me.id, name: me.name || me.login });
    }
    return list;
  }

  protected addLine(): void {
    if (this.lineForm.invalid) {
      this.lineForm.markAllAsTouched();
      return;
    }
    const v = this.lineForm.getRawValue();
    const line: DraftLine = {
      productId: v.productId as number,
      quantity: Number(v.quantity),
      price: Number(v.price),
      discount: Number(v.discount) || 0,
    };
    this.lines.update((ls) => {
      const i = ls.findIndex((l) => l.productId === line.productId && l.price === line.price && l.discount === line.discount);
      return i < 0 ? [...ls, line] : ls.map((l, k) => (k === i ? { ...l, quantity: l.quantity + line.quantity } : l));
    });
    this.lineForm.reset({ productId: null, quantity: 1, price: null, discount: 0 });
  }

  protected removeLine(index: number): void {
    this.lines.update((ls) => ls.filter((_, i) => i !== index));
  }

  protected reset(): void {
    this.lines.set([]);
    this.lineForm.reset({ productId: null, quantity: 1, price: null, discount: 0 });
    this.form.patchValue({ number: newTicketNumber(), date: todayIso(), client: '', remark: '', sellType: 'COMPTANT' });
    this.form.markAsUntouched();
  }

  protected submit(): void {
    if (this.form.invalid || this.busy() || !this.canCreate()) {
      this.form.markAllAsTouched();
      return;
    }
    if (!this.lines().length) {
      this.ui.error(this.i18n.t('sales.ticket.noLines'));
      return;
    }
    const v = this.form.getRawValue();
    const outlet = this.lookups.outlets().find((o) => o.id === v.pointDeVenteId);
    if (!outlet) {
      this.ui.error(this.i18n.t('sales.ticket.noScope'));
      return;
    }
    const seller = this.sellerOptions().find((u) => u.id === v.sellerId);
    this.busy.set(true);
    this.api
      .create({
        number: v.number.trim(),
        date: v.date,
        seller: seller?.name ?? null,
        client: v.client.trim() || null,
        sellType: v.sellType,
        remark: v.remark.trim() || null,
        totalPrice: this.total(),
        siteId: outlet.siteId,
        pointDeVenteId: outlet.id,
        effectueeParUserId: v.sellerId as number,
        lines: this.lines().map((l) => ({ productId: l.productId, quantity: l.quantity, discount: l.discount, price: l.price })),
      })
      .subscribe({
        next: (saved) => {
          this.busy.set(false);
          this.dialog.open(TicketDialog, {
            width: '28rem',
            data: {
              number: saved.number,
              text: ticketText(saved, this.i18n.lang(), (k) => this.i18n.t(k)),
              canPrint: this.canPrint(),
            },
          });
          this.reset();
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.ui.error(errorMessage(e));
        },
      });
  }
}
