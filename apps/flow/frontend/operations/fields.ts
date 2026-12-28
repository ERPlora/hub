// Types of the flow app's operations for the SDK (`useLive`, `useCommand`, `client.api.call`), one module per
// module of apps/flow/schemas/ (./document.ts holds those of triggers.py and steps.py); this one, of fields.py.
// Written by hand, as `frontend/sdk-types.ts` is: nothing generates them from `/api/openapi.json`. Keep each in
// step with its schemas/ module and with `frontend/generated/operations.json`. One input per operation (ninja's
// parity): no path parameters, an automation's `id` (or its name, `flow`) travels in the input. Dates are ISO
// strings.

export type TriggerKind = 'event' | 'schedule' | 'at' | 'manual';
export const RUN_STATUSES = ['running', 'waiting', 'calling', 'asking', 'succeeded', 'stopped', 'failed', 'cancelled'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];
export type QuestionRole = '' | 'manager' | 'employee';

export interface DeletedOut {
  id: string;
}
