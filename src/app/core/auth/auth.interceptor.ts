import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, of, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const PUBLIC_PATHS = ['/api/auth/login', '/api/auth/refresh', '/api/auth/register'];

function isPublic(url: string): boolean {
  return PUBLIC_PATHS.some((p) => url.includes(p));
}

function withToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

/**
 * Ajoute le Bearer token ; sur 401, tente UN rafraîchissement (partagé entre requêtes concurrentes)
 * puis rejoue la requête une seule fois. Si le refresh échoue ou que le rejeu renvoie encore 401,
 * la session est fermée et l'utilisateur est renvoyé au login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  if (!req.url.startsWith('/api') || isPublic(req.url)) {
    return next(req);
  }

  const usedToken = auth.accessToken();
  const first$ = usedToken ? next(withToken(req, usedToken)) : next(req);

  return first$.pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401 || !usedToken) {
        return throwError(() => err);
      }

      const current = auth.accessToken();
      // Un autre appel a déjà renouvelé le jeton entre-temps : on rejoue avec le nouveau.
      const newToken$: Observable<string> =
        current && current !== usedToken
          ? of(current)
          : auth.refresh().pipe(
              catchError((refreshErr: unknown) => {
                auth.expire();
                return throwError(() => refreshErr);
              }),
            );

      return newToken$.pipe(
        switchMap((token) => next(withToken(req, token))),
        catchError((retryErr: unknown) => {
          if (retryErr instanceof HttpErrorResponse && retryErr.status === 401) {
            auth.expire();
          }
          return throwError(() => retryErr);
        }),
      );
    }),
  );
};
