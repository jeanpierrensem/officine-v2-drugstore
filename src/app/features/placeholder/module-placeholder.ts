import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { I18nService } from '../../core/i18n.service';

@Component({
  selector: 'app-module-placeholder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="box">
      <h1>{{ i18n.t(titleKey) }}</h1>
      <p>{{ i18n.t('module.placeholder') }}</p>
    </section>
  `,
  styles: `
    .box {
      padding: 2rem;
      color: var(--text);
    }
    p {
      color: var(--text-muted);
    }
  `,
})
export class ModulePlaceholder {
  protected readonly i18n = inject(I18nService);
  protected readonly titleKey = inject(ActivatedRoute).snapshot.data['titleKey'] as string;
}
