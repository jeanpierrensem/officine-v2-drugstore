import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../../core/auth/auth.models';
import {
  CentralStore,
  CentralStoreRequest,
  SalesOutlet,
  SalesOutletRequest,
  Site,
  SiteRequest,
} from './organisation.models';

@Injectable({ providedIn: 'root' })
export class SitesApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<Site[]> => this.http.get<Site[]>(`${API_BASE}/sites`);
  outlets = (siteId: number): Observable<SalesOutlet[]> =>
    this.http.get<SalesOutlet[]>(`${API_BASE}/sites/${siteId}/points-de-vente`);
  create = (dto: SiteRequest): Observable<Site> => this.http.post<Site>(`${API_BASE}/sites`, dto);
  update = (dto: SiteRequest): Observable<Site> => this.http.put<Site>(`${API_BASE}/sites`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/sites/${id}`);
}

@Injectable({ providedIn: 'root' })
export class CentralStoresApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<CentralStore[]> => this.http.get<CentralStore[]>(`${API_BASE}/magasins-centraux`);
  create = (dto: CentralStoreRequest): Observable<CentralStore> =>
    this.http.post<CentralStore>(`${API_BASE}/magasins-centraux`, dto);
  update = (dto: CentralStoreRequest): Observable<CentralStore> =>
    this.http.put<CentralStore>(`${API_BASE}/magasins-centraux`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/magasins-centraux/${id}`);
}

@Injectable({ providedIn: 'root' })
export class SalesOutletsApi {
  private readonly http = inject(HttpClient);
  list = (): Observable<SalesOutlet[]> => this.http.get<SalesOutlet[]>(`${API_BASE}/points-de-vente`);
  create = (dto: SalesOutletRequest): Observable<SalesOutlet> =>
    this.http.post<SalesOutlet>(`${API_BASE}/points-de-vente`, dto);
  update = (dto: SalesOutletRequest): Observable<SalesOutlet> =>
    this.http.put<SalesOutlet>(`${API_BASE}/points-de-vente`, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${API_BASE}/points-de-vente/${id}`);
}
