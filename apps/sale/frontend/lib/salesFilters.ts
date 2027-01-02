// The filters of the Sales list (SALE-F28: status, payment, date, total), as the table's funnel holds them
// (by the list's parameter names, as typed; a filter not in use is absent) and as `sale.sale.list` takes
// them (the total in cents, read as every amount filter of the Hub: `filterCents`, hub#1196). An amount
// that is not one, or a «to» day before its «from», never reaches the server: the table says it under the field (the
// page, with `amountFilterErrors` on `TOTAL_ENDS`). A date range, when there is one, replaces the
// period. «Payment» searches on the server the methods a sale may have been paid with, offered at the till or
// not: each shown as the reader reads it, sent by its stored name, the one a sale keeps.
import type { DataTableFilterOption, DataTableFilters } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';

import type { SaleListIn, SaleOut } from '../../../../frontend/generated/operation-types/sale';
import { filterCents, type Money } from './format';

export const SALE_STATUSES: readonly SaleOut['status'][] = ['completed', 'voided', 'refunded'];

/** The two ends of «Total», in the business's money as typed. */
export const TOTAL_ENDS = ['total_min', 'total_max'] as const;
/** A short page: a business has a handful of methods; the search finds the rest. */
const METHODS_PAGE = 20;

const typed = (values: DataTableFilters, key: string): string => (values[key] ?? '').trim();

/** «Date to» is a day before «Date from»: neither is sent. */
export function reversedDates(values: DataTableFilters): boolean {
  const from = typed(values, 'date_from');
  const to = typed(values, 'date_to');
  return from !== '' && to !== '' && to < from;
}

/** A date range it can use is set: it replaces the period. */
export function hasDateRange(values: DataTableFilters): boolean {
  return !reversedDates(values) && (typed(values, 'date_from') !== '' || typed(values, 'date_to') !== '');
}

/** What the list query takes from the filters; «Total» is typed in the business's `money`. */
export function filterQuery(values: DataTableFilters, money?: Money): Partial<SaleListIn> {
  const query: Partial<SaleListIn> = {};
  if (SALE_STATUSES.includes(values.status as SaleOut['status'])) query.status = values.status as SaleOut['status'];
  const method = typed(values, 'payment_method_name');
  if (method) query.payment_method_name = method;
  if (hasDateRange(values)) {
    const from = typed(values, 'date_from');
    const to = typed(values, 'date_to');
    if (from) query.date_from = from;
    if (to) query.date_to = to;
  }
  for (const key of TOTAL_ENDS) {
    const cents = filterCents(values[key], money);
    if (cents !== undefined) query[key] = cents;
  }
  return query;
}

/** The filters that really apply (what it cannot read, or a reversed range, does not). */
export function filtersInUse(values: DataTableFilters, money?: Money): number {
  return Object.keys(filterQuery(values, money)).length;
}

/** The «Payment» lookup: the first methods matching what is typed, from the server. */
export function paymentMethodSearch(client: Pick<LiveClient, 'api'>): (search: string) => Promise<DataTableFilterOption[]> {
  return async (search) => {
    const text = search.trim();
    const answer = await client.api.call('sale.sale.payment_methods', { ...(text ? { search: text } : {}), limit: METHODS_PAGE });
    return answer.rows.map((method) => ({ value: method.name, label: method.display_name }));
  };
}

/** The name the reader knows a method by, from the one a sale keeps; a method the business no longer has goes by the
 *  latter, as its sales show it. */
export async function paymentMethodName(client: Pick<LiveClient, 'api'>, stored: string): Promise<string> {
  const found = await paymentMethodSearch(client)(stored);
  return found.find((method) => method.value === stored)?.label ?? stored;
}
