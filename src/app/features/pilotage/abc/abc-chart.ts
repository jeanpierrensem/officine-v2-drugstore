import { AbcClass, AbcLine } from '../pilotage.models';

export interface ParetoBar {
  x: number;
  y: number;
  w: number;
  h: number;
  abcClass: AbcClass;
  label: string;
  value: number;
}

export interface ParetoGeometry {
  bars: ParetoBar[];
  /** Points de la courbe de part cumulée (en coordonnées SVG). */
  curve: string;
  /** Ordonnées SVG des repères de seuil A et B. */
  yA: number;
  yB: number;
  /** Nombre de produits non représentés (au-delà de `maxBars`). */
  hidden: number;
}

export const CHART = { left: 40, right: 620, top: 12, bottom: 180 } as const;

/**
 * Géométrie du diagramme de Pareto : une barre par produit (les plus importants) et la courbe
 * de part cumulée sur l'axe 0–100 %. Fonction pure, indépendante du rendu.
 */
export function paretoGeometry(lines: readonly AbcLine[], thresholdA: number, thresholdB: number, maxBars = 40): ParetoGeometry {
  const shown = lines.slice(0, maxBars);
  const height = CHART.bottom - CHART.top;
  const slot = shown.length ? (CHART.right - CHART.left) / shown.length : 0;
  const w = Math.max(2, slot * 0.7);
  const max = Math.max(1, ...shown.map((l) => Math.max(0, l.value)));
  const bars = shown.map((l, i) => {
    const h = (Math.max(0, l.value) / max) * height;
    return {
      x: CHART.left + i * slot + (slot - w) / 2,
      y: CHART.bottom - h,
      w,
      h,
      abcClass: l.abcClass,
      label: l.label,
      value: l.value,
    };
  });
  const yOf = (pct: number) => CHART.bottom - (Math.min(100, Math.max(0, pct)) / 100) * height;
  const curve = shown
    .map((l, i) => `${(CHART.left + i * slot + slot / 2).toFixed(1)},${yOf(l.cumulativeShare).toFixed(1)}`)
    .join(' ');
  return { bars, curve, yA: yOf(thresholdA), yB: yOf(thresholdB), hidden: Math.max(0, lines.length - shown.length) };
}

/** Seuils cohérents : 0 < A < B ≤ 100. */
export function validThresholds(a: number, b: number): boolean {
  return Number.isFinite(a) && Number.isFinite(b) && a > 0 && a < b && b <= 100;
}
