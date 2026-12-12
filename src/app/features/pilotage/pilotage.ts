import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { I18nService } from '../../core/i18n.service';
import { CaTop } from './analysis/ca-top';
import { Margins } from './analysis/margins';
import { Rhythm } from './analysis/rhythm';
import { Abc } from './abc/abc';
import { Anomalies } from './anomalies/anomalies';
import { Dashboard } from './dashboard/dashboard';

@Component({
  selector: 'app-pilotage',
  imports: [MatTabsModule, Dashboard, CaTop, Margins, Rhythm, Abc, Anomalies],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page">
      <h1>{{ i18n.t('menu.dashboard') }}</h1>
      <mat-tab-group animationDuration="0ms">
        <mat-tab [label]="i18n.t('pil.tab.dashboard')">
          <ng-template matTabContent><app-dashboard /></ng-template>
        </mat-tab>
        <mat-tab [label]="i18n.t('pil.tab.ca')">
          <ng-template matTabContent><app-ca-top /></ng-template>
        </mat-tab>
        <mat-tab [label]="i18n.t('pil.tab.margins')">
          <ng-template matTabContent><app-margins /></ng-template>
        </mat-tab>
        <mat-tab [label]="i18n.t('pil.tab.rhythm')">
          <ng-template matTabContent><app-rhythm /></ng-template>
        </mat-tab>
        <mat-tab [label]="i18n.t('pil.tab.abc')">
          <ng-template matTabContent><app-abc /></ng-template>
        </mat-tab>
        <mat-tab [label]="i18n.t('pil.tab.anomalies')">
          <ng-template matTabContent><app-anomalies /></ng-template>
        </mat-tab>
      </mat-tab-group>
    </section>
  `,
  styles: `
    .page {
      padding: 1rem 1.5rem;
      color: var(--text);
    }
    h1 {
      margin: 0 0 0.5rem;
      font-size: 1.5rem;
      font-weight: 600;
    }
  `,
})
export class Pilotage {
  protected readonly i18n = inject(I18nService);
}
