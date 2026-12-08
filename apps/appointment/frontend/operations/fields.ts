// Types of the appointment app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per
// module of apps/appointment/schemas/; this one, of fields.py. Written by hand, as the other apps' are: nothing
// generates them from `/api/openapi.json`. Keep each in step with its schemas/ module and
// `frontend/generated/operations.json`. One input per operation (ninja's parity): no path parameters, an id travels in
// the input. On the wire: money in whole cents, minutes as integers, days `YYYY-MM-DD`, times on the business's clock
// with its offset (`2026-10-19T10:00:00+02:00`); a time sent without offset is wall clock.

export type AppointmentStatus = 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
export type AppointmentSource = 'counter' | 'phone' | 'online' | 'whatsapp';

export type NoInput = Record<string, never>;

export interface PageIn {
  limit?: number;
  offset?: number;
}

export interface DeletedOut {
  id: string;
}
