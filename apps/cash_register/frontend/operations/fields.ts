// Types of the cash register app's operations for the SDK (`useLive`, `useCommand`), one module per module of
// apps/cash_register/schemas/; this one, of fields.py. Written by hand, as `frontend/sdk-types.ts` is: nothing
// generates them from `/api/openapi.json`. Keep each in step with its schemas/ module and with
// `frontend/generated/operations.json`. One input per operation (ninja's parity): no path parameters. Money is whole
// cents; dates and times are ISO 8601 strings.

export type SortDir = 'asc' | 'desc';
export type MethodType = 'cash' | 'card' | 'transfer' | 'other';
export type SessionStatus = 'open' | 'closed';
export type MovementType = 'in' | 'out' | 'sale' | 'refund' | 'void';
export type ManualType = 'in' | 'out';
export type CountType = 'opening' | 'closing';

export interface PageIn {
  limit?: number;
  offset?: number;
}

export type EmptyIn = Record<string, never>;
