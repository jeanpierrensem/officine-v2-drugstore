import { EntityRef } from '../../core/auth/auth.models';

export const SALES_PATH = {
  root: 'nav.sales',
  ticket: 'nav.sales.ticket',
  ticketManage: 'nav.sales.ticket.manage',
  ticketPrint: 'nav.sales.ticket.print',
  cashdesk: 'nav.sales.cashdesk',
  cashdeskRead: 'nav.sales.cashdesk.read',
  cashdeskCollect: 'nav.sales.cashdesk.collect',
  cashdeskRefund: 'nav.sales.cashdesk.refund',
  history: 'nav.sales.history',
  historyRead: 'nav.sales.history.read',
  planning: 'nav.sales.planning',
  planningManage: 'nav.sales.planning.manage',
} as const;

export const SELL_TYPES = ['COMPTANT', 'ORDONNANCE'] as const;
/** Libellés envoyés au backend (identiques au client JavaFX). */
export const PAYMENT_MODES = ['Espèces', 'Carte', 'Chèque', 'Virement'] as const;
export const REFUND_MODE = 'Remboursement';

export type PaymentState = 'A_ENCAISSER' | 'PAYE' | 'REMBOURSE';

export interface SellLine {
  id: number;
  product?: EntityRef | null;
  batch?: EntityRef | null;
  quantity: number;
  /** Remise en pourcentage. */
  discount: number;
  price: number;
  unitCostAtSale?: number | null;
}

export interface Sell {
  id: number;
  number: string;
  date: string;
  seller?: string | null;
  client?: string | null;
  sellType?: string | null;
  paymentMode?: string | null;
  /** Non exposé par le backend actuel ; utilisé s'il apparaît. */
  paymentStatus?: PaymentState | null;
  totalPrice?: number | null;
  amountReceived?: number | null;
  changeGiven?: number | null;
  remark?: string | null;
  site?: EntityRef | null;
  pointDeVente?: EntityRef | null;
  effectueePar?: EntityRef | null;
  lines?: SellLine[] | null;
}

export interface SellLineRequest {
  id?: number;
  productId: number;
  quantity: number;
  discount: number;
  price: number;
  batchId?: number | null;
}

export interface SellRequest {
  id?: number;
  number: string;
  date: string;
  seller?: string | null;
  client?: string | null;
  sellType?: string | null;
  paymentMode?: string | null;
  totalPrice?: number | null;
  amountReceived?: number | null;
  changeGiven?: number | null;
  remark?: string | null;
  siteId: number;
  pointDeVenteId: number;
  effectueeParUserId: number;
  lines: SellLineRequest[];
}

export interface SellFilter {
  siteId?: number | null;
  pointDeVenteId?: number | null;
  from?: string | null;
  to?: string | null;
  effectueeParUserId?: number | null;
}

export interface Assignment {
  id: number;
  debut: string;
  fin: string;
  actifCreneau?: boolean | null;
  appUser?: EntityRef | null;
  pointDeVente?: EntityRef | null;
}

export interface AssignmentRequest {
  id?: number;
  debut: string;
  fin: string;
  actifCreneau?: boolean;
  appUserId: number;
  pointDeVenteId: number;
}

/** Total d'une ligne après remise (%), arrondi à 2 décimales. */
export function lineTotal(quantity: number, price: number, discountPct: number): number {
  return Math.round(quantity * price * (1 - discountPct / 100) * 100) / 100;
}

export function sellTotal(lines: { quantity: number; price: number; discount: number }[]): number {
  return Math.round(lines.reduce((s, l) => s + lineTotal(l.quantity, l.price, l.discount), 0) * 100) / 100;
}

/**
 * État d'encaissement. Le backend n'expose pas `paymentStatus` : on le déduit du mode de paiement
 * (vide = à encaisser, « Remboursement » = remboursé), comme le client JavaFX.
 */
export function paymentState(s: Pick<Sell, 'paymentStatus' | 'paymentMode'>): PaymentState {
  if (s.paymentStatus) {
    return s.paymentStatus;
  }
  const mode = (s.paymentMode ?? '').trim();
  if (!mode) {
    return 'A_ENCAISSER';
  }
  return mode.toLowerCase() === REFUND_MODE.toLowerCase() ? 'REMBOURSE' : 'PAYE';
}

/** Numéro de ticket proposé : VTE-yyyyMMddHHmmss. */
export function newTicketNumber(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `VTE-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
}
