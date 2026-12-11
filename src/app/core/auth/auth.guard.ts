import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';

/** Exige une session ; charge le profil (droits) si ce n'est pas déjà fait. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  if (auth.profile()) {
    return true;
  }
  return auth.loadProfile().pipe(
    map(() => true),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};

/** La page de login n'a pas de sens si l'utilisateur est déjà connecté. */
export const loginGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).createUrlTree(['/']) : true;
};

/** Exige un droit d'écran (ex. nav.access) ; sinon retour à l'accueil. */
export function screenGuard(code: string): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    return auth.screenAllowed(code) ? true : inject(Router).createUrlTree(['/']);
  };
}
