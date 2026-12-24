// What the invoice screens say about a document, the same in the list, the detail and the paper (the old
// `typeLabel`, `statusLabel`, `parseTaxes` and `documentNote`): the closed lists the server knows, the tone of
// a status, the breakdown as printed rows and the note of a rectifying invoice, composed here in the
// reader's language from what it rectifies and why (the server keeps no sentence).
import { formatDateTime, type StatusPillTone } from '@erplora/ui/components';

import type { DayOptions } from '../../../../base/frontend/lib/list-time';
import type { DocumentFact } from '../components/DocumentFacts.vue';
import type { InvoiceStatusFilter } from '../invoice-dates';
import type { DocumentLinkOut, InvoiceSource, InvoiceType } from '../operations/fields';
import type { BreakdownOut, InvoiceOut } from '../operations/invoices';
import { formatPercent } from './format';

type Translate = (key: string, named?: Record<string, unknown>) => string;

export const TYPE_CODES: readonly InvoiceType[] = ['F1', 'F2', 'F3', 'R1', 'R2', 'R3', 'R4', 'R5'];
/** What the list filters by: the statuses an invoice keeps, and the overdue ones. */
export const STATUS_FILTERS: readonly InvoiceStatusFilter[] = ['issued', 'pending', 'overdue', 'paid', 'cancelled'];
export const SOURCE_CODES: readonly InvoiceSource[] = ['sale', 'manual', 'substitution', 'rectification', 'refund', 'void'];

const TONES: Record<InvoiceStatusFilter, StatusPillTone> = { issued: 'info', pending: 'info', overdue: 'warning', paid: 'success', cancelled: 'danger' };

/** The colour of a status: issued in progress, overdue needs attention, paid done, cancelled blocked. */
export function statusTone(status: InvoiceStatusFilter): StatusPillTone {
  return TONES[status] ?? 'neutral';
}

/** The status a person reads: an overdue invoice says so instead of issued. */
export function shownStatus(invoice: Pick<InvoiceOut, 'status' | 'overdue'>): InvoiceStatusFilter {
  return invoice.overdue ? 'overdue' : invoice.status;
}

/** A ticket (F2) or its rectification (R5): it identifies no customer. */
export function isSimplified(type: string): boolean {
  return type === 'F2' || type === 'R5';
}

/** A full invoice (or the rectification of one) without the customer's tax ID: the ticket printer cannot
 *  print it as a full invoice, and the screen says so before anyone presses Print. */
export function missingTaxId(invoice: Pick<InvoiceOut, 'invoice_type' | 'customer_tax_id'>): boolean {
  return !isSimplified(invoice.invoice_type) && !invoice.customer_tax_id.trim();
}

/** The families of tax a rate is named by; any other, or a mix, is a plain «Tax %». */
const RATE_TAXES: readonly string[] = ['vat', 'igic', 'ipsi'];

/** The heading of a rate («VAT %», «IGIC %», «IPSI %») by the tax its lines are declared with: the
 *  business territory's (TAX-F11) on a new line, the breakdown's on an invoice; «Tax %» when it is not
 *  known yet or the lines mix taxes. */
export function rateHeader(taxes: readonly string[], t: Translate): string {
  const distinct = new Set(taxes);
  const [only] = distinct;
  return distinct.size === 1 && RATE_TAXES.includes(only) ? t(`invoice.taxPct.${only}`) : t('invoice.taxPct.any');
}

/** One printed row of the breakdown. */
export interface TaxRow {
  label: string;
  base: number;
  amount: number;
}

/** The breakdown as it is printed: «VAT 21%» (IGIC and IPSI by their own name), «Exempt (E1)», «Not
 *  subject», «Reverse charge»; the equivalence surcharge is a row of its own over the same base. */
export function taxRows(breakdown: readonly BreakdownOut[], t: Translate, locale: string): TaxRow[] {
  const rows: TaxRow[] = [];
  for (const entry of breakdown) {
    let label: string;
    if (entry.qualification === 'exempt') {
      label = entry.exempt_reason ? t('invoice.taxes.exemptCause', { cause: entry.exempt_reason }) : t('invoice.taxes.exempt');
    } else if (entry.qualification === 'not_subject' || entry.qualification === 'not_subject_location') {
      label = t('invoice.taxes.notSubject');
    } else if (entry.qualification === 'subject_reverse') {
      label = t('invoice.taxes.reverseCharge');
    } else {
      const name = entry.tax === 'vat' ? t('invoice.taxes.vat') : entry.tax.toUpperCase();
      label = `${name} ${formatPercent(entry.rate, locale)}`;
    }
    rows.push({ label, base: entry.base, amount: entry.quota });
    if (Number(entry.surcharge_rate) > 0) {
      rows.push({
        label: `${t('invoice.taxes.surcharge')} ${formatPercent(entry.surcharge_rate, locale)}`,
        base: entry.base,
        amount: entry.surcharge_quota,
      });
    }
  }
  return rows;
}

/** The note a document carries: a rectifying one names the invoice it rectifies and its reason; any other,
 *  its own notes. */
export function documentNote(invoice: Pick<InvoiceOut, 'rectifies' | 'description' | 'notes'>, t: Translate): string {
  if (!invoice.rectifies) return invoice.notes;
  const reason = invoice.description.trim();
  return reason
    ? t('invoice.detail.rectifiesNote', { number: invoice.rectifies.number, reason })
    : t('invoice.detail.rectifiesNoteNoReason', { number: invoice.rectifies.number });
}

type Linked = Pick<InvoiceOut, 'quote' | 'rectifies' | 'substitutes' | 'substituted_by' | 'rectifications' | 'paid_at'>;

/** The documents named by a fact, each with its page only for whoever may open it. */
const linksTo = (list: string, items: readonly DocumentLinkOut[]) =>
  items.map(({ id, number, can_open: canOpen }) => ({ id, number, to: canOpen ? `${list}/${id}` : undefined }));
const toInvoices = (items: readonly DocumentLinkOut[]) => linksTo('/invoice/invoices', items);

/** What an issued invoice's A4 does not say: the documents it is linked with (each opening its own page, for whoever
 *  may open it) and when it was paid, on the business's clock. */
export function linkedFacts(doc: Linked, t: Translate, clock: DayOptions): DocumentFact[] {
  const facts: DocumentFact[] = [];
  if (doc.quote) facts.push({ key: 'quote', label: t('invoice.detail.fields.quote'), links: linksTo('/invoice/quotes', [doc.quote]) });
  if (doc.rectifies) facts.push({ key: 'rectifies', label: t('invoice.detail.fields.rectifies'), links: toInvoices([doc.rectifies]) });
  if (doc.substitutes) facts.push({ key: 'substitutes', label: t('invoice.detail.fields.substitutes'), links: toInvoices([doc.substitutes]) });
  if (doc.substituted_by) facts.push({ key: 'substituted-by', label: t('invoice.detail.fields.substitutedBy'), links: toInvoices([doc.substituted_by]) });
  if (doc.rectifications.length) facts.push({ key: 'rectifications', label: t('invoice.detail.fields.rectifications'), links: toInvoices(doc.rectifications) });
  if (doc.paid_at) facts.push({ key: 'paid-at', label: t('invoice.detail.fields.paidAt'), value: formatDateTime(doc.paid_at, clock.locale, { timeZone: clock.timeZone }) });
  return facts;
}
