import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../../core/auth/auth.models';
import {
  CentralAdjustRequest,
  CentralStock,
  CentralStockRequest,
  InternalOrder,
  InternalOrderRequest,
  OrderFilter,
  PdvAdjustRequest,
  PdvStock,
  PdvStockRequest,
  ProcessRequest,
  StockMovement,
  SuggestedLine,
} from './stock.models';

@Injectable({ providedIn: 'root' })
export class CentralStockApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<CentralStock[]> => this.http.get<CentralStock[]>(`${API_BASE}/stock-central`);
  byStore = (id: number): Observable<CentralStock[]> =>
    this.http.get<CentralStock[]>(`${API_BASE}/stock-central/by-magasin/${id}`);
  create = (dto: CentralStockRequest): Observable<CentralStock> =>
    this.http.post<CentralStock>(`${API_BASE}/stock-central`, dto);
  update = (dto: CentralStockRequest): Observable<CentralStock> =>
    this.http.put<CentralStock>(`${API_BASE}/stock-central`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/stock-central/${id}`);
  adjust = (dto: CentralAdjustRequest): Observable<CentralStock> =>
    this.http.post<CentralStock>(`${API_BASE}/stock-central/adjust-disponible`, dto);
}

@Injectable({ providedIn: 'root' })
export class PdvStockApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<PdvStock[]> => this.http.get<PdvStock[]>(`${API_BASE}/stock-pdv`);
  byOutlet = (id: number): Observable<PdvStock[]> =>
    this.http.get<PdvStock[]>(`${API_BASE}/stock-pdv/by-point-de-vente/${id}`);
  create = (dto: PdvStockRequest): Observable<PdvStock> => this.http.post<PdvStock>(`${API_BASE}/stock-pdv`, dto);
  update = (dto: PdvStockRequest): Observable<PdvStock> => this.http.put<PdvStock>(`${API_BASE}/stock-pdv`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/stock-pdv/${id}`);
  adjust = (dto: PdvAdjustRequest): Observable<PdvStock> =>
    this.http.post<PdvStock>(`${API_BASE}/stock-pdv/adjust-disponible`, dto);
}

@Injectable({ providedIn: 'root' })
export class MovementsApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<StockMovement[]> => this.http.get<StockMovement[]>(`${API_BASE}/mouvements-stock`);
  byProduct = (id: number): Observable<StockMovement[]> =>
    this.http.get<StockMovement[]>(`${API_BASE}/mouvements-stock/by-product/${id}`);
  byOutlet = (id: number): Observable<StockMovement[]> =>
    this.http.get<StockMovement[]>(`${API_BASE}/mouvements-stock/by-point-de-vente/${id}`);
  bySite = (id: number): Observable<StockMovement[]> =>
    this.http.get<StockMovement[]>(`${API_BASE}/mouvements-stock/by-site/${id}`);
}

@Injectable({ providedIn: 'root' })
export class InternalOrdersApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/bons-commande-interne`;

  filter = (f: OrderFilter): Observable<InternalOrder[]> => {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(f)) {
      if (v !== null && v !== undefined && v !== '') {
        params = params.set(k, String(v));
      }
    }
    return this.http.get<InternalOrder[]>(`${this.url}/filter`, { params });
  };
  get = (id: number): Observable<InternalOrder> => this.http.get<InternalOrder>(`${this.url}/${id}`);
  inProgress = (magasinCentralId: number): Observable<InternalOrder[]> =>
    this.http.get<InternalOrder[]>(`${this.url}/en-cours-traitement`, { params: { magasinCentralId } });
  suggest = (pointDeVenteId: number): Observable<SuggestedLine[]> =>
    this.http.get<SuggestedLine[]>(`${this.url}/suggest-lines`, { params: { pointDeVenteId } });
  create = (dto: InternalOrderRequest): Observable<InternalOrder> => this.http.post<InternalOrder>(this.url, dto);
  update = (dto: InternalOrderRequest): Observable<InternalOrder> => this.http.put<InternalOrder>(this.url, dto);
  process = (dto: ProcessRequest): Observable<InternalOrder> =>
    this.http.post<InternalOrder>(`${this.url}/traiter`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${this.url}/${id}`);
}
