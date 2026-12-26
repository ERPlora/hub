// Types of apps/invoice/schemas/quotes.py and quote_numbering.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DocumentBlockIn, DocumentBlockOut, DocumentLinkOut, LineKind, PageIn, SortDir } from './fields';
import type { ManualLineIn, ManualTermsIn } from './invoices';
import type { TemplateLinkOut } from './templates';

export type QuoteStatus = 'draft' | 'pending' | 'accepted' | 'rejected' | 'partially_invoiced' | 'invoiced';
/** What a quote shows: its status, or `expired` when it is pending past its validity. */
export type ShownQuoteStatus = QuoteStatus | 'expired';

export interface QuoteRefIn {
  quote_id?: string;
  number?: string;
}

export interface QuoteCreateIn {
  /** As a manual invoice's. */
  attempt_key?: string;
  customer_id?: string;
  customer?: string;
  customer_name: string;
  /** `YYYY-MM-DD`; none is today. */
  date?: string;
  /** `YYYY-MM-DD`; none is 30 days after its date, and on a change an empty one is too. */
  valid_until?: string;
  notes?: string;
  /** «Attention of»: the person it is addressed to; empty, none. */
  customer_contact?: string;
  /** The template whose logo and colour it shows; left out, a new one takes the one for new documents and a change keeps it. */
  template_id?: string;
  blocks?: DocumentBlockIn[];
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
  kind: LineKind;
  description: string;
  quantity: string;
  /** Unit price WITHOUT tax, in cents with two decimals («4000.00»). */
  unit_price: string;
  tax_rate: string;
  /** The tax category that gave its rate; empty when the rate was typed. */
  tax_category_key: string;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  /** A section's: the sum of its items' bases, in cents; `null` on an item or a note. */
  subtotal: number | null;
  /** How much of an item its invoices took («8.000»); «0.000» on a section or a note. */
  invoiced_quantity: string;
  /** The rate saving the quote again gives the item, by the rule its tax category has now on the quote's date; `null` as
   *  `invoice_tax_rate`. */
  current_tax_rate: string | null;
  /** The rate an invoice issued today gives the item, by the rule its tax category has today; `null` on a rate typed by
   *  hand, a section, a note or a category without a rule today. */
  invoice_tax_rate: string | null;
  /** The product (Inventory) or the service (Services) it came from. */
  product_id: string | null;
  service_id: string | null;
}

export interface QuoteRowOut {
  id: string;
  number: string;
  status: QuoteStatus;
  /** Pending and its validity has passed. */
  expired: boolean;
  /** Its status as the list shows it: `expired` when it is, else `status`. */
  shown_status: ShownQuoteStatus;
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
  customer_contact: string;
  blocks: DocumentBlockOut[];
  lines: QuoteLineOut[];
  decided_at: string | null;
  decided_by: string;
  created_at: string;
  created_by: string;
  /** The invoices issued from it, the oldest first. */
  invoices: DocumentLinkOut[];
  /** None: it shows the look of the one for new documents. */
  template: TemplateLinkOut | null;
}

/** A row of the invoice of a quote: an item that invoices one of the quote's names its position. */
export interface ConvertLineIn extends ManualLineIn {
  quote_position?: number;
}

/** An accepted or partially invoiced quote and what its invoice says; what is left out is the quote's. */
export interface QuoteConvertIn extends QuoteRefIn, ManualTermsIn {
  /** As a manual invoice's. */
  attempt_key?: string;
  /** Empty: the invoice goes to no card; left out, to the quote's. */
  customer_id?: string;
  /** The blocks the invoice carries, as the quote's `blocks` says them; left out, all of the quote's. */
  blocks?: DocumentBlockIn[];
  customer_contact?: string;
  notes?: string;
  /** Left out, what is left to invoice of the quote. */
  lines?: ConvertLineIn[];
}

export interface QuoteNumberingIn {
  prefix?: string;
  /** Empty: `{prefix}-{year}-{seq:06d}`. */
  format?: string;
}

/** What «Quote numbering» has typed, for the number it would give before it is saved. */
export interface QuoteNumberingPreviewIn {
  prefix: string;
  format: string;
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
    'invoice.quote.mark_sent': { input: QuoteRefIn; output: QuoteOut };
    'invoice.quote.convert': { input: QuoteConvertIn; output: QuoteOut };
    'invoice.quote_numbering.get': { input: Record<string, never>; output: QuoteNumberingOut };
    'invoice.quote_numbering.update': { input: QuoteNumberingIn; output: QuoteNumberingOut };
    'invoice.quote_numbering.preview': { input: QuoteNumberingPreviewIn; output: QuoteNumberingOut };
  }
}
