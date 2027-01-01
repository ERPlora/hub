// Types of the hub's operations for the SDK (`useLive`, `useCommand`, `client.api.call`).
// Written by hand from base/schemas.py, keyed by operation name.
// Keep it in step with `./generated/operations.json`. One input per operation (ninja's parity):
// no path parameters, so the item `id` travels in the input — query string (GET) or body (POST).
import type { SessionMe } from '@erplora/ui/shell';

/** `base.SessionMeIn`: no parameters. */
export type SessionMeIn = Record<string, never>;

/** `base.SessionDemo`: when the demo the session is in ends (ISO 8601). */
export interface SessionDemo {
  expires_at: string;
}

/** `base.SessionMeOut`: what the shell reads (`SessionMe`) plus the scope it was resolved for, the role of the person
 * with what a manager may approve for them and, on a demo's hub, when the demo ends (`null` on a business's). */
export interface SessionMeOut extends SessionMe {
  scope: { kind: string; key: string };
  /** The name of the role that rules what they may do here; `null` without one. */
  role: string | null;
  /** The permissions they lack whose commands a manager may approve with their PIN. */
  approvable: string[];
  demo: SessionDemo | null;
}

/** A page of a paginated list (`limit` ≤ 100, stable order with `id` as tie-break). */
export interface Page<T> {
  rows: T[];
  total: number;
  limit: number;
  offset: number;
}

/** A day of the week as the Hub numbers it, from Monday: 0 Monday, 1 Tuesday, 2 Wednesday, 3 Thursday, 4 Friday, 5 Saturday, 6 Sunday. */
export type Weekday = number;

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.session.me': { input: SessionMeIn; output: SessionMeOut };
  }
}
