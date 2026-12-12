export const PILOTAGE_PATH = {
  root: 'nav.pilotage',
  dashboard: 'nav.pilotage.dashboard',
  dashboardRead: 'nav.pilotage.dashboard.read',
} as const;

export interface SeriePoint {
  date: string;
  valeur: number;
}

export interface Kpis {
  caTotal?: number | null;
  nombreTickets?: number | null;
  margeBrute?: number | null;
  tauxMargePct?: number | null;
  bonsEnAttenteMc?: number | null;
  alertesStockPdv?: number | null;
  alertesStockCentral?: number | null;
  evolutionCaPct?: number | null;
  evolutionTicketsPct?: number | null;
  sparklineCa?: SeriePoint[] | null;
}

export interface CaParPdv {
  pointDeVenteId: number;
  libellePdv: string;
  chiffreAffaires: number;
}

export interface TopProduit {
  rang: number;
  productId: number;
  libelle: string;
  chiffreAffaires: number;
  quantiteVendue: number;
  stockRestant?: number | null;
}

export interface BonResume {
  id: number;
  number: string;
  orderDate: string;
  statut: string;
  statutLibelle?: string | null;
  pointDeVenteId?: number | null;
  pointDeVenteLibelle?: string | null;
  enRetard: boolean;
  heuresEnAttente: number;
  priorite?: string | null;
}

export interface Alerte {
  type: string;
  libelle: string;
  detail?: string | null;
  entityId?: number | null;
  severite?: string | null;
}

export interface VenteRecente {
  id: number;
  number: string;
  client?: string | null;
  totalPrice?: number | null;
  dateVente: string;
  pointDeVenteLibelle?: string | null;
  paymentStatus?: string | null;
}

export interface MouvementRecent {
  id: number;
  typeMouvement: string;
  productName?: string | null;
  quantiteAlgebrique: number;
  dateMouvement: string;
  commentaire?: string | null;
}

export interface Synthese {
  siteId?: number | null;
  magasinCentralId?: number | null;
  magasinCentralLibelle?: string | null;
  dtDebut: string;
  dtFin: string;
  kpis?: Kpis | null;
  caParPdv?: CaParPdv[] | null;
  topProduits?: TopProduit[] | null;
  bonsEnCours?: BonResume[] | null;
  alertes?: Alerte[] | null;
  dernieresVentes?: VenteRecente[] | null;
  mouvementsRecents?: MouvementRecent[] | null;
  bonsTraitesParJour?: SeriePoint[] | null;
  rupturesPdv?: Alerte[] | null;
  bonsEnRetard?: BonResume[] | null;
}

export interface ClassementProduit {
  rang: number;
  productId: number;
  libelle: string;
  chiffreAffaires: number;
  quantiteVendue: number;
}

export interface MargeProduitLot {
  pointDeVenteId: number;
  productId: number;
  batchId?: number | null;
  quantiteVendue: number;
  chiffreAffaires: number;
  coutRevient: number;
  marge: number;
  tauxMarge?: number | null;
}

export interface MoisPic {
  annee: number;
  mois: number;
  chiffreAffaires: number;
  rang: number;
}

export interface AnneePic {
  annee: number;
  chiffreAffaires: number;
  rang: number;
}

export type PeriodKind = 'today' | 'last7' | 'last30' | 'custom';

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Bornes (incluses) yyyy-MM-dd d'une période prédéfinie, jusqu'à aujourd'hui. */
export function periodRange(kind: Exclude<PeriodKind, 'custom'>, now = new Date()): { from: string; to: string } {
  const days = kind === 'today' ? 0 : kind === 'last7' ? 6 : 29;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { from: isoDay(start), to: isoDay(now) };
}

/** Points d'une série → liste de coordonnées SVG (viewBox 0..100 × 0..30). */
export function sparkPoints(series: SeriePoint[] | null | undefined, width = 100, height = 30): string {
  const pts = series ?? [];
  if (pts.length < 2) {
    return '';
  }
  const values = pts.map((p) => Number(p.valeur) || 0);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  return values
    .map((v, i) => `${((i / (values.length - 1)) * width).toFixed(1)},${(height - ((v - min) / span) * height).toFixed(1)}`)
    .join(' ');
}

export type AnomalyCategory = 'CASH' | 'DISCOUNT' | 'REFUND' | 'INVENTORY';
export type AnomalySeverity = 'HIGH' | 'MEDIUM' | 'LOW';

/** Anomalie détectée (GET /api/pilotage/anomalies). */
export interface Anomaly {
  type: string;
  category: AnomalyCategory;
  severity: AnomalySeverity;
  date: string;
  subject: string | null;
  reference: string | null;
  value: number | null;
  baseline: number | null;
  score: number | null;
}

export type AbcCriterion = 'CA' | 'MARGE';
export type AbcClass = 'A' | 'B' | 'C';

export interface AbcLine {
  rank: number;
  productId: number;
  label: string;
  revenue: number;
  margin: number;
  quantity: number;
  /** Valeur de classement (CA ou marge selon le critère). */
  value: number;
  /** Part de la valeur totale, en %. */
  share: number;
  cumulativeShare: number;
  abcClass: AbcClass;
  /** Faux si aucun coût n'est connu : la marge est alors égale au CA. */
  costKnown: boolean;
}

export interface AbcSummary {
  abcClass: AbcClass;
  products: number;
  productShare: number;
  value: number;
  valueShare: number;
}

/** Résultat de GET /api/pilotage/classification-abc. */
export interface AbcResult {
  criterion: AbcCriterion;
  total: number;
  lines: AbcLine[];
  summary: AbcSummary[];
}
