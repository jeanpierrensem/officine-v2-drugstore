import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { Ui } from '../../../shared/ui.service';
import { CatalogApi, ProductsLookupApi } from '../referential.api';
import { CodeDescription, CodeDescriptionRequest } from '../referential.models';

export interface CatalogConfig {
  /** Segment d'URL : categories, drug-types, sections, thresholds, forms, packagings. */
  endpoint: string;
  /** Droit d'accès exact (les règles du backend ne distinguent pas lecture/écriture ici). */
  pathCode: string;
  /** Seuils : ajoute le niveau et la couleur. */
  threshold?: boolean;
  /** Bouton « voir les produits » (rayons et seuils). */
  productsKind?: 'by-section' | 'by-threshold';
}

const DEFAULT_COLOR = '#2e7d32';

@Component({
  selector: 'app-catalog-crud',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatTableModule],
  templateUrl: './catalog-crud.html',
  styleUrl: '../referential-crud.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CatalogCrud implements OnInit {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(CatalogApi);
  private readonly productsApi = inject(ProductsLookupApi);
  private readonly ui = inject(Ui);

  readonly config = input.required<CatalogConfig>();

  protected readonly items = signal<CodeDescription[]>([]);
  protected readonly search = signal('');
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  protected readonly allowed = computed(() => this.auth.pathAllowed(this.config().pathCode));
  protected readonly columns = computed(() =>
    this.config().threshold ? ['code', 'description', 'level', 'color'] : ['code', 'description'],
  );

  protected readonly form = inject(FormBuilder).nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', Validators.maxLength(1000)],
    level: [0, [Validators.min(0), Validators.pattern(/^\d+$/)]],
    colorHex: [DEFAULT_COLOR, Validators.maxLength(32)],
  });

  protected readonly selected = computed(() => this.items().find((i) => i.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return q ? this.items().filter((i) => [i.code, i.description].some((v) => v?.toLowerCase().includes(q))) : this.items();
  });

  /** Les entrées (`config`) ne sont disponibles qu'après la création : chargement dans ngOnInit. */
  ngOnInit(): void {
    this.reload();
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    this.api.list(this.config().endpoint).subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
        const found = list.find((x) => x.id === selectId);
        if (found) {
          this.select(found);
        } else {
          this.clear();
        }
      },
      error: (e: unknown) => {
        this.loading.set(false);
        this.ui.error(errorMessage(e, this.i18n.t('common.loadError')));
      },
    });
  }

  protected select(item: CodeDescription): void {
    this.selectedId.set(item.id);
    this.form.reset({
      code: item.code ?? '',
      description: item.description ?? '',
      level: item.level ?? 0,
      colorHex: item.colorHex || DEFAULT_COLOR,
    });
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({ code: '', description: '', level: 0, colorHex: DEFAULT_COLOR });
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected setColor(event: Event): void {
    this.form.controls.colorHex.setValue((event.target as HTMLInputElement).value);
  }

  protected save(): void {
    if (this.form.invalid || this.busy() || !this.allowed()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const dto: CodeDescriptionRequest = { code: v.code.trim(), description: v.description.trim() || null };
    if (this.config().threshold) {
      dto.level = Number(v.level);
      dto.colorHex = v.colorHex || null;
    }
    const id = this.selectedId();
    const endpoint = this.config().endpoint;
    this.busy.set(true);
    (id === null ? this.api.create(endpoint, dto) : this.api.update(endpoint, { ...dto, id })).subscribe({
      next: (saved) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(saved.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected remove(): void {
    const item = this.selected();
    if (!item) {
      return;
    }
    this.ui.confirm(this.i18n.t('ref.base.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.delete(this.config().endpoint, item.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload();
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }

  protected viewProducts(): void {
    const item = this.selected();
    const kind = this.config().productsKind;
    if (!item || !kind) {
      return;
    }
    this.productsApi.by(kind, item.id).subscribe({
      next: (rows) =>
        this.ui.table({
          title: `${this.i18n.t('ref.productsOf')} ${item.description || item.code}`,
          rows,
          columns: [
            { header: this.i18n.t('ref.product.name'), value: (p) => p.name },
            { header: this.i18n.t('ref.product.codeBar'), value: (p) => p.codeBar ?? '' },
            { header: this.i18n.t('ref.product.category'), value: (p) => p.category?.label ?? '' },
            { header: this.i18n.t('ref.product.stock'), value: (p) => (p.stockQuantity == null ? '' : String(p.stockQuantity)) },
          ],
        }),
      error: (e: unknown) => this.ui.error(errorMessage(e)),
    });
  }
}
