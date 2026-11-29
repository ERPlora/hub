// Types of apps/service/schemas/tender.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { PageIn } from './fields';

/** Why a voucher is the one the till spends first (only on the first option). */
export type TenderReason =
  | ''
  | 'only_option'
  | 'finite_before_unlimited'
  | 'expires_first'
  | 'already_started'
  | 'fewest_sessions_left'
  | 'oldest_voucher'
  | 'stable_order';

/** SERVICE-F22: the customer's vouchers that can pay a line of the service. */
export interface TenderOptionsIn extends PageIn {
  customer_id?: string;
  customer?: string;
  service_id?: string;
  service?: string;
}

export interface TenderOptionOut {
  grant_id: string;
  package_id: string;
  package_name: string;
  granted_at: string;
  /** Adjustments included; null = unlimited. */
  max_uses: number | null;
  used: number;
  remaining_before: number | null;
  remaining_after: number | null;
  is_unlimited: boolean;
  expires_at: string | null;
  /** The one the till spends first. */
  is_default: boolean;
  default_reason: TenderReason;
  candidate_count: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.grant.tender_options': { input: TenderOptionsIn; output: Page<TenderOptionOut> };
  }
}
