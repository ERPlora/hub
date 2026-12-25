// Types of apps/cash_register/schemas/closing.py for the SDK; what they follow, in ./fields.ts.
import type { SessionRefIn } from './sessions';

export interface ClosingSummaryIn extends SessionRefIn {
  closing_balance?: number;
}

/** What is still open when the drawer closes (CASH_REGISTER-F08). */
export interface ShiftReviewOut {
  open_checks: number;
  open_check_labels: string[];
  unserved: number;
  unserved_labels: string[];
  prints: number;
  print_usages: string[];
  incomplete: boolean;
}

/** The close's summary before it runs (CASH_REGISTER-F09): the expected and the difference are null for whoever a
 *  blind count hides them from. */
export interface ClosingSummaryOut {
  session_id: string;
  number: string;
  register_name: string;
  opened_at: string;
  opened_by: string;
  /** The platform did it, not a person. */
  opened_by_platform: boolean;
  opening_balance: number;
  closing_balance: number | null;
  expected_balance: number | null;
  difference: number | null;
  expected_hidden: boolean;
  require_closing_balance: boolean;
  pending: ShiftReviewOut;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'cash_register.session.closing_summary': { input: ClosingSummaryIn; output: ClosingSummaryOut };
  }
}
