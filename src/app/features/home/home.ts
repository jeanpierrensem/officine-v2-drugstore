import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n.service';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="hero">
      <svg class="hero-cross" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z" />
      </svg>
      <div class="hero-card">
        <h1>{{ i18n.t('home.signedIn') }}</h1>
        <p>{{ i18n.t('home.pick') }}</p>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .hero {
      position: relative;
      display: grid;
      place-items: center;
      height: 100%;
      padding: 2rem;
      overflow: hidden;
      background:
        var(--hero-image, none) center / cover no-repeat,
        radial-gradient(circle at 25% 20%, var(--hero-glow), transparent 55%),
        linear-gradient(135deg, var(--hero-from), var(--hero-to));
    }
    .hero-cross {
      position: absolute;
      left: 8%;
      top: 14%;
      width: min(32vw, 360px);
      fill: var(--hero-cross);
      opacity: 0.55;
      filter: drop-shadow(0 0 24px var(--hero-glow));
    }
    .hero-card {
      position: relative;
      max-width: 34rem;
      padding: 2rem 2.5rem;
      border-radius: 1rem;
      background: var(--card-bg);
      color: var(--text);
      box-shadow: 0 10px 40px rgb(0 0 0 / 0.12);
      backdrop-filter: blur(6px);
      text-align: center;
    }
    h1 {
      margin: 0 0 0.75rem;
      font-size: 2rem;
      font-weight: 600;
      letter-spacing: -0.02em;
    }
    p {
      margin: 0;
      font-size: 1.15rem;
      color: var(--text-muted);
    }
  `,
})
export class Home {
  protected readonly i18n = inject(I18nService);
}
