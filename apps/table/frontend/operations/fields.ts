// Types of the table app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per module
// of apps/table/schemas/; this one, of fields.py. Written by hand: nothing generates them from the OpenAPI. Keep each
// in step with its schemas/ module and `frontend/generated/operations.json`. One input per operation, an id in it (no
// path parameters). On the wire: moments ISO 8601 with their zone, money in whole cents.

export type TableShape = 'square' | 'round' | 'rectangle';
export type TableStatus = 'available' | 'occupied' | 'reserved' | 'blocked';
/** As the list of tables shows it: inactive when out of the service view and no check is open at it. */
export type ShownTableStatus = TableStatus | 'inactive';

export interface PageIn {
  limit?: number;
  offset?: number;
}

export type NoInput = Record<string, never>;

export interface DeletedOut {
  id: string;
}
