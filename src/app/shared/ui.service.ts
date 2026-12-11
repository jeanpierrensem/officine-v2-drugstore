import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, map } from 'rxjs';
import { I18nService } from '../core/i18n.service';
import { ConfirmDialog } from './confirm-dialog';
import { TableDialog, TableDialogData } from './table-dialog';

/** Confirmations et messages utilisateur communs. */
@Injectable({ providedIn: 'root' })
export class Ui {
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  private readonly i18n = inject(I18nService);

  confirm(message: string, confirmLabel?: string): Observable<boolean> {
    return this.dialog
      .open(ConfirmDialog, { data: { message, confirmLabel }, autoFocus: 'dialog' })
      .afterClosed()
      .pipe(map((r) => r === true));
  }

  /** Affiche un tableau en lecture seule dans un dialogue. */
  table<T>(data: TableDialogData<T>): void {
    this.dialog.open(TableDialog, { data, width: '48rem', maxWidth: '95vw' });
  }

  info(message: string): void {
    this.snack.open(message, this.i18n.t('common.close'), { duration: 4000 });
  }

  /** Les erreurs restent affichées jusqu'à fermeture : l'utilisateur doit pouvoir les lire. */
  error(message: string): void {
    this.snack.open(message, this.i18n.t('common.close'), { duration: 10000, panelClass: 'snack-error' });
  }
}
