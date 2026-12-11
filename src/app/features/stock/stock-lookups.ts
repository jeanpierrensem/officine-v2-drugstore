import { Injectable, computed, inject, signal } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { CentralStoresApi, SalesOutletsApi } from '../organisation/organisation.api';
import { CentralStore, SalesOutlet } from '../organisation/organisation.models';
import { ProductsApi } from '../procurement/procurement.api';
import { Product } from '../procurement/procurement.models';
import { BatchesApi } from '../referential/referential.api';
import { Batch } from '../referential/referential.models';

/**
 * Listes de référence partagées par les écrans Stock.
 * Chaque liste est tolérante : un droit manquant ne bloque pas l'écran (libellés repliés sur « #id »).
 */
@Injectable({ providedIn: 'root' })
export class StockLookups {
  private readonly productsApi = inject(ProductsApi);
  private readonly batchesApi = inject(BatchesApi);
  private readonly storesApi = inject(CentralStoresApi);
  private readonly outletsApi = inject(SalesOutletsApi);

  readonly products = signal<Product[]>([]);
  readonly batches = signal<Batch[]>([]);
  readonly stores = signal<CentralStore[]>([]);
  readonly outlets = signal<SalesOutlet[]>([]);
  private loaded = false;

  private readonly productMap = computed(() => new Map(this.products().map((p) => [p.id, p.name])));
  private readonly batchMap = computed(() => new Map(this.batches().map((b) => [b.id, b.number])));
  private readonly storeMap = computed(() => new Map(this.stores().map((s) => [s.id, s.libelle])));
  private readonly outletMap = computed(() => new Map(this.outlets().map((o) => [o.id, o.libelle])));

  /** Charge une seule fois (rafraîchissable avec `force`). */
  load(force = false): void {
    if (this.loaded && !force) {
      return;
    }
    this.loaded = true;
    forkJoin({
      products: this.productsApi.list().pipe(catchError(() => of([] as Product[]))),
      batches: this.batchesApi.list().pipe(catchError(() => of([] as Batch[]))),
      stores: this.storesApi.list().pipe(catchError(() => of([] as CentralStore[]))),
      outlets: this.outletsApi.list().pipe(catchError(() => of([] as SalesOutlet[]))),
    }).subscribe((r) => {
      this.products.set(r.products);
      this.batches.set(r.batches);
      this.stores.set(r.stores);
      this.outlets.set(r.outlets);
    });
  }

  product(id: number | null | undefined): string {
    return id == null ? '' : (this.productMap().get(id) ?? `#${id}`);
  }

  batch(id: number | null | undefined): string {
    return id == null ? '' : (this.batchMap().get(id) ?? `#${id}`);
  }

  store(id: number | null | undefined): string {
    return id == null ? '' : (this.storeMap().get(id) ?? `#${id}`);
  }

  outlet(id: number | null | undefined): string {
    return id == null ? '' : (this.outletMap().get(id) ?? `#${id}`);
  }
}
