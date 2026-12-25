// Types of apps/invoice/schemas/invoices.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { InvoiceDatesIn, InvoiceDueOut, InvoiceStatusFilter } from '../invoice-dates';
import type { WithholdingIn, WithholdingOut } from '../invoice-withholding';
import type { DocumentIssuerOut } from '../document-issuer';
import type { PaymentDetailsIn, PaymentDetailsOut } from '../invoice-payment';
import type {
  DocumentBlockIn,
  DocumentBlockOut,
  DocumentLinkOut,
  InvoiceRefIn,
  InvoiceSource,
  InvoiceStatus,
  InvoiceType,
  LineKind,
  PageIn,
  RecipientIn,
  SortDir,
} from './fields';
import type { TemplateLinkOut } from './templates';

export interface InvoiceListIn extends PageIn {
  search?: string;
  status?: InvoiceStatusFilter;
  invoice_type?: InvoiceType;
  series_code?: string;
  source_type?: InvoiceSource;
  customer_id?: string;
  issue_date_from?: string;
  issue_date_to?: string;
  total_amount_from?: number;
  total_amount_to?: number;
  sort?: 'issued_at' | 'issue_date' | 'number' | 'customer_name' | 'total_amount' | 'status' | 'invoice_type' | 'series_code';
  dir?: SortDir;
}

/** The list's search and filters, without its sort or its page. */
export type InvoiceFiltersIn = Omit<InvoiceListIn, 'limit' | 'offset' | 'sort' | 'dir'>;

/** What the documents of the list add up to (`apps/invoice/schemas/list_totals.py`); amounts in cents. */
export interface InvoiceTotalsOut {
  invoiced_amount: number;
  invoiced_count: number;
  pending_amount: number;
  pending_count: number;
  overdue_amount: number;
  overdue_count: number;
}

export interface BreakdownOut {
  tax: string;
  regime: string;
  qualification: 'subject' | 'subject_reverse' | 'exempt' | 'not_subject' | 'not_subject_location';
  exempt_reason: string;
  rate: string;
  surcharge_rate: string;
  base: number;
  quota: number;
  surcharge_quota: number;
}

export interface InvoiceLineOut {
  id: string;
  position: number;
  kind: LineKind;
  description: string;
  quantity: string;
  /** The unit its quantity is counted in and its price is for («kg»); empty for a count of units. */
  unit: string;
  /** Unit price WITHOUT VAT and before any discount, in cents with two decimals («1000.00»). */
  unit_price: string;
  /** The line's discount WITHOUT VAT, in cents, with its sign (0 = none). */
  discount_amount: number;
  tax_rate: string;
  surcharge_rate: string;
  tax_category_key: string;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  /** The product (Inventory) or the service (Services) it came from. */
  product_id: string | null;
  service_id: string | null;
  /** A section's: the sum of its items' bases, in cents; `null` on an item or a note. */
  subtotal: number | null;
}

export interface InvoiceLinkOut extends DocumentLinkOut {
  invoice_type: InvoiceType;
  status: InvoiceStatus;
  issue_date: string;
  total_amount: number;
}

export interface InvoiceRowOut extends InvoiceDueOut {
  id: string;
  number: string;
  invoice_type: InvoiceType;
  series_code: string;
  year: number;
  issue_date: string;
  issued_at: string;
  customer_name: string;
  customer_tax_id: string;
  base_amount: number;
  tax_amount: number;
  total_amount: number;
  currency: string;
  /** The decimals of its currency as the server counts them (2 in EUR, 0 in JPY): its amounts' minor unit. */
  currency_decimals: number;
  status: InvoiceStatus;
  source_type: InvoiceSource | 'platform'; // platform: erplora.com issued it (ERPlora's own business)
  rectifies_id: string | null;
  rectifies_number: string;
  substituted: boolean;
  can_mark_paid: boolean;
  can_rectify: boolean;
  can_substitute: boolean;
}

export interface InvoiceOut extends InvoiceRowOut, DocumentIssuerOut, WithholdingOut, PaymentDetailsOut {
  series_id: string;
  sequence: number;
  operation_date: string;
  customer_id: string | null;
  customer_address: string;
  customer_country: string;
  customer_id_type: string;
  description: string;
  notes: string;
  /** «Attention of»: the person it is addressed to; empty, none. */
  customer_contact: string;
  blocks: DocumentBlockOut[];
  tax_breakdown: BreakdownOut[];
  rectification_kind: string;
  sale_id: string | null;
  sale_number: string;
  refund_id: string | null;
  rectifies: InvoiceLinkOut | null;
  substitutes: InvoiceLinkOut | null;
  substituted_by: InvoiceLinkOut | null;
  rectifications: InvoiceLinkOut[];
  /** The quote it was made from. */
  quote: DocumentLinkOut | null;
  /** None: it shows the look of the one for new documents. */
  template: TemplateLinkOut | null;
  remaining: number;
  paid_at: string | null;
  created_by: string;
  lines: InvoiceLineOut[];
  /** What VeriFactu did with it, only in the answer of the operation that issued it. */
  verifactu_status?: VerifactuStatus | null;
}

