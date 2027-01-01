// The filters of the customer list (CUSTOMER-F02), as the table's funnel holds them (by name, as
// typed; a filter not in use is absent) and as `customer.customer.list` takes them: a yes/no for
// active, minor units for spent. «Spent» is typed in the business's `money` (customer-business-currency) and read
// as every amount filter of the Hub (`filterCents`, hub#1196); an amount it cannot read does not filter, and the page
// says why under it (`amountFilterErrors` on `SPENT_ENDS`).
import type { DataTableFilters } from '@erplora/ui/components';

import type { CustomerDetailOut, CustomerExportIn } from '../../../../frontend/generated/operation-types/customer';
import { filterCents, type Money } from './money';

/** Every source a card can have (an imported card says so): the «Source» filter's choices. */
export const SOURCES: readonly CustomerDetailOut['source'][] = ['walk_in', 'phone', 'whatsapp', 'email', 'website', 'social', 'referral', 'import', 'other'];

/** The two ends of «Spent», in the business's money as typed. */
export const SPENT_ENDS = ['spent_from', 'spent_to'] as const;

/** The filters as `customer.customer.list` takes them, «Spent» in minor units of `money`. */
export function filterParams(values: DataTableFilters, money?: Money): Partial<CustomerExportIn> {
  const out: Partial<CustomerExportIn> = {};
  if (values.lifecycle_stage) out.lifecycle_stage = values.lifecycle_stage as CustomerDetailOut['lifecycle_stage'];
  if (values.source) out.source = values.source as CustomerDetailOut['source'];
  if (values.is_active) out.is_active = values.is_active === 'true';
  const min = filterCents(values.spent_from, money);
  const max = filterCents(values.spent_to, money);
  if (min !== undefined) out.spent_min = min;
  if (max !== undefined) out.spent_max = max;
  return out;
}

/** The filters that really apply (an amount it cannot read does not). */
export function filtersInUse(values: DataTableFilters, money?: Money): number {
  return Object.keys(filterParams(values, money)).length;
}
