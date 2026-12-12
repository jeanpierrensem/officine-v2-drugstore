import { CentralStock, PdvLot, SupplierReturn, SupplierReturnRequest } from '../stock.models';

/** Lot proposé dans le formulaire (magasin central ou point de vente). */
export interface LotOption {
  productId: number;
  productLabel: string;
  batchId: number;
  batchNumber: string | null;
  expiredDate: string | null;
  providerId: number | null;
  available: number;
  unitCost: number | null;
}

export interface FormLine extends LotOption {
  quantity: number;
}

export interface ReturnForm {
  providerId: number | null;
  sourceType: 'CENTRAL' | 'PDV';
  sourceId: number | null;
  motif: string;
  commentaire: string;
  lines: FormLine[];
}

export const MOTIFS = ['PEREMPTION', 'DEFAUT', 'AUTRE'];

export const lotKey = (o: { productId: number; batchId: number }): string => `${o.productId}|${o.batchId}`;

export function optionsFromCentral(rows: readonly CentralStock[], label: (productId: number) => string): LotOption[] {
  return rows
    .filter((r) => r.batchId != null && r.qteDisponible > 0)
    .map((r) => ({
      productId: r.productId,
      productLabel: label(r.productId),
      batchId: r.batchId as number,
      batchNumber: r.batchNumber ?? null,
      expiredDate: r.expiredDate ?? null,
      providerId: r.providerId ?? null,
      available: r.qteDisponible,
      unitCost: r.costPrice ?? null,
    }));
}

export function optionsFromPdv(rows: readonly PdvLot[]): LotOption[] {
  return rows
    .filter((r) => r.qteDisponible > 0)
    .map((r) => ({
      productId: r.productId,
      productLabel: r.productLabel,
      batchId: r.batchId,
      batchNumber: r.batchNumber,
      expiredDate: r.expiredDate,
      providerId: r.providerId,
      available: r.qteDisponible,
      unitCost: null,
    }));
}

/**
 * Lots qu'on peut encore ajouter : du fournisseur choisi (ou sans fournisseur connu),
 * pas déjà dans le retour, les plus proches de leur date limite en premier.
 */
export function addableOptions(options: readonly LotOption[], providerId: number | null, lines: readonly FormLine[]): LotOption[] {
  const used = new Set(lines.map(lotKey));
  return options
    .filter((o) => !used.has(lotKey(o)))
    .filter((o) => providerId === null || o.providerId === null || o.providerId === providerId)
    .sort((a, b) => (a.expiredDate ?? '9999').localeCompare(b.expiredDate ?? '9999'));
}

/** Clé de message i18n de la première erreur de saisie, ou null si le retour est valide. */
export function validateReturn(f: ReturnForm): string | null {
  if (f.providerId === null) {
    return 'returns.errProvider';
  }
  if (f.sourceId === null) {
    return 'returns.errSource';
  }
  if (!f.lines.length) {
    return 'returns.errLines';
  }
  for (const l of f.lines) {
    const q = Number(l.quantity);
    if (!Number.isInteger(q) || q < 1 || q > l.available) {
      return 'returns.errQty';
    }
  }
  return null;
}

export function toRequest(f: ReturnForm): SupplierReturnRequest {
  return {
    providerId: f.providerId as number,
    magasinCentralId: f.sourceType === 'CENTRAL' ? f.sourceId : null,
    pointDeVenteId: f.sourceType === 'PDV' ? f.sourceId : null,
    motif: f.motif,
    commentaire: f.commentaire.trim() || null,
    lines: f.lines.map((l) => ({
      productId: l.productId,
      batchId: l.batchId,
      quantity: Number(l.quantity),
      unitCost: l.unitCost,
    })),
  };
}

/** Pré-remplit le formulaire avec un brouillon existant ; la quantité disponible est complétée plus tard. */
export function fromReturn(r: SupplierReturn): ReturnForm {
  return {
    providerId: r.providerId,
    sourceType: r.sourceType,
    sourceId: r.sourceId,
    motif: r.motif ?? 'PEREMPTION',
    commentaire: r.commentaire ?? '',
    lines: r.lines.map((l) => ({
      productId: l.productId,
      productLabel: l.productLabel,
      batchId: l.batchId,
      batchNumber: l.batchNumber,
      expiredDate: l.expiredDate,
      providerId: r.providerId,
      available: l.quantity,
      unitCost: l.unitCost,
      quantity: l.quantity,
    })),
  };
}

/** Met à jour la quantité disponible des lignes avec le stock réel une fois les lots chargés. */
export function withAvailability(lines: readonly FormLine[], options: readonly LotOption[]): FormLine[] {
  const byKey = new Map(options.map((o) => [lotKey(o), o]));
  return lines.map((l) => {
    const o = byKey.get(lotKey(l));
    return o ? { ...l, available: o.available, unitCost: l.unitCost ?? o.unitCost } : { ...l, available: 0 };
  });
}
