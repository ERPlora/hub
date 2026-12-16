// Types of the tax app's operations for the SDK (`useLive`, `useCommand`), one module per module of apps/tax/schemas/;
// this one, of fields.py. Written by hand, as `frontend/sdk-types.ts` is: nothing generates them from
// `/api/openapi.json`. Keep each in step with its schemas/ module and with `frontend/generated/operations.json`. One
// input per operation (ninja's parity): no path parameters, a rule's `id` travels in the input. Decimals (`rate_pct`)
// are JSON strings on the way out («21.00»); dates are ISO `YYYY-MM-DD`.

/** Tax family (`TaxRule.TaxType`). */
export type TaxType = 'vat' | 'igic' | 'ipsi' | 'surcharge' | 'sales_tax' | 'withholding' | 'excise' | 'import_duty';

/** Fiscal qualification (`TaxRule.OperationClass`); every class but `subject` charges no tax. */
export type OperationClass = 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location';

export type SortDir = 'asc' | 'desc';

/** What a list that keeps the deactivated ones shows: the active ones to begin with. */
export const STATUS_FILTERS = ['active', 'inactive', 'all'] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export interface PageIn {
  limit?: number;
  offset?: number;
}
