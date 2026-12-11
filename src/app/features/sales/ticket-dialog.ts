import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { I18nService } from '../../core/i18n.service';
import { printText } from './ticket-text';

export interface TicketDialogData {
  number: string;
  text: string;
  canPrint: boolean;
}

@Component({
  selector: 'app-ticket-dialog',
  imports: [MatDialogModule, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ i18n.t('sales.ticket.dialogTitle') }} {{ data.number }}</h2>
    <mat-dialog-content>
      <pre class="ticket">{{ data.text }}</pre>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      @if (data.canPrint) {
        <button mat-flat-button type="button" (click)="print()">{{ i18n.t('sales.ticket.print') }}</button>
      }
      <button mat-stroked-button type="button" mat-dialog-close>{{ i18n.t('common.close') }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .ticket {
      margin: 0;
      font: 0.85rem/1.4 monospace;
      white-space: pre-wrap;
    }
  `,
})
export class TicketDialog {
  protected readonly i18n = inject(I18nService);
  protected readonly data = inject<TicketDialogData>(MAT_DIALOG_DATA);

  protected print(): void {
    printText(this.data.text);
  }
}
