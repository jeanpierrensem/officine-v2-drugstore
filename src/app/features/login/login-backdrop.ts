import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';

export interface HelixParams {
  /** Axe vertical de l'hélice (unités de la viewBox 1000×700). */
  cx: number;
  y0: number;
  /** Espacement vertical entre deux paires de sphères. */
  dy: number;
  pairs: number;
  /** Rayon de l'hélice et rayon de base des sphères. */
  radius: number;
  sphere: number;
  /** Angle ajouté à chaque paire (enroulement) et vitesse de rotation en rad/s. */
  twist: number;
  speed: number;
  /** Inclinaison moyenne de l'axe en degrés (oscille de ±4° autour de cette valeur). */
  tilt: number;
  /** Balancement cyclique : amplitude en unités de la viewBox, durée d'un cycle en secondes, phase en radians. */
  sway: number;
  swayPeriod: number;
  phase: number;
  /** Glissement le long de l'axe en unités/s (signe = sens) : les sphères défilent en boucle, sans à-coup. */
  flow: number;
  /** Amplitude de la parallaxe en px. */
  depth: number;
  far: boolean;
  /** Masquée sur petit écran. */
  extra: boolean;
}

export interface Sphere {
  x: number;
  y: number;
  r: number;
  /** Profondeur de -1 (au fond) à 1 (au premier plan). */
  z: number;
  strand: 'a' | 'b';
}

