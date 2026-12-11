import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE } from '../../core/auth/auth.models';
import { AppUser, Group, GroupRequest, MenuNode, UserRequest } from './security.models';

@Injectable({ providedIn: 'root' })
export class GroupsApi {
  private readonly http = inject(HttpClient);

  list(): Observable<Group[]> {
    return this.http.get<Group[]>(`${API_BASE}/groups`);
  }

  create(dto: GroupRequest): Observable<Group> {
    return this.http.post<Group>(`${API_BASE}/groups`, dto);
  }

  update(dto: GroupRequest): Observable<Group> {
    return this.http.put<Group>(`${API_BASE}/groups`, dto);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/groups/${id}`);
  }

  /** Remplace l'ensemble des menus du groupe. */
  setMenus(id: number, menuIds: number[]): Observable<Group> {
    return this.http.post<Group>(`${API_BASE}/groups/${id}/menus`, { menuIds });
  }
}

@Injectable({ providedIn: 'root' })
export class MenusApi {
  private readonly http = inject(HttpClient);

  habilitationTree(): Observable<MenuNode[]> {
    return this.http.get<MenuNode[]>(`${API_BASE}/menus/tree/habilitation`);
  }
}

@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);

  list(): Observable<AppUser[]> {
    return this.http.get<AppUser[]>(`${API_BASE}/users`);
  }

  create(dto: UserRequest): Observable<AppUser> {
    return this.http.post<AppUser>(`${API_BASE}/users`, dto);
  }

  update(dto: UserRequest): Observable<AppUser> {
    return this.http.put<AppUser>(`${API_BASE}/users`, dto);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/users/${id}`);
  }

  /** Lève le verrouillage de compte (droit « gérer les utilisateurs »). */
  unlock(id: number): Observable<AppUser> {
    return this.http.post<AppUser>(`${API_BASE}/users/${id}/unlock`, {});
  }

  photo(id: number): Observable<Blob> {
    return this.http.get(`${API_BASE}/users/${id}/photo`, { responseType: 'blob' });
  }

  uploadPhoto(id: number, file: File): Observable<AppUser> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<AppUser>(`${API_BASE}/users/${id}/photo`, body);
  }

  deletePhoto(id: number): Observable<AppUser> {
    return this.http.delete<AppUser>(`${API_BASE}/users/${id}/photo`);
  }

  /** PDF des utilisateurs donnés (ordre respecté) ; liste vide = PDF sans lignes. */
  exportPdf(userIds: number[]): Observable<Blob> {
    return this.http.post(`${API_BASE}/users/export/pdf`, { userIds }, { responseType: 'blob' });
  }
}
