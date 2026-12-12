import { EntityRef } from '../../core/auth/auth.models';

export const STOCK_PATH = {
  root: 'nav.stock',
  central: 'nav.stock.central',
  centralManage: 'nav.stock.central.manage',
  centralDelete: 'nav.stock.central.delete',
  centralAdjust: 'nav.stock.central.adjust',
  receipts: 'nav.stock.central.internal_receipts',
  receiptsReceive: 'nav.stock.central.internal_receipts.receive',
  pdv: 'nav.stock.pdv',
  pdvManage: 'nav.stock.pdv.manage',
  pdvDelete: 'nav.stock.pdv.delete',
  pdvAdjust: 'nav.stock.pdv.adjust',
  orders: 'nav.stock.pdv.internal_orders',
  ordersDraft: 'nav.stock.pdv.internal_orders.draft',
  ordersManage: 'nav.stock.pdv.internal_orders.manage',
  ordersSend: 'nav.stock.pdv.internal_orders.send',
  ordersComplete: 'nav.stock.pdv.internal_orders.complete',
  ordersCancel: 'nav.stock.pdv.internal_orders.cancel',
  ordersDelete: 'nav.stock.pdv.internal_orders.delete',
  movements: 'nav.stock.movements',
  returns: 'nav.stock.returns',
  returnsManage: 'nav.stock.returns.manage',
  returnsValidate: 'nav.stock.returns.validate',
} as const;

