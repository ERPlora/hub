// Types of apps/online_order/schemas/table_payment.py for the SDK: what is left to pay at a table, starting its payment
// by card and how that payment is going. Money in the currency's minor unit.

/** Why the check is not offered: the business does not take it here (`off`, `currency`), it wants a customer on every
 *  sale (`customer_required`), nothing is left to charge (`paid`), the check was voided or joined (`closed`), or the
 *  table has no open check (`no_check`) or more than one (`split`). */
export type CheckReason = 'off' | 'currency' | 'customer_required' | 'paid' | 'closed' | 'no_check' | 'split';

export type TablePaymentStatus =
  | 'unconfirmed'
  | 'paid'
  | 'not_paid'
  | 'refund_pending'
  | 'refunded'
  | 'partly_refunded'
  | 'test';

export interface TableCheckIn {
  code: string;
}

export interface TableCheckLineOut {
  id: string;
  name: string;
  /** Decimal text, «2.000». */
  quantity: string;
  unit: string;
  modifiers: string[];
  components: string[];
  /** An option on a line of its own, under its dish. */
  is_child: boolean;
  amount: number;
}

export interface TableCheckOut {
  payable: boolean;
  reason: CheckReason | null;
  order_id: string | null;
  title: string;
  version: number | null;
  lines: TableCheckLineOut[];
  discount: number;
  total: number;
  currency: string;
}

export interface TablePayIn extends TableCheckIn {
  order_id: string;
  version: number;
}

/** Redsys's payment page and the signed fields the browser posts to it. */
export interface TablePayOut {
  id: string;
  url: string;
  fields: Record<string, string>;
}

export interface TablePaymentIn extends TableCheckIn {
  id: string;
}

export interface TablePaymentOut {
  id: string;
  status: TablePaymentStatus;
  amount: number;
  started_at: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'online_order.public.check': { input: TableCheckIn; output: TableCheckOut };
    'online_order.public.pay': { input: TablePayIn; output: TablePayOut };
    'online_order.public.payment': { input: TablePaymentIn; output: TablePaymentOut };
  }
}
