import { describe, expect, it } from 'vitest';
import { periodRange, sparkPoints } from './pilotage.models';

describe('pilotage', () => {
  it('calcule les bornes des périodes prédéfinies', () => {
    const now = new Date(2026, 11, 10);
    expect(periodRange('today', now)).toEqual({ from: '2026-12-10', to: '2026-12-10' });
    expect(periodRange('last7', now)).toEqual({ from: '2026-12-04', to: '2026-12-10' });
    expect(periodRange('last30', now)).toEqual({ from: '2026-11-11', to: '2026-12-10' });
  });

  it('ne trace pas de courbe avec moins de deux points', () => {
    expect(sparkPoints(null)).toBe('');
    expect(sparkPoints([{ date: '2026-12-10', valeur: 5 }])).toBe('');
  });

  it('met à l\'échelle la courbe dans la boîte 100×30', () => {
    const pts = sparkPoints([
      { date: 'a', valeur: 0 },
      { date: 'b', valeur: 10 },
    ]);
    expect(pts).toBe('0.0,30.0 100.0,0.0');
  });
});