export const MOVEMENT_TYPES = [
  'ENTREE',
  'SORTIE',
  'AJUSTEMENT_INVENTAIRE',
  'CORRECTION',
  'TRANSFERT',
  'RESERVATION',
  'ANNULATION_RESERVATION',
  'AUTRE',
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export interface CentralStock {
  id: number;
  siteId: number;
  magasinCentralId: number;
  productId: number;
  batchId?: number | null;
  batchNumber?: string | null;
  /** Date limite du lot (yyyy-MM-dd). */
  expiredDate?: string | null;
  providerId?: number | null;
  qteDisponible: number;
  costPrice?: number | null;
  sellPrice?: number | null;
  margin?: number | null;
  qteReservee?: number | null;
  qteSeuilAlerte?: number | null;
  updatedAt?: string | null;
}

export interface CentralStockRequest {
  id?: number;
  magasinCentralId: number;
  productId: number;
  batchId: number;
  qteDisponible: number;
  qteReservee?: number | null;
  qteSeuilAlerte?: number | null;
  costPrice?: number | null;
  sellPrice?: number | null;
}

export interface CentralAdjustRequest {
  magasinCentralId: number;
  productId: number;
  batchId: number;
  delta: number;
  typeMouvement: MovementType;
  referenceType?: string | null;
  commentaire?: string | null;
  userId?: number | null;
}

export interface PdvStock {
  id: number;
  pointDeVenteId: number;
  productId: number;
  qteDisponible: number;
  qteReservee?: number | null;
  qteSeuilAlerte?: number | null;
  updatedAt?: string | null;
}

export interface PdvStockRequest {
  id?: number;
  pointDeVenteId: number;
  productId: number;
  qteDisponible: number;
  qteReservee?: number | null;
  qteSeuilAlerte?: number | null;
}

export interface PdvAdjustRequest {
  pointDeVenteId: number;
  productId: number;
  delta: number;
  typeMouvement: MovementType;
  referenceType?: string | null;
  commentaire?: string | null;
  userId?: number | null;
}

export interface StockMovement {
  id: number;
  productId: number;
  batchId?: number | null;
  batchLabel?: string | null;
  typeMouvement: MovementType;
  quantiteAlgebrique: number;
  costPrice?: number | null;
  sellPrice?: number | null;
  margin?: number | null;
  referenceType?: string | null;
  referenceId?: number | null;
  siteId?: number | null;
  pointDeVenteId?: number | null;
  userId?: number | null;
  dateMouvement: string;
  commentaire?: string | null;
}

export type InternalOrderStatus = 'BROUILLON' | 'ENVOYE' | 'PARTIEL' | 'TRAITE' | 'ANNULE';
export const INTERNAL_STATUSES: InternalOrderStatus[] = ['BROUILLON', 'ENVOYE', 'PARTIEL', 'TRAITE', 'ANNULE'];

export interface InternalOrderLine {
  id: number;
  quantity: number;
  quantityDelivered?: number | null;
  unitPrice?: number | null;
  product?: EntityRef | null;
  batch?: EntityRef | null;
}

export interface InternalOrderLineRequest {
  id?: number;
  productId: number;
  quantity: number;
  unitPrice?: number | null;
  batchId?: number | null;
}

export interface InternalOrder {
  id: number;
  number: string;
  orderDate: string;
  statut: InternalOrderStatus;
  statutLibelle?: string | null;
  commentaire?: string | null;
  site?: EntityRef | null;
  pointDeVente?: EntityRef | null;
  user?: EntityRef | null;
  magasinCentral?: EntityRef | null;
  lines?: InternalOrderLine[] | null;
}

export interface InternalOrderRequest {
  id?: number;
  number?: string | null;
  orderDate?: string | null;
  statut?: InternalOrderStatus;
  commentaire?: string | null;
  pointDeVenteId: number;
  siteId: number;
  userId: number;
  magasinCentralId: number;
  lines?: InternalOrderLineRequest[];
}

export interface SuggestedLine {
  productId: number;
  productLabel: string;
  qteDisponible: number;
  qteSeuilAlerte: number;
  quantity: number;
}

export interface OrderFilter {
  siteId?: number | null;
  pointDeVenteId?: number | null;
  magasinCentralId?: number | null;
  statut?: InternalOrderStatus | null;
  from?: string | null;
  to?: string | null;
}

export interface BatchAllocation {
  batchId: number;
  quantity: number;
}

export interface ProcessLine {
  lineId: number;
  quantityDelivered: number;
  batchAllocations: BatchAllocation[];
}

export interface ProcessRequest {
  bonId: number;
  lines: ProcessLine[];
}

/** Transitions autorisées côté backend (StatutBonCommandeInterne). */
export const NEXT_STATUSES: Record<InternalOrderStatus, InternalOrderStatus[]> = {
  BROUILLON: ['ENVOYE', 'ANNULE'],
  ENVOYE: ['TRAITE', 'PARTIEL', 'ANNULE'],
  PARTIEL: ['TRAITE', 'ANNULE'],
  TRAITE: [],
  ANNULE: [],
};

export type ExpiryAction = 'WITHDRAW' | 'RETURN' | 'PROMOTE' | 'SELL_FIRST';

/** Lot proche de sa date limite (GET /api/stock-central/expiry-alerts). */
export interface ExpiryAlert {
  productId: number;
  productLabel: string;
  locationType: 'CENTRAL' | 'PDV';
  magasinCentralId: number | null;
  pointDeVenteId: number | null;
  locationLabel: string | null;
  batchId: number;
  batchNumber: string | null;
  expiredDate: string;
  daysLeft: number;
  qteDisponible: number;
  avgDailySales: number;
  expectedSold: number;
  atRiskQty: number;
  costPrice: number | null;
  valueAtRisk: number | null;
  providerId: number | null;
  providerLabel: string | null;
  action: ExpiryAction;
}

export type ReturnStatus = 'BROUILLON' | 'VALIDE' | 'ANNULE';

export interface SupplierReturnLine {
  id: number;
  productId: number;
  productLabel: string;
  batchId: number;
  batchNumber: string | null;
  expiredDate: string | null;
  quantity: number;
  unitCost: number | null;
}

/** Document de retour fournisseur (GET /api/retours-fournisseur). */
export interface SupplierReturn {
  id: number;
  number: string;
  date: string;
  statut: ReturnStatus;
  motif: string | null;
  commentaire: string | null;
  createdBy: string | null;
  providerId: number;
  providerLabel: string;
  sourceType: 'CENTRAL' | 'PDV';
  sourceId: number;
  sourceLabel: string | null;
  totalValue: number;
  lines: SupplierReturnLine[];
}

export interface SupplierReturnRequest {
  providerId: number;
  magasinCentralId?: number | null;
  pointDeVenteId?: number | null;
  motif?: string | null;
  commentaire?: string | null;
  lines: { productId: number; batchId: number; quantity: number; unitCost?: number | null }[];
}

/** Lot en stock dans un point de vente (GET /api/stock-pdv/lots). */
export interface PdvLot {
  id: number;
  pointDeVenteId: number;
  productId: number;
  productLabel: string;
  batchId: number;
  batchNumber: string | null;
  expiredDate: string | null;
  providerId: number | null;
  qteDisponible: number;
}

export interface RebuildResult {
  groups: number;
  lotsCreated: number;
}
