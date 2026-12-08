// Types of the reservation app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per
// module of apps/reservation/schemas/; this one, of fields.py. Written by hand, as the other apps' are: nothing
// generates them from `/api/openapi.json`. Keep each in step with its schemas/ module and
// `frontend/generated/operations.json`. One input per operation (ninja's parity): no path parameters, an id travels in
// the input. On the wire: a reservation's day `YYYY-MM-DD` and time `HH:MM:SS` on the business's wall clock; moments
// ISO 8601 with their zone.

export interface PageIn {
  limit?: number;
  offset?: number;
}

export type NoInput = Record<string, never>;

export interface DeletedOut {
  id: string;
}
