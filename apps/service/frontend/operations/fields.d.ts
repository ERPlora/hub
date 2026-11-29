// Types of the service app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per module
// of apps/service/schemas/; this one, of fields.py. Written by hand, as the other apps' are: nothing generates them
// from `/api/openapi.json`. Keep each in step with its schemas/ module and `frontend/generated/operations.json`. One
// input per operation (ninja's parity): no path parameters, an id travels in the input. On the wire: money in whole
// minor units of the business's currency, minutes as integers, dates and moments ISO 8601.

export interface PageIn {
  limit?: number;
  offset?: number;
}

export type NoInput = Record<string, never>;

export interface ByIdIn {
  id: string;
}

export interface DeletedOut {
  id: string;
}

export interface ServiceRefIn {
  id?: string | null;
  service?: string | null;
}

export interface CategoryRefIn {
  id?: string | null;
  category?: string | null;
}

export interface PackageRefIn {
  id?: string | null;
  package?: string | null;
}