export type InvoiceGetIn = InvoiceRefIn;

export interface DocumentIn extends InvoiceRefIn {
  duplicate?: boolean;
}

export interface DocumentOut {
  invoice_id: string;
  number: string;
  html: string;
}

/** The A4 page Printing queued for the system printer; one no printer takes fails (`invoice.no_printer`). */
export interface PaperOut {
  job_id: string;
  printer: string;
  /** Queued, but no device that prints that printer is on now: it waits in the queue. */
  waits_for_device: boolean;
}

/** What a line of a manual invoice starts with when its rate is typed (INVOICE-F03, TAX-F11). */
export type LineDefaultsIn = Record<string, never>;

/** The tax a typed rate is declared with is the territory's, from Taxes (`tax.settings.get`'s `tax_kind`). */
export interface LineDefaultsOut {
  /** The territory's general rate («7.00»), from its own rule in Taxes; `null` without a rule of that tax. */
  tax_rate: string | null;
}

export interface BySourceIn {
  sale_id?: string;
  sale?: string;
}

export interface BySourceOut {
  found: boolean;
  invoice: InvoiceOut | null;
  /** The sale's number of the day, as its ticket prints it. */
  sale_number: string;
}

/** A section or a note carries only its description; an item, its quantity, price and rate too. */
export interface ManualLineIn {
  /** None is an item. */
  kind?: LineKind;
  description: string;
  /** Up to three decimals («2», «0.5»). */
  quantity?: string | number;
  /** Cents, VAT not included. */
  unit_price?: number;
  /** Its rule gives the rate; a rate changed by hand goes without it. */
  tax_category_key?: string;
  /** VAT % («21»), when the line has no tax category. */
  tax_rate?: string | number;
  product_id?: string;
  service_id?: string;
}

/** What a manual invoice says besides its lines and notes. */
export interface ManualTermsIn extends RecipientIn, InvoiceDatesIn, WithholdingIn, PaymentDetailsIn {
  series_id?: string;
  series_code?: string;
}

export interface InvoiceCreateIn extends ManualTermsIn {
  /** Of the attempt: the same on a retry, which answers with the invoice the first try issued. */
  attempt_key?: string;
  notes?: string;
  /** Left out, the one for new documents. */
  template_id?: string;
  customer_contact?: string;
  blocks?: DocumentBlockIn[];
  lines: ManualLineIn[];
}

export interface FromSaleIn extends BySourceIn {
  customer_name?: string;
  customer_tax_id?: string;
  customer_address?: string;
  customer_country?: string;
  customer_id_type?: string;
}

export interface SubstituteIn extends InvoiceRefIn, RecipientIn {}

export type MarkPaidIn = InvoiceRefIn;

/** sealed: its VeriFactu record is sealed in the same commit; unavailable: no VeriFactu in this business;
 *  pending: VeriFactu refused now and its reaction to `invoice.invoice.issued` seals it later. */
export type VerifactuStatus = 'sealed' | 'unavailable' | 'pending';

export interface IssueOut {
  issued: boolean;
  already: boolean;
  verifactu_status?: VerifactuStatus | null;
  invoice: InvoiceOut | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'invoice.invoice.list': { input: InvoiceListIn; output: Page<InvoiceRowOut> };
    'invoice.invoice.totals': { input: InvoiceFiltersIn; output: InvoiceTotalsOut };
    'invoice.invoice.get': { input: InvoiceGetIn; output: InvoiceOut };
    'invoice.invoice.by_source': { input: BySourceIn; output: BySourceOut };
    'invoice.invoice.document': { input: DocumentIn; output: DocumentOut };
    'invoice.invoice.print': { input: DocumentIn; output: PaperOut };
    'invoice.invoice.line_defaults': { input: LineDefaultsIn; output: LineDefaultsOut };
    'invoice.quote.line_defaults': { input: LineDefaultsIn; output: LineDefaultsOut };
    'invoice.invoice.create': { input: InvoiceCreateIn; output: InvoiceOut };
    'invoice.invoice.create_from_sale': { input: FromSaleIn; output: IssueOut };
    'invoice.invoice.substitute': { input: SubstituteIn; output: IssueOut };
    'invoice.invoice.mark_paid': { input: MarkPaidIn; output: InvoiceOut };
  }
}
