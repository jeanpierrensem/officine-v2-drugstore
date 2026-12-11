import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Observable, catchError, forkJoin, of } from 'rxjs';
import { errorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { blobToBase64, formatMoney } from '../../../shared/format';
import { downloadBlob } from '../../../shared/download';
import { Ui } from '../../../shared/ui.service';
import { CatalogApi } from '../../referential/referential.api';
import { CodeDescription } from '../../referential/referential.models';
import { SitesApi } from '../../organisation/organisation.api';
import { Site } from '../../organisation/organisation.models';
import { ProductsApi } from '../procurement.api';
import { APP_PATH, Product, ProductPrintRequest, ProductRequest } from '../procurement.models';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

interface RefLists {
  categories: CodeDescription[];
  types: CodeDescription[];
  forms: CodeDescription[];
  sections: CodeDescription[];
  packagings: CodeDescription[];
  thresholds: CodeDescription[];
  sites: Site[];
}

const EMPTY_REFS: RefLists = { categories: [], types: [], forms: [], sections: [], packagings: [], thresholds: [], sites: [] };

@Component({
  selector: 'app-products',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressBarModule, MatSelectModule, MatTableModule],
  templateUrl: './products.html',
  styleUrl: './products.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Products {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly api = inject(ProductsApi);
  private readonly catalog = inject(CatalogApi);
  private readonly sitesApi = inject(SitesApi);
  private readonly ui = inject(Ui);

  protected readonly columns = ['name', 'codeBar', 'famille', 'category', 'section', 'dosage', 'stock', 'cost', 'sell'];
  protected readonly items = signal<Product[]>([]);
  protected readonly refs = signal<RefLists>(EMPTY_REFS);
  protected readonly search = signal('');
  protected readonly categoryFilter = signal<number | null>(null);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly photoBlob = signal<Blob | null>(null);
  protected readonly photoUrl = signal<string | null>(null);

  protected readonly canManage = computed(() => this.auth.pathAllowed(APP_PATH.productsManage));
  protected readonly canDelete = computed(() => this.auth.pathAllowed(APP_PATH.productsDelete));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(500)]],
    codeBar: ['', [Validators.required, Validators.maxLength(255)]],
    famille: ['', Validators.maxLength(255)],
    dosage: ['', Validators.maxLength(255)],
    siteId: [null as number | null],
    categoryId: [null as number | null],
    drugTypeId: [null as number | null],
    formId: [null as number | null],
    sectionId: [null as number | null],
    packagingId: [null as number | null],
    thresholdIds: [[] as number[]],
  });

  protected readonly selected = computed(() => this.items().find((p) => p.id === this.selectedId()) ?? null);
  protected readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const cat = this.categoryFilter();
    return this.items().filter(
      (p) =>
        (cat === null || p.category?.id === cat) &&
        (!q || [p.name, p.codeBar, p.famille, p.dosage, p.category?.label, p.section?.label].some((v) => v?.toLowerCase().includes(q))),
    );
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.setPhoto(null));
    this.reload();
  }

  protected label(r: { code: string; description?: string | null }): string {
    return r.description || r.code;
  }

  protected money(v: number | null | undefined): string {
    return formatMoney(v, this.i18n.lang());
  }

  protected reload(selectId: number | null = null): void {
    this.loading.set(true);
    // Les référentiels sont des listes de saisie : un refus de droits ne doit pas bloquer les produits.
    const soft = <T>(o: Observable<T[]>) => o.pipe(catchError(() => of([] as T[])));
    forkJoin({
      products: this.api.list(),
      categories: soft(this.catalog.list('categories')),
      types: soft(this.catalog.list('drug-types')),
      forms: soft(this.catalog.list('forms')),
      sections: soft(this.catalog.list('sections')),
      packagings: soft(this.catalog.list('packagings')),
      thresholds: soft(this.catalog.list('thresholds')),
      sites: soft(this.sitesApi.list()),
    }).subscribe({
      next: ({ products, ...refs }) => {
        this.items.set(products);
        this.refs.set(refs);
        this.loading.set(false);
        const p = products.find((x) => x.id === selectId);
        if (p) {
          this.select(p);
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

  protected select(p: Product): void {
    this.selectedId.set(p.id);
    this.form.reset({
      name: p.name ?? '',
      codeBar: p.codeBar ?? '',
      famille: p.famille ?? '',
      dosage: p.dosage ?? '',
      siteId: p.site?.id ?? null,
      categoryId: p.category?.id ?? null,
      drugTypeId: p.drugType?.id ?? null,
      formId: p.form?.id ?? null,
      sectionId: p.section?.id ?? null,
      packagingId: p.packaging?.id ?? null,
      thresholdIds: (p.thresholds ?? []).map((t) => t.id),
    });
    this.loadPhoto(p);
  }

  protected clear(): void {
    this.selectedId.set(null);
    this.form.reset({
      name: '', codeBar: '', famille: '', dosage: '', siteId: null, categoryId: null, drugTypeId: null,
      formId: null, sectionId: null, packagingId: null, thresholdIds: [],
    });
    this.setPhoto(null);
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected save(): void {
    if (this.form.invalid || this.busy() || !this.canManage()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const current = this.selected();
    const dto: ProductRequest = {
      name: v.name.trim(),
      codeBar: v.codeBar.trim(),
      famille: v.famille.trim(),
      dosage: v.dosage.trim() || null,
      siteId: v.siteId,
      categoryId: v.categoryId,
      drugTypeId: v.drugTypeId,
      formId: v.formId,
      sectionId: v.sectionId,
      packagingId: v.packagingId,
      thresholdIds: v.thresholdIds,
    };
    this.busy.set(true);
    const call$ = current
      ? this.api.update({ ...dto, id: current.id, version: current.version })
      : this.api.create(dto);
    call$.subscribe({
      next: (p) => {
        this.busy.set(false);
        this.ui.info(this.i18n.t('common.saved'));
        this.reload(p.id);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected remove(): void {
    const p = this.selected();
    if (!p) {
      return;
    }
    this.ui.confirm(this.i18n.t('proc.products.confirmDelete'), this.i18n.t('common.delete')).subscribe((ok) => {
      if (!ok) {
        return;
      }
      this.api.delete(p.id).subscribe({
        next: () => {
          this.ui.info(this.i18n.t('common.deleted'));
          this.reload();
        },
        error: (e: unknown) => this.ui.error(errorMessage(e)),
      });
    });
  }

  // ---------- Photo ----------

  private loadPhoto(p: Product): void {
    if (!p.profilePhotoUrl) {
      this.setPhoto(null);
      return;
    }
    const id = p.id;
    this.api
      .photo(id)
      .pipe(catchError(() => of<Blob | null>(null)))
      .subscribe((blob) => {
        if (this.selectedId() === id) {
          this.setPhoto(blob && blob.size > 0 ? blob : null);
        }
      });
  }

  private setPhoto(blob: Blob | null): void {
    const old = this.photoUrl();
    if (old) {
      URL.revokeObjectURL(old);
    }
    this.photoBlob.set(blob);
    this.photoUrl.set(blob ? URL.createObjectURL(blob) : null);
  }

  protected onPhotoPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const id = this.selectedId();
    if (!file || id === null) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.ui.error(this.i18n.t('users.photo.notImage'));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      this.ui.error(this.i18n.t('users.photo.tooBig'));
      return;
    }
    this.busy.set(true);
    this.api.uploadPhoto(id, file).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.items.update((list) => list.map((x) => (x.id === p.id ? p : x)));
        this.setPhoto(file);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  protected removePhoto(): void {
    const id = this.selectedId();
    if (id === null) {
      return;
    }
    this.busy.set(true);
    this.api.deletePhoto(id).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.items.update((list) => list.map((x) => (x.id === p.id ? p : x)));
        this.setPhoto(null);
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  // ---------- PDF ----------

  protected exportPdf(): void {
    const ids = this.filtered().map((p) => p.id);
    if (!ids.length) {
      this.ui.error(this.i18n.t('proc.products.exportEmpty'));
      return;
    }
    this.busy.set(true);
    this.api.exportPdf(ids).subscribe({
      next: (blob) => {
        this.busy.set(false);
        downloadBlob(blob, 'officine-products.pdf');
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.ui.error(errorMessage(e));
      },
    });
  }

  /** Fiche imprimable du produit sélectionné (libellés, prix, stock et photo). */
  protected async printSheet(): Promise<void> {
    const p = this.selected();
    if (!p) {
      return;
    }
    this.busy.set(true);
    try {
      const photo = this.photoBlob();
      const dto: ProductPrintRequest = {
        productId: p.id,
        codeBar: p.codeBar,
        name: p.name,
        famille: p.famille || null,
        formLabel: p.form?.label ?? null,
        drugTypeLabel: p.drugType?.label ?? null,
        categoryLabel: p.category?.label ?? null,
        sectionLabel: p.section?.label ?? null,
        packagingLabel: p.packaging?.label ?? null,
        dosage: p.dosage || null,
        quantity: p.stockQuantity == null ? null : String(p.stockQuantity),
        costPrice: p.latestCostPrice == null ? null : String(p.latestCostPrice),
        sellPrice: p.latestSellPrice == null ? null : String(p.latestSellPrice),
        photoBase64: photo ? await blobToBase64(photo) : null,
        thresholdLabels: (p.thresholds ?? []).map((t) => t.label ?? t.code ?? ''),
        version: p.version,
      };
      this.api.printPdf(dto).subscribe({
        next: (blob) => {
          this.busy.set(false);
          downloadBlob(blob, `officine-product-${p.id}.pdf`);
        },
        error: (e: unknown) => {
          this.busy.set(false);
          this.ui.error(errorMessage(e));
        },
      });
    } catch (e) {
      this.busy.set(false);
      this.ui.error(errorMessage(e));
    }
  }
}
