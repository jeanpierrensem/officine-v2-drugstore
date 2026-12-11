import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../../core/auth/auth.models';
import {
  Batch,
  BatchRequest,
  CodeDescription,
  CodeDescriptionRequest,
  ProductSummary,
  Provider,
  ProviderRequest,
} from './referential.models';

@Injectable({ providedIn: 'root' })
export class ProvidersApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<Provider[]> => this.http.get<Provider[]>(`${API_BASE}/providers`);
  create = (dto: ProviderRequest): Observable<Provider> => this.http.post<Provider>(`${API_BASE}/providers`, dto);
  update = (dto: ProviderRequest): Observable<Provider> => this.http.put<Provider>(`${API_BASE}/providers`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/providers/${id}`);
}

@Injectable({ providedIn: 'root' })
export class BatchesApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<Batch[]> => this.http.get<Batch[]>(`${API_BASE}/batches`);
  byProvider = (providerId: number): Observable<Batch[]> =>
    this.http.get<Batch[]>(`${API_BASE}/batches/by-provider/${providerId}`);
  create = (dto: BatchRequest): Observable<Batch> => this.http.post<Batch>(`${API_BASE}/batches`, dto);
  update = (dto: BatchRequest): Observable<Batch> => this.http.put<Batch>(`${API_BASE}/batches`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/batches/${id}`);
}

/** Produits rattachés à un lot, un rayon ou un seuil (nécessite le droit sur l'écran Produits). */
@Injectable({ providedIn: 'root' })
export class ProductsLookupApi {
  private readonly http = inject(HttpClient);
  by = (kind: 'by-batch' | 'by-section' | 'by-threshold', id: number): Observable<ProductSummary[]> =>
    this.http.get<ProductSummary[]>(`${API_BASE}/products/${kind}/${id}`);
}

/** CRUD générique des données de base ; `endpoint` : categories, drug-types, sections, thresholds, forms, packagings. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  list = (endpoint: string): Observable<CodeDescription[]> =>
    this.http.get<CodeDescription[]>(`${API_BASE}/${endpoint}`);
  create = (endpoint: string, dto: CodeDescriptionRequest): Observable<CodeDescription> =>
    this.http.post<CodeDescription>(`${API_BASE}/${endpoint}`, dto);
  update = (endpoint: string, dto: CodeDescriptionRequest): Observable<CodeDescription> =>
    this.http.put<CodeDescription>(`${API_BASE}/${endpoint}`, dto);
  delete = (endpoint: string, id: number): Observable<void> =>
    this.http.delete<void>(`${API_BASE}/${endpoint}/${id}`);
}
