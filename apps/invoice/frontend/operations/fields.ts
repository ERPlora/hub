// Types of the invoice app's operations for the SDK (`useLive`, `useCommand`), one module per module of
// apps/invoice/schemas/; this one, of fields.py. Written by hand, as `frontend/sdk-types.ts` is: keep each in step
// with its schemas/ module and with `frontend/generated/operations.json`. One input per operation (ninja's parity):
// an invoice's id or number travels in it. Money is whole cents with a sign (a rectifying invoice is negative);
// decimals are JSON strings on the way out («2.000», «21.00»); dates are ISO `YYYY-MM-DD`.

export type SortDir = 'asc' | 'desc';

/** F1 invoice, F2 simplified (ticket), F3 replaces a ticket, R1–R5 rectifying. */
export type InvoiceType = 'F1' | 'F2' | 'F3' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
export type InvoiceStatus = 'issued' | 'paid' | 'cancelled';
export type InvoiceSource = 'sale' | 'manual' | 'substitution' | 'rectification' | 'refund' | 'void';
/** The AEAT's IDType of a foreign recipient; '' = a Spanish NIF. */
export type IdType = '' | '02' | '03' | '04' | '05' | '06' | '07';

export interface PageIn {
  limit?: number;
  offset?: number;
}

/** Another document one is linked with: an invoice's quote, a quote's invoice. */
export interface DocumentLinkOut {
  id: string;
  number: string;
  /** Whether whoever looks may open it; if not, only its number is shown. */
  can_open: boolean;
}

/** A row of a quote's or a manual invoice's table: an item, a section's title (it groups the items under it, up to the
 *  next section) or a note (a line of text). A section and a note carry no figures. */
export type LineKind = 'item' | 'section' | 'note';

/** A free block of a document, in its order, or the mark of where its lines and totals go (`lines`): the blocks before
 *  the mark go above the table, the ones after it under the totals. Its body is plain text with its line breaks; an
 *  annex starts a new page on paper. */
export type DocumentBlockOut = { kind: 'lines' } | { kind: 'text' | 'annex'; title: string; body: string };
export type DocumentBlockIn = DocumentBlockOut;

/** An invoice by its id or its number. */
export interface InvoiceRefIn {
  invoice_id?: string;
  number?: string;
}

export interface RecipientIn {
  customer_id?: string;
  customer?: string;
  customer_name?: string;
  customer_country?: string;
  customer_id_type?: IdType;
  customer_tax_id?: string;
  customer_address?: string;
}
