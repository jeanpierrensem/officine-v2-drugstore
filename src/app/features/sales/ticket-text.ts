import { Lang } from '../../core/i18n.service';
import { formatMoney } from '../../shared/format';
import { Sell, lineTotal, paymentState, sellTotal } from './sales.models';

/** Texte brut du ticket (affiché et imprimé en police à chasse fixe). */
export function ticketText(s: Sell, lang: Lang, t: (key: string) => string): string {
  const lines = s.lines ?? [];
  const total = s.totalPrice ?? sellTotal(lines);
  const out: string[] = [
    `${t('sales.ticket.title')}`,
    `${t('sales.outlet')} : ${s.pointDeVente?.label ?? '—'}`,
    `N° ${s.number}`,
    `${t('sales.date')} : ${s.date}`,
  ];
  if (s.client) {
    out.push(`${t('sales.client')} : ${s.client}`);
  }
  out.push('------------------------------');
  for (const l of lines) {
    out.push(`${l.quantity} x ${l.product?.label ?? '—'}`);
    out.push(`      ${formatMoney(lineTotal(l.quantity, l.price, l.discount), lang)}${l.discount > 0 ? ` (-${l.discount}%)` : ''}`);
  }
  out.push('------------------------------');
  out.push(`${t('sales.total')} : ${formatMoney(total, lang)}`);
  out.push(`${t('sales.status')} : ${t('sales.pay.' + paymentState(s))}`);
  if (s.paymentMode && paymentState(s) === 'PAYE') {
    out.push(`${t('sales.paymentMode')} : ${s.paymentMode}`);
  }
  if (s.effectueePar?.label) {
    out.push(`${t('sales.cashier')} : ${s.effectueePar.label}`);
  }
  out.push('------------------------------');
  out.push(t('sales.ticket.thanks'));
  return out.join('\n');
}

/** Imprime un texte via un iframe masqué (aucun popup à autoriser). */
export function printText(text: string): void {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) {
    frame.remove();
    return;
  }
  const pre = doc.createElement('pre');
  pre.style.cssText = 'font:12px monospace;white-space:pre-wrap;margin:0';
  pre.textContent = text;
  doc.body.appendChild(pre);
  frame.contentWindow?.focus();
  frame.contentWindow?.print();
  setTimeout(() => frame.remove(), 2000);
}
