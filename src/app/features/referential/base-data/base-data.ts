import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatExpansionModule } from '@angular/material/expansion';
import { AuthService } from '../../../core/auth/auth.service';
import { I18nService } from '../../../core/i18n.service';
import { REF_PATH } from '../referential.models';
import { CatalogConfig, CatalogCrud } from './catalog-crud';

interface Section {
  titleKey: string;
  config: CatalogConfig;
}

const SECTIONS: Section[] = [
  { titleKey: 'ref.base.categories', config: { endpoint: 'categories', pathCode: REF_PATH.categories } },
  { titleKey: 'ref.base.types', config: { endpoint: 'drug-types', pathCode: REF_PATH.types } },
  { titleKey: 'ref.base.sections', config: { endpoint: 'sections', pathCode: REF_PATH.sections, productsKind: 'by-section' } },
  {
    titleKey: 'ref.base.thresholds',
    config: { endpoint: 'thresholds', pathCode: REF_PATH.thresholds, threshold: true, productsKind: 'by-threshold' },
  },
  { titleKey: 'ref.base.forms', config: { endpoint: 'forms', pathCode: REF_PATH.forms } },
  { titleKey: 'ref.base.packaging', config: { endpoint: 'packagings', pathCode: REF_PATH.packaging } },
];

/** Données de base : un volet d'accordéon par catalogue, chargé à l'ouverture. */
@Component({
  selector: 'app-base-data',
  imports: [MatExpansionModule, CatalogCrud],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mat-accordion class="acc" displayMode="flat">
      @for (s of sections(); track s.config.endpoint) {
        <mat-expansion-panel>
          <mat-expansion-panel-header>
            <mat-panel-title>{{ i18n.t(s.titleKey) }}</mat-panel-title>
          </mat-expansion-panel-header>
          <ng-template matExpansionPanelContent>
            <app-catalog-crud [config]="s.config" />
          </ng-template>
        </mat-expansion-panel>
      }
    </mat-accordion>
  `,
  styles: `
    .acc {
      display: block;
      margin-top: 1rem;
    }
  `,
})
export class BaseData {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  protected readonly sections = computed(() => SECTIONS.filter((s) => this.auth.screenAllowed(s.config.pathCode)));
}
