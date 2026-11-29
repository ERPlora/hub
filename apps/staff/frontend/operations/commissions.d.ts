// Types of apps/staff/schemas/commissions.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';
import type { MemberStatus } from './members';

/** A record's status as the commission report shows it: someone who left still earned what they sold. */
export type RecordStatus = MemberStatus | 'terminated';
export type CommissionPeriod = 'today' | 'yesterday' | 'this_week' | 'this_month';

export interface CommissionSummaryIn extends PageIn {
  search?: string;
}

export interface CommissionOut {
  id: string;
  user_id: string | null;
  full_name: string;
  role_id: string | null;
  role_name: string | null;
  commission_rate: string;
}

/** A period: one of the server's (today by default), or two days of one's own (both, in order). */
export interface CommissionReportIn {
  period?: CommissionPeriod;
  date_from?: string | null;
  date_to?: string | null;
}

export interface CommissionReportRow {
  member_id: string;
  full_name: string;
  role_name: string | null;
  status: RecordStatus;
  commission_rate: string;
  /** What they sold in the period, refunds taken off and voucher sessions added, in cents. */
  sold: number;
  /** sold × rate ÷ 100 in cents, rounded half up once. */
  commission: number;
}

export interface CommissionReportOut {
  date_from: string;
  date_to: string;
  /** False when the business has no Sales: nobody is listed. */
  sales_available: boolean;
  rows: CommissionReportRow[];
  total_sold: number;
  total_commission: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'staff.commission.summary': { input: CommissionSummaryIn; output: Page<CommissionOut> };
    'staff.commission.report': { input: CommissionReportIn; output: CommissionReportOut };
  }
}
