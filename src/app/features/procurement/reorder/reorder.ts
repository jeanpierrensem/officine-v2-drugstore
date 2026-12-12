import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { forkJoin, of, switchMap } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { todayIso } from '../../../shared/format';
import { Ui } from '../../../shared/ui.service';
import { ProvidersApi } from '../../referential/referential.api';
import { Provider } from '../../referential/referential.models';
import { OrdersApi, ReorderApi } from '../procurement.api';
import { APP_PATH, ReorderSuggestion, ReorderUrgency } from '../procurement.models';

/** Numéro de commande généré : REA-aaaammjj-hhmm. */
export function reorderOrderNumber(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `REA-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
}

/** Quantités éditées par l'utilisateur, à défaut la quantité suggérée ; au moins 1. */
export function effectiveQty(row: ReorderSuggestion, edited: Record<number, number>): number {
  const q = Math.floor(Number(edited[row.productId] ?? row.suggestedQty));
  return Number.isFinite(q) && q >= 1 ? q : 1;
}

/** Libellé court du coefficient saisonnier : « ×1,4 », ou « — » s'il n'y en a pas. */
export function seasonLabel(factor: number | null | undefined, lang: 'fr' | 'en'): string {
  if (factor === null || factor === undefined) {
    return '—';
  }
  return `×${new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 2 }).format(factor)}`;
}

/** Tendance saisonnière : hausse, baisse ou neutre (écart de moins de 5 % ignoré). */
export function seasonTrend(factor: number | null | undefined): 'up' | 'down' | 'flat' {
  if (factor === null || factor === undefined || Math.abs(factor - 1) < 0.05) {
    return 'flat';
  }
  return factor > 1 ? 'up' : 'down';
}

/** Fournisseur commun à toutes les lignes (null si plusieurs fournisseurs ou aucun). */
export function commonProviderId(rows: ReorderSuggestion[]): number | null {
  const ids = new Set(rows.map((r) => r.providerId));
  if (ids.size !== 1) {
    return null;
  }
  return [...ids][0] ?? null;
}

@Component({
  selector: 'app-reorder',
  imports: [FormsModule, MatButtonModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './reorder.html',
  styleUrls: ['../orders/orders.css', './reorder.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reorder {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(ReorderApi);
  private readonly ordersApi = inject(OrdersApi);
  private readonly providersApi = inject(ProvidersApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['select', 'product', 'provider', 'urgency', 'stock', 'pending', 'avg', 'lead', 'season', 'cover', 'rop', 'qty'];

  protected readonly rows = signal<ReorderSuggestion[]>([]);
  protected readonly providers = signal<Provider[]>([]);
  protected readonly selected = signal<ReadonlySet<number>>(new Set());
  protected readonly edited = signal<Record<number, number>>({});
  protected readonly historyDays = signal(90);
  protected readonly leadTimeDays = signal(7);
  protected readonly includeOk = signal(false);
  protected readonly seasonality = signal(true);
  protected readonly providerId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly canCreate = computed(() => this.auth.pathAllowed(APP_PATH.ordersManage));
  protected readonly orderable = computed(() => this.rows().filter((r) => r.suggestedQty > 0));
  protected readonly allSelected = computed(
    () => this.orderable().length > 0 && this.orderable().every((r) => this.selected().has(r.productId)),
  );

  constructor() {
    this.providersApi.list().subscribe({ next: (p) => this.providers.set(p), error: () => undefined });
    this.reload();
  }

  protected providerName(p: Provider): string {
    return p.designation || p.code;
  }

  protected season(r: ReorderSuggestion): string {
    return seasonLabel(r.seasonalFactor, this.i18n.lang());
  }

  protected trend(r: ReorderSuggestion): 'up' | 'down' | 'flat' {
    return seasonTrend(r.seasonalFactor);
  }

  protected urgencyLabel(u: ReorderUrgency): string {
    return this.i18n.t(`reorder.urgency.${u}`);
  }

  protected selectedLabel(): string {
    return this.i18n.t('reorder.selected').replace('{n}', String(this.selected().size));
  }

  protected qty(row: ReorderSuggestion): number {
    return effectiveQty(row, this.edited());
  }

  protected reload(): void {
    this.loading.set(true);
    this.api.suggestions(this.historyDays(), this.leadTimeDays(), this.includeOk(), this.seasonality()).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.selected.set(new Set());
        this.edited.set({});
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected setNumber(target: 'history' | 'lead', event: Event): void {
    const v = Math.floor(Number((event.target as HTMLInputElement).value));
    if (!Number.isFinite(v)) {
      return;
    }
    if (target === 'history') {
      this.historyDays.set(Math.min(365, Math.max(7, v)));
    } else {
      this.leadTimeDays.set(Math.min(90, Math.max(0, v)));
    }
  }

  protected toggle(row: ReorderSuggestion, checked: boolean): void {
    const next = new Set(this.selected());
    if (checked) {
      next.add(row.productId);
    } else {
      next.delete(row.productId);
    }
    this.selected.set(next);
  }

  protected toggleAll(checked: boolean): void {
    this.selected.set(checked ? new Set(this.orderable().map((r) => r.productId)) : new Set());
  }

  protected setQty(row: ReorderSuggestion, event: Event): void {
    const v = Math.floor(Number((event.target as HTMLInputElement).value));
    this.edited.update((m) => ({ ...m, [row.productId]: Number.isFinite(v) && v >= 1 ? v : 1 }));
  }

  /** Crée une commande fournisseur (statut NON) avec les lignes sélectionnées ; les prix restent à saisir dans « Commandes ». */
  protected createOrder(): void {
    if (this.busy() || !this.canCreate() || this.selected().size === 0) {
      return;
    }
    const lines = this.rows().filter((r) => this.selected().has(r.productId));
    // Fournisseur choisi à la main, sinon le fournisseur habituel commun aux lignes sélectionnées.
    const pid = this.providerId() ?? commonProviderId(lines);
    if (pid === null) {
      this.ui.error(this.i18n.t('reorder.chooseProvider'));
      return;
    }
    const number = reorderOrderNumber(new Date());
    this.busy.set(true);
    this.ordersApi
      .create({
        number,
        orderDate: todayIso(),
        statut: 'NON',
        providerId: pid,
        userId: this.auth.profile()?.id ?? null,
      })
      .pipe(
        switchMap((order) =>
          lines.length
            ? forkJoin(
                lines.map((r) =>
                  this.ordersApi.createLine({
                    ordersId: order.id,
                    productId: r.productId,
                    quantity: this.qty(r),
                    unitPrice: 0,
                    discount: 0,
                    totalPrice: 0,
                  }),
                ),
              )
            : of([]),
        ),
      )
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.ui.info(this.i18n.t('reorder.created').replace('{number}', number).replace('{n}', String(lines.length)));
          this.selected.set(new Set());
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.ui.error(errorMessage(e));
        },
      });
  }
}
