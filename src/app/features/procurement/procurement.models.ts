import { EntityRef } from '../../core/auth/auth.models';

export interface Product {
  id: number;
  name: string;
  codeBar: string;
  famille?: string | null;
  site?: EntityRef | null;
  form?: EntityRef | null;
  drugType?: EntityRef | null;
  category?: EntityRef | null;
  section?: EntityRef | null;
  packaging?: EntityRef | null;
  thresholds?: EntityRef[] | null;
  dosage?: string | null;
  /** Verrou optimiste : à renvoyer tel quel lors d'une modification. */
  version: number;
  stockQuantity?: number | null;
  latestCostPrice?: number | null;
  latestSellPrice?: number | null;
  latestBatch?: EntityRef | null;
  profilePhotoUrl?: string | null;
}

export interface ProductRequest {
  id?: number;
  name: string;
  codeBar: string;
  famille?: string | null;
  siteId?: number | null;
  formId?: number | null;
  drugTypeId?: number | null;
  categoryId?: number | null;
  sectionId?: number | null;
  packagingId?: number | null;
  thresholdIds?: number[];
  dosage?: string | null;
  version?: number | null;
}

export interface ProductPrintRequest {
  productId?: number;
  codeBar: string;
  name: string;
  famille?: string | null;
  formLabel?: string | null;
  drugTypeLabel?: string | null;
  categoryLabel?: string | null;
  sectionLabel?: string | null;
  packagingLabel?: string | null;
  dosage?: string | null;
  quantity?: string | null;
  costPrice?: string | null;
  sellPrice?: string | null;
  photoBase64?: string | null;
  thresholdLabels?: string[];
  version?: number | null;
}

export type OrderStatus = 'NON' | 'PARTIELLE' | 'COMPLETE';
export const ORDER_STATUSES: OrderStatus[] = ['NON', 'PARTIELLE', 'COMPLETE'];

export interface Order {
  id: number;
  number: string;
  orderDate: string;
  description?: string | null;
  statut: OrderStatus;
  provider?: EntityRef | null;
  user?: EntityRef | null;
}

export interface OrderRequest {
  id?: number;
  number: string;
  orderDate: string;
  description?: string | null;
  statut: OrderStatus;
  providerId?: number | null;
  userId?: number | null;
}

export interface OrderLine {
  id: number;
  orders?: EntityRef | null;
  product?: EntityRef | null;
  quantity: number;
  unitPrice: number;
  discount: number;
  totalPrice: number;
}

export interface OrderLineRequest {
  id?: number;
  ordersId: number;
  productId: number;
  quantity: number;
  unitPrice: number;
  discount: number;
  totalPrice: number;
}

export interface Receipt {
  id: number;
  receivedQuantity: number;
  missingQuantity: number;
  date?: string | null;
  observation?: string | null;
  user?: EntityRef | null;
  ordersDetails?: EntityRef | null;
}

export interface ReceiptRequest {
  id?: number;
  ordersDetailsId: number;
  receivedQuantity: number;
  missingQuantity: number;
  date?: string | null;
  observation?: string | null;
  userId?: number | null;
}

export const APP_PATH = {
  root: 'nav.approvisionnement',
  products: 'nav.approvisionnement.products',
  productsManage: 'nav.approvisionnement.products.manage',
  productsDelete: 'nav.approvisionnement.products.delete',
  orders: 'nav.approvisionnement.orders',
  ordersManage: 'nav.approvisionnement.orders.manage',
  ordersDelete: 'nav.approvisionnement.orders.delete',
  receipts: 'nav.approvisionnement.receipts',
  receiptsManage: 'nav.approvisionnement.receipts.manage',
  receiptsDelete: 'nav.approvisionnement.receipts.delete',
  reorder: 'nav.approvisionnement.reorder',
} as const;

export type ReorderUrgency = 'CRITICAL' | 'HIGH' | 'NORMAL' | 'OK';

/** Ligne de réapprovisionnement suggéré (GET /api/reappro/suggestions). */
export interface ReorderSuggestion {
  productId: number;
  productLabel: string;
  stockTotal: number;
  pendingQty: number;
  providerId: number | null;
  providerLabel: string | null;
  /** Délai utilisé (jours) : celui du fournisseur habituel, sinon le délai par défaut. */
  leadTimeDays: number;
  soldInPeriod: number;
  avgDailySales: number;
  stdDailySales: number;
  safetyStock: number;
  reorderPoint: number;
  daysOfCover: number | null;
  /** Coefficient saisonnier appliqué (1,4 = +40 % attendu), null si l'an dernier ne permet pas de conclure. */
  seasonalFactor: number | null;
  suggestedQty: number;
  urgency: ReorderUrgency;
}
