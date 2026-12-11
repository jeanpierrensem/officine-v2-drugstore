import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatTableModule } from '@angular/material/table';
import { I18nService } from '../core/i18n.service';

export interface TableDialogColumn<T> {
  header: string;
  value: (row: T) => string;
}

export interface TableDialogData<T = never> {
  title: string;
  columns: TableDialogColumn<T>[];
  rows: T[];
}

/** Dialogue de consultation : un titre et un tableau en lecture seule. */
@Component({
  selector: 'app-table-dialog',
  imports: [MatDialogModule, MatButtonModule, MatTableModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      @if (data.rows.length) {
        <table class="t">
          <thead>
            <tr>
              @for (c of data.columns; track c.header) {
                <th>{{ c.header }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of data.rows; track $index) {
              <tr>
                @for (c of data.columns; track c.header) {
                  <td>{{ c.value(row) }}</td>
                }
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <p>{{ i18n.t('common.noData') }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button mat-dialog-close>{{ i18n.t('common.close') }}</button>
    </mat-dialog-actions>
  `,
  styles: `
    .t {
      width: 100%;
      border-collapse: collapse;
    }
    th,
    td {
      padding: 0.4rem 0.75rem;
      text-align: left;
      border-bottom: 1px solid var(--border);
    }
    th {
      position: sticky;
      top: 0;
      background: var(--surface);
    }
  `,
})
export class TableDialog {
  protected readonly i18n = inject(I18nService);
  protected readonly data = inject<TableDialogData<never>>(MAT_DIALOG_DATA) as unknown as {
    title: string;
    columns: { header: string; value: (row: unknown) => string }[];
    rows: unknown[];
  };
}