export interface Rung {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface HelixFrame {
  /** Décalage du balancement et inclinaison courante (degrés) de l'axe. */
  dx: number;
  dy: number;
  tilt: number;
  /** Sphères triées de l'arrière vers l'avant (algorithme du peintre). */
  spheres: Sphere[];
  rungs: Rung[];
  pathA: string;
  pathB: string;
}

/** Calcule une image de la double hélice à l'instant t (secondes). Fonction pure, testable. */
export function helixGeometry(p: HelixParams, t: number): HelixFrame {
  const spheres: Sphere[] = [];
  const rungs: Rung[] = [];
  const a: string[] = [];
  const b: string[] = [];
  // Cycle de balancement : ellipse horizontale, légère oscillation verticale et d'inclinaison.
  const cycle = (2 * Math.PI * t) / p.swayPeriod + p.phase;
  const dx = p.sway * Math.sin(cycle);
  const dy = p.sway * 0.5 * Math.cos(cycle);
  const tilt = p.tilt + 4 * Math.sin(cycle + Math.PI / 2);
  // Glissement le long de l'axe : décalage f dans [0, dy) ; l'image à f = dy est identique à celle à f = 0
  // avec une paire de plus, donc la boucle est parfaitement continue. On trace une paire de part et d'autre.
  const f = (((p.flow * t) % p.dy) + p.dy) % p.dy;
  let n = 0;
  for (let i = -1; i <= p.pairs; i++) {
    const theta = (i + f / p.dy) * p.twist + t * p.speed;
    const y = p.y0 + i * p.dy + f;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const xa = p.cx + p.radius * c;
    const xb = p.cx - p.radius * c;
    spheres.push({ x: xa, y, z: s, r: p.sphere * (1 + 0.35 * s), strand: 'a' });
    spheres.push({ x: xb, y, z: -s, r: p.sphere * (1 - 0.35 * s), strand: 'b' });
    rungs.push({ x1: xa, y1: y, x2: xb, y2: y });
    a.push(`${n ? 'L' : 'M'}${xa.toFixed(1)},${y.toFixed(1)}`);
    b.push(`${n ? 'L' : 'M'}${xb.toFixed(1)},${y.toFixed(1)}`);
    n++;
  }
  spheres.sort((m, k) => m.z - k.z);
  return { dx, dy, tilt, spheres, rungs, pathA: a.join(' '), pathB: b.join(' ') };
}

export const HELICES: HelixParams[] = [
  // Les hélices dépassent largement de la scène (700 de haut) : on n'en voit jamais les extrémités.
  { cx: 170, y0: -120, dy: 50, pairs: 19, radius: 72, sphere: 11, twist: 0.5, speed: 0.55, tilt: -14, sway: 40, swayPeriod: 18, phase: 0, flow: 26, depth: 26, far: false, extra: false },
  { cx: 850, y0: -100, dy: 42, pairs: 21, radius: 52, sphere: 8, twist: 0.55, speed: -0.4, tilt: 16, sway: 28, swayPeriod: 24, phase: 2, flow: -20, depth: 12, far: true, extra: true },
];

/**
 * Fond 3D de la page de connexion : double hélice moléculaire en rotation lente (sphères en perspective), qui se
 * balance en boucle et dont les sphères glissent le long de l'axe ; parallaxe à la souris. Décoratif (aria-hidden), aux couleurs du thème (brin A = var(--accent)),
 * si l'utilisateur a demandé moins de mouvement, l'animation continue mais plus lentement et sans parallaxe
 * (ce fond est décoratif et très lent : le figer donnait l'impression d'une page cassée) ;
 * suspendue quand l'onglet est caché.
 */
@Component({
  selector: 'app-login-backdrop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      class="scene"
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1000 700"
      preserveAspectRatio="xMidYMid slice"
      [style.--mx]="mx()"
      [style.--my]="my()"
    >
      <defs>
        <radialGradient id="lb-a" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" class="a-light" />
          <stop offset="0.55" class="a-mid" />
          <stop offset="1" class="a-dark" />
        </radialGradient>
        <radialGradient id="lb-b" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" class="b-light" />
          <stop offset="0.55" class="b-mid" />
          <stop offset="1" class="b-dark" />
        </radialGradient>
        <filter id="lb-blur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>

      @for (h of helices(); track $index) {
        <g class="helix" [class.extra]="h.p.extra" [style.--d]="h.p.depth">
          <g
            [attr.transform]="'translate(' + h.f.dx + ' ' + h.f.dy + ') rotate(' + h.f.tilt + ' ' + h.p.cx + ' 350)'"
            [attr.filter]="h.p.far ? 'url(#lb-blur)' : null"
            [attr.opacity]="h.p.far ? 0.7 : 1"
          >
            <path [attr.d]="h.f.pathA" class="backbone" />
            <path [attr.d]="h.f.pathB" class="backbone" />
            @for (r of h.f.rungs; track $index) {
              <line [attr.x1]="r.x1" [attr.y1]="r.y1" [attr.x2]="r.x2" [attr.y2]="r.y2" class="rung" />
            }
            @for (s of h.f.spheres; track $index) {
              <circle
                [attr.cx]="s.x"
                [attr.cy]="s.y"
                [attr.r]="s.r"
                [attr.fill]="s.strand === 'a' ? 'url(#lb-a)' : 'url(#lb-b)'"
                [attr.opacity]="0.55 + 0.45 * ((s.z + 1) / 2)"
              />
            }
          </g>
        </g>
      }
    </svg>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
      /* Secours pour les navigateurs sans color-mix() : la déclaration suivante est ignorée par eux. */
      background: linear-gradient(135deg, #12304f, #0a1a2e);
      background:
        radial-gradient(circle at 20% 15%, color-mix(in srgb, var(--accent) 38%, #0a1a2e), transparent 60%),
        linear-gradient(135deg, #12304f, #0a1a2e);
    }
    /* Dégradés des sphères : couleur unie du thème (ou bleu) à défaut de color-mix(). */
    .a-light {
      stop-color: var(--accent);
      stop-color: color-mix(in srgb, var(--accent) 35%, white);
    }
    .a-mid {
      stop-color: var(--accent);
    }
    .a-dark {
      stop-color: var(--accent);
      stop-color: color-mix(in srgb, var(--accent) 55%, black);
    }
    .b-light {
      stop-color: #cfe6ff;
    }
    .b-mid {
      stop-color: #3b82f6;
    }
    .b-dark {
      stop-color: #173f8a;
    }
    .scene {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    .helix {
      transform: translate(calc(var(--mx, 0) * var(--d) * 1px), calc(var(--my, 0) * var(--d) * 1px));
      transition: transform 0.3s ease-out;
    }
    .backbone {
      fill: none;
      stroke: #8fb4d9;
      stroke-opacity: 0.35;
      stroke-width: 2;
      stroke-linejoin: round;
    }
    .rung {
      stroke: #8fb4d9;
      stroke-opacity: 0.4;
      stroke-width: 2;
    }
    @media (max-width: 640px) {
      .extra {
        display: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .helix {
        transition: none;
        transform: none;
      }
    }
  `,
})
export class LoginBackdrop {
  protected readonly mx = signal(0);
  protected readonly my = signal(0);
  /** Temps d'animation en secondes. */
  private readonly t = signal(0.6);

  protected readonly helices = computed(() => HELICES.map((p) => ({ p, f: helixGeometry(p, this.t()) })));

  private readonly reduced =
    typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Facteur de vitesse de l'animation : plus calme si le système demande de réduire les animations. */
  private readonly speed = motionScale(this.reduced);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof requestAnimationFrame !== 'function') {
        return;
      }
      let raf = 0;
      let last = performance.now();
      const loop = (now: number) => {
        // ~30 images/s suffisent pour une rotation lente et ménagent le processeur ; onglet caché : on saute.
        if (now - last >= 33) {
          if (!document.hidden) {
            this.t.update((t) => t + ((now - last) / 1000) * this.speed);
          }
          last = now;
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      destroyRef.onDestroy(() => cancelAnimationFrame(raf));
    });
  }

  @HostListener('window:pointermove', ['$event'])
  protected onPointer(e: PointerEvent): void {
    if (this.reduced) {
      return;
    }
    this.mx.set(parallaxOffset(e.clientX, window.innerWidth));
    this.my.set(parallaxOffset(e.clientY, window.innerHeight));
  }
}

/** Vitesse de l'animation : normale, ou réduite à 40 % quand le système demande moins de mouvement. */
export function motionScale(reducedMotion: boolean): number {
  return reducedMotion ? 0.4 : 1;
}

/** Position relative de la souris dans la fenêtre, de -1 (bord gauche/haut) à 1 (bord droit/bas). */
export function parallaxOffset(client: number, size: number): number {
  if (!size) {
    return 0;
  }
  return Math.max(-1, Math.min(1, (client / size - 0.5) * 2));
}
