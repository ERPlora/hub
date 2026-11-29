// Types of apps/invoice/schemas/refunds.py for the SDK; what they follow, in ./fields.d.ts.

export interface RefundGetIn {
  refund_id: string;
}

/** A refund of the Sales app as Invoicing names it: the sale it gives back and what it gave back. */
export interface RefundOut {
  id: string;
  sale_id: string;
  sale_number: string;
  total: number;
  currency: string;
  currency_decimals: number;
  invoice_number: string;
  /** In the reader's language: «20261014-0003 · €5.00». */
  label: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.refund.get': { input: RefundGetIn; output: RefundOut };
  }
}
