// Types of the sale app's operations for the SDK (`useLive`, `useCommand`), one module per module of
// apps/sale/schemas/; this one, of fields.py. Written by hand, as the other apps' are: nothing generates them from
// `/api/openapi.json`. Keep each in step with its schemas/ module and `frontend/generated/operations.json`. One input
// per operation (ninja's parity): no path parameters, ids travel in the input. Money is whole cents (numbers);
// decimals (quantities, percentages, rates) are JSON strings on the way out («2.000», «21.00»); dates ISO.

export type SortDir = 'asc' | 'desc';
export type DocumentType = 'ticket' | 'invoice';
export type MethodType = 'cash' | 'card' | 'transfer' | 'other';
export type SaleStatus = 'completed' | 'voided' | 'refunded';
export type OrderStatus = 'open' | 'completed' | 'voided';
export type OrderSource = 'pos' | 'counter' | 'online';
export type IdType = '' | '02' | '03' | '04' | '05' | '06' | '07';

export interface PageIn {
  limit?: number;
  offset?: number;
}
