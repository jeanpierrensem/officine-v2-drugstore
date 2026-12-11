import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SeriePoint } from './pilotage.models';

const compact = (n: number) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
let uid = 0;

export const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];

/** Courbe en aire : axes, grille, dégradé, points survolables (info-bulle native). */
@Component({
  selector: 'app-area-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="chart" viewBox="0 0 600 240" role="img" [attr.aria-label]="label()">
      <defs>
        <linearGradient [attr.id]="gid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.45" />
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      @for (t of ticks(); track t.y) {
        <line [attr.x1]="left" [attr.x2]="right" [attr.y1]="t.y" [attr.y2]="t.y" class="grid" />
        <text [attr.x]="left - 8" [attr.y]="t.y + 4" text-anchor="end" class="axis">{{ t.label }}</text>
      }
      @if (geo(); as g) {
        <path [attr.d]="g.area" [attr.fill]="'url(#' + gid + ')'" />
        <path [attr.d]="g.line" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
        @for (p of g.points; track $index) {
          <g class="pt">
            <rect [attr.x]="p.x - g.step / 2" [attr.y]="top" [attr.width]="g.step" [attr.height]="bottom - top" fill="transparent" />
            <line [attr.x1]="p.x" [attr.x2]="p.x" [attr.y1]="top" [attr.y2]="bottom" class="cursor" />
            <circle [attr.cx]="p.x" [attr.cy]="p.y" r="4.5" class="dot" />
            <title>{{ p.date }} — {{ p.text }}</title>
          </g>
        }
        @for (l of g.xLabels; track l.x) {
          <text [attr.x]="l.x" [attr.y]="bottom + 20" text-anchor="middle" class="axis">{{ l.text }}</text>
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    .chart {
      width: 100%;
      height: auto;
      overflow: visible;
    }
    .grid {
      stroke: var(--border);
      stroke-dasharray: 3 4;
    }
    .axis {
      fill: var(--text-muted);
      font-size: 11px;
    }
    .pt .dot,
    .pt .cursor {
      opacity: 0;
      transition: opacity 0.12s;
    }
    .pt .dot {
      fill: var(--card-bg);
      stroke: var(--accent);
      stroke-width: 2.5;
    }
    .pt .cursor {
      stroke: var(--accent);
      stroke-opacity: 0.35;
    }
    .pt:hover .dot,
    .pt:hover .cursor {
      opacity: 1;
    }
  `,
})
export class AreaChart {
  readonly points = input.required<SeriePoint[]>();
  readonly format = input<(n: number) => string>((n) => String(n));
  readonly label = input('');

  protected readonly gid = `area-${uid++}`;
  protected readonly left = 52;
  protected readonly right = 588;
  protected readonly top = 12;
  protected readonly bottom = 206;

  private readonly scale = computed(() => {
    const max = Math.max(0, ...this.points().map((p) => Number(p.valeur) || 0));
    // Arrondit le maximum à une valeur « ronde » pour des graduations lisibles.
    const pow = Math.pow(10, Math.floor(Math.log10(max || 1)));
    const niceMax = Math.ceil((max || 1) / pow) * pow;
    return niceMax;
  });

  protected readonly ticks = computed(() => {
    const max = this.scale();
    return [0, 1, 2, 3, 4].map((i) => ({
      y: this.bottom - (i / 4) * (this.bottom - this.top),
      label: compact((max / 4) * i),
    }));
  });

  protected readonly geo = computed(() => {
    const pts = this.points();
    if (!pts.length) {
      return null;
    }
    const max = this.scale();
    const n = pts.length;
    const step = n > 1 ? (this.right - this.left) / (n - 1) : this.right - this.left;
    const fmt = this.format();
    const coords = pts.map((p, i) => ({
      x: n > 1 ? this.left + i * step : (this.left + this.right) / 2,
      y: this.bottom - ((Number(p.valeur) || 0) / max) * (this.bottom - this.top),
      date: p.date,
      text: fmt(Number(p.valeur) || 0),
    }));
    const line = coords.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const area = `${line} L${coords[n - 1].x.toFixed(1)},${this.bottom} L${coords[0].x.toFixed(1)},${this.bottom} Z`;
    const idx = n <= 3 ? coords.map((_, i) => i) : [0, Math.floor((n - 1) / 2), n - 1];
    const xLabels = idx.map((i) => ({ x: coords[i].x, text: pts[i].date.slice(5) }));
    return { line, area, points: coords, step: Math.max(step, 12), xLabels };
  });
}

/** Anneau : répartition en parts, total au centre, légende avec pourcentages. */
@Component({
  selector: 'app-donut-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <svg class="donut" viewBox="0 0 120 120" role="img" [attr.aria-label]="label()">
        <circle cx="60" cy="60" r="44" fill="none" stroke="var(--border)" stroke-width="16" opacity="0.4" />
        @for (s of slices(); track s.label) {
          <circle
            cx="60"
            cy="60"
            r="44"
            fill="none"
            [attr.stroke]="s.color"
            stroke-width="16"
            [attr.stroke-dasharray]="s.dash"
            [attr.stroke-dashoffset]="s.offset"
            transform="rotate(-90 60 60)"
            class="slice"
          >
            <title>{{ s.label }} — {{ s.text }} ({{ s.pct }} %)</title>
          </circle>
        }
        <text x="60" y="57" text-anchor="middle" class="c-top">{{ centerTop() }}</text>
        <text x="60" y="72" text-anchor="middle" class="c-bottom">{{ centerBottom() }}</text>
      </svg>
      <ul class="legend">
        @for (s of slices(); track s.label) {
          <li>
            <span class="sw" [style.background]="s.color"></span>
            <span class="name">{{ s.label }}</span>
            <span class="pct">{{ s.pct }} %</span>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    .wrap {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 1rem;
    }
    .donut {
      width: 11rem;
      flex: none;
    }
    .slice {
      transition: stroke-width 0.15s;
    }
    .slice:hover {
      stroke-width: 20;
    }
    .c-top {
      fill: var(--text);
      font-size: 11px;
      font-weight: 700;
    }
    .c-bottom {
      fill: var(--text-muted);
      font-size: 6.5px;
    }
    .legend {
      flex: 1;
      min-width: 9rem;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 0.85rem;
    }
    .legend li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.2rem 0;
    }
    .sw {
      width: 0.7rem;
      height: 0.7rem;
      border-radius: 50%;
      flex: none;
    }
    .name {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pct {
      font-weight: 600;
    }
  `,
})
export class DonutChart {
  readonly items = input.required<{ label: string; value: number }[]>();
  readonly format = input<(n: number) => string>((n) => String(n));
  readonly label = input('');
  readonly centerBottom = input('');

  private static readonly C = 2 * Math.PI * 44;

  protected readonly total = computed(() => this.items().reduce((s, i) => s + (Number(i.value) || 0), 0));
  protected readonly centerTop = computed(() => compact(this.total()));
  protected readonly slices = computed(() => {
    const total = this.total();
    if (total <= 0) {
      return [];
    }
    const fmt = this.format();
    let acc = 0;
    return this.items()
      .filter((i) => Number(i.value) > 0)
      .map((i, idx) => {
        const frac = Number(i.value) / total;
        const len = frac * DonutChart.C;
        const slice = {
          label: i.label,
          color: CHART_COLORS[idx % CHART_COLORS.length],
          dash: `${Math.max(len - 1.5, 0.1).toFixed(2)} ${(DonutChart.C - len + 1.5).toFixed(2)}`,
          offset: (-acc).toFixed(2),
          pct: Math.round(frac * 1000) / 10,
          text: fmt(Number(i.value)),
        };
        acc += len;
        return slice;
      });
  });
}

/** Histogramme vertical simple (une valeur par point), avec infobulle. */
@Component({
  selector: 'app-column-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="chart" viewBox="0 0 600 200" role="img" [attr.aria-label]="label()">
      <line x1="30" x2="590" y1="165" y2="165" class="base" />
      @for (b of bars(); track $index) {
        <g class="bar">
          <rect [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.w" [attr.height]="b.h" rx="3" fill="var(--accent)" />
          <title>{{ b.date }} — {{ b.value }}</title>
        </g>
        @if (b.showLabel) {
          <text [attr.x]="b.x + b.w / 2" y="184" text-anchor="middle" class="axis">{{ b.date.slice(5) }}</text>
        }
        @if (b.value > 0 && b.w > 14) {
          <text [attr.x]="b.x + b.w / 2" [attr.y]="b.y - 4" text-anchor="middle" class="val">{{ b.value }}</text>
        }
      }
    </svg>
  `,
  styles: `
    .chart {
      width: 100%;
      height: auto;
    }
    .base {
      stroke: var(--border);
    }
    .axis {
      fill: var(--text-muted);
      font-size: 11px;
    }
    .val {
      fill: var(--text);
      font-size: 11px;
      font-weight: 600;
    }
    .bar rect {
      opacity: 0.85;
      transition: opacity 0.12s;
    }
    .bar:hover rect {
      opacity: 1;
    }
  `,
})
export class ColumnChart {
  readonly points = input.required<SeriePoint[]>();
  readonly label = input('');

  protected readonly bars = computed(() => {
    const pts = this.points();
    const n = pts.length;
    if (!n) {
      return [];
    }
    const max = Math.max(1, ...pts.map((p) => Number(p.valeur) || 0));
    const slot = 560 / n;
    const w = Math.min(36, slot * 0.7);
    const every = Math.ceil(n / 10);
    return pts.map((p, i) => {
      const v = Number(p.valeur) || 0;
      const h = (v / max) * 130;
      return { x: 30 + i * slot + (slot - w) / 2, y: 165 - h, w, h, value: v, date: p.date, showLabel: i % every === 0 };
    });
  });
}
