// Types of apps/invoice/schemas/rectifying.py for the SDK; what they follow, in ./fields.d.ts.
import type { WithholdingOut } from '../invoice-withholding';
import type { InvoiceRefIn, InvoiceType } from './fields';
import type { IssueOut } from './invoices';

export type RectificationType = 'R1' | 'R2' | 'R3' | 'R4';

export interface RectificationPreviewIn extends InvoiceRefIn {
  reason: string;
  rectification_type?: RectificationType;
}

export interface RectifyIn extends RectificationPreviewIn {
  issue_date?: string;
}

/** The rectifying invoice a rectification would issue now, before it is issued (INVOICE-F08): its number is the
 *  series' next one, not reserved. */
export interface RectificationPreviewOut extends WithholdingOut {
  original: {
    invoice_id: string;
    number: string;
    invoice_type: string;
    issue_date: string;
    customer_name: string;
    total_amount: number;
    remaining: number;
  };
  invoice_type: InvoiceType;
  reason: string;
  series_code: string;
  next_number: string;
  issue_date: string;
  whole: boolean;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  currency_decimals: number;
  lines: { description: string; quantity: string; tax_rate: string; base_amount: number; total_amount: number }[];
}

export interface FromRefundIn {
  refund_id: string;
}

export interface FromVoidIn {
  sale_id: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.invoice.rectification_preview': { input: RectificationPreviewIn; output: RectificationPreviewOut };
    'invoice.invoice.rectify': { input: RectifyIn; output: IssueOut };
    'invoice.invoice.rectify_from_refund': { input: FromRefundIn; output: IssueOut };
    'invoice.invoice.rectify_from_void': { input: FromVoidIn; output: IssueOut };
  }
}
