import { describe as suite, expect, it } from 'vitest';
import { Anomaly } from '../pilotage.models';
import { countByCategory, countBySeverity, describe } from './anomalies';

const anomaly = (over: Partial<Anomaly> = {}): Anomaly => ({
  type: 'HIGH_DISCOUNT',
  category: 'DISCOUNT',
  severity: 'MEDIUM',
  date: '2026-12-10',
  subject: 'Awa',
  reference: 'T1',
  value: 45,
  baseline: 30,
  score: null,
  ...over,
});

suite('anomalies screen helpers', () => {
  it('fills the sentence with percentages for discount anomalies', () => {
    expect(describe(anomaly(), 'Remise {value} (seuil {baseline})', 'fr')).toMatch(/45\s%.*30\s%/);
  });

  it('formats money values with the currency', () => {
    const a = anomaly({ type: 'CASH_UNDERPAID', value: 3000, baseline: 5000 });
    const text = describe(a, '{value} reçus pour {baseline}', 'fr');
    expect(text).toContain('FCFA');
    expect(text).toMatch(/3\D*000/);
  });

  it('shows the score and a dash for missing values', () => {
    const a = anomaly({ type: 'DAILY_REVENUE_OUTLIER', value: null, baseline: 100, score: -7.5 });
    expect(describe(a, '{value} / {baseline} / {score}', 'en')).toBe('— / 100 FCFA / -7.5');
  });

  it('counts anomalies by category and by severity', () => {
    const rows = [
      anomaly(),
      anomaly({ category: 'CASH', severity: 'HIGH' }),
      anomaly({ category: 'CASH', severity: 'HIGH' }),
    ];
    expect(countByCategory(rows)).toEqual({ CASH: 2, DISCOUNT: 1, REFUND: 0, INVENTORY: 0 });
    expect(countBySeverity(rows)).toEqual({ HIGH: 2, MEDIUM: 1, LOW: 0 });
  });
});
