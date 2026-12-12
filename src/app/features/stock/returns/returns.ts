import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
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
import { ProvidersApi } from '../../referential/referential.api';
import { Provider } from '../../referential/referential.models';
import { StockLookups } from '../stock-lookups';
import { CentralStockApi, PdvLotsApi, SupplierReturnsApi } from '../stock.api';
import { ReturnStatus, STOCK_PATH, SupplierReturn } from '../stock.models';
import {
  FormLine,
  LotOption,
  MOTIFS,
  ReturnForm,
  addableOptions,
  fromReturn,
  optionsFromCentral,
  optionsFromPdv,
  toRequest,
  validateReturn,
  withAvailability,
} from './return-form';

/** Un retour peut encore être modifié, validé, annulé ou supprimé tant qu'il est en brouillon. */
export function isEditable(r: Pick<SupplierReturn, 'statut'>): boolean {
  return r.statut === 'BROUILLON';
}

const EMPTY_FORM: ReturnForm = {
  providerId: null,
  sourceType: 'CENTRAL',
  sourceId: null,
  motif: 'PEREMPTION',
  commentaire: '',
  lines: [],
};

@Component({
  selector: 'app-supplier-returns',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './returns.html',
  styleUrls: ['../../procurement/orders/orders.css', './returns.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierReturns {
  protected readonly i18n = inject(I18nService);
  protected readonly lookups = inject(StockLookups);
  private readonly auth = inject(AuthService);
  private readonly api = inject(SupplierReturnsApi);
  private readonly centralApi = inject(CentralStockApi);
  private readonly pdvLotsApi = inject(PdvLotsApi);
  private readonly providersApi = inject(ProvidersApi);
  private readonly ui = inject(Ui);

  protected readonly motifs = MOTIFS;
  protected readonly columns = ['number', 'date', 'provider', 'source', 'value', 'statut'];
  protected readonly lineColumns = ['product', 'batch', 'expiry', 'quantity'];
  protected readonly formColumns = ['product', 'batch', 'expiry', 'available', 'quantity', 'actions'];

  protected readonly items = signal<SupplierReturn[]>([]);
  protected readonly providers = signal<Provider[]>([]);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  /** null = pas de formulaire ouvert ; 0 = nouveau retour ; sinon id du brouillon en modification. */
  protected readonly editingId = signal<number | null>(null);
  protected readonly form = signal<ReturnForm>(EMPTY_FORM);
  protected readonly options = signal<LotOption[]>([]);

  protected readonly canManage = computed(() => this.auth.pathAllowed(STOCK_PATH.returnsManage));
  protected readonly canValidate = computed(() => this.auth.pathAllowed(STOCK_PATH.returnsValidate));
  protected readonly selected = computed(() => this.items().find((r) => r.id === this.selectedId()) ?? null);
  protected readonly editable = computed(() => {
    const s = this.selected();
    return s !== null && isEditable(s);
  });
  protected readonly formOpen = computed(() => this.editingId() !== null);
  protected readonly sources = computed(() =>
    this.form().sourceType === 'CENTRAL' ? this.lookups.stores() : this.lookups.outlets(),
  );
  protected readonly addable = computed(() => addableOptions(this.options(), this.form().providerId, this.form().lines));

  constructor() {
    this.lookups.load();
    this.providersApi.list().subscribe({ next: (p) => this.providers.set(p), error: () => undefined });
    this.reload();
  }

  protected providerName(p: Provider): string {
    return p.designation || p.code;
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    this.api.list().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
        this.selectedId.set(list.some((r) => r.id === selectId) ? selectId : null);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }

  protected select(r: SupplierReturn): void {
    this.closeForm();
    this.selectedId.set(r.id);
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected statusLabel(s: ReturnStatus): string {
    return this.i18n.t(`returns.status.${s}`);
  }

  protected sourceLabel(r: SupplierReturn): string {
    return `${this.i18n.t(r.sourceType === 'CENTRAL' ? 'returns.central' : 'returns.pdv')} — ${r.sourceLabel ?? ''}`;
  }

  // ---------- formulaire ----------

  protected openNew(): void {
    this.selectedId.set(null);
    this.form.set({ ...EMPTY_FORM, lines: [] });
    this.options.set([]);
    this.editingId.set(0);
  }

  protected openEdit(): void {
    const r = this.selected();
    if (!r || !this.editable() || !this.canManage()) {
      return;
    }
    this.form.set(fromReturn(r));
    this.options.set([]);
    this.editingId.set(r.id);
    this.loadOptions();
  }

  protected closeForm(): void {
    this.editingId.set(null);
  }

  protected patch(p: Partial<ReturnForm>): void {
    this.form.update((f) => ({ ...f, ...p }));
  }

  protected setSourceType(t: 'CENTRAL' | 'PDV'): void {
    this.form.update((f) => ({ ...f, sourceType: t, sourceId: null, lines: [] }));
    this.options.set([]);
  }

  protected setSource(id: number): void {
    this.form.update((f) => ({ ...f, sourceId: id, lines: [] }));
    this.loadOptions();
  }

  /** Changer de fournisseur retire les lignes dont le lot ne lui appartient pas. */
  protected setProvider(id: number): void {
    this.form.update((f) => ({
      ...f,
      providerId: id,
      lines: f.lines.filter((l) => l.providerId === null || l.providerId === id),
    }));
  }

  private loadOptions(): void {
    const f = this.form();
    if (f.sourceId === null) {
      return;
    }
    const done = (opts: LotOption[]) => {
      this.options.set(opts);
      this.form.update((cur) => ({ ...cur, lines: withAvailability(cur.lines, opts) }));
    };
    const fail = (e: unknown) => this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
    if (f.sourceType === 'CENTRAL') {
      this.centralApi.byStore(f.sourceId).subscribe({
        next: (rows) => done(optionsFromCentral(rows, (id) => this.lookups.product(id))),
        error: fail,
      });
    } else {
      this.pdvLotsApi.list(f.sourceId).subscribe({ next: (rows) => done(optionsFromPdv(rows)), error: fail });
    }
  }

  protected addLot(o: LotOption): void {
    const line: FormLine = { ...o, quantity: o.available };
    this.form.update((f) => ({ ...f, lines: [...f.lines, line] }));
  }

  protected removeLine(index: number): void {
    this.form.update((f) => ({ ...f, lines: f.lines.filter((_, i) => i !== index) }));
  }

  protected setQty(index: number, event: Event): void {
    const v = Number((event.target as HTMLInputElement).value);
    this.form.update((f) => ({ ...f, lines: f.lines.map((l, i) => (i === index ? { ...l, quantity: v } : l)) }));
  }

  protected save(): void {
    const f = this.form();
    const err = validateReturn(f);
    if (err) {
      this.ui.error(this.i18n.t(err));
      return;
    }
    if (this.busy() || !this.canManage()) {
      return;
    }
    const id = this.editingId();
    const dto = toRequest(f);
    this.busy.set(true);
    (id ? this.api.update(id, dto) : this.api.create(dto)).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('returns.saved'));
        this.closeForm();
        this.reload(r.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  // ---------- actions sur un brouillon ----------

  protected validate(): void {
    const r = this.selected();
    if (!r || !this.editable() || !this.canValidate()) {
      return;
    }
    this.ui.confirm(this.i18n.t('returns.confirmValidate'), this.i18n.t('returns.validate')).subscribe((ok) => {
      if (ok) {
        this.run(this.api.validate(r.id), r.id, 'returns.validated');
      }
    });
  }

  protected cancel(): void {
    const r = this.selected();
    if (!r || !this.editable() || !this.canManage()) {
      return;
    }
    this.ui.confirm(this.i18n.t('returns.confirmCancel'), this.i18n.t('returns.cancel')).subscribe((ok) => {
      if (ok) {
        this.run(this.api.cancel(r.id), r.id, 'returns.cancelled');
      }
    });
  }

  protected remove(): void {
    const r = this.selected();
    if (!r || !this.editable() || !this.canManage()) {
      return;
    }
    this.ui.confirm(this.i18n.t('returns.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (ok) {
        this.run(this.api.delete(r.id), null, 'common.deleted');
      }
    });
  }

  private run(call: { subscribe: (o: { next: () => void; error: (e: unknown) => void }) => unknown }, reselect: number | null, msgKey: string): void {
    this.busy.set(true);
    call.subscribe({
      next: () => {
        this.busy.set(false);
        this.ui.info(this.i18n.t(msgKey));
        this.reload(reselect);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }
}
