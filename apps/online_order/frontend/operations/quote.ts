// Types of apps/online_order/schemas/quote.py for the SDK: what the order a customer is about to send comes to, as the
// server values it, while the business's prices do not carry the VAT or once a price changed while ordering; and the
// total the page showed, which the order goes with.
import type { PublicCodeIn, SendLineIn } from '../operations';

export interface PublicQuoteIn extends PublicCodeIn {
  lines: SendLineIn[];
  /** Without a table's code, where a delivery goes: its zone's charge is added. */
  postal_code?: string;
}

export interface PublicQuoteOut {
  dishes: number;
  /** Each line's share of the total, in the order's order. */
  lines: number[];
  delivery_fee: number;
  /** With the delivery charge, as the till charges it. */
  total: number;
}

declare module '../operations' {
  interface PublicSendIn {
    /** The total the page showed: when the order comes to another now, nothing is saved (`online_order.shown_changed`). */
    shown_total?: number;
  }
  interface PublicMenuOut {
    /** The business's prices do not carry the VAT: each price shown comes with it, and the order's total is asked. */
    quoted_total: boolean;
  }
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'online_order.public.quote': { input: PublicQuoteIn; output: PublicQuoteOut };
  }
}
