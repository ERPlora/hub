// Types of the staff's operations over the refunds of Redsys's online payments, from apps/redsys/schemas/refunds.py.
// Written by hand: keep them in step with the schemas and with `frontend/generated/operations.json`. Money in cents.
import type { CountOut, DecidedOut, PaymentRefundOut } from './payments';

/** The refund, as the payment's detail lists it. */
export interface RefundRefIn {
  id: string;
}

export interface RefundOut extends PaymentRefundOut {
  payment_id: string;
  title: string;
  order_number: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'redsys.refund.get': { input: RefundRefIn; output: RefundOut };
    'redsys.refund.count_pending': { input: Record<string, never>; output: CountOut };
    /** What the payment is left as. */
    'redsys.refund.retry': { input: RefundRefIn; output: DecidedOut };
    'redsys.refund.mark_done': { input: RefundRefIn; output: DecidedOut };
  }
}
