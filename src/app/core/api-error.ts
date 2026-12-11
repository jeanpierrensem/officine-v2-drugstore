import { HttpErrorResponse } from '@angular/common/http';

/** Structure des erreurs 4xx du backend (ApiErrorResponse). */
interface ApiErrorBody {
  status?: number;
  error?: string;
  message?: string;
  fieldErrors?: { field: string; message: string }[];
  /** Compte verrouillé (HTTP 423) : secondes avant de pouvoir réessayer. */
  retryAfterSeconds?: number;
}

/**
 * Minutes (arrondies au-dessus, au moins 1) avant la fin d'un verrouillage de compte, ou null si l'erreur
 * n'est pas un verrouillage (HTTP 423). Lit le corps de la réponse, à défaut l'en-tête Retry-After.
 */
export function lockedMinutes(err: unknown): number | null {
  if (!(err instanceof HttpErrorResponse) || err.status !== 423) {
    return null;
  }
  const body = err.error as ApiErrorBody | null;
  const fromHeader = Number(err.headers?.get('Retry-After'));
  const seconds = Number(body?.retryAfterSeconds) || (Number.isFinite(fromHeader) ? fromHeader : 0);
  return Math.max(1, Math.ceil(seconds / 60));
}

/** Extrait un message lisible d'une erreur HTTP (ou d'une erreur quelconque). */
export function errorMessage(err: unknown, fallback = 'Erreur'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Serveur injoignable.';
    }
    const body = err.error as ApiErrorBody | string | null;
    if (body && typeof body === 'object') {
      const fields = body.fieldErrors?.map((f) => `${f.field} : ${f.message}`).join(' ; ');
      if (fields) {
        return fields;
      }
      if (body.message) {
        return body.message;
      }
    }
    if (typeof body === 'string' && body.trim() && body.length < 300) {
      return body;
    }
    return `${fallback} (HTTP ${err.status})`;
  }
  return err instanceof Error && err.message ? err.message : fallback;
}
