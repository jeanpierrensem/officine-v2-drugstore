import { Lang } from '../core/i18n.service';

const CURRENCY = 'FCFA';

/** Montant entier avec la devise de l'application (officine.currency.symbol côté JavaFX). */
export function formatMoney(value: number | null | undefined, lang: Lang): string {
  if (value === null || value === undefined) {
    return '';
  }
  return `${new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 0 }).format(value)} ${CURRENCY}`;
}

/** yyyy-MM-dd du jour local. */
export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Blob → base64 brut (sans préfixe data:). */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
