// Types of apps/service/schemas/grants.py for the SDK; what they follow, in ./fields.ts. `ListedGrantOut`, the row
// of `service.grant.list`, is declared in ./grant-sale.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { ByIdIn, PageIn } from './fields';

export type GrantStatus = 'active' | 'voided';

export type GrantSort = 'granted_at' | '-granted_at' | 'amount' | '-amount';

export interface GrantListIn extends PageIn {
  package_id?: string;
  package?: string;
  customer_id?: string;
  customer?: string;
  status?: GrantStatus;
  sort?: GrantSort;
}

export interface GrantIn {
  package_id?: string | null;
  package?: string | null;
  customer_id?: string | null;
  customer?: string | null;
  amount?: number;
  net_amount?: number;
  tax_amount?: number;
  sale_id?: string | null;
  /** The line of that sale that charged it; only needed when the sale charged several. */
  sale_line_id?: string | null;
  granted_at?: string | null;
  note?: string;
}

export interface GrantOut {
  id: string;
  package_id: string;
  package_name: string;
  customer_id: string;
  customer_name: string | null;
  customer_deleted_at: string | null;
  granted_at: string;
  source: 'manual' | 'sale';
  sale_id: string | null;
  amount: number;
  net_amount: number;
  tax_amount: number;
  note: string;
  max_uses: number | null;
  uses_added: number;
  uses_removed: number;
  days_added: number;
  used: number;
  remaining: number | null;
  expires_at: string | null;
  is_expired: boolean;
  status: GrantStatus;
  voided_at: string | null;
  voided_by: string;
  /** The platform did it, not a person. */
  voided_by_platform: boolean;
  void_reason: string;
  can_void: boolean;
  can_adjust: boolean;
}

/** How the assistant's card names it (hub#676): the package, its owner if the reader may see customers and the day
 *  it was sold. */
export interface GrantDetailOut extends GrantOut {
  label: string;
}

export interface OrphanOut {
  id: string;
  package_id: string;
  package_name: string;
  customer_id: string;
  customer_deleted_at: string;
  granted_at: string;
  amount: number;
  remaining: number | null;
  is_expired: boolean;
}

export interface VoidIn extends ByIdIn {
  reason: string;
}

/** `attempt_key`: the same on a retry, which answers with what the first try made (also in `RedeemIn`). */
export interface AdjustIn extends ByIdIn {
  uses_delta?: number;
  days_delta?: number;
  reason: string;
  attempt_key?: string;
}

export interface RedeemIn extends ByIdIn {
  service_id?: string | null;
  service?: string | null;
  /** The professional (Staff) who did it: its value counts in their production (SALE-F28). */
  member_id?: string | null;
  member?: string | null;
  appointment_id?: string | null;
  sale_id?: string | null;
  note?: string;
  attempt_key?: string;
}

export interface GrantSaleIn {
  id: string;
  /** The sale that charged it. */
  sale_id?: string | null;
  /** The line of that sale that charged it; only needed when the sale charged several. */
  sale_line_id?: string | null;
}

export interface RedemptionOut {
  id: string;
  grant_id: string;
  service_id: string | null;
  service_name: string | null;
  member_id: string | null;
  member_name: string | null;
  redeemed_at: string;
  remaining: number | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'service.grant.list': { input: GrantListIn; output: Page<ListedGrantOut> };
    'service.grant.list_orphans': { input: PageIn; output: Page<OrphanOut> };
    'service.grant.get': { input: ByIdIn; output: GrantDetailOut };
    'service.grant.create': { input: GrantIn; output: GrantOut };
    'service.grant.void': { input: VoidIn; output: GrantOut };
    'service.grant.adjust': { input: AdjustIn; output: GrantOut };
    'service.grant.link': { input: GrantSaleIn; output: GrantOut };
    'service.grant.redeem': { input: RedeemIn; output: RedemptionOut };
  }
}
