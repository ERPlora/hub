// Types of apps/cash_register/schemas/sessions.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { EmptyIn, PageIn, SessionStatus, SortDir } from './fields';

export interface SessionRefIn {
  session_id?: string;
  session?: string;
}

export interface SessionListIn extends PageIn {
  search?: string;
  number?: string;
  status?: SessionStatus;
  register_id?: string;
  opened_from?: string;
  opened_to?: string;
  opening_min?: number;
  opening_max?: number;
  expected_min?: number;
  expected_max?: number;
  counted_min?: number;
  counted_max?: number;
  difference_min?: number;
  difference_max?: number;
  sort?: 'opened_at' | 'number' | 'status' | 'opening_balance' | 'expected_balance' | 'closing_balance' | 'difference' | 'closed_at';
  dir?: SortDir;
}

export interface SessionRow {
  id: string;
  number: string;
  business_day: string;
  status: SessionStatus;
  register_id: string | null;
  register_name: string;
  opened_at: string;
  opened_by: string;
  /** The platform did it, not a person. */
  opened_by_platform: boolean;
  opening_balance: number;
  closed_at: string | null;
  closed_by: string;
  /** The platform did it, not a person. */
  closed_by_platform: boolean;
  closing_balance: number | null;
  /** Live while open (null when a blind count hides it), frozen once closed. */
  expected_balance: number | null;
  difference: number | null;
  auto_closed: boolean;
  expected_hidden: boolean;
  auto_close_due: boolean;
}

export interface SessionSummary {
  movement_count: number;
  opening_balance: number;
  total_sales: number | null;
  cash_sales: number | null;
  card_sales: number | null;
  other_sales: number | null;
  total_refunds: number | null;
  total_cash_in: number | null;
  total_cash_out: number | null;
  total_gifts: number | null;
  expected_cash: number | null;
  counted: number | null;
  difference: number | null;
}

export interface SessionOut extends SessionRow {
  opening_notes: string;
  closing_notes: string;
  summary: SessionSummary;
}

export interface CurrentOut {
  required: boolean;
  session: SessionRow | null;
  auto_close_at: string | null;
  unassigned_count: number;
  unassigned_cash: number;
}

/** «Print» of a session's report (CASH_REGISTER-F16): x while open, z once closed. With no receipt printer for it,
 *  the print fails (`cash_register.no_printer`) and the screen prints it. */
export interface SessionPrintOut {
  report: 'x' | 'z';
  job_id: string;
  /** The printer that prints it; null = the first device with a receipt printer. */
  printer: string | null;
  /** Queued, but no device that prints it is on now: it waits in the queue. */
  waits_for_device: boolean;
}

export interface SessionGetIn {
  session_id?: string;
  session?: string;
}

export interface SessionOpenIn {
  register_id?: string;
  register_name?: string;
  opening_balance?: number;
  opening_notes?: string;
}

export interface SessionCloseIn extends SessionRefIn {
  closing_balance?: number;
  closing_notes?: string;
}

export interface AutoCloseOut {
  closed: SessionRow[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'cash_register.session.list': { input: SessionListIn; output: Page<SessionRow> };
    'cash_register.session.current': { input: EmptyIn; output: CurrentOut };
    'cash_register.session.get': { input: SessionGetIn; output: SessionOut };
    'cash_register.session.print': { input: SessionGetIn; output: SessionPrintOut };
    'cash_register.session.open': { input: SessionOpenIn; output: SessionRow };
    'cash_register.session.close': { input: SessionCloseIn; output: SessionRow };
    'cash_register.session.auto_close': { input: EmptyIn; output: AutoCloseOut };
  }
}
