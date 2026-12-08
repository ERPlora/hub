// Types of the staff app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per module
// of apps/staff/schemas/; this one, of fields.py. Written by hand, as the other apps' are: nothing generates them from
// `/api/openapi.json`. Keep each in step with its schemas/ module and `frontend/generated/operations.json`. One input
// per operation (ninja's parity): no path parameters, an id travels in the input. On the wire: dates `YYYY-MM-DD`, times
// `HH:MM:SS`, decimals (commission) as strings («12.50»), money in whole minor units of the business's currency (cents
// in euros), a business user's id as a UUID.

export interface PageIn {
  limit?: number;
  offset?: number;
}

/** A staff member by id or, for the assistant, by name. */
export interface MemberRefIn {
  id?: string | null;
  member?: string | null;
}

export interface ByIdIn {
  id: string;
}

export interface DeletedOut {
  id: string;
}

export type NoInput = Record<string, never>;
