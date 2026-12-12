import { CentralStock } from './stock.models';

/** Tri FEFO : lot qui expire le plus tôt en premier ; les lots sans date passent en dernier. */
export function sortFefo<T extends { expiredDate?: string | null }>(lots: readonly T[]): T[] {
  return [...lots].sort((a, b) => {
    if (a.expiredDate === b.expiredDate) {
      return 0;
    }
    if (!a.expiredDate) {
      return 1;
    }
    if (!b.expiredDate) {
      return -1;
    }
    return a.expiredDate < b.expiredDate ? -1 : 1;
  });
}

/**
 * Répartit une quantité sur les lots selon la règle FEFO (le lot le plus proche de sa date limite
 * est vidé en premier). Le reste non couvert par le stock n'est pas alloué.
 */
export function fefoAllocations(
  lots: readonly CentralStock[],
  quantity: number,
): { batchId: number; quantity: number }[] {
  const out: { batchId: number; quantity: number }[] = [];
  let remaining = Math.max(0, Math.floor(quantity));
  for (const lot of sortFefo(lots)) {
    if (remaining <= 0) {
      break;
    }
    if (lot.batchId == null || lot.qteDisponible <= 0) {
      continue;
    }
    const q = Math.min(remaining, lot.qteDisponible);
    out.push({ batchId: lot.batchId, quantity: q });
    remaining -= q;
  }
  return out;
}
