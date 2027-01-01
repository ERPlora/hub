// Types of the staff's operations over Redsys's online payments, from apps/redsys/schemas/{listing,receipts}.py. Written
// by hand: keep them in step with the schemas and with `frontend/generated/operations.json`. Money in cents.
import type { LetterheadOut, PaperOut, SaleOut } from '../../../../frontend/generated/operation-types/sale';
import type { Environment } from '../operations';

export type PaymentStatus =
  | 'unconfirmed'
  | 'paid'
  | 'not_paid'
  | 'refund_pending'
  | 'refunded'
  | 'partly_refunded'
  | 'test';

export type RefundReason = 'rejected' | 'refunded' | 'voided';
export type RefundStatus = 'pending' | 'sending' | 'done' | 'failed';

export interface PaymentListIn {
  /** Words of the check's title or of the order number. */
  search?: string;
  status?: PaymentStatus;
  /** 1 to 100; 50 when not sent. */
  limit?: number;
  offset?: number;
  sort?: 'created_at' | 'title' | 'amount' | 'order_number' | 'status';
  dir?: 'asc' | 'desc';
}

export interface PaymentRefIn {
  id: string;
}

interface PaymentFields {
  id: string;
  created_at: string;
  /** The check's title in Sales, «Mesa 4». */
  title: string;
  amount: number;
  /** What Redsys has given back of it. */
  refunded: number;
  /** The number the payment has in Redsys's portal. */
  order_number: string;
  status: PaymentStatus;
  receipt_pending: boolean;
}

export interface PaymentRowOut extends PaymentFields {
  sale_id: string | null;
  /** Its receipt: left to print or printed; none before it is charged. */
  receipt: 'pending' | 'printed' | null;
}

export interface PaymentPage {
  rows: PaymentRowOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface PaymentLineOut {
  id: string;
  name: string;
  /** Decimal text, «2.000». */
  quantity: string;
  unit: string;
  modifiers: string[];
  components: string[];
  is_child: boolean;
  amount: number;
}

export interface PaymentSaleOut {
  id: string;
  number: string;
  /** Whether Sales lets the caller open it. */
  opens: boolean;
}

export interface PaymentRefundOut {
  id: string;
  amount: number;
  reason: RefundReason;
  status: RefundStatus;
  /** What Redsys answered; empty when it did not answer. */
  response_code: string;
  created_at: string;
  /** Who settled it by hand; empty: nobody. */
  resolved_by: string;
  /** The platform did it, not a person. */
  resolved_by_platform: boolean;
  resolved_at: string | null;
}

export interface PaymentOut extends PaymentFields {
  lines: PaymentLineOut[];
  /** What the check's discount took off the lines. */
  discount: number;
  authorization_code: string;
  environment: Environment;
  sale: PaymentSaleOut | null;
  refunds: PaymentRefundOut[];
  /** Who decided it by hand; empty: nobody. */
  decided_by: string;
  /** The platform did it, not a person. */
  decided_by_platform: boolean;
  decided_at: string | null;
}

/** VeriFactu's record of the sale's fiscal document: what its paper prints of it. */
export interface ReceiptRecordOut {
  qr_url: string;
  /** Its QR as an SVG data URI. */
  qr_svg: string;
  /** The AEAT's CSV once it accepted the record; empty before. */
  csv: string;
}

export interface ReceiptSettingsOut {
  /** The footer the business wrote in Sales' settings. */
  receipt_footer: string;
}

export interface ReceiptOut {
  id: string;
  /** It prints as «DUPLICATE»: once its receipt came out, never before. */
  duplicate: boolean;
  sale: SaleOut;
  letterhead: LetterheadOut;
  settings: ReceiptSettingsOut;
  /** Its QR goes on the paper; none without VeriFactu or before it sealed the document. */
  record: ReceiptRecordOut | null;
}

export interface PrintIn extends PaymentRefIn {
  /** The device printed its document itself: only noted. */
  on_device?: boolean;
}

export interface CountOut {
  count: number;
}

export interface DecidedOut {
  id: string;
  status: PaymentStatus;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'redsys.payment.list': { input: PaymentListIn; output: PaymentPage };
    'redsys.payment.get': { input: PaymentRefIn; output: PaymentOut };
    'redsys.payment.receipt': { input: PaymentRefIn; output: ReceiptOut };
    'redsys.payment.count_to_print': { input: Record<string, never>; output: CountOut };
    'redsys.payment.print_receipt': { input: PrintIn; output: PaperOut };
    'redsys.payment.mark_paid': { input: PaymentRefIn; output: DecidedOut };
    'redsys.payment.mark_not_paid': { input: PaymentRefIn; output: DecidedOut };
  }
}
