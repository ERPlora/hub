// What the quote screens say about a quote (INVOICE-F28 to F31), the same in the list and on its page: the status a
// person reads, its colour, the statuses the list filters by, and its lines typed again for the form that changes it.
import { type DataTableFilters, moneyFieldText, type StatusPillTone } from '@erplora/ui/components';

import type { DraftLine } from '../components/lines';
import type { QuoteLineOut, QuoteListIn, QuoteRowOut } from '../../../../frontend/generated/operation-types/invoice';
import { type Money, typedRate } from './format';

export const QUOTE_STATUS_FILTERS: readonly QuoteRowOut['shown_status'][] = ['draft', 'pending', 'expired', 'accepted', 'rejected', 'partially_invoiced', 'invoiced'];

const TONES: Record<QuoteRowOut['shown_status'], StatusPillTone> = {
  draft: 'neutral',
  pending: 'info',
  expired: 'warning',
  accepted: 'success',
  rejected: 'danger',
  partially_invoiced: 'info',
  invoiced: 'neutral',
};

/** The status a person reads: a pending quote past its validity says expired. */
export function quoteStatus(quote: Pick<QuoteRowOut, 'status' | 'expired'>): QuoteRowOut['shown_status'] {
  return quote.expired ? 'expired' : quote.status;
}

export function quoteTone(status: QuoteRowOut['shown_status']): StatusPillTone {
  return TONES[status] ?? 'neutral';
}

/** A figure as a person types it: never grouped, so the form reads back the same number. */
export function typed(value: number, locale: string, decimals: number): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: decimals, useGrouping: false }).format(value);
}

/** A price in minor units of `money` (a stored one may carry a fraction of one) as the amount fields write it, with
 *  every decimal of the money: 2,20. */
export const typedPrice = (cents: string | number, locale: string, money: Money): string => moneyFieldText(Math.round(Number(cents)), locale, money);

/** The product or the service an item was taken from and its tax category, those it has. */
function catalogRefs(line: QuoteLineOut): Pick<DraftLine, 'productId' | 'serviceId' | 'taxCategoryKey'> {
  return {
    ...(line.product_id ? { productId: line.product_id } : {}),
    ...(line.service_id ? { serviceId: line.service_id } : {}),
    ...(line.tax_category_key ? { taxCategoryKey: line.tax_category_key } : {}),
  };
}

/** The quote's lines as the form keeps them, to change them: an item's quantity, its price in the business's money and
 *  its rate, written as typed, and what it was taken from; a section or a note, its description alone. */
export function draftLinesOf(lines: readonly QuoteLineOut[], locale: string, money: Money): DraftLine[] {
  return lines.map((line, index) => {
    const kept = { uid: index + 1, kind: line.kind, description: line.description };
    if (line.kind !== 'item') return { ...kept, quantity: '', price: '', taxRate: '' };
    return {
      ...kept,
      quantity: typed(Number(line.quantity), locale, 3),
      price: typedPrice(line.unit_price, locale, money),
      taxRate: typedRate(line.tax_rate, locale),
      ...catalogRefs(line),
    };
  });
}

/** «To» is a day before «From»: neither is sent. */
export function reversedQuoteDates(values: DataTableFilters): boolean {
  const from = (values.date_from ?? '').trim();
  const to = (values.date_to ?? '').trim();
  return from !== '' && to !== '' && to < from;
}

/** What the list query takes from the table's funnel: the status and the days. */
export function quoteFilterQuery(values: DataTableFilters): Partial<QuoteListIn> {
  const query: Partial<QuoteListIn> = {};
  if (QUOTE_STATUS_FILTERS.includes(values.status as QuoteRowOut['shown_status'])) query.status = values.status as QuoteRowOut['shown_status'];
  if (reversedQuoteDates(values)) return query;
  const from = (values.date_from ?? '').trim();
  const to = (values.date_to ?? '').trim();
  if (from) query.date_from = from;
  if (to) query.date_to = to;
  return query;
}
