import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../../core/auth/auth.models';
import { Assignment, AssignmentRequest, Sell, SellFilter, SellRequest } from './sales.models';

@Injectable({ providedIn: 'root' })
export class SellsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/sells`;

  filter = (f: SellFilter): Observable<Sell[]> => {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(f)) {
      if (v !== null && v !== undefined && v !== '') {
        params = params.set(k, String(v));
      }
    }
    return this.http.get<Sell[]>(`${this.url}/filter`, { params });
  };
  get = (id: number): Observable<Sell> => this.http.get<Sell>(`${this.url}/${id}`);
  /** Le backend renvoie un corps vide (null) si le numéro est inconnu. */
  byNumber = (code: string): Observable<Sell | null> => this.http.get<Sell | null>(`${this.url}/by-code`, { params: { code } });
  create = (dto: SellRequest): Observable<Sell> => this.http.post<Sell>(this.url, dto);
  update = (dto: SellRequest): Observable<Sell> => this.http.put<Sell>(this.url, dto);
}

@Injectable({ providedIn: 'root' })
export class AssignmentsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/affectations-vendeur`;

  planning = (pointDeVenteId: number, from: string, to: string): Observable<Assignment[]> =>
    this.http.get<Assignment[]>(`${this.url}/planning`, { params: { pointDeVenteId, from, to } });
  create = (dto: AssignmentRequest): Observable<Assignment> => this.http.post<Assignment>(this.url, dto);
  update = (dto: AssignmentRequest): Observable<Assignment> => this.http.put<Assignment>(this.url, dto);
  delete = (id: number): Observable<void> => this.http.delete<void>(`${this.url}/${id}`);
}
