import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../../core/auth/auth.models';
import { AbcCriterion, AbcResult, Anomaly, AnneePic, CaParPdv, ClassementProduit, MargeProduitLot, MoisPic, Synthese } from './pilotage.models';

function period(from: string, to: string, siteId: number | null): HttpParams {
  let p = new HttpParams().set('dtDebut', from).set('dtFin', to);
  if (siteId !== null) {
    p = p.set('siteId', siteId);
  }
  return p;
}

@Injectable({ providedIn: 'root' })
export class PilotageApi {
  private readonly http = inject(HttpClient);

  synthese = (from: string, to: string, siteId: number | null): Observable<Synthese> =>
    this.http.get<Synthese>(`${API_BASE}/dashboard/synthese`, { params: period(from, to, siteId) });
  caParPdv = (from: string, to: string, siteId: number | null): Observable<CaParPdv[]> =>
    this.http.get<CaParPdv[]>(`${API_BASE}/pilotage/ca-par-point-de-vente`, { params: period(from, to, siteId) });
  topProduits = (from: string, to: string, siteId: number | null, limit: number, sort: 'CA' | 'QUANTITE'): Observable<ClassementProduit[]> =>
    this.http.get<ClassementProduit[]>(`${API_BASE}/pilotage/top-produits`, {
      params: period(from, to, siteId).set('limit', limit).set('sort', sort),
    });
  classificationAbc = (
    from: string,
    to: string,
    siteId: number | null,
    critere: AbcCriterion,
    seuilA: number,
    seuilB: number,
  ): Observable<AbcResult> =>
    this.http.get<AbcResult>(`${API_BASE}/pilotage/classification-abc`, {
      params: period(from, to, siteId).set('critere', critere).set('seuilA', seuilA).set('seuilB', seuilB),
    });
  anomalies = (days: number): Observable<Anomaly[]> =>
    this.http.get<Anomaly[]>(`${API_BASE}/pilotage/anomalies`, { params: { days } });
  marges = (from: string, to: string, siteId: number | null): Observable<MargeProduitLot[]> =>
    this.http.get<MargeProduitLot[]>(`${API_BASE}/pilotage/marges-produit-lot`, { params: period(from, to, siteId) });
  moisActifs = (annee: number, siteId: number | null): Observable<MoisPic[]> => {
    let p = new HttpParams().set('annee', annee);
    if (siteId !== null) {
      p = p.set('siteId', siteId);
    }
    return this.http.get<MoisPic[]>(`${API_BASE}/pilotage/mois-plus-actifs`, { params: p });
  };
  anneesActives = (from: string, to: string, siteId: number | null): Observable<AnneePic[]> =>
    this.http.get<AnneePic[]>(`${API_BASE}/pilotage/annees-plus-actives`, { params: period(from, to, siteId) });
}
