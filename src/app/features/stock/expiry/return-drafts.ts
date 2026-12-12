import { ExpiryAlert, SupplierReturnRequest } from '../stock.models';

/** Alertes sélectionnables pour un retour : à risque, fournisseur connu, action « retour ». */
export function isReturnable(a: ExpiryAlert): boolean {
  return a.action === 'RETURN' && a.providerId !== null && a.atRiskQty > 0;
}

/**
 * Un retour par couple (fournisseur, lieu de stock) : un document ne porte que sur un fournisseur
 * et une seule source (magasin central ou point de vente). La quantité retournée est la quantité à risque.
 */
export function buildReturnRequests(rows: readonly ExpiryAlert[]): SupplierReturnRequest[] {
  const groups = new Map<string, SupplierReturnRequest>();
  for (const a of rows.filter(isReturnable)) {
    const loc = a.locationType === 'CENTRAL' ? a.magasinCentralId : a.pointDeVenteId;
    const key = `${a.providerId}|${a.locationType}|${loc}`;
    let req = groups.get(key);
    if (!req) {
      req = {
        providerId: a.providerId as number,
        magasinCentralId: a.locationType === 'CENTRAL' ? a.magasinCentralId : null,
        pointDeVenteId: a.locationType === 'PDV' ? a.pointDeVenteId : null,
        motif: 'PEREMPTION',
        lines: [],
      };
      groups.set(key, req);
    }
    req.lines.push({ productId: a.productId, batchId: a.batchId, quantity: a.atRiskQty, unitCost: a.costPrice });
  }
  return [...groups.values()];
}

/** Clé unique d'une alerte (produit + lot + lieu). */
export function alertKey(a: ExpiryAlert): string {
  return `${a.locationType}|${a.magasinCentralId ?? a.pointDeVenteId}|${a.productId}|${a.batchId}`;
}
