// Types of apps/table/schemas/sessions.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, PageIn } from './fields';

export type SessionStatus = 'open' | 'closed' | 'transferred' | 'merged' | 'parked';

export interface SessionRefIn {
  id?: string | null;
  table?: string | null;
  zone?: string | null;
}

export interface SessionListIn extends PageIn {
  search?: string;
  table_number?: string;
  status?: SessionStatus;
  zone_id?: string;
  waiter_id?: string;
  table_id?: string;
  opened_from?: string;
  opened_to?: string;
  sort?: string;
}

export interface SessionOut {
  id: string;
  table_id: string | null;
  table_number: string | null;
  /** Where it is, in the reader's language: its table with its zone («5 (Terrace)»), or «Parked». */
  label: string;
  zone_id: string | null;
  zone_name: string | null;
  order_id: string | null;
  guests_count: number;
  status: SessionStatus;
  /** Its status as the screens name it, in the reader's language. */
  status_label: string;
  waiter_id: string;
  waiter_name: string;
  opened_at: string;
  closed_at: string | null;
  /** How long it has been at its table, as of when it was read («70 min»). */
  duration: string;
  notes: string;
  split_from_id: string | null;
  transferred_from_id: string | null;
  merged_into_id: string | null;
  paid_total: number | null;
  /** The currency its check was charged in (its sales', never rewritten) and its decimals as the server counts them
   *  (0 in JPY); null while nothing is charged. */
  currency: string | null;
  currency_decimals: number | null;
  customer_id: string | null;
  customer_name: string | null;
}

export interface SessionsOut {
  rows: SessionOut[];
}

export interface SessionOpenIn {
  table_id?: string | null;
  table?: string | null;
  zone?: string | null;
  guests_count?: number | null;
  notes?: string;
  order_id?: string | null;
  customer_id?: string | null;
  customer?: string | null;
  reservation_id?: string | null;
  walk_in?: boolean;
  source?: 'pos' | 'online';
}

export interface SessionCloseIn extends SessionRefIn {
  order_id?: string | null;
  notes?: string | null;
}

export interface SessionTransferIn extends SessionRefIn {
  to_table_id?: string | null;
  to_table?: string | null;
  to_zone?: string | null;
  reservation_id?: string | null;
  walk_in?: boolean;
}

export interface SessionMergeIn extends SessionRefIn {
  into_session_id?: string | null;
  into_table_id?: string | null;
  into_table?: string | null;
  into_zone?: string | null;
}

export interface SessionSplitIn extends SessionRefIn {
  line_ids?: string[];
  guests_count?: number;
  notes?: string;
}

export interface SessionGuestsIn extends SessionRefIn {
  guests_count: number;
}

export interface SessionRestoreIn {
  id: string;
  table_id?: string | null;
  table?: string | null;
  zone?: string | null;
  reservation_id?: string | null;
  walk_in?: boolean;
}

export interface SessionLinkOrderIn extends SessionRefIn {
  order_id: string;
}

export interface ByIdIn {
  id: string;
}

export interface ByOrderIn {
  order_id: string;
}

export interface LineRefIn {
  id: string;
}

/** A line of the check of Sales of a table check (quantity: decimal as text). */
export interface LineOut {
  id: string;
  name: string;
  quantity: string;
  unit: string;
}

export interface SplitOut {
  session: SessionOut;
  new_session: SessionOut;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.session.list': { input: SessionListIn; output: Page<SessionOut> };
    'table.session.get': { input: SessionRefIn; output: SessionOut };
    'table.session.by_order': { input: ByOrderIn; output: SessionsOut };
    'table.session.line': { input: LineRefIn; output: LineOut };
    'table.session.open': { input: SessionOpenIn; output: SessionOut };
    'table.session.close': { input: SessionCloseIn; output: SessionOut };
    'table.session.transfer': { input: SessionTransferIn; output: SessionOut };
    'table.session.merge': { input: SessionMergeIn; output: SessionOut };
    'table.session.split': { input: SessionSplitIn; output: SplitOut };
    'table.session.set_guests': { input: SessionGuestsIn; output: SessionOut };
    'table.session.park': { input: SessionRefIn; output: SessionOut };
    'table.session.restore': { input: SessionRestoreIn; output: SessionOut };
    'table.session.link_order': { input: SessionLinkOrderIn; output: SessionOut };
    'table.session.delete': { input: ByIdIn; output: DeletedOut };
  }
}
