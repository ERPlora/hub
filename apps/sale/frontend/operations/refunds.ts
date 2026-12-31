// Types of apps/sale/schemas/refunds.py for the SDK; what they follow, in ./fields.ts.
import type { FiscalStatus } from './checkout';
import type { MethodType, SaleStatus } from './fields';
import type { SaleRefIn } from './sales';

export interface AllocationIn {
  payment_id: string;
  amount: number;
  to_method_id?: string;
}

export interface RefundLineIn {
  line_id: string;
  /** Units; absent = all that is left. */
  quantity?: string | number;
}

export interface RefundIn extends SaleRefIn {
  reason: string;
  note?: string;
  idempotency_key?: string;
  /** None = no money: only the session of a voucher comes back. */
  allocations?: AllocationIn[];
  lines?: RefundLineIn[];
}

export interface RefundOut {
  already: boolean;
  refund_id: string;
  sale_id: string;
  total: number;
  fully_refunded: boolean;
  /** Its rectifying invoice, issued by Invoicing in the same refund. */
  invoice_status: FiscalStatus;
  invoice_number: string;
  invoice_type: string;
}

export interface TenderOption {
  payment_id: string;
  position: number;
  method_id: string;
  method_name: string;
  method_type: MethodType;
  charged: number;
  refunded: number;
  remaining: number;
  refundable: boolean;
  reason: '' | 'already_refunded' | 'method_unavailable';
}

export interface LineOption {
  line_id: string;
  name: string;
  unit: string;
  quantity: string;
  returned: string;
  left: string;
  line_total: number;
  is_gift: boolean;
  /** A voucher session paid it: returning it gives the session back. */
  paid_by_voucher: boolean;
  voucher_name: string;
}

/** What another app keeps with the sale that goes back to the customer when it is refunded whole (a tip). */
export interface AlsoReturned {
  app: string;
  label: string;
  amount: number;
}

export interface RefundOptionsOut {
  sale_id: string;
  number: string;
  status: SaleStatus;
  /** The currency it was charged in (what goes back goes in it) and its decimals as the server counts them. */
  currency: string;
  currency_decimals: number;
  total: number;
  refunded_total: number;
  refundable_total: number;
  tenders: TenderOption[];
  lines: LineOption[];
  /** Goes back besides the sale's money only when the refund leaves nothing to refund. */
  also_returned: AlsoReturned[];
}

export interface RefundRow {
  id: string;
  sale_id: string;
  total: number;
  reason: string;
  note: string;
  created_at: string;
  created_by: string;
  /** Its rectifying invoice: issued, pending (waits: «Issue now»), unavailable or none. */
  invoice_status: FiscalStatus;
  invoice_number: string;
  invoice_type: string;
}

export interface RefundByKeyIn {
  idempotency_key: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'sale.sale.refund': { input: RefundIn; output: RefundOut };
    'sale.refund.options': { input: SaleRefIn; output: RefundOptionsOut };
    'sale.refund.list': { input: SaleRefIn; output: { rows: RefundRow[] } };
    'sale.refund.by_idempotency_key': { input: RefundByKeyIn; output: { found: boolean; refund: RefundRow | null } };
    /** The name of the one record the input says by its id. */
    'sale.record.get': { input: Record<string, string>; output: { name: string } };
  }
}
