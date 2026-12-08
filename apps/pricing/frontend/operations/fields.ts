// Types of the pricing app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per module
// of apps/pricing/schemas/; this one, of fields.py. Written by hand, as the other apps' are: nothing generates them from
// `/api/openapi.json`. Keep each in step with its schemas/ module (tests/test_queries.py compares the prices and
// RuleOut) and `frontend/generated/operations.json`. One input per operation (ninja's parity): no path parameters, an
// id travels in the input. On the wire: money in whole cents; quantities and percents are decimals as JSON strings
// («10.000», «12.50»); dates ISO `YYYY-MM-DD`, moments ISO 8601.

export type SortDir = 'asc' | 'desc';
export type Status = 'active' | 'inactive' | 'all';
export type Kind = 'product' | 'service';
export type RuleType = 'percent' | 'fixed' | 'buy_x_get_y' | 'tiered';

export interface PageIn {
  limit?: number;
  offset?: number;
}

export interface DeletedOut {
  id: string;
}

/** What deleting a price list or a discount rule answers: its id and the code it had, free now for a new one. */
export interface CodedDeletedOut extends DeletedOut {
  code: string;
}
