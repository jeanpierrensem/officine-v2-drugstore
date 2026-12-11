import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { API_BASE, CurrentUser, JwtAuthResponse, Session } from './auth.models';

const STORAGE_KEY = 'officine.session';

function loadSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const s = JSON.parse(raw) as Session;
    return s.accessToken && s.refreshToken ? s : null;
  } catch {
    return null;
  }
}

/**
 * Session JWT. Les jetons sont gardés dans sessionStorage (effacés à la fermeture de l'onglet) :
 * c'est un compromis, tout jeton stocké côté navigateur reste exposé à une faille XSS.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sessionSig = signal<Session | null>(loadSession());
  readonly profile = signal<CurrentUser | null>(null);

  readonly isAuthenticated = computed(() => this.sessionSig() !== null);
  readonly username = computed(() => this.sessionSig()?.username ?? '');
  readonly isAdmin = computed(() => this.sessionSig()?.roles.includes('ADMIN') ?? false);

  /** Requête de rafraîchissement partagée : une seule à la fois (les refresh tokens sont à usage unique). */
  private refreshInFlight$?: Observable<string>;

  accessToken(): string | null {
    return this.sessionSig()?.accessToken ?? null;
  }

  login(username: string, password: string, rememberMe = false): Observable<void> {
    return this.http
      .post<JwtAuthResponse>(`${API_BASE}/auth/login`, { username, password, rememberMe })
      .pipe(
        tap((r) => this.apply(r)),
        map(() => undefined),
      );
  }

  /** Vérifie un mot de passe sans toucher à la session en place (déverrouillage d'écran). */
  verifyPassword(password: string): Observable<boolean> {
    const username = this.username();
    if (!username || !password) {
      return of(false);
    }
    return this.http
      .post<JwtAuthResponse>(`${API_BASE}/auth/login`, { username, password, rememberMe: false })
      .pipe(
        tap((r) => this.apply(r)),
        map(() => true),
        catchError(() => of(false)),
      );
  }

  refresh(): Observable<string> {
    const session = this.sessionSig();
    if (!session) {
      return throwError(() => new Error('Pas de session'));
    }
    this.refreshInFlight$ ??= this.http
      .post<JwtAuthResponse>(`${API_BASE}/auth/refresh`, { refreshToken: session.refreshToken })
      .pipe(
        tap((r) => this.apply(r)),
        map((r) => r.accessToken),
        finalize(() => (this.refreshInFlight$ = undefined)),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshInFlight$;
  }

  /** Charge le profil (groupe, droits). */
  loadProfile(): Observable<CurrentUser> {
    return this.http
      .get<CurrentUser>(`${API_BASE}/users/me`)
      .pipe(tap((p) => this.profile.set(p)));
  }

  logout(redirect = true): void {
    const session = this.sessionSig();
    if (session) {
      // Best effort : révocation du refresh token côté serveur.
      this.http
        .post(`${API_BASE}/auth/logout`, { refreshToken: session.refreshToken })
        .pipe(catchError(() => of(null)))
        .subscribe();
    }
    this.clear();
    if (redirect) {
      void this.router.navigate(['/login']);
    }
  }

  /** Efface la session locale sans appel serveur (échec du refresh, par exemple). */
  expire(): void {
    this.clear();
    void this.router.navigate(['/login']);
  }

  /** L'utilisateur a-t-il accès à cet écran (ou à l'un de ses sous-droits) ? */
  screenAllowed(code: string): boolean {
    if (this.isAdmin()) {
      return true;
    }
    return (this.profile()?.menuPathCodes ?? []).some((c) => c === code || c.startsWith(code + '.'));
  }

  /** L'utilisateur possède-t-il exactement ce droit (bouton, action) ? */
  pathAllowed(code: string): boolean {
    return this.isAdmin() || (this.profile()?.menuPathCodes ?? []).includes(code);
  }

  private apply(r: JwtAuthResponse): void {
    const session: Session = {
      accessToken: r.accessToken,
      refreshToken: r.refreshToken,
      username: r.username,
      roles: r.roles ?? [],
    };
    this.sessionSig.set(session);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // stockage indisponible : la session reste en mémoire
    }
  }

  private clear(): void {
    this.sessionSig.set(null);
    this.profile.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignoré
    }
  }
}
