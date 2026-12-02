// Types of apps/invoice/schemas/quotes.py and quote_numbering.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DocumentLinkOut, PageIn, SortDir } from './fields';
import type { ManualLineIn, ManualTermsIn } from './invoices';

export type QuoteStatus = 'pending' | 'accepted' | 'rejected' | 'invoiced';
/** What a quote shows: its status, or `expired` when it is pending past its validity. */
export type ShownQuoteStatus = QuoteStatus | 'expired';

export interface QuoteRefIn {
  quote_id?: string;
  number?: string;
}

export interface QuoteCreateIn {
  customer_id?: string;
  customer?: string;
  customer_name: string;
  /** `YYYY-MM-DD`; none is today. */
  date?: string;
  /** `YYYY-MM-DD`; none is 30 days after its date. */
  valid_until?: string;
  notes?: string;
  lines: ManualLineIn[];
}

export interface QuoteUpdateIn extends QuoteRefIn, Partial<Omit<QuoteCreateIn, 'lines'>> {
  lines?: ManualLineIn[];
}

export interface QuoteListIn extends PageIn {
  search?: string;
  status?: ShownQuoteStatus;
  customer_id?: string;
  date_from?: string;
  date_to?: string;
  sort?: 'date' | 'number' | 'customer_name' | 'valid_until' | 'total_amount' | 'status';
  dir?: SortDir;
}

export interface QuoteLineOut {
  position: number;
  description: string;
  quantity: string;
  /** Unit price WITHOUT tax, in cents with two decimals («4000.00»). */
  unit_price: string;
  tax_rate: string;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
}

export interface QuoteRowOut {
  id: string;
  number: string;
  status: QuoteStatus;
  /** Pending and its validity has passed. */
  expired: boolean;
  date: string;
  valid_until: string;
  customer_id: string | null;
  customer_name: string;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  currency_decimals: number;
}

export interface QuoteOut extends QuoteRowOut {
  notes: string;
  lines: QuoteLineOut[];
  decided_at: string | null;
  decided_by: string;
  created_at: string;
  created_by: string;
  /** The invoice it became once invoiced. */
  invoice: DocumentLinkOut | null;
}

/** An accepted quote and what its invoice needs that the quote does not say. */
export interface QuoteConvertIn extends QuoteRefIn, ManualTermsIn {
  /** Empty: the invoice goes to no card; left out, to the quote's. */
  customer_id?: string;
}

export interface QuoteNumberingIn {
  prefix?: string;
  /** Empty: `{prefix}-{year}-{seq:06d}`. */
  format?: string;
}

export interface QuoteNumberingOut {
  year: number;
  prefix: string;
  format: string;
  next_number: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.quote.list': { input: QuoteListIn; output: Page<QuoteRowOut> };
    'invoice.quote.get': { input: QuoteRefIn; output: QuoteOut };
    'invoice.quote.create': { input: QuoteCreateIn; output: QuoteOut };
    'invoice.quote.update': { input: QuoteUpdateIn; output: QuoteOut };
    'invoice.quote.accept': { input: QuoteRefIn; output: QuoteOut };
    'invoice.quote.reject': { input: QuoteRefIn; output: QuoteOut };
    'invoice.quote.convert': { input: QuoteConvertIn; output: QuoteOut };
    'invoice.quote_numbering.get': { input: Record<string, never>; output: QuoteNumberingOut };
    'invoice.quote_numbering.update': { input: QuoteNumberingIn; output: QuoteNumberingOut };
  }
}
